import 'package:dio/dio.dart';
import '../storage/secure_storage_service.dart';

class AuthInterceptor extends Interceptor {
  final ISecureStorageService _secureStorage;
  final void Function()? onUnauthorized;

  static const Set<String> _publicAuthEndpoints = {
    '/api/auth/login',
    '/api/auth/firebase',
    '/api/auth/register',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
  };

  AuthInterceptor({
    required ISecureStorageService secureStorage,
    this.onUnauthorized,
  }) : _secureStorage = secureStorage;

  static bool isPublicAuthPath(String rawPath) {
    final uri = Uri.tryParse(rawPath);
    final pathOnly = (uri != null && uri.path.isNotEmpty) ? uri.path : rawPath;
    final normalized = pathOnly.toLowerCase().replaceAll(RegExp(r'/+$'), '');
    return _publicAuthEndpoints.contains(normalized);
  }

  static String? _extractBearerToken(Map<String, dynamic> headers) {
    for (final entry in headers.entries) {
      if (entry.key.toLowerCase() == 'authorization') {
        final raw = entry.value?.toString().trim() ?? '';
        if (raw.toLowerCase().startsWith('bearer ')) {
          final token = raw.substring(7).trim();
          return token.isNotEmpty ? token : null;
        }
      }
    }
    return null;
  }

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    if (isPublicAuthPath(options.path)) {
      final authKeys = options.headers.keys
          .where((key) => key.toLowerCase() == 'authorization')
          .toList(growable: false);
      for (final key in authKeys) {
        options.headers.remove(key);
      }
      return handler.next(options);
    }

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
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    if (err.response?.statusCode == 401 &&
        !isPublicAuthPath(err.requestOptions.path)) {
      try {
        final sentToken = _extractBearerToken(err.requestOptions.headers);
        final currentToken = await _secureStorage.getAuthToken();

        // Ignore stale 401s from a previous session/token after a fresh sign-in
        final hasActiveSession =
            currentToken != null && currentToken.isNotEmpty;
        final matchesActiveSession =
            sentToken == null || sentToken == currentToken;

        if (hasActiveSession && matchesActiveSession) {
          await _secureStorage.clearAuthToken();
          onUnauthorized?.call();
        }
      } catch (_) {
        // Avoid crashing error propagation if storage read fails
      }
    }
    return handler.next(err);
  }
}
