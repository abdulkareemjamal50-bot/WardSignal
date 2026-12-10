import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:video_player/video_player.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';
import '../services/audio_service.dart';
import '../services/audio_service_provider.dart';
import '../services/replay_disk_cache.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/reports/domain/repositories/reports_repository.dart';
import '../../features/reports/presentation/controllers/report_detail_controller.dart';
import '../../features/reports/presentation/controllers/reports_controller.dart';
import '../../features/reports/data/models/report_model.dart';

class Fix9jaVideoPlayer extends StatefulWidget {
  final String videoUrl;
  final String? coverImageUrl;
  final bool isLive;
  final String replayStatus;
  final String? replayError;
  final double height;
  final bool autoPlay;
  final String? reportId;
  final String? title;
  final String? reporterName;
  final String? publicArea;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  const Fix9jaVideoPlayer({
    super.key,
    required this.videoUrl,
    this.coverImageUrl,
    this.isLive = false,
    this.replayStatus = 'NONE',
    this.replayError,
    this.height = 215,
    this.autoPlay = false,
    this.reportId,
    this.title,
    this.reporterName,
    this.publicArea,
    this.createdAt,
    this.updatedAt,
  });

  /// Opens the fullscreen Facebook-style Live / Saved Replay room directly
  /// (e.g. from a resident's pulsing LIVE circle in the Stories bar).
  static void openLiveRoom(BuildContext context, ReportModel report) {
    showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close Fullscreen Video',
      barrierColor: Colors.black.withValues(alpha: 0.92),
      transitionDuration: const Duration(milliseconds: 220),
      pageBuilder: (ctx, anim1, anim2) {
        return _FullscreenLiveVideoDialog(
          controller: null,
          initialized: false,
          isLive: report.isLive,
          initialVideoUrl: report.videoUrl,
          reportId: report.id,
          title: report.title,
          reporterName: report.reporterName ?? 'Resident',
          publicArea: report.publicArea ?? 'Nigeria Civic Network',
          timeSubtitle: report.isLive ? 'Live Broadcast • Active now' : 'Saved Replay',
        );
      },
    );
  }

  @override
  State<Fix9jaVideoPlayer> createState() => _Fix9jaVideoPlayerState();
}

class _Fix9jaVideoPlayerState extends State<Fix9jaVideoPlayer> {
  VideoPlayerController? _controller;
  bool _initialized = false;
  bool _hasError = false;
  bool _isMuted = false;
  bool _hasRequestedPlayback = false;

  @override
  void initState() {
    super.initState();
    // Egress optimization: never eagerly download replay MP4s on feed scroll.
    // Only auto-initialize when autoPlay is explicitly requested.
    if (widget.autoPlay && !widget.isLive && widget.videoUrl.trim().isNotEmpty) {
      _hasRequestedPlayback = true;
      _initVideo(playWhenReady: true);
    }
  }

  @override
  void didUpdateWidget(covariant Fix9jaVideoPlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.videoUrl != widget.videoUrl ||
        oldWidget.replayStatus != widget.replayStatus) {
      _disposeController();
      if (widget.autoPlay && !widget.isLive && widget.videoUrl.trim().isNotEmpty) {
        _hasRequestedPlayback = true;
        _initVideo(playWhenReady: true);
      } else {
        _hasRequestedPlayback = false;
      }
    }
  }

  void _disposeController() {
    final ctrl = _controller;
    _controller = null;
    _initialized = false;
    _hasError = false;
    ctrl?.dispose();
  }

  void _startLazyPlayback() {
    if (_hasRequestedPlayback && _initialized && _controller != null) {
      _controller!.play();
      return;
    }
    if (mounted) {
      setState(() {
        _hasRequestedPlayback = true;
        _hasError = false;
      });
    }
    _initVideo(playWhenReady: true);
  }

  @override
  void dispose() {
    _disposeController();
    super.dispose();
  }

  String _normalizeNetworkUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.startsWith('/')) {
      return '${AppConfig.apiBaseUrl}$trimmed';
    }
    if (trimmed.startsWith('http://localhost:8000/') || trimmed.startsWith('http://127.0.0.1:8000/')) {
      final pathPart = Uri.parse(trimmed).path;
      return '${AppConfig.apiBaseUrl}$pathPart';
    }
    return trimmed;
  }

  bool get _isProcessingState =>
      !widget.isLive && widget.replayStatus.toUpperCase() == 'PROCESSING';

  bool get _isFailedState =>
      !widget.isLive && widget.replayStatus.toUpperCase() == 'FAILED';

  Future<void> _initVideo({bool playWhenReady = false}) async {
    final raw = widget.videoUrl.trim();
    if (_isProcessingState) {
      if (mounted) {
        setState(() {
          _initialized = false;
          _hasError = false;
        });
      }
      return;
    }
    if (raw.isEmpty) {
      if (widget.isLive) {
        // Active live broadcast before saved replay MP4 exists — show live room entry card
        if (mounted) {
          setState(() {
            _initialized = false;
            _hasError = false;
          });
        }
        return;
      }
      if (mounted) setState(() => _hasError = true);
      return;
    }

    try {
      VideoPlayerController? ctrl;

      if (raw.startsWith('data:video/')) {
        final commaIdx = raw.indexOf(',');
        final b64 = commaIdx != -1 ? raw.substring(commaIdx + 1) : raw;
        final bytes = base64Decode(b64);
        final tempFile = File('${Directory.systemTemp.path}/fix9ja_vid_${raw.hashCode.abs()}.mp4');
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
          if (mounted) setState(() => _hasError = true);
          return;
        }
      } else {
        final netUrl = _normalizeNetworkUrl(raw);
        final cachedFile = await ReplayDiskCache.resolvePlayableFileOrNull(netUrl);
        if (cachedFile != null && cachedFile.existsSync()) {
          ctrl = VideoPlayerController.file(cachedFile);
        } else {
          ctrl = VideoPlayerController.networkUrl(Uri.parse(netUrl));
        }
      }

      _controller = ctrl;
      await ctrl.initialize();
      await ctrl.setLooping(false);
      ctrl.addListener(() {
        if (mounted) setState(() {});
      });

      if (mounted) {
        setState(() {
          _initialized = true;
          _hasError = false;
        });
        if (widget.autoPlay || playWhenReady) {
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

  String _formatTimeAgo(DateTime? dt) {
    if (dt == null) return 'Just now';
    final diff = DateTime.now().difference(dt.toLocal());
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return DateFormat('dd MMM, hh:mm a').format(dt.toLocal());
  }

  String _buildFacebookTimeSubtitle() {
    final created = widget.createdAt?.toLocal();
    final updated = (widget.updatedAt ?? widget.createdAt)?.toLocal();
    if (created == null) {
      return widget.isLive ? 'Live Broadcast • Active now' : 'Video Evidence';
    }
    final clockStr = DateFormat('hh:mm a').format(created);
    final seenAgo = _formatTimeAgo(updated);
    return widget.isLive
        ? 'Broadcast $clockStr • Last seen $seenAgo'
        : 'Recorded $clockStr • Updated $seenAgo';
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

  void _openFullscreenPopup() {
    final ctrl = _controller;
    if (ctrl != null && _initialized) {
      if (!ctrl.value.isPlaying) {
        ctrl.play();
      }
    }
    showGeneralDialog(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close Fullscreen Video',
      barrierColor: Colors.black.withValues(alpha: 0.92),
      transitionDuration: const Duration(milliseconds: 240),
      pageBuilder: (ctx, anim1, anim2) {
        return _FullscreenLiveVideoDialog(
          controller: _controller,
          initialized: _initialized,
          isLive: widget.isLive,
          reportId: widget.reportId,
          title: widget.title ?? (widget.isLive ? 'Live Civic Broadcast' : 'Civic Video Report'),
          reporterName: widget.reporterName ?? 'Verified Citizen',
          publicArea: widget.publicArea ?? 'Nigeria Civic Network',
          timeSubtitle: _buildFacebookTimeSubtitle(),
        );
      },
    );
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
            // Video Surface — Tapping pops up Fullscreen Facebook Live Theater View
            if (_initialized && ctrl != null)
              Stack(
                fit: StackFit.expand,
                children: [
                  GestureDetector(
                    onTap: _openFullscreenPopup,
                    child: FittedBox(
                      fit: BoxFit.cover,
                      clipBehavior: Clip.hardEdge,
                      child: SizedBox(
                        width: ctrl.value.size.width > 0 ? ctrl.value.size.width : 640,
                        height: ctrl.value.size.height > 0 ? ctrl.value.size.height : 360,
                        child: VideoPlayer(ctrl),
                      ),
                    ),
                  ),
                  if (ctrl.value.isBuffering)
                    const IgnorePointer(
                      child: Center(
                        child: SizedBox(
                          width: 28,
                          height: 28,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.5,
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                    ),
                ],
              )
            else if (widget.isLive && widget.videoUrl.trim().isEmpty)
              GestureDetector(
                onTap: _openFullscreenPopup,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (widget.coverImageUrl != null &&
                        widget.coverImageUrl!.trim().isNotEmpty &&
                        (widget.coverImageUrl!.trim().startsWith('http') ||
                            widget.coverImageUrl!.trim().startsWith('/media/') ||
                            widget.coverImageUrl!.trim().startsWith('/api/')))
                      CachedNetworkImage(
                        imageUrl: _normalizeNetworkUrl(widget.coverImageUrl!),
                        fit: BoxFit.cover,
                        errorWidget: (_, __, ___) => Container(color: const Color(0xFF090D16)),
                      )
                    else
                      Container(
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [Color(0xFF1F0A0A), Color(0xFF090D16)],
                          ),
                        ),
                      ),
                    Container(color: Colors.black.withValues(alpha: 0.45)),
                    Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 58,
                            height: 58,
                            decoration: BoxDecoration(
                              color: const Color(0xFFDC2626),
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2.5),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFFDC2626).withValues(alpha: 0.45),
                                  blurRadius: 18,
                                ),
                              ],
                            ),
                            child: const Icon(Icons.sensors_rounded, color: Colors.white, size: 30),
                          ),
                          const SizedBox(height: 10),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: Colors.white24),
                            ),
                            child: const Text(
                              'Tap to Watch Live Broadcast',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              )
            else if (_isProcessingState)
              const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SizedBox(
                        width: 28,
                        height: 28,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.5,
                          color: Color(0xFF10B981),
                        ),
                      ),
                      SizedBox(height: 10),
                      Text(
                        'Processing Live Replay...',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Finalizing MP4 recording to persistent storage.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white70, fontSize: 11.5),
                      ),
                    ],
                  ),
                ),
              )
            else if (_isFailedState || _hasError)
              Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.videocam_off_rounded, color: Colors.white54, size: 32),
                      const SizedBox(height: 6),
                      Text(
                        (widget.replayError != null && widget.replayError!.trim().isNotEmpty)
                            ? widget.replayError!.trim()
                            : (widget.videoUrl.trim().isEmpty
                                ? 'Replay video is unavailable for this broadcast.'
                                : 'Could not load replay video. Check your connection and retry.'),
                        textAlign: TextAlign.center,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white70,
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (widget.videoUrl.trim().isNotEmpty) ...[
                        const SizedBox(height: 8),
                        TextButton.icon(
                          onPressed: () {
                            setState(() => _hasError = false);
                            _initVideo();
                          },
                          icon: const Icon(Icons.refresh_rounded, size: 16, color: AppColors.primary),
                          label: const Text(
                            'Retry Playback',
                            style: TextStyle(color: AppColors.primary, fontSize: 12),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              )
            else if (!_hasRequestedPlayback && widget.videoUrl.trim().isNotEmpty)
              GestureDetector(
                onTap: _startLazyPlayback,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (widget.coverImageUrl != null &&
                        widget.coverImageUrl!.trim().isNotEmpty &&
                        (widget.coverImageUrl!.trim().startsWith('http') ||
                            widget.coverImageUrl!.trim().startsWith('/media/') ||
                            widget.coverImageUrl!.trim().startsWith('/api/')))
                      CachedNetworkImage(
                        imageUrl: _normalizeNetworkUrl(widget.coverImageUrl!),
                        fit: BoxFit.cover,
                        errorWidget: (_, __, ___) => Container(color: const Color(0xFF090D16)),
                      )
                    else
                      Container(
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [Color(0xFF06281E), Color(0xFF090D16)],
                          ),
                        ),
                      ),
                    Container(color: Colors.black.withValues(alpha: 0.35)),
                    Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 56,
                            height: 56,
                            decoration: BoxDecoration(
                              color: AppColors.primary.withValues(alpha: 0.92),
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.35),
                                  blurRadius: 14,
                                ),
                              ],
                            ),
                            child: const Icon(
                              Icons.play_arrow_rounded,
                              color: Colors.white,
                              size: 32,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(color: Colors.white24),
                            ),
                            child: const Text(
                              'Tap to Watch Replay',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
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

            // Top-Left Badge (Facebook Live Style + Broadcast Time & Last Seen)
            Positioned(
              top: 10,
              left: 10,
              right: 84,
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                    decoration: BoxDecoration(
                      color: widget.isLive ? const Color(0xFFDC2626) : Colors.black.withValues(alpha: 0.75),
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
                        const SizedBox(width: 5),
                        Text(
                          widget.isLive
                              ? 'LIVE'
                              : (_isProcessingState
                                  ? 'PROCESSING'
                                  : (_isFailedState ? 'UNAVAILABLE' : 'REPLAY')),
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 9.5,
                            fontWeight: FontWeight.w900,
                            letterSpacing: 0.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.65),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Text(
                        _buildFacebookTimeSubtitle(),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 9.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Top-Right Controls: Mute + Fullscreen Expand Button
            if (_initialized)
              Positioned(
                top: 8,
                right: 8,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InkWell(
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
                          size: 15,
                          color: Colors.white,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    InkWell(
                      onTap: _openFullscreenPopup,
                      borderRadius: BorderRadius.circular(20),
                      child: Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.6),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.fullscreen_rounded,
                          size: 16,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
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
                        Colors.black.withValues(alpha: 0.82),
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
                          GestureDetector(
                            onTap: _openFullscreenPopup,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.16),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.open_in_full_rounded, color: Colors.white, size: 11),
                                  SizedBox(width: 4),
                                  Text(
                                    'Watch Fullscreen',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 5),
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

class _FullscreenLiveVideoDialog extends ConsumerStatefulWidget {
  final VideoPlayerController? controller;
  final bool initialized;
  final bool isLive;
  final String? initialVideoUrl;
  final String? reportId;
  final String title;
  final String reporterName;
  final String publicArea;
  final String timeSubtitle;

  const _FullscreenLiveVideoDialog({
    required this.controller,
    required this.initialized,
    required this.isLive,
    this.initialVideoUrl,
    this.reportId,
    required this.title,
    required this.reporterName,
    required this.publicArea,
    required this.timeSubtitle,
  });

  @override
  ConsumerState<_FullscreenLiveVideoDialog> createState() => _FullscreenLiveVideoDialogState();
}

class _FullscreenLiveVideoDialogState extends ConsumerState<_FullscreenLiveVideoDialog> {
  final TextEditingController _commentController = TextEditingController();
  late final IReportsRepository _repo;
  late final AudioService _audioService;
  bool _isDisposed = false;
  bool _isMuted = false;
  Timer? _livePollTimer;
  Timer? _framePollTimer;
  Uint8List? _liveFrameBytes;
  int _lastLiveSeq = -1;
  int _lastFetchedFrameSeq = 0;
  bool _didJoinLive = false;
  bool _isPollingState = false;
  bool _isFetchingFrame = false;
  bool _streamReconnecting = false;
  int _viewersCount = 0;
  int _reactionsCount = 0;
  bool _isLive = true;
  VideoPlayerController? _ownedReplayController;
  bool _ownedReplayInitialized = false;
  bool _replayProcessing = false;
  bool _replayLoadFailed = false;
  String? _loadedReplayUrl;
  late final String _viewerGuestId;
  List<ReportCommentModel> _liveComments = [];
  final List<_FloatingHeartItem> _floatingHearts = [];

  @override
  void initState() {
    super.initState();
    _repo = ref.read(reportsRepositoryProvider);
    _audioService = ref.read(audioServiceProvider);
    _isLive = widget.isLive;
    _viewerGuestId = 'm-guest-${DateTime.now().millisecondsSinceEpoch}-${math.Random().nextInt(9999)}';
    widget.controller?.addListener(_onTick);

    // If opened directly for a saved replay without an external controller, load replay immediately
    if (widget.controller == null &&
        !widget.isLive &&
        widget.initialVideoUrl != null &&
        widget.initialVideoUrl!.trim().isNotEmpty) {
      _loadSavedReplayUrl(widget.initialVideoUrl!.trim());
    }

    if (widget.reportId != null) {
      if (widget.isLive) {
        _didJoinLive = true;
        final authState = ref.read(authNotifierProvider);
        final viewerName = authState.user?.name ?? authState.user?.email.split('@').first ?? 'Resident';
        final viewerAvatar = authState.user?.avatar;
        _repo.joinLive(
          widget.reportId!,
          viewerName: viewerName,
          viewerAvatar: viewerAvatar,
          guestId: _viewerGuestId,
        ).then((state) {
          if (_isDisposed || !mounted || state.isEmpty) return;
          _applyLiveState(state);
        }).catchError((_) {});

        _startLivePolling();
      } else {
        // Saved replay: load lightweight report details once without hitting live-join/live-state polling
        _repo.getReportDetails(widget.reportId!).then((rep) {
          if (_isDisposed || !mounted) return;
          setState(() {
            _liveComments = rep.comments;
            _reactionsCount = rep.reactionsCount;
          });
        }).catchError((_) {});
      }
    }
  }

  void _startLivePolling() {
    _pollLiveState();
    _livePollTimer = Timer.periodic(const Duration(milliseconds: 2500), (_) => _pollLiveState());
    _framePollTimer = Timer.periodic(const Duration(milliseconds: 500), (_) => _pollLiveFrameBinary());
  }

  Future<void> _pollLiveFrameBinary() async {
    if (_isDisposed || !mounted || !_isLive || widget.reportId == null || _isFetchingFrame) return;
    _isFetchingFrame = true;
    try {
      final bytes = await _repo.fetchLiveFrameBytes(
        widget.reportId!,
        seq: _lastFetchedFrameSeq > 0 ? _lastFetchedFrameSeq : null,
      );
      if (!_isDisposed && mounted && bytes != null && bytes.isNotEmpty) {
        if (_lastLiveSeq > _lastFetchedFrameSeq) {
          _lastFetchedFrameSeq = _lastLiveSeq;
        }
        setState(() {
          _liveFrameBytes = Uint8List.fromList(bytes);
          _streamReconnecting = false;
        });
      }
    } catch (_) {
    } finally {
      _isFetchingFrame = false;
    }
  }

  Future<void> _pollLiveState() async {
    if (_isDisposed || !mounted || widget.reportId == null || _isPollingState) return;
    _isPollingState = true;
    try {
      final state = await _repo.getLiveState(widget.reportId!, guestId: _viewerGuestId);
      if (!_isDisposed && mounted) {
        _applyLiveState(state);
      }
    } catch (_) {
      if (!_isDisposed && mounted && _isLive) {
        setState(() => _streamReconnecting = true);
      }
    } finally {
      _isPollingState = false;
    }
  }

  String _normalizeReplayUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.startsWith('/')) {
      return '${AppConfig.apiBaseUrl}$trimmed';
    }
    if (trimmed.startsWith('http://localhost:8000/') ||
        trimmed.startsWith('http://127.0.0.1:8000/')) {
      return '${AppConfig.apiBaseUrl}${Uri.parse(trimmed).path}';
    }
    return trimmed;
  }

  Future<void> _loadSavedReplayUrl(String rawUrl) async {
    final normalized = _normalizeReplayUrl(rawUrl);
    if (normalized.isEmpty || _loadedReplayUrl == normalized || _isDisposed) return;
    _loadedReplayUrl = normalized;

    try {
      VideoPlayerController ctrl;
      if (normalized.startsWith('data:video/')) {
        final commaIdx = normalized.indexOf(',');
        final b64 = commaIdx != -1 ? normalized.substring(commaIdx + 1) : normalized;
        final bytes = base64Decode(b64);
        final tempFile = File(
          '${Directory.systemTemp.path}/fix9ja_replay_${normalized.hashCode.abs()}.mp4',
        );
        if (!tempFile.existsSync()) {
          await tempFile.writeAsBytes(bytes, flush: true);
        }
        ctrl = VideoPlayerController.file(tempFile);
      } else {
        final cachedFile = await ReplayDiskCache.resolvePlayableFileOrNull(normalized);
        if (cachedFile != null && cachedFile.existsSync()) {
          ctrl = VideoPlayerController.file(cachedFile);
        } else {
          ctrl = VideoPlayerController.networkUrl(Uri.parse(normalized));
        }
      }

      await ctrl.initialize();
      if (_isDisposed || !mounted) {
        await ctrl.dispose();
        return;
      }
      await ctrl.setLooping(false);
      ctrl.addListener(_onTick);
      await ctrl.play();

      final old = _ownedReplayController;
      setState(() {
        _ownedReplayController = ctrl;
        _ownedReplayInitialized = true;
        _replayProcessing = false;
        _replayLoadFailed = false;
      });
      old?.removeListener(_onTick);
      old?.dispose();
    } catch (e) {
      debugPrint('Saved replay playback init error: $e');
      if (!_isDisposed && mounted) {
        setState(() {
          _replayProcessing = false;
          _replayLoadFailed = true;
        });
      }
    }
  }

  void _applyLiveState(Map<String, dynamic> state) {
    if (_isDisposed || !mounted) return;

    if (state['liveSeq'] is num) {
      _lastLiveSeq = (state['liveSeq'] as num).toInt();
    }

    if (state['streamHealthy'] is bool && _isLive) {
      final healthy = state['streamHealthy'] as bool;
      if (_streamReconnecting == healthy) {
        setState(() => _streamReconnecting = !healthy);
      }
    }

    if (state['liveFrame'] != null && state['liveFrame'] is String) {
      final frameStr = state['liveFrame'] as String;
      if (frameStr.contains(',')) {
        try {
          final b64 = frameStr.split(',').last;
          setState(() {
            _liveFrameBytes = base64Decode(b64);
            _streamReconnecting = false;
          });
        } catch (_) {}
      }
    }

    if (state['viewersCount'] != null) {
      setState(() {
        _viewersCount = (state['viewersCount'] as num).toInt();
      });
    }

    if (state['reactionsCount'] != null) {
      final newCount = (state['reactionsCount'] as num).toInt();
      if (newCount > _reactionsCount) {
        _spawnHeart('❤️');
      }
      setState(() {
        _reactionsCount = newCount;
      });
    }

    if (state['isLive'] != null) {
      final nextIsLive = state['isLive'] == true;
      if (_isLive && !nextIsLive) {
        // Broadcast just ended! Stop frame polling & transition smoothly to saved replay MP4!
        _framePollTimer?.cancel();
        _livePollTimer?.cancel();
        setState(() {
          _isLive = false;
          _streamReconnecting = false;
          _viewersCount = 0;
        });
        if (!AppConfig.liveReplaySavingAndPlaybackEnabled) {
          return;
        }
        final savedUrl = state['report'] is Map
            ? state['report']['videoUrl']?.toString()
            : null;
        if (savedUrl != null && savedUrl.trim().isNotEmpty) {
          _loadSavedReplayUrl(savedUrl);
        } else {
          setState(() => _replayProcessing = true);
          _retryFetchSavedReplay(attemptsLeft: 5);
        }
      } else {
        setState(() => _isLive = nextIsLive);
      }
    }

    if (state['comments'] != null && state['comments'] is List) {
      final rawList = state['comments'] as List;
      final parsedComments = rawList
          .map((c) => ReportCommentModel.fromJson(Map<String, dynamic>.from(c as Map)))
          .toList();
      setState(() {
        _liveComments = parsedComments;
      });
    }
  }

  Future<void> _retryFetchSavedReplay({int attemptsLeft = 4}) async {
    if (_isDisposed || !mounted || widget.reportId == null || _ownedReplayInitialized) {
      return;
    }
    if (attemptsLeft <= 0) {
      if (!_isDisposed && mounted) {
        setState(() {
          _replayProcessing = false;
          _replayLoadFailed = true;
        });
      }
      return;
    }
    await Future.delayed(const Duration(milliseconds: 3000));
    if (_isDisposed || !mounted || widget.reportId == null) return;
    try {
      final state = await _repo.getLiveState(widget.reportId!, guestId: _viewerGuestId);
      final replayStatus = (state['replayStatus'] ?? '').toString().toUpperCase();
      final savedUrl = state['report'] is Map
          ? state['report']['videoUrl']?.toString()
          : null;
      if (savedUrl != null && savedUrl.trim().isNotEmpty && replayStatus == 'SAVED') {
        await _loadSavedReplayUrl(savedUrl);
        return;
      }
      if (replayStatus == 'FAILED') {
        if (!_isDisposed && mounted) {
          setState(() {
            _replayProcessing = false;
            _replayLoadFailed = true;
          });
        }
        return;
      }
    } catch (_) {}
    _retryFetchSavedReplay(attemptsLeft: attemptsLeft - 1);
  }

  void _spawnHeart(String emoji) {
    if (_isDisposed || !mounted) return;
    final id = DateTime.now().millisecondsSinceEpoch + math.Random().nextInt(9999);
    final right = 20.0 + math.Random().nextInt(60);
    setState(() {
      _floatingHearts.add(_FloatingHeartItem(id: id, right: right, emoji: emoji));
    });
    Future.delayed(const Duration(milliseconds: 1800), () {
      if (!_isDisposed && mounted) {
        setState(() {
          _floatingHearts.removeWhere((h) => h.id == id);
        });
      }
    });
  }

  void _onTick() {
    if (!_isDisposed && mounted) setState(() {});
  }

  @override
  void dispose() {
    _isDisposed = true;
    _livePollTimer?.cancel();
    _framePollTimer?.cancel();
    widget.controller?.removeListener(_onTick);
    _ownedReplayController?.removeListener(_onTick);
    _ownedReplayController?.dispose();
    _commentController.dispose();
    // Safe: uses `_repo` captured in initState(), NEVER `ref.read(...)`!
    if (_didJoinLive && widget.reportId != null) {
      _repo.leaveLive(
        widget.reportId!,
        guestId: _viewerGuestId,
      );
    }
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  Future<void> _submitLiveComment() async {
    if (_isDisposed) return;
    final text = _commentController.text.trim();
    if (text.isEmpty || widget.reportId == null) return;
    _commentController.clear();
    _audioService.playClickSound();

    try {
      final authState = ref.read(authNotifierProvider);
      final user = authState.user;
      final updatedComments = await _repo.addComment(
        widget.reportId!,
        text,
        userName: user?.name,
        userEmail: user?.email,
        userId: user?.id,
      );
      if (!_isDisposed && mounted) {
        setState(() {
          _liveComments = updatedComments;
        });
        ref.read(reportDetailProvider(widget.reportId!).notifier).loadReportDetails(widget.reportId!);
      }
    } catch (_) {}
  }

  Future<void> _sendReaction(String reactionType, String emoji) async {
    if (_isDisposed || widget.reportId == null) return;
    _audioService.playClickSound();
    _spawnHeart(emoji);
    try {
      final res = await _repo.reactToReport(widget.reportId!, reactionType);
      if (!_isDisposed && mounted && res['reactionsCount'] != null) {
        setState(() {
          _reactionsCount = (res['reactionsCount'] as num).toInt();
        });
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final ctrl = _ownedReplayController ?? widget.controller;
    final isCtrlReady =
        _ownedReplayController != null ? _ownedReplayInitialized : widget.initialized;
    final isPlaying = ctrl != null && isCtrlReady && ctrl.value.isPlaying;
    final pos = ctrl != null && isCtrlReady ? ctrl.value.position : Duration.zero;
    final dur = ctrl != null && isCtrlReady ? ctrl.value.duration : Duration.zero;

    final detailState = widget.reportId != null ? ref.watch(reportDetailProvider(widget.reportId!)) : null;
    final List<ReportCommentModel> fallbackComments = detailState?.report?.comments ?? const [];
    final List<ReportCommentModel> activeComments = _liveComments.isNotEmpty ? _liveComments : fallbackComments;

    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Fullscreen Video Surface
            if (ctrl != null && isCtrlReady)
              Center(
                child: AspectRatio(
                  aspectRatio: ctrl.value.aspectRatio > 0 ? ctrl.value.aspectRatio : (16 / 9),
                  child: GestureDetector(
                    onTap: () {
                      if (ctrl.value.isPlaying) {
                        ctrl.pause();
                      } else {
                        ctrl.play();
                      }
                      setState(() {});
                    },
                    child: VideoPlayer(ctrl),
                  ),
                ),
              )
            else if (_liveFrameBytes != null)
              Stack(
                fit: StackFit.expand,
                children: [
                  Center(
                    child: Image.memory(
                      _liveFrameBytes!,
                      fit: BoxFit.contain,
                      gaplessPlayback: true,
                    ),
                  ),
                  if (_streamReconnecting && _isLive)
                    Positioned(
                      top: 84,
                      left: 0,
                      right: 0,
                      child: Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                          decoration: BoxDecoration(
                            color: Colors.amber.shade800.withValues(alpha: 0.9),
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: const Text(
                            'Reconnecting to live stream...',
                            style: TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
                          ),
                        ),
                      ),
                    ),
                ],
              )
            else if (!_isLive && !AppConfig.liveReplaySavingAndPlaybackEnabled)
              const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: 24),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.sensors_off_rounded, color: Colors.white60, size: 42),
                      SizedBox(height: 10),
                      Text(
                        'Live Broadcast Ended',
                        style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      SizedBox(height: 6),
                      Text(
                        'This live session has ended. Replay playback is not enabled in this version.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white70, fontSize: 12.5),
                      ),
                    ],
                  ),
                ),
              )
            else if (_replayLoadFailed)
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.videocam_off_rounded, color: Colors.white54, size: 38),
                    const SizedBox(height: 10),
                    const Text(
                      'Unable to load replay video right now.',
                      style: TextStyle(color: Colors.white70, fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: () {
                        setState(() {
                          _replayLoadFailed = false;
                          _replayProcessing = true;
                          _loadedReplayUrl = null;
                        });
                        if (widget.initialVideoUrl != null && widget.initialVideoUrl!.trim().isNotEmpty) {
                          _loadSavedReplayUrl(widget.initialVideoUrl!);
                        } else {
                          _retryFetchSavedReplay(attemptsLeft: 3);
                        }
                      },
                      icon: const Icon(Icons.refresh_rounded, size: 16, color: Colors.white),
                      label: const Text('Retry Replay', style: TextStyle(color: Colors.white)),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: Colors.white38),
                      ),
                    ),
                  ],
                ),
              )
            else
              Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const CircularProgressIndicator(color: AppColors.primary),
                    const SizedBox(height: 12),
                    Text(
                      _isLive
                          ? 'Connecting to live broadcast stream...'
                          : (_replayProcessing
                              ? 'Replay processing — saving broadcast video...'
                              : 'Loading saved replay video...'),
                      style: const TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                  ],
                ),
              ),

            // Top Facebook Live Header Overlay (Broadcaster, Location, Time & Last Seen)
            Positioned(
              top: 12,
              left: 14,
              right: 14,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.65),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: Colors.white12),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 18,
                      backgroundColor: AppColors.primary,
                      child: Text(
                        widget.reporterName.isNotEmpty ? widget.reporterName[0].toUpperCase() : 'C',
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800),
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
                              Flexible(
                                child: Text(
                                  widget.reporterName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: _isLive ? const Color(0xFFDC2626) : AppColors.primary,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  _isLive ? 'LIVE' : 'SAVED REPLAY',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ),
                              if (_isLive) ...[
                                const SizedBox(width: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.black45,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: Colors.white24),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.remove_red_eye_rounded, size: 10, color: Colors.white),
                                      const SizedBox(width: 3),
                                      Text(
                                        '$_viewersCount',
                                        style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.bold),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                              if (_reactionsCount > 0) ...[
                                const SizedBox(width: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.black45,
                                    borderRadius: BorderRadius.circular(8),
                                    border: Border.all(color: Colors.white24),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Text('❤️', style: TextStyle(fontSize: 10)),
                                      const SizedBox(width: 3),
                                      Text(
                                        '$_reactionsCount',
                                        style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.bold),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${widget.publicArea} • ${widget.timeSubtitle}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Colors.white70, fontSize: 10.5),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: Icon(
                        _isMuted ? Icons.volume_off_rounded : Icons.volume_up_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
                      onPressed: () {
                        if (ctrl == null) return;
                        _isMuted = !_isMuted;
                        ctrl.setVolume(_isMuted ? 0.0 : 1.0);
                        setState(() {});
                      },
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: Colors.white, size: 22),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ],
                ),
              ),
            ),

            // Bottom Facebook Live Comments Stream + Video Controls + Live Comment Box
            Positioned(
              left: 14,
              right: 14,
              bottom: 12,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Title Banner
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      widget.title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),

                  // Recent Real Live Comments Overlay (Zero Dummy Comments)
                  if (activeComments.isNotEmpty)
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 130),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: activeComments.length > 4 ? 4 : activeComments.length,
                        itemBuilder: (ctx, i) {
                          final c = activeComments[activeComments.length - (activeComments.length > 4 ? 4 : activeComments.length) + i];
                          return Container(
                            margin: const EdgeInsets.only(bottom: 5),
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.65),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: Colors.white12),
                            ),
                            child: RichText(
                              text: TextSpan(
                                children: [
                                  TextSpan(
                                    text: '${c.userName ?? "Citizen"}: ',
                                    style: const TextStyle(
                                      color: Color(0xFF6EE7B7),
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  TextSpan(
                                    text: c.content,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),

                  // Quick Live Reaction Emojis
                  if (widget.reportId != null) ...[
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        _reactionPill('❤️', 'LOVE', () => _sendReaction('LOVE', '❤️')),
                        const SizedBox(width: 6),
                        _reactionPill('👍', 'SUPPORT', () => _sendReaction('SUPPORT', '👍')),
                        const SizedBox(width: 6),
                        _reactionPill('👏', 'CHEER', () => _sendReaction('CHEER', '👏')),
                        const SizedBox(width: 6),
                        _reactionPill('💡', 'INSIGHT', () => _sendReaction('INSIGHT', '💡')),
                        const SizedBox(width: 6),
                        _reactionPill('⚠️', 'URGENT', () => _sendReaction('URGENT', '⚠️')),
                      ],
                    ),
                  ],

                  const SizedBox(height: 8),

                  // Scrubbing Progress Bar & Play/Pause Row
                  if (ctrl != null && isCtrlReady)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.72),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              GestureDetector(
                                onTap: () {
                                  if (ctrl.value.isPlaying) {
                                    ctrl.pause();
                                  } else {
                                    ctrl.play();
                                  }
                                  setState(() {});
                                },
                                child: Icon(
                                  isPlaying ? Icons.pause_circle_filled_rounded : Icons.play_circle_fill_rounded,
                                  color: Colors.white,
                                  size: 28,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                '${_formatDuration(pos)} / ${_formatDuration(dur)}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const Spacer(),
                              const Text(
                                'Full Screen View',
                                style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          VideoProgressIndicator(
                            ctrl,
                            allowScrubbing: true,
                            colors: const VideoProgressColors(
                              playedColor: AppColors.primary,
                              bufferedColor: Colors.white38,
                              backgroundColor: Colors.white24,
                            ),
                          ),
                        ],
                      ),
                    ),

                  // Live Comment Input Bar (if reportId is provided)
                  if (widget.reportId != null) ...[
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: TextField(
                            controller: _commentController,
                            style: const TextStyle(color: Colors.white, fontSize: 13),
                            onSubmitted: (_) => _submitLiveComment(),
                            decoration: InputDecoration(
                              hintText: 'Write a live comment...',
                              hintStyle: const TextStyle(color: Colors.white54, fontSize: 12.5),
                              filled: true,
                              fillColor: Colors.white.withValues(alpha: 0.14),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(color: Colors.white24),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(color: Colors.white24),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(color: AppColors.primary),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        CircleAvatar(
                          radius: 21,
                          backgroundColor: AppColors.primary,
                          child: IconButton(
                            icon: const Icon(Icons.send_rounded, color: Colors.white, size: 18),
                            onPressed: _submitLiveComment,
                          ),
                        ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

            // Floating Hearts Overlay
            for (final heart in _floatingHearts)
              Positioned(
                bottom: 120,
                right: heart.right,
                child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0.0, end: 1.0),
                  duration: const Duration(milliseconds: 1600),
                  builder: (context, val, child) {
                    return Opacity(
                      opacity: (1.0 - val).clamp(0.0, 1.0),
                      child: Transform.translate(
                        offset: Offset(0, -160 * val),
                        child: Text(
                          heart.emoji,
                          style: TextStyle(fontSize: 22 + (val * 8)),
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _reactionPill(String emoji, String type, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.6),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Colors.white24),
        ),
        child: Text(emoji, style: const TextStyle(fontSize: 15)),
      ),
    );
  }
}

class _FloatingHeartItem {
  final int id;
  final double right;
  final String emoji;

  _FloatingHeartItem({required this.id, required this.right, required this.emoji});
}
