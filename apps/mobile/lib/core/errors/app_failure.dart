import 'package:equatable/equatable.dart';

abstract class AppFailure extends Equatable {
  final String message;
  final int? statusCode;

  const AppFailure(this.message, {this.statusCode});

  @override
  List<Object?> get props => [message, statusCode];

  @override
  String toString() => message;
}

class NetworkFailure extends AppFailure {
  const NetworkFailure([super.message = 'Network connection error. Please check your internet.']);
}

class ServerFailure extends AppFailure {
  const ServerFailure(super.message, {super.statusCode});
}

class AuthFailure extends AppFailure {
  const AuthFailure([
    super.message = 'Authentication failed. Please sign in again.',
    int? statusCode = 401,
  ]) : super(statusCode: statusCode);
}

class CacheFailure extends AppFailure {
  const CacheFailure([super.message = 'Unable to read or write cached local data.']);
}

class ValidationFailure extends AppFailure {
  final Map<String, dynamic>? fieldErrors;
  const ValidationFailure(super.message, {this.fieldErrors});

  @override
  List<Object?> get props => [message, statusCode, fieldErrors];
}
