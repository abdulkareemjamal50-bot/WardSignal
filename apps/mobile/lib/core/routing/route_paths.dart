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

  // Preferences, Support & Legal routes (opened from Hamburger Navigation Drawer)
  static const String settings = '/app/settings';
  static const String notificationPreferences = '/app/settings/notifications';
  static const String privacySecurity = '/app/settings/privacy-security';
  static const String helpCenter = '/app/support/help';
  static const String faq = '/app/support/faq';
  static const String contactSupport = '/app/support/contact';
  static const String about = '/app/support/about';
  static const String privacyPolicy = '/app/legal/privacy-policy';
  static const String terms = '/app/legal/terms';
}
