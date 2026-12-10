import 'dart:async';
import 'dart:ui' as ui;
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/audio_service.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../controllers/live_broadcast_controller.dart';

class LiveBroadcastStudioModal extends ConsumerStatefulWidget {
  final String locationTag;
  final Function(String videoPath, String durationStr, String fileSizeStr) onVideoSaved;

  const LiveBroadcastStudioModal({
    super.key,
    required this.locationTag,
    required this.onVideoSaved,
  });

  @override
  ConsumerState<LiveBroadcastStudioModal> createState() =>
      _LiveBroadcastStudioModalState();
}

class _LiveBroadcastStudioModalState
    extends ConsumerState<LiveBroadcastStudioModal>
    with WidgetsBindingObserver {
  // Captured once in initState so async callbacks and dispose() NEVER touch `ref`!
  late final LiveBroadcastController _liveController;
  late final AudioService _audioService;

  List<CameraDescription> _cameras = [];
  CameraController? _cameraController;
  int _selectedCameraIndex = 0;
  bool _isCameraInitialized = false;
  bool _isFlashOn = false;
  bool _isFlipping = false;
  bool _isDisposed = false;
  bool _isStoppingCamera = false;
  bool _isSavingMetadata = false;
  String? _cameraError;

  Timer? _frameCaptureTimer;
  final GlobalKey _previewKey = GlobalKey();
  final TextEditingController _titleController = TextEditingController();
  final TextEditingController _descController = TextEditingController();

  final String _selectedCategoryName = 'Roads & Craters';
  final String _selectedSeverity = 'HIGH';
  bool _summaryInitialized = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _liveController = ref.read(liveBroadcastProvider.notifier);
    _audioService = ref.read(audioServiceProvider);

    // Reset any previously completed session so studio opens fresh
    final currentPhase = ref.read(liveBroadcastProvider).phase;
    if (currentPhase == LiveBroadcastPhase.saved ||
        currentPhase == LiveBroadcastPhase.saveFailed) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_isDisposed && mounted) {
          _liveController.resetSession();
        }
      });
    }

    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      _cameras = await availableCameras();
      if (_isDisposed || !mounted) return;

      if (_cameras.isNotEmpty) {
        final backIdx = _cameras.indexWhere(
          (c) => c.lensDirection == CameraLensDirection.back,
        );
        _selectedCameraIndex = backIdx != -1 ? backIdx : 0;
        await _setupController(_cameras[_selectedCameraIndex]);
      } else {
        setState(() {
          _cameraError = 'No hardware cameras detected on this device.';
        });
      }
    } catch (e) {
      debugPrint('Camera init error: $e');
      if (!_isDisposed && mounted) {
        setState(() {
          _cameraError =
              'Camera permission denied or unavailable. Please grant camera & microphone access in Settings.';
        });
      }
    }
  }

  Future<void> _setupController(
    CameraDescription cameraDescription, {
    bool enableAudio = true,
  }) async {
    final prev = _cameraController;
    _cameraController = null;
    if (prev != null) {
      try {
        await prev.dispose();
      } catch (_) {}
    }
    if (_isDisposed) return;

    final controller = CameraController(
      cameraDescription,
      ResolutionPreset.medium,
      enableAudio: enableAudio,
      fps: 24,
      videoBitrate: 900000,
      audioBitrate: 64000,
    );

    try {
      await controller.initialize();
      if (_isDisposed || !mounted) {
        await controller.dispose();
        return;
      }
      setState(() {
        _cameraController = controller;
        _isCameraInitialized = true;
        _cameraError = null;
        _isFlashOn = false;
      });
    } catch (e) {
      debugPrint('Error initializing camera controller: $e');
      try {
        await controller.dispose();
      } catch (_) {}
      if (!_isDisposed && mounted) {
        setState(() {
          _cameraError =
              'Could not access camera preview. Please check camera & microphone permissions.';
          _isCameraInitialized = false;
        });
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_isDisposed) return;
    final ctrl = _cameraController;

    if (state == AppLifecycleState.inactive || state == AppLifecycleState.paused) {
      final liveState = _liveController.currentState;
      if (liveState.isBroadcasting && !_isStoppingCamera) {
        // Safely finalize broadcast so backgrounding never leaves a stale LIVE session
        _stopBroadcast();
      } else if (ctrl != null && ctrl.value.isInitialized) {
        _cameraController = null;
        if (mounted) setState(() => _isCameraInitialized = false);
        ctrl.dispose();
      }
    } else if (state == AppLifecycleState.resumed) {
      if (_cameras.isNotEmpty &&
          _cameraController == null &&
          !_liveController.currentState.isFinalizing &&
          _liveController.currentState.phase != LiveBroadcastPhase.saved) {
        _setupController(
          _cameras[_selectedCameraIndex],
          enableAudio: !_liveController.currentState.isMicMuted,
        );
      }
    }
  }

  Future<void> _toggleFlashlight() async {
    final controller = _cameraController;
    if (controller == null || !controller.value.isInitialized) return;
    _audioService.playClickSound();
    try {
      if (_isFlashOn) {
        await controller.setFlashMode(FlashMode.off);
        if (!_isDisposed && mounted) setState(() => _isFlashOn = false);
      } else {
        await controller.setFlashMode(FlashMode.torch);
        if (!_isDisposed && mounted) setState(() => _isFlashOn = true);
      }
    } catch (_) {
      if (!_isDisposed && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Flashlight is not supported on this camera lens.'),
          ),
        );
      }
    }
  }

  Future<void> _toggleMicrophone() async {
    _audioService.playClickSound();
    _liveController.toggleMicMute();
    final isMuted = _liveController.currentState.isMicMuted;

    // Re-initialize camera with new audio flag cleanly while preserving the live session ID
    if (_cameras.isNotEmpty && !_isFlipping) {
      await _rebindCameraPreservingSession(
        _cameras[_selectedCameraIndex],
        enableAudio: !isMuted,
      );
    }
  }

  Future<void> _flipCamera() async {
    if (_cameras.length < 2 || _isFlipping || _isStoppingCamera) return;
    _audioService.playClickSound();
    _selectedCameraIndex = (_selectedCameraIndex + 1) % _cameras.length;
    await _rebindCameraPreservingSession(
      _cameras[_selectedCameraIndex],
      enableAudio: !_liveController.currentState.isMicMuted,
    );
  }

  /// Switches front/rear camera or mic state WITHOUT terminating the live session,
  /// WITHOUT creating a second post, and WITHOUT losing previously recorded footage.
  Future<void> _rebindCameraPreservingSession(
    CameraDescription targetDesc, {
    required bool enableAudio,
  }) async {
    if (_isFlipping || _isDisposed) return;
    _isFlipping = true;

    final prev = _cameraController;
    final wasBroadcasting = _liveController.currentState.isBroadcasting;
    final wasRecording = wasBroadcasting && (prev?.value.isRecordingVideo ?? false);

    if (!_isDisposed && mounted) {
      setState(() => _isCameraInitialized = false);
    }

    try {
      if (wasRecording && prev != null) {
        try {
          final XFile segFile = await prev.stopVideoRecording();
          // Preserve this segment so multi-lens broadcasts merge cleanly on save!
          _liveController.addRecordedSegment(segFile.path);
        } catch (e) {
          debugPrint('Segment save before lens switch warning: $e');
        }
      }

      _cameraController = null;
      await prev?.dispose();
      if (_isDisposed) return;

      final nextCtrl = CameraController(
        targetDesc,
        ResolutionPreset.medium,
        enableAudio: enableAudio,
        fps: 24,
        videoBitrate: 900000,
        audioBitrate: 64000,
      );
      await nextCtrl.initialize();

      if (_isDisposed || !mounted) {
        await nextCtrl.dispose();
        return;
      }

      if (wasBroadcasting && _liveController.currentState.isBroadcasting) {
        try {
          await nextCtrl.startVideoRecording();
        } catch (e) {
          debugPrint('Resume recording after camera switch warning: $e');
        }
      }

      if (!_isDisposed && mounted) {
        setState(() {
          _cameraController = nextCtrl;
          _isCameraInitialized = true;
          _cameraError = null;
          _isFlashOn = false;
        });
      }
    } catch (e) {
      debugPrint('Error switching camera/mic: $e');
      if (!_isDisposed && mounted) {
        await _setupController(targetDesc, enableAudio: enableAudio);
      }
    } finally {
      _isFlipping = false;
    }
  }

  void _startFrameCaptureLoop() {
    _frameCaptureTimer?.cancel();
    // 1000ms live preview capture loop keeps live monitoring responsive with ~65% less
    // upload bandwidth while local hardware H.264 records at full 24 FPS for the replay MP4.
    _frameCaptureTimer = Timer.periodic(
      const Duration(milliseconds: 1000),
      (_) => _captureCurrentFrame(),
    );
  }

  Future<void> _captureCurrentFrame() async {
    if (_isDisposed || !mounted || !_isCameraInitialized || _isFlipping) return;
    if (!_liveController.currentState.isBroadcasting) return;
    if (_liveController.currentState.activeReportId == null) return;

    try {
      final renderObj = _previewKey.currentContext?.findRenderObject();
      if (renderObj is! RenderRepaintBoundary || renderObj.debugNeedsPaint) {
        return;
      }
      final image = await renderObj.toImage(pixelRatio: 0.20);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      image.dispose();
      if (byteData == null || _isDisposed) return;

      // Delegate upload to lifecycle-independent controller (never uses widget ref!)
      _liveController.pushFrameBytes(byteData.buffer.asUint8List());
    } catch (_) {}
  }

  Future<void> _startBroadcast() async {
    final controller = _cameraController;
    if (controller == null || !controller.value.isInitialized) {
      await _fallbackNativeVideoRecord();
      return;
    }

    _audioService.playSuccessSound();

    try {
      await controller.startVideoRecording();
      if (_isDisposed) {
        try {
          await controller.stopVideoRecording();
        } catch (_) {}
        return;
      }

      await _liveController.startSession(
        locationTag: widget.locationTag,
        categoryName: _selectedCategoryName,
      );

      if (!_isDisposed && mounted && _liveController.currentState.isBroadcasting) {
        _startFrameCaptureLoop();
      }
    } catch (e) {
      debugPrint('Failed to start video recording: $e');
      if (!_isDisposed && mounted) {
        await _fallbackNativeVideoRecord();
      }
    }
  }

  Future<void> _fallbackNativeVideoRecord() async {
    try {
      final picker = ImagePicker();
      final video = await picker.pickVideo(
        source: ImageSource.camera,
        maxDuration: const Duration(minutes: 5),
      );
      if (video == null) return;
      await _liveController.finalizeAndSaveBroadcast(lastSegmentPath: video.path);
      if (!_isDisposed && mounted) {
        _populateSummaryFieldsIfNeeded(_liveController.currentState);
      }
    } catch (e) {
      debugPrint('Native recording fallback failed: $e');
    }
  }

  Future<void> _stopBroadcast({bool discard = false}) async {
    if (_isStoppingCamera) return;
    _isStoppingCamera = true;
    _frameCaptureTimer?.cancel();
    _frameCaptureTimer = null;

    if (!discard) {
      _audioService.playSuccessSound();
    }

    String? lastSegmentPath;
    final ctrl = _cameraController;
    if (ctrl != null && ctrl.value.isRecordingVideo) {
      try {
        final XFile recorded = await ctrl.stopVideoRecording();
        lastSegmentPath = recorded.path;
      } catch (e) {
        debugPrint('Camera stopVideoRecording warning: $e');
      }
    }

    // Hand off finalization & replay persistence to lifecycle-independent controller!
    // Even if this modal is popped or disposed mid-upload, this completes safely.
    await _liveController.finalizeAndSaveBroadcast(
      lastSegmentPath: lastSegmentPath,
      discard: discard,
    );

    _isStoppingCamera = false;

    if (!_isDisposed && mounted) {
      final s = _liveController.currentState;
      if (discard) {
        Navigator.of(context).maybePop();
      } else {
        _populateSummaryFieldsIfNeeded(s);
        if (s.finalVideoPath != null) {
          widget.onVideoSaved(s.finalVideoPath!, s.durationStr, s.fileSizeStr);
        }
      }
    }
  }

  void _populateSummaryFieldsIfNeeded(LiveBroadcastState s) {
    if (_isDisposed || !mounted || _summaryInitialized) return;
    _summaryInitialized = true;
    final loc = widget.locationTag.isNotEmpty
        ? widget.locationTag
        : 'Nigeria Civic Network';
    _titleController.text =
        s.savedReport?.title ?? 'Live Civic Broadcast: Defect at $loc';
    _descController.text = s.savedReport?.description ??
        'Live on-the-scene civic transmission recorded on Fix9ja network.';
  }

  Future<void> _finishAndSaveDetails() async {
    if (_isSavingMetadata || _isDisposed) return;

    final authState = ref.read(authNotifierProvider);
    if (!authState.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please sign in to publish live broadcasts.'),
        ),
      );
      return;
    }

    final titleText = _titleController.text.trim();
    final descText = _descController.text.trim();
    setState(() => _isSavingMetadata = true);

    final updated = await _liveController.saveReplayMetadata(
      title: titleText,
      description: descText,
      categoryName: _selectedCategoryName,
      severity: _selectedSeverity,
    );

    if (_isDisposed || !mounted) return;
    setState(() => _isSavingMetadata = false);

    if (updated != null) {
      _audioService.playSuccessSound();
      showPhoneTopNotificationBanner(
        context,
        title: AppConfig.liveReplaySavingAndPlaybackEnabled
            ? 'Live Replay Saved to Feed'
            : 'Live Broadcast Ended',
        message: AppConfig.liveReplaySavingAndPlaybackEnabled
            ? 'Your live replay "${updated.title}" is permanently saved and playable on the community feed.'
            : 'Your live broadcast "${updated.title}" has ended cleanly.',
      );
      _liveController.resetSession();
      Navigator.of(context).pop();
      context.go('/app/feed');
    } else {
      _audioService.playErrorSound();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _liveController.currentState.errorMessage ??
                'Could not save replay details. Tap Retry to try again.',
          ),
        ),
      );
    }
  }

  @override
  void dispose() {
    _isDisposed = true;
    WidgetsBinding.instance.removeObserver(this);
    _frameCaptureTimer?.cancel();
    _frameCaptureTimer = null;

    // If modal is torn down while still broadcasting, safely stop camera & finalize on app controller
    final ctrl = _cameraController;
    _cameraController = null;
    if (_liveController.mounted &&
        _liveController.currentState.isBroadcasting &&
        !_isStoppingCamera) {
      if (ctrl != null && ctrl.value.isRecordingVideo) {
        ctrl.stopVideoRecording().then((file) {
          ctrl.dispose();
          if (_liveController.mounted) {
            _liveController.finalizeAndSaveBroadcast(lastSegmentPath: file.path);
          }
        }).catchError((_) {
          ctrl.dispose();
          if (_liveController.mounted) {
            _liveController.finalizeAndSaveBroadcast();
          }
        });
      } else {
        ctrl?.dispose();
        Future<void>(() {
          if (_liveController.mounted &&
              _liveController.currentState.isBroadcasting) {
            _liveController.finalizeAndSaveBroadcast();
          }
        });
      }
    } else {
      ctrl?.dispose();
    }

    _titleController.dispose();
    _descController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final liveState = ref.watch(liveBroadcastProvider);

    if (liveState.phase == LiveBroadcastPhase.savingReplay ||
        liveState.phase == LiveBroadcastPhase.ending) {
      return _buildFinalizingOverlay(liveState);
    }

    if (liveState.phase == LiveBroadcastPhase.saved ||
        liveState.phase == LiveBroadcastPhase.saveFailed) {
      _populateSummaryFieldsIfNeeded(liveState);
      return _buildReplaySummaryScreen(liveState);
    }

    final isBroadcasting = liveState.isBroadcasting;

    return PopScope(
      canPop: !isBroadcasting,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && isBroadcasting) {
          _showEndOrDiscardDialog();
        }
      },
      child: Container(
        height: MediaQuery.of(context).size.height * 0.94,
        decoration: const BoxDecoration(
          color: Colors.black,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        clipBehavior: Clip.antiAlias,
        child: SafeArea(
          top: true,
          bottom: true,
          child: Stack(
            fit: StackFit.expand,
            children: [
            // Live Hardware Camera Viewfinder (clipped cleanly inside studio bounds)
            if (_isCameraInitialized && _cameraController != null)
              ClipRect(
                child: FittedBox(
                  fit: BoxFit.cover,
                  child: SizedBox(
                    width: _cameraController!.value.previewSize?.height ?? 720,
                    height: _cameraController!.value.previewSize?.width ?? 1280,
                    child: RepaintBoundary(
                      key: _previewKey,
                      child: CameraPreview(_cameraController!),
                    ),
                  ),
                ),
              )
            else
              Container(
                color: const Color(0xFF0F172A),
                child: Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const CircularProgressIndicator(color: AppColors.primary),
                        const SizedBox(height: 18),
                        Text(
                          _isFlipping
                              ? 'Switching camera lens...'
                              : (_cameraError ?? 'Initializing Camera Hardware...'),
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.white70, fontSize: 13),
                        ),
                        if (_cameraError != null) ...[
                          const SizedBox(height: 16),
                          ElevatedButton.icon(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primary,
                              foregroundColor: Colors.white,
                            ),
                            icon: const Icon(Icons.videocam_rounded),
                            label: const Text(
                              'Record via Native Device Camera',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            onPressed: _fallbackNativeVideoRecord,
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),

            // Top Bar Overlay (Overflow-safe across 320px screens & 1.5x font scaling)
            Positioned(
              top: 10,
              left: 12,
              right: 12,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Align(
                          alignment: Alignment.centerLeft,
                          child: isBroadcasting
                              ? Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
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
                                  child: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Container(
                                          width: 6.5,
                                          height: 6.5,
                                          decoration: const BoxDecoration(
                                            color: Colors.white,
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                        const SizedBox(width: 5),
                                        const Text(
                                          'LIVE',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w900,
                                            letterSpacing: 0.6,
                                          ),
                                        ),
                                        const SizedBox(width: 6),
                                        Text(
                                          '${(liveState.secondsElapsed ~/ 60).toString().padLeft(2, '0')}:${(liveState.secondsElapsed % 60).toString().padLeft(2, '0')}',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                            fontFamily: 'monospace',
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                )
                              : Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                  decoration: BoxDecoration(
                                    color: Colors.black.withValues(alpha: 0.6),
                                    borderRadius: BorderRadius.circular(16),
                                    border: Border.all(color: Colors.white24),
                                  ),
                                  child: const FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.sensors_rounded, color: Color(0xFF10B981), size: 14),
                                        SizedBox(width: 5),
                                        Text(
                                          'STUDIO READY',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      // Compact studio controls (never overflow on 320px widths)
                      Wrap(
                        spacing: 5,
                        runSpacing: 4,
                        children: [
                          _studioCircleBtn(
                            icon: liveState.isMicMuted
                                ? Icons.mic_off_rounded
                                : Icons.mic_rounded,
                            color: liveState.isMicMuted ? Colors.redAccent : Colors.white,
                            tooltip: liveState.isMicMuted ? 'Unmute Mic' : 'Mute Mic',
                            onPressed: _toggleMicrophone,
                          ),
                          _studioCircleBtn(
                            icon: _isFlashOn
                                ? Icons.flash_on_rounded
                                : Icons.flash_off_rounded,
                            color: _isFlashOn ? Colors.amber : Colors.white,
                            tooltip: 'Toggle Flash',
                            onPressed: _toggleFlashlight,
                          ),
                          if (_cameras.length > 1)
                            _studioCircleBtn(
                              icon: Icons.flip_camera_ios_rounded,
                              color: Colors.white,
                              tooltip: 'Switch Front/Rear Camera',
                              onPressed: _flipCamera,
                            ),
                          _studioCircleBtn(
                            icon: Icons.close_rounded,
                            color: Colors.white,
                            tooltip: 'Close',
                            onPressed: () {
                              if (isBroadcasting) {
                                _showEndOrDiscardDialog();
                              } else {
                                Navigator.of(context).pop();
                              }
                            },
                          ),
                        ],
                      ),
                    ],
                  ),
                  if (isBroadcasting) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: Colors.black.withValues(alpha: 0.6),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: Colors.white24),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(Icons.remove_red_eye_rounded,
                                  size: 11, color: Colors.white),
                              const SizedBox(width: 4),
                              Text(
                                '${liveState.activeViewers} watching',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (liveState.reactionsCount > 0)
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.6),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: Colors.white24),
                            ),
                            child: Text(
                              '❤️ ${liveState.reactionsCount}',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),

            // Real-Time Incoming Live Comments Overlay for Broadcaster
            if (isBroadcasting && liveState.liveComments.isNotEmpty)
              Positioned(
                left: 14,
                right: 14,
                bottom: 126,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxHeight: 140),
                  child: ListView.builder(
                    shrinkWrap: true,
                    reverse: true,
                    itemCount: liveState.liveComments.length > 5
                        ? 5
                        : liveState.liveComments.length,
                    itemBuilder: (ctx, i) {
                      final reversedIdx = liveState.liveComments.length - 1 - i;
                      final c = liveState.liveComments[reversedIdx];
                      return Container(
                        margin: const EdgeInsets.only(bottom: 5),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.62),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: Colors.white12),
                        ),
                        child: RichText(
                          text: TextSpan(
                            children: [
                              TextSpan(
                                text: '${c.userName ?? 'Resident'}: ',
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
              ),

            // Bottom Area Controls (SafeArea & scale-safe across small phones)
            Positioned(
              bottom: 16,
              left: 16,
              right: 16,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.location_on_rounded,
                            size: 14, color: Color(0xFF6EE7B7)),
                        const SizedBox(width: 4),
                        Flexible(
                          child: Text(
                            widget.locationTag.isNotEmpty
                                ? widget.locationTag
                                : 'Nigeria Civic Network',
                            style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        if (liveState.isMicMuted) ...[
                          const SizedBox(width: 8),
                          const Icon(Icons.mic_off_rounded,
                              size: 13, color: Colors.redAccent),
                          const SizedBox(width: 3),
                          const Text(
                            'Muted',
                            style: TextStyle(
                                color: Colors.redAccent,
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  if (!isBroadcasting)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFDC2626),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          elevation: 4,
                        ),
                        icon: const Icon(Icons.sensors_rounded, size: 20),
                        label: const FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            'START LIVE BROADCAST',
                            maxLines: 1,
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                              letterSpacing: 0.6,
                            ),
                          ),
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
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                          elevation: 4,
                        ),
                        icon: const Icon(Icons.stop_circle_rounded, size: 20),
                        label: const FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(
                            AppConfig.liveReplaySavingAndPlaybackEnabled
                                ? 'END LIVE & SAVE REPLAY'
                                : 'END LIVE BROADCAST',
                            maxLines: 1,
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                              letterSpacing: 0.6,
                            ),
                          ),
                        ),
                        onPressed: () => _stopBroadcast(discard: false),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
        ),
      ),
    );
  }

  Widget _studioCircleBtn({
    required IconData icon,
    required Color color,
    required String tooltip,
    required VoidCallback onPressed,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onPressed,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          width: 36,
          height: 36,
          decoration: const BoxDecoration(
            color: Colors.black54,
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: color, size: 19),
        ),
      ),
    );
  }

  void _showEndOrDiscardDialog() {
    showDialog(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('End Live Broadcast?'),
        content: const Text(
          AppConfig.liveReplaySavingAndPlaybackEnabled
              ? 'Your live stream is currently active. Save the replay to the feed or discard this broadcast?'
              : 'Your live stream is currently active. End this broadcast now or discard it?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Keep Live'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(c);
              _stopBroadcast(discard: true);
            },
            child: const Text('Discard', style: TextStyle(color: Colors.red)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
            ),
            onPressed: () {
              Navigator.pop(c);
              _stopBroadcast(discard: false);
            },
            child: const Text(
              AppConfig.liveReplaySavingAndPlaybackEnabled ? 'End & Save' : 'End Live',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFinalizingOverlay(LiveBroadcastState liveState) {
    final pct = (liveState.uploadProgress * 100).round().clamp(0, 100);
    final hasProgress = liveState.uploadProgress > 0 && liveState.uploadProgress < 1.0;

    return Container(
      height: MediaQuery.of(context).size.height * 0.94,
      decoration: const BoxDecoration(
        color: Color(0xFF0F172A),
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                width: 52,
                height: 52,
                child: CircularProgressIndicator(
                  value: hasProgress ? liveState.uploadProgress : null,
                  color: const Color(0xFF10B981),
                  backgroundColor: Colors.white12,
                  strokeWidth: 3.5,
                ),
              ),
              const SizedBox(height: 20),
              Text(
                !AppConfig.liveReplaySavingAndPlaybackEnabled
                    ? 'Ending Live Broadcast...'
                    : (hasProgress
                        ? 'Uploading Live Replay ($pct%)...'
                        : 'Finalizing & Verifying Live Replay...'),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                !AppConfig.liveReplaySavingAndPlaybackEnabled
                    ? 'Closing your live room cleanly.'
                    : (liveState.fileSizeStr != '0 MB' && liveState.fileSizeStr != '0.0 MB'
                        ? 'Broadcast ended cleanly. Uploading ${liveState.fileSizeStr} MP4 to persistent storage and verifying playback.'
                        : 'Closing live room, finalizing MP4 recording, and verifying persistent storage.'),
                textAlign: TextAlign.center,
                style: const TextStyle(color: Colors.white60, fontSize: 13),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildReplaySummaryScreen(LiveBroadcastState liveState) {
    final isFailed = liveState.phase == LiveBroadcastPhase.saveFailed;
    final previewUrl = AppConfig.liveReplaySavingAndPlaybackEnabled
        ? (liveState.savedReport?.videoUrl ??
            (liveState.finalVideoPath != null
                ? 'file://${liveState.finalVideoPath}'
                : null))
        : null;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        height: MediaQuery.of(context).size.height * 0.94,
        decoration: const BoxDecoration(
          color: Color(0xFF0F172A),
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: SafeArea(
          child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              child: Row(
                children: [
                  Icon(
                    isFailed
                        ? Icons.warning_amber_rounded
                        : Icons.check_circle_rounded,
                    color: isFailed ? Colors.amber : const Color(0xFF10B981),
                    size: 24,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      isFailed
                          ? 'Live Ended — Replay Upload Needs Retry'
                          : (AppConfig.liveReplaySavingAndPlaybackEnabled
                              ? 'Live Ended & Saved to Feed'
                              : 'Live Broadcast Ended'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Colors.white70),
                    onPressed: () {
                      _liveController.resetSession();
                      Navigator.of(context).pop();
                    },
                  ),
                ],
              ),
            ),
            const Divider(color: Colors.white12, height: 1),
            Expanded(
              child: ListView(
                padding:
                    const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                children: [
                  if (isFailed) ...[
                    Container(
                      padding: const EdgeInsets.all(14),
                      margin: const EdgeInsets.only(bottom: 14),
                      decoration: BoxDecoration(
                        color: Colors.amber.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                            color: Colors.amber.withValues(alpha: 0.4)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.cloud_off_rounded,
                              color: Colors.amber, size: 22),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              liveState.errorMessage ??
                                  'Replay upload was interrupted. Your local video is safe — tap Retry Upload.',
                              style: const TextStyle(
                                  color: Colors.white, fontSize: 12.5),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  if (previewUrl != null && previewUrl.isNotEmpty) ...[
                    Fix9jaVideoPlayer(
                      videoUrl: previewUrl,
                      isLive: false,
                      height: 200,
                      autoPlay: true,
                      reportId: liveState.activeReportId,
                      title: _titleController.text,
                    ),
                    const SizedBox(height: 14),
                  ],
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.05),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white12),
                    ),
                    child: Row(
                      children: [
                        Expanded(child: _buildStatColumn('DURATION', liveState.durationStr)),
                        if (AppConfig.liveReplaySavingAndPlaybackEnabled)
                          Expanded(child: _buildStatColumn('SIZE', liveState.fileSizeStr)),
                        Expanded(
                          child: _buildStatColumn(
                            'STATUS',
                            isFailed
                                ? 'RETRY'
                                : (AppConfig.liveReplaySavingAndPlaybackEnabled ? 'SAVED' : 'ENDED'),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'REPLAY TITLE',
                    style: TextStyle(
                      color: Colors.white70,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _titleController,
                    style: const TextStyle(color: Colors.white, fontSize: 14),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: Colors.white.withValues(alpha: 0.07),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide.none,
                      ),
                      hintText: 'Enter title for your saved replay...',
                      hintStyle: const TextStyle(color: Colors.white38),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'DESCRIPTION',
                    style: TextStyle(
                      color: Colors.white70,
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _descController,
                    maxLines: 2,
                    style: const TextStyle(color: Colors.white, fontSize: 13.5),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: Colors.white.withValues(alpha: 0.07),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(12),
                        borderSide: BorderSide.none,
                      ),
                      hintText: 'Describe what you documented live...',
                      hintStyle: const TextStyle(color: Colors.white38),
                    ),
                  ),
                ],
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: const BoxDecoration(
                color: Color(0xFF0F172A),
                border: Border(top: BorderSide(color: Colors.white12)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isFailed)
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.amber.shade700,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 15),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        icon: const Icon(Icons.refresh_rounded, size: 20),
                        label: const Text(
                          'RETRY REPLAY UPLOAD',
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14,
                          ),
                        ),
                        onPressed: () => _liveController.retryReplayUpload(),
                      ),
                    )
                  else
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF059669),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 15),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        icon: _isSavingMetadata
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Icon(Icons.check_rounded, size: 20),
                        label: Text(
                          _isSavingMetadata
                              ? 'UPDATING DETAILS...'
                              : (AppConfig.liveReplaySavingAndPlaybackEnabled
                                  ? 'DONE & VIEW REPLAY IN FEED'
                                  : 'DONE & RETURN TO FEED'),
                          style: const TextStyle(
                            fontWeight: FontWeight.w800,
                            fontSize: 14,
                          ),
                        ),
                        onPressed:
                            _isSavingMetadata ? null : _finishAndSaveDetails,
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
      ),
    );
  }

  Widget _buildStatColumn(String label, String value) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            label,
            maxLines: 1,
            style: const TextStyle(
              color: Colors.white38,
              fontSize: 10,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.5,
            ),
          ),
        ),
        const SizedBox(height: 4),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            value,
            maxLines: 1,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 14,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
      ],
    );
  }
}
