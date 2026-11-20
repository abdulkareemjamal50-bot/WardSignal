import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/network/auth_interceptor.dart';
import 'package:fix9ja/core/storage/secure_storage_service.dart';

class FakeSecureStorageService implements ISecureStorageService {
  String? token;
  String? userData;
  final Map<String, String> avatars = {};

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

    test('Calls onUnauthorized and clears token on 401 error', () async {
      fakeStorage.token = 'expired_token';
      bool callbackFired = false;

      final interceptor = AuthInterceptor(
        secureStorage: fakeStorage,
        onUnauthorized: () {
          callbackFired = true;
        },
      );

      final dioError = DioException(
        requestOptions: RequestOptions(path: '/api/reports/'),
        response: Response(
          requestOptions: RequestOptions(path: '/api/reports/'),
          statusCode: 401,
        ),
      );

      final handler = FakeErrorHandler();
      interceptor.onError(dioError, handler);

      expect(callbackFired, isTrue);
      expect(fakeStorage.token, isNull);
      expect(handler.errorPassed, equals(dioError));
    });
  });
}
