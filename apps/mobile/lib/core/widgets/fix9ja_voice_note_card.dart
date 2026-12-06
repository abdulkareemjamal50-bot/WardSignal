import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';

/// Professional Fix9ja Voice Note Player.
/// - [isStandalone] == true: Full-bleed dark-emerald civic audio stage (when posted alone without photo/video).
/// - [isStandalone] == false: Sleek compact waveform strip (when attached alongside a photo or video, or in preview).
class Fix9jaVoiceNoteCard extends StatefulWidget {
  final String audioSource;
  final bool isStandalone;
  final String? reporterName;
  final String? subtitle;
  final Duration? initialDuration;

  const Fix9jaVoiceNoteCard({
    super.key,
    required this.audioSource,
    this.isStandalone = false,
    this.reporterName,
    this.subtitle,
    this.initialDuration,
  });

  @override
  State<Fix9jaVoiceNoteCard> createState() => _Fix9jaVoiceNoteCardState();
}

class _Fix9jaVoiceNoteCardState extends State<Fix9jaVoiceNoteCard> {
  static const List<double> _waveformHeights = [
    0.32, 0.58, 0.44, 0.86, 0.62, 0.95, 0.50, 0.78, 0.40, 0.88,
    0.66, 0.48, 0.92, 0.72, 0.54, 0.84, 0.38, 0.76, 0.60, 0.90,
    0.46, 0.70, 0.52, 0.82, 0.36, 0.64, 0.42, 0.56,
  ];

  final AudioPlayer _player = AudioPlayer();
  VideoPlayerController? _exoController;
  bool _usingExoFallback = false;
  File? _cachedLocalFile;
  String? _cachedSourceKey;

  StreamSubscription<Duration>? _posSub;
  StreamSubscription<Duration>? _durSub;
  StreamSubscription<void>? _completeSub;
  StreamSubscription<PlayerState>? _stateSub;

  bool _isPlaying = false;
  bool _isLoading = false;
  bool _hasError = false;
  double _playbackRate = 1.0;
  Duration _position = Duration.zero;
  Duration _duration = Duration.zero;

  @override
  void initState() {
    super.initState();
    if (widget.initialDuration != null) {
      _duration = widget.initialDuration!;
    }
    _configureAudioContext();
    _posSub = _player.onPositionChanged.listen((pos) {
      if (mounted && !_usingExoFallback) setState(() => _position = pos);
    });
    _durSub = _player.onDurationChanged.listen((dur) {
      if (mounted && !_usingExoFallback && dur.inMilliseconds > 0) {
        setState(() => _duration = dur);
      }
    });
    _completeSub = _player.onPlayerComplete.listen((_) {
      if (mounted && !_usingExoFallback) {
        setState(() {
          _isPlaying = false;
          _position = Duration.zero;
        });
      }
    });
    _stateSub = _player.onPlayerStateChanged.listen((st) {
      if (!mounted || _usingExoFallback) return;
      final playing = st == PlayerState.playing;
      if (playing != _isPlaying) {
        setState(() => _isPlaying = playing);
      }
    });
  }

  Future<void> _configureAudioContext() async {
    try {
      await _player.setReleaseMode(ReleaseMode.stop);
      await _player.setAudioContext(
        AudioContext(
          android: const AudioContextAndroid(
            isSpeakerphoneOn: false,
            stayAwake: false,
            contentType: AndroidContentType.speech,
            usageType: AndroidUsageType.media,
            audioFocus: AndroidAudioFocus.gainTransientMayDuck,
          ),
          iOS: AudioContextIOS(
            category: AVAudioSessionCategory.playback,
            options: const {AVAudioSessionOptions.mixWithOthers},
          ),
        ),
      );
    } catch (_) {}
  }

  void _onExoUpdated() {
    final ctrl = _exoController;
    if (!mounted || ctrl == null || !_usingExoFallback) return;
    final val = ctrl.value;
    if (val.hasError) {
      setState(() {
        _isPlaying = false;
        _isLoading = false;
        _hasError = true;
      });
      return;
    }
    final dur = val.duration;
    final pos = val.position;
    final completed = dur.inMilliseconds > 0 &&
        pos.inMilliseconds >= (dur.inMilliseconds - 120) &&
        !val.isPlaying;
    setState(() {
      if (dur.inMilliseconds > 0) _duration = dur;
      _position = completed ? Duration.zero : pos;
      _isPlaying = val.isPlaying;
    });
  }

  Future<void> _disposeExo() async {
    final old = _exoController;
    _exoController = null;
    if (old != null) {
      old.removeListener(_onExoUpdated);
      try {
        await old.pause();
      } catch (_) {}
      try {
        await old.dispose();
      } catch (_) {}
    }
  }

  @override
  void didUpdateWidget(covariant Fix9jaVoiceNoteCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.audioSource != widget.audioSource) {
      _player.stop();
      _disposeExo();
      _cachedLocalFile = null;
      _cachedSourceKey = null;
      _usingExoFallback = false;
      setState(() {
        _isPlaying = false;
        _isLoading = false;
        _hasError = false;
        _position = Duration.zero;
        _duration = widget.initialDuration ?? Duration.zero;
      });
    }
  }

  @override
  void dispose() {
    _posSub?.cancel();
    _durSub?.cancel();
    _completeSub?.cancel();
    _stateSub?.cancel();
    _disposeExo();
    _player.dispose();
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final totalSecs = d.inSeconds.clamp(0, 3599);
    final mins = (totalSecs ~/ 60).toString().padLeft(2, '0');
    final secs = (totalSecs % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  String _detectAudioExt(Uint8List bytes, String mimeHint) {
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

  String _resolveNetworkUrl(String raw) {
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

  /// Resolves any voice source (HTTP/HTTPS URL, relative API path, data URI, or local file)
  /// to a durable local file with an accurate container extension so Android decoders never fail.
  Future<File?> _prepareLocalAudioFile(String rawSource) async {
    final trimmed = rawSource.trim();
    if (_cachedSourceKey == trimmed &&
        _cachedLocalFile != null &&
        await _cachedLocalFile!.exists() &&
        await _cachedLocalFile!.length() > 0) {
      return _cachedLocalFile;
    }

    // 1. Local device file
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
      if (await localFile.exists() && await localFile.length() > 0) {
        _cachedSourceKey = trimmed;
        _cachedLocalFile = localFile;
        return localFile;
      }
    }

    Uint8List? bytes;
    String mimeHint = '';

    // 2. Base64 data URI
    if (trimmed.startsWith('data:') && trimmed.contains(',')) {
      final commaIdx = trimmed.indexOf(',');
      mimeHint = trimmed.substring(0, commaIdx);
      final b64 = trimmed.substring(commaIdx + 1).replaceAll(RegExp(r'\s+'), '');
      bytes = base64Decode(b64);
    } else {
      // 3. Remote URL or relative backend audio stream endpoint
      final effectiveUrl = _resolveNetworkUrl(trimmed);
      final uri = Uri.tryParse(effectiveUrl);
      if (uri == null) return null;

      final client = HttpClient();
      client.connectionTimeout = const Duration(seconds: 15);
      try {
        final req = await client.getUrl(uri);
        req.headers.set(HttpHeaders.acceptHeader, 'audio/*,*/*;q=0.8');
        final resp = await req.close().timeout(const Duration(seconds: 25));
        if (resp.statusCode >= 200 && resp.statusCode < 300) {
          mimeHint = resp.headers.contentType?.mimeType ?? '';
          final chunks = <int>[];
          await for (final chunk in resp) {
            chunks.addAll(chunk);
          }
          if (chunks.isNotEmpty) {
            bytes = Uint8List.fromList(chunks);
          }
        }
      } finally {
        client.close(force: true);
      }
    }

    if (bytes == null || bytes.isEmpty) return null;

    final ext = _detectAudioExt(bytes, mimeHint);
    final hash = trimmed.hashCode.toUnsigned(32).toRadixString(16);
    final outFile = File('${Directory.systemTemp.path}/fix9ja_voice_$hash.$ext');
    await outFile.writeAsBytes(bytes, flush: true);
    _cachedSourceKey = trimmed;
    _cachedLocalFile = outFile;
    return outFile;
  }

  Future<void> _playWithExoFallback(File file) async {
    await _disposeExo();
    final ctrl = VideoPlayerController.file(file);
    _exoController = ctrl;
    _usingExoFallback = true;
    await ctrl.initialize();
    await ctrl.setVolume(1.0);
    if (_playbackRate != 1.0) {
      try {
        await ctrl.setPlaybackSpeed(_playbackRate);
      } catch (_) {}
    }
    ctrl.addListener(_onExoUpdated);
    if (mounted && ctrl.value.duration.inMilliseconds > 0) {
      setState(() => _duration = ctrl.value.duration);
    }
    await ctrl.play();
  }

  Future<void> _togglePlayPause() async {
    if (_isLoading) return;
    try {
      // Pause currently playing audio
      if (_isPlaying) {
        if (_usingExoFallback && _exoController != null) {
          await _exoController!.pause();
        } else {
          await _player.pause();
        }
        if (mounted) setState(() => _isPlaying = false);
        return;
      }

      // Resume paused ExoPlayer instance
      if (_usingExoFallback &&
          _exoController != null &&
          _exoController!.value.isInitialized) {
        if (_duration > Duration.zero &&
            _position.inMilliseconds >= _duration.inMilliseconds - 150) {
          await _exoController!.seekTo(Duration.zero);
        }
        await _exoController!.play();
        if (mounted) setState(() => _isPlaying = true);
        return;
      }

      // Resume paused AudioPlayer instance
      if (!_usingExoFallback &&
          _position > Duration.zero &&
          _duration > Duration.zero &&
          _position < _duration) {
        await _player.resume();
        if (mounted) setState(() => _isPlaying = true);
        return;
      }

      setState(() {
        _isLoading = true;
        _hasError = false;
      });

      final localFile = await _prepareLocalAudioFile(widget.audioSource);
      if (!mounted) return;

      if (localFile != null) {
        final isWebm = localFile.path.toLowerCase().endsWith('.webm');
        if (isWebm) {
          // Android ExoPlayer decodes WebM/Opus (from Chrome web voice notes) reliably
          await _playWithExoFallback(localFile);
        } else {
          try {
            _usingExoFallback = false;
            await _disposeExo();
            await _player.stop();
            await _player.play(DeviceFileSource(localFile.path), volume: 1.0);
            if (_playbackRate != 1.0) {
              try {
                await _player.setPlaybackRate(_playbackRate);
              } catch (_) {}
            }
          } catch (_) {
            // Automatic fallback to ExoPlayer if MediaPlayer rejects container/codec
            await _playWithExoFallback(localFile);
          }
        }
      } else {
        // Last-resort direct network streaming attempt
        final effectiveUrl = _resolveNetworkUrl(widget.audioSource);
        _usingExoFallback = false;
        await _disposeExo();
        await _player.stop();
        await _player.play(UrlSource(effectiveUrl), volume: 1.0);
        if (_playbackRate != 1.0) {
          try {
            await _player.setPlaybackRate(_playbackRate);
          } catch (_) {}
        }
      }

      if (mounted) {
        setState(() {
          _isLoading = false;
          _isPlaying = true;
          _hasError = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _isPlaying = false;
          _hasError = true;
        });
      }
    }
  }

  Future<void> _cycleSpeed() async {
    final next = _playbackRate == 1.0
        ? 1.5
        : (_playbackRate == 1.5 ? 2.0 : 1.0);
    setState(() => _playbackRate = next);
    try {
      if (_usingExoFallback && _exoController != null) {
        await _exoController!.setPlaybackSpeed(next);
      } else if (_isPlaying) {
        await _player.setPlaybackRate(next);
      }
    } catch (_) {}
  }

  Future<void> _seekToFraction(double fraction) async {
    if (_duration.inMilliseconds <= 0) return;
    final targetMs = (_duration.inMilliseconds * fraction.clamp(0.0, 1.0)).round();
    final target = Duration(milliseconds: targetMs);
    setState(() => _position = target);
    try {
      if (_usingExoFallback && _exoController != null) {
        await _exoController!.seekTo(target);
      } else {
        await _player.seek(target);
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final progress = _duration.inMilliseconds > 0
        ? (_position.inMilliseconds / _duration.inMilliseconds).clamp(0.0, 1.0)
        : 0.0;

    if (widget.isStandalone) {
      return _buildStandaloneStage(context, progress);
    }
    return _buildCompactStrip(context, progress);
  }

  Widget _buildStandaloneStage(BuildContext context, double progress) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          colors: [Color(0xFF022C22), Color(0xFF064E3B), Color(0xFF047857)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: const Color(0xFF34D399).withValues(alpha: 0.45)),
                ),
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.mic_rounded, size: 13, color: Color(0xFF34D399)),
                    SizedBox(width: 5),
                    Text(
                      'CIVIC VOICE REPORT',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.8,
                      ),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              InkWell(
                onTap: _cycleSpeed,
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.25),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    '${_playbackRate == 1.0 ? '1' : _playbackRate}x',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 11,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              GestureDetector(
                onTap: _togglePlayPause,
                child: Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: const Color(0xFF10B981),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF10B981).withValues(alpha: 0.4),
                        blurRadius: 14,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: _isLoading
                      ? const Padding(
                          padding: EdgeInsets.all(14),
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: Colors.white,
                          ),
                        )
                      : Icon(
                          _isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                          color: Colors.white,
                          size: 30,
                        ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    LayoutBuilder(
                      builder: (ctx, constraints) {
                        return GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTapDown: (details) {
                            if (constraints.maxWidth > 0) {
                              _seekToFraction(
                                details.localPosition.dx / constraints.maxWidth,
                              );
                            }
                          },
                          child: SizedBox(
                            height: 36,
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: List.generate(_waveformHeights.length, (i) {
                                final frac = i / _waveformHeights.length;
                                final active = frac <= progress;
                                final barHeight = (10 + (_waveformHeights[i] * 24));
                                return Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(horizontal: 1.3),
                                    child: AnimatedContainer(
                                      duration: const Duration(milliseconds: 180),
                                      height: barHeight,
                                      decoration: BoxDecoration(
                                        color: active
                                            ? const Color(0xFF34D399)
                                            : Colors.white.withValues(alpha: 0.3),
                                        borderRadius: BorderRadius.circular(3),
                                      ),
                                    ),
                                  ),
                                );
                              }),
                            ),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          _hasError
                              ? 'Tap play to retry audio'
                              : (_isPlaying ? 'Playing voice note...' : 'Tap play to listen'),
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.78),
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        Text(
                          _duration.inMilliseconds > 0
                              ? '${_formatDuration(_position)} / ${_formatDuration(_duration)}'
                              : _formatDuration(_position),
                          style: const TextStyle(
                            color: Color(0xFFA7F3D0),
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            fontFeatures: [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (widget.reporterName != null && widget.reporterName!.trim().isNotEmpty) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Icon(Icons.graphic_eq_rounded, size: 14, color: Colors.white.withValues(alpha: 0.75)),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Recorded by ${widget.reporterName}${widget.subtitle != null && widget.subtitle!.trim().isNotEmpty ? ' • ${widget.subtitle}' : ''}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.78),
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildCompactStrip(BuildContext context, double progress) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: isDark
            ? const Color(0xFF064E3B).withValues(alpha: 0.34)
            : const Color(0xFFECFDF5),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isDark
              ? const Color(0xFF10B981).withValues(alpha: 0.38)
              : const Color(0xFFA7F3D0),
        ),
      ),
      child: Row(
        children: [
          GestureDetector(
            onTap: _togglePlayPause,
            child: Container(
              width: 38,
              height: 38,
              decoration: const BoxDecoration(
                color: AppColors.primary,
                shape: BoxShape.circle,
              ),
              child: _isLoading
                  ? const Padding(
                      padding: EdgeInsets.all(10),
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : Icon(
                      _isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                      color: Colors.white,
                      size: 22,
                    ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.mic_rounded,
                      size: 13,
                      color: isDark ? const Color(0xFF34D399) : AppColors.primary,
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        _hasError
                            ? 'Voice Note (tap play to retry)'
                            : 'Attached Voice Note',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: isDark ? Colors.white : const Color(0xFF065F46),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _duration.inMilliseconds > 0
                          ? '${_formatDuration(_position)} / ${_formatDuration(_duration)}'
                          : _formatDuration(_position),
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: isDark ? const Color(0xFF6EE7B7) : const Color(0xFF047857),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                LayoutBuilder(
                  builder: (ctx, constraints) {
                    return GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onTapDown: (details) {
                        if (constraints.maxWidth > 0) {
                          _seekToFraction(
                            details.localPosition.dx / constraints.maxWidth,
                          );
                        }
                      },
                      child: SizedBox(
                        height: 20,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: List.generate(22, (i) {
                            final frac = i / 22;
                            final active = frac <= progress;
                            final h = 6 + (_waveformHeights[i % _waveformHeights.length] * 13);
                            return Expanded(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 1.2),
                                child: Container(
                                  height: h,
                                  decoration: BoxDecoration(
                                    color: active
                                        ? AppColors.primary
                                        : (isDark
                                            ? Colors.white.withValues(alpha: 0.25)
                                            : AppColors.primary.withValues(alpha: 0.25)),
                                    borderRadius: BorderRadius.circular(2),
                                  ),
                                ),
                              ),
                            );
                          }),
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          InkWell(
            onTap: _cycleSpeed,
            borderRadius: BorderRadius.circular(10),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
              decoration: BoxDecoration(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.12)
                    : AppColors.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                '${_playbackRate == 1.0 ? '1' : _playbackRate}x',
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  color: isDark ? const Color(0xFF6EE7B7) : AppColors.primaryDark,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
