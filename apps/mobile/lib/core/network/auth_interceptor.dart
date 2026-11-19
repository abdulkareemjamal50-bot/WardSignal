import 'package:dio/dio.dart';
import '../storage/secure_storage_service.dart';

class AuthInterceptor extends Interceptor {
  final ISecureStorageService _secureStorage;
  final void Function()? onUnauthorized;

  AuthInterceptor({
    required ISecureStorageService secureStorage,
    this.onUnauthorized,
  }) : _secureStorage = secureStorage;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    try {
      final token = await _secureStorage.getAuthToken();
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    } catch (_) {
      // Proceed without token if secure storage is unavailable
    }
    return handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    if (err.response?.statusCode == 401) {
      // Clear token and notify app to route to login
      _secureStorage.clearAuthToken();
      onUnauthorized?.call();
    }
    return handler.next(err);
  }
}
