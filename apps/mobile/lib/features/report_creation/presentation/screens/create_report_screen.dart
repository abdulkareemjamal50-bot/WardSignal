import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/voice_recorder_service.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../../../../core/widgets/fix9ja_top_navbar.dart';
import '../../../../core/widgets/fix9ja_voice_note_card.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';
import '../widgets/evidence_video_recorder_modal.dart';
import '../widgets/live_broadcast_studio_modal.dart';

class CreateReportScreen extends ConsumerStatefulWidget {
  final String? initialMode;

  const CreateReportScreen({super.key, this.initialMode});

  @override
  ConsumerState<CreateReportScreen> createState() => _CreateReportScreenState();
}

class _CreateReportScreenState extends ConsumerState<CreateReportScreen> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _publicAreaController = TextEditingController(text: 'Allen Community, Ikeja, Lagos');
  final _videoUrlController = TextEditingController();

  String? _selectedCategoryId;
  String _severity = 'MEDIUM';
  double? _latitude;
  double? _longitude;
  bool _isDetectingLocation = false;
  bool _isSubmitting = false;
  bool _isLive = false;
  bool _showVoiceStudio = false;
  bool _isRecordingVoice = false;
  RecordedVoiceClip? _recordedVoiceClip;
  int _voiceSecondsElapsed = 0;
  final List<double> _liveAmplitudes = List<double>.filled(20, 0.15, growable: true);
  Timer? _voiceTimer;
  Timer? _ampTimer;
  final VoiceRecorderService _voiceRecorder = VoiceRecorderService();
  String? _recordedVideoPath;
  int? _recordedVideoDurationSeconds;

  final List<String> _base64Images = [];
  final ImagePicker _picker = ImagePicker();

  @override
  void initState() {
    super.initState();
    if (widget.initialMode == 'live' && AppConfig.videoAndReplayUploadsAvailable) {
      _isLive = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _openGoLiveStudio(context);
      });
    }
    if (widget.initialMode == 'voice') {
      _showVoiceStudio = true;
    }
  }

  @override
  void dispose() {
    _voiceTimer?.cancel();
    _ampTimer?.cancel();
    if (_isRecordingVoice) {
      _voiceRecorder.cancelRecording();
    }
    _titleController.dispose();
    _descriptionController.dispose();
    _publicAreaController.dispose();
    _videoUrlController.dispose();
    super.dispose();
  }

  Future<void> _startVoiceRecording() async {
    try {
      ref.read(audioServiceProvider).playClickSound();
      await _voiceRecorder.startRecording();
      if (!mounted) return;
      setState(() {
        _showVoiceStudio = true;
        _isRecordingVoice = true;
        _recordedVoiceClip = null;
        _voiceSecondsElapsed = 0;
        _liveAmplitudes
          ..clear()
          ..addAll(List<double>.filled(20, 0.15));
      });
      _voiceTimer?.cancel();
      _voiceTimer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted || !_isRecordingVoice) return;
        setState(() => _voiceSecondsElapsed++);
        if (_voiceSecondsElapsed >= 180) {
          _stopVoiceRecording();
        }
      });
      _ampTimer?.cancel();
      _ampTimer = Timer.periodic(const Duration(milliseconds: 140), (_) async {
        if (!mounted || !_isRecordingVoice) return;
        final amp = await _voiceRecorder.getAmplitude();
        if (!mounted || !_isRecordingVoice) return;
        setState(() {
          if (_liveAmplitudes.length >= 20) _liveAmplitudes.removeAt(0);
          _liveAmplitudes.add(amp.clamp(0.12, 1.0));
        });
      });
    } catch (e) {
      ref.read(audioServiceProvider).playErrorSound();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString().replaceFirst('Exception: ', '')),
          backgroundColor: AppColors.accentRed,
        ),
      );
    }
  }

  Future<void> _stopVoiceRecording() async {
    _voiceTimer?.cancel();
    _ampTimer?.cancel();
    try {
      final clip = await _voiceRecorder.stopRecording();
      if (!mounted) return;
      setState(() {
        _isRecordingVoice = false;
        _recordedVoiceClip = clip;
      });
      if (clip != null) {
        ref.read(audioServiceProvider).playSuccessSound();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Voice note recorded (${_formatVoiceSecs(clip.duration.inSeconds)} • ${clip.formattedSize}). Listen or attach to post!',
            ),
            backgroundColor: AppColors.primary,
          ),
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isRecordingVoice = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Could not finalize voice recording: $e')),
      );
    }
  }

  Future<void> _cancelVoiceRecording() async {
    _voiceTimer?.cancel();
    _ampTimer?.cancel();
    await _voiceRecorder.cancelRecording();
    if (!mounted) return;
    setState(() {
      _isRecordingVoice = false;
      _voiceSecondsElapsed = 0;
    });
  }

  void _removeRecordedVoice() {
    final prev = _recordedVoiceClip;
    setState(() {
      _recordedVoiceClip = null;
      _voiceSecondsElapsed = 0;
    });
    if (prev != null) {
      try {
        File(prev.path).delete();
      } catch (_) {}
    }
  }

  String _formatVoiceSecs(int totalSecs) {
    final m = (totalSecs ~/ 60).toString().padLeft(2, '0');
    final s = (totalSecs % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  String _fallbackLocationName(double lat, double lng) {
    const anchors = <(String, double, double)>[
      ('Command, Alimosho, Lagos State', 6.6496, 3.3137),
      ('Ikeja, Lagos State', 6.6018, 3.3515),
      ('Lekki, Lagos State', 6.4474, 3.4723),
      ('Victoria Island, Lagos State', 6.4281, 3.4219),
      ('Surulere, Lagos State', 6.4969, 3.3563),
      ('Yaba, Lagos State', 6.5158, 3.3792),
      ('Abuja (FCT)', 9.0765, 7.3986),
      ('Port Harcourt, Rivers State', 4.8156, 7.0498),
      ('Kano, Kano State', 12.0022, 8.5920),
      ('Ibadan, Oyo State', 7.3775, 3.9470),
      ('Enugu, Enugu State', 6.4474, 7.5100),
      ('Kaduna, Kaduna State', 10.5105, 7.4165),
      ('Benin City, Edo State', 6.3350, 5.6037),
      ('Abeokuta, Ogun State', 7.1475, 3.3619),
    ];
    String best = anchors.first.$1;
    double minDist = double.infinity;
    for (final a in anchors) {
      final dLat = lat - a.$2;
      final dLng = lng - a.$3;
      final dist = dLat * dLat + dLng * dLng;
      if (dist < minDist) {
        minDist = dist;
        best = a.$1;
      }
    }
    return best;
  }

  Future<String> _resolveLocationName(double lat, double lng) async {
    try {
      final dio = ref.read(dioClientProvider).dio;
      final res = await dio.get(
        '/api/reports/reverse-geocode/',
        queryParameters: {'lat': lat, 'lng': lng},
      );
      final data = res.data;
      if (data is Map && data['locationName'] is String) {
        final name = (data['locationName'] as String).trim();
        if (name.isNotEmpty) return name;
      }
    } catch (_) {}
    return _fallbackLocationName(lat, lng);
  }

  Future<void> _detectLocation() async {
    setState(() => _isDetectingLocation = true);
    try {
      LocationPermission permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission == LocationPermission.whileInUse || permission == LocationPermission.always) {
        final pos = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
          timeLimit: const Duration(seconds: 10),
        );
        final resolvedName = await _resolveLocationName(pos.latitude, pos.longitude);
        if (!mounted) return;
        setState(() {
          _latitude = pos.latitude;
          _longitude = pos.longitude;
          _publicAreaController.text = resolvedName;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Location detected: $resolvedName')),
        );
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Location permission was not granted. Please enter your community name.')),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Location detect error: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isDetectingLocation = false);
    }
  }

  Future<void> _pickImage(ImageSource source) async {
    try {
      final picked = await _picker.pickImage(source: source, maxWidth: 1024, maxHeight: 1024, imageQuality: 80);
      if (picked != null) {
        final bytes = await File(picked.path).readAsBytes();
        final base64String = 'data:image/jpeg;base64,${base64Encode(bytes)}';
        setState(() {
          _base64Images.add(base64String);
        });
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Image selection error: $e')),
      );
    }
  }

  void _showVideoTemporarilyUnavailableNotice() {
    ref.read(audioServiceProvider).playClickSound();
    showFix9jaFeedbackPopup(
      context,
      title: 'Live Replay & Video Temporarily Paused',
      message: AppConfig.videoUnavailableNotice,
      isError: false,
    );
  }

  Future<void> _recordDefectVideo() async {
    if (!AppConfig.videoAndReplayUploadsAvailable) {
      _showVideoTemporarilyUnavailableNotice();
      return;
    }
    try {
      ref.read(audioServiceProvider).playClickSound();
      final recorded = await showModalBottomSheet<RecordedEvidenceVideo>(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.transparent,
        builder: (_) => EvidenceVideoRecorderModal(
          locationTag: _publicAreaController.text.isNotEmpty
              ? _publicAreaController.text
              : 'Nigeria Civic Network',
        ),
      );
      if (!mounted || recorded == null) return;

      const maxVideoBytes = 75 * 1024 * 1024;
      if (recorded.sizeBytes > maxVideoBytes) {
        ref.read(audioServiceProvider).playErrorSound();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Recorded video exceeds the 75 MB upload limit. Please record a shorter clip.',
            ),
            backgroundColor: AppColors.accentRed,
          ),
        );
        return;
      }

      final sizeMb = (recorded.sizeBytes / (1024 * 1024)).toStringAsFixed(1);
      setState(() {
        _isLive = false;
        _recordedVideoPath = recorded.path;
        _recordedVideoDurationSeconds =
            recorded.durationSeconds > 0 ? recorded.durationSeconds : null;
        _videoUrlController.text = 'file://${recorded.path}';
      });
      ref.read(audioServiceProvider).playSuccessSound();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Evidence video recorded (${recorded.qualityLabel} • $sizeMb MB) and attached.',
          ),
          backgroundColor: AppColors.primary,
        ),
      );
    } catch (e) {
      debugPrint('Error recording video: $e');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Video recording error.')),
        );
      }
    }
  }

  Future<void> _pickVideoFromGallery() async {
    if (!AppConfig.videoAndReplayUploadsAvailable) {
      _showVideoTemporarilyUnavailableNotice();
      return;
    }
    try {
      ref.read(audioServiceProvider).playClickSound();
      final XFile? video = await _picker.pickVideo(
        source: ImageSource.gallery,
        maxDuration: const Duration(minutes: 5),
      );
      if (video != null) {
        final file = File(video.path);
        final sizeBytes = await file.length();
        const maxVideoBytes = 75 * 1024 * 1024;
        if (sizeBytes > maxVideoBytes) {
          ref.read(audioServiceProvider).playErrorSound();
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text(
                  'Selected video is larger than 75 MB. Please choose a shorter clip or use Record 5m Video (720p).',
                ),
                backgroundColor: AppColors.accentRed,
              ),
            );
          }
          return;
        }
        final sizeMb = (sizeBytes / (1024 * 1024)).toStringAsFixed(1);
        setState(() {
          _isLive = false;
          _recordedVideoPath = video.path;
          _recordedVideoDurationSeconds = null;
          _videoUrlController.text = 'file://${video.path}';
        });
        ref.read(audioServiceProvider).playSuccessSound();
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Video attached from gallery ($sizeMb MB).'),
              backgroundColor: AppColors.primary,
            ),
          );
        }
      }
    } catch (e) {
      debugPrint('Error picking video: $e');
    }
  }

  void _openGoLiveStudio(BuildContext context) {
    if (!AppConfig.videoAndReplayUploadsAvailable) {
      _showVideoTemporarilyUnavailableNotice();
      return;
    }
    ref.read(audioServiceProvider).playClickSound();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => LiveBroadcastStudioModal(
        locationTag: _publicAreaController.text.isNotEmpty ? _publicAreaController.text : 'Nigeria Civic Network',
        onVideoSaved: (videoPath, durationStr, sizeStr) {
          if (!AppConfig.liveReplaySavingAndPlaybackEnabled || videoPath.trim().isEmpty) {
            return;
          }
          setState(() {
            _isLive = true;
            _recordedVideoPath = videoPath;
            _videoUrlController.text = 'file://$videoPath';
          });
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Live Broadcast ($durationStr • $sizeStr) saved and attached to report!'),
              backgroundColor: AppColors.primary,
            ),
          );
        },
      ),
    );
  }

  Future<void> _openReviewAndSubmitSheet() async {
    if (_isSubmitting) return;

    final authState = ref.read(authNotifierProvider);
    if (!authState.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please sign in to submit a verified civic report.')),
      );
      context.push(RoutePaths.signIn);
      return;
    }

    if (_titleController.text.trim().isEmpty) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Report Title Required',
        message: 'Please provide a short defect summary or title for this civic report.',
        isError: true,
      );
      return;
    }

    if (_selectedCategoryId == null) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Category Required',
        message: 'Please select an infrastructure category before submitting.',
        isError: true,
      );
      return;
    }

    if (_isRecordingVoice) {
      await _stopVoiceRecording();
      if (!mounted) return;
    }

    final categories = ref.read(categoriesProvider).valueOrNull ?? const [];
    String categoryLabel = 'Infrastructure Defect';
    for (final c in categories) {
      if (c.id == _selectedCategoryId) {
        categoryLabel = c.name;
        break;
      }
    }

    final areaText = _publicAreaController.text.trim().isNotEmpty
        ? _publicAreaController.text.trim()
        : 'Nigeria';
    final hasVideo = _recordedVideoPath != null || _videoUrlController.text.trim().isNotEmpty;
    final hasVoice = _recordedVoiceClip != null;
    final photoCount = _base64Images.length;

    ref.read(audioServiceProvider).playClickSound();

    final confirmed = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return Container(
          decoration: BoxDecoration(
            color: isDark ? AppColors.surfaceDark : Colors.white,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
          ),
          padding: EdgeInsets.fromLTRB(
            20,
            14,
            20,
            MediaQuery.of(ctx).viewPadding.bottom + 20,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.borderDark : AppColors.borderLight,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.fact_check_outlined, color: AppColors.primary, size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Review Civic Report',
                            style: TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                              color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                            ),
                          ),
                          Text(
                            'Confirm details before transmitting to the LGA registry',
                            style: TextStyle(
                              fontSize: 12,
                              color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.backgroundDark : const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isDark ? AppColors.borderDark : AppColors.borderLight,
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildReviewRow(ctx, 'Title', _titleController.text.trim()),
                      const SizedBox(height: 8),
                      _buildReviewRow(ctx, 'Category', categoryLabel),
                      const SizedBox(height: 8),
                      _buildReviewRow(ctx, 'Area / Location', areaText),
                      const SizedBox(height: 8),
                      _buildReviewRow(ctx, 'Hazard Urgency', _severity),
                      const SizedBox(height: 8),
                      _buildReviewRow(
                        ctx,
                        'Evidence Attached',
                        [
                          if (photoCount > 0) '$photoCount Photo${photoCount == 1 ? '' : 's'}',
                          if (hasVideo) (_isLive ? 'Live Replay Video' : 'Video Evidence'),
                          if (hasVoice) 'Voice Note (${_formatVoiceSecs(_recordedVoiceClip!.duration.inSeconds)})',
                        ].isEmpty
                            ? 'Text report (no media attached)'
                            : [
                                if (photoCount > 0) '$photoCount Photo${photoCount == 1 ? '' : 's'}',
                                if (hasVideo) (_isLive ? 'Live Replay Video' : 'Video Evidence'),
                                if (hasVoice) 'Voice Note (${_formatVoiceSecs(_recordedVoiceClip!.duration.inSeconds)})',
                              ].join(' • '),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => Navigator.pop(ctx, false),
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 13),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: const Text(
                          'Edit Details',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      flex: 2,
                      child: ElevatedButton.icon(
                        onPressed: () => Navigator.pop(ctx, true),
                        icon: const Icon(Icons.send_rounded, size: 17),
                        label: const Text(
                          'Confirm & Submit',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(vertical: 13),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );

    if (confirmed == true && mounted) {
      await _submitReport();
    }
  }

  Widget _buildReviewRow(BuildContext ctx, String label, String value) {
    final isDark = Theme.of(ctx).brightness == Brightness.dark;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label.toUpperCase(),
          style: TextStyle(
            fontSize: 10,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.6,
            color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          value,
          style: TextStyle(
            fontSize: 13.5,
            fontWeight: FontWeight.w700,
            color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
          ),
        ),
      ],
    );
  }

  Future<void> _submitReport() async {
    if (_isSubmitting) return;
    final authState = ref.read(authNotifierProvider);
    if (!authState.isAuthenticated) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please sign in to submit a verified civic report.')),
      );
      context.push(RoutePaths.signIn);
      return;
    }

    if (_titleController.text.trim().isEmpty) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Report Title Required',
        message: 'Please provide a short defect summary or title for this civic report.',
        isError: true,
      );
      return;
    }

    if (_selectedCategoryId == null) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Category Required',
        message: 'Please select an infrastructure category before submitting.',
        isError: true,
      );
      return;
    }

    setState(() => _isSubmitting = true);
    final audio = ref.read(audioServiceProvider);

    try {
      if (_isRecordingVoice) {
        await _stopVoiceRecording();
      }

      String? localVideoFilePath;
      if (_recordedVideoPath != null) {
        final vFile = File(_recordedVideoPath!);
        if (vFile.existsSync()) {
          localVideoFilePath = _recordedVideoPath;
        }
      }
      final rawVideoLink = _videoUrlController.text.trim();
      final String? externalVideoUrl =
          (localVideoFilePath == null && rawVideoLink.isNotEmpty && !rawVideoLink.startsWith('file://'))
              ? rawVideoLink
              : null;

      String? finalAudioPayload;
      if (_recordedVoiceClip != null) {
        final aFile = File(_recordedVoiceClip!.path);
        if (aFile.existsSync()) {
          final aBytes = await aFile.readAsBytes();
          if (aBytes.isNotEmpty) {
            finalAudioPayload = 'data:audio/mp4;base64,${base64Encode(aBytes)}';
          }
        }
      }

      final areaText = _publicAreaController.text.trim().isNotEmpty
          ? _publicAreaController.text.trim()
          : 'Nigeria';
      final rawDesc = _descriptionController.text.trim();
      final effectiveDescription = rawDesc.isNotEmpty
          ? rawDesc
          : (finalAudioPayload != null
              ? 'Voice note civic report recorded in $areaText. Tap play to listen to the audio transmission.'
              : _titleController.text.trim());

      final currentUser = authState.user;
      final repo = ref.read(reportsRepositoryProvider);
      final created = await repo.createReport(
        title: _titleController.text.trim(),
        description: effectiveDescription,
        categoryId: _selectedCategoryId!,
        severity: _severity,
        publicArea: areaText,
        latitude: _latitude ?? 9.0765,
        longitude: _longitude ?? 7.3986,
        images: _base64Images,
        videoUrl: externalVideoUrl,
        videoFilePath: localVideoFilePath,
        videoDurationSeconds: _recordedVideoDurationSeconds,
        audioUrl: finalAudioPayload,
        isLive: _isLive,
        reporterName: currentUser?.name,
        userEmail: currentUser?.email,
        userId: currentUser?.id,
      );

      audio.playNotificationSound();

      if (!mounted) return;
      showPhoneTopNotificationBanner(
        context,
        title: 'New Civic Report Logged',
        message: 'Report "${created.title}" has been dispatched to the municipal queue.',
      );

      // Immediately insert into feed without flashing a loading screen, then refresh quietly
      ref.read(feedReportsProvider.notifier).prependReport(created);
      ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);

      // Show Success Dialog with backend ticket reference
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (ctx) => AlertDialog(
          shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusLg),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: const BoxDecoration(
                  color: AppColors.primarySoft,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 38),
              ),
              const SizedBox(height: 16),
              const Text(
                'Saved successfully.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              Text(
                'Your report "${created.title}" has been published to the Fix9ja community feed.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: AppColors.textSecondaryLight),
              ),
              const SizedBox(height: 20),
              Fix9jaButton(
                label: 'View in My Reports',
                onPressed: () {
                  Navigator.pop(ctx);
                  context.go(RoutePaths.myReports);
                },
              ),
            ],
          ),
        ),
      );
    } catch (e) {
      audio.playErrorSound();
      if (!mounted) return;
      if (e is NetworkFailure) {
        showFix9jaFeedbackPopup(
          context,
          title: 'Queued offline — not yet saved to server.',
          message: 'Your device could not reach the Fix9ja server. Your report is queued offline and will sync when internet connection returns.',
          isError: false,
        );
      } else {
        showFix9jaFeedbackPopup(
          context,
          title: 'Report Submission Failed',
          message: e.toString(),
          isError: true,
        );
      }
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final categoriesAsync = ref.watch(categoriesProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
      appBar: Fix9jaTopNavbar(
        title: 'New Report',
        showLiveIndicator: _isLive,
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Category Picker
              const Text(
                '1. Select Infrastructure Category',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              categoriesAsync.when(
                data: (categories) {
                  if (_selectedCategoryId == null && categories.isNotEmpty) {
                    _selectedCategoryId = categories.first.id;
                  }
                  final validCategory = categories.any((c) => c.id == _selectedCategoryId)
                      ? _selectedCategoryId
                      : (categories.isNotEmpty ? categories.first.id : null);

                  return DropdownButtonFormField<String>(
                    initialValue: validCategory,
                    isExpanded: true,
                    decoration: const InputDecoration(hintText: 'Choose category...'),
                    items: categories
                        .map(
                          (c) => DropdownMenuItem(
                            value: c.id,
                            child: Text(
                              c.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        )
                        .toList(),
                    onChanged: (val) => setState(() => _selectedCategoryId = val),
                  );
                },
                loading: () => const LinearProgressIndicator(color: AppColors.primary),
                error: (_, __) {
                  _selectedCategoryId ??= 'cat-roads';
                  return DropdownButtonFormField<String>(
                    initialValue: 'cat-roads',
                    decoration: const InputDecoration(hintText: 'Roads & Craters'),
                    items: const [
                      DropdownMenuItem(value: 'cat-roads', child: Text('Roads & Craters')),
                    ],
                    onChanged: (val) => setState(() => _selectedCategoryId = val),
                  );
                },
              ),
              const SizedBox(height: 18),

              // Title & Description
              const Text(
                '2. Report Details',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Fix9jaTextField(
                label: 'Defect Summary',
                hintText: 'e.g. Deep pothole crater damaging vehicle axles...',
                controller: _titleController,
              ),
              const SizedBox(height: 12),
              Fix9jaTextField(
                label: 'Full Description & Hazard Narrative',
                hintText: 'Describe exact street point, landmarks, and severity...',
                controller: _descriptionController,
                maxLines: 4,
              ),
              const SizedBox(height: 18),

              // Location & Geotag
              const Text(
                '3. Location & Public Area',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              Fix9jaTextField(
                label: 'Public Landmark / Community / LGA',
                hintText: 'e.g. Allen Avenue Roundabout, Ikeja, Lagos',
                controller: _publicAreaController,
                suffixIcon: IconButton(
                  icon: _isDetectingLocation
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.my_location_rounded, color: AppColors.primary),
                  onPressed: _detectLocation,
                ),
              ),
              if (_latitude != null && _longitude != null && _publicAreaController.text.trim().isNotEmpty) ...[
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.location_on_rounded, size: 14, color: AppColors.primary),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        'Location verified: ${_publicAreaController.text.trim()}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 12, color: AppColors.primary, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
              ],
              const SizedBox(height: 18),

              // Photos / Media
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Flexible(
                    child: Text(
                      '4. Defect Evidence (Photos, Video & Live)',
                      style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  if (_isLive) ...[
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEE2E2),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircleAvatar(radius: 3, backgroundColor: Color(0xFFDC2626)),
                          SizedBox(width: 4),
                          Text(
                            'LIVE TAGGED',
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: Color(0xFFDC2626)),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    OutlinedButton.icon(
                      icon: const Icon(Icons.camera_alt_outlined, size: 18),
                      label: const Text('Take Photo'),
                      onPressed: () => _pickImage(ImageSource.camera),
                    ),
                    const SizedBox(width: 8),
                    OutlinedButton.icon(
                      icon: const Icon(Icons.photo_library_outlined, size: 18),
                      label: const Text('Add Photo'),
                      onPressed: () => _pickImage(ImageSource.gallery),
                    ),
                    const SizedBox(width: 8),
                    if (AppConfig.videoAndReplayUploadsAvailable) ...[
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(0, 38),
                          backgroundColor: _recordedVideoPath != null && !_isLive ? AppColors.primary : const Color(0xFFEFF6FF),
                          foregroundColor: _recordedVideoPath != null && !_isLive ? Colors.white : const Color(0xFF1D4ED8),
                          elevation: 0,
                          side: const BorderSide(color: Color(0xFF3B82F6)),
                        ),
                        icon: const Icon(Icons.videocam_rounded, size: 18),
                        label: Text(_recordedVideoPath != null && !_isLive ? 'Video Recorded' : 'Record 5m Video'),
                        onPressed: _recordDefectVideo,
                      ),
                      const SizedBox(width: 8),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.video_library_outlined, size: 18),
                        label: const Text('Pick Video'),
                        onPressed: _pickVideoFromGallery,
                      ),
                      const SizedBox(width: 8),
                    ],
                    OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        backgroundColor: (_isRecordingVoice || _recordedVoiceClip != null || _showVoiceStudio)
                            ? AppColors.primary.withValues(alpha: 0.1)
                            : null,
                        side: (_isRecordingVoice || _recordedVoiceClip != null || _showVoiceStudio)
                            ? const BorderSide(color: AppColors.primary)
                            : null,
                      ),
                      icon: Icon(
                        _isRecordingVoice
                            ? Icons.stop_circle_rounded
                            : (_recordedVoiceClip != null ? Icons.mic_rounded : Icons.mic_none_rounded),
                        size: 18,
                        color: _isRecordingVoice
                            ? const Color(0xFFDC2626)
                            : (_recordedVoiceClip != null ? AppColors.primary : null),
                      ),
                      label: Text(
                        _isRecordingVoice
                            ? 'Recording ${_formatVoiceSecs(_voiceSecondsElapsed)}'
                            : (_recordedVoiceClip != null ? 'Voice Ready' : 'Voice Note'),
                      ),
                      onPressed: () {
                        if (_isRecordingVoice) {
                          _stopVoiceRecording();
                        } else {
                          setState(() => _showVoiceStudio = true);
                        }
                      },
                    ),
                    if (AppConfig.videoAndReplayUploadsAvailable) ...[
                      const SizedBox(width: 8),
                      ElevatedButton.icon(
                        style: ElevatedButton.styleFrom(
                          minimumSize: const Size(0, 38),
                          backgroundColor: _isLive ? const Color(0xFFDC2626) : const Color(0xFFFEE2E2),
                          foregroundColor: _isLive ? Colors.white : const Color(0xFFB91C1C),
                          elevation: 0,
                          side: const BorderSide(color: Color(0xFFEF4444)),
                        ),
                        icon: const Icon(Icons.sensors_rounded, size: 18),
                        label: Text(_isLive ? 'Live Studio (Saved)' : 'Go Live Studio'),
                        onPressed: () => _openGoLiveStudio(context),
                      ),
                    ],
                  ],
                ),
              ),
              // Interactive Hardware Voice Note Recorder Studio (Works standalone OR attached to photo/video)
              if (_showVoiceStudio || _isRecordingVoice || _recordedVoiceClip != null) ...[
                const SizedBox(height: 12),
                _buildVoiceRecorderStudio(),
              ],
              if (_recordedVideoPath != null || _videoUrlController.text.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: _isLive ? const Color(0xFFFEF2F2) : const Color(0xFFEFF6FF),
                    borderRadius: AppRadius.radiusMd,
                    border: Border.all(
                      color: _isLive ? const Color(0xFFFCA5A5) : const Color(0xFFBFDBFE),
                    ),
                  ),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: _isLive ? const Color(0xFFDC2626) : const Color(0xFF2563EB),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.videocam_rounded, color: Colors.white, size: 18),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _isLive
                                  ? 'Live Broadcast Video Attached'
                                  : 'Defect Video Attached',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13,
                                color: _isLive ? const Color(0xFF991B1B) : const Color(0xFF1E40AF),
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              _recordedVideoPath ?? _videoUrlController.text,
                              style: TextStyle(
                                fontSize: 11,
                                color: _isLive ? const Color(0xFFB91C1C) : const Color(0xFF3B82F6),
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: Icon(
                          Icons.close_rounded,
                          size: 18,
                          color: _isLive ? const Color(0xFF991B1B) : const Color(0xFF1E40AF),
                        ),
                        onPressed: () {
                          setState(() {
                            _isLive = false;
                            _recordedVideoPath = null;
                            _recordedVideoDurationSeconds = null;
                            _videoUrlController.clear();
                          });
                        },
                      ),
                    ],
                  ),
                ),
              ],
              if (_base64Images.isNotEmpty) ...[
                const SizedBox(height: 12),
                SizedBox(
                  height: 90,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: _base64Images.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final imgData = _base64Images[index];
                      final comma = imgData.indexOf(',');
                      final bytes = base64Decode(comma != -1 ? imgData.substring(comma + 1) : imgData);
                      return Stack(
                        children: [
                          ClipRRect(
                            borderRadius: AppRadius.radiusMd,
                            child: Image.memory(bytes, width: 90, height: 90, fit: BoxFit.cover),
                          ),
                          Positioned(
                            top: 2,
                            right: 2,
                            child: GestureDetector(
                              onTap: () => setState(() => _base64Images.removeAt(index)),
                              child: Container(
                                decoration: const BoxDecoration(color: Colors.black54, shape: BoxShape.circle),
                                child: const Icon(Icons.close, size: 16, color: Colors.white),
                              ),
                            ),
                          ),
                        ],
                      );
                    },
                  ),
                ),
              ],
              if (AppConfig.videoAndReplayUploadsAvailable) ...[
                const SizedBox(height: 12),
                // Video Link Input (Web Parity)
                Fix9jaTextField(
                  label: '5-Minute Video Evidence Link (Optional)',
                  hintText: 'e.g. https://youtu.be/... or cloud video URL',
                  controller: _videoUrlController,
                ),
              ],
              const SizedBox(height: 18),

              // Severity (Overflow-Safe Horizontal Chips)
              const Text(
                '5. Hazard Urgency',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _buildSeverityChip('LOW', 'Low Urgency', const Color(0xFF10B981)),
                    const SizedBox(width: 8),
                    _buildSeverityChip('MEDIUM', 'Medium Urgency', const Color(0xFF3B82F6)),
                    const SizedBox(width: 8),
                    _buildSeverityChip('HIGH', 'High Urgency', const Color(0xFFF59E0B)),
                    const SizedBox(width: 8),
                    _buildSeverityChip('CRITICAL', 'Critical Hazard', const Color(0xFFEF4444)),
                  ],
                ),
              ),
              const SizedBox(height: 28),

              // Submit Action (Review Before Submit + Double-Submit Guard)
              Fix9jaButton(
                label: 'Review & Submit Civic Report',
                isLoading: _isSubmitting,
                onPressed: _isSubmitting ? null : _openReviewAndSubmitSheet,
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildVoiceRecorderStudio() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF0B2219) : const Color(0xFFF0FDF4),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: _isRecordingVoice
              ? const Color(0xFFEF4444)
              : AppColors.primary.withValues(alpha: 0.35),
          width: _isRecordingVoice ? 1.5 : 1.0,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: (_isRecordingVoice ? const Color(0xFFDC2626) : AppColors.primary)
                      .withValues(alpha: 0.14),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  _isRecordingVoice ? Icons.graphic_eq_rounded : Icons.mic_rounded,
                  size: 18,
                  color: _isRecordingVoice ? const Color(0xFFDC2626) : AppColors.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _isRecordingVoice
                          ? 'Recording Voice Note...'
                          : (_recordedVoiceClip != null
                              ? 'Voice Note Recorded (${_recordedVoiceClip!.formattedSize})'
                              : 'Civic Voice Note Studio'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: isDark ? Colors.white : const Color(0xFF064E3B),
                      ),
                    ),
                    Text(
                      _isRecordingVoice
                          ? 'Speak clearly — up to 3 minutes. Can be posted alone or with photo/video.'
                          : 'Post alone as a voice report or combine with photos & video.',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: isDark ? const Color(0xFFA7F3D0) : const Color(0xFF047857),
                      ),
                    ),
                  ],
                ),
              ),
              if (!_isRecordingVoice)
                IconButton(
                  visualDensity: VisualDensity.compact,
                  icon: Icon(
                    Icons.close_rounded,
                    size: 18,
                    color: isDark ? Colors.white70 : const Color(0xFF065F46),
                  ),
                  onPressed: () {
                    _removeRecordedVoice();
                    setState(() => _showVoiceStudio = false);
                  },
                ),
            ],
          ),
          const SizedBox(height: 12),
          if (_isRecordingVoice) ...[
            // Live Waveform Visualizer + Timer
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: Color(0xFFEF4444),
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text(
                    _formatVoiceSecs(_voiceSecondsElapsed),
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      fontSize: 13,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: SizedBox(
                      height: 28,
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: _liveAmplitudes.map((amp) {
                          return Expanded(
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 1.5),
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 120),
                                height: 6 + (amp * 22),
                                decoration: BoxDecoration(
                                  color: const Color(0xFF34D399),
                                  borderRadius: BorderRadius.circular(2),
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _cancelVoiceRecording,
                    icon: const Icon(Icons.delete_outline_rounded, size: 17, color: Color(0xFFDC2626)),
                    label: const Text(
                      'Cancel',
                      style: TextStyle(color: Color(0xFFDC2626), fontWeight: FontWeight.w700),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: Color(0xFFFCA5A5)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  flex: 2,
                  child: ElevatedButton.icon(
                    onPressed: _stopVoiceRecording,
                    icon: const Icon(Icons.stop_circle_rounded, size: 18),
                    label: const Text(
                      'Stop & Attach Voice',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFDC2626),
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
              ],
            ),
          ] else if (_recordedVoiceClip != null) ...[
            Fix9jaVoiceNoteCard(
              audioSource: _recordedVoiceClip!.path,
              isStandalone: false,
              initialDuration: _recordedVoiceClip!.duration,
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _startVoiceRecording,
                    icon: const Icon(Icons.refresh_rounded, size: 16),
                    label: const Text('Re-record'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.primary,
                      side: BorderSide(color: AppColors.primary.withValues(alpha: 0.4)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _removeRecordedVoice,
                    icon: const Icon(Icons.delete_outline_rounded, size: 16, color: Color(0xFFDC2626)),
                    label: const Text('Remove', style: TextStyle(color: Color(0xFFDC2626))),
                    style: OutlinedButton.styleFrom(
                      side: const BorderSide(color: Color(0xFFFCA5A5)),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                  ),
                ),
              ],
            ),
          ] else ...[
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _startVoiceRecording,
                icon: const Icon(Icons.mic_rounded, size: 20),
                label: const Text(
                  'Tap to Start Recording Voice Note',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildSeverityChip(String key, String label, Color color) {
    final isSelected = _severity == key;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return InkWell(
      onTap: () => setState(() => _severity = key),
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? color : (isDark ? AppColors.surfaceDark : Colors.white),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: isSelected ? color : AppColors.borderLight,
            width: isSelected ? 1.5 : 1.0,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
            color: isSelected ? Colors.white : AppColors.textSecondaryLight,
          ),
        ),
      ),
    );
  }
}
