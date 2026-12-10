import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:fix9ja/core/config/app_config.dart';
import 'package:fix9ja/core/routing/app_router.dart';
import 'package:fix9ja/core/services/audio_service.dart';
import 'package:fix9ja/core/services/whatsapp_contact_service.dart';
import 'package:fix9ja/core/theme/theme_provider.dart';
import 'package:fix9ja/core/widgets/google_brand_icon.dart';
import 'package:fix9ja/features/notifications/data/models/notification_model.dart';
import 'package:fix9ja/features/report_creation/presentation/controllers/live_broadcast_controller.dart';
import 'package:fix9ja/features/report_creation/presentation/widgets/live_broadcast_studio_modal.dart';
import 'package:fix9ja/features/reports/domain/repositories/reports_repository.dart';

class _NoOpReportsRepo implements IReportsRepository {
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _StaticLiveBroadcastController extends LiveBroadcastController {
  _StaticLiveBroadcastController(LiveBroadcastState initial, Ref ref)
      : super(_NoOpReportsRepo(), ref) {
    state = initial;
  }

  @override
  void resetSession() {
    // Keep pinned test state when inspecting saved replay UI in isolation.
  }

  @override
  Future<bool> finalizeAndSaveBroadcast({
    String? lastSegmentPath,
    bool discard = false,
    bool saveReplay = AppConfig.liveReplaySavingAndPlaybackEnabled,
  }) async =>
      true;
}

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

    test('WhatsAppContactService builds official international Nigerian wa.me URI', () {
      final uri = WhatsAppContactService.buildWhatsAppUri();
      expect(uri.scheme, 'https');
      expect(uri.host, 'wa.me');
      expect(uri.path, '/2349024759576');
      expect(uri.queryParameters['text'], isNotEmpty);
    });

    test('NotificationModel parses real sender name and actorAvatar cleanly', () {
      final model = NotificationModel.fromJson(const {
        'id': 'n-1',
        'recipientId': 'u-a',
        'actorId': 'u-b',
        'actorName': 'Mary James',
        'actorAvatar': 'https://fix9ja.example/mary.jpg',
        'reportId': 'rep-1',
        'type': 'COMMENT',
        'title': 'Mary James commented on your post',
        'message': '"Fixing soon!"',
        'isRead': false,
      });
      expect(model.actorName, 'Mary James');
      expect(model.actorAvatar, 'https://fix9ja.example/mary.jpg');
    });

    testWidgets(
        'Go Live studio renders without overflow on 320px width with 1.5x font scale across idle, live, and saved states',
        (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      Future<void> pumpStudio(LiveBroadcastState state) async {
        await tester.pumpWidget(
          ProviderScope(
            key: UniqueKey(),
            overrides: [
              liveBroadcastProvider.overrideWith(
                (ref) => _StaticLiveBroadcastController(state, ref),
              ),
            ],
            child: MaterialApp(
              builder: (ctx, child) => MediaQuery(
                data: MediaQuery.of(ctx).copyWith(
                  textScaler: const TextScaler.linear(1.5),
                ),
                child: child!,
              ),
              home: Scaffold(
                body: LiveBroadcastStudioModal(
                  locationTag: 'Allen Avenue Roundabout, Ikeja, Lagos State',
                  onVideoSaved: (_, __, ___) {},
                ),
              ),
            ),
          ),
        );
        await tester.pump(const Duration(milliseconds: 100));
        expect(tester.takeException(), isNull);
      }

      // 1. Pre-live screen
      await pumpStudio(const LiveBroadcastState(phase: LiveBroadcastPhase.idle));
      expect(find.text('START LIVE BROADCAST'), findsOneWidget);

      // 2. Active live broadcast overlay with long timer + high counts
      await pumpStudio(const LiveBroadcastState(
        phase: LiveBroadcastPhase.live,
        activeReportId: 'rep-live-1',
        secondsElapsed: 3725,
        activeViewers: 148,
        reactionsCount: 924,
      ));
      expect(
        find.text(AppConfig.liveReplaySavingAndPlaybackEnabled
            ? 'END LIVE & SAVE REPLAY'
            : 'END LIVE BROADCAST'),
        findsOneWidget,
      );

      // 3. Post-live summary screen
      await pumpStudio(const LiveBroadcastState(
        phase: LiveBroadcastPhase.saved,
        activeReportId: 'rep-live-1',
        durationStr: '05:42',
        fileSizeStr: '18.4 MB',
        activeViewers: 148,
        reactionsCount: 924,
      ));
      expect(
        find.text(AppConfig.liveReplaySavingAndPlaybackEnabled
            ? 'Live Ended & Saved to Feed'
            : 'Live Broadcast Ended'),
        findsOneWidget,
      );
    });
  });
}
