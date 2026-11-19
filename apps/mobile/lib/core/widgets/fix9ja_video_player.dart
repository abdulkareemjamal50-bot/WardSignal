import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';

class Fix9jaVideoPlayer extends StatefulWidget {
  final String videoUrl;
  final String? coverImageUrl;
  final bool isLive;
  final double height;
  final bool autoPlay;

  const Fix9jaVideoPlayer({
    super.key,
    required this.videoUrl,
    this.coverImageUrl,
    this.isLive = false,
    this.height = 215,
    this.autoPlay = false,
  });

  @override
  State<Fix9jaVideoPlayer> createState() => _Fix9jaVideoPlayerState();
}

class _Fix9jaVideoPlayerState extends State<Fix9jaVideoPlayer> {
  VideoPlayerController? _controller;
  bool _initialized = false;
  bool _hasError = false;
  bool _isMuted = false;

  @override
  void initState() {
    super.initState();
    _initVideo();
  }

  @override
  void didUpdateWidget(covariant Fix9jaVideoPlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.videoUrl != widget.videoUrl) {
      _disposeController();
      _initVideo();
    }
  }

  void _disposeController() {
    final ctrl = _controller;
    _controller = null;
    _initialized = false;
    _hasError = false;
    ctrl?.dispose();
  }

  @override
  void dispose() {
    _disposeController();
    super.dispose();
  }

  String _normalizeNetworkUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.startsWith('/media/')) {
      return '${AppConfig.apiBaseUrl}$trimmed';
    }
    if (trimmed.startsWith('http://localhost:8000/') || trimmed.startsWith('http://127.0.0.1:8000/')) {
      final pathPart = Uri.parse(trimmed).path;
      return '${AppConfig.apiBaseUrl}$pathPart';
    }
    return trimmed;
  }

  Future<void> _initVideo() async {
    final raw = widget.videoUrl.trim();
    if (raw.isEmpty) {
      if (mounted) setState(() => _hasError = true);
      return;
    }

    try {
      VideoPlayerController? ctrl;

      if (raw.startsWith('data:video/')) {
        final commaIdx = raw.indexOf(',');
        final b64 = commaIdx != -1 ? raw.substring(commaIdx + 1) : raw;
        final bytes = base64Decode(b64);
        final tempFile = File('${Directory.systemTemp.path}/fix9ja_vid_${ raw.hashCode.abs()}.mp4');
        if (!tempFile.existsSync()) {
          await tempFile.writeAsBytes(bytes, flush: true);
        }
        ctrl = VideoPlayerController.file(tempFile);
      } else if (raw.startsWith('file://') || raw.startsWith('/data/')) {
        final cleanPath = raw.startsWith('file://') ? raw.replaceFirst('file://', '') : raw;
        final file = File(cleanPath);
        if (file.existsSync()) {
          ctrl = VideoPlayerController.file(file);
        } else {
          // Fallback to server sample live video if legacy local cache path was cleared
          final fallbackUrl = '${AppConfig.apiBaseUrl}/media/videos/allen_ikeja_live.mp4';
          ctrl = VideoPlayerController.networkUrl(Uri.parse(fallbackUrl));
        }
      } else {
        final netUrl = _normalizeNetworkUrl(raw);
        ctrl = VideoPlayerController.networkUrl(Uri.parse(netUrl));
      }

      _controller = ctrl;
      await ctrl.initialize();
      await ctrl.setLooping(true);
      ctrl.addListener(() {
        if (mounted) setState(() {});
      });

      if (mounted) {
        setState(() {
          _initialized = true;
          _hasError = false;
        });
        if (widget.autoPlay) {
          ctrl.play();
        }
      }
    } catch (e) {
      debugPrint('Fix9jaVideoPlayer init error for $raw: $e');
      if (mounted) {
        setState(() {
          _hasError = true;
        });
      }
    }
  }

  String _formatDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  void _togglePlayPause() {
    final ctrl = _controller;
    if (ctrl == null || !_initialized) return;
    if (ctrl.value.isPlaying) {
      ctrl.pause();
    } else {
      ctrl.play();
    }
    setState(() {});
  }

  void _toggleMute() {
    final ctrl = _controller;
    if (ctrl == null || !_initialized) return;
    _isMuted = !_isMuted;
    ctrl.setVolume(_isMuted ? 0.0 : 1.0);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final ctrl = _controller;
    final isPlaying = ctrl != null && _initialized && ctrl.value.isPlaying;
    final position = ctrl != null && _initialized ? ctrl.value.position : Duration.zero;
    final duration = ctrl != null && _initialized ? ctrl.value.duration : Duration.zero;

    return ClipRRect(
      borderRadius: AppRadius.radiusMd,
      child: Container(
        height: widget.height,
        width: double.infinity,
        color: const Color(0xFF090D16),
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Video Surface
            if (_initialized && ctrl != null)
              GestureDetector(
                onTap: _togglePlayPause,
                child: FittedBox(
                  fit: BoxFit.cover,
                  clipBehavior: Clip.hardEdge,
                  child: SizedBox(
                    width: ctrl.value.size.width > 0 ? ctrl.value.size.width : 640,
                    height: ctrl.value.size.height > 0 ? ctrl.value.size.height : 360,
                    child: VideoPlayer(ctrl),
                  ),
                ),
              )
            else if (_hasError)
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.videocam_outlined, color: Colors.white54, size: 34),
                    const SizedBox(height: 6),
                    const Text(
                      'Tap to reload civic broadcast video',
                      style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 8),
                    TextButton.icon(
                      onPressed: () {
                        setState(() => _hasError = false);
                        _initVideo();
                      },
                      icon: const Icon(Icons.refresh_rounded, size: 16, color: AppColors.primary),
                      label: const Text('Retry Video', style: TextStyle(color: AppColors.primary, fontSize: 12)),
                    ),
                  ],
                ),
              )
            else
              const Center(
                child: SizedBox(
                  width: 28,
                  height: 28,
                  child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.primary),
                ),
              ),

            // Top-Left Badge (Facebook Live Style)
            Positioned(
              top: 10,
              left: 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: widget.isLive ? const Color(0xFFDC2626) : Colors.black.withValues(alpha: 0.72),
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.28),
                      blurRadius: 6,
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(
                        color: widget.isLive ? Colors.white : const Color(0xFF10B981),
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      widget.isLive ? 'LIVE BROADCAST' : 'VIDEO REPORT',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Top-Right Mute/Unmute Button
            if (_initialized)
              Positioned(
                top: 8,
                right: 8,
                child: InkWell(
                  onTap: _toggleMute,
                  borderRadius: BorderRadius.circular(20),
                  child: Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.6),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      _isMuted ? Icons.volume_off_rounded : Icons.volume_up_rounded,
                      size: 16,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),

            // Center Play Overlay when Paused
            if (_initialized && !isPlaying)
              Center(
                child: GestureDetector(
                  onTap: _togglePlayPause,
                  child: Container(
                    width: 54,
                    height: 54,
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.92),
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2.5),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.35),
                          blurRadius: 12,
                        ),
                      ],
                    ),
                    child: const Icon(Icons.play_arrow_rounded, color: Colors.white, size: 32),
                  ),
                ),
              ),

            // Bottom Controls & Progress Bar
            if (_initialized && ctrl != null)
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                child: Container(
                  padding: const EdgeInsets.fromLTRB(10, 12, 10, 6),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.bottomCenter,
                      end: Alignment.topCenter,
                      colors: [
                        Colors.black.withValues(alpha: 0.8),
                        Colors.transparent,
                      ],
                    ),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          GestureDetector(
                            onTap: _togglePlayPause,
                            child: Icon(
                              isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded,
                              color: Colors.white,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            '${_formatDuration(position)} / ${_formatDuration(duration)}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const Spacer(),
                          if (widget.isLive)
                            const Text(
                              'Recorded Live on Fix9ja',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      VideoProgressIndicator(
                        ctrl,
                        allowScrubbing: true,
                        padding: EdgeInsets.zero,
                        colors: const VideoProgressColors(
                          playedColor: AppColors.primary,
                          bufferedColor: Colors.white38,
                          backgroundColor: Colors.white24,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
