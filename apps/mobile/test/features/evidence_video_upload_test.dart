import 'dart:io';
import 'package:camera/camera.dart';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fix9ja/core/network/dio_client.dart';
import 'package:fix9ja/core/storage/secure_storage_service.dart';
import 'package:fix9ja/features/report_creation/presentation/widgets/evidence_video_recorder_modal.dart';
import 'package:fix9ja/features/reports/data/datasources/reports_remote_datasource.dart';

class _MemorySecureStorage implements ISecureStorageService {
  String? _token = 'test-jwt-token';

  @override
  Future<void> clearAll() async => _token = null;

  @override
  Future<void> clearAuthToken() async => _token = null;

  @override
  Future<String?> getAuthToken() async => _token;

  @override
  Future<String?> getUserAvatar(String userId) async => null;

  @override
  Future<String?> getUserData() async => null;

  @override
  Future<bool> isExplicitlyLoggedOut() async => false;

  @override
  Future<void> saveAuthToken(String token) async => _token = token;

  @override
  Future<void> saveUserAvatar(String userId, String avatarData) async {}

  @override
  Future<void> saveUserData(String userDataJson) async {}
}

class _CapturingAdapter implements HttpClientAdapter {
  RequestOptions? lastOptions;
  dynamic lastData;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<List<int>>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    lastOptions = options;
    lastData = options.data;
    if (requestStream != null) {
      await for (final _ in requestStream) {}
    }
    return ResponseBody.fromString(
      '{"report":{"id":"rep-vid-1","title":"Test","description":"Desc","severity":"HIGH","status":"SUBMITTED","reporterId":"u1","categoryId":"cat-roads","isLive":0}}',
      201,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  test('EvidenceVideoRecorderModal targets 720p/24fps/1.2Mbps with safe fallback ladder and 5m limit', () {
    expect(EvidenceVideoRecorderModal.maxDurationSeconds, 300);
    const profiles = EvidenceVideoRecorderModal.captureProfiles;
    expect(profiles.length, greaterThanOrEqualTo(3));
    expect(profiles.first.preset, ResolutionPreset.high);
    expect(profiles.first.fps, 24);
    expect(profiles.first.videoBitrate, 1200000);
    expect(profiles.first.audioBitrate, 64000);
    expect(profiles.any((p) => p.preset == ResolutionPreset.medium), isTrue);
  });

  test('ReportsRemoteDataSource uploads local video files via multipart FormData and preserves JWT + photo/voice fields', () async {
    final tmpDir = await Directory.systemTemp.createTemp('fix9ja_vid_test_');
    addTearDown(() async {
      if (tmpDir.existsSync()) await tmpDir.delete(recursive: true);
    });
    final mp4 = File('${tmpDir.path}/clip_720p.mp4');
    await mp4.writeAsBytes([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, ...List.filled(64, 1)]);

    final adapter = _CapturingAdapter();
    final dioClient = DioClient(
      secureStorage: _MemorySecureStorage(),
      baseUrl: 'https://fix9ja-mobile.onrender.com',
    );
    dioClient.dio.httpClientAdapter = adapter;

    final ds = ReportsRemoteDataSource(dioClient);
    final report = await ds.createReport(
      title: 'Road Crater Video',
      description: '720p evidence clip',
      categoryId: 'cat-roads',
      severity: 'HIGH',
      publicArea: 'Ikeja, Lagos State',
      images: const ['data:image/jpeg;base64,AAAA'],
      audioUrl: 'data:audio/mp4;base64,BBBB',
      videoFilePath: mp4.path,
      videoDurationSeconds: 45,
      isLive: false,
    );

    expect(report.id, 'rep-vid-1');
    expect(adapter.lastOptions?.headers['Authorization'], 'Bearer test-jwt-token');
    expect(adapter.lastData, isA<FormData>());

    final form = adapter.lastData as FormData;
    final fields = Map<String, String>.fromEntries(form.fields);
    expect(fields['title'], 'Road Crater Video');
    expect(fields['isLive'], 'false');
    expect(fields['durationSeconds'], '45');
    expect(fields['images'], '["data:image/jpeg;base64,AAAA"]');
    expect(fields['audioUrl'], 'data:audio/mp4;base64,BBBB');
    expect(form.files.any((f) => f.key == 'video'), isTrue);
  });
}
