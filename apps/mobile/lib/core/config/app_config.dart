class AppConfig {
  static const String appName = 'Fix9ja';
  static const String appVersion = '1.0.0';

  // Wi-Fi LAN host IP (reaches host PC when phone is wireless on local network)
  static const String lanHostUrl = 'http://192.168.1.17:8000';
  // Loopback / USB ADB reverse URL
  static const String usbLoopbackUrl = 'http://192.168.1.17:8000';
  // Alternative LAN IP
  static const String altLanUrl = 'http://192.168.1.19:8000';
  // Standard Android emulator alias
  static const String emulatorUrl = 'http://10.0.2.2:8000';
  static const String productionApiUrl = 'https://fix9ja-mobile.onrender.com';

  // Candidate URLs for automated discovery and fallback
  static List<String> get candidateUrls => [
        lanHostUrl,
        usbLoopbackUrl,
        altLanUrl,
        emulatorUrl,
      ];

  // Default active base URL: starts with LAN host so wireless mobile connects instantly
  static String activeBaseUrl = 'https://fix9ja-mobile.onrender.com';

  // Environment-based or runtime-configured API base URL
  static String get apiBaseUrl {
    const definedUrl = String.fromEnvironment('API_URL');
    if (definedUrl.isNotEmpty) {
      return definedUrl;
    }
    return activeBaseUrl;
  }

  static const Duration connectTimeout = Duration(seconds: 6);
  static const Duration receiveTimeout = Duration(seconds: 15);
  static const Duration sendTimeout = Duration(seconds: 15);
}
