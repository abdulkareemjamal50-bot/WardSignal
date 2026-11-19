import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/errors/app_failure.dart';

void main() {
  group('AppFailure Tests', () {
    test('NetworkFailure has correct message and supports Equatable', () {
      const failure1 = NetworkFailure('Connection failed');
      const failure2 = NetworkFailure('Connection failed');

      expect(failure1.message, 'Connection failed');
      expect(failure1, equals(failure2));
    });

    test('ServerFailure holds status code and message', () {
      const failure = ServerFailure('Internal error', statusCode: 500);

      expect(failure.message, 'Internal error');
      expect(failure.statusCode, 500);
    });

    test('AuthFailure has default 401 status code', () {
      const failure = AuthFailure();

      expect(failure.statusCode, 401);
      expect(failure.message, contains('Authentication failed'));
    });

    test('ValidationFailure holds fieldErrors map', () {
      const failure = ValidationFailure('Invalid input', fieldErrors: {'email': ['Invalid format']});

      expect(failure.fieldErrors, isNotNull);
      expect(failure.fieldErrors!['email'], contains('Invalid format'));
    });
  });
}
