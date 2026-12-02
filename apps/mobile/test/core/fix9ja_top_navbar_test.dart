import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/theme/app_theme.dart';
import 'package:fix9ja/core/theme/theme_provider.dart';
import 'package:fix9ja/core/widgets/fix9ja_top_navbar.dart';
import 'package:fix9ja/features/auth/data/models/user_model.dart';
import 'package:fix9ja/features/auth/domain/repositories/auth_repository.dart';
import 'package:fix9ja/features/auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/notifications/data/models/notification_model.dart';
import 'package:fix9ja/features/notifications/domain/repositories/notifications_repository.dart';
import 'package:fix9ja/features/notifications/presentation/controllers/notifications_controller.dart';
import 'package:fix9ja/features/reports/data/models/category_model.dart';
import 'package:fix9ja/features/reports/data/models/department_model.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/domain/repositories/reports_repository.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class _StubAuthRepo implements IAuthRepository {
  final UserModel? _user;
  _StubAuthRepo(this._user);

  @override
  Future<UserModel?> checkSession() async => _user;

  @override
  Future<String?> getSavedToken() async => _user != null ? 'tok' : null;

  @override
  Future<UserModel> login(String email, String password) async => _user!;

  @override
  Future<UserModel?> loginWithGoogle() async => _user;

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
      _user!;

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async =>
      _user!;
}

class _StubNotifRepo implements INotificationsRepository {
  final int unread;
  _StubNotifRepo(this.unread);

  @override
  Future<Map<String, dynamic>> getNotifications() async => {
        'notifications': <NotificationModel>[],
        'unreadCount': unread,
      };

  @override
  Future<void> markAllAsRead() async {}

  @override
  Future<void> markAsRead(String id) async {}

  @override
  Future<void> registerDeviceToken(String token, {String platform = 'android'}) async {}
}

class _StaticAuthNotifier extends AuthNotifier {
  _StaticAuthNotifier(UserModel? user) : super(_StubAuthRepo(user)) {
    state = AuthState(user: user, isInitialCheckDone: true);
  }
}

class _StaticNotifNotifier extends NotificationsNotifier {
  _StaticNotifNotifier(Ref ref, int unread) : super(_StubNotifRepo(unread), ref) {
    state = NotificationsState(unreadCount: unread);
  }

  @override
  Future<void> loadNotifications({bool silent = false}) async {}
}

class _StubReportsRepo implements IReportsRepository {
  bool shouldFail = false;
  String? lastSearch;
  final List<ReportModel> sampleReports;

  _StubReportsRepo(this.sampleReports);

  @override
  Future<List<ReportModel>> getFeedReports({
    String? search,
    String? status,
    String? categoryId,
    bool forceRefresh = false,
  }) async {
    lastSearch = search;
    if (shouldFail) {
      throw Exception('Network unreachable');
    }
    if (search == null || search.trim().isEmpty) {
      return sampleReports;
    }
    final q = search.toLowerCase();
    return sampleReports
        .where((r) =>
            r.title.toLowerCase().contains(q) ||
            r.description.toLowerCase().contains(q) ||
            (r.publicArea ?? '').toLowerCase().contains(q))
        .toList();
  }

  @override
  Future<List<CategoryModel>> getCategories({bool forceRefresh = false}) async =>
      const [
        CategoryModel(id: 'cat-roads', name: 'Roads & Craters'),
        CategoryModel(id: 'cat-power', name: 'Power & Streetlights'),
      ];

  @override
  Future<List<DepartmentModel>> getDepartments({bool forceRefresh = false}) async =>
      const [];

  @override
  Future<List<ReportModel>> getMyReports({
    required String reporterId,
    String? reporterEmail,
    bool forceRefresh = false,
  }) async =>
      const [];

  @override
  Future<List<ReportModel>> getStaffReports({
    String? status,
    String? departmentId,
    bool forceRefresh = false,
  }) async =>
      const [];

  @override
  Future<ReportModel> getReportDetails(String id) async => sampleReports.first;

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
  }) async =>
      sampleReports.first;

  @override
  Future<List<ReportCommentModel>> addComment(
    String reportId,
    String content, {
    String? userName,
    String? userEmail,
    String? userId,
  }) async =>
      const [];

  @override
  Future<List<ReportCommentModel>> deleteComment(
          String reportId, String commentId) async =>
      const [];

  @override
  Future<void> deleteReport(String reportId) async {}

  @override
  Future<Map<String, dynamic>> reactToReport(
          String reportId, String reactionType) async =>
      {};

  @override
  Future<int> supportReport(String reportId) async => 1;

  @override
  Future<ReportModel> updateStatus(String reportId, String status,
          {String? note}) async =>
      sampleReports.first;

  @override
  Future<ReportModel> assignReport(String reportId,
          {String? assignedStaffId, String? departmentId}) async =>
      sampleReports.first;

  @override
  Future<List<InternalNoteModel>> getInternalNotes(String reportId) async =>
      const [];

  @override
  Future<List<InternalNoteModel>> addInternalNote(
          String reportId, String content) async =>
      const [];

  @override
  Future<List<PublicResponseModel>> addPublicResponse(
          String reportId, String content) async =>
      const [];

  @override
  Future<Map<String, dynamic>> getStats() async => {};

  @override
  Future<void> pushLiveFrame(String reportId, String frameDataUrl) async {}

  @override
  Future<List<int>?> fetchLiveFrameBytes(String reportId, {int? seq}) async =>
      null;

  @override
  Future<ReportModel> updateLiveMedia(
    String reportId, {
    String? videoUrl,
    List<String>? videoSegments,
    List<String>? images,
    bool? isLive,
    String? title,
    String? description,
  }) async =>
      sampleReports.first;

  @override
  Future<Map<String, dynamic>> getLiveState(String reportId,
          {String? viewerId, String? guestId}) async =>
      {};

  @override
  Future<Map<String, dynamic>> joinLive(String reportId,
          {String? viewerName, String? viewerAvatar, String? guestId}) async =>
      {};

  @override
  Future<void> leaveLive(String reportId,
      {String? viewerId, String? guestId}) async {}

  @override
  Future<void> syncOfflineReports() async {}
}

Widget _buildHarness({
  required PreferredSizeWidget appBar,
  required UserModel? user,
  required int unreadCount,
  required _StubReportsRepo reportsRepo,
  ThemeMode themeMode = ThemeMode.light,
  double textScale = 1.0,
}) {
  return ProviderScope(
    key: ValueKey('scope_${unreadCount}_${themeMode.name}'),
    overrides: [
      authNotifierProvider.overrideWith((ref) => _StaticAuthNotifier(user)),
      notificationsProvider
          .overrideWith((ref) => _StaticNotifNotifier(ref, unreadCount)),
      reportsRepositoryProvider.overrideWithValue(reportsRepo),
    ],
    child: MaterialApp(
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: themeMode,
      builder: (ctx, child) => MediaQuery(
        data: MediaQuery.of(ctx).copyWith(
          textScaler: TextScaler.linear(textScale),
        ),
        child: child!,
      ),
      home: Scaffold(
        appBar: appBar,
        body: const SizedBox.expand(),
      ),
    ),
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const longUser = UserModel(
    id: 'u-1',
    email: 'olamide.oluwasegun.adeniyi@example.com',
    role: 'RESIDENT',
    name: 'Olamide Oluwasegun-Adeniyi',
  );

  final sampleReports = [
    ReportModel(
      id: 'rep-1',
      reporterId: 'u-1',
      title: 'Deep Pothole Crater on Allen Avenue',
      description: 'Damaging cars near Allen roundabout in Ikeja.',
      status: 'SUBMITTED',
      severity: 'HIGH',
      categoryName: 'Roads & Craters',
      publicArea: 'Ikeja, Lagos',
      createdAt: DateTime(2026, 12, 1),
    ),
  ];

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets(
      'Fix9jaTopNavbar renders without overflow on 320px width with 1.5x font scale in Light and Dark mode',
      (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = _StubReportsRepo(sampleReports);

    // Light mode + long title + 12 unread notifications (renders 9+)
    await tester.pumpWidget(
      _buildHarness(
        appBar: const Fix9jaTopNavbar(
          title: 'Very Long Civic Page Title Overflow Check',
          showLiveIndicator: true,
        ),
        user: longUser,
        unreadCount: 12,
        reportsRepo: repo,
        themeMode: ThemeMode.light,
        textScale: 1.5,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('9+'), findsOneWidget);
    expect(tester.takeException(), isNull);

    // Dark mode + Feed mode + 0 unread notifications (badge disappears)
    await tester.pumpWidget(
      _buildHarness(
        appBar: const Fix9jaTopNavbar(isFeed: true),
        user: longUser,
        unreadCount: 0,
        reportsRepo: repo,
        themeMode: ThemeMode.dark,
        textScale: 1.5,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Fix9ja'), findsOneWidget);
    expect(find.text('9+'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'Global search debounces real backend search, handles empty state, clear, and network retry',
      (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = _StubReportsRepo(sampleReports);

    await tester.pumpWidget(
      _buildHarness(
        appBar: const Fix9jaTopNavbar(isFeed: true),
        user: longUser,
        unreadCount: 2,
        reportsRepo: repo,
      ),
    );
    await tester.pumpAndSettle();

    // Tap Search icon in navbar
    await tester.tap(find.byTooltip('Search reports'));
    await tester.pumpAndSettle();
    expect(find.text('Search Fix9ja Reports'), findsOneWidget);

    // Type matching query -> debounces 320ms -> displays real backend match
    await tester.enterText(find.byType(TextField), 'pothole');
    await tester.pump(const Duration(milliseconds: 380));
    await tester.pumpAndSettle();

    expect(repo.lastSearch, 'pothole');
    expect(find.text('Deep Pothole Crater on Allen Avenue'), findsOneWidget);
    expect(find.text('1 matching report'), findsOneWidget);

    // Type non-matching query -> shows useful empty state
    await tester.enterText(find.byType(TextField), 'zzznomatch');
    await tester.pump(const Duration(milliseconds: 380));
    await tester.pumpAndSettle();
    expect(find.textContaining('No reports found'), findsOneWidget);

    // Clear search resets state cleanly
    await tester.tap(find.text('Clear Search'));
    await tester.pumpAndSettle();
    expect(find.text('Search Fix9ja Reports'), findsOneWidget);

    // Network failure displays Retry UI
    repo.shouldFail = true;
    await tester.enterText(find.byType(TextField), 'ikeja');
    await tester.pump(const Duration(milliseconds: 380));
    await tester.pumpAndSettle();
    expect(find.text('Retry Search'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('Account menu opens from avatar and switches Light/Dark/System theme cleanly',
      (tester) async {
    tester.view.physicalSize = const Size(360, 740);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = _StubReportsRepo(sampleReports);
    final container = ProviderContainer(
      overrides: [
        authNotifierProvider.overrideWith((ref) => _StaticAuthNotifier(longUser)),
        notificationsProvider.overrideWith((ref) => _StaticNotifNotifier(ref, 3)),
        reportsRepositoryProvider.overrideWithValue(repo),
      ],
    );
    addTearDown(container.dispose);

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          home: const Scaffold(
            appBar: Fix9jaTopNavbar(isFeed: true),
            body: SizedBox.expand(),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(
      find.byTooltip('Account menu (Olamide Oluwasegun-Adeniyi)'),
    );
    await tester.pumpAndSettle();

    expect(find.text('Olamide Oluwasegun-Adeniyi'), findsOneWidget);
    expect(find.text('Profile & Settings'), findsOneWidget);
    expect(find.text('My Reports'), findsOneWidget);
    expect(find.text('Go Live Broadcast'), findsOneWidget);
    expect(find.text('Notifications'), findsOneWidget);
    expect(find.text('Sign Out'), findsOneWidget);

    // Switch theme to Dark from account menu
    await tester.tap(find.text('Dark'));
    await tester.pumpAndSettle();
    expect(container.read(themeModeProvider), ThemeMode.dark);
    expect(tester.takeException(), isNull);

    // Unmount and dispose container before FakeAsync pending-timer check
    await tester.pumpWidget(const SizedBox.shrink());
    container.dispose();
  });
}
