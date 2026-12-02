import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/routing/app_router.dart';
import 'package:fix9ja/core/services/audio_service.dart';
import 'package:fix9ja/core/theme/theme_provider.dart';
import 'package:fix9ja/core/widgets/google_brand_icon.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('V2 Polish & Lifecycle Regressions', () {
    test('ThemeModeNotifier supports Light, Dark, and System modes', () async {
      SharedPreferences.setMockInitialValues({});
      final notifier = ThemeModeNotifier();

      expect(notifier.state, ThemeMode.system);
      expect(notifier.isDarkForBrightness(Brightness.dark), isTrue);
      expect(notifier.isDarkForBrightness(Brightness.light), isFalse);

      await notifier.setThemeMode(ThemeMode.dark);
      expect(notifier.state, ThemeMode.dark);
      expect(notifier.isDarkForBrightness(Brightness.light), isTrue);

      await notifier.setThemeMode(ThemeMode.light);
      expect(notifier.state, ThemeMode.light);
      expect(notifier.isDarkForBrightness(Brightness.dark), isFalse);

      await notifier.setThemeMode(ThemeMode.system);
      expect(notifier.state, ThemeMode.system);
    });

    test('Fix9jaStartupGuard marks splash completed once', () {
      Fix9jaStartupGuard.markSplashCompleted();
      expect(Fix9jaStartupGuard.hasCompletedSplash, isTrue);
    });

    test('AudioService defaults to subtle haptics without loud click sounds or auto-anthem', () {
      final audio = AudioService();
      expect(audio.hapticsEnabled, isTrue);
      expect(audio.notificationSoundsEnabled, isTrue);
      expect(audio.inAppSoundsEnabled, isFalse);
      expect(audio.anthemOnStartup, isFalse);
    });

    testWidgets('GoogleBrandIcon renders cleanly without exceptions', (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Center(child: GoogleBrandIcon(size: 20)),
          ),
        ),
      );
      expect(find.byType(GoogleBrandIcon), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
