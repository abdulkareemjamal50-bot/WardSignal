import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:video_player/video_player.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';
import '../services/audio_service_provider.dart';
import '../../features/reports/presentation/controllers/report_detail_controller.dart';
import '../../features/reports/data/models/report_model.dart';

class Fix9jaVideoPlayer extends StatefulWidget {
  final String videoUrl;
  final String? coverImageUrl;
  final bool isLive;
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
    this.height = 215,
    this.autoPlay = false,
    this.reportId,
    this.title,
    this.reporterName,
    this.publicArea,
    this.createdAt,
    this.updatedAt,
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
                          widget.isLive ? 'LIVE' : 'VIDEO',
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
  final String? reportId;
  final String title;
  final String reporterName;
  final String publicArea;
  final String timeSubtitle;

  const _FullscreenLiveVideoDialog({
    required this.controller,
    required this.initialized,
    required this.isLive,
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
  bool _isMuted = false;
  Timer? _livePollTimer;
  Uint8List? _liveFrameBytes;
  int _viewersCount = 1;

  @override
  void initState() {
    super.initState();
    widget.controller?.addListener(_onTick);
    if (widget.isLive && widget.reportId != null) {
      _startLivePolling();
    }
  }

  void _startLivePolling() {
    _pollLiveState();
    _livePollTimer = Timer.periodic(const Duration(milliseconds: 900), (_) => _pollLiveState());
  }

  Future<void> _pollLiveState() async {
    if (!mounted || widget.reportId == null) return;
    try {
      final repo = ref.read(reportsRepositoryProvider);
      final state = await repo.getLiveState(widget.reportId!);
      if (!mounted) return;
      if (state['liveFrame'] != null && state['liveFrame'] is String) {
        final frameStr = state['liveFrame'] as String;
        if (frameStr.contains(',')) {
          final b64 = frameStr.split(',').last;
          setState(() {
            _liveFrameBytes = base64Decode(b64);
          });
        }
      }
      if (state['viewersCount'] != null) {
        setState(() {
          _viewersCount = (state['viewersCount'] as num).toInt();
        });
      }
    } catch (_) {}
  }

  void _onTick() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _livePollTimer?.cancel();
    widget.controller?.removeListener(_onTick);
    _commentController.dispose();
    super.dispose();
  }

  String _formatDuration(Duration d) {
    final mins = d.inMinutes.remainder(60).toString().padLeft(2, '0');
    final secs = d.inSeconds.remainder(60).toString().padLeft(2, '0');
    return '$mins:$secs';
  }

  void _submitLiveComment() {
    final text = _commentController.text.trim();
    if (text.isEmpty || widget.reportId == null) return;
    ref.read(reportDetailProvider(widget.reportId!).notifier).postComment(text);
    ref.read(audioServiceProvider).playClickSound();
    _commentController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final ctrl = widget.controller;
    final isPlaying = ctrl != null && widget.initialized && ctrl.value.isPlaying;
    final pos = ctrl != null && widget.initialized ? ctrl.value.position : Duration.zero;
    final dur = ctrl != null && widget.initialized ? ctrl.value.duration : Duration.zero;

    final detailState = widget.reportId != null ? ref.watch(reportDetailProvider(widget.reportId!)) : null;
    final List<ReportCommentModel> comments = detailState?.report?.comments ?? const [];

    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Fullscreen Video Surface
            if (ctrl != null && widget.initialized)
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
              Center(
                child: Image.memory(
                  _liveFrameBytes!,
                  fit: BoxFit.contain,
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
                      widget.isLive ? 'Connecting to live broadcast stream...' : 'Loading video evidence...',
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
                                  color: widget.isLive ? const Color(0xFFDC2626) : AppColors.primary,
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  widget.isLive ? 'LIVE' : 'VIDEO',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                              ),
                              if (widget.isLive) ...[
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
                  if (comments.isNotEmpty)
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 130),
                      child: ListView.builder(
                        shrinkWrap: true,
                        itemCount: comments.length > 4 ? 4 : comments.length,
                        itemBuilder: (ctx, i) {
                          final c = comments[comments.length - (comments.length > 4 ? 4 : comments.length) + i];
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

                  const SizedBox(height: 8),

                  // Scrubbing Progress Bar & Play/Pause Row
                  if (ctrl != null && widget.initialized)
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
          ],
        ),
      ),
    );
  }
}
