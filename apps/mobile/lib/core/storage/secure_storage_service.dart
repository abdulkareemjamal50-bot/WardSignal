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
  Future<void> clearAll();
}

class SecureStorageService implements ISecureStorageService {
  final FlutterSecureStorage _storage;

  static const String _keyAuthToken = 'fix9ja_auth_jwt_token';
  static const String _keyUserData = 'fix9ja_user_session_data';
  static const String _keyAvatarPrefix = 'fix9ja_user_avatar_';

  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  @override
  Future<void> saveAuthToken(String token) async {
    try {
      await _storage.write(key: _keyAuthToken, value: token);
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyAuthToken, token);
      await prefs.setBool('fix9ja_onboarding_completed', true);
    } catch (_) {}
  }

  @override
  Future<String?> getAuthToken() async {
    try {
      final token = await _storage.read(key: _keyAuthToken);
      if (token != null && token.isNotEmpty) return token;
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_keyAuthToken);
    } catch (_) {
      return null;
    }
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
    try {
      final prefs = await SharedPreferences.getInstance();
      final data = prefs.getString(_keyUserData);
      if (data != null && data.isNotEmpty) return data;
    } catch (_) {}
    try {
      return await _storage.read(key: _keyUserData);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {
    if (userId.isEmpty || avatarData.isEmpty) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('$_keyAvatarPrefix$userId', avatarData);
    } catch (_) {}
  }

  @override
  Future<String?> getUserAvatar(String userId) async {
    if (userId.isEmpty) return null;
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString('$_keyAvatarPrefix$userId');
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> clearAll() async {
    try {
      await _storage.delete(key: _keyAuthToken);
      await _storage.delete(key: _keyUserData);
    } catch (_) {}
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyAuthToken);
      await prefs.remove(_keyUserData);
    } catch (_) {}
  }
}
