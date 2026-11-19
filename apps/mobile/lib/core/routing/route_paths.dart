abstract class RoutePaths {
  // Unauthenticated / Auth routes
  static const String splash = '/splash';
  static const String onboarding = '/onboarding';
  static const String signIn = '/auth/signin';
  static const String signUp = '/auth/signup';
  static const String forgotPassword = '/auth/forgot-password';

  // Shell tabs (Bottom Navigation)
  static const String feed = '/app/feed';
  static const String explore = '/app/explore';
  static const String createReport = '/app/create';
  static const String myReports = '/app/my-reports';
  static const String profile = '/app/profile';

  // Nested feature routes
  static const String reportDetails = '/app/report/:id';
  static const String editProfile = '/app/profile/edit';
  static const String notifications = '/app/notifications';
  static const String staffQueue = '/app/staff/queue';
}
