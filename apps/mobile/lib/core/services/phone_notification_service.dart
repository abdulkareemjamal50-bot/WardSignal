import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../routing/app_router.dart';

class PhoneNotificationState {
  final bool userEnabled;
  final bool osPermissionGranted;
  final bool isInitialized;

  const PhoneNotificationState({
    this.userEnabled = false,
    this.osPermissionGranted = false,
    this.isInitialized = false,
  });

  bool get isActive => userEnabled && osPermissionGranted;

  PhoneNotificationState copyWith({
    bool? userEnabled,
    bool? osPermissionGranted,
    bool? isInitialized,
  }) {
    return PhoneNotificationState(
      userEnabled: userEnabled ?? this.userEnabled,
      osPermissionGranted: osPermissionGranted ?? this.osPermissionGranted,
      isInitialized: isInitialized ?? this.isInitialized,
    );
  }
}

class PhoneNotificationController extends StateNotifier<PhoneNotificationState> {
  static const MethodChannel _channel =
      MethodChannel('org.fix9ja.fix9ja/native_notifications');
  static const String _prefEnabledKey = 'fix9ja_phone_notifications_enabled';
  static const String _prefDeliveredIdsKey = 'fix9ja_delivered_phone_notif_ids';

  final Set<String> _deliveredIds = {};

  PhoneNotificationController() : super(const PhoneNotificationState()) {
    _channel.setMethodCallHandler(_handleNativeCallback);
    _init();
  }

  Future<dynamic> _handleNativeCallback(MethodCall call) async {
    if (call.method == 'onNotificationTap') {
      final args = call.arguments;
      if (args is Map && args['reportId'] != null) {
        final reportId = args['reportId'].toString().trim();
        if (reportId.isNotEmpty) {
          appRouter.push('/app/report/$reportId');
        }
      }
    }
  }

  Future<void> _init() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedEnabled = prefs.getBool(_prefEnabledKey) ?? false;
      final savedDelivered = prefs.getStringList(_prefDeliveredIdsKey) ?? const [];
      _deliveredIds.addAll(savedDelivered);

      bool osGranted = false;
      if (!kIsWeb) {
        try {
          osGranted =
              await _channel.invokeMethod<bool>('areNotificationsEnabled') ?? false;
        } catch (_) {
          osGranted = false;
        }
      }

      if (!mounted) return;
      state = PhoneNotificationState(
        userEnabled: savedEnabled,
        osPermissionGranted: osGranted,
        isInitialized: true,
      );
    } catch (_) {
      if (!mounted) return;
      state = state.copyWith(isInitialized: true);
    }
  }

  Future<bool> setEnabled(bool enabled) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (!enabled) {
        await prefs.setBool(_prefEnabledKey, false);
        if (mounted) {
          state = state.copyWith(userEnabled: false);
        }
        return false;
      }

      bool granted = false;
      if (!kIsWeb) {
        try {
          granted =
              await _channel.invokeMethod<bool>('requestPermission') ?? false;
        } catch (_) {
          granted = false;
        }
      }

      await prefs.setBool(_prefEnabledKey, granted);
      if (mounted) {
        state = state.copyWith(
          userEnabled: granted,
          osPermissionGranted: granted,
          isInitialized: true,
        );
      }
      return granted;
    } catch (_) {
      return false;
    }
  }

  Future<bool> showPhoneNotification({
    required String notificationId,
    required String title,
    required String body,
    String? reportId,
    bool forceDeliver = false,
  }) async {
    if (kIsWeb) return false;
    if (!forceDeliver && !state.isActive) return false;
    if (!forceDeliver && _deliveredIds.contains(notificationId)) return false;

    try {
      final int nativeId = notificationId.hashCode & 0x7FFFFFFF;
      final shown = await _channel.invokeMethod<bool>('showNotification', {
            'id': nativeId,
            'title': title,
            'body': body,
            if (reportId != null && reportId.isNotEmpty) 'reportId': reportId,
          }) ??
          false;

      if (shown && !forceDeliver) {
        _deliveredIds.add(notificationId);
        // Keep last 150 delivered notification IDs
        final list = _deliveredIds.toList();
        final trimmed =
            list.length > 150 ? list.sublist(list.length - 150) : list;
        final prefs = await SharedPreferences.getInstance();
        await prefs.setStringList(_prefDeliveredIdsKey, trimmed);
      }
      return shown;
    } catch (_) {
      return false;
    }
  }

  /// Marks existing notifications as already seen so turning on notifications
  /// only alerts on genuinely new incoming events instead of flooding old alerts.
  Future<void> seedDeliveredIds(Iterable<String> existingIds) async {
    bool changed = false;
    for (final id in existingIds) {
      if (_deliveredIds.add(id)) {
        changed = true;
      }
    }
    if (changed) {
      try {
        final list = _deliveredIds.toList();
        final trimmed =
            list.length > 150 ? list.sublist(list.length - 150) : list;
        final prefs = await SharedPreferences.getInstance();
        await prefs.setStringList(_prefDeliveredIdsKey, trimmed);
      } catch (_) {}
    }
  }
}

final phoneNotificationProvider =
    StateNotifierProvider<PhoneNotificationController, PhoneNotificationState>(
  (ref) => PhoneNotificationController(),
);
