class AppConfig {
  static const String appName = 'Fix9ja';
  static const String appVersion = '2.4.0';
  static const String webAppUrl = 'https://fix9ja-web.onrender.com';

  /// Populate once Fix9ja has a verified public Play Store / App Store listing URL.
  /// When empty, "Rate the App" is intentionally hidden from the navigation drawer.
  static const String storeListingUrl = '';

  /// Enables 5-minute video capture/upload UI, Go Live studio, and active live viewing.
  static const bool videoAndLiveBroadcastUiEnabled = true;

  /// Postponed until a later release: when false, ending a live broadcast does NOT
  /// save or upload a replay video, and ended broadcasts do not offer replay playback.
  static const bool liveReplaySavingAndPlaybackEnabled = false;

  /// Backward-compatible alias for UI surfaces gated on video/live capture.
  static const bool videoAndReplayUploadsAvailable = videoAndLiveBroadcastUiEnabled;
  static const String videoUnavailableNotice =
      'Live replay saving is postponed until a later version.';

  /// Build-time environment ('production' by default; pass --dart-define=ENV=development for local LAN dev)
  static const String environment = String.fromEnvironment(
    'ENV',
    defaultValue: 'production',
  );

  static bool get isProduction => environment.toLowerCase() != 'development';

  // Production Render Django REST Backend
  static const String productionApiUrl = 'https://fix9ja-mobile.onrender.com';

  // Local development URLs (used ONLY when --dart-define=ENV=development)
  static const String lanHostUrl = 'http://192.168.1.17:8000';
  static const String altLanUrl = 'http://192.168.1.19:8000';
  static const String emulatorUrl = 'http://10.0.2.2:8000';

  // Candidate URLs for automated discovery (strictly production-only in production mode)
  static List<String> get candidateUrls => isProduction
      ? const [productionApiUrl]
      : const [lanHostUrl, altLanUrl, emulatorUrl];

  static String activeBaseUrl = isProduction ? productionApiUrl : lanHostUrl;

  // Environment-based or runtime-configured API base URL
  static String get apiBaseUrl {
    const definedUrl = String.fromEnvironment('API_URL');
    if (definedUrl.isNotEmpty) {
      return definedUrl;
    }
    return isProduction ? productionApiUrl : activeBaseUrl;
  }

  static const Duration connectTimeout = Duration(seconds: 30);
  static const Duration receiveTimeout = Duration(seconds: 60);
  static const Duration sendTimeout = Duration(seconds: 60);
}
