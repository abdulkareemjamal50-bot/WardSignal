import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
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

    // Check user session
    final authState = ref.read(authNotifierProvider);
    final user = authState.user;

    // Start anthem immediately on launch for unauthenticated visitors so it plays through splash & onboarding
    if (user == null) {
      audio.startAnthem();
    }

    // Clean initial splash delay
    await Future.delayed(const Duration(milliseconds: 2200));

    if (!mounted) return;

    if (user != null) {
      // Returning authenticated user: stop anthem and route straight to feed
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
            center: Alignment(0.0, -0.06),
            radius: 1.05,
            colors: [
              Color(0xFF00A859), // Sharp Vivid Nigerian Flag Green Highlight
              Color(0xFF008751), // Official Nigerian Flag Green
              Color(0xFF006B3E), // Deep Rich Nigerian Flag Green Edge
            ],
            stops: [0.0, 0.58, 1.0],
          ),
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            // Subtle concentric civic signal rings behind the emblem
            Container(
              width: 340,
              height: 340,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.08),
                  width: 1.2,
                ),
              ),
            ),
            Container(
              width: 240,
              height: 240,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: Colors.white.withValues(alpha: 0.04),
                border: Border.all(
                  color: Colors.white.withValues(alpha: 0.12),
                  width: 1.2,
                ),
              ),
            ),

            // Standalone Crisp Pure-White Fix9ja Emblem in the center
            Image.asset(
              'assets/images/fix9ja_icon_white.png',
              width: 150,
              height: 150,
              fit: BoxFit.contain,
              filterQuality: FilterQuality.high,
              errorBuilder: (_, __, ___) => const Icon(
                Icons.campaign_rounded,
                size: 96,
                color: Colors.white,
              ),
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
                        width: 32,
                        height: 2.5,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.75),
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        'NIGERIA CIVIC INFRASTRUCTURE NETWORK',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          color: Colors.white.withValues(alpha: 0.85),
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
