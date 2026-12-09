import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/routing/app_router.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/theme/theme_provider.dart';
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
  late final Animation<Offset> _slideAnim;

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
      duration: const Duration(milliseconds: 1100),
    );

    _fadeAnim = CurvedAnimation(
      parent: _animController,
      curve: const Interval(0.0, 0.72, curve: Curves.easeOut),
    );

    _scaleAnim = Tween<double>(begin: 0.9, end: 1.0).animate(
      CurvedAnimation(
        parent: _animController,
        curve: const Interval(0.0, 0.75, curve: Curves.easeOutCubic),
      ),
    );

    _slideAnim = Tween<Offset>(
      begin: const Offset(0, 0.08),
      end: Offset.zero,
    ).animate(
      CurvedAnimation(
        parent: _animController,
        curve: const Interval(0.15, 0.85, curve: Curves.easeOutCubic),
      ),
    );

    _animController.forward();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _initializeApp();
      }
    });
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
        .timeout(const Duration(milliseconds: 350), onTimeout: () {})
        .then((_) {
      // Only plays if user explicitly opted into the startup anthem in Settings
      audio.startAnthem();
    }).catchError((_) {});

    bool isLoggedIn = false;
    bool onboardingCompleted = false;

    try {
      await Future.wait([
        ref
            .read(authNotifierProvider.notifier)
            .checkSession()
            .timeout(const Duration(milliseconds: 1500), onTimeout: () {})
            .catchError((_) {}),
        // Hold the branded splash screen long enough for the full entrance animation and clear brand visibility
        Future.delayed(const Duration(milliseconds: 2600)),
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

    Fix9jaStartupGuard.markSplashCompleted();
    final brightness = MediaQuery.platformBrightnessOf(context);
    ref.read(themeModeProvider.notifier).syncWithPlatformBrightness(brightness);

    if (isLoggedIn) {
      context.go(RoutePaths.feed);
    } else if (onboardingCompleted) {
      context.go(RoutePaths.signIn);
    } else {
      context.go(RoutePaths.onboarding);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF042618),
      body: Container(
        width: double.infinity,
        height: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFF063B25), // Refined Sovereign Emerald
              Color(0xFF04291A), // Deep Forest Green
              Color(0xFF021910), // Executive Obsidian Green
            ],
            stops: [0.0, 0.55, 1.0],
          ),
        ),
        child: SafeArea(
          child: Stack(
            children: [
              // Subtle ambient top-right & bottom-left light accents
              Positioned(
                top: -80,
                right: -60,
                child: IgnorePointer(
                  child: Container(
                    width: 240,
                    height: 240,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          const Color(0xFF10B981).withValues(alpha: 0.14),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              Positioned(
                bottom: -90,
                left: -70,
                child: IgnorePointer(
                  child: Container(
                    width: 260,
                    height: 260,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: RadialGradient(
                        colors: [
                          const Color(0xFF008751).withValues(alpha: 0.16),
                          Colors.transparent,
                        ],
                      ),
                    ),
                  ),
                ),
              ),

              // Main Centered Layout (Overflow-safe Column)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 20),
                child: Column(
                  children: [
                    // Subtle Top Sovereign Tag
                    FadeTransition(
                      opacity: _fadeAnim,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 5,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.06),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                            color: Colors.white.withValues(alpha: 0.12),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(2),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 5,
                                    height: 10,
                                    color: const Color(0xFF008751),
                                  ),
                                  Container(
                                    width: 5,
                                    height: 10,
                                    color: Colors.white,
                                  ),
                                  Container(
                                    width: 5,
                                    height: 10,
                                    color: const Color(0xFF008751),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                'NIGERIA CIVIC INFRASTRUCTURE NETWORK',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.82),
                                  fontSize: 9.5,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.1,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                    const Spacer(),

                    // Tasteful, Modestly Proportioned Logo & Brand Wordmark
                    FadeTransition(
                      opacity: _fadeAnim,
                      child: ScaleTransition(
                        scale: _scaleAnim,
                        child: SlideTransition(
                          position: _slideAnim,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                width: 78,
                                height: 78,
                                padding: const EdgeInsets.all(13),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(22),
                                  border: Border.all(
                                    color: const Color(0xFF34D399)
                                        .withValues(alpha: 0.45),
                                    width: 1.5,
                                  ),
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.black.withValues(alpha: 0.32),
                                      blurRadius: 24,
                                      offset: const Offset(0, 10),
                                    ),
                                    BoxShadow(
                                      color: const Color(0xFF10B981)
                                          .withValues(alpha: 0.2),
                                      blurRadius: 28,
                                      spreadRadius: 1,
                                    ),
                                  ],
                                ),
                                child: Image.asset(
                                  'assets/images/fix9ja_splash_icon.png',
                                  width: 48,
                                  height: 48,
                                  fit: BoxFit.contain,
                                  filterQuality: FilterQuality.high,
                                ),
                              ),
                              const SizedBox(height: 18),
                              const Text(
                                'Fix9ja',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 26,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: -0.4,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                'See It  •  Report It  •  Track the Fix',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  color: const Color(0xFFA7F3D0)
                                      .withValues(alpha: 0.88),
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  letterSpacing: 0.3,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),

                    const Spacer(),

                    // Sleek Minimal Bottom Progress & Tricolor Signature
                    FadeTransition(
                      opacity: _fadeAnim,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          SizedBox(
                            width: 112,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(4),
                              child: LinearProgressIndicator(
                                minHeight: 3,
                                backgroundColor:
                                    Colors.white.withValues(alpha: 0.12),
                                valueColor: const AlwaysStoppedAnimation<Color>(
                                  Color(0xFF34D399),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 18),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(3),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Container(
                                  width: 16,
                                  height: 3,
                                  color: const Color(0xFF10B981),
                                ),
                                Container(
                                  width: 16,
                                  height: 3,
                                  color: Colors.white,
                                ),
                                Container(
                                  width: 16,
                                  height: 3,
                                  color: const Color(0xFF10B981),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            '36 STATES & FCT  •  PUBLIC WORKS REGISTRY',
                            textAlign: TextAlign.center,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: Colors.white.withValues(alpha: 0.6),
                              fontSize: 9.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 1.4,
                            ),
                          ),
                        ],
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
