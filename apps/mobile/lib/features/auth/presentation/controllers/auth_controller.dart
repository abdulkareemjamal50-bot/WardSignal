import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/storage/cache_storage_service.dart';
import '../../../../core/storage/secure_storage_service.dart';
import '../../data/datasources/auth_remote_datasource.dart';
import '../../data/models/user_model.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../../domain/repositories/auth_repository.dart';

final Provider<ISecureStorageService> secureStorageProvider = Provider<ISecureStorageService>((ref) {
  return SecureStorageService();
});

final Provider<DioClient> dioClientProvider = Provider<DioClient>((ref) {
  final storage = ref.watch(secureStorageProvider);
  return DioClient(
    secureStorage: storage,
    onUnauthorized: () {
      ref.read(authNotifierProvider.notifier).logout();
    },
  );
});

final Provider<IAuthRemoteDataSource> authRemoteDataSourceProvider = Provider<IAuthRemoteDataSource>((ref) {
  final dioClient = ref.watch(dioClientProvider);
  return AuthRemoteDataSource(dioClient);
});

final Provider<IAuthRepository> authRepositoryProvider = Provider<IAuthRepository>((ref) {
  final remote = ref.watch(authRemoteDataSourceProvider);
  final storage = ref.watch(secureStorageProvider);
  return AuthRepositoryImpl(remoteDataSource: remote, secureStorage: storage);
});

class AuthState {
  final UserModel? user;
  final bool isLoading;
  final String? errorMessage;
  final bool isInitialCheckDone;

  const AuthState({
    this.user,
    this.isLoading = false,
    this.errorMessage,
    this.isInitialCheckDone = false,
  });

  bool get isAuthenticated => user != null;
  bool get isStaff => user?.isStaffRole ?? false;
  bool get isAdmin => user?.isAdminRole ?? false;
  bool get isResident => !isStaff && !isAdmin;
  String get userRole => user?.role ?? 'GUEST';

  AuthState copyWith({
    UserModel? user,
    bool? isLoading,
    String? errorMessage,
    bool? isInitialCheckDone,
    bool clearUser = false,
    bool clearError = false,
  }) {
    return AuthState(
      user: clearUser ? null : (user ?? this.user),
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      isInitialCheckDone: isInitialCheckDone ?? this.isInitialCheckDone,
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  final IAuthRepository _repository;
  Future<void>? _activeSessionCheck;
  int _authEpoch = 0;

  AuthNotifier(this._repository) : super(const AuthState()) {
    checkSession();
  }

  Future<void> checkSession() {
    final existing = _activeSessionCheck;
    if (existing != null) {
      return existing;
    }

    final future = _runCheckSession();
    _activeSessionCheck = future;
    future.whenComplete(() {
      if (identical(_activeSessionCheck, future)) {
        _activeSessionCheck = null;
      }
    });
    return future;
  }

  Future<void> _runCheckSession() async {
    if (!mounted) return;
    final startEpoch = _authEpoch;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.checkSession();
      if (!mounted || _authEpoch != startEpoch) return;
      state = state.copyWith(
        user: user,
        clearUser: user == null,
        isLoading: false,
        isInitialCheckDone: true,
      );
    } catch (_) {
      if (!mounted || _authEpoch != startEpoch) return;
      state = state.copyWith(
        isLoading: false,
        isInitialCheckDone: true,
      );
    }
  }

  Future<bool> login(String email, String password) async {
    if (!mounted) return false;
    final opEpoch = ++_authEpoch;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.login(email, password);
      if (!mounted || _authEpoch != opEpoch) return false;
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
        clearError: true,
      );
      return true;
    } catch (e) {
      if (!mounted || _authEpoch != opEpoch) return false;
      final message = e.toString().replaceFirst('Exception: ', '');
      state = state.copyWith(
        isLoading: false,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<bool> loginWithGoogle() async {
    if (!mounted) return false;
    final opEpoch = ++_authEpoch;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.loginWithGoogle();
      if (!mounted || _authEpoch != opEpoch) return false;
      if (user == null) {
        // User cancelled the Google sign-in sheet
        state = state.copyWith(isLoading: false, clearError: true);
        return false;
      }
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
        clearError: true,
      );
      return true;
    } catch (e) {
      if (!mounted || _authEpoch != opEpoch) return false;
      final message = e.toString().replaceFirst('Exception: ', '');
      state = state.copyWith(
        isLoading: false,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<bool> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async {
    if (!mounted) return false;
    final opEpoch = ++_authEpoch;
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.register(
        email: email,
        password: password,
        name: name,
        phone: phone,
        community: community,
      );
      if (!mounted || _authEpoch != opEpoch) return false;
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
        clearError: true,
      );
      return true;
    } catch (e) {
      if (!mounted || _authEpoch != opEpoch) return false;
      final message = e.toString().replaceFirst('Exception: ', '');
      state = state.copyWith(
        isLoading: false,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<bool> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async {
    final previousUser = state.user;
    if (previousUser != null) {
      final optimisticUser = previousUser.copyWith(
        name: name ?? previousUser.name,
        phone: phone ?? previousUser.phone,
        bio: bio ?? previousUser.bio,
        avatar: avatar ?? previousUser.avatar,
        community: community ?? previousUser.community,
      );
      state = state.copyWith(user: optimisticUser, clearError: true);
    }

    try {
      final updated = await _repository.updateProfile(
        name: name,
        phone: phone,
        bio: bio,
        avatar: avatar,
        community: community,
      );
      state = state.copyWith(
        user: updated,
        isLoading: false,
        clearError: true,
      );
      return true;
    } catch (e) {
      final message = e.toString().replaceFirst('Exception: ', '');
      state = state.copyWith(
        user: previousUser,
        isLoading: false,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<void> logout() async {
    // 1. Invalidate any in-flight checkSession()/login() immediately and clear in-memory user state
    _authEpoch++;
    _activeSessionCheck = null;
    if (mounted) {
      state = const AuthState(isInitialCheckDone: true);
    }

    // 2. Clear persistent JWT, cached user session, avatars, and Firebase/Google auth
    try {
      await _repository.logout();
    } catch (_) {}

    // 3. Clear account-specific cached report lists in Hive (never touches offline unsynced queue)
    try {
      if (Hive.isBoxOpen(CacheStorageService.boxFeeds)) {
        final box = Hive.box(CacheStorageService.boxFeeds);
        final accountKeys = box.keys
            .where((k) => k.toString().startsWith('my_reports'))
            .toList(growable: false);
        for (final key in accountKeys) {
          await box.delete(key);
        }
      }
    } catch (_) {}

    if (!mounted) return;
    state = const AuthState(isInitialCheckDone: true);
  }
}

final StateNotifierProvider<AuthNotifier, AuthState> authNotifierProvider =
    StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final repo = ref.watch(authRepositoryProvider);
  return AuthNotifier(repo);
});
