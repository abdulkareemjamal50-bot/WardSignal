import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/services/replay_disk_cache.dart';
import 'package:fix9ja/features/auth/data/models/user_model.dart';
import 'package:fix9ja/features/auth/domain/repositories/auth_repository.dart';
import 'package:fix9ja/features/auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/report_creation/presentation/controllers/live_broadcast_controller.dart';
import 'package:fix9ja/features/reports/data/models/category_model.dart';
import 'package:fix9ja/features/reports/data/models/department_model.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/domain/repositories/reports_repository.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class _FakeAuthRepository implements IAuthRepository {
  static const _testUser = UserModel(
    id: 'user-1',
    email: 'resident@fix9ja.test',
    role: 'RESIDENT',
    name: 'Test Resident',
  );

  @override
  Future<UserModel?> checkSession() async => _testUser;

  @override
  Future<String?> getSavedToken() async => 'fake-token';

  @override
  Future<UserModel> login(String email, String password) async => _testUser;

  @override
  Future<UserModel?> loginWithGoogle() async => _testUser;

  @override
  Future<void> logout() async {}

  @override
  Future<String> requestPasswordReset(String email) async =>
      'If an account exists for that email address, a 6-digit verification code has been sent.';

  @override
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async =>
      'Password reset successful.';

  @override
  Future<UserModel> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async =>
      _testUser;

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async =>
      _testUser;
}

class _FakeAuthNotifier extends AuthNotifier {
  _FakeAuthNotifier() : super(_FakeAuthRepository()) {
    state = const AuthState(
      user: _FakeAuthRepository._testUser,
      isLoading: false,
      isInitialCheckDone: true,
    );
  }
}

class _FakeReportsRepository implements IReportsRepository {
  int createCount = 0;
  int endLiveCount = 0;
  int uploadReplayCount = 0;
  int updateLiveMediaCount = 0;
  bool lastIsLive = true;
  bool failNextUpload = false;
  bool returnUnverifiedReplay = false;
  List<String> lastUploadedFilePaths = const [];

  @override
  Future<List<CategoryModel>> getCategories({bool forceRefresh = false}) async {
    return const [
      CategoryModel(id: 'cat-roads', name: 'Roads & Craters'),
    ];
  }

  @override
  Future<ReportModel> createReport({
    required String title,
    required String description,
    required String categoryId,
    String severity = 'MEDIUM',
    String? publicArea,
    double? latitude,
    double? longitude,
    List<String>? images,
    String? videoUrl,
    String? videoFilePath,
    int? videoDurationSeconds,
    String? audioUrl,
    bool isLive = false,
    String? reporterName,
    String? userEmail,
    String? userId,
  }) async {
    createCount++;
    lastIsLive = isLive;
    return ReportModel(
      id: 'live-report-1',
      title: title,
      description: description,
      severity: severity,
      status: 'SUBMITTED',
      reporterId: userId ?? 'user-1',
      categoryId: categoryId,
      isLive: isLive,
      replayStatus: isLive ? 'RECORDING' : 'NONE',
      publicArea: publicArea,
    );
  }

  @override
  Future<ReportModel> endLiveBroadcast(
    String reportId, {
    bool expectingReplay = false,
    int? durationSeconds,
  }) async {
    endLiveCount++;
    lastIsLive = false;
    return ReportModel(
      id: reportId,
      title: 'Live Broadcast',
      description: 'Ended',
      severity: 'HIGH',
      status: 'SUBMITTED',
      reporterId: 'user-1',
      isLive: false,
      replayStatus: expectingReplay ? 'PROCESSING' : 'FAILED',
      videoDurationSeconds: durationSeconds,
    );
  }

  @override
  Future<ReportModel> uploadReplayVideo(
    String reportId, {
    required List<String> filePaths,
    int? durationSeconds,
    String? title,
    String? description,
    void Function(double progress)? onProgress,
  }) async {
    uploadReplayCount++;
    lastUploadedFilePaths = List<String>.from(filePaths);
    onProgress?.call(0.5);
    if (failNextUpload) {
      failNextUpload = false;
      throw Exception('Network interrupted while uploading replay');
    }
    onProgress?.call(1.0);
    if (returnUnverifiedReplay) {
      return ReportModel(
        id: reportId,
        title: title ?? 'Saved Live Broadcast',
        description: description ?? 'Unverified',
        severity: 'HIGH',
        status: 'SUBMITTED',
        reporterId: 'user-1',
        isLive: false,
        replayStatus: 'FAILED',
        replayError: 'Persistent storage verification failed.',
      );
    }
    return ReportModel(
      id: reportId,
      title: title ?? 'Saved Live Broadcast',
      description: description ?? 'Saved replay',
      severity: 'HIGH',
      status: 'SUBMITTED',
      reporterId: 'user-1',
      isLive: false,
      replayStatus: 'SAVED',
      videoUrl: 'https://demo.supabase.co/storage/v1/object/public/fix9ja-replays/replays/$reportId/live.mp4',
      videoDurationSeconds: durationSeconds,
    );
  }

  @override
  Future<ReportModel> updateLiveMedia(
    String reportId, {
    String? videoUrl,
    List<String>? videoSegments,
    List<String>? images,
    bool? isLive,
    String? title,
    String? description,
  }) async {
    updateLiveMediaCount++;
    if (isLive != null) lastIsLive = isLive;
    return ReportModel(
      id: reportId,
      title: title ?? 'Saved Live Broadcast',
      description: description ?? 'Saved replay',
      severity: 'HIGH',
      status: 'SUBMITTED',
      reporterId: 'user-1',
      isLive: isLive ?? false,
      replayStatus: 'SAVED',
      videoUrl: 'https://demo.supabase.co/storage/v1/object/public/fix9ja-replays/replays/$reportId/live.mp4',
    );
  }

  @override
  Future<Map<String, dynamic>> getLiveState(
    String reportId, {
    String? viewerId,
    String? guestId,
  }) async {
    return {
      'isLive': lastIsLive,
      'viewersCount': 2,
      'reactionsCount': 3,
      'comments': <dynamic>[],
    };
  }

  @override
  Future<void> pushLiveFrame(String reportId, String frameDataUrl) async {}

  @override
  Future<List<int>?> fetchLiveFrameBytes(String reportId, {int? seq}) async =>
      null;

  @override
  Future<List<ReportModel>> getFeedReports({
    String? search,
    String? status,
    String? categoryId,
    bool forceRefresh = false,
  }) async =>
      [];

  @override
  Future<List<ReportModel>> getMyReports({
    required String reporterId,
    String? reporterEmail,
    bool forceRefresh = false,
  }) async =>
      [];

  @override
  Future<List<ReportModel>> getStaffReports({
    String? status,
    String? departmentId,
    bool forceRefresh = false,
  }) async =>
      [];

  @override
  Future<ReportModel> getReportDetails(String id) async =>
      throw UnimplementedError();

  @override
  Future<List<ReportCommentModel>> addComment(
    String reportId,
    String content, {
    String? userName,
    String? userEmail,
    String? userId,
  }) async =>
      [];

  @override
  Future<List<ReportCommentModel>> deleteComment(
    String reportId,
    String commentId,
  ) async =>
      [];

  @override
  Future<void> deleteReport(String reportId) async {}

  @override
  Future<Map<String, dynamic>> reactToReport(
    String reportId,
    String reactionType,
  ) async =>
      {};

  @override
  Future<int> supportReport(String reportId) async => 1;

  @override
  Future<ReportModel> updateStatus(
    String reportId,
    String status, {
    String? note,
  }) async =>
      throw UnimplementedError();

  @override
  Future<ReportModel> assignReport(
    String reportId, {
    String? assignedStaffId,
    String? departmentId,
  }) async =>
      throw UnimplementedError();

  @override
  Future<List<InternalNoteModel>> getInternalNotes(String reportId) async => [];

  @override
  Future<List<InternalNoteModel>> addInternalNote(
    String reportId,
    String content,
  ) async =>
      [];

  @override
  Future<List<PublicResponseModel>> addPublicResponse(
    String reportId,
    String content,
  ) async =>
      [];

  @override
  Future<List<DepartmentModel>> getDepartments({
    bool forceRefresh = false,
  }) async =>
      [];

  @override
  Future<Map<String, dynamic>> getStats() async => {};

  @override
  Future<Map<String, dynamic>> joinLive(
    String reportId, {
    String? viewerName,
    String? viewerAvatar,
    String? guestId,
  }) async =>
      {};

  @override
  Future<void> leaveLive(
    String reportId, {
    String? viewerId,
    String? guestId,
  }) async {}

  @override
  Future<void> syncOfflineReports() async {}
}

void main() {
  late Directory hiveDir;

  setUpAll(() async {
    hiveDir = await Directory.systemTemp.createTemp('fix9ja_live_hive');
    Hive.init(hiveDir.path);
  });

  tearDownAll(() async {
    await Future<void>.delayed(const Duration(milliseconds: 100));
    await Hive.close();
    try {
      if (await hiveDir.exists()) {
        await hiveDir.delete(recursive: true);
      }
    } catch (_) {}
  });

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  test(
    'LiveBroadcastController ends live immediately, uploads MP4 via multipart, and verifies SAVED',
    () async {
      final tempDir = await Directory.systemTemp.createTemp('fix9ja_live_test');
      addTearDown(() async {
        try {
          if (await tempDir.exists()) {
            await tempDir.delete(recursive: true);
          }
        } catch (_) {}
      });

      final fakeRepo = _FakeReportsRepository();
      final container = ProviderContainer(
        overrides: [
          reportsRepositoryProvider.overrideWithValue(fakeRepo),
          authNotifierProvider.overrideWith((ref) => _FakeAuthNotifier()),
        ],
      );
      addTearDown(container.dispose);

      final controller = container.read(liveBroadcastProvider.notifier);

      final reportId = await controller.startSession(
        locationTag: 'Ikeja, Lagos',
        categoryName: 'Roads & Craters',
      );
      expect(reportId, 'live-report-1');
      expect(controller.currentState.phase, LiveBroadcastPhase.live);
      expect(fakeRepo.createCount, 1);

      final segmentFile = File('${tempDir.path}/segment1.mp4');
      await segmentFile.writeAsBytes(
        List<int>.generate(256, (i) => i % 256),
      );
      controller.addRecordedSegment(segmentFile.path);

      final saved = await controller.finalizeAndSaveBroadcast(
        lastSegmentPath: segmentFile.path,
        saveReplay: true,
      );

      expect(saved, isTrue);
      expect(controller.currentState.phase, LiveBroadcastPhase.saved);
      expect(controller.currentState.uploadProgress, 1.0);
      expect(fakeRepo.lastIsLive, isFalse);
      expect(fakeRepo.endLiveCount, 1);
      expect(fakeRepo.uploadReplayCount, 1);
      expect(fakeRepo.lastUploadedFilePaths, [segmentFile.path]);

      // Calling finalize or retry again after SAVED must NOT re-upload!
      final dupFinalize = await controller.finalizeAndSaveBroadcast(
        lastSegmentPath: segmentFile.path,
        saveReplay: true,
      );
      final dupRetry = await controller.retryReplayUpload(saveReplay: true);
      expect(dupFinalize, isTrue);
      expect(dupRetry, isTrue);
      expect(fakeRepo.uploadReplayCount, 1);

      final updated = await controller.saveReplayMetadata(
        title: 'Flooded Street Replay',
        description: 'Recorded live in Ikeja',
      );
      expect(updated, isNotNull);
      expect(fakeRepo.updateLiveMediaCount, 1);
    },
  );

  test(
    'Never marks SAVED when no video was recorded or when upload is interrupted, and supports retry',
    () async {
      final tempDir = await Directory.systemTemp.createTemp('fix9ja_live_retry');
      addTearDown(() async {
        try {
          if (await tempDir.exists()) {
            await tempDir.delete(recursive: true);
          }
        } catch (_) {}
      });

      final fakeRepo = _FakeReportsRepository();
      final container = ProviderContainer(
        overrides: [
          reportsRepositoryProvider.overrideWithValue(fakeRepo),
          authNotifierProvider.overrideWith((ref) => _FakeAuthNotifier()),
        ],
      );
      addTearDown(container.dispose);

      final controller = container.read(liveBroadcastProvider.notifier);
      await controller.startSession(
        locationTag: 'Abuja FCT',
        categoryName: 'Roads & Craters',
      );

      // 1. Missing video file must fail cleanly, never mark SAVED
      final emptyResult = await controller.finalizeAndSaveBroadcast(saveReplay: true);
      expect(emptyResult, isFalse);
      expect(controller.currentState.phase, LiveBroadcastPhase.saveFailed);
      expect(fakeRepo.lastIsLive, isFalse);

      // 2. Network interruption during upload -> saveFailed, retryReplayUpload succeeds!
      final segFile = File('${tempDir.path}/recorded.mp4');
      await segFile.writeAsBytes(List<int>.generate(512, (i) => i % 251));
      controller.addRecordedSegment(segFile.path);
      fakeRepo.failNextUpload = true;

      final firstAttempt = await controller.finalizeAndSaveBroadcast(
        lastSegmentPath: segFile.path,
        saveReplay: true,
      );
      expect(firstAttempt, isFalse);
      expect(controller.currentState.phase, LiveBroadcastPhase.saveFailed);

      final retryOk = await controller.retryReplayUpload(saveReplay: true);
      expect(retryOk, isTrue);
      expect(controller.currentState.phase, LiveBroadcastPhase.saved);
      expect(controller.currentState.savedReport?.hasVerifiedReplay, isTrue);
    },
  );

  test(
    'Default live end (replay saving disabled) ends broadcast cleanly without uploading any replay',
    () async {
      final tempDir = await Directory.systemTemp.createTemp('fix9ja_live_no_replay');
      addTearDown(() async {
        try {
          if (await tempDir.exists()) {
            await tempDir.delete(recursive: true);
          }
        } catch (_) {}
      });

      final fakeRepo = _FakeReportsRepository();
      final container = ProviderContainer(
        overrides: [
          reportsRepositoryProvider.overrideWithValue(fakeRepo),
          authNotifierProvider.overrideWith((ref) => _FakeAuthNotifier()),
        ],
      );
      addTearDown(container.dispose);

      final controller = container.read(liveBroadcastProvider.notifier);
      await controller.startSession(
        locationTag: 'Lagos Mainland',
        categoryName: 'Roads & Craters',
      );
      final segFile = File('${tempDir.path}/live_temp.mp4');
      await segFile.writeAsBytes(List<int>.generate(256, (i) => i % 256));
      controller.addRecordedSegment(segFile.path);

      final ended = await controller.finalizeAndSaveBroadcast(
        lastSegmentPath: segFile.path,
      );
      expect(ended, isTrue);
      expect(controller.currentState.phase, LiveBroadcastPhase.saved);
      expect(controller.currentState.finalVideoPath, isNull);
      expect(fakeRepo.lastIsLive, isFalse);
      expect(fakeRepo.endLiveCount, 1);
      expect(fakeRepo.uploadReplayCount, 0);
      expect(segFile.existsSync(), isFalse);
    },
  );

  test(
    'ReplayDiskCache downloads compact replay once (0 bytes on reopen) and skips full download for large videos',
    () async {
      final cacheRoot = await Directory.systemTemp.createTemp('fix9ja_replay_cache_test');
      final payload = List<int>.generate(4096, (i) => i % 251);
      int compactHeadCount = 0;
      int compactGetCount = 0;
      int largeHeadCount = 0;
      int largeGetCount = 0;

      final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      server.listen((req) async {
        if (req.uri.path == '/compact.mp4') {
          if (req.method == 'HEAD') {
            compactHeadCount++;
            req.response.statusCode = 200;
            req.response.headers.contentLength = payload.length;
            await req.response.close();
          } else {
            compactGetCount++;
            req.response.statusCode = 200;
            req.response.headers.contentLength = payload.length;
            req.response.add(payload);
            await req.response.close();
          }
        } else if (req.uri.path == '/large.mp4') {
          if (req.method == 'HEAD') {
            largeHeadCount++;
            req.response.statusCode = 200;
            req.response.headers.contentLength = 20 * 1024 * 1024; // 20 MB > 8 MB threshold
            await req.response.close();
          } else {
            largeGetCount++;
            req.response.statusCode = 200;
            await req.response.close();
          }
        } else {
          req.response.statusCode = 404;
          await req.response.close();
        }
      });

      addTearDown(() async {
        await server.close(force: true);
        try {
          if (await cacheRoot.exists()) {
            await cacheRoot.delete(recursive: true);
          }
        } catch (_) {}
      });

      final compactUrl = 'http://127.0.0.1:${server.port}/compact.mp4';
      final largeUrl = 'http://127.0.0.1:${server.port}/large.mp4';

      // First play: downloads once to local disk cache
      final firstFile = await ReplayDiskCache.resolvePlayableFileOrNull(
        compactUrl,
        overrideDir: cacheRoot,
      );
      expect(firstFile, isNotNull);
      expect(await firstFile!.length(), payload.length);
      expect(compactHeadCount, 1);
      expect(compactGetCount, 1);

      // Reopen / app restart: 0 additional HEAD or GET requests!
      final secondFile = await ReplayDiskCache.resolvePlayableFileOrNull(
        compactUrl,
        overrideDir: cacheRoot,
      );
      expect(secondFile, isNotNull);
      expect(secondFile!.path, firstFile.path);
      expect(compactHeadCount, 1);
      expect(compactGetCount, 1);

      // Large replay (> 8 MB): returns null so player streams with HTTP 206 byte-range (0 full GETs)
      final largeResult = await ReplayDiskCache.resolvePlayableFileOrNull(
        largeUrl,
        overrideDir: cacheRoot,
      );
      expect(largeResult, isNull);
      expect(largeHeadCount, 1);
      expect(largeGetCount, 0);
    },
  );
}
