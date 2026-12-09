import 'dart:async';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:google_sign_in/google_sign_in.dart';
import '../routing/app_router.dart';

@pragma('vm:entry-point')
Future<void> fix9jaFirebaseBackgroundHandler(RemoteMessage message) async {
  try {
    if (Firebase.apps.isEmpty) {
      await Firebase.initializeApp();
    }
  } catch (_) {}
}

class Fix9jaFirebaseService {
  static bool _initialized = false;
  static bool _fcmListenersBound = false;
  static String? _lastRegisteredToken;
  static StreamSubscription<RemoteMessage>? _onMessageSub;
  static StreamSubscription<RemoteMessage>? _onOpenedSub;
  static StreamSubscription<String>? _onTokenRefreshSub;

  static bool get isInitialized => _initialized && Firebase.apps.isNotEmpty;

  static Future<bool> ensureInitialized() async {
    if (_initialized && Firebase.apps.isNotEmpty) return true;
    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp();
      }
      FirebaseMessaging.onBackgroundMessage(fix9jaFirebaseBackgroundHandler);
      _initialized = true;
      return true;
    } catch (e) {
      debugPrint('Fix9jaFirebaseService.ensureInitialized skipped/error: $e');
      return false;
    }
  }

  /// Signs in with Google via Firebase Auth and returns the verified Firebase ID token
  /// for exchange with Fix9ja Django REST API (`/api/auth/firebase/`).
  /// Returns `null` if the user cancelled the Google account picker.
  static Future<String?> signInWithGoogleAndGetIdToken() async {
    final ready = await ensureInitialized();
    if (!ready) {
      throw Exception(
        'Firebase is not initialized on this device. Please check your Android Firebase configuration.',
      );
    }

    final googleSignIn = GoogleSignIn(scopes: const ['email', 'profile']);
    final GoogleSignInAccount? googleUser = await googleSignIn.signIn();
    if (googleUser == null) {
      return null; // User cancelled picker
    }

    final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
    if (googleAuth.idToken == null && googleAuth.accessToken == null) {
      throw Exception(
        'Google Sign-In did not return an authentication token. Verify SHA-1 & google-services.json in Firebase Console.',
      );
    }

    final OAuthCredential credential = GoogleAuthProvider.credential(
      accessToken: googleAuth.accessToken,
      idToken: googleAuth.idToken,
    );

    final UserCredential userCred =
        await FirebaseAuth.instance.signInWithCredential(credential);
    final String? firebaseIdToken = await userCred.user?.getIdToken(true);
    if (firebaseIdToken == null || firebaseIdToken.isEmpty) {
      throw Exception('Unable to retrieve Firebase ID token after Google Sign-In.');
    }
    return firebaseIdToken;
  }

  static Future<void> signOutFirebase() async {
    try {
      if (Firebase.apps.isNotEmpty) {
        await FirebaseAuth.instance
            .signOut()
            .timeout(const Duration(seconds: 4));
      }
    } catch (_) {}
    try {
      final googleSignIn = GoogleSignIn();
      if (await googleSignIn.isSignedIn().timeout(const Duration(seconds: 3))) {
        await googleSignIn.signOut().timeout(const Duration(seconds: 4));
      } else {
        // Best-effort signOut even if isSignedIn() returns false on some Android devices
        await googleSignIn.signOut().timeout(const Duration(seconds: 3));
      }
    } catch (_) {}
    _lastRegisteredToken = null;
  }

  /// Binds FCM foreground/tap listeners once and registers the device's FCM token
  /// with Fix9ja Django (`POST /api/users/device-token/`) for the authenticated user.
  static Future<void> syncFcmAndBindListeners({
    required Future<void> Function(String fcmToken) onRegisterToken,
    required Future<void> Function({
      required String notificationId,
      required String title,
      required String body,
      String? reportId,
    }) onForegroundMessage,
  }) async {
    if (kIsWeb) return;
    final ready = await ensureInitialized();
    if (!ready) return;

    final messaging = FirebaseMessaging.instance;

    if (!_fcmListenersBound) {
      _fcmListenersBound = true;

      _onMessageSub?.cancel();
      _onMessageSub = FirebaseMessaging.onMessage.listen((RemoteMessage msg) {
        final title = msg.notification?.title ??
            msg.data['title']?.toString() ??
            'Fix9ja Civic Alert';
        final body = msg.notification?.body ?? msg.data['body']?.toString() ?? '';
        final reportId = msg.data['reportId']?.toString();
        final notifId = msg.data['notificationId']?.toString() ??
            msg.messageId ??
            'fcm_${DateTime.now().millisecondsSinceEpoch}';
        onForegroundMessage(
          notificationId: notifId,
          title: title,
          body: body,
          reportId: reportId,
        );
      });

      _onOpenedSub?.cancel();
      _onOpenedSub = FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage msg) {
        _openDeepLinkFromMessage(msg);
      });

      try {
        final initialMsg = await messaging.getInitialMessage();
        if (initialMsg != null) {
          _openDeepLinkFromMessage(initialMsg);
        }
      } catch (_) {}

      _onTokenRefreshSub?.cancel();
      _onTokenRefreshSub = messaging.onTokenRefresh.listen((newToken) async {
        if (newToken.isNotEmpty && newToken != _lastRegisteredToken) {
          try {
            await onRegisterToken(newToken);
            _lastRegisteredToken = newToken;
          } catch (_) {}
        }
      });
    }

    try {
      final token = await messaging.getToken();
      if (token != null && token.isNotEmpty && token != _lastRegisteredToken) {
        await onRegisterToken(token);
        _lastRegisteredToken = token;
      }
    } catch (e) {
      debugPrint('FCM token registration skipped: $e');
    }
  }

  static void _openDeepLinkFromMessage(RemoteMessage msg) {
    final reportId = msg.data['reportId']?.toString().trim() ?? '';
    if (reportId.isNotEmpty) {
      appRouter.push('/app/report/$reportId');
    } else {
      appRouter.push('/app/notifications');
    }
  }
}
