import 'dart:convert';
import '../../../../core/services/firebase_service.dart';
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

  Future<UserModel> _mergeAndPersistUser(UserModel user) async {
    String? effectiveAvatar = user.avatar;
    if (effectiveAvatar != null && effectiveAvatar.isNotEmpty) {
      await _secureStorage.saveUserAvatar(user.id, effectiveAvatar);
    } else {
      final savedAvatar = await _secureStorage.getUserAvatar(user.id);
      if (savedAvatar != null && savedAvatar.isNotEmpty) {
        effectiveAvatar = savedAvatar;
      }
    }
    final merged = user.copyWith(avatar: effectiveAvatar);
    await _secureStorage.saveUserData(jsonEncode(merged.toJson()));
    return merged;
  }

  @override
  Future<UserModel> login(String email, String password) async {
    final result = await _remoteDataSource.login(email, password);
    final token = result['token'] as String;
    final user = result['user'] as UserModel;

    await _secureStorage.saveAuthToken(token);
    return await _mergeAndPersistUser(user);
  }

  @override
  Future<UserModel?> loginWithGoogle() async {
    final idToken = await Fix9jaFirebaseService.signInWithGoogleAndGetIdToken();
    if (idToken == null || idToken.isEmpty) {
      return null; // User cancelled Google picker
    }
    final result = await _remoteDataSource.loginWithFirebaseToken(idToken);
    final token = result['token'] as String;
    final user = result['user'] as UserModel;

    await _secureStorage.saveAuthToken(token);
    return await _mergeAndPersistUser(user);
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
    return await _mergeAndPersistUser(user);
  }

  @override
  Future<UserModel?> checkSession() async {
    final token = await _secureStorage.getAuthToken();
    if (token == null || token.isEmpty) {
      return null;
    }

    UserModel? cachedUser;
    final cachedJson = await _secureStorage.getUserData();
    if (cachedJson != null && cachedJson.isNotEmpty) {
      try {
        cachedUser = UserModel.fromJson(jsonDecode(cachedJson) as Map<String, dynamic>);
      } catch (_) {}
    }

    try {
      final remoteUser = await _remoteDataSource.getCurrentUser();
      final effectiveAvatar = (remoteUser.avatar != null && remoteUser.avatar!.isNotEmpty)
          ? remoteUser.avatar
          : (cachedUser?.avatar ?? await _secureStorage.getUserAvatar(remoteUser.id));

      final merged = remoteUser.copyWith(avatar: effectiveAvatar);
      await _mergeAndPersistUser(merged);

      // If local device had an avatar that hadn't synced to remote yet, push it in background
      if ((remoteUser.avatar == null || remoteUser.avatar!.isEmpty) &&
          effectiveAvatar != null &&
          effectiveAvatar.isNotEmpty) {
        _remoteDataSource.updateProfile(avatar: effectiveAvatar).ignore();
      }
      return merged;
    } catch (_) {
      if (cachedUser != null) {
        return await _mergeAndPersistUser(cachedUser);
      }
      return null;
    }
  }

  @override
  Future<void> logout() async {
    await Fix9jaFirebaseService.signOutFirebase();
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
    // Save avatar locally immediately so it is never lost on reload
    final cachedJson = await _secureStorage.getUserData();
    if (cachedJson != null && cachedJson.isNotEmpty) {
      try {
        final existing = UserModel.fromJson(jsonDecode(cachedJson) as Map<String, dynamic>);
        final localUpdated = existing.copyWith(
          name: name ?? existing.name,
          phone: phone ?? existing.phone,
          bio: bio ?? existing.bio,
          avatar: avatar ?? existing.avatar,
          community: community ?? existing.community,
        );
        await _mergeAndPersistUser(localUpdated);
      } catch (_) {}
    }

    final user = await _remoteDataSource.updateProfile(
      name: name,
      phone: phone,
      bio: bio,
      avatar: avatar,
      community: community,
    );

    return await _mergeAndPersistUser(user);
  }

  @override
  Future<String?> getSavedToken() async {
    return await _secureStorage.getAuthToken();
  }
}
