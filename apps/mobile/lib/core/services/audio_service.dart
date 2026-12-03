import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Refined interaction feedback service.
/// Uses crisp, subtle system haptics by default rather than noisy repetitive
/// tap click sounds, with optional opt-in sound cues controlled in Settings.
class AudioService {
  static final AudioService _instance = AudioService._internal();
  factory AudioService() => _instance;
  AudioService._internal();

  AudioPlayer? _fxPlayer;
  AudioPlayer? _anthemPlayer;

  AudioPlayer _getFxPlayer() => _fxPlayer ??= AudioPlayer();
  AudioPlayer _getAnthemPlayer() => _anthemPlayer ??= AudioPlayer();

  bool _hapticsEnabled = true;
  bool _notificationSoundsEnabled = true;
  bool _inAppSoundsEnabled = false;
  bool _anthemOnStartup = false;
  bool _isAnthemPlaying = false;
  bool _initialized = false;
  final Set<String> _playedNotificationIds = <String>{};
  DateTime? _lastNotificationSoundAt;
  DateTime? _lastClickSoundAt;

  bool get hapticsEnabled => _hapticsEnabled;
  bool get notificationSoundsEnabled => _notificationSoundsEnabled;
  bool get inAppSoundsEnabled => _inAppSoundsEnabled;
  bool get anthemOnStartup => _anthemOnStartup;
  bool get isAnthemPlaying => _isAnthemPlaying;

  static const String _keyHaptics = 'fix9ja_pref_haptics';
  static const String _keyNotificationSounds = 'fix9ja_pref_notification_sounds';
  static const String _keyInAppSounds = 'fix9ja_pref_inapp_sounds_v2';
  static const String _keyAnthemOnStartup = 'fix9ja_pref_anthem_startup_v2';

  Future<void> init() async {
    if (_initialized) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      _hapticsEnabled = prefs.getBool(_keyHaptics) ?? true;
      _notificationSoundsEnabled = prefs.getBool(_keyNotificationSounds) ?? true;
      _inAppSoundsEnabled = prefs.getBool(_keyInAppSounds) ?? false;
      _anthemOnStartup = prefs.getBool(_keyAnthemOnStartup) ?? false;
      _initialized = true;
    } catch (e) {
      debugPrint('AudioService init fallback: $e');
    }
  }

  Future<void> setHapticsEnabled(bool enabled) async {
    _hapticsEnabled = enabled;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyHaptics, enabled);
    } catch (_) {}
  }

  Future<void> setNotificationSoundsEnabled(bool enabled) async {
    _notificationSoundsEnabled = enabled;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyNotificationSounds, enabled);
    } catch (_) {}
  }

  Future<void> setInAppSoundsEnabled(bool enabled) async {
    _inAppSoundsEnabled = enabled;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyInAppSounds, enabled);
    } catch (_) {}
  }

  Future<void> setAnthemOnStartup(bool enabled) async {
    _anthemOnStartup = enabled;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyAnthemOnStartup, enabled);
    } catch (_) {}
  }

  Future<void> playNotificationSound({String? notificationId}) async {
    if (notificationId != null && notificationId.isNotEmpty) {
      if (_playedNotificationIds.contains(notificationId)) {
        return;
      }
      _playedNotificationIds.add(notificationId);
      if (_playedNotificationIds.length > 200) {
        _playedNotificationIds.remove(_playedNotificationIds.first);
      }
    }

    final now = DateTime.now();
    if (_lastNotificationSoundAt != null &&
        now.difference(_lastNotificationSoundAt!).inMilliseconds < 800) {
      return;
    }
    _lastNotificationSoundAt = now;

    if (_hapticsEnabled) {
      try {
        await HapticFeedback.lightImpact();
      } catch (_) {}
    }
    if (!_notificationSoundsEnabled) return;
    try {
      final player = _getFxPlayer();
      await player.setReleaseMode(ReleaseMode.stop);
      await player.stop();
      await player.play(AssetSource('audio/notification.wav'), volume: 0.52);
    } catch (e) {
      debugPrint('Notification sound playback error: $e');
    }
  }

  Future<void> playSuccessSound() async {
    if (_hapticsEnabled) {
      try {
        await HapticFeedback.lightImpact();
      } catch (_) {}
    }
    if (!_inAppSoundsEnabled) return;
    try {
      final player = _getFxPlayer();
      await player.setReleaseMode(ReleaseMode.stop);
      await player.stop();
      await player.play(AssetSource('audio/success.wav'), volume: 0.40);
    } catch (e) {
      debugPrint('Success sound playback error: $e');
    }
  }

  Future<void> playClickSound() async {
    final now = DateTime.now();
    if (_lastClickSoundAt != null &&
        now.difference(_lastClickSoundAt!).inMilliseconds < 90) {
      return;
    }
    _lastClickSoundAt = now;

    if (_hapticsEnabled) {
      try {
        await HapticFeedback.selectionClick();
      } catch (_) {}
    }
    if (!_inAppSoundsEnabled) return;
    try {
      final player = _getFxPlayer();
      await player.setReleaseMode(ReleaseMode.stop);
      await player.stop();
      await player.play(AssetSource('audio/click.wav'), volume: 0.25);
    } catch (e) {
      debugPrint('Click sound playback error: $e');
    }
  }

  Future<void> playErrorSound() async {
    if (_hapticsEnabled) {
      try {
        await HapticFeedback.mediumImpact();
      } catch (_) {}
    }
    if (!_inAppSoundsEnabled) return;
    try {
      final player = _getFxPlayer();
      await player.stop();
      await player.play(AssetSource('audio/error.wav'), volume: 0.42);
    } catch (e) {
      debugPrint('Error sound playback error: $e');
    }
  }

  Future<void> startAnthem() async {
    if (_isAnthemPlaying) return;
    if (!_anthemOnStartup) return;
    try {
      _isAnthemPlaying = true;
      final player = _getAnthemPlayer();
      await player.setReleaseMode(ReleaseMode.stop);
      await player.play(AssetSource('audio/nigeria_anthem.mp3'), volume: 0.72);
      player.onPlayerComplete.listen((_) {
        _isAnthemPlaying = false;
      });
    } catch (e) {
      _isAnthemPlaying = false;
      debugPrint('Anthem playback error: $e');
    }
  }

  Future<void> stopAnthem() async {
    if (!_isAnthemPlaying) return;
    try {
      await _anthemPlayer?.stop();
    } catch (e) {
      debugPrint('Error stopping anthem: $e');
    } finally {
      _isAnthemPlaying = false;
    }
  }

  void dispose() {
    _fxPlayer?.dispose();
    _anthemPlayer?.dispose();
  }
}
