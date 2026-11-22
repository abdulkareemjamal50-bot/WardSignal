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
    } catch (_) {}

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
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0.0, -0.1),
            radius: 1.15,
            colors: [
              Color(0xFF008751),
              Color(0xFF006B3F),
              Color(0xFF00482A),
            ],
            stops: [0.0, 0.55, 1.0],
          ),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            // Center Logo Badge (Small, sleek, Snapchat-proportioned)
            Container(
              width: 72,
              height: 72,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.22),
                    blurRadius: 24,
                    offset: const Offset(0, 8),
                  ),
                  BoxShadow(
                    color: const Color(0xFF34D399).withValues(alpha: 0.18),
                    blurRadius: 32,
                    spreadRadius: 4,
                  ),
                ],
              ),
              child: Image.asset(
                'assets/images/fix9ja_splash_icon.png',
                width: 68,
                height: 68,
                fit: BoxFit.contain,
                filterQuality: FilterQuality.high,
                errorBuilder: (_, __, ___) => const Icon(
                  Icons.location_on_rounded,
                  size: 52,
                  color: Colors.white,
                ),
              ),
            ),

            // Subtle Professional Footer Signature
            Positioned(
              bottom: 44,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Fix9ja',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'NIGERIA COMMUNITY NETWORK',
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.72),
                      fontSize: 9.5,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 1.8,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
