import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../controllers/auth_controller.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _initializeApp();
  }

  Future<void> _initializeApp() async {
    final audio = ref.read(audioServiceProvider);

    // Start national anthem right from the splash screen without blocking navigation
    audio.init().timeout(const Duration(milliseconds: 400), onTimeout: () {}).then((_) {
      audio.startAnthem();
    }).catchError((_) {});

    bool isLoggedIn = false;
    bool onboardingCompleted = false;

    try {
      await Future.wait([
        ref
            .read(authNotifierProvider.notifier)
            .checkSession()
            .timeout(const Duration(milliseconds: 700), onTimeout: () {})
            .catchError((_) {}),
        Future.delayed(const Duration(milliseconds: 750)),
      ]);

      final user = ref.read(authNotifierProvider).user;
      isLoggedIn = user != null;

      final prefs = await SharedPreferences.getInstance()
          .timeout(const Duration(milliseconds: 300));
      if (isLoggedIn) {
        await prefs.setBool('fix9ja_onboarding_completed', true);
        onboardingCompleted = true;
      } else {
        onboardingCompleted = prefs.getBool('fix9ja_onboarding_completed') ?? false;
      }
    } catch (_) {
      // Ensure splash always advances even if storage/network throws
    }

    if (!mounted) return;

    if (isLoggedIn || onboardingCompleted) {
      context.go(RoutePaths.feed);
    } else {
      context.go(RoutePaths.onboarding);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF006B3F),
      body: Container(
        width: double.infinity,
        height: double.infinity,
        color: const Color(0xFF006B3F),
        child: Center(
          child: Image.asset(
            'assets/images/fix9ja_splash_icon.png',
            width: 128,
            height: 128,
            fit: BoxFit.contain,
            filterQuality: FilterQuality.high,
            errorBuilder: (_, __, ___) => const Icon(
              Icons.location_on_rounded,
              size: 96,
              color: Colors.white,
            ),
          ),
        ),
      ),
    );
  }
}
