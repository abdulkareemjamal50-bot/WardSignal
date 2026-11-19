import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';

/// English Accessibility Voice Narration Service for Fix9ja.
class TtsService extends ChangeNotifier {
  final FlutterTts _flutterTts = FlutterTts();
  bool _isSpeaking = false;
  String? _currentlySpeakingReportId;

  bool get isSpeaking => _isSpeaking;
  String? get currentlySpeakingReportId => _currentlySpeakingReportId;

  TtsService() {
    _initTts();
  }

  Future<void> _initTts() async {
    try {
      await _flutterTts.setSpeechRate(0.48);
      await _flutterTts.setVolume(1.0);
      await _flutterTts.setPitch(1.0);

      _flutterTts.setStartHandler(() {
        _isSpeaking = true;
        notifyListeners();
      });

      _flutterTts.setCompletionHandler(() {
        _isSpeaking = false;
        _currentlySpeakingReportId = null;
        notifyListeners();
      });

      _flutterTts.setErrorHandler((_) {
        _isSpeaking = false;
        _currentlySpeakingReportId = null;
        notifyListeners();
      });
    } catch (_) {}
  }

  String buildReportNarration({
    required String title,
    required String description,
    String? publicArea,
    String? status,
  }) {
    final area = publicArea ?? 'Nigeria';
    final st = (status ?? 'Reported').replaceAll('_', ' ');
    return 'Community infrastructure report from $area. Issue: $title. Details: $description. Current operational status: $st.';
  }

  Future<void> speakReport({
    required String reportId,
    required String title,
    required String description,
    String? publicArea,
    String? status,
  }) async {
    if (_isSpeaking && _currentlySpeakingReportId == reportId) {
      await stop();
      return;
    }

    await stop();
    _currentlySpeakingReportId = reportId;

    final text = buildReportNarration(
      title: title,
      description: description,
      publicArea: publicArea,
      status: status,
    );

    try {
      await _flutterTts.setLanguage('en-NG');
      await _flutterTts.speak(text);
    } catch (_) {
      try {
        await _flutterTts.setLanguage('en-US');
        await _flutterTts.speak(text);
      } catch (_) {}
    }
  }

  Future<void> stop() async {
    try {
      await _flutterTts.stop();
    } catch (_) {}
    _isSpeaking = false;
    _currentlySpeakingReportId = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _flutterTts.stop();
    super.dispose();
  }
}
