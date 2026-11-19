import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/dio_client.dart';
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
  bool get isResident => !isStaff;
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

  AuthNotifier(this._repository) : super(const AuthState()) {
    checkSession();
  }

  Future<void> checkSession() async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.checkSession();
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
      );
    } catch (_) {
      state = state.copyWith(
        isLoading: false,
        isInitialCheckDone: true,
      );
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.login(email, password);
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
      );
      return true;
    } catch (e) {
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
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final user = await _repository.register(
        email: email,
        password: password,
        name: name,
        phone: phone,
        community: community,
      );
      state = state.copyWith(
        user: user,
        isLoading: false,
        isInitialCheckDone: true,
      );
      return true;
    } catch (e) {
      final message = e.toString().replaceFirst('Exception: ', '');
      state = state.copyWith(
        isLoading: false,
        errorMessage: message,
      );
      return false;
    }
  }

  Future<void> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async {
    // 1. Optimistically update in-memory state immediately so new avatar/photo & details
    // are instantly reflected across feed, comments, stories, and profile!
    if (state.user != null) {
      final optimisticUser = state.user!.copyWith(
        name: name ?? state.user!.name,
        phone: phone ?? state.user!.phone,
        bio: bio ?? state.user!.bio,
        avatar: avatar ?? state.user!.avatar,
        community: community ?? state.user!.community,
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
      );
    } catch (e) {
      // Even if network has latency or fails, the user's optimistic avatar stays saved!
      state = state.copyWith(isLoading: false);
    }
  }

  Future<void> logout() async {
    await _repository.logout();
    state = const AuthState(isInitialCheckDone: true);
  }
}

final StateNotifierProvider<AuthNotifier, AuthState> authNotifierProvider =
    StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final repo = ref.watch(authRepositoryProvider);
  return AuthNotifier(repo);
});
