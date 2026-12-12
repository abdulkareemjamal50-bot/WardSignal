import 'package:dio/dio.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/network/dio_client.dart';
import '../models/user_model.dart';

abstract class IAuthRemoteDataSource {
  Future<Map<String, dynamic>> login(String email, String password);
  Future<Map<String, dynamic>> loginWithFirebaseToken(String idToken);
  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  });
  Future<UserModel> getCurrentUser();
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  });
  Future<String> requestPasswordReset(String email);
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  });
}

class AuthRemoteDataSource implements IAuthRemoteDataSource {
  final DioClient _dioClient;

  AuthRemoteDataSource(this._dioClient);

  static Options _freshAuthRequestOptions() {
    // Use a fresh TLS connection for authentication exchanges so returning
    // from native Android Google Sign-In picker never writes onto a stale
    // Cloudflare/carrier-NAT keep-alive socket.
    return Options(
      persistentConnection: false,
      headers: const {'Connection': 'close'},
    );
  }

  Map<String, dynamic> _parseAuthResponse(dynamic rawData) {
    if (rawData is! Map) {
      throw const ServerFailure(
        'Unexpected authentication response from Fix9ja server. Please try again.',
      );
    }
    final data = Map<String, dynamic>.from(rawData);
    final token = data['token']?.toString().trim() ?? '';
    if (token.isEmpty) {
      throw const AuthFailure(
        'Fix9ja server did not return a valid session token. Please try again.',
      );
    }

    final rawUser = data['user'];
    if (rawUser is! Map) {
      throw const ServerFailure(
        'Fix9ja server did not return user account details. Please try again.',
      );
    }

    final user = UserModel.fromJson(Map<String, dynamic>.from(rawUser));
    if (user.id.isEmpty && user.email.isEmpty) {
      throw const ServerFailure(
        'Incomplete user profile returned by Fix9ja server. Please try again.',
      );
    }

    return {
      'token': token,
      'user': user,
    };
  }

  UserModel _parseUserResponse(dynamic rawData) {
    if (rawData is! Map) {
      throw const ServerFailure(
        'Unexpected profile response from Fix9ja server.',
      );
    }
    final data = Map<String, dynamic>.from(rawData);
    final rawUser = data['user'] ?? data;
    if (rawUser is! Map) {
      throw const ServerFailure(
        'Invalid user payload received from Fix9ja server.',
      );
    }
    return UserModel.fromJson(Map<String, dynamic>.from(rawUser));
  }

  @override
  Future<Map<String, dynamic>> login(String email, String password) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/auth/login/',
        data: {
          'email': email.trim(),
          'password': password,
        },
        options: _freshAuthRequestOptions(),
      );

      return _parseAuthResponse(response.data);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> loginWithFirebaseToken(String idToken) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/auth/firebase/',
        data: {'idToken': idToken},
        options: _freshAuthRequestOptions(),
      );

      return _parseAuthResponse(response.data);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  }) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/auth/register/',
        data: {
          'email': email.trim(),
          'password': password,
          'name': name.trim(),
          'phone': phone?.trim(),
          'community': community?.trim() ?? 'Fix9ja Nigerian Civic Network',
          'role': 'RESIDENT',
        },
        options: _freshAuthRequestOptions(),
      );

      return _parseAuthResponse(response.data);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<UserModel> getCurrentUser() async {
    try {
      final response = await _dioClient.dio.get('/api/auth/me/');
      return _parseUserResponse(response.data);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<UserModel> updateProfile({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) async {
    try {
      final payload = <String, dynamic>{};
      if (name != null) payload['name'] = name;
      if (phone != null) payload['phone'] = phone;
      if (bio != null) payload['bio'] = bio;
      if (avatar != null) payload['avatar'] = avatar;
      if (community != null) payload['community'] = community;

      final response = await _dioClient.dio.patch(
        '/api/auth/profile/',
        data: payload,
      );

      return _parseUserResponse(response.data);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<String> requestPasswordReset(String email) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/auth/forgot-password/',
        data: {'email': email.trim()},
        options: _freshAuthRequestOptions(),
      );
      if (response.data is Map && (response.data as Map)['message'] != null) {
        return (response.data as Map)['message'].toString();
      }
      return 'If an account exists for that email address, a 6-digit verification code has been sent.';
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<String> confirmPasswordReset({
    required String email,
    required String code,
    required String newPassword,
  }) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/auth/reset-password/',
        data: {
          'email': email.trim(),
          'code': code.trim(),
          'newPassword': newPassword,
        },
        options: _freshAuthRequestOptions(),
      );
      if (response.data is Map && (response.data as Map)['message'] != null) {
        return (response.data as Map)['message'].toString();
      }
      return 'Your password has been reset successfully. You can now sign in with your new password.';
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }
}
