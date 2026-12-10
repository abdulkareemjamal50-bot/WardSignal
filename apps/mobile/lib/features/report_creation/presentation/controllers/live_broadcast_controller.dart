import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/config/app_config.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../reports/data/models/report_model.dart';
import '../../../reports/domain/repositories/reports_repository.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';

enum LiveBroadcastPhase {
  idle,
  starting,
  live,
  ending,
  savingReplay,
  saved,
  saveFailed,
}

class LiveBroadcastState {
  final LiveBroadcastPhase phase;
  final String? activeReportId;
  final String locationTag;
  final int secondsElapsed;
  final int activeViewers;
  final int reactionsCount;
  final List<ReportCommentModel> liveComments;
  final bool isMicMuted;
  final List<String> recordedSegments;
  final String? finalVideoPath;
  final String durationStr;
  final String fileSizeStr;
  final double uploadProgress;
  final ReportModel? savedReport;
  final String? errorMessage;

  const LiveBroadcastState({
    this.phase = LiveBroadcastPhase.idle,
    this.activeReportId,
    this.locationTag = 'Nigeria Civic Network',
    this.secondsElapsed = 0,
    this.activeViewers = 0,
    this.reactionsCount = 0,
    this.liveComments = const [],
    this.isMicMuted = false,
    this.recordedSegments = const [],
    this.finalVideoPath,
    this.durationStr = '00:00',
    this.fileSizeStr = '0 MB',
    this.uploadProgress = 0.0,
    this.savedReport,
    this.errorMessage,
  });

  bool get isBroadcasting =>
      phase == LiveBroadcastPhase.starting || phase == LiveBroadcastPhase.live;

  bool get isFinalizing =>
      phase == LiveBroadcastPhase.ending || phase == LiveBroadcastPhase.savingReplay;

  LiveBroadcastState copyWith({
    LiveBroadcastPhase? phase,
    String? activeReportId,
    bool clearActiveReportId = false,
    String? locationTag,
    int? secondsElapsed,
    int? activeViewers,
    int? reactionsCount,
    List<ReportCommentModel>? liveComments,
    bool? isMicMuted,
    List<String>? recordedSegments,
    String? finalVideoPath,
    bool clearFinalVideoPath = false,
    String? durationStr,
    String? fileSizeStr,
    double? uploadProgress,
    ReportModel? savedReport,
    bool clearSavedReport = false,
    String? errorMessage,
    bool clearError = false,
  }) {
    return LiveBroadcastState(
      phase: phase ?? this.phase,
      activeReportId: clearActiveReportId ? null : (activeReportId ?? this.activeReportId),
      locationTag: locationTag ?? this.locationTag,
      secondsElapsed: secondsElapsed ?? this.secondsElapsed,
      activeViewers: activeViewers ?? this.activeViewers,
      reactionsCount: reactionsCount ?? this.reactionsCount,
      liveComments: liveComments ?? this.liveComments,
      isMicMuted: isMicMuted ?? this.isMicMuted,
      recordedSegments: recordedSegments ?? this.recordedSegments,
      finalVideoPath: clearFinalVideoPath ? null : (finalVideoPath ?? this.finalVideoPath),
      durationStr: durationStr ?? this.durationStr,
      fileSizeStr: fileSizeStr ?? this.fileSizeStr,
      uploadProgress: uploadProgress ?? this.uploadProgress,
      savedReport: clearSavedReport ? null : (savedReport ?? this.savedReport),
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

/// Lifecycle-independent owner of the Fix9ja Live Broadcast session.
/// Lives at the root ProviderScope so ending, finalizing, uploading, and
/// cleaning up a live broadcast NEVER depends on a modal/widget staying mounted
/// and NEVER accesses a disposed WidgetRef or TextEditingController.
class LiveBroadcastController extends StateNotifier<LiveBroadcastState> {
  final IReportsRepository _repository;
  final Ref _ref;

  Timer? _elapsedTimer;
  Timer? _statePollTimer;
  bool _isPushingFrame = false;
  bool _isFinalizingLock = false;

  LiveBroadcastController(this._repository, this._ref)
      : super(const LiveBroadcastState());

  LiveBroadcastState get currentState => state;

  Future<String?> startSession({
    required String locationTag,
    required String categoryName,
    String? initialTitle,
    String? initialDescription,
  }) async {
    if (state.isBroadcasting || _isFinalizingLock) {
      return state.activeReportId;
    }

    final authState = _ref.read(authNotifierProvider);
    final loc = locationTag.trim().isNotEmpty ? locationTag.trim() : 'Nigeria Community';

    state = LiveBroadcastState(
      phase: LiveBroadcastPhase.starting,
      locationTag: loc,
      secondsElapsed: 0,
      activeViewers: 0,
      reactionsCount: 0,
      liveComments: const [],
      isMicMuted: false,
      recordedSegments: const [],
    );

    _startElapsedTimer();

    if (!authState.isAuthenticated) {
      state = state.copyWith(phase: LiveBroadcastPhase.live);
      return null;
    }

    try {
      String categoryId = '1';
      try {
        final cats = await _repository.getCategories();
        if (cats.isNotEmpty) {
          final prefix = categoryName.toLowerCase().split(' ').first;
          final match = cats.firstWhere(
            (c) => c.name.toLowerCase().contains(prefix),
            orElse: () => cats.first,
          );
          categoryId = match.id;
        }
      } catch (_) {}

      final user = authState.user;
      final created = await _repository.createReport(
        title: (initialTitle != null && initialTitle.trim().isNotEmpty)
            ? initialTitle.trim()
            : 'Live Camera Report: Defect in $loc',
        description: (initialDescription != null && initialDescription.trim().isNotEmpty)
            ? initialDescription.trim()
            : 'Live continuous broadcast stream on Fix9ja civic network.',
        categoryId: categoryId,
        severity: 'CRITICAL',
        publicArea: loc,
        isLive: true,
        reporterName: user?.name,
        userEmail: user?.email,
        userId: user?.id,
      );

      // Guard in case user already initiated end-live while createReport was in flight
      if (state.phase != LiveBroadcastPhase.starting) {
        try {
          await _repository.updateLiveMedia(created.id, isLive: false);
        } catch (_) {}
        return null;
      }

      state = state.copyWith(
        phase: LiveBroadcastPhase.live,
        activeReportId: created.id,
        clearError: true,
      );

      _startStatePolling(created.id);
      return created.id;
    } catch (e) {
      debugPrint('LiveBroadcastController.startSession error: $e');
      state = state.copyWith(
        phase: LiveBroadcastPhase.live,
        errorMessage: 'Broadcasting locally — retrying server sync...',
      );
      return null;
    }
  }

  void _startElapsedTimer() {
    _elapsedTimer?.cancel();
    _elapsedTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!state.isBroadcasting) {
        t.cancel();
        return;
      }
      state = state.copyWith(secondsElapsed: state.secondsElapsed + 1);
    });
  }

  void _startStatePolling(String reportId) {
    _statePollTimer?.cancel();
    _statePollTimer = Timer.periodic(const Duration(milliseconds: 3000), (t) async {
      if (!state.isBroadcasting || state.activeReportId != reportId) {
        t.cancel();
        return;
      }
      try {
        final liveData = await _repository.getLiveState(reportId);
        if (!state.isBroadcasting || state.activeReportId != reportId) return;

        final viewers = (liveData['viewersCount'] as num?)?.toInt() ?? state.activeViewers;
        final rxCount = (liveData['reactionsCount'] as num?)?.toInt() ?? state.reactionsCount;
        List<ReportCommentModel> parsedComments = state.liveComments;
        if (liveData['comments'] is List) {
          parsedComments = (liveData['comments'] as List)
              .map((c) => ReportCommentModel.fromJson(Map<String, dynamic>.from(c as Map)))
              .toList();
        }

        // If an admin/moderator ended this live remotely, reflect truthfully
        if (liveData['isLive'] == false && state.phase == LiveBroadcastPhase.live) {
          _stopTimers();
          final hasVerifiedRemoteReplay = liveData['hasReplay'] == true;
          state = state.copyWith(
            phase: hasVerifiedRemoteReplay
                ? LiveBroadcastPhase.saved
                : LiveBroadcastPhase.saveFailed,
            activeViewers: 0,
            reactionsCount: rxCount,
            liveComments: parsedComments,
            errorMessage: hasVerifiedRemoteReplay
                ? null
                : 'This live broadcast was ended remotely before a replay was uploaded.',
          );
          return;
        }

        state = state.copyWith(
          activeViewers: viewers,
          reactionsCount: rxCount,
          liveComments: parsedComments,
        );
      } catch (_) {}
    });
  }

  void toggleMicMute() {
    state = state.copyWith(isMicMuted: !state.isMicMuted);
  }

  void addRecordedSegment(String filePath) {
    if (filePath.trim().isEmpty) return;
    if (!state.recordedSegments.contains(filePath)) {
      state = state.copyWith(
        recordedSegments: [...state.recordedSegments, filePath],
      );
    }
  }

  /// Pushes a captured camera frame with strict backpressure so slow networks
  /// never queue unbounded uploads or block the UI.
  Future<void> pushFrameBytes(Uint8List bytes, {String mime = 'image/png'}) async {
    final reportId = state.activeReportId;
    if (!state.isBroadcasting || reportId == null || _isPushingFrame) return;
    _isPushingFrame = true;
    try {
      final dataUrl = 'data:$mime;base64,${base64Encode(bytes)}';
      await _repository.pushLiveFrame(reportId, dataUrl);
    } catch (_) {
    } finally {
      _isPushingFrame = false;
    }
  }

  void _stopTimers() {
    _elapsedTimer?.cancel();
    _elapsedTimer = null;
    _statePollTimer?.cancel();
    _statePollTimer = null;
  }

  static const String _pendingReplayPrefsKey = 'fix9ja_pending_replay_upload_v1';

  Future<void> _savePendingReplay({
    required String reportId,
    required List<String> filePaths,
    required int durationSeconds,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _pendingReplayPrefsKey,
        jsonEncode({
          'reportId': reportId,
          'filePaths': filePaths,
          'durationSeconds': durationSeconds,
          'savedAt': DateTime.now().toIso8601String(),
        }),
      );
    } catch (_) {}
  }

  Future<void> _clearPendingReplay() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_pendingReplayPrefsKey);
    } catch (_) {}
  }

  /// Recovers and uploads an interrupted replay if local recorded segments
  /// survived an app restart or network outage.
  Future<bool> recoverPendingReplay() async {
    if (_isFinalizingLock || state.isBroadcasting) return false;
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_pendingReplayPrefsKey);
      if (raw == null || raw.isEmpty) return false;
      final decoded = Map<String, dynamic>.from(jsonDecode(raw) as Map);
      final reportId = decoded['reportId']?.toString() ?? '';
      final durationSeconds = (decoded['durationSeconds'] as num?)?.toInt() ?? 0;
      final filePaths = ((decoded['filePaths'] as List?) ?? const [])
          .map((e) => e.toString())
          .where((p) => File(p).existsSync())
          .toList();
      if (reportId.isEmpty || filePaths.isEmpty) {
        await _clearPendingReplay();
        return false;
      }

      state = state.copyWith(
        phase: LiveBroadcastPhase.savingReplay,
        activeReportId: reportId,
        recordedSegments: filePaths,
        finalVideoPath: filePaths.last,
        secondsElapsed: durationSeconds,
        uploadProgress: 0.0,
        clearError: true,
      );

      final updated = await _repository.uploadReplayVideo(
        reportId,
        filePaths: filePaths,
        durationSeconds: durationSeconds,
        onProgress: (p) {
          if (mounted) {
            state = state.copyWith(uploadProgress: p);
          }
        },
      );
      if (!updated.hasVerifiedReplay) {
        state = state.copyWith(
          phase: LiveBroadcastPhase.saveFailed,
          errorMessage: updated.replayError ??
              'Replay upload could not be verified in persistent storage.',
        );
        return false;
      }

      await _clearPendingReplay();
      state = state.copyWith(
        phase: LiveBroadcastPhase.saved,
        savedReport: updated,
        uploadProgress: 1.0,
        clearError: true,
      );
      _refreshFeedsSafely();
      return true;
    } catch (e) {
      debugPrint('LiveBroadcastController.recoverPendingReplay error: $e');
      return false;
    }
  }

  /// Finalizes the live session safely outside any widget lifecycle.
  /// 1. Immediately ends `isLive=false` on the server (removing LIVE badges everywhere).
  /// 2. Uploads recorded binary MP4 file(s) via streaming multipart upload.
  /// 3. ONLY marks `LiveBroadcastPhase.saved` after verified persistent storage confirmation.
  /// Never marks a missing or failed video as saved.
  Future<bool> finalizeAndSaveBroadcast({
    String? lastSegmentPath,
    bool discard = false,
    bool saveReplay = AppConfig.liveReplaySavingAndPlaybackEnabled,
  }) async {
    // Prevent repeated replay upload attempts after verified completion
    if (!discard &&
        state.phase == LiveBroadcastPhase.saved &&
        (state.savedReport?.hasVerifiedReplay ?? false)) {
      return true;
    }
    if (_isFinalizingLock) return false;
    _isFinalizingLock = true;
    _stopTimers();

    try {
      final segments = <String>[...state.recordedSegments];
      if (lastSegmentPath != null &&
          lastSegmentPath.trim().isNotEmpty &&
          !segments.contains(lastSegmentPath)) {
        segments.add(lastSegmentPath);
      }

      final activeId = state.activeReportId;
      final durationSeconds = state.secondsElapsed;
      final minutes = (durationSeconds ~/ 60).toString().padLeft(2, '0');
      final seconds = (durationSeconds % 60).toString().padLeft(2, '0');
      final durationStr = '$minutes:$seconds';

      int totalBytes = 0;
      final existingFiles = <File>[];
      for (final p in segments) {
        final f = File(p);
        if (f.existsSync()) {
          final len = await f.length();
          if (len > 0) {
            totalBytes += len;
            existingFiles.add(f);
          }
        }
      }
      final sizeMb = (totalBytes / (1024 * 1024)).toStringAsFixed(1);
      final primaryPath = existingFiles.isNotEmpty ? existingFiles.last.path : lastSegmentPath;

      if (discard) {
        state = state.copyWith(
          phase: LiveBroadcastPhase.ending,
          activeViewers: 0,
        );
        await _clearPendingReplay();
        if (activeId != null) {
          try {
            // Always end live state cleanly on server so no stale LIVE badge remains
            await _repository.endLiveBroadcast(
              activeId,
              expectingReplay: false,
              durationSeconds: durationSeconds,
            );
            await _repository.deleteReport(activeId);
          } catch (_) {
            try {
              await _repository.updateLiveMedia(activeId, isLive: false);
            } catch (_) {}
          }
          _refreshFeedsSafely();
        }
        for (final f in existingFiles) {
          try {
            f.deleteSync();
          } catch (_) {}
        }
        state = const LiveBroadcastState(phase: LiveBroadcastPhase.idle);
        return true;
      }

      final existingPaths = existingFiles.map((f) => f.path).toList();

      if (!saveReplay) {
        state = state.copyWith(
          phase: LiveBroadcastPhase.ending,
          activeViewers: 0,
          durationStr: durationStr,
          fileSizeStr: '0 MB',
          uploadProgress: 0.0,
          clearFinalVideoPath: true,
          clearError: true,
        );
        await _clearPendingReplay();
        ReportModel? endedReport;
        if (activeId != null) {
          try {
            endedReport = await _repository.endLiveBroadcast(
              activeId,
              expectingReplay: false,
              durationSeconds: durationSeconds,
            );
          } catch (_) {
            try {
              endedReport = await _repository.updateLiveMedia(activeId, isLive: false);
            } catch (_) {}
          }
        }
        for (final f in existingFiles) {
          try {
            f.deleteSync();
          } catch (_) {}
        }
        state = state.copyWith(
          phase: LiveBroadcastPhase.saved,
          savedReport: endedReport,
          recordedSegments: const [],
          clearFinalVideoPath: true,
          uploadProgress: 1.0,
          clearError: true,
        );
        _refreshFeedsSafely();
        return true;
      }

      state = state.copyWith(
        phase: LiveBroadcastPhase.savingReplay,
        activeViewers: 0,
        recordedSegments: segments,
        finalVideoPath: primaryPath,
        durationStr: durationStr,
        fileSizeStr: '$sizeMb MB',
        uploadProgress: 0.0,
        clearError: true,
      );

      // Step 1: End active live state IMMEDIATELY so LIVE badges vanish right away
      if (activeId != null) {
        try {
          await _repository.endLiveBroadcast(
            activeId,
            expectingReplay: existingPaths.isNotEmpty,
            durationSeconds: durationSeconds,
          );
          _refreshFeedsSafely();
        } catch (_) {
          // Best-effort fallback for older backends
          try {
            await _repository.updateLiveMedia(activeId, isLive: false);
          } catch (_) {}
        }
      }

      // Step 2: Refuse to mark SAVED if no actual video bytes were recorded
      if (existingPaths.isEmpty) {
        await _clearPendingReplay();
        state = state.copyWith(
          phase: LiveBroadcastPhase.saveFailed,
          errorMessage:
              'No video footage was recorded. Your live broadcast has ended without a saved replay.',
        );
        return false;
      }

      if (activeId == null) {
        // Local-only recording fallback (e.g. native picker before report creation)
        state = state.copyWith(
          phase: LiveBroadcastPhase.saved,
          uploadProgress: 1.0,
        );
        return true;
      }

      // Persist pending upload paths so interruptions/crashes can recover the recording
      await _savePendingReplay(
        reportId: activeId,
        filePaths: existingPaths,
        durationSeconds: durationSeconds,
      );

      // Step 3: Stream raw binary MP4 segment(s) via multipart upload to persistent storage
      final updated = await _repository.uploadReplayVideo(
        activeId,
        filePaths: existingPaths,
        durationSeconds: durationSeconds,
        onProgress: (p) {
          if (mounted) {
            state = state.copyWith(uploadProgress: p);
          }
        },
      );

      // Step 4: ONLY mark SAVED when backend confirms verified persistent storage URL
      if (!updated.hasVerifiedReplay) {
        state = state.copyWith(
          phase: LiveBroadcastPhase.saveFailed,
          savedReport: updated,
          errorMessage: updated.replayError ??
              'Replay video could not be verified in persistent storage. Tap Retry to upload again.',
        );
        _refreshFeedsSafely();
        return false;
      }

      await _clearPendingReplay();
      state = state.copyWith(
        phase: LiveBroadcastPhase.saved,
        savedReport: updated,
        uploadProgress: 1.0,
        clearError: true,
      );

      _refreshFeedsSafely();
      return true;
    } catch (e) {
      debugPrint('LiveBroadcastController.finalizeAndSaveBroadcast error: $e');
      // Even if media upload failed, ensure isLive=false without resetting FAILED back to PROCESSING
      final activeId = state.activeReportId;
      if (activeId != null) {
        try {
          await _repository.endLiveBroadcast(activeId, expectingReplay: false);
          _refreshFeedsSafely();
        } catch (_) {
          try {
            await _repository.updateLiveMedia(activeId, isLive: false);
            _refreshFeedsSafely();
          } catch (_) {}
        }
      }
      final errText = e.toString().replaceFirst('Exception: ', '').trim();
      state = state.copyWith(
        phase: LiveBroadcastPhase.saveFailed,
        errorMessage: errText.isNotEmpty
            ? errText
            : 'Replay upload interrupted. Your recording is safe on this device — tap Retry to upload.',
      );
      return false;
    } finally {
      _isFinalizingLock = false;
    }
  }

  /// Updates title/description of the ALREADY-SAVED live replay without creating a duplicate post!
  Future<ReportModel?> saveReplayMetadata({
    required String title,
    required String description,
    String? categoryName,
    String? severity,
  }) async {
    final activeId = state.activeReportId;
    if (activeId != null) {
      try {
        final updated = await _repository.updateLiveMedia(
          activeId,
          title: title.trim().isNotEmpty ? title.trim() : null,
          description: description.trim().isNotEmpty ? description.trim() : null,
          isLive: false,
        );
        state = state.copyWith(
          phase: LiveBroadcastPhase.saved,
          savedReport: updated,
          clearError: true,
        );
        _refreshFeedsSafely();
        return updated;
      } catch (e) {
        state = state.copyWith(errorMessage: e.toString());
        return null;
      }
    }

    // Fallback only if no active live session was created (e.g. native camera picker fallback)
    final path = state.finalVideoPath;
    if (path == null) return null;
    try {
      String? encodedVideoDataUrl;
      final file = File(path);
      if (file.existsSync()) {
        final bytes = await file.readAsBytes();
        encodedVideoDataUrl = 'data:video/mp4;base64,${base64Encode(bytes)}';
      }
      String categoryId = '1';
      try {
        final cats = await _repository.getCategories();
        if (cats.isNotEmpty) {
          final prefix = (categoryName ?? 'Roads').toLowerCase().split(' ').first;
          categoryId = cats
              .firstWhere(
                (c) => c.name.toLowerCase().contains(prefix),
                orElse: () => cats.first,
              )
              .id;
        }
      } catch (_) {}

      final user = _ref.read(authNotifierProvider).user;
      final created = await _repository.createReport(
        title: title.trim().isNotEmpty ? title.trim() : 'Live Civic Broadcast',
        description: description.trim().isNotEmpty
            ? description.trim()
            : 'Live on-the-scene civic transmission recorded on Fix9ja.',
        categoryId: categoryId,
        severity: severity ?? 'HIGH',
        publicArea: state.locationTag,
        videoUrl: encodedVideoDataUrl,
        isLive: false,
        reporterName: user?.name,
        userEmail: user?.email,
        userId: user?.id,
      );
      state = state.copyWith(
        phase: LiveBroadcastPhase.saved,
        activeReportId: created.id,
        savedReport: created,
        clearError: true,
      );
      _refreshFeedsSafely();
      return created;
    } catch (e) {
      state = state.copyWith(errorMessage: e.toString());
      return null;
    }
  }

  Future<bool> retryReplayUpload({
    bool saveReplay = AppConfig.liveReplaySavingAndPlaybackEnabled,
  }) async {
    return finalizeAndSaveBroadcast(
      lastSegmentPath: state.finalVideoPath,
      saveReplay: saveReplay,
    );
  }

  void _refreshFeedsSafely() {
    try {
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
    } catch (_) {}
    try {
      _ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);
    } catch (_) {}
  }

  void resetSession() {
    _stopTimers();
    state = const LiveBroadcastState();
  }

  @override
  void dispose() {
    _stopTimers();
    super.dispose();
  }
}

final liveBroadcastProvider =
    StateNotifierProvider<LiveBroadcastController, LiveBroadcastState>((ref) {
  final repo = ref.watch(reportsRepositoryProvider);
  return LiveBroadcastController(repo, ref);
});
