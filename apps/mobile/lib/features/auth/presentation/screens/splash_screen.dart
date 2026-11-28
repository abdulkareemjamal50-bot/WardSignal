import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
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

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animController;
  late final Animation<double> _fadeAnim;
  late final Animation<double> _scaleAnim;
  late final Animation<double> _pulseAnim;

  @override
  void initState() {
    super.initState();
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
      ),
    );

    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    );

    _fadeAnim = CurvedAnimation(
      parent: _animController,
      curve: const Interval(0.0, 0.65, curve: Curves.easeOut),
    );

    _scaleAnim = Tween<double>(begin: 0.86, end: 1.0).animate(
      CurvedAnimation(
        parent: _animController,
        curve: const Interval(0.0, 0.7, curve: Curves.easeOutBack),
      ),
    );

    _pulseAnim = Tween<double>(begin: 0.94, end: 1.06).animate(
      CurvedAnimation(
        parent: _animController,
        curve: Curves.easeInOut,
      ),
    );

    _animController.forward();
    _initializeApp();
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  Future<void> _initializeApp() async {
    final audio = ref.read(audioServiceProvider);

    audio
        .init()
        .timeout(const Duration(milliseconds: 400), onTimeout: () {})
        .then((_) {
      audio.startAnthem();
    }).catchError((_) {});

    bool isLoggedIn = false;
    bool onboardingCompleted = false;

    try {
      await Future.wait([
        ref
            .read(authNotifierProvider.notifier)
            .checkSession()
            .timeout(const Duration(milliseconds: 900), onTimeout: () {})
            .catchError((_) {}),
        Future.delayed(const Duration(milliseconds: 1150)),
      ]);

      final user = ref.read(authNotifierProvider).user;
      isLoggedIn = user != null;

      final prefs = await SharedPreferences.getInstance()
          .timeout(const Duration(milliseconds: 300));
      if (isLoggedIn) {
        await prefs.setBool('fix9ja_onboarding_completed', true);
        onboardingCompleted = true;
      } else {
        onboardingCompleted =
            prefs.getBool('fix9ja_onboarding_completed') ?? false;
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
      backgroundColor: const Color(0xFF062E1E),
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(0.0, -0.12),
            radius: 1.25,
            colors: [
              Color(0xFF008751), // Official Nigerian Emerald Green
              Color(0xFF005C37), // Rich Forest Green
              Color(0xFF042618), // Deep Sovereign Obsidian Green
            ],
            stops: [0.0, 0.52, 1.0],
          ),
        ),
        child: SafeArea(
          child: Stack(
            alignment: Alignment.center,
            children: [
              // Subtle Nigerian Top Tricolor Accent Bar (Green - White - Green)
              Positioned(
                top: 14,
                child: FadeTransition(
                  opacity: _fadeAnim,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.14),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        // Mini Nigerian Flag Pill
                        ClipRRect(
                          borderRadius: BorderRadius.circular(3),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 6,
                                height: 11,
                                color: const Color(0xFF008751),
                              ),
                              Container(
                                width: 6,
                                height: 11,
                                color: Colors.white,
                              ),
                              Container(
                                width: 6,
                                height: 11,
                                color: const Color(0xFF008751),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          'FEDERAL REPUBLIC OF NIGERIA • CIVIC NETWORK',
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.88),
                            fontSize: 9.5,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 1.1,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),

              // Center Emblem Card (Moderate, Crisp, Perfectly Proportioned)
              FadeTransition(
                opacity: _fadeAnim,
                child: ScaleTransition(
                  scale: _scaleAnim,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Stack(
                        alignment: Alignment.center,
                        children: [
                          // Outer Soft Emerald Halo
                          ScaleTransition(
                            scale: _pulseAnim,
                            child: Container(
                              width: 116,
                              height: 116,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: RadialGradient(
                                  colors: [
                                    const Color(0xFF34D399)
                                        .withValues(alpha: 0.24),
                                    Colors.transparent,
                                  ],
                                ),
                              ),
                            ),
                          ),
                          // Crisp White Medallion Pedestal with Nigerian Green-White-Green Ring
                          Container(
                            width: 86,
                            height: 86,
                            padding: const EdgeInsets.all(3),
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              gradient: const LinearGradient(
                                colors: [
                                  Color(0xFF10B981),
                                  Colors.white,
                                  Color(0xFF008751),
                                ],
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.28),
                                  blurRadius: 24,
                                  offset: const Offset(0, 10),
                                ),
                                BoxShadow(
                                  color: const Color(0xFF10B981)
                                      .withValues(alpha: 0.25),
                                  blurRadius: 28,
                                  spreadRadius: 2,
                                ),
                              ],
                            ),
                            child: Container(
                              padding: const EdgeInsets.all(11),
                              decoration: const BoxDecoration(
                                color: Colors.white,
                                shape: BoxShape.circle,
                              ),
                              child: Image.asset(
                                'assets/images/fix9ja_splash_icon.png',
                                width: 56,
                                height: 56,
                                fit: BoxFit.contain,
                                filterQuality: FilterQuality.high,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 18),
                      const Text(
                        'Fix9ja',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 24,
                          fontWeight: FontWeight.w900,
                          letterSpacing: -0.3,
                        ),
                      ),
                      const SizedBox(height: 5),
                      Text(
                        'See It • Report It • Track the Fix',
                        style: TextStyle(
                          color: const Color(0xFFA7F3D0).withValues(alpha: 0.92),
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 0.4,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Bottom Nigerian Tricolor Signature & Smooth Loading Indicator
              Positioned(
                bottom: 32,
                child: FadeTransition(
                  opacity: _fadeAnim,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2.2,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            const Color(0xFF6EE7B7).withValues(alpha: 0.9),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      // Nigerian Green - White - Green Divider Bar
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 18,
                              height: 3.5,
                              color: const Color(0xFF10B981),
                            ),
                            Container(
                              width: 18,
                              height: 3.5,
                              color: Colors.white,
                            ),
                            Container(
                              width: 18,
                              height: 3.5,
                              color: const Color(0xFF10B981),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '36 STATES & FCT INFRASTRUCTURE REGISTRY',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.7),
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.6,
                        ),
                      ),
                    ],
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
