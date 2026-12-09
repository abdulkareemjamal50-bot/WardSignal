import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import '../config/app_config.dart';

class VoiceAudioLoadException implements Exception {
  final String message;
  final int? statusCode;

  const VoiceAudioLoadException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class CachedAudioAsset {
  final File file;
  final String extension;
  final bool prefersExoPlayer;
  final int sizeBytes;

  const CachedAudioAsset({
    required this.file,
    required this.extension,
    required this.prefersExoPlayer,
    required this.sizeBytes,
  });
}

/// Bounded local disk cache & format analyzer for Fix9ja voice note reports.
///
/// - Prevents repeated network/Supabase downloads across feed scrolls and app restarts.
/// - Enforces a 12 MB per-clip cap and 25 MB LRU total cache ceiling.
/// - Detects exact audio container/codec signatures (including Opus-in-MP4 recorded by
///   web browsers, AAC/M4A recorded by Android MediaRecorder, WebM/Opus, OGG, WAV, MP3)
///   so the mobile player picks Media3/ExoPlayer when Android's legacy MediaPlayer
///   would fail silently.
class VoiceAudioCache {
  VoiceAudioCache._();

  static const int maxSingleAudioBytes = 12 * 1024 * 1024; // 12 MB safety ceiling
  static const int maxTotalCacheBytes = 25 * 1024 * 1024; // 25 MB LRU cap

  static final Map<String, Future<CachedAudioAsset>> _inFlight = {};

  static Directory _cacheDir({Directory? overrideDir}) {
    final base = overrideDir ?? Directory.systemTemp;
    final dir = Directory('${base.path}${Platform.pathSeparator}fix9ja_voice_cache');
    if (!dir.existsSync()) {
      dir.createSync(recursive: true);
    }
    return dir;
  }

  static String resolveAudioUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.startsWith('/')) {
      return '${AppConfig.apiBaseUrl}$trimmed';
    }
    if (trimmed.startsWith('http://localhost:8000/') ||
        trimmed.startsWith('http://127.0.0.1:8000/')) {
      final parsed = Uri.tryParse(trimmed);
      if (parsed != null) {
        return '${AppConfig.apiBaseUrl}${parsed.path}';
      }
    }
    return trimmed;
  }

  /// Stable 64-bit FNV-1a hex stem that persists across app restarts.
  static String stableKeyStem(String source) {
    final normalized = source.trim();
    int h1 = 0x811c9dc5;
    int h2 = 0x01000193;
    for (final unit in normalized.codeUnits) {
      h1 ^= unit;
      h1 = (h1 * 0x01000193) & 0xffffffff;
      h2 ^= (unit + 31);
      h2 = (h2 * 0x01000193) & 0xffffffff;
    }
    return 'voice_${h1.toRadixString(16).padLeft(8, '0')}_${h2.toRadixString(16).padLeft(8, '0')}';
  }

  static String detectExtension(Uint8List bytes, String mimeHint) {
    final hint = mimeHint.toLowerCase();
    if (bytes.length >= 4 &&
        bytes[0] == 0x1A &&
        bytes[1] == 0x45 &&
        bytes[2] == 0xDF &&
        bytes[3] == 0xA3) {
      return 'webm';
    }
    if (bytes.length >= 8 &&
        bytes[4] == 0x66 &&
        bytes[5] == 0x74 &&
        bytes[6] == 0x79 &&
        bytes[7] == 0x70) {
      return 'm4a';
    }
    if (bytes.length >= 4 &&
        bytes[0] == 0x52 &&
        bytes[1] == 0x49 &&
        bytes[2] == 0x46 &&
        bytes[3] == 0x46) {
      return 'wav';
    }
    if (bytes.length >= 4 &&
        bytes[0] == 0x4F &&
        bytes[1] == 0x67 &&
        bytes[2] == 0x67 &&
        bytes[3] == 0x53) {
      return 'ogg';
    }
    if (hint.contains('webm')) return 'webm';
    if (hint.contains('mp4') || hint.contains('m4a') || hint.contains('aac')) {
      return 'm4a';
    }
    if (hint.contains('wav')) return 'wav';
    if (hint.contains('ogg') || hint.contains('opus')) return 'ogg';
    return 'mp3';
  }

  /// Checks whether bytes look like an HTML/JSON error payload instead of audio.
  static bool looksLikeTextErrorPayload(Uint8List bytes) {
    if (bytes.length < 4) return true;
    int start = 0;
    while (start < bytes.length && start < 32 && bytes[start] <= 32) {
      start++;
    }
    final sliceLen = (bytes.length - start).clamp(0, 20);
    if (sliceLen == 0) return true;
    final prefix = String.fromCharCodes(bytes.sublist(start, start + sliceLen)).toLowerCase();
    return prefix.startsWith('<!doctype') ||
        prefix.startsWith('<html') ||
        prefix.startsWith('{"error') ||
        prefix.startsWith('{"detail');
  }

  /// Detects Opus codec atoms (`Opus` / `dOps`) inside MP4/ISO-BMFF containers
  /// or WebM/OGG streams, which require Android Media3/ExoPlayer rather than legacy MediaPlayer.
  static bool requiresExoPlayer(Uint8List headBytes, String ext) {
    if (ext == 'webm' || ext == 'ogg' || ext == 'm4a' || ext == 'mp4') {
      return true;
    }
    final scanLen = headBytes.length.clamp(0, 2048);
    for (int i = 0; i <= scanLen - 4; i++) {
      if (headBytes[i] == 0x4F &&
          headBytes[i + 1] == 0x70 &&
          headBytes[i + 2] == 0x75 &&
          headBytes[i + 3] == 0x73) {
        return true; // 'Opus'
      }
    }
    return false;
  }

  static Future<CachedAudioAsset?> getCachedAsset(
    String rawSource, {
    Directory? overrideDir,
  }) async {
    try {
      final dir = _cacheDir(overrideDir: overrideDir);
      final stem = stableKeyStem(rawSource);
      for (final ext in const ['m4a', 'webm', 'ogg', 'wav', 'mp3']) {
        final candidate = File('${dir.path}${Platform.pathSeparator}$stem.$ext');
        if (await candidate.exists()) {
          final size = await candidate.length();
          if (size >= 32) {
            try {
              await candidate.setLastModified(DateTime.now());
            } catch (_) {}
            final header = await _readHeaderBytes(candidate);
            return CachedAudioAsset(
              file: candidate,
              extension: ext,
              prefersExoPlayer: requiresExoPlayer(header, ext),
              sizeBytes: size,
            );
          }
          try {
            await candidate.delete();
          } catch (_) {}
        }
      }
    } catch (_) {}
    return null;
  }

  static Future<Uint8List> _readHeaderBytes(File file) async {
    try {
      final raf = await file.open();
      try {
        final len = (await raf.length()).clamp(0, 2048);
        return await raf.read(len);
      } finally {
        await raf.close();
      }
    } catch (_) {
      return Uint8List(0);
    }
  }

  /// Resolves a voice note source (local file, base64 data URI, or HTTP/HTTPS URL)
  /// into a cached local [CachedAudioAsset] with single-flight deduplication.
  static Future<CachedAudioAsset> resolveAudioAsset(
    String rawSource, {
    String? authToken,
    Directory? overrideDir,
  }) async {
    final trimmed = rawSource.trim();
    if (trimmed.isEmpty) {
      throw const VoiceAudioLoadException('Audio attachment URL is missing.');
    }

    // 1. Local device recording file (e.g. voice studio preview before submit)
    if (trimmed.startsWith('file://') ||
        (!trimmed.startsWith('http://') &&
            !trimmed.startsWith('https://') &&
            !trimmed.startsWith('/api/') &&
            !trimmed.startsWith('/media/') &&
            !trimmed.startsWith('data:'))) {
      final cleanPath = trimmed.startsWith('file://')
          ? trimmed.replaceFirst('file://', '')
          : trimmed;
      final localFile = File(cleanPath);
      if (await localFile.exists() && await localFile.length() >= 32) {
        final ext = cleanPath.contains('.')
            ? cleanPath.split('.').last.toLowerCase()
            : 'm4a';
        final header = await _readHeaderBytes(localFile);
        return CachedAudioAsset(
          file: localFile,
          extension: ext,
          prefersExoPlayer: requiresExoPlayer(header, ext),
          sizeBytes: await localFile.length(),
        );
      }
      throw const VoiceAudioLoadException('Recorded voice file could not be found on this device.');
    }

    // 2. Check persistent local disk cache first (0 network bytes!)
    final existing = await getCachedAsset(trimmed, overrideDir: overrideDir);
    if (existing != null) {
      return existing;
    }

    // 3. Deduplicate concurrent taps for the same audio clip
    final inFlightKey = '${overrideDir?.path ?? 'default'}::$trimmed';
    final inflight = _inFlight[inFlightKey];
    if (inflight != null) {
      return inflight;
    }

    final future = _fetchAndCache(
      trimmed,
      authToken: authToken,
      overrideDir: overrideDir,
    );
    _inFlight[inFlightKey] = future;
    try {
      return await future;
    } finally {
      _inFlight.remove(inFlightKey);
    }
  }

  static Future<CachedAudioAsset> _fetchAndCache(
    String trimmed, {
    String? authToken,
    Directory? overrideDir,
  }) async {
    Uint8List bytes;
    String mimeHint = '';

    if (trimmed.startsWith('data:') && trimmed.contains(',')) {
      final commaIdx = trimmed.indexOf(',');
      mimeHint = trimmed.substring(0, commaIdx);
      final b64 = trimmed.substring(commaIdx + 1).replaceAll(RegExp(r'\s+'), '');
      try {
        bytes = base64Decode(b64);
      } catch (_) {
        throw const VoiceAudioLoadException('Voice note data is corrupted.');
      }
    } else {
      final effectiveUrl = resolveAudioUrl(trimmed);
      final uri = Uri.tryParse(effectiveUrl);
      if (uri == null || !uri.hasScheme) {
        throw const VoiceAudioLoadException('Invalid audio URL.');
      }

      final client = HttpClient()..connectionTimeout = const Duration(seconds: 15);
      try {
        final req = await client.getUrl(uri).timeout(const Duration(seconds: 15));
        req.followRedirects = true;
        req.headers.set(HttpHeaders.acceptHeader, 'audio/*,*/*;q=0.8');
        // Request identity encoding so Content-Length and audio binary bytes are exact
        req.headers.set(HttpHeaders.acceptEncodingHeader, 'identity');

        // Only attach Fix9ja JWT to same-origin Fix9ja API requests (never leak to 3rd-party URLs)
        final apiUri = Uri.tryParse(AppConfig.apiBaseUrl);
        if (authToken != null &&
            authToken.isNotEmpty &&
            apiUri != null &&
            uri.host == apiUri.host) {
          req.headers.set(HttpHeaders.authorizationHeader, 'Bearer $authToken');
        }

        final resp = await req.close().timeout(const Duration(seconds: 25));

        if (resp.statusCode == 401 || resp.statusCode == 403) {
          await resp.drain<void>();
          throw VoiceAudioLoadException(
            'Audio access expired or unauthorized. Please sign in and retry.',
            statusCode: resp.statusCode,
          );
        }
        if (resp.statusCode == 404 || resp.statusCode == 410) {
          await resp.drain<void>();
          throw VoiceAudioLoadException(
            'This voice note is no longer available on the server.',
            statusCode: resp.statusCode,
          );
        }
        if (resp.statusCode < 200 || resp.statusCode >= 300) {
          await resp.drain<void>();
          throw VoiceAudioLoadException(
            'Unable to load voice note (HTTP ${resp.statusCode}). Tap retry.',
            statusCode: resp.statusCode,
          );
        }

        if (resp.contentLength > maxSingleAudioBytes) {
          await resp.drain<void>();
          throw const VoiceAudioLoadException(
            'Voice note exceeds maximum supported playback size (12 MB).',
          );
        }

        mimeHint = resp.headers.contentType?.mimeType ?? '';
        final builder = BytesBuilder(copy: false);
        int total = 0;
        await for (final chunk in resp) {
          total += chunk.length;
          if (total > maxSingleAudioBytes) {
            throw const VoiceAudioLoadException(
              'Voice note exceeds maximum supported playback size (12 MB).',
            );
          }
          builder.add(chunk);
        }
        bytes = builder.takeBytes();
      } on VoiceAudioLoadException {
        rethrow;
      } on TimeoutException {
        throw const VoiceAudioLoadException(
          'Audio download timed out. Check your internet connection and retry.',
        );
      } on SocketException {
        throw const VoiceAudioLoadException(
          'No internet connection. Connect and tap retry to play this voice note.',
        );
      } catch (_) {
        throw const VoiceAudioLoadException(
          'Could not download voice note. Tap retry to try again.',
        );
      } finally {
        client.close(force: true);
      }
    }

    if (bytes.length < 32 || looksLikeTextErrorPayload(bytes)) {
      throw const VoiceAudioLoadException(
        'Voice note format is unreadable or unavailable.',
      );
    }

    final ext = detectExtension(bytes, mimeHint);
    final dir = _cacheDir(overrideDir: overrideDir);
    final stem = stableKeyStem(trimmed);
    final outFile = File('${dir.path}${Platform.pathSeparator}$stem.$ext');
    final partFile = File('${outFile.path}.part');
    await partFile.writeAsBytes(bytes, flush: true);
    if (await outFile.exists()) {
      await outFile.delete();
    }
    final finalFile = await partFile.rename(outFile.path);
    unawaited(_evictIfOverBudget(overrideDir: overrideDir));

    return CachedAudioAsset(
      file: finalFile,
      extension: ext,
      prefersExoPlayer: requiresExoPlayer(bytes, ext),
      sizeBytes: bytes.length,
    );
  }

  static Future<void> _evictIfOverBudget({Directory? overrideDir}) async {
    try {
      final dir = _cacheDir(overrideDir: overrideDir);
      final files = <(File, int, DateTime)>[];
      int totalBytes = 0;
      await for (final entity in dir.list()) {
        if (entity is File && !entity.path.endsWith('.part')) {
          final stat = await entity.stat();
          totalBytes += stat.size;
          files.add((entity, stat.size, stat.modified));
        }
      }
      if (totalBytes <= maxTotalCacheBytes) return;
      files.sort((a, b) => a.$3.compareTo(b.$3));
      for (final entry in files) {
        if (totalBytes <= maxTotalCacheBytes) break;
        try {
          await entry.$1.delete();
          totalBytes -= entry.$2;
        } catch (_) {}
      }
    } catch (_) {}
  }
}
