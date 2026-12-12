import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../../../../core/widgets/google_brand_icon.dart';
import '../controllers/auth_controller.dart';

class SignInScreen extends ConsumerStatefulWidget {
  const SignInScreen({super.key});

  @override
  ConsumerState<SignInScreen> createState() => _SignInScreenState();
}

class _SignInScreenState extends ConsumerState<SignInScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(audioServiceProvider).stopAnthem();
    });
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handleSignIn() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text;

    if (email.isEmpty || password.isEmpty) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Missing Credentials',
        message: 'Please enter both your email address and your password to sign in.',
        isError: true,
      );
      return;
    }

    if (!email.contains('@')) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Invalid Email Format',
        message: 'Please enter a valid email address (for example: name@example.com).',
        isError: true,
      );
      return;
    }

    final success = await ref.read(authNotifierProvider.notifier).login(email, password);

    if (!mounted) return;

    if (success) {
      ref.read(audioServiceProvider).playNotificationSound();
      final user = ref.read(authNotifierProvider).user;

      showPhoneTopNotificationBanner(
        context,
        title: 'Welcome back, ${user?.name ?? "Citizen"}!',
        message: 'You are signed in to the Fix9ja Nigerian Civic Infrastructure Network.',
      );

      context.go(RoutePaths.feed);
    } else {
      ref.read(audioServiceProvider).playErrorSound();
      final err = ref.read(authNotifierProvider).errorMessage ??
          'Incorrect email or password. Please verify your credentials and try again.';
      final isPasswordErr = err.toLowerCase().contains('password');
      final isNoAccount = err.toLowerCase().contains('no fix9ja account') || err.toLowerCase().contains('not found');

      await showFix9jaFeedbackPopup(
        context,
        title: isPasswordErr
            ? 'Incorrect Password'
            : (isNoAccount ? 'Account Not Found' : 'Sign-In Failed'),
        message: err,
        isError: true,
        buttonLabel: 'Try Again',
      );
    }
  }

  Future<void> _handleGoogleSignIn() async {
    final success = await ref.read(authNotifierProvider.notifier).loginWithGoogle();
    if (!mounted) return;
    if (success) {
      ref.read(audioServiceProvider).playNotificationSound();
      final user = ref.read(authNotifierProvider).user;
      showPhoneTopNotificationBanner(
        context,
        title: 'Welcome, ${user?.name ?? "Citizen"}!',
        message: 'Signed in securely with Google to Fix9ja.',
      );
      context.go(RoutePaths.feed);
    } else {
      final err = ref.read(authNotifierProvider).errorMessage;
      if (err != null && err.trim().isNotEmpty) {
        ref.read(audioServiceProvider).playErrorSound();
        await showFix9jaFeedbackPopup(
          context,
          title: 'Google Sign-In Failed',
          message: err,
          isError: true,
          buttonLabel: 'Try Again',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authNotifierProvider);

    return Scaffold(
      backgroundColor: AppColors.surfaceLight,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded),
          onPressed: () => context.go(RoutePaths.feed),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Image.asset(
                  'assets/images/fix9ja_logo.png',
                  height: 62,
                  errorBuilder: (_, __, ___) => const Icon(
                    Icons.campaign_rounded,
                    size: 56,
                    color: AppColors.primary,
                  ),
                ),
              ),
              const SizedBox(height: 22),
              Text(
                'Welcome Back',
                style: TextStyle(
                  fontSize: 26,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimaryLight,
                  letterSpacing: -0.4,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Sign in to report defects, stream live updates, and track verified repairs in your community.',
                style: TextStyle(
                  fontSize: 14,
                  color: AppColors.textSecondaryLight,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 28),
              Fix9jaTextField(
                label: 'Email Address',
                hintText: 'e.g. resident@fix9ja.ng or staff@fix9ja.ng',
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                prefixIcon: const Icon(Icons.email_outlined, size: 20),
              ),
              const SizedBox(height: 16),
              Fix9jaTextField(
                label: 'Password',
                hintText: 'Enter your password',
                controller: _passwordController,
                isPassword: true,
                prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
              ),
              const SizedBox(height: 6),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () {
                    final email = _emailController.text.trim();
                    final target = email.isNotEmpty
                        ? '${RoutePaths.forgotPassword}?email=${Uri.encodeQueryComponent(email)}'
                        : RoutePaths.forgotPassword;
                    context.push(target);
                  },
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                    minimumSize: Size.zero,
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  child: const Text(
                    'Forgot password?',
                    style: TextStyle(
                      color: AppColors.primary,
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Fix9jaButton(
                label: 'Sign In',
                isLoading: authState.isLoading,
                onPressed: _handleSignIn,
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(child: Divider(color: AppColors.borderLight)),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(
                      'OR',
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.textMutedLight,
                      ),
                    ),
                  ),
                  Expanded(child: Divider(color: AppColors.borderLight)),
                ],
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 48,
                child: OutlinedButton(
                  onPressed: authState.isLoading ? null : _handleGoogleSignIn,
                  style: OutlinedButton.styleFrom(
                    backgroundColor: Theme.of(context).brightness == Brightness.dark
                        ? AppColors.surfaceDark
                        : Colors.white,
                    foregroundColor: Theme.of(context).brightness == Brightness.dark
                        ? AppColors.textPrimaryDark
                        : const Color(0xFF0F172A),
                    side: BorderSide(color: AppColors.borderLight, width: 1.2),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                  ),
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      GoogleBrandIcon(size: 20),
                      SizedBox(width: 10),
                      Flexible(
                        child: Text(
                          'Continue with Google',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Center(
                child: Wrap(
                  alignment: WrapAlignment.center,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      "Don't have an account? ",
                      style: TextStyle(color: AppColors.textSecondaryLight, fontSize: 14),
                    ),
                    InkWell(
                      onTap: () => context.go(RoutePaths.signUp),
                      child: const Text(
                        'Create Account',
                        style: TextStyle(
                          color: AppColors.primary,
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}