import 'dart:convert';
import '../../../../core/storage/secure_storage_service.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/auth_remote_datasource.dart';
import '../models/user_model.dart';

class AuthRepositoryImpl implements IAuthRepository {
  final IAuthRemoteDataSource _remoteDataSource;
  final ISecureStorageService _secureStorage;

  AuthRepositoryImpl({
    required IAuthRemoteDataSource remoteDataSource,
    required ISecureStorageService secureStorage,
  })  : _remoteDataSource = remoteDataSource,
        _secureStorage = secureStorage;

  @override
  Future<UserModel> login(String email, String password) async {
    final result = await _remoteDataSource.login(email, password);
    final token = result['token'] as String;
    final user = result['user'] as UserModel;

    await _secureStorage.saveAuthToken(token);
    await _secureStorage.saveUserData(jsonEncode(user.toJson()));

    return user;
  }

  @override
  Future<UserModel> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async {
    final result = await _remoteDataSource.register(
      email: email,
      password: password,
      name: name,
      phone: phone,
      community: community,
    );

    final token = result['token'] as String;
    final user = result['user'] as UserModel;

    await _secureStorage.saveAuthToken(token);
    await _secureStorage.saveUserData(jsonEncode(user.toJson()));

    return user;
  }

  @override
  Future<UserModel?> checkSession() async {
    final token = await _secureStorage.getAuthToken();
    if (token == null || token.isEmpty) {
      return null;
    }

    try {
      final user = await _remoteDataSource.getCurrentUser();
      await _secureStorage.saveUserData(jsonEncode(user.toJson()));
      return user;
    } catch (_) {
      // If token expired or offline, check cached user data
      final cachedJson = await _secureStorage.getUserData();
      if (cachedJson != null && cachedJson.isNotEmpty) {
        try {
          return UserModel.fromJson(jsonDecode(cachedJson) as Map<String, dynamic>);
        } catch (_) {}
      }
      return null;
    }
  }

  @override
  Future<void> logout() async {
    await _secureStorage.clearAll();
  }

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async {
    final user = await _remoteDataSource.updateProfile(
      name: name,
      phone: phone,
      bio: bio,
      avatar: avatar,
      community: community,
    );

    await _secureStorage.saveUserData(jsonEncode(user.toJson()));
    return user;
  }

  @override
  Future<String?> getSavedToken() async {
    return await _secureStorage.getAuthToken();
  }
}
