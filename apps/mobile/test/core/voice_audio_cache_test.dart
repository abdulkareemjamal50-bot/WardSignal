import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/services/voice_audio_cache.dart';
import 'package:fix9ja/core/widgets/fix9ja_voice_note_card.dart';

void main() {
  group('VoiceAudioCache & Android audio format handling', () {
    test(
      'Caches Opus-in-MP4 voice report once (0 bytes on reopen/restart), sends Accept-Encoding: identity, and selects ExoPlayer',
      () async {
        final prevOverrides = HttpOverrides.current;
        HttpOverrides.global = null;
        addTearDown(() => HttpOverrides.global = prevOverrides);
        final cacheRoot = await Directory.systemTemp.createTemp('fix9ja_voice_cache_test');
        // Realistic ISO-BMFF ftypisom + Opus atom matching production Fix9ja voice reports
        final opusMp4Bytes = Uint8List.fromList([
          0x00, 0x00, 0x00, 0x18,
          0x66, 0x74, 0x79, 0x70, // 'ftyp'
          0x69, 0x73, 0x6F, 0x6D, // 'isom'
          0x00, 0x00, 0x02, 0x00,
          0x69, 0x73, 0x6F, 0x6D,
          0x69, 0x73, 0x6F, 0x36, // 'iso6'
          0x00, 0x00, 0x00, 0x10,
          0x4F, 0x70, 0x75, 0x73, // 'Opus'
          ...List<int>.filled(256, 0x42),
        ]);

        int getCount = 0;
        String? receivedAcceptEncoding;

        final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
        server.listen((req) async {
          if (req.uri.path == '/api/reports/rep-1/audio/') {
            getCount++;
            receivedAcceptEncoding = req.headers.value(HttpHeaders.acceptEncodingHeader);
            req.response.statusCode = 200;
            req.response.headers.contentType = ContentType('audio', 'mp4');
            req.response.headers.contentLength = opusMp4Bytes.length;
            req.response.add(opusMp4Bytes);
            await req.response.close();
          } else if (req.uri.path == '/expired.m4a') {
            req.response.statusCode = 403;
            await req.response.close();
          } else if (req.uri.path == '/missing.m4a') {
            req.response.statusCode = 404;
            await req.response.close();
          } else if (req.uri.path == '/html-error.m4a') {
            req.response.statusCode = 200;
            req.response.headers.contentType = ContentType.html;
            req.response.write('<!DOCTYPE html><html><body>Error</body></html>');
            await req.response.close();
          }
        });

        addTearDown(() async {
          await server.close(force: true);
          try {
            if (await cacheRoot.exists()) {
              await cacheRoot.delete(recursive: true);
            }
          } catch (_) {}
        });

        final audioUrl = 'http://127.0.0.1:${server.port}/api/reports/rep-1/audio/';

        // 1. First fetch downloads once with identity encoding and selects ExoPlayer
        final first = await VoiceAudioCache.resolveAudioAsset(
          audioUrl,
          overrideDir: cacheRoot,
        );
        expect(getCount, equals(1));
        expect(receivedAcceptEncoding, equals('identity'));
        expect(first.extension, equals('m4a'));
        expect(first.prefersExoPlayer, isTrue);
        expect(first.sizeBytes, equals(opusMp4Bytes.length));

        // 2. Second fetch (reopen/restart) hits local disk cache -> 0 HTTP requests
        final second = await VoiceAudioCache.resolveAudioAsset(
          audioUrl,
          overrideDir: cacheRoot,
        );
        expect(getCount, equals(1));
        expect(second.file.path, equals(first.file.path));

        // 3. 403 expired URL produces clear user-friendly exception
        expect(
          () => VoiceAudioCache.resolveAudioAsset(
            'http://127.0.0.1:${server.port}/expired.m4a',
            overrideDir: cacheRoot,
          ),
          throwsA(
            isA<VoiceAudioLoadException>()
                .having((e) => e.statusCode, 'statusCode', 403)
                .having((e) => e.message.toLowerCase(), 'message', contains('expired')),
          ),
        );

        // 4. 404 missing URL produces clear unavailable message
        expect(
          () => VoiceAudioCache.resolveAudioAsset(
            'http://127.0.0.1:${server.port}/missing.m4a',
            overrideDir: cacheRoot,
          ),
          throwsA(
            isA<VoiceAudioLoadException>()
                .having((e) => e.statusCode, 'statusCode', 404),
          ),
        );

        // 5. HTML error page disguised as HTTP 200 is rejected safely
        expect(
          () => VoiceAudioCache.resolveAudioAsset(
            'http://127.0.0.1:${server.port}/html-error.m4a',
            overrideDir: cacheRoot,
          ),
          throwsA(isA<VoiceAudioLoadException>()),
        );
      },
    );

    testWidgets(
      'Fix9jaVoiceNoteCard renders standalone & compact controls cleanly and disposes without error',
      (tester) async {
        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              body: Column(
                children: [
                  Fix9jaVoiceNoteCard(
                    audioSource: 'https://fix9ja-mobile.onrender.com/api/reports/demo/audio/',
                    isStandalone: true,
                    reporterName: 'Ada Okafor',
                    subtitle: 'Ikeja, Lagos',
                    initialDuration: Duration(seconds: 24),
                  ),
                  Fix9jaVoiceNoteCard(
                    audioSource: 'https://fix9ja-mobile.onrender.com/api/reports/demo/audio/',
                    isStandalone: false,
                    initialDuration: Duration(seconds: 12),
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('CIVIC VOICE REPORT'), findsOneWidget);
        expect(find.text('Attached Voice Note'), findsOneWidget);
        expect(find.byIcon(Icons.play_arrow_rounded), findsNWidgets(2));
        expect(find.text('00:00 / 00:24'), findsOneWidget);
        expect(find.text('00:00 / 00:12'), findsOneWidget);

        // Tap speed control
        await tester.tap(find.text('1x').first);
        await tester.pump();
        expect(find.text('1.5x'), findsOneWidget);

        // Clean widget unmount/disposal
        await tester.pumpWidget(const SizedBox.shrink());
        expect(tester.takeException(), isNull);
      },
    );
  });
}
