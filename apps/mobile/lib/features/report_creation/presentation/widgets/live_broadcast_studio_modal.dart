import 'dart:convert';
import 'dart:async';
import 'dart:io';
import 'dart:ui' as ui;
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';

class LiveBroadcastStudioModal extends ConsumerStatefulWidget {
  final String locationTag;
  final Function(String videoPath, String durationStr, String fileSizeStr) onVideoSaved;

  const LiveBroadcastStudioModal({
    super.key,
    required this.locationTag,
    required this.onVideoSaved,
  });

  @override
  ConsumerState<LiveBroadcastStudioModal> createState() => _LiveBroadcastStudioModalState();
}

class _LiveBroadcastStudioModalState extends ConsumerState<LiveBroadcastStudioModal> with WidgetsBindingObserver {
  List<CameraDescription> _cameras = [];
  CameraController? _cameraController;
  int _selectedCameraIndex = 0;
  bool _isCameraInitialized = false;
  bool _isBroadcasting = false;
  bool _isFlashOn = false;
  int _secondsElapsed = 0;
  Timer? _timer;
  String? _errorMessage;

  // Post-broadcast Facebook Live state
  bool _showPostSummary = false;
  String? _recordedVideoPath;
  String _recordedDurationStr = '00:00';
  String _recordedSizeStr = '0 MB';
  bool _isPosting = false;
  String? _activeLiveReportId;
  Timer? _liveHeartbeatTimer;
  Timer? _liveFramePushTimer;
  final GlobalKey _previewKey = GlobalKey();
  bool _isFlipping = false;
  int _activeViewers = 1;

  final TextEditingController _titleController = TextEditingController();
  final TextEditingController _descController = TextEditingController();
  String _selectedCategoryName = 'Roads & Craters';
  String _selectedSeverity = 'HIGH';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      _cameras = await availableCameras();
      if (_cameras.isNotEmpty) {
        final backCameraIndex = _cameras.indexWhere((c) => c.lensDirection == CameraLensDirection.back);
        _selectedCameraIndex = backCameraIndex != -1 ? backCameraIndex : 0;
        await _setupController(_cameras[_selectedCameraIndex]);
      } else {
        setState(() {
          _errorMessage = 'No hardware cameras detected on this device.';
        });
      }
    } catch (e) {
      debugPrint('Camera init error: $e');
      setState(() {
        _errorMessage = 'Camera hardware access error: $e';
      });
    }
  }

  Future<void> _setupController(CameraDescription cameraDescription) async {
    final prevController = _cameraController;
    if (prevController != null) {
      await prevController.dispose();
    }

    final controller = CameraController(
      cameraDescription,
      ResolutionPreset.medium,
      enableAudio: true,
    );

    try {
      await controller.initialize();
      if (!mounted) return;
      setState(() {
        _cameraController = controller;
        _isCameraInitialized = true;
        _errorMessage = null;
        _isFlashOn = false;
      });
    } catch (e) {
      debugPrint('Error initializing camera controller: $e');
      if (!mounted) return;
      setState(() {
        _errorMessage = 'Could not access camera preview. You can still record video via native camera.';
        _isCameraInitialized = false;
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final CameraController? controller = _cameraController;
    if (controller == null || !controller.value.isInitialized) return;

    if (state == AppLifecycleState.inactive) {
      controller.dispose();
    } else if (state == AppLifecycleState.resumed) {
      _setupController(controller.description);
    }
  }

  Future<void> _toggleFlashlight() async {
    final controller = _cameraController;
    if (controller == null || !controller.value.isInitialized) return;

    ref.read(audioServiceProvider).playClickSound();

    try {
      if (_isFlashOn) {
        await controller.setFlashMode(FlashMode.off);
        setState(() => _isFlashOn = false);
      } else {
        await controller.setFlashMode(FlashMode.torch);
        setState(() => _isFlashOn = true);
      }
    } catch (e) {
      debugPrint('Error toggling flashlight: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Flashlight is not supported on this camera lens.')),
        );
      }
    }
  }

  Future<void> _flipCamera() async {
    if (_cameras.length < 2 || _isFlipping) return;
    _isFlipping = true;
    ref.read(audioServiceProvider).playClickSound();

    final prev = _cameraController;
    final wasRecording = _isBroadcasting && (prev?.value.isRecordingVideo ?? false);

    _selectedCameraIndex = (_selectedCameraIndex + 1) % _cameras.length;
    final nextDesc = _cameras[_selectedCameraIndex];

    setState(() {
      _isCameraInitialized = false;
    });

    try {
      if (wasRecording && prev != null) {
        try {
          await prev.stopVideoRecording();
        } catch (_) {}
      }

      await prev?.dispose();

      final controller = CameraController(
        nextDesc,
        ResolutionPreset.medium,
        enableAudio: true,
      );

      await controller.initialize();
      if (!mounted) return;

      if (wasRecording) {
        try {
          await controller.startVideoRecording();
        } catch (_) {}
      }

      setState(() {
        _cameraController = controller;
        _isCameraInitialized = true;
        _errorMessage = null;
        _isFlashOn = false;
      });
    } catch (e) {
      debugPrint('Error flipping camera: $e');
      if (mounted) {
        _setupController(_cameras[_selectedCameraIndex]);
      }
    } finally {
      _isFlipping = false;
    }
  }

  Future<void> _captureAndPushLiveFrame() async {
    if (!mounted || !_isBroadcasting || _activeLiveReportId == null) return;
    try {
      final boundary = _previewKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
      if (boundary == null || boundary.debugNeedsPaint) return;
      final image = await boundary.toImage(pixelRatio: 0.35);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) return;
      final bytes = byteData.buffer.asUint8List();
      final b64 = base64Encode(bytes);
      final dataUrl = 'data:image/png;base64,$b64';
      final repo = ref.read(reportsRepositoryProvider);
      await repo.pushLiveFrame(_activeLiveReportId!, dataUrl);
    } catch (_) {}
  }

  Future<void> _startBroadcast() async {
    final controller = _cameraController;
    if (controller == null || !controller.value.isInitialized) {
      _fallbackNativeVideoRecord();
      return;
    }

    ref.read(audioServiceProvider).playSuccessSound();

    try {
      await controller.startVideoRecording();
      setState(() {
        _isBroadcasting = true;
        _secondsElapsed = 0;
      });

      _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
        if (!mounted) {
          timer.cancel();
          return;
        }
        setState(() => _secondsElapsed++);
      });

      // Synchronize live incident creation with backend so other residents/staff are notified immediately
      final authState = ref.read(authNotifierProvider);
      final repo = ref.read(reportsRepositoryProvider);
      final loc = widget.locationTag.isNotEmpty ? widget.locationTag : 'Nigeria Community';

      if (authState.isAuthenticated) {
        try {
          final categoriesAsync = await ref.read(categoriesProvider.future);
          String categoryId = '1';
          if (categoriesAsync.isNotEmpty) {
            final match = categoriesAsync.firstWhere(
              (c) => c.name.toLowerCase().contains(_selectedCategoryName.toLowerCase().split(' ').first),
              orElse: () => categoriesAsync.first,
            );
            categoryId = match.id;
          }

          final created = await repo.createReport(
            title: 'Live Camera Report: Defect in $loc',
            description: 'Live continuous broadcast stream on Fix9ja civic network.',
            categoryId: categoryId,
            severity: 'CRITICAL',
            publicArea: loc,
            isLive: true,
          );
          _activeLiveReportId = created.id;

          // Start continuous live frame streaming (800ms) for real-device viewers
          _liveFramePushTimer = Timer.periodic(const Duration(milliseconds: 800), (_) => _captureAndPushLiveFrame());

          _liveHeartbeatTimer = Timer.periodic(const Duration(milliseconds: 1500), (t) async {
            if (!mounted || !_isBroadcasting || _activeLiveReportId == null) {
              t.cancel();
              return;
            }
            try {
              final state = await repo.getLiveState(_activeLiveReportId!);
              if (mounted && state['viewersCount'] != null) {
                setState(() {
                  _activeViewers = (state['viewersCount'] as num).toInt();
                });
              }
            } catch (_) {}
          });
        } catch (err) {
          debugPrint('Error initializing live broadcast report: $err');
        }
      }
    } catch (e) {
      debugPrint('Failed to start video recording: $e');
      _fallbackNativeVideoRecord();
    }
  }

  Future<void> _fallbackNativeVideoRecord() async {
    try {
      final picker = ImagePicker();
      final video = await picker.pickVideo(
        source: ImageSource.camera,
        maxDuration: const Duration(minutes: 5),
      );
      if (video != null && mounted) {
        final file = File(video.path);
        final sizeBytes = await file.length();
        final sizeMb = (sizeBytes / (1024 * 1024)).toStringAsFixed(1);
        const durationStr = '01:30';

        _preparePostSummary(video.path, durationStr, '$sizeMb MB');
      }
    } catch (e) {
      debugPrint('Native recording fallback failed: $e');
    }
  }

  Future<void> _stopBroadcast() async {
    final controller = _cameraController;
    if (controller == null || !controller.value.isRecordingVideo) return;

    _timer?.cancel();
    _liveHeartbeatTimer?.cancel();
    _liveFramePushTimer?.cancel();
    ref.read(audioServiceProvider).playSuccessSound();

    try {
      final XFile recordedFile = await controller.stopVideoRecording();
      final file = File(recordedFile.path);
      final sizeBytes = await file.length();
      final sizeMb = (sizeBytes / (1024 * 1024)).toStringAsFixed(1);

      final minutes = (_secondsElapsed ~/ 60).toString().padLeft(2, '0');
      final seconds = (_secondsElapsed % 60).toString().padLeft(2, '0');
      final durationStr = '$minutes:$seconds';

      if (_activeLiveReportId != null) {
        // Automatically save recorded replay to existing live report on backend (Facebook-style auto-save)
        try {
          String? encodedVideoDataUrl;
          if (file.existsSync()) {
            final bytes = await file.readAsBytes();
            encodedVideoDataUrl = 'data:video/mp4;base64,${base64Encode(bytes)}';
          }
          final repo = ref.read(reportsRepositoryProvider);
          await repo.updateLiveMedia(
            _activeLiveReportId!,
            videoUrl: encodedVideoDataUrl,
            isLive: false,
          );
          ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
          ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);
        } catch (saveErr) {
          debugPrint('Error auto-saving live replay: $saveErr');
        }
      }

      _preparePostSummary(recordedFile.path, durationStr, '$sizeMb MB');
    } catch (e) {
      debugPrint('Error stopping broadcast video: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Failed to save recorded broadcast: $e')),
        );
      }
    }
  }

  void _preparePostSummary(String path, String duration, String size) {
    final loc = widget.locationTag.isNotEmpty ? widget.locationTag : 'Nigeria Civic Network';
    _recordedVideoPath = path;
    _recordedDurationStr = duration;
    _recordedSizeStr = size;
    _titleController.text = 'Live Civic Broadcast: Infrastructure Defect at $loc';
    _descController.text = 'Live on-the-scene civic transmission recorded by verified citizen on Fix9ja network.';

    setState(() {
      _isBroadcasting = false;
      _showPostSummary = true;
    });

    // Also call onVideoSaved so CreateReportScreen keeps the video file ready
    widget.onVideoSaved(path, duration, size);
  }

  Future<void> _postLiveVideoToFeed() async {
    final authState = ref.read(authNotifierProvider);
    if (!authState.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please sign in to publish live broadcasts.')),
      );
      return;
    }

    setState(() => _isPosting = true);
    final audio = ref.read(audioServiceProvider);

    try {
      final repo = ref.read(reportsRepositoryProvider);
      final categoriesAsync = await ref.read(categoriesProvider.future);
      String categoryId = '1';
      if (categoriesAsync.isNotEmpty) {
        final match = categoriesAsync.firstWhere(
          (c) => c.name.toLowerCase().contains(_selectedCategoryName.toLowerCase().split(' ').first),
          orElse: () => categoriesAsync.first,
        );
        categoryId = match.id;
      }

      String? encodedVideoDataUrl;
      if (_recordedVideoPath != null) {
        final vFile = File(_recordedVideoPath!);
        if (vFile.existsSync()) {
          final bytes = await vFile.readAsBytes();
          encodedVideoDataUrl = 'data:video/mp4;base64,${base64Encode(bytes)}';
        }
      }

      final created = await repo.createReport(
        title: _titleController.text.trim().isNotEmpty
            ? _titleController.text.trim()
            : 'Live Civic Broadcast',
        description: _descController.text.trim(),
        categoryId: categoryId,
        severity: _selectedSeverity,
        publicArea: widget.locationTag.isNotEmpty ? widget.locationTag : 'Nigeria Civic Network',
        videoUrl: encodedVideoDataUrl ?? (_recordedVideoPath != null ? 'file://$_recordedVideoPath' : null),
        isLive: false,
      );

      audio.playSuccessSound();

      // Refresh public feed & user reports
      ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);

      if (mounted) {
        showPhoneTopNotificationBanner(
          context,
          title: 'Live Broadcast Saved to Feed',
          message: 'Your live video (#${created.id.substring(0, created.id.length > 8 ? 8 : created.id.length)}) is now live on the community feed.',
        );
        Navigator.pop(context);
        context.go('/app/feed');
      }
    } catch (e) {
      audio.playErrorSound();
      if (mounted) {
        setState(() => _isPosting = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error posting broadcast: $e')),
        );
      }
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _liveHeartbeatTimer?.cancel();
    _liveFramePushTimer?.cancel();
    _cameraController?.dispose();
    _titleController.dispose();
    _descController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_showPostSummary) {
      return _buildFacebookLiveSummaryScreen();
    }

    return PopScope(
      canPop: !_isBroadcasting,
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) {
          _timer?.cancel();
          _cameraController?.dispose();
        }
      },
      child: Container(
        height: MediaQuery.of(context).size.height * 0.94,
        decoration: const BoxDecoration(
          color: Colors.black,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Live Hardware Camera Viewfinder
            if (_isCameraInitialized && _cameraController != null)
              Center(
                child: RepaintBoundary(
                  key: _previewKey,
                  child: CameraPreview(_cameraController!),
                ),
              )
            else
              Container(
                color: const Color(0xFF0F172A),
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const CircularProgressIndicator(color: AppColors.primary),
                        const SizedBox(height: 18),
                        Text(
                          _errorMessage ?? 'Initializing Camera Hardware...',
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.white70, fontSize: 13),
                        ),
                        if (_errorMessage != null) ...[
                          const SizedBox(height: 16),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                            ),
                            icon: const Icon(Icons.videocam_rounded),
                            label: const Text('Record via Native Device Camera'),
                            onPressed: _fallbackNativeVideoRecord,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),

            // Top Bar Overlay
            Positioned(
              top: 18,
              left: 16,
              right: 16,
              child: Row(
                children: [
                  if (_isBroadcasting)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDC2626),
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(0xFFDC2626).withValues(alpha: 0.45),
                            blurRadius: 10,
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 8,
                            height: 8,
                            decoration: const BoxDecoration(
                              color: Colors.white,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 6),
                          const Text(
                            'LIVE',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 0.8,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${(_secondsElapsed ~/ 60).toString().padLeft(2, '0')}:${(_secondsElapsed % 60).toString().padLeft(2, '0')}',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              fontFamily: 'monospace',
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                            decoration: BoxDecoration(
                              color: Colors.black38,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.remove_red_eye_rounded, size: 11, color: Colors.white),
                                const SizedBox(width: 3),
                                Text(
                                  '$_activeViewers',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    )
                  else
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: Colors.black.withValues(alpha: 0.5),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.white24),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.sensors_rounded, color: Color(0xFF10B981), size: 14),
                          SizedBox(width: 6),
                          Text(
                            'STUDIO READY',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  const Spacer(),
                  // Flashlight toggle button (Real torch)
                  IconButton(
                    style: IconButton.styleFrom(backgroundColor: Colors.black45),
                    icon: Icon(
                      _isFlashOn ? Icons.flash_on_rounded : Icons.flash_off_rounded,
                      color: _isFlashOn ? Colors.amber : Colors.white,
                    ),
                    onPressed: _toggleFlashlight,
                  ),
                  const SizedBox(width: 6),
                  // Camera flip (front/back)
                  if (_cameras.length > 1)
                    IconButton(
                      style: IconButton.styleFrom(backgroundColor: Colors.black45),
                      icon: const Icon(Icons.flip_camera_ios_rounded, color: Colors.white),
                      onPressed: _flipCamera,
                    ),
                  const SizedBox(width: 6),
                  // Close modal
                  IconButton(
                    style: IconButton.styleFrom(backgroundColor: Colors.black45),
                    icon: const Icon(Icons.close_rounded, color: Colors.white),
                    onPressed: () {
                      if (_isBroadcasting) {
                        showDialog(
                          context: context,
                          builder: (c) => AlertDialog(
                            title: const Text('Discard Live Broadcast?'),
                            content: const Text('Broadcasting is currently in progress. Do you want to end and discard this video?'),
                            actions: [
                              TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancel')),
                              TextButton(
                                onPressed: () {
                                  Navigator.pop(c);
                                  _timer?.cancel();
                                  _cameraController?.stopVideoRecording();
                                  Navigator.pop(context);
                                },
                                child: const Text('Discard', style: TextStyle(color: Colors.red)),
                              ),
                            ],
                          ),
                        );
                      } else {
                        Navigator.pop(context);
                      }
                    },
                  ),
                ],
              ),
            ),

            // Bottom Area Controls
            Positioned(
              bottom: 24,
              left: 20,
              right: 20,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Location Tag Watermark
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.location_on_rounded, size: 14, color: Color(0xFF6EE7B7)),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            widget.locationTag.isNotEmpty ? widget.locationTag : 'Nigeria Civic Network',
                            style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w600),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Main Action Button
                  if (!_isBroadcasting)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFDC2626),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                          elevation: 6,
                        ),
                        icon: const Icon(Icons.sensors_rounded, size: 22),
                        label: const Text(
                          'START LIVE BROADCAST',
                          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, letterSpacing: 0.8),
                        ),
                        onPressed: _startBroadcast,
                      ),
                    )
                  else
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF059669),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                          elevation: 6,
                        ),
                        icon: const Icon(Icons.stop_circle_rounded, size: 22),
                        label: const Text(
                          'END LIVE VIDEO',
                          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14, letterSpacing: 0.8),
                        ),
                        onPressed: _stopBroadcast,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Facebook Live Style Summary & Instant Post Screen
  Widget _buildFacebookLiveSummaryScreen() {
    final categories = [
      'Roads & Craters',
      'Flooding & Drainage',
      'Power & Lights',
      'Waste & Sanitation',
      'Public Health',
    ];

    return Container(
      height: MediaQuery.of(context).size.height * 0.94,
      decoration: const BoxDecoration(
        color: Color(0xFF0F172A),
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: SafeArea(
        child: Column(
          children: [
            // Top Bar
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                children: [
                  const Icon(Icons.check_circle_rounded, color: Color(0xFF10B981), size: 24),
                  const SizedBox(width: 8),
                  const Expanded(
                    child: Text(
                      'Live Broadcast Finished',
                      style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w800),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Colors.white70),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),

            Expanded(
              child: ListView(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                children: [
                  if (_recordedVideoPath != null) ...[
                    Fix9jaVideoPlayer(
                      videoUrl: 'file://$_recordedVideoPath',
                      isLive: true,
                      height: 195,
                      autoPlay: true,
                    ),
                    const SizedBox(height: 14),
                  ],
                  // Broadcast Stats Pill Card
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _buildStatColumn('DURATION', _recordedDurationStr),
                        _buildStatColumn('SIZE', _recordedSizeStr),
                        _buildStatColumn('FORMAT', '1080p MP4'),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),

                  // Title Field
                  const Text(
                    'BROADCAST TITLE',
                    style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _titleController,
                    style: const TextStyle(color: Colors.white, fontSize: 14),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: Colors.white.withValues(alpha: 0.07),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                      hintText: 'Enter title for your live video...',
                      hintStyle: const TextStyle(color: Colors.white38),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Description Field
                  const Text(
                    'NARATIVE / CITIZEN REPORT',
                    style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _descController,
                    maxLines: 2,
                    style: const TextStyle(color: Colors.white, fontSize: 13.5),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: Colors.white.withValues(alpha: 0.07),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide.none),
                      hintText: 'Describe what you documented live...',
                      hintStyle: const TextStyle(color: Colors.white38),
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Category Selector
                  const Text(
                    'INFRASTRUCTURE CATEGORY',
                    style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: categories.map((cat) {
                      final isSelected = _selectedCategoryName == cat;
                      return ChoiceChip(
                        label: Text(cat),
                        selected: isSelected,
                        selectedColor: AppColors.primary,
                        backgroundColor: Colors.white.withValues(alpha: 0.08),
                        labelStyle: TextStyle(
                          color: isSelected ? Colors.white : Colors.white70,
                          fontSize: 12,
                          fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                        ),
                        onSelected: (val) {
                          if (val) setState(() => _selectedCategoryName = cat);
                        },
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 16),

                  // Urgency Selector
                  const Text(
                    'DEFECT SEVERITY',
                    style: TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 0.8),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((sev) {
                      final isSelected = _selectedSeverity == sev;
                      return Expanded(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: InkWell(
                            onTap: () => setState(() => _selectedSeverity = sev),
                            borderRadius: BorderRadius.circular(10),
                            child: Container(
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              decoration: BoxDecoration(
                                color: isSelected ? const Color(0xFFDC2626) : Colors.white.withValues(alpha: 0.08),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(
                                  color: isSelected ? const Color(0xFFDC2626) : Colors.white12,
                                ),
                              ),
                              child: Text(
                                sev,
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: isSelected ? Colors.white : Colors.white60,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ),
            ),

            // Facebook Live Post Buttons
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: const BoxDecoration(
                color: Color(0xFF0F172A),
                border: Border(top: BorderSide(color: Colors.white12)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // 1. Post to Community Feed (Facebook Live primary action)
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF059669),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        elevation: 4,
                      ),
                      icon: _isPosting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.send_rounded, size: 20),
                      label: Text(
                        _isPosting ? 'POSTING TO FEED...' : 'POST LIVE VIDEO TO FEED',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14, letterSpacing: 0.6),
                      ),
                      onPressed: _isPosting ? null : _postLiveVideoToFeed,
                    ),
                  ),
                  const SizedBox(height: 10),

                  // 2. Secondary action: Save Draft & Edit in Wizard
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          style: OutlinedButton.styleFrom(
                            foregroundColor: Colors.white70,
                            side: const BorderSide(color: Colors.white24),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                          onPressed: () {
                            Navigator.pop(context); // Close studio, video already passed to wizard
                          },
                          child: const Text('Edit in Wizard', style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600)),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextButton(
                          style: TextButton.styleFrom(
                            foregroundColor: Colors.red.shade300,
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                          onPressed: () {
                            if (_recordedVideoPath != null) {
                              try {
                                File(_recordedVideoPath!).deleteSync();
                              } catch (_) {}
                            }
                            Navigator.pop(context);
                          },
                          child: const Text('Discard Video', style: TextStyle(fontSize: 12.5)),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatColumn(String label, String value) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label,
          style: const TextStyle(color: Colors.white38, fontSize: 10, fontWeight: FontWeight.w700, letterSpacing: 0.5),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w800),
        ),
      ],
    );
  }
}
