import 'dart:io';
import 'package:dio/dio.dart';
import '../config/app_config.dart';
import '../errors/app_failure.dart';
import 'auth_interceptor.dart';
import '../storage/secure_storage_service.dart';

class DioClient {
  late final Dio _dio;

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

    // Multi-candidate failover interceptor: automatically retries across candidates on connection timeout/failure
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          return handler.next(options);
        },
        onError: (DioException error, handler) async {
          if (error.type == DioExceptionType.connectionError ||
              error.type == DioExceptionType.connectionTimeout) {
            final isRetried = error.requestOptions.extra['kNetworkRetried'] == true;
            if (!isRetried) {
              final candidates = AppConfig.candidateUrls;
              for (final candidate in candidates) {
                if (candidate == AppConfig.activeBaseUrl) continue;
                try {
                  final probeDio = Dio(
                    BaseOptions(
                      connectTimeout: const Duration(milliseconds: 2000),
                      receiveTimeout: const Duration(milliseconds: 2000),
                    ),
                  );
                  final probeRes = await probeDio.get('$candidate/api/reports/');
                  if (probeRes.statusCode == 200 ||
                      probeRes.statusCode == 401 ||
                      probeRes.statusCode == 404) {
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

  Dio get dio => _dio;

  AppFailure handleDioError(dynamic error) {
    if (error is DioException) {
      switch (error.type) {
        case DioExceptionType.connectionTimeout:
        case DioExceptionType.sendTimeout:
        case DioExceptionType.receiveTimeout:
        case DioExceptionType.connectionError:
          return const NetworkFailure('Unable to connect to Fix9ja server. Please verify your connection.');
        case DioExceptionType.badResponse:
          final statusCode = error.response?.statusCode;
          final responseData = error.response?.data;
          final serverMsg = responseData is Map
              ? (responseData['error'] ?? responseData['detail'] ?? responseData['message'])?.toString()
              : null;

          if (statusCode == 401) {
            return AuthFailure(serverMsg ?? 'Incorrect email or password. Please verify your credentials.');
          }

          if (statusCode == 403) {
            return AuthFailure(serverMsg ?? 'You are not authorized to perform this action.', 403);
          }

          if (statusCode == 409) {
            return ValidationFailure(serverMsg ?? 'An account or record with these details already exists.');
          }

          if (statusCode == 400) {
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
          return NetworkFailure(error.message ?? 'Unexpected network error occurred.');
      }
    } else if (error is SocketException) {
      return const NetworkFailure('No internet connection.');
    }
    return ServerFailure(error.toString());
  }
}
