import 'dart:async';
import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';

class RecordedEvidenceVideo {
  final String path;
  final int durationSeconds;
  final int sizeBytes;
  final String qualityLabel;

  const RecordedEvidenceVideo({
    required this.path,
    required this.durationSeconds,
    required this.sizeBytes,
    required this.qualityLabel,
  });
}

class VideoCaptureProfile {
  final ResolutionPreset preset;
  final int? fps;
  final int? videoBitrate;
  final int? audioBitrate;
  final bool enableAudio;
  final String label;

  const VideoCaptureProfile({
    required this.preset,
    this.fps,
    this.videoBitrate,
    this.audioBitrate,
    this.enableAudio = true,
    required this.label,
  });
}

/// In-app 5-minute evidence video recorder targeting 720p, 24fps, ~1.2 Mbps
/// H.264/AAC via Android/iOS hardware encoding with safe fallbacks for devices
/// that cannot support custom camera parameters.
class EvidenceVideoRecorderModal extends StatefulWidget {
  final String locationTag;

  const EvidenceVideoRecorderModal({
    super.key,
    required this.locationTag,
  });

  static const int maxDurationSeconds = 300; // 5 minutes

  static const List<VideoCaptureProfile> captureProfiles = [
    VideoCaptureProfile(
      preset: ResolutionPreset.high,
      fps: 24,
      videoBitrate: 1200000,
      audioBitrate: 64000,
      enableAudio: true,
      label: '720p • 24fps',
    ),
    VideoCaptureProfile(
      preset: ResolutionPreset.high,
      enableAudio: true,
      label: '720p Auto',
    ),
    VideoCaptureProfile(
      preset: ResolutionPreset.medium,
      fps: 24,
      videoBitrate: 900000,
      audioBitrate: 64000,
      enableAudio: true,
      label: '480p Fallback',
    ),
    VideoCaptureProfile(
      preset: ResolutionPreset.medium,
      enableAudio: false,
      label: '480p Video Only',
    ),
  ];

  @override
  State<EvidenceVideoRecorderModal> createState() => _EvidenceVideoRecorderModalState();
}

class _EvidenceVideoRecorderModalState extends State<EvidenceVideoRecorderModal>
    with WidgetsBindingObserver {
  List<CameraDescription> _cameras = const [];
  CameraController? _controller;
  int _cameraIndex = 0;
  bool _isInitialized = false;
  bool _isRecording = false;
  bool _isStopping = false;
  bool _isFlashOn = false;
  bool _isDisposed = false;
  String? _cameraError;
  String _activeProfileLabel = '720p • 24fps';

  Timer? _timer;
  int _elapsedSeconds = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      _cameras = await availableCameras();
      if (_isDisposed || !mounted) return;
      if (_cameras.isEmpty) {
        setState(() => _cameraError = 'No camera detected on this device.');
        return;
      }
      final backIdx = _cameras.indexWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
      );
      _cameraIndex = backIdx != -1 ? backIdx : 0;
      await _setupControllerWithFallback(_cameras[_cameraIndex]);
    } catch (e) {
      debugPrint('EvidenceVideoRecorderModal init error: $e');
      if (!_isDisposed && mounted) {
        setState(() {
          _cameraError =
              'Camera permission denied or unavailable. Grant camera access or use System Camera below.';
        });
      }
    }
  }

  Future<void> _setupControllerWithFallback(CameraDescription camera) async {
    final prev = _controller;
    _controller = null;
    if (prev != null) {
      try {
        await prev.dispose();
      } catch (_) {}
    }
    if (_isDisposed || !mounted) return;

    setState(() {
      _isInitialized = false;
      _cameraError = null;
    });

    Object? lastError;
    for (final profile in EvidenceVideoRecorderModal.captureProfiles) {
      if (_isDisposed || !mounted) return;
      final candidate = CameraController(
        camera,
        profile.preset,
        enableAudio: profile.enableAudio,
        fps: profile.fps,
        videoBitrate: profile.videoBitrate,
        audioBitrate: profile.audioBitrate,
      );
      try {
        await candidate.initialize();
        if (_isDisposed || !mounted) {
          await candidate.dispose();
          return;
        }
        setState(() {
          _controller = candidate;
          _isInitialized = true;
          _isFlashOn = false;
          _activeProfileLabel = profile.label;
          _cameraError = null;
        });
        return;
      } catch (e) {
        lastError = e;
        debugPrint('EvidenceVideoRecorderModal profile "${profile.label}" failed: $e');
        try {
          await candidate.dispose();
        } catch (_) {}
      }
    }

    if (!_isDisposed && mounted) {
      setState(() {
        _isInitialized = false;
        _cameraError =
            'Unable to start in-app camera (${lastError?.runtimeType ?? 'error'}). You can retry or use System Camera below.';
      });
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_isDisposed) return;
    if (state == AppLifecycleState.inactive || state == AppLifecycleState.paused) {
      if (_isRecording && !_isStopping) {
        _stopRecording(popOnFinish: true);
      } else {
        final ctrl = _controller;
        _controller = null;
        if (mounted) setState(() => _isInitialized = false);
        ctrl?.dispose();
      }
    } else if (state == AppLifecycleState.resumed &&
        _controller == null &&
        _cameras.isNotEmpty &&
        !_isRecording) {
      _setupControllerWithFallback(_cameras[_cameraIndex]);
    }
  }

  Future<void> _startRecording() async {
    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized || _isRecording || _isStopping) return;

    try {
      await ctrl.startVideoRecording();
      if (_isDisposed || !mounted) return;
      setState(() {
        _isRecording = true;
        _elapsedSeconds = 0;
      });

      _timer?.cancel();
      _timer = Timer.periodic(const Duration(seconds: 1), (t) {
        if (_isDisposed || !mounted || !_isRecording) {
          t.cancel();
          return;
        }
        final next = _elapsedSeconds + 1;
        setState(() => _elapsedSeconds = next);
        if (next >= EvidenceVideoRecorderModal.maxDurationSeconds) {
          t.cancel();
          _stopRecording(popOnFinish: true);
        }
      });
    } catch (e) {
      debugPrint('EvidenceVideoRecorderModal startVideoRecording error: $e');
      if (!_isDisposed && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Could not start recording. Trying System Camera fallback...'),
          ),
        );
        await _fallbackSystemCamera();
      }
    }
  }

  Future<void> _stopRecording({required bool popOnFinish}) async {
    final ctrl = _controller;
    if (ctrl == null || !_isRecording || _isStopping) return;

    _isStopping = true;
    _timer?.cancel();
    _timer = null;

    try {
      final XFile recorded = await ctrl.stopVideoRecording();
      if (_isFlashOn) {
        try {
          await ctrl.setFlashMode(FlashMode.off);
        } catch (_) {}
      }
      final file = File(recorded.path);
      final sizeBytes = file.existsSync() ? await file.length() : 0;
      final result = RecordedEvidenceVideo(
        path: recorded.path,
        durationSeconds: _elapsedSeconds > 0 ? _elapsedSeconds : 1,
        sizeBytes: sizeBytes,
        qualityLabel: _activeProfileLabel,
      );
      if (!_isDisposed && mounted) {
        setState(() {
          _isRecording = false;
          _isStopping = false;
        });
        if (popOnFinish) {
          Navigator.of(context).pop(result);
        }
      }
    } catch (e) {
      debugPrint('EvidenceVideoRecorderModal stopVideoRecording error: $e');
      _isStopping = false;
      if (!_isDisposed && mounted) {
        setState(() => _isRecording = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not finalize video recording. Please try again.')),
        );
      }
    }
  }

  Future<void> _flipCamera() async {
    if (_isRecording || _cameras.length < 2) return;
    _cameraIndex = (_cameraIndex + 1) % _cameras.length;
    await _setupControllerWithFallback(_cameras[_cameraIndex]);
  }

  Future<void> _toggleFlash() async {
    final ctrl = _controller;
    if (ctrl == null || !ctrl.value.isInitialized) return;
    final next = !_isFlashOn;
    try {
      await ctrl.setFlashMode(next ? FlashMode.torch : FlashMode.off);
      if (!_isDisposed && mounted) {
        setState(() => _isFlashOn = next);
      }
    } catch (_) {}
  }

  Future<void> _fallbackSystemCamera() async {
    try {
      final ctrl = _controller;
      _controller = null;
      if (mounted) setState(() => _isInitialized = false);
      if (ctrl != null) {
        try {
          await ctrl.dispose();
        } catch (_) {}
      }
      final picker = ImagePicker();
      final XFile? video = await picker.pickVideo(
        source: ImageSource.camera,
        maxDuration: const Duration(seconds: EvidenceVideoRecorderModal.maxDurationSeconds),
      );
      if (_isDisposed || !mounted) return;
      if (video != null) {
        final file = File(video.path);
        final sizeBytes = file.existsSync() ? await file.length() : 0;
        if (_isDisposed || !mounted) return;
        Navigator.of(context).pop(
          RecordedEvidenceVideo(
            path: video.path,
            durationSeconds: 0,
            sizeBytes: sizeBytes,
            qualityLabel: 'Device Camera',
          ),
        );
      } else {
        Navigator.of(context).pop();
      }
    } catch (e) {
      debugPrint('EvidenceVideoRecorderModal system camera fallback error: $e');
      if (!_isDisposed && mounted) {
        Navigator.of(context).pop();
      }
    }
  }

  String _formatDuration(int totalSeconds) {
    final m = (totalSeconds ~/ 60).toString().padLeft(2, '0');
    final s = (totalSeconds % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  void dispose() {
    _isDisposed = true;
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    final ctrl = _controller;
    _controller = null;
    ctrl?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    return Container(
      height: size.height * 0.92,
      decoration: const BoxDecoration(
        color: Colors.black,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        child: SafeArea(
          top: true,
          bottom: true,
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Camera Preview
              if (_isInitialized && _controller != null)
                Center(child: CameraPreview(_controller!))
              else if (_cameraError != null)
                Center(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.videocam_off_rounded, color: Colors.white70, size: 48),
                        const SizedBox(height: 14),
                        Text(
                          _cameraError!,
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.white, fontSize: 13.5, height: 1.4),
                        ),
                        const SizedBox(height: 18),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          alignment: WrapAlignment.center,
                          children: [
                            ElevatedButton.icon(
                              onPressed: _initCamera,
                              icon: const Icon(Icons.refresh_rounded, size: 18),
                              label: const Text('Retry Camera'),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.primary,
                                foregroundColor: Colors.white,
                              ),
                            ),
                            OutlinedButton.icon(
                              onPressed: _fallbackSystemCamera,
                              icon: const Icon(Icons.camera_alt_rounded, size: 18),
                              label: const Text('Use System Camera'),
                              style: OutlinedButton.styleFrom(
                                foregroundColor: Colors.white,
                                side: const BorderSide(color: Colors.white54),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                )
              else
                const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircularProgressIndicator(color: AppColors.primary),
                      SizedBox(height: 12),
                      Text(
                        'Preparing 720p evidence camera...',
                        style: TextStyle(color: Colors.white70, fontSize: 13),
                      ),
                    ],
                  ),
                ),

              // Top Controls Overlay
              Positioned(
                top: 12,
                left: 12,
                right: 12,
                child: Row(
                  children: [
                    IconButton(
                      onPressed: _isRecording
                          ? () => _stopRecording(popOnFinish: true)
                          : () => Navigator.of(context).pop(),
                      icon: const Icon(Icons.close_rounded, color: Colors.white),
                      style: IconButton.styleFrom(backgroundColor: Colors.black54),
                      tooltip: 'Close recorder',
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                        decoration: BoxDecoration(
                          color: Colors.black54,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(
                                color: _isRecording ? Colors.redAccent : AppColors.primary,
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                _isRecording
                                    ? 'REC ${_formatDuration(_elapsedSeconds)} / 05:00'
                                    : '$_activeProfileLabel • Max 5m',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton(
                      onPressed: _toggleFlash,
                      icon: Icon(
                        _isFlashOn ? Icons.flash_on_rounded : Icons.flash_off_rounded,
                        color: Colors.white,
                      ),
                      style: IconButton.styleFrom(backgroundColor: Colors.black54),
                      tooltip: 'Toggle flash',
                    ),
                    if (!_isRecording && _cameras.length > 1) ...[
                      const SizedBox(width: 6),
                      IconButton(
                        onPressed: _flipCamera,
                        icon: const Icon(Icons.cameraswitch_rounded, color: Colors.white),
                        style: IconButton.styleFrom(backgroundColor: Colors.black54),
                        tooltip: 'Switch camera',
                      ),
                    ],
                  ],
                ),
              ),

              // Bottom Record / Stop Bar
              Positioned(
                left: 16,
                right: 16,
                bottom: 20,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (widget.locationTag.trim().isNotEmpty)
                      Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: Colors.black54,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Text(
                          widget.locationTag,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white70, fontSize: 11.5),
                        ),
                      ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        GestureDetector(
                          onTap: _isInitialized
                              ? (_isRecording
                                  ? () => _stopRecording(popOnFinish: true)
                                  : _startRecording)
                              : null,
                          child: Container(
                            width: 74,
                            height: 74,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 4),
                              color: Colors.black38,
                            ),
                            child: Center(
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 180),
                                width: _isRecording ? 28 : 56,
                                height: _isRecording ? 28 : 56,
                                decoration: BoxDecoration(
                                  color: Colors.redAccent,
                                  borderRadius: BorderRadius.circular(_isRecording ? 6 : 28),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      _isStopping
                          ? 'Finalizing 720p video...'
                          : _isRecording
                              ? 'Tap square to stop and attach video'
                              : 'Tap red button to record up to 5 minutes',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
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
}
