import 'dart:async';
import 'dart:io';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../constants/app_colors.dart';
import '../services/voice_audio_cache.dart';
import '../storage/secure_storage_service.dart';

/// Professional Fix9ja Voice Note Player.
/// - [isStandalone] == true: Full-bleed dark-emerald civic audio stage (when posted alone without photo/video).
/// - [isStandalone] == false: Sleek compact waveform strip (when attached alongside a photo or video, or in preview).
///
/// Key Android reliability guarantees:
/// - Caches downloaded voice clips locally via [VoiceAudioCache] (0 repeat downloads across scrolls & restarts).
/// - Uses Android Media3 / ExoPlayer (`VideoPlayerController.file`) as primary decoder for
///   Opus-in-MP4 (`ftypisom` + `Opus`), AAC/M4A, WebM/Opus, and OGG streams — avoiding Android's
///   legacy `MediaPlayer` silent decoding failures — with automatic fallback to `AudioPlayer`.
/// - Lazily allocates native players only when Play is tapped (never allocates on feed scroll).
/// - Coordinates single active playback across all feed cards.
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
  static _Fix9jaVoiceNoteCardState? _activePlayerCard;

  static const List<double> _waveformHeights = [
    0.32, 0.58, 0.44, 0.86, 0.62, 0.95, 0.50, 0.78, 0.40, 0.88,
    0.66, 0.48, 0.92, 0.72, 0.54, 0.84, 0.38, 0.76, 0.60, 0.90,
    0.46, 0.70, 0.52, 0.82, 0.36, 0.64, 0.42, 0.56,
  ];

  AudioPlayer? _audioPlayer;
  VideoPlayerController? _exoController;
  bool _usingExoPlayer = false;
  CachedAudioAsset? _cachedAsset;

  StreamSubscription<Duration>? _posSub;
  StreamSubscription<Duration>? _durSub;
  StreamSubscription<void>? _completeSub;
  StreamSubscription<PlayerState>? _stateSub;

  bool _isPlaying = false;
  bool _isLoading = false;
  bool _hasError = false;
  String? _errorMessage;
  double _playbackRate = 1.0;
  Duration _position = Duration.zero;
  Duration _duration = Duration.zero;
  int _playEpoch = 0;

  @override
  void initState() {
    super.initState();
    if (widget.initialDuration != null) {
      _duration = widget.initialDuration!;
    }
  }

  Future<AudioPlayer> _ensureAudioPlayer() async {
    final existing = _audioPlayer;
    if (existing != null) return existing;

    final player = AudioPlayer();
    _audioPlayer = player;
    try {
      await player.setReleaseMode(ReleaseMode.stop);
      await player.setAudioContext(
        AudioContext(
          android: const AudioContextAndroid(
            isSpeakerphoneOn: false,
            stayAwake: false,
            contentType: AndroidContentType.music,
            usageType: AndroidUsageType.media,
            audioFocus: AndroidAudioFocus.gain,
          ),
          iOS: AudioContextIOS(
            category: AVAudioSessionCategory.playback,
            options: const {AVAudioSessionOptions.defaultToSpeaker},
          ),
        ),
      );
    } catch (_) {}

    _posSub = player.onPositionChanged.listen((pos) {
      if (mounted && !_usingExoPlayer) {
        setState(() => _position = pos);
      }
    });
    _durSub = player.onDurationChanged.listen((dur) {
      if (mounted && !_usingExoPlayer && dur.inMilliseconds > 0) {
        setState(() => _duration = dur);
      }
    });
    _completeSub = player.onPlayerComplete.listen((_) {
      if (mounted && !_usingExoPlayer) {
        setState(() {
          _isPlaying = false;
          _position = Duration.zero;
        });
      }
    });
    _stateSub = player.onPlayerStateChanged.listen((st) {
      if (!mounted || _usingExoPlayer) return;
      final playing = st == PlayerState.playing;
      if (playing != _isPlaying) {
        setState(() => _isPlaying = playing);
      }
    });
    return player;
  }

  void _onExoUpdated() {
    final ctrl = _exoController;
    if (!mounted || ctrl == null || !_usingExoPlayer) return;
    final val = ctrl.value;
    if (val.hasError) {
      setState(() {
        _isPlaying = false;
        _isLoading = false;
        _hasError = true;
        _errorMessage = 'Audio playback interrupted. Tap Retry.';
      });
      return;
    }
    final dur = val.duration;
    final pos = val.position;
    final completed = dur.inMilliseconds > 0 &&
        pos.inMilliseconds >= (dur.inMilliseconds - 150) &&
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

  Future<void> _disposeAudioPlayer() async {
    await _posSub?.cancel();
    await _durSub?.cancel();
    await _completeSub?.cancel();
    await _stateSub?.cancel();
    _posSub = null;
    _durSub = null;
    _completeSub = null;
    _stateSub = null;

    final old = _audioPlayer;
    _audioPlayer = null;
    if (old != null) {
      try {
        await old.stop();
      } catch (_) {}
      try {
        await old.dispose();
      } catch (_) {}
    }
  }

  Future<void> _pauseFromExternalCoordinator() async {
    if (!mounted) return;
    try {
      if (_usingExoPlayer && _exoController != null) {
        await _exoController!.pause();
      } else if (_audioPlayer != null) {
        await _audioPlayer!.pause();
      }
    } catch (_) {}
    if (mounted && _isPlaying) {
      setState(() => _isPlaying = false);
    }
  }

  @override
  void didUpdateWidget(covariant Fix9jaVoiceNoteCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.audioSource != widget.audioSource) {
      _playEpoch++;
      _cachedAsset = null;
      _usingExoPlayer = false;
      _disposeExo();
      _audioPlayer?.stop();
      setState(() {
        _isPlaying = false;
        _isLoading = false;
        _hasError = false;
        _errorMessage = null;
        _position = Duration.zero;
        _duration = widget.initialDuration ?? Duration.zero;
      });
    }
  }

  @override
  void dispose() {
    if (identical(_activePlayerCard, this)) {
      _activePlayerCard = null;
    }
    _playEpoch++;
    _disposeExo();
    _disposeAudioPlayer();
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final totalSecs = d.inSeconds.clamp(0, 3599);
    final mins = (totalSecs ~/ 60).toString().padLeft(2, '0');
    final secs = (totalSecs % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  Future<void> _playFileWithExoPlayer(File file) async {
    await _audioPlayer?.stop();
    await _disposeExo();
    final ctrl = VideoPlayerController.file(file);
    _exoController = ctrl;
    _usingExoPlayer = true;
    await ctrl.initialize().timeout(const Duration(seconds: 12));
    await ctrl.setLooping(false);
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

  Future<void> _playFileWithAudioPlayer(File file) async {
    await _disposeExo();
    _usingExoPlayer = false;
    final player = await _ensureAudioPlayer();
    await player.stop();
    await player.play(DeviceFileSource(file.path), volume: 1.0);
    if (_playbackRate != 1.0) {
      try {
        await player.setPlaybackRate(_playbackRate);
      } catch (_) {}
    }
  }

  Future<void> _togglePlayPause({bool forceRetry = false}) async {
    if (_isLoading) return;
    final opEpoch = ++_playEpoch;

    try {
      // 1. Pause if currently playing
      if (_isPlaying && !forceRetry) {
        if (_usingExoPlayer && _exoController != null) {
          await _exoController!.pause();
        } else if (_audioPlayer != null) {
          await _audioPlayer!.pause();
        }
        if (mounted) setState(() => _isPlaying = false);
        return;
      }

      // Pause any other playing voice card first
      if (_activePlayerCard != null && !identical(_activePlayerCard, this)) {
        await _activePlayerCard!._pauseFromExternalCoordinator();
      }
      _activePlayerCard = this;

      // 2. Resume already-initialized ExoPlayer instance
      if (!forceRetry &&
          _usingExoPlayer &&
          _exoController != null &&
          _exoController!.value.isInitialized &&
          !_exoController!.value.hasError) {
        if (_duration > Duration.zero &&
            _position.inMilliseconds >= _duration.inMilliseconds - 150) {
          await _exoController!.seekTo(Duration.zero);
        }
        await _exoController!.play();
        if (mounted && _playEpoch == opEpoch) {
          setState(() {
            _isPlaying = true;
            _hasError = false;
            _errorMessage = null;
          });
        }
        return;
      }

      // 3. Resume paused AudioPlayer instance
      if (!forceRetry &&
          !_usingExoPlayer &&
          _audioPlayer != null &&
          _position > Duration.zero &&
          _duration > Duration.zero &&
          _position < _duration) {
        await _audioPlayer!.resume();
        if (mounted && _playEpoch == opEpoch) {
          setState(() {
            _isPlaying = true;
            _hasError = false;
            _errorMessage = null;
          });
        }
        return;
      }

      if (mounted) {
        setState(() {
          _isLoading = true;
          _hasError = false;
          _errorMessage = null;
        });
      }

      // 4. Resolve & cache audio asset locally (0 network bytes if already cached!)
      CachedAudioAsset? asset = forceRetry ? null : _cachedAsset;
      if (asset == null || !await asset.file.exists()) {
        String? token;
        try {
          token = await SecureStorageService().getAuthToken();
        } catch (_) {}
        asset = await VoiceAudioCache.resolveAudioAsset(
          widget.audioSource,
          authToken: token,
        );
        _cachedAsset = asset;
      }

      if (!mounted || _playEpoch != opEpoch) return;

      // 5. Play using the optimal Android/iOS decoder with automatic cross-engine fallback:
      //    Media3/ExoPlayer handles Opus-in-MP4 (Chrome MediaRecorder), AAC/M4A (Android),
      //    WebM/Opus, and OGG reliably without MediaPlayer's silent failures.
      if (asset.prefersExoPlayer) {
        try {
          await _playFileWithExoPlayer(asset.file);
        } catch (_) {
          await _playFileWithAudioPlayer(asset.file);
        }
      } else {
        try {
          await _playFileWithAudioPlayer(asset.file);
        } catch (_) {
          await _playFileWithExoPlayer(asset.file);
        }
      }

      if (!mounted || _playEpoch != opEpoch) return;
      setState(() {
        _isLoading = false;
        _isPlaying = true;
        _hasError = false;
        _errorMessage = null;
      });
    } on VoiceAudioLoadException catch (e) {
      if (!mounted || _playEpoch != opEpoch) return;
      setState(() {
        _isLoading = false;
        _isPlaying = false;
        _hasError = true;
        _errorMessage = e.message;
      });
    } catch (_) {
      if (!mounted || _playEpoch != opEpoch) return;
      setState(() {
        _isLoading = false;
        _isPlaying = false;
        _hasError = true;
        _errorMessage = 'Could not play this voice report. Tap Retry.';
      });
    }
  }

  Future<void> _cycleSpeed() async {
    final next = _playbackRate == 1.0
        ? 1.5
        : (_playbackRate == 1.5 ? 2.0 : 1.0);
    setState(() => _playbackRate = next);
    try {
      if (_usingExoPlayer && _exoController != null) {
        await _exoController!.setPlaybackSpeed(next);
      } else if (_audioPlayer != null && _isPlaying) {
        await _audioPlayer!.setPlaybackRate(next);
      }
    } catch (_) {}
  }

  Future<void> _seekToFraction(double fraction) async {
    if (_duration.inMilliseconds <= 0) return;
    final targetMs = (_duration.inMilliseconds * fraction.clamp(0.0, 1.0)).round();
    final target = Duration(milliseconds: targetMs);
    setState(() => _position = target);
    try {
      if (_usingExoPlayer && _exoController != null) {
        await _exoController!.seekTo(target);
      } else if (_audioPlayer != null) {
        await _audioPlayer!.seek(target);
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
              Semantics(
                button: true,
                label: _isPlaying ? 'Pause voice report' : 'Play voice report',
                child: GestureDetector(
                  onTap: () => _togglePlayPause(forceRetry: _hasError),
                  child: Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: _hasError ? const Color(0xFFEF4444) : const Color(0xFF10B981),
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(
                          color: (_hasError
                                  ? const Color(0xFFEF4444)
                                  : const Color(0xFF10B981))
                              .withValues(alpha: 0.4),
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
                            _hasError
                                ? Icons.refresh_rounded
                                : (_isPlaying
                                    ? Icons.pause_rounded
                                    : Icons.play_arrow_rounded),
                            color: Colors.white,
                            size: 30,
                          ),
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
                        Expanded(
                          child: Text(
                            _isLoading
                                ? 'Loading audio...'
                                : (_hasError
                                    ? (_errorMessage ?? 'Audio failed — tap Retry')
                                    : (_isPlaying
                                        ? 'Playing voice report...'
                                        : 'Tap play to listen')),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: _hasError
                                  ? const Color(0xFFFCA5A5)
                                  : Colors.white.withValues(alpha: 0.8),
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        if (_hasError)
                          TextButton(
                            onPressed: () => _togglePlayPause(forceRetry: true),
                            style: TextButton.styleFrom(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              minimumSize: const Size(0, 28),
                              foregroundColor: Colors.white,
                              backgroundColor: Colors.white.withValues(alpha: 0.16),
                            ),
                            child: const Text(
                              'Retry',
                              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
                            ),
                          )
                        else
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
          color: _hasError
              ? AppColors.accentRed.withValues(alpha: 0.5)
              : (isDark
                  ? const Color(0xFF10B981).withValues(alpha: 0.38)
                  : const Color(0xFFA7F3D0)),
        ),
      ),
      child: Row(
        children: [
          Semantics(
            button: true,
            label: _isPlaying ? 'Pause attached voice note' : 'Play attached voice note',
            child: GestureDetector(
              onTap: () => _togglePlayPause(forceRetry: _hasError),
              child: Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: _hasError ? AppColors.accentRed : AppColors.primary,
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
                        _hasError
                            ? Icons.refresh_rounded
                            : (_isPlaying
                                ? Icons.pause_rounded
                                : Icons.play_arrow_rounded),
                        color: Colors.white,
                        size: 22,
                      ),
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
                      _hasError ? Icons.error_outline_rounded : Icons.mic_rounded,
                      size: 13,
                      color: _hasError
                          ? AppColors.accentRed
                          : (isDark ? const Color(0xFF34D399) : AppColors.primary),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        _isLoading
                            ? 'Loading voice note...'
                            : (_hasError
                                ? (_errorMessage ?? 'Audio unavailable — tap retry')
                                : 'Attached Voice Note'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: _hasError
                              ? AppColors.accentRed
                              : (isDark ? Colors.white : const Color(0xFF065F46)),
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
          if (_hasError)
            TextButton(
              onPressed: () => _togglePlayPause(forceRetry: true),
              style: TextButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                minimumSize: const Size(0, 28),
              ),
              child: const Text(
                'Retry',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800),
              ),
            )
          else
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
