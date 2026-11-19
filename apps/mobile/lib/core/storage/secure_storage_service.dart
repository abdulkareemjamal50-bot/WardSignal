import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract class ISecureStorageService {
  Future<void> saveAuthToken(String token);
  Future<String?> getAuthToken();
  Future<void> clearAuthToken();
  Future<void> saveUserData(String userDataJson);
  Future<String?> getUserData();
  Future<void> clearAll();
}

class SecureStorageService implements ISecureStorageService {
  final FlutterSecureStorage _storage;

  static const String _keyAuthToken = 'fix9ja_auth_jwt_token';
  static const String _keyUserData = 'fix9ja_user_session_data';

  SecureStorageService({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  @override
  Future<void> saveAuthToken(String token) async {
    await _storage.write(key: _keyAuthToken, value: token);
  }

  @override
  Future<String?> getAuthToken() async {
    return await _storage.read(key: _keyAuthToken);
  }

  @override
  Future<void> clearAuthToken() async {
    await _storage.delete(key: _keyAuthToken);
  }

  @override
  Future<void> saveUserData(String userDataJson) async {
    await _storage.write(key: _keyUserData, value: userDataJson);
  }

  @override
  Future<String?> getUserData() async {
    return await _storage.read(key: _keyUserData);
  }

  @override
  Future<void> clearAll() async {
    await _storage.deleteAll();
  }
}
