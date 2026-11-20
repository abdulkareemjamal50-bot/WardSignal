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
    await audio.init();

    // Ensure stored authentication session & user profile are fully restored first
    await ref.read(authNotifierProvider.notifier).checkSession();
    final authState = ref.read(authNotifierProvider);
    final user = authState.user;

    bool onboardingCompleted = user != null;
    try {
      final prefs = await SharedPreferences.getInstance();
      if (user != null) {
        await prefs.setBool('fix9ja_onboarding_completed', true);
      } else {
        onboardingCompleted = prefs.getBool('fix9ja_onboarding_completed') ?? false;
      }
    } catch (_) {}

    // Only play startup anthem for brand-new unauthenticated visitors going to onboarding
    if (user == null && !onboardingCompleted) {
      audio.startAnthem();
    }

    // Smooth splash display duration
    await Future.delayed(const Duration(milliseconds: 1800));

    if (!mounted) return;

    if (user != null) {
      // Logged-in user: skip onboarding completely and route straight to Feed
      audio.stopAnthem();
      context.go(RoutePaths.feed);
    } else if (onboardingCompleted) {
      // Returning user who already completed onboarding: skip onboarding and go to Feed
      audio.stopAnthem();
      context.go(RoutePaths.feed);
    } else {
      context.go(RoutePaths.onboarding);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF008751),
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0.0, -0.08),
            radius: 1.1,
            colors: [
              Color(0xFF00A859), // Vivid Nigerian Flag Green Highlight
              Color(0xFF008751), // Official Nigerian Flag Green
              Color(0xFF00643B), // Deep Forest Nigerian Green Edge
            ],
            stops: [0.0, 0.55, 1.0],
          ),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            // Subtle concentric civic signal rings
            Container(
              width: 340,
              height: 340,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.10),
                  width: 1.5,
                ),
              ),
            ),
            Container(
              width: 260,
              height: 260,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withValues(alpha: 0.05),
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.16),
                  width: 1.5,
                ),
              ),
            ),

            // Real Full-Color Fix9ja Logo inside an Executive Pure-White Emblem Card
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 20),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(32),
                    border: Border.all(
                      color: const Color(0xFFA7F3D0),
                      width: 3,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.22),
                        blurRadius: 28,
                        offset: const Offset(0, 12),
                      ),
                    ],
                  ),
                  child: Image.asset(
                    'assets/images/fix9ja_logo.png',
                    width: 210,
                    height: 82,
                    fit: BoxFit.contain,
                    filterQuality: FilterQuality.high,
                    errorBuilder: (_, __, ___) => const Icon(
                      Icons.campaign_rounded,
                      size: 72,
                      color: Color(0xFF008751),
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: Colors.white.withValues(alpha: 0.24),
                    ),
                  ),
                  child: const Text(
                    'See It  •  Report It  •  Watch It Get Fixed',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.4,
                    ),
                  ),
                ),
              ],
            ),

            // Minimal Executive Footer pinned at bottom
            Positioned(
              left: 24,
              right: 24,
              bottom: 0,
              child: SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 28),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 36,
                        height: 3,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.85),
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        'NIGERIA CIVIC INFRASTRUCTURE NETWORK',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: Colors.white.withValues(alpha: 0.90),
                          letterSpacing: 1.4,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
