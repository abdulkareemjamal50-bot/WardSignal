import 'dart:async';
import 'dart:io';
import 'package:flutter/foundation.dart';

/// Bounded local disk cache for watched live replay videos.
///
/// Behavior:
/// 1. Cache HIT -> plays directly from local disk (`VideoPlayerController.file`)
///    with ZERO network requests and ZERO Supabase egress across reopens & app restarts.
/// 2. Cache MISS -> sends a lightweight HTTP `HEAD` (0 video bytes):
///    - Compact replays (<= 8 MB, covering typical 480p live clips) are downloaded
///      ONCE to local disk (with in-flight deduplication and 60 MB LRU eviction)
///      so every subsequent seek, replay, reopen, or app restart costs 0 bytes.
///    - Larger replays (> 8 MB) return `null` so `VideoPlayerController.networkUrl`
///      streams on demand via HTTP 206 byte-range requests without downloading the
///      entire video upfront.
class ReplayDiskCache {
  ReplayDiskCache._();

  static const int maxSingleFileCacheBytes = 8 * 1024 * 1024; // 8 MB
  static const int maxTotalCacheBytes = 60 * 1024 * 1024; // 60 MB LRU ceiling

  static final Map<String, Future<File?>> _inFlight = {};

  static Directory _cacheDir({Directory? overrideDir}) {
    final base = overrideDir ?? Directory.systemTemp;
    final dir = Directory('${base.path}${Platform.pathSeparator}fix9ja_replay_cache');
    if (!dir.existsSync()) {
      dir.createSync(recursive: true);
    }
    return dir;
  }

  /// Stable 64-bit FNV-1a hex key that remains identical across app restarts.
  static String cacheKeyForUrl(String url) {
    final normalized = url.trim();
    int h1 = 0x811c9dc5;
    int h2 = 0x01000193;
    for (final unit in normalized.codeUnits) {
      h1 ^= unit;
      h1 = (h1 * 0x01000193) & 0xffffffff;
      h2 ^= (unit + 31);
      h2 = (h2 * 0x01000193) & 0xffffffff;
    }
    final ext = normalized.toLowerCase().contains('.webm') ? 'webm' : 'mp4';
    return 'replay_${h1.toRadixString(16).padLeft(8, '0')}_${h2.toRadixString(16).padLeft(8, '0')}.$ext';
  }

  static File _fileForUrl(String url, {Directory? overrideDir}) {
    final dir = _cacheDir(overrideDir: overrideDir);
    return File('${dir.path}${Platform.pathSeparator}${cacheKeyForUrl(url)}');
  }

  /// Returns an already-cached local replay file if present and non-empty (0 network bytes).
  static Future<File?> getCachedFile(String url, {Directory? overrideDir}) async {
    try {
      final file = _fileForUrl(url, overrideDir: overrideDir);
      if (await file.exists()) {
        final len = await file.length();
        if (len >= 32) {
          try {
            await file.setLastModified(DateTime.now());
          } catch (_) {}
          return file;
        }
        try {
          await file.delete();
        } catch (_) {}
      }
    } catch (_) {}
    return null;
  }

  /// Returns a cached local replay file for instant 0-egress playback, downloading
  /// compact replays (<= 8 MB) once and falling back to `null` (HTTP 206 streaming)
  /// for larger videos or offline/HEAD errors.
  static Future<File?> resolvePlayableFileOrNull(
    String url, {
    Directory? overrideDir,
  }) async {
    final trimmed = url.trim();
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      return null;
    }

    final cached = await getCachedFile(trimmed, overrideDir: overrideDir);
    if (cached != null) return cached;

    final existingFuture = _inFlight[trimmed];
    if (existingFuture != null) return existingFuture;

    final future = _probeAndCacheCompactReplay(trimmed, overrideDir: overrideDir);
    _inFlight[trimmed] = future;
    try {
      return await future;
    } finally {
      _inFlight.remove(trimmed);
    }
  }

  static Future<File?> _probeAndCacheCompactReplay(
    String url, {
    Directory? overrideDir,
  }) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 6);
    try {
      final uri = Uri.parse(url);
      final headReq = await client.headUrl(uri).timeout(const Duration(seconds: 6));
      headReq.followRedirects = true;
      final headResp = await headReq.close().timeout(const Duration(seconds: 6));
      await headResp.drain<void>();

      if (headResp.statusCode != 200 && headResp.statusCode != 206) {
        return null;
      }

      final contentLength = headResp.contentLength;
      if (contentLength <= 0 || contentLength > maxSingleFileCacheBytes) {
        // Large or unknown-size video: stream on demand via ExoPlayer HTTP 206 byte-range
        return null;
      }

      final targetFile = _fileForUrl(url, overrideDir: overrideDir);
      final partFile = File('${targetFile.path}.part');

      final getReq = await client.getUrl(uri).timeout(const Duration(seconds: 10));
      getReq.followRedirects = true;
      final getResp = await getReq.close().timeout(const Duration(seconds: 25));
      if (getResp.statusCode != 200) {
        await getResp.drain<void>();
        return null;
      }

      final sink = partFile.openWrite();
      int written = 0;
      try {
        await for (final chunk in getResp) {
          written += chunk.length;
          if (written > maxSingleFileCacheBytes) {
            await sink.close();
            try {
              await partFile.delete();
            } catch (_) {}
            return null;
          }
          sink.add(chunk);
        }
        await sink.flush();
      } finally {
        await sink.close();
      }

      if (written < 32) {
        try {
          await partFile.delete();
        } catch (_) {}
        return null;
      }

      if (await targetFile.exists()) {
        await targetFile.delete();
      }
      final finalFile = await partFile.rename(targetFile.path);
      unawaited(_evictIfOverBudget(overrideDir: overrideDir));
      return finalFile;
    } catch (e) {
      debugPrint('ReplayDiskCache fallback to streaming for $url: $e');
      return null;
    } finally {
      client.close(force: true);
    }
  }

  static Future<void> _evictIfOverBudget({Directory? overrideDir}) async {
    try {
      final dir = _cacheDir(overrideDir: overrideDir);
      final entries = <FileStatEntry>[];
      int totalBytes = 0;
      await for (final entity in dir.list()) {
        if (entity is File && !entity.path.endsWith('.part')) {
          final stat = await entity.stat();
          totalBytes += stat.size;
          entries.add(FileStatEntry(entity, stat.size, stat.modified));
        }
      }
      if (totalBytes <= maxTotalCacheBytes) return;

      entries.sort((a, b) => a.modified.compareTo(b.modified));
      for (final entry in entries) {
        if (totalBytes <= maxTotalCacheBytes) break;
        try {
          await entry.file.delete();
          totalBytes -= entry.size;
        } catch (_) {}
      }
    } catch (_) {}
  }
}

class FileStatEntry {
  final File file;
  final int size;
  final DateTime modified;

  FileStatEntry(this.file, this.size, this.modified);
}
