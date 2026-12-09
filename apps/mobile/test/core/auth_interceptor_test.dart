import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/network/auth_interceptor.dart';
import 'package:fix9ja/core/storage/secure_storage_service.dart';

class FakeSecureStorageService implements ISecureStorageService {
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
  Future<void> clearAuthToken() async {
    token = null;
  }

  @override
  Future<String?> getAuthToken() async {
    return token;
  }

  @override
  Future<String?> getUserData() async {
    return userData;
  }

  @override
  Future<void> saveAuthToken(String token) async {
    this.token = token;
  }

  @override
  Future<void> saveUserData(String userDataJson) async {
    userData = userDataJson;
  }

  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {
    avatars[userId] = avatarData;
  }

  @override
  Future<String?> getUserAvatar(String userId) async {
    return avatars[userId];
  }
}

class FakeRequestHandler extends RequestInterceptorHandler {
  RequestOptions? optionsPassed;

  @override
  void next(RequestOptions requestOptions) {
    optionsPassed = requestOptions;
  }
}

class FakeErrorHandler extends ErrorInterceptorHandler {
  DioException? errorPassed;

  @override
  void next(DioException err) {
    errorPassed = err;
  }
}

void main() {
  group('AuthInterceptor Tests', () {
    late FakeSecureStorageService fakeStorage;

    setUp(() {
      fakeStorage = FakeSecureStorageService();
    });

    test('Attaches Bearer token header when token is stored', () async {
      fakeStorage.token = 'test_sample_jwt_token_123';
      final interceptor = AuthInterceptor(secureStorage: fakeStorage);

      final options = RequestOptions(path: '/api/reports/');
      final handler = FakeRequestHandler();

      await interceptor.onRequest(options, handler);

      expect(options.headers['Authorization'], 'Bearer test_sample_jwt_token_123');
      expect(handler.optionsPassed, equals(options));
    });

    test('Leaves Authorization header empty when no token is stored', () async {
      fakeStorage.token = null;
      final interceptor = AuthInterceptor(secureStorage: fakeStorage);

      final options = RequestOptions(path: '/api/reports/');
      final handler = FakeRequestHandler();

      await interceptor.onRequest(options, handler);

      expect(options.headers.containsKey('Authorization'), isFalse);
    });

    test('Omits and strips stale Authorization header on public auth routes', () async {
      fakeStorage.token = 'stale_old_jwt_token';
      final interceptor = AuthInterceptor(secureStorage: fakeStorage);

      for (final path in [
        '/api/auth/firebase/',
        '/api/auth/login/',
        '/api/auth/register/',
      ]) {
        final options = RequestOptions(
          path: path,
          headers: {'Authorization': 'Bearer leftover'},
        );
        final handler = FakeRequestHandler();

        await interceptor.onRequest(options, handler);

        expect(options.headers.containsKey('Authorization'), isFalse,
            reason: 'Public auth route $path must not send Authorization header');
        expect(handler.optionsPassed, equals(options));
      }
    });

    test('Calls onUnauthorized and clears token on 401 error for active token', () async {
      fakeStorage.token = 'expired_token';
      bool callbackFired = false;

      final interceptor = AuthInterceptor(
        secureStorage: fakeStorage,
        onUnauthorized: () {
          callbackFired = true;
        },
      );

      final requestOptions = RequestOptions(
        path: '/api/reports/',
        headers: {'Authorization': 'Bearer expired_token'},
      );
      final dioError = DioException(
        requestOptions: requestOptions,
        response: Response(
          requestOptions: requestOptions,
          statusCode: 401,
        ),
      );

      final handler = FakeErrorHandler();
      await interceptor.onError(dioError, handler);

      expect(callbackFired, isTrue);
      expect(fakeStorage.token, isNull);
      expect(handler.errorPassed, equals(dioError));
    });

    test('Does NOT wipe newly saved session when a stale 401 arrives after login', () async {
      fakeStorage.token = 'fresh_google_jwt_token';
      bool callbackFired = false;

      final interceptor = AuthInterceptor(
        secureStorage: fakeStorage,
        onUnauthorized: () {
          callbackFired = true;
        },
      );

      final staleReq = RequestOptions(
        path: '/api/auth/me/',
        headers: {'Authorization': 'Bearer old_expired_token'},
      );
      final dioError = DioException(
        requestOptions: staleReq,
        response: Response(
          requestOptions: staleReq,
          statusCode: 401,
        ),
      );

      final handler = FakeErrorHandler();
      await interceptor.onError(dioError, handler);

      expect(callbackFired, isFalse);
      expect(fakeStorage.token, equals('fresh_google_jwt_token'));
      expect(handler.errorPassed, equals(dioError));
    });

    test('Does NOT trigger logout on 401 returned by login or firebase endpoints', () async {
      fakeStorage.token = 'existing_token';
      bool callbackFired = false;

      final interceptor = AuthInterceptor(
        secureStorage: fakeStorage,
        onUnauthorized: () {
          callbackFired = true;
        },
      );

      for (final path in ['/api/auth/firebase/', '/api/auth/login/']) {
        final req = RequestOptions(path: path);
        final dioError = DioException(
          requestOptions: req,
          response: Response(requestOptions: req, statusCode: 401),
        );
        final handler = FakeErrorHandler();
        await interceptor.onError(dioError, handler);
      }

      expect(callbackFired, isFalse);
      expect(fakeStorage.token, equals('existing_token'));
    });
  });
}
