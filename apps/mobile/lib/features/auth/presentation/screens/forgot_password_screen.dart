import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../controllers/auth_controller.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  final String? initialEmail;

  const ForgotPasswordScreen({super.key, this.initialEmail});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _codeSentStep = false;
  bool _isSubmitting = false;
  bool _isResending = false;
  String? _statusMessage;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    final initial = widget.initialEmail?.trim() ?? '';
    if (initial.isNotEmpty) {
      _emailController.text = initial;
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _codeController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _requestCode({bool isResend = false}) async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _errorMessage = 'Please enter a valid email address.');
      return;
    }

    setState(() {
      _errorMessage = null;
      if (isResend) {
        _isResending = true;
      } else {
        _isSubmitting = true;
      }
    });

    try {
      final repo = ref.read(authRepositoryProvider);
      final message = await repo.requestPasswordReset(email);
      if (!mounted) return;
      ref.read(audioServiceProvider).playSuccessSound();
      setState(() {
        _codeSentStep = true;
        _statusMessage = message;
        _errorMessage = null;
      });
    } catch (e) {
      if (!mounted) return;
      ref.read(audioServiceProvider).playErrorSound();
      final msg = e is AppFailure
          ? e.message
          : 'Unable to send verification code right now. Please try again shortly.';
      setState(() => _errorMessage = msg);
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
          _isResending = false;
        });
      }
    }
  }

  Future<void> _confirmReset() async {
    final email = _emailController.text.trim();
    final code = _codeController.text.replaceAll(RegExp(r'[^0-9]'), '');
    final newPassword = _newPasswordController.text;
    final confirmPassword = _confirmPasswordController.text;

    if (email.isEmpty || !email.contains('@')) {
      setState(() => _errorMessage = 'Please enter a valid email address.');
      return;
    }
    if (code.length != 6) {
      setState(() => _errorMessage = 'Please enter the 6-digit verification code from your email.');
      return;
    }
    if (newPassword.length < 6) {
      setState(() => _errorMessage = 'New password must be at least 6 characters long.');
      return;
    }
    if (newPassword != confirmPassword) {
      setState(() => _errorMessage = 'Passwords do not match.');
      return;
    }

    setState(() {
      _errorMessage = null;
      _isSubmitting = true;
    });

    try {
      final repo = ref.read(authRepositoryProvider);
      final message = await repo.confirmPasswordReset(
        email: email,
        code: code,
        newPassword: newPassword,
      );
      if (!mounted) return;
      _newPasswordController.clear();
      _confirmPasswordController.clear();
      _codeController.clear();
      ref.read(audioServiceProvider).playSuccessSound();

      await showFix9jaFeedbackPopup(
        context,
        title: 'Password Updated',
        message: message,
        isError: false,
      );
      if (!mounted) return;
      context.go(RoutePaths.signIn);
    } catch (e) {
      if (!mounted) return;
      ref.read(audioServiceProvider).playErrorSound();
      final msg = e is AppFailure
          ? e.message
          : 'Invalid or expired verification code. Please request a new code and try again.';
      setState(() => _errorMessage = msg);
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primaryText = isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final secondaryText = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: Icon(Icons.arrow_back_ios_new_rounded, size: 20, color: primaryText),
          onPressed: () {
            if (_codeSentStep) {
              setState(() {
                _codeSentStep = false;
                _errorMessage = null;
              });
            } else if (context.canPop()) {
              context.pop();
            } else {
              context.go(RoutePaths.signIn);
            }
          },
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 110, maxHeight: 38),
                    child: Image.asset(
                      'assets/images/fix9ja_logo.png',
                      fit: BoxFit.contain,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.lock_reset_rounded,
                        size: 32,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'Account Recovery',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              Text(
                _codeSentStep ? 'Verify Code & Reset Password' : 'Forgot Password?',
                style: TextStyle(
                  fontSize: 24,
                  fontWeight: FontWeight.w800,
                  color: primaryText,
                  letterSpacing: -0.4,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                _codeSentStep
                    ? 'Enter the 6-digit verification code sent to your email and choose a new password.'
                    : 'Enter your registered email address and we will send a single-use 6-digit verification code valid for 15 minutes.',
                style: TextStyle(
                  fontSize: 13.5,
                  color: secondaryText,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 20),

              if (_errorMessage != null) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.accentRed.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.accentRed.withValues(alpha: 0.35)),
                  ),
                  child: Text(
                    _errorMessage!,
                    style: const TextStyle(
                      color: AppColors.accentRed,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],

              if (_statusMessage != null && _codeSentStep) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.primarySoft,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.primary.withValues(alpha: 0.35)),
                  ),
                  child: Text(
                    _statusMessage!,
                    style: const TextStyle(
                      color: AppColors.primary,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],

              Fix9jaTextField(
                label: 'Email Address',
                hintText: 'you@example.com',
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                prefixIcon: const Icon(Icons.email_outlined, size: 20),
              ),

              if (!_codeSentStep) ...[
                const SizedBox(height: 24),
                Fix9jaButton(
                  label: 'Send 6-Digit Code',
                  isLoading: _isSubmitting,
                  onPressed: () => _requestCode(isResend: false),
                ),
                const SizedBox(height: 14),
                Center(
                  child: TextButton(
                    onPressed: () => setState(() {
                      _codeSentStep = true;
                      _errorMessage = null;
                    }),
                    child: const Text(
                      'Already have a 6-digit code?',
                      style: TextStyle(
                        color: AppColors.primary,
                        fontWeight: FontWeight.w700,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                ),
              ] else ...[
                const SizedBox(height: 16),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Flexible(
                          child: Text(
                            '6-Digit Verification Code',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: primaryText,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: _isResending ? null : () => _requestCode(isResend: true),
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: Text(
                            _isResending ? 'Sending...' : 'Resend Code',
                            style: const TextStyle(
                              color: AppColors.primary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _codeController,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 8,
                        color: primaryText,
                      ),
                      decoration: InputDecoration(
                        counterText: '',
                        hintText: '000000',
                        filled: true,
                        fillColor: isDark ? AppColors.surfaceDark : Colors.white,
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: BorderSide(color: AppColors.borderLight),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(14),
                          borderSide: const BorderSide(color: AppColors.primary, width: 1.6),
                        ),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Expires in 15 minutes • Locks after 5 incorrect attempts',
                      style: TextStyle(fontSize: 11.5, color: secondaryText),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Fix9jaTextField(
                  label: 'New Password',
                  hintText: 'At least 6 characters',
                  controller: _newPasswordController,
                  isPassword: true,
                  prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
                ),
                const SizedBox(height: 16),
                Fix9jaTextField(
                  label: 'Confirm New Password',
                  hintText: 'Re-enter your new password',
                  controller: _confirmPasswordController,
                  isPassword: true,
                  prefixIcon: const Icon(Icons.lock_reset_rounded, size: 20),
                ),
                const SizedBox(height: 24),
                Fix9jaButton(
                  label: 'Verify Code & Reset Password',
                  isLoading: _isSubmitting,
                  onPressed: _confirmReset,
                ),
              ],

              const SizedBox(height: 18),
              Center(
                child: TextButton(
                  onPressed: () => context.go(RoutePaths.signIn),
                  child: Text(
                    'Back to Sign In',
                    style: TextStyle(
                      color: secondaryText,
                      fontWeight: FontWeight.w600,
                      fontSize: 13.5,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
