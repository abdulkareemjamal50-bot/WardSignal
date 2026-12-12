import '../../data/models/user_model.dart';

abstract class IAuthRepository {
  Future<UserModel> login(String email, String password);
  Future<UserModel?> loginWithGoogle();
  Future<UserModel> register({
    required String email,
    required String password,
    required String name,
    String? phone,
    String? community,
  });
  Future<UserModel?> checkSession();
  Future<void> logout();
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
  Future<String?> getSavedToken();
}
