import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../config/app_config.dart';
import '../errors/app_failure.dart';
import 'auth_interceptor.dart';
import '../storage/secure_storage_service.dart';

class DioClient {
  late final Dio _dio;

  static const Set<String> _idempotentAuthRetryPaths = {
    '/api/auth/firebase',
    '/api/auth/login',
  };

  static bool _isRetryableTransientError(DioException error) {
    if (error.type == DioExceptionType.connectionError) {
      return true;
    }
    if (error.type == DioExceptionType.unknown) {
      final underlying = error.error;
      if (underlying is HttpException || underlying is HandshakeException) {
        return true;
      }
      if (underlying is SocketException) {
        final msg = underlying.message.toLowerCase();
        if (msg.contains('reset') ||
            msg.contains('broken pipe') ||
            msg.contains('closed')) {
          return true;
        }
      }
    }
    return false;
  }

  static bool _isSafeToRetryRequest(RequestOptions options) {
    final method = options.method.toUpperCase();
    if (method == 'GET' || method == 'HEAD' || method == 'OPTIONS') {
      return true;
    }
    if (method == 'POST') {
      final uri = Uri.tryParse(options.path);
      final pathOnly = (uri != null && uri.path.isNotEmpty) ? uri.path : options.path;
      final normalized = pathOnly.toLowerCase().replaceAll(RegExp(r'/+$'), '');
      return _idempotentAuthRetryPaths.contains(normalized);
    }
    return false;
  }

  DioClient({
    required ISecureStorageService secureStorage,
    String? baseUrl,
    void Function()? onUnauthorized,
  }) {
    _dio = Dio(
      BaseOptions(
        baseUrl: baseUrl ?? AppConfig.apiBaseUrl,
        connectTimeout: AppConfig.connectTimeout,
        receiveTimeout: AppConfig.receiveTimeout,
        sendTimeout: AppConfig.sendTimeout,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      ),
    );

    _dio.interceptors.add(
      AuthInterceptor(
        secureStorage: secureStorage,
        onUnauthorized: onUnauthorized,
      ),
    );

    // Production-safe single retry on stale keep-alive / transient socket drops
    // for idempotent GET/HEAD requests and idempotent auth exchange endpoints.
    _dio.interceptors.add(
      InterceptorsWrapper(
        onError: (DioException error, handler) async {
          final alreadyRetried = error.requestOptions.extra['kTransientRetried'] == true;
          if (!alreadyRetried &&
              _isRetryableTransientError(error) &&
              _isSafeToRetryRequest(error.requestOptions)) {
            debugPrint(
              'Fix9ja Dio transient retry: ${error.requestOptions.method} '
              '${error.requestOptions.path} (${error.type}: ${error.error?.runtimeType})',
            );
            await Future<void>.delayed(const Duration(milliseconds: 350));
            try {
              final retryHeaders = Map<String, dynamic>.from(error.requestOptions.headers);
              retryHeaders['Connection'] = 'close';

              final retryOptions = Options(
                method: error.requestOptions.method,
                headers: retryHeaders,
                responseType: error.requestOptions.responseType,
                contentType: error.requestOptions.contentType,
                persistentConnection: false,
                sendTimeout: error.requestOptions.sendTimeout,
                receiveTimeout: error.requestOptions.receiveTimeout,
                extra: {
                  ...error.requestOptions.extra,
                  'kTransientRetried': true,
                },
              );

              final response = await _dio.request<dynamic>(
                error.requestOptions.path,
                data: error.requestOptions.data,
                queryParameters: error.requestOptions.queryParameters,
                options: retryOptions,
                cancelToken: error.requestOptions.cancelToken,
              );
              return handler.resolve(response);
            } on DioException catch (retryError) {
              return handler.next(retryError);
            } catch (_) {
              return handler.next(error);
            }
          }
          return handler.next(error);
        },
      ),
    );

    // Development-only LAN failover interceptor; production always targets Render
    if (!AppConfig.isProduction) {
      _dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) => handler.next(options),
          onError: (DioException error, handler) async {
            if (error.type == DioExceptionType.connectionError ||
                error.type == DioExceptionType.connectionTimeout) {
              final isRetried = error.requestOptions.extra['kNetworkRetried'] == true;
              if (!isRetried) {
                for (final candidate in AppConfig.candidateUrls) {
                  if (candidate == AppConfig.activeBaseUrl) continue;
                  try {
                    final probeDio = Dio(
                      BaseOptions(
                        connectTimeout: const Duration(milliseconds: 2000),
                        receiveTimeout: const Duration(milliseconds: 2000),
                      ),
                    );
                    final probeRes = await probeDio.get('$candidate/api/health/');
                    if (probeRes.statusCode == 200) {
                      AppConfig.activeBaseUrl = candidate;
                      _dio.options.baseUrl = candidate;
                      final path = error.requestOptions.path;
                      final retryUrl = path.startsWith('http') ? path : '$candidate$path';
                      final retryOptions = Options(
                        method: error.requestOptions.method,
                        headers: error.requestOptions.headers,
                        responseType: error.requestOptions.responseType,
                        contentType: error.requestOptions.contentType,
                        extra: {
                          ...error.requestOptions.extra,
                          'kNetworkRetried': true,
                        },
                      );

                      final response = await _dio.request(
                        retryUrl,
                        data: error.requestOptions.data,
                        queryParameters: error.requestOptions.queryParameters,
                        options: retryOptions,
                      );
                      return handler.resolve(response);
                    }
                  } catch (_) {
                    // candidate unreachable, continue checking next
                  }
                }
              }
            }
            return handler.next(error);
          },
        ),
      );
    }
  }

  Dio get dio => _dio;

  AppFailure handleDioError(dynamic error) {
    if (error is AppFailure) {
      return error;
    }
    if (error is DioException) {
      debugPrint(
        'Fix9ja DioError [${error.type.name}] '
        '${error.requestOptions.method} ${error.requestOptions.path} '
        'status=${error.response?.statusCode} '
        'underlying=${error.error?.runtimeType}',
      );

      switch (error.type) {
        case DioExceptionType.connectionTimeout:
          return const NetworkFailure(
            'Connection to Fix9ja server timed out. The server may be waking up — please try again.',
          );
        case DioExceptionType.receiveTimeout:
          return const NetworkFailure(
            'Fix9ja server is taking longer than usual to respond. Please try again.',
          );
        case DioExceptionType.sendTimeout:
          return const NetworkFailure(
            'Sending your request to Fix9ja server timed out. Please check your connection and try again.',
          );
        case DioExceptionType.connectionError:
          if (error.error is HttpException) {
            return const NetworkFailure(
              'Connection to Fix9ja server was interrupted. Please try again.',
            );
          }
          return const NetworkFailure(
            'Unable to reach Fix9ja server. Please check your internet connection and try again.',
          );
        case DioExceptionType.badCertificate:
          return const NetworkFailure(
            'Secure SSL connection to Fix9ja server could not be verified.',
          );
        case DioExceptionType.badResponse:
          final statusCode = error.response?.statusCode;
          final responseData = error.response?.data;
          final serverMsg = responseData is Map
              ? (responseData['error'] ?? responseData['detail'] ?? responseData['message'])?.toString()
              : null;

          if (statusCode == 401) {
            return AuthFailure(serverMsg ?? 'Session expired or invalid credentials. Please sign in again.');
          }

          if (statusCode == 403) {
            return AuthFailure(serverMsg ?? 'You are not authorized to perform this action.', 403);
          }

          if (statusCode == 409) {
            return ValidationFailure(serverMsg ?? 'An account or record with these details already exists.');
          }

          if (statusCode == 400 || statusCode == 422) {
            return ValidationFailure(
              serverMsg ?? 'Please check your input and try again.',
              fieldErrors: responseData is Map<String, dynamic> ? responseData : null,
            );
          }

          if (statusCode != null && statusCode >= 500) {
            return ServerFailure(serverMsg ?? 'Server encountered an error. Please try again later.', statusCode: statusCode);
          }

          return ServerFailure(
            serverMsg ?? (error.response?.statusMessage ?? 'An error occurred.'),
            statusCode: statusCode,
          );

        case DioExceptionType.cancel:
          return const ServerFailure('Request was cancelled.');
        default:
          if (error.error is SocketException) {
            return const NetworkFailure('No internet connection.');
          }
          if (error.error is HttpException) {
            return const NetworkFailure(
              'Connection to Fix9ja server was interrupted. Please try again.',
            );
          }
          if (error.error is FormatException) {
            return const ServerFailure(
              'Received an unexpected response format from Fix9ja server.',
            );
          }
          return NetworkFailure(error.message ?? 'Unexpected network error occurred.');
      }
    } else if (error is SocketException) {
      return const NetworkFailure('No internet connection.');
    }
    return ServerFailure(error.toString());
  }
}
