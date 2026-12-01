import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

class RecordedVoiceClip {
  final String path;
  final Duration duration;
  final int sizeBytes;

  const RecordedVoiceClip({
    required this.path,
    required this.duration,
    required this.sizeBytes,
  });

  String get formattedSize {
    if (sizeBytes < 1024) return '$sizeBytes B';
    if (sizeBytes < 1024 * 1024) {
      return '${(sizeBytes / 1024).toStringAsFixed(0)} KB';
    }
    return '${(sizeBytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

class VoiceRecorderService {
  static const MethodChannel _channel =
      MethodChannel('org.fix9ja.fix9ja/native_audio_recorder');

  Future<bool> hasPermission() async {
    if (kIsWeb) return false;
    try {
      return await _channel.invokeMethod<bool>('hasPermission') ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> requestPermission() async {
    if (kIsWeb) return false;
    try {
      return await _channel.invokeMethod<bool>('requestPermission') ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<String?> startRecording() async {
    if (kIsWeb) return null;
    final granted = await requestPermission();
    if (!granted) {
      throw Exception('Microphone permission is required to record a voice note.');
    }
    return await _channel.invokeMethod<String>('startRecording');
  }

  Future<RecordedVoiceClip?> stopRecording() async {
    if (kIsWeb) return null;
    final res = await _channel.invokeMethod<dynamic>('stopRecording');
    if (res is Map) {
      final path = res['path']?.toString() ?? '';
      final durationMs = int.tryParse(res['durationMs']?.toString() ?? '0') ?? 0;
      final sizeBytes = int.tryParse(res['sizeBytes']?.toString() ?? '0') ?? 0;
      if (path.isNotEmpty) {
        return RecordedVoiceClip(
          path: path,
          duration: Duration(milliseconds: durationMs),
          sizeBytes: sizeBytes,
        );
      }
    }
    return null;
  }

  Future<void> cancelRecording() async {
    if (kIsWeb) return;
    try {
      await _channel.invokeMethod('cancelRecording');
    } catch (_) {}
  }

  Future<double> getAmplitude() async {
    if (kIsWeb) return 0.0;
    try {
      final v = await _channel.invokeMethod<dynamic>('getAmplitude');
      if (v is num) return v.toDouble().clamp(0.0, 1.0);
    } catch (_) {}
    return 0.0;
  }
}
