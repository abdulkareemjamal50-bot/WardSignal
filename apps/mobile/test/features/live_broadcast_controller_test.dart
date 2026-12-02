import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hive/hive.dart';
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
  int updateLiveMediaCount = 0;
  bool lastIsLive = true;
  String? lastVideoUrl;
  List<String>? lastVideoSegments;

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
      publicArea: publicArea,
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
    if (videoUrl != null) lastVideoUrl = videoUrl;
    if (videoSegments != null) lastVideoSegments = videoSegments;
    return ReportModel(
      id: reportId,
      title: title ?? 'Saved Live Broadcast',
      description: description ?? 'Saved replay',
      severity: 'HIGH',
      status: 'SUBMITTED',
      reporterId: 'user-1',
      isLive: isLive ?? false,
      videoUrl: '/api/reports/$reportId/video/',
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
  test(
    'LiveBroadcastController finalizes and persists replay cleanly independent of widget lifecycle',
    () async {
      final tempDir = await Directory.systemTemp.createTemp('fix9ja_live_test');
      Hive.init(tempDir.path);
      addTearDown(() async {
        await Hive.close();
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

      // Start live session
      final reportId = await controller.startSession(
        locationTag: 'Ikeja, Lagos',
        categoryName: 'Roads & Craters',
      );
      expect(reportId, 'live-report-1');
      expect(controller.currentState.phase, LiveBroadcastPhase.live);
      expect(fakeRepo.createCount, 1);

      // Simulate recorded video segment file
      final segmentFile = File('${tempDir.path}/segment1.mp4');
      await segmentFile.writeAsBytes(
        List<int>.generate(256, (i) => i % 256),
      );
      controller.addRecordedSegment(segmentFile.path);

      // Finalize without any modal widget mounted (verifies zero WidgetRef / TextEditingController crash)
      final saved = await controller.finalizeAndSaveBroadcast(
        lastSegmentPath: segmentFile.path,
      );

      expect(saved, isTrue);
      expect(controller.currentState.phase, LiveBroadcastPhase.saved);
      expect(fakeRepo.lastIsLive, isFalse);
      expect(fakeRepo.updateLiveMediaCount, 1);
      expect(fakeRepo.lastVideoUrl, isNotNull);
      expect(fakeRepo.lastVideoUrl!.startsWith('data:video/mp4;base64,'), isTrue);

      // Update replay metadata without any widget mounted
      final updated = await controller.saveReplayMetadata(
        title: 'Flooded Street Replay',
        description: 'Recorded live in Ikeja',
      );
      expect(updated, isNotNull);
      expect(fakeRepo.updateLiveMediaCount, 2);
    },
  );
}
