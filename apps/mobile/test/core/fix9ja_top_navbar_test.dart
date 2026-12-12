import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/theme/app_theme.dart';
import 'package:fix9ja/core/theme/theme_provider.dart';
import 'package:fix9ja/core/widgets/fix9ja_navigation_drawer.dart';
import 'package:fix9ja/core/widgets/fix9ja_top_navbar.dart';
import 'package:fix9ja/features/profile/presentation/screens/profile_screen.dart';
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
    String? videoFilePath,
    int? videoDurationSeconds,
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
  Future<ReportModel> endLiveBroadcast(
    String reportId, {
    bool expectingReplay = false,
    int? durationSeconds,
  }) async =>
      throw UnimplementedError();

  @override
  Future<ReportModel> uploadReplayVideo(
    String reportId, {
    required List<String> filePaths,
    int? durationSeconds,
    String? title,
    String? description,
    void Function(double progress)? onProgress,
  }) async =>
      throw UnimplementedError();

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
        endDrawer: const Fix9jaNavigationDrawer(),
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

  testWidgets(
      'Hamburger menu opens Fix9jaNavigationDrawer, verifies sections/RBAC, and switches Light/Dark/System theme cleanly',
      (tester) async {
    const staffUser = UserModel(
      id: 'u-staff',
      email: 'inspector@fix9ja.org',
      role: 'STAFF',
      name: 'Engr. Tunde Bakare',
      isStaff: true,
    );

    final repo = _StubReportsRepo(sampleReports);

    // 1. Test across 320px, 360px, 390px, and 440px in Light & Dark modes with increased font scaling
    final matrix = [
      (320.0, 640.0, ThemeMode.light, 1.35, longUser, false),
      (360.0, 740.0, ThemeMode.dark, 1.35, longUser, false),
      (390.0, 844.0, ThemeMode.light, 1.25, staffUser, true),
      (440.0, 900.0, ThemeMode.dark, 1.4, staffUser, true),
    ];

    for (final cfg in matrix) {
      tester.view.physicalSize = Size(cfg.$1, cfg.$2);
      tester.view.devicePixelRatio = 1.0;

      final container = ProviderContainer(
        overrides: [
          authNotifierProvider
              .overrideWith((ref) => _StaticAuthNotifier(cfg.$5)),
          notificationsProvider
              .overrideWith((ref) => _StaticNotifNotifier(ref, 3)),
          reportsRepositoryProvider.overrideWithValue(repo),
        ],
      );

      await tester.pumpWidget(
        UncontrolledProviderScope(
          container: container,
          child: MaterialApp(
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: cfg.$3,
            builder: (ctx, child) => MediaQuery(
              data: MediaQuery.of(ctx).copyWith(
                textScaler: TextScaler.linear(cfg.$4),
              ),
              child: child!,
            ),
            home: const Scaffold(
              endDrawer: Fix9jaNavigationDrawer(),
              appBar: Fix9jaTopNavbar(isFeed: true),
              body: SizedBox.expand(),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      // Recognizable three-line hamburger icon opens drawer
      expect(find.byIcon(Icons.menu_rounded), findsOneWidget);
      await tester.tap(find.byTooltip('Open navigation menu'));
      await tester.pumpAndSettle();

      // Compact Brand + Signed-in Identity Header
      expect(find.text('Building better communities together.'), findsOneWidget);
      expect(find.byTooltip('Close menu'), findsOneWidget);
      expect(find.text(cfg.$5.name ?? ''), findsOneWidget);
      expect(find.text(cfg.$5.email), findsOneWidget);
      expect(find.text('Profile'), findsOneWidget);

      // 1. MAIN section + consistent rounded icons
      expect(find.text('MAIN'), findsOneWidget);
      expect(find.text('Home'), findsOneWidget);
      expect(find.byIcon(Icons.home_rounded), findsOneWidget);
      expect(find.text('Explore'), findsOneWidget);
      expect(find.byIcon(Icons.explore_rounded), findsOneWidget);
      expect(find.text('Report an Issue'), findsOneWidget);
      expect(find.byIcon(Icons.add_a_photo_rounded), findsOneWidget);
      expect(find.text('My Reports'), findsOneWidget);
      expect(find.byIcon(Icons.assignment_rounded), findsOneWidget);
      expect(find.text('Community Map'), findsOneWidget);
      expect(find.byIcon(Icons.map_rounded), findsOneWidget);

      // Role-based operations check: hidden for Residents, shown for Staff/Admin
      if (cfg.$6) {
        expect(find.text('Staff Operations Queue'), findsOneWidget);
        expect(find.byIcon(Icons.admin_panel_settings_rounded), findsOneWidget);
      } else {
        expect(find.text('Staff Operations Queue'), findsNothing);
      }

      // Scroll cleanly through Activity, Support, and Preferences using deterministic scrollUntilVisible
      final drawerScrollable = find.descendant(
        of: find.byType(Fix9jaNavigationDrawer),
        matching: find.byType(Scrollable),
      );
      Future<void> expectDrawerRow(String label, IconData icon) async {
        await tester.scrollUntilVisible(
          find.text(label),
          120,
          scrollable: drawerScrollable,
        );
        await tester.pumpAndSettle();
        expect(find.text(label), findsOneWidget);
        expect(find.byIcon(icon), findsOneWidget);
      }

      await tester.scrollUntilVisible(
        find.text('ACTIVITY'),
        120,
        scrollable: drawerScrollable,
      );
      await tester.pumpAndSettle();
      expect(find.text('ACTIVITY'), findsOneWidget);
      await expectDrawerRow('Notifications', Icons.notifications_rounded);
      await expectDrawerRow('My Profile', Icons.person_rounded);
      await expectDrawerRow('Edit Profile', Icons.manage_accounts_rounded);

      await tester.scrollUntilVisible(
        find.text('SUPPORT'),
        120,
        scrollable: drawerScrollable,
      );
      await tester.pumpAndSettle();
      expect(find.text('SUPPORT'), findsOneWidget);
      await expectDrawerRow('Email / Contact', Icons.email_rounded);
      await expectDrawerRow('WhatsApp Support Desk', Icons.chat_bubble_rounded);
      await expectDrawerRow('Help Center', Icons.help_outline_rounded);
      await expectDrawerRow('FAQs', Icons.quiz_rounded);
      await expectDrawerRow('About Fix9ja', Icons.info_outline_rounded);

      await tester.scrollUntilVisible(
        find.text('PREFERENCES'),
        120,
        scrollable: drawerScrollable,
      );
      await tester.pumpAndSettle();
      expect(find.text('PREFERENCES'), findsOneWidget);
      await expectDrawerRow('Settings', Icons.settings_rounded);
      await expectDrawerRow('Privacy & Security', Icons.privacy_tip_rounded);
      await tester.scrollUntilVisible(
        find.text('Appearance'),
        120,
        scrollable: drawerScrollable,
      );
      await tester.pumpAndSettle();
      expect(find.text('Appearance'), findsOneWidget);

      // Switch theme to Dark from drawer Preferences section on 360px run
      if (cfg.$1 == 360.0) {
        await tester.scrollUntilVisible(
          find.text('Dark'),
          120,
          scrollable: drawerScrollable,
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Dark'));
        await tester.pumpAndSettle();
        expect(container.read(themeModeProvider), ThemeMode.dark);
      }

      await expectDrawerRow('Privacy Policy', Icons.policy_rounded);
      await expectDrawerRow('Terms & Conditions', Icons.description_rounded);
      await expectDrawerRow('Share Fix9ja', Icons.share_rounded);

      // Pinned Sign Out footer always accessible with logout_rounded icon
      expect(find.text('Sign Out'), findsOneWidget);
      expect(find.byIcon(Icons.logout_rounded), findsOneWidget);

      // On 390px run, verify tapping Sign Out -> confirmation dialog executes logout() cleanly without disposed-ref error
      if (cfg.$1 == 390.0) {
        await tester.tap(find.text('Sign Out'));
        await tester.pumpAndSettle();
        expect(find.textContaining('Are you sure you want to sign out'), findsOneWidget);
        await tester.tap(find.widgetWithText(ElevatedButton, 'Sign Out'));
        await tester.pumpAndSettle();
        expect(container.read(authNotifierProvider).isAuthenticated, isFalse);
        expect(tester.takeException(), isNull);
      } else {
        // Close button dismisses drawer cleanly
        await tester.tap(find.byTooltip('Close menu'));
        await tester.pumpAndSettle();
        expect(find.text('Building better communities together.'), findsNothing);
        expect(tester.takeException(), isNull);
      }

      await tester.pumpWidget(const SizedBox.shrink());
      container.dispose();
    }

    tester.view.resetPhysicalSize();
    tester.view.resetDevicePixelRatio();
  });

  testWidgets(
      'ProfileScreen stays personal (identity, username, account info, personal posts) without duplicating drawer settings/FAQ/About',
      (tester) async {
    tester.view.physicalSize = const Size(360, 780);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = _StubReportsRepo(sampleReports);
    final container = ProviderContainer(
      overrides: [
        authNotifierProvider
            .overrideWith((ref) => _StaticAuthNotifier(longUser)),
        notificationsProvider
            .overrideWith((ref) => _StaticNotifNotifier(ref, 1)),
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
          home: const ProfileScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Olamide Oluwasegun-Adeniyi'), findsOneWidget);
    expect(find.text('@olamide.oluwasegun.adeniyi'), findsWidgets);
    expect(find.text('Edit Profile'), findsOneWidget);
    expect(find.text('ACCOUNT INFORMATION'), findsOneWidget);
    expect(find.textContaining('MY POSTS & ACTIVITY'), findsOneWidget);

    // Must NOT duplicate drawer-level settings/support menus
    expect(find.text('Appearance Theme'), findsNothing);
    expect(find.text('About Fix9ja'), findsNothing);
    expect(find.text('Help Center'), findsNothing);
    expect(find.text('Frequently Asked Questions (FAQ)'), findsNothing);
    expect(tester.takeException(), isNull);

    await tester.pumpWidget(const SizedBox.shrink());
    container.dispose();
  });
}
