import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'route_paths.dart';
import '../../features/shell/presentation/screens/app_shell.dart';
import '../../features/auth/presentation/screens/splash_screen.dart';
import '../../features/auth/presentation/screens/onboarding_screen.dart';
import '../../features/auth/presentation/screens/sign_in_screen.dart';
import '../../features/auth/presentation/screens/sign_up_screen.dart';
import '../../features/auth/presentation/screens/forgot_password_screen.dart';
import '../../features/feed/presentation/screens/feed_screen.dart';
import '../../features/explore/presentation/screens/explore_screen.dart';
import '../../features/report_creation/presentation/screens/create_report_screen.dart';
import '../../features/my_reports/presentation/screens/my_reports_screen.dart';
import '../../features/profile/presentation/screens/edit_profile_screen.dart';
import '../../features/profile/presentation/screens/profile_screen.dart';
import '../../features/reports/presentation/screens/report_detail_screen.dart';
import '../../features/notifications/presentation/screens/notifications_screen.dart';
import '../../features/settings/presentation/screens/settings_screen.dart';
import '../../features/settings/presentation/screens/support_info_screens.dart';
import '../../features/staff/presentation/screens/staff_dashboard_screen.dart';

final GlobalKey<NavigatorState> _rootNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'root');
final GlobalKey<NavigatorState> _feedNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'feed');
final GlobalKey<NavigatorState> _exploreNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'explore');
final GlobalKey<NavigatorState> _createReportNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'create_report');
final GlobalKey<NavigatorState> _myReportsNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'my_reports');
final GlobalKey<NavigatorState> _profileNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'profile');

/// Tracks cold-start splash completion so warm app resumes or router rebuilds
/// can never bounce an active user back to `/splash`.
class Fix9jaStartupGuard {
  static bool _splashCompleted = false;

  static bool get hasCompletedSplash => _splashCompleted;

  static void markSplashCompleted() {
    _splashCompleted = true;
  }
}

final GoRouter appRouter = GoRouter(
  navigatorKey: _rootNavigatorKey,
  initialLocation: RoutePaths.splash,
  errorBuilder: (context, state) => const FeedScreen(),
  redirect: (context, state) {
    final p = state.uri.path;
    if (p == RoutePaths.splash && Fix9jaStartupGuard.hasCompletedSplash) {
      return RoutePaths.feed;
    }
    if (p == '/app/report' || p == '/app/report/') {
      return RoutePaths.feed;
    }
    return null;
  },
  routes: [
    // Standalone Unauthenticated / Auth routes
    GoRoute(
      path: RoutePaths.splash,
      builder: (context, state) => const SplashScreen(),
    ),
    GoRoute(
      path: RoutePaths.onboarding,
      builder: (context, state) => const OnboardingScreen(),
    ),
    GoRoute(
      path: RoutePaths.signIn,
      builder: (context, state) => const SignInScreen(),
    ),
    GoRoute(
      path: RoutePaths.signUp,
      builder: (context, state) => const SignUpScreen(),
    ),
    GoRoute(
      path: RoutePaths.forgotPassword,
      builder: (context, state) => ForgotPasswordScreen(
        initialEmail: state.uri.queryParameters['email'],
      ),
    ),

    // Sub-screens with root navigator (covers full screen)
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.notifications,
      builder: (context, state) => const NotificationsScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.staffQueue,
      builder: (context, state) => const StaffDashboardScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.editProfile,
      builder: (context, state) => const EditProfileScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.settings,
      builder: (context, state) => const SettingsScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.notificationPreferences,
      builder: (context, state) => const SettingsScreen(notificationsOnly: true),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.privacySecurity,
      builder: (context, state) => const PrivacySecurityScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.helpCenter,
      builder: (context, state) => const HelpCenterScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.faq,
      builder: (context, state) => const FaqScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.contactSupport,
      builder: (context, state) => const ContactSupportScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.about,
      builder: (context, state) => const AboutFix9jaScreen(),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.privacyPolicy,
      builder: (context, state) =>
          const LegalDocumentScreen(isPrivacyPolicy: true),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.terms,
      builder: (context, state) =>
          const LegalDocumentScreen(isPrivacyPolicy: false),
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: '/app/report',
      redirect: (context, state) => RoutePaths.feed,
    ),
    GoRoute(
      parentNavigatorKey: _rootNavigatorKey,
      path: RoutePaths.reportDetails,
      builder: (context, state) {
        final id = state.pathParameters['id'] ?? '';
        return ReportDetailScreen(reportId: id);
      },
    ),

    // Persistent 5-branch Bottom Navigation Shell
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) {
        return AppShell(navigationShell: navigationShell);
      },
      branches: [
        // Branch 0: Feed
        StatefulShellBranch(
          navigatorKey: _feedNavigatorKey,
          routes: [
            GoRoute(
              path: RoutePaths.feed,
              builder: (context, state) => const FeedScreen(),
            ),
          ],
        ),

        // Branch 1: Explore Map
        StatefulShellBranch(
          navigatorKey: _exploreNavigatorKey,
          routes: [
            GoRoute(
              path: RoutePaths.explore,
              builder: (context, state) => const ExploreScreen(),
            ),
          ],
        ),

        // Branch 2: Center Primary CTA -> Create Report
        StatefulShellBranch(
          navigatorKey: _createReportNavigatorKey,
          routes: [
            GoRoute(
              path: RoutePaths.createReport,
              builder: (context, state) {
                final mode = state.uri.queryParameters['mode'];
                return CreateReportScreen(initialMode: mode);
              },
            ),
          ],
        ),

        // Branch 3: My Reports
        StatefulShellBranch(
          navigatorKey: _myReportsNavigatorKey,
          routes: [
            GoRoute(
              path: RoutePaths.myReports,
              builder: (context, state) => const MyReportsScreen(),
            ),
          ],
        ),

        // Branch 4: Profile & Settings
        StatefulShellBranch(
          navigatorKey: _profileNavigatorKey,
          routes: [
            GoRoute(
              path: RoutePaths.profile,
              builder: (context, state) => const ProfileScreen(),
            ),
          ],
        ),
      ],
    ),
  ],
);
