import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/config/app_config.dart';
import 'package:fix9ja/core/errors/app_failure.dart';
import 'package:fix9ja/core/network/dio_client.dart';
import 'package:fix9ja/core/storage/secure_storage_service.dart';
import 'package:fix9ja/features/auth/data/datasources/auth_remote_datasource.dart';
import 'package:fix9ja/features/auth/data/models/user_model.dart';
import 'package:fix9ja/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:fix9ja/features/auth/domain/repositories/auth_repository.dart';
import 'package:fix9ja/features/auth/presentation/controllers/auth_controller.dart';

class _MemoryStorage implements ISecureStorageService {
  String? token;
  String? userData;
  final Map<String, String> avatars = {};

  @override
  Future<bool> isExplicitlyLoggedOut() async => false;

  @override
  Future<void> clearAll() async {
    token = null;
    userData = null;
  }

  @override
  Future<void> clearAuthToken() async => token = null;

  @override
  Future<String?> getAuthToken() async => token;

  @override
  Future<String?> getUserAvatar(String userId) async => avatars[userId];

  @override
  Future<String?> getUserData() async => userData;

  @override
  Future<void> saveAuthToken(String token) async => this.token = token;

  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {
    avatars[userId] = avatarData;
  }

  @override
  Future<void> saveUserData(String userDataJson) async => userData = userDataJson;
}

class _MockAdapter implements HttpClientAdapter {
  final Future<ResponseBody> Function(RequestOptions options, int callCount) onFetch;
  int callCount = 0;

  _MockAdapter(this.onFetch);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    callCount++;
    return onFetch(options, callCount);
  }

  @override
  void close({bool force = false}) {}
}

class _FakeAuthRepository implements IAuthRepository {
  int checkSessionCalls = 0;
  Completer<UserModel?>? checkSessionCompleter;
  UserModel? sessionUser;
  UserModel? googleUser;
  UserModel? emailUser;

  @override
  Future<UserModel?> checkSession() {
    checkSessionCalls++;
    if (checkSessionCompleter != null) {
      return checkSessionCompleter!.future;
    }
    return Future.value(sessionUser);
  }

  @override
  Future<String?> getSavedToken() async => sessionUser != null ? 'saved_jwt' : null;

  @override
  Future<UserModel> login(String email, String password) async {
    final user = emailUser ??
        UserModel(id: 'u-email', email: email, role: 'RESIDENT', name: 'Resident');
    sessionUser = user;
    return user;
  }

  @override
  Future<UserModel?> loginWithGoogle() async {
    sessionUser = googleUser;
    return googleUser;
  }

  @override
  Future<void> logout() async {
    sessionUser = null;
  }

  @override
  Future<UserModel> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async {
    final user = UserModel(id: 'u-reg', email: email, role: 'RESIDENT', name: name);
    sessionUser = user;
    return user;
  }

  @override
  Future<String> requestPasswordReset(String email) async =>
      'If an account exists for that email address, a 6-digit verification code has been sent.';

  @override
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async =>
      'Password reset successful.';

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async {
    return (sessionUser ??
            const UserModel(id: 'u-1', email: 'a@b.com', role: 'RESIDENT'))
        .copyWith(name: name, phone: phone, bio: bio, avatar: avatar, community: community);
  }
}

ResponseBody _jsonResponse(Map<String, dynamic> body, int statusCode) {
  return ResponseBody.fromString(
    jsonEncode(body),
    statusCode,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

void main() {
  group('DioClient timeout & connection classification', () {
    late DioClient client;

    setUp(() {
      client = DioClient(secureStorage: _MemoryStorage());
    });

    test('Production timeouts allow Render wake-up and large responses safely', () {
      expect(AppConfig.connectTimeout.inSeconds, greaterThanOrEqualTo(30));
      expect(AppConfig.receiveTimeout.inSeconds, greaterThanOrEqualTo(60));
      expect(AppConfig.sendTimeout.inSeconds, greaterThanOrEqualTo(60));
    });

    test('Distinguishes receiveTimeout, connectionTimeout, and keep-alive drops', () {
      final req = RequestOptions(path: '/api/auth/firebase/');

      final receiveErr = client.handleDioError(
        DioException.receiveTimeout(
          timeout: const Duration(seconds: 60),
          requestOptions: req,
        ),
      );
      expect(receiveErr, isA<NetworkFailure>());
      expect(receiveErr.message.toLowerCase(), contains('taking longer'));

      final connectErr = client.handleDioError(
        DioException.connectionTimeout(
          timeout: const Duration(seconds: 30),
          requestOptions: req,
        ),
      );
      expect(connectErr, isA<NetworkFailure>());
      expect(connectErr.message.toLowerCase(), contains('timed out'));

      final keepAliveErr = client.handleDioError(
        DioException.connectionError(
          requestOptions: req,
          reason: 'Connection closed before full header was received',
          error: const HttpException('Connection closed before full header was received'),
        ),
      );
      expect(keepAliveErr, isA<NetworkFailure>());
      expect(keepAliveErr.message.toLowerCase(), contains('interrupted'));
    });

    test('Retries stale keep-alive connectionError once for POST /api/auth/firebase/', () async {
      final adapter = _MockAdapter((options, attempt) async {
        expect(options.headers['Connection'], equals('close'));
        if (attempt == 1) {
          throw DioException.connectionError(
            requestOptions: options,
            reason: 'Connection closed before full header was received',
            error: const HttpException('Connection closed before full header was received'),
          );
        }
        return _jsonResponse({
          'message': 'Google Sign-In successful',
          'token': 'valid_fix9ja_jwt_123',
          'created': false,
          'user': {
            'id': 'user-1',
            'email': 'citizen@fix9ja.ng',
            'role': 'RESIDENT',
            'name': 'Amina Bello',
          },
        }, 200);
      });

      client.dio.httpClientAdapter = adapter;
      final ds = AuthRemoteDataSource(client);

      final result = await ds.loginWithFirebaseToken('fake-firebase-id-token');

      expect(adapter.callCount, equals(2));
      expect(result['token'], equals('valid_fix9ja_jwt_123'));
      expect((result['user'] as UserModel).email, equals('citizen@fix9ja.ng'));
    });

    test('Does NOT retry non-idempotent POST /api/reports/ on connectionError', () async {
      final adapter = _MockAdapter((options, attempt) async {
        throw DioException.connectionError(
          requestOptions: options,
          reason: 'Connection closed',
          error: const HttpException('Connection closed'),
        );
      });

      client.dio.httpClientAdapter = adapter;

      await expectLater(
        () => client.dio.post('/api/reports/', data: {'title': 'Pothole'}),
        throwsA(isA<DioException>()),
      );
      expect(adapter.callCount, equals(1));
    });
  });

  group('AuthRemoteDataSource response validation', () {
    late DioClient client;
    late AuthRemoteDataSource dataSource;

    setUp(() {
      client = DioClient(secureStorage: _MemoryStorage());
      dataSource = AuthRemoteDataSource(client);
    });

    test('Rejects 200 response with empty token as AuthFailure', () async {
      client.dio.httpClientAdapter = _MockAdapter((options, _) async {
        return _jsonResponse({
          'message': 'Google Sign-In successful',
          'token': '',
          'user': {'id': 'u1', 'email': 'a@b.com', 'role': 'RESIDENT'},
        }, 200);
      });

      await expectLater(
        () => dataSource.loginWithFirebaseToken('valid-token'),
        throwsA(isA<AuthFailure>()),
      );
    });

    test('Rejects 200 response missing user map as ServerFailure', () async {
      client.dio.httpClientAdapter = _MockAdapter((options, _) async {
        return _jsonResponse({
          'token': 'jwt_ok',
          'user': null,
        }, 200);
      });

      await expectLater(
        () => dataSource.loginWithFirebaseToken('valid-token'),
        throwsA(isA<ServerFailure>()),
      );
    });

    test('Parses 201 new Google user and staff/admin roles cleanly', () async {
      client.dio.httpClientAdapter = _MockAdapter((options, _) async {
        return _jsonResponse({
          'message': 'Google Sign-In successful',
          'token': 'jwt_staff_999',
          'created': true,
          'user': {
            'id': 'staff-uuid',
            'email': 'admin@fix9ja.org',
            'role': 'ADMIN',
            'name': 'System Admin',
            'staffProfileId': 'sp-1',
            'departmentName': 'Public Works',
          },
        }, 201);
      });

      final res = await dataSource.loginWithFirebaseToken('firebase-token');
      final user = res['user'] as UserModel;

      expect(res['token'], equals('jwt_staff_999'));
      expect(user.isAdminRole, isTrue);
      expect(user.isStaffRole, isTrue);
      expect(user.departmentName, equals('Public Works'));
    });
  });

  group('AuthNotifier session deduplication & race protection', () {
    test('Deduplicates concurrent checkSession() calls', () async {
      final repo = _FakeAuthRepository();
      repo.checkSessionCompleter = Completer<UserModel?>();

      final notifier = AuthNotifier(repo);
      // Constructor already invoked checkSession(); invoke again concurrently
      final secondCall = notifier.checkSession();

      expect(repo.checkSessionCalls, equals(1));

      repo.checkSessionCompleter!.complete(
        const UserModel(id: 'u1', email: 'restored@fix9ja.ng', role: 'RESIDENT'),
      );
      await secondCall;

      expect(notifier.state.isAuthenticated, isTrue);
      expect(notifier.state.user?.email, equals('restored@fix9ja.ng'));
    });

    test('Slow startup checkSession() cannot clobber a fresh Google Sign-In', () async {
      final repo = _FakeAuthRepository();
      repo.checkSessionCompleter = Completer<UserModel?>();
      repo.googleUser = const UserModel(
        id: 'g-1',
        email: 'googleuser@gmail.com',
        role: 'RESIDENT',
        name: 'Google Resident',
      );

      final notifier = AuthNotifier(repo);
      final ok = await notifier.loginWithGoogle();
      expect(ok, isTrue);
      expect(notifier.state.user?.email, equals('googleuser@gmail.com'));

      // Now stale startup checkSession completes with null
      repo.checkSessionCompleter!.complete(null);
      await Future<void>.delayed(Duration.zero);

      expect(notifier.state.isAuthenticated, isTrue);
      expect(notifier.state.user?.email, equals('googleuser@gmail.com'));
    });

    test('Logout clears state and subsequent login succeeds cleanly', () async {
      final repo = _FakeAuthRepository();
      repo.emailUser = const UserModel(
        id: 'u-2',
        email: 'resident@fix9ja.ng',
        role: 'RESIDENT',
        name: 'Resident Two',
      );

      final notifier = AuthNotifier(repo);
      await notifier.checkSession();

      expect(await notifier.login('resident@fix9ja.ng', 'secret123'), isTrue);
      expect(notifier.state.isAuthenticated, isTrue);

      await notifier.logout();
      expect(notifier.state.isAuthenticated, isFalse);

      expect(await notifier.login('resident@fix9ja.ng', 'secret123'), isTrue);
      expect(notifier.state.isAuthenticated, isTrue);
      expect(notifier.state.user?.id, equals('u-2'));
    });
  });

  group('Complete Sign-Out persistence, restart & Firebase-failure resilience', () {
    setUp(() {
      SharedPreferences.setMockInitialValues({});
      FlutterSecureStorage.setMockInitialValues({});
    });

    test(
      'Logout clears JWT, user cache, avatars, preserves onboarding, survives Firebase failure, and app restart stays logged out',
      () async {
        final storage = SecureStorageService();
        final remote = _MockAuthRemoteDataSource();
        bool firebaseCalled = false;

        final repo = AuthRepositoryImpl(
          remoteDataSource: remote,
          secureStorage: storage,
          firebaseSignOut: () async {
            firebaseCalled = true;
            throw Exception('Simulated Firebase signOut failure');
          },
        );

        // 1. Login and verify JWT + user data + avatar + onboarding are persisted
        final loggedInUser = await repo.login('ada@fix9ja.ng', 'pass1234');
        expect(loggedInUser.email, equals('ada@fix9ja.ng'));
        await storage.saveUserAvatar(loggedInUser.id, 'data:image/jpeg;base64,AAAA');

        expect(await storage.getAuthToken(), equals('jwt_ada_123'));
        expect(await storage.getUserData(), isNotNull);
        expect(await storage.getUserAvatar(loggedInUser.id), isNotNull);

        final prefsBefore = await SharedPreferences.getInstance();
        expect(prefsBefore.getBool('fix9ja_onboarding_completed'), isTrue);

        // 2. Logout (even though Firebase sign-out throws!)
        await repo.logout();
        expect(firebaseCalled, isTrue);

        // 3. Verify JWT, cached user data, and avatar are all cleared while onboarding stays true
        expect(await storage.getAuthToken(), isNull);
        expect(await storage.getUserData(), isNull);
        expect(await storage.getUserAvatar(loggedInUser.id), isNull);
        expect(await storage.isExplicitlyLoggedOut(), isTrue);

        final prefsAfter = await SharedPreferences.getInstance();
        expect(prefsAfter.getString('fix9ja_auth_jwt_token'), isNull);
        expect(prefsAfter.getString('fix9ja_user_session_data'), isNull);
        expect(prefsAfter.getString('fix9ja_user_avatar_${loggedInUser.id}'), isNull);
        expect(prefsAfter.getBool('fix9ja_onboarding_completed'), isTrue);

        // 4. Simulate cold app restart: fresh SecureStorageService + AuthRepositoryImpl + AuthNotifier
        final restartedStorage = SecureStorageService();
        final restartedRepo = AuthRepositoryImpl(
          remoteDataSource: remote,
          secureStorage: restartedStorage,
          firebaseSignOut: () async {},
        );
        final restartedNotifier = AuthNotifier(restartedRepo);
        await restartedNotifier.checkSession();

        expect(restartedNotifier.state.isAuthenticated, isFalse);
        expect(restartedNotifier.state.user, isNull);
        expect(restartedNotifier.state.isInitialCheckDone, isTrue);

        // 5. Logging in again after logout works normally and clears explicit logout sentinel
        final relogged = await restartedNotifier.login('ada@fix9ja.ng', 'pass1234');
        expect(relogged, isTrue);
        expect(restartedNotifier.state.isAuthenticated, isTrue);
        expect(await restartedStorage.isExplicitlyLoggedOut(), isFalse);
        expect(await restartedStorage.getAuthToken(), equals('jwt_ada_123'));
      },
    );

    test(
      'In-flight checkSession() racing with logout cannot re-persist or restore signed-out user',
      () async {
        final storage = SecureStorageService();
        final meCompleter = Completer<UserModel>();
        final remote = _MockAuthRemoteDataSource(meCompleter: meCompleter);

        final repo = AuthRepositoryImpl(
          remoteDataSource: remote,
          secureStorage: storage,
          firebaseSignOut: () async {},
        );

        await repo.login('ada@fix9ja.ng', 'pass1234');

        // Start checkSession() while logged in -> awaits /api/auth/me/
        final notifier = AuthNotifier(repo);
        // Immediately sign out BEFORE /api/auth/me/ returns
        await notifier.logout();

        // Now stale /api/auth/me/ resolves with the old user
        meCompleter.complete(
          const UserModel(id: 'u-ada', email: 'ada@fix9ja.ng', role: 'RESIDENT', name: 'Ada'),
        );
        await Future<void>.delayed(const Duration(milliseconds: 20));

        expect(notifier.state.isAuthenticated, isFalse);
        expect(notifier.state.user, isNull);
        expect(await storage.getAuthToken(), isNull);
        expect(await storage.getUserData(), isNull);
      },
    );
  });
}

class _MockAuthRemoteDataSource implements IAuthRemoteDataSource {
  final Completer<UserModel>? meCompleter;

  _MockAuthRemoteDataSource({this.meCompleter});

  static const _user = UserModel(
    id: 'u-ada',
    email: 'ada@fix9ja.ng',
    role: 'RESIDENT',
    name: 'Ada Okafor',
  );

  @override
  Future<Map<String, dynamic>> login(String email, String password) async => {
        'token': 'jwt_ada_123',
        'user': _user,
      };

  @override
  Future<Map<String, dynamic>> loginWithFirebaseToken(String firebaseIdToken) async => {
        'token': 'jwt_google_456',
        'user': _user,
      };

  @override
  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async =>
      {'token': 'jwt_ada_123', 'user': _user};

  @override
  Future<UserModel> getCurrentUser() async {
    if (meCompleter != null) return meCompleter!.future;
    return _user;
  }

  @override
  Future<String> requestPasswordReset(String email) async =>
      'If an account exists for that email address, a 6-digit verification code has been sent.';

  @override
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async =>
      'Password reset successful.';

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async =>
      _user;
}
