import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

abstract class ISecureStorageService {
  Future<void> saveAuthToken(String token);
  Future<String?> getAuthToken();
  Future<void> clearAuthToken();
  Future<void> saveUserData(String userDataJson);
  Future<String?> getUserData();
  Future<void> saveUserAvatar(String userId, String avatarData);
  Future<String?> getUserAvatar(String userId);
  Future<bool> isExplicitlyLoggedOut() async => false;
  Future<void> clearAll();
}

class SecureStorageService implements ISecureStorageService {
  final FlutterSecureStorage _storage;

  static const String _keyAuthToken = 'fix9ja_auth_jwt_token';
  static const String _keyUserData = 'fix9ja_user_session_data';
  static const String _keyAvatarPrefix = 'fix9ja_user_avatar_';
  static const String _keyExplicitLogout = 'fix9ja_explicit_logout';

  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  @override
  Future<bool> isExplicitlyLoggedOut() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getBool(_keyExplicitLogout) ?? false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> saveAuthToken(String token) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyExplicitLogout, false);
      await prefs.setString(_keyAuthToken, token);
      await prefs.setBool('fix9ja_onboarding_completed', true);
    } catch (_) {}
    try {
      await _storage.write(key: _keyAuthToken, value: token);
    } catch (_) {}
  }

  @override
  Future<String?> getAuthToken() async {
    if (await isExplicitlyLoggedOut()) {
      return null;
    }
    try {
      final token = await _storage.read(key: _keyAuthToken);
      if (token != null && token.isNotEmpty) return token;
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_keyAuthToken);
      if (token != null && token.isNotEmpty) return token;
    } catch (_) {}
    return null;
  }

  @override
  Future<void> clearAuthToken() async {
    try {
      await _storage.delete(key: _keyAuthToken);
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyAuthToken);
    } catch (_) {}
  }

  @override
  Future<void> saveUserData(String userDataJson) async {
    // Never write user session data back after an explicit logout
    if (await isExplicitlyLoggedOut()) {
      return;
    }
    // Store in SharedPreferences first (handles large base64 avatar strings without 64KB EncryptedSharedPreferences truncation)
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyUserData, userDataJson);
      await prefs.setBool('fix9ja_onboarding_completed', true);
    } catch (_) {}
    try {
      if (userDataJson.length < 32000) {
        await _storage.write(key: _keyUserData, value: userDataJson);
      }
    } catch (_) {}
  }

  @override
  Future<String?> getUserData() async {
    if (await isExplicitlyLoggedOut()) {
      return null;
    }
    try {
      final prefs = await SharedPreferences.getInstance();
      final data = prefs.getString(_keyUserData);
      if (data != null && data.isNotEmpty) return data;
    } catch (_) {}
    try {
      final data = await _storage.read(key: _keyUserData);
      if (data != null && data.isNotEmpty) return data;
    } catch (_) {}
    return null;
  }

  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {
    if (userId.isEmpty || avatarData.isEmpty) return;
    if (await isExplicitlyLoggedOut()) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('$_keyAvatarPrefix$userId', avatarData);
    } catch (_) {}
  }

  @override
  Future<String?> getUserAvatar(String userId) async {
    if (userId.isEmpty) return null;
    if (await isExplicitlyLoggedOut()) return null;
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString('$_keyAvatarPrefix$userId');
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> clearAll() async {
    // 1. Persist explicit logout sentinel FIRST so no race or Keystore quirk can restore the old session.
    //    Preserves `fix9ja_onboarding_completed` and theme preferences.
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyExplicitLogout, true);
      await prefs.remove(_keyAuthToken);
      await prefs.remove(_keyUserData);
      final avatarKeys = prefs
          .getKeys()
          .where((k) => k.startsWith(_keyAvatarPrefix))
          .toList(growable: false);
      for (final key in avatarKeys) {
        await prefs.remove(key);
      }
    } catch (_) {}

    // 2. Independently delete keys from FlutterSecureStorage / Android EncryptedSharedPreferences
    try {
      await _storage.delete(key: _keyAuthToken);
    } catch (_) {}
    try {
      await _storage.delete(key: _keyUserData);
    } catch (_) {}
  }
}
