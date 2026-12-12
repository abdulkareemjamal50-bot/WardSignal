import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/network/dio_client.dart';
import 'package:fix9ja/core/storage/secure_storage_service.dart';
import 'package:fix9ja/features/auth/data/datasources/auth_remote_datasource.dart';
import 'package:fix9ja/features/auth/data/models/user_model.dart';
import 'package:fix9ja/features/auth/domain/repositories/auth_repository.dart';
import 'package:fix9ja/features/auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/auth/presentation/screens/forgot_password_screen.dart';

class _MemStorage implements ISecureStorageService {
  @override
  Future<void> clearAll() async {}
  @override
  Future<void> clearAuthToken() async {}
  @override
  Future<String?> getAuthToken() async => 'stale_jwt_should_not_be_sent';
  @override
  Future<String?> getUserAvatar(String userId) async => null;
  @override
  Future<String?> getUserData() async => null;
  @override
  Future<bool> isExplicitlyLoggedOut() async => false;
  @override
  Future<void> saveAuthToken(String token) async {}
  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {}
  @override
  Future<void> saveUserData(String userDataJson) async {}
}

class _ResetMockAdapter implements HttpClientAdapter {
  final List<RequestOptions> requests = [];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    requests.add(options);
    if (options.path.contains('forgot-password')) {
      return ResponseBody.fromString(
        jsonEncode({'message': 'If an account exists for that email address, a 6-digit verification code has been sent.'}),
        200,
        headers: {Headers.contentTypeHeader: [Headers.jsonContentType]},
      );
    }
    return ResponseBody.fromString(
      jsonEncode({'message': 'Your password has been reset successfully.'}),
      200,
      headers: {Headers.contentTypeHeader: [Headers.jsonContentType]},
    );
  }

  @override
  void close({bool force = false}) {}
}

class _ResetStubAuthRepo implements IAuthRepository {
  String? lastRequestedEmail;
  String? lastResetEmail;
  String? lastResetCode;

  @override
  Future<UserModel?> checkSession() async => null;
  @override
  Future<String?> getSavedToken() async => null;
  @override
  Future<UserModel> login(String email, String password) async => throw UnimplementedError();
  @override
  Future<UserModel?> loginWithGoogle() async => null;
  @override
  Future<void> logout() async {}
  @override
  Future<UserModel> register({required String email, required String password, required String name, String? phone, String? community}) async => throw UnimplementedError();
  @override
  Future<UserModel> updateProfile({String? name, String? phone, String? bio, String? avatar, String? community}) async => throw UnimplementedError();

  @override
  Future<String> requestPasswordReset(String email) async {
    lastRequestedEmail = email;
    return 'If an account exists for that email address, a 6-digit verification code has been sent.';
  }

  @override
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async {
    lastResetEmail = email;
    lastResetCode = code;
    return 'Your password has been reset successfully.';
  }
}

void main() {
  test('AuthRemoteDataSource calls forgot/reset endpoints with 6-digit code and strips stale Authorization header', () async {
    final adapter = _ResetMockAdapter();
    final dio = DioClient(
      secureStorage: _MemStorage(),
      baseUrl: 'https://fix9ja-mobile.onrender.com',
    );
    dio.dio.httpClientAdapter = adapter;

    final ds = AuthRemoteDataSource(dio);
    final reqMsg = await ds.requestPasswordReset('ada@fix9ja.ng');
    expect(reqMsg, contains('6-digit'));
    expect(adapter.requests.first.path, '/api/auth/forgot-password/');
    expect(adapter.requests.first.headers.containsKey('Authorization'), isFalse);

    final resetMsg = await ds.confirmPasswordReset(
      email: 'ada@fix9ja.ng',
      code: '482910',
      newPassword: 'StrongNewPassword123!',
    );
    expect(resetMsg, contains('successfully'));
    expect(adapter.requests.last.path, '/api/auth/reset-password/');
    expect(adapter.requests.last.headers.containsKey('Authorization'), isFalse);
    expect((adapter.requests.last.data as Map)['code'], '482910');
  });

  testWidgets('ForgotPasswordScreen renders cleanly at 320px/1.5x scale and requires 6-digit code', (tester) async {
    tester.view.physicalSize = const Size(320, 680);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final repo = _ResetStubAuthRepo();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(repo),
        ],
        child: MaterialApp(
          builder: (ctx, child) => MediaQuery(
            data: MediaQuery.of(ctx).copyWith(textScaler: const TextScaler.linear(1.5)),
            child: child!,
          ),
          home: const ForgotPasswordScreen(initialEmail: 'ada@fix9ja.ng'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    expect(find.text('Send 6-Digit Code'), findsOneWidget);

    await tester.ensureVisible(find.text('Send 6-Digit Code'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Send 6-Digit Code'));
    await tester.pumpAndSettle();
    expect(repo.lastRequestedEmail, 'ada@fix9ja.ng');
    expect(find.text('Verify Code & Reset Password'), findsWidgets);
    expect(tester.takeException(), isNull);
  });
}
