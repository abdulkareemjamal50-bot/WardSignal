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

class SignUpScreen extends ConsumerStatefulWidget {
  const SignUpScreen({super.key});

  @override
  ConsumerState<SignUpScreen> createState() => _SignUpScreenState();
}

class _SignUpScreenState extends ConsumerState<SignUpScreen> {
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _communityController =
      TextEditingController(text: 'Fix9ja Nigerian Civic Network');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(audioServiceProvider).stopAnthem();
    });
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _communityController.dispose();
    super.dispose();
  }

  Future<void> _handleSignUp() async {
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final phone = _phoneController.text.trim();
    final password = _passwordController.text;
    final community = _communityController.text.trim();

    if (name.isEmpty || email.isEmpty || password.isEmpty) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Incomplete Registration',
        message: 'Please fill in your full name, email address, and password.',
        isError: true,
      );
      return;
    }

    if (!email.contains('@')) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Invalid Email Address',
        message: 'Please provide a valid email address to register your account.',
        isError: true,
      );
      return;
    }

    if (password.length < 6) {
      ref.read(audioServiceProvider).playErrorSound();
      await showFix9jaFeedbackPopup(
        context,
        title: 'Password Too Short',
        message: 'Your password must be at least 6 characters long.',
        isError: true,
      );
      return;
    }

    final success = await ref.read(authNotifierProvider.notifier).register(
          email: email,
          password: password,
          name: name,
          phone: phone.isNotEmpty ? phone : null,
          community: community.isNotEmpty ? community : null,
        );

    if (!mounted) return;

    if (success) {
      ref.read(audioServiceProvider).playNotificationSound();
      showPhoneTopNotificationBanner(
        context,
        title: 'Account Created Successfully!',
        message: 'Welcome to Fix9ja, $name. You can now report issues and go live.',
      );
      context.go(RoutePaths.feed);
    } else {
      ref.read(audioServiceProvider).playErrorSound();
      final err =
          ref.read(authNotifierProvider).errorMessage ?? 'Could not create your account. Please try again.';
      await showFix9jaFeedbackPopup(
        context,
        title: 'Registration Error',
        message: err,
        isError: true,
        buttonLabel: 'Try Again',
      );
    }
  }

  Future<void> _handleGoogleSignUp() async {
    final success = await ref.read(authNotifierProvider.notifier).loginWithGoogle();
    if (!mounted) return;
    if (success) {
      ref.read(audioServiceProvider).playNotificationSound();
      final user = ref.read(authNotifierProvider).user;
      showPhoneTopNotificationBanner(
        context,
        title: 'Welcome to Fix9ja, ${user?.name ?? "Citizen"}!',
        message: 'Signed in securely with Google.',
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
          onPressed: () => context.go(RoutePaths.signIn),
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
                  height: 58,
                  errorBuilder: (_, __, ___) => const Icon(
                    Icons.campaign_rounded,
                    size: 48,
                    color: AppColors.primary,
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Text(
                'Create Citizen Account',
                style: TextStyle(
                  fontSize: 26,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimaryLight,
                  letterSpacing: -0.4,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'Join verified Nigerians improving roads, power, drainage, and sanitation.',
                style: TextStyle(
                  fontSize: 14,
                  color: AppColors.textSecondaryLight,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 28),
              Fix9jaTextField(
                label: 'Full Name',
                hintText: 'e.g. Babatunde Okafor',
                controller: _nameController,
                prefixIcon: const Icon(Icons.person_outline_rounded, size: 20),
              ),
              const SizedBox(height: 16),
              Fix9jaTextField(
                label: 'Email Address',
                hintText: 'e.g. resident@fix9ja.ng',
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                prefixIcon: const Icon(Icons.email_outlined, size: 20),
              ),
              const SizedBox(height: 16),
              Fix9jaTextField(
                label: 'Phone Number (WhatsApp)',
                hintText: 'e.g. 0801 234 5678',
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                prefixIcon: const Icon(Icons.phone_outlined, size: 20),
              ),
              const SizedBox(height: 16),
              Fix9jaTextField(
                label: 'Password',
                hintText: 'Minimum 6 characters',
                controller: _passwordController,
                isPassword: true,
                prefixIcon: const Icon(Icons.lock_outline_rounded, size: 20),
              ),
              const SizedBox(height: 28),
              Fix9jaButton(
                label: 'Create Account',
                isLoading: authState.isLoading,
                onPressed: _handleSignUp,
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
                  onPressed: authState.isLoading ? null : _handleGoogleSignUp,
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
                      'Already registered? ',
                      style: TextStyle(
                          color: AppColors.textSecondaryLight, fontSize: 14),
                    ),
                    InkWell(
                      onTap: () => context.go(RoutePaths.signIn),
                      child: const Text(
                        'Sign In',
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