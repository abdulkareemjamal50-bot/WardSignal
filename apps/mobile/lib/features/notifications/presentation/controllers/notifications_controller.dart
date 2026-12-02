import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/firebase_service.dart';
import '../../../../core/services/phone_notification_service.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/datasources/notifications_remote_datasource.dart';
import '../../data/models/notification_model.dart';
import '../../data/repositories/notifications_repository_impl.dart';
import '../../domain/repositories/notifications_repository.dart';

final notificationsRemoteDataSourceProvider = Provider<INotificationsRemoteDataSource>((ref) {
  final dioClient = ref.watch(dioClientProvider);
  return NotificationsRemoteDataSource(dioClient);
});

final notificationsRepositoryProvider = Provider<INotificationsRepository>((ref) {
  final remote = ref.watch(notificationsRemoteDataSourceProvider);
  return NotificationsRepositoryImpl(remote);
});

class NotificationsState {
  final List<NotificationModel> notifications;
  final int unreadCount;
  final bool isLoading;
  final String? errorMessage;

  const NotificationsState({
    this.notifications = const [],
    this.unreadCount = 0,
    this.isLoading = false,
    this.errorMessage,
  });

  NotificationsState copyWith({
    List<NotificationModel>? notifications,
    int? unreadCount,
    bool? isLoading,
    String? errorMessage,
    bool clearError = false,
  }) {
    return NotificationsState(
      notifications: notifications ?? this.notifications,
      unreadCount: unreadCount ?? this.unreadCount,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

class NotificationsNotifier extends StateNotifier<NotificationsState> {
  final INotificationsRepository _repository;
  final Ref _ref;
  Timer? _pollTimer;
  bool _hasLoadedInitialBatch = false;

  NotificationsNotifier(this._repository, this._ref) : super(const NotificationsState()) {
    loadNotifications();
    _pollTimer = Timer.periodic(const Duration(seconds: 10), (_) {
      loadNotifications(silent: true);
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> loadNotifications({bool silent = false}) async {
    final user = _ref.read(authNotifierProvider).user;
    if (user == null) {
      state = const NotificationsState();
      return;
    }

    // Bind FCM foreground/deep-link listeners and register device token cleanly
    Fix9jaFirebaseService.syncFcmAndBindListeners(
      onRegisterToken: (token) => _repository.registerDeviceToken(token),
      onForegroundMessage: ({
        required String notificationId,
        required String title,
        required String body,
        String? reportId,
      }) async {
        final phoneCtrl = _ref.read(phoneNotificationProvider.notifier);
        await phoneCtrl.showPhoneNotification(
          notificationId: notificationId,
          title: title,
          body: body,
          reportId: reportId,
        );
        // Refresh notification inbox silently so unread badge stays synchronized
        loadNotifications(silent: true);
      },
    ).ignore();

    if (!silent) {
      state = state.copyWith(isLoading: true, clearError: true);
    }
    try {
      final result = await _repository.getNotifications();
      final list = result['notifications'] as List<NotificationModel>;
      final unread = result['unreadCount'] as int;

      final phoneNotifCtrl = _ref.read(phoneNotificationProvider.notifier);
      final phoneNotifState = _ref.read(phoneNotificationProvider);

      if (!_hasLoadedInitialBatch) {
        _hasLoadedInitialBatch = true;
        // Seed already-existing notifications so only new incoming events alert the phone
        await phoneNotifCtrl.seedDeliveredIds(list.map((n) => n.id));
      } else {
        final previousIds = state.notifications.map((n) => n.id).toSet();
        final newlyArrivedUnread = list
            .where((n) => !n.isRead && !previousIds.contains(n.id))
            .toList();

        if (newlyArrivedUnread.isNotEmpty) {
          _ref.read(audioServiceProvider).playNotificationSound();
          if (phoneNotifState.isActive) {
            for (final n in newlyArrivedUnread.take(3)) {
              await phoneNotifCtrl.showPhoneNotification(
                notificationId: n.id,
                title: n.title,
                body: n.message,
                reportId: n.reportId,
              );
            }
          }
        }
      }

      if (!mounted) return;
      state = state.copyWith(
        notifications: list,
        unreadCount: unread,
        isLoading: false,
      );
    } catch (e) {
      if (!silent) {
        state = state.copyWith(
          isLoading: false,
          errorMessage: e.toString().replaceFirst('Exception: ', ''),
        );
      }
    }
  }

  Future<void> markAsRead(String id) async {
    final target = state.notifications.firstWhere((n) => n.id == id, orElse: () => state.notifications.first);
    if (target.isRead) return;

    try {
      await _repository.markAsRead(id);
      final updatedList = state.notifications.map((n) {
        if (n.id == id) return n.copyWith(isRead: true);
        return n;
      }).toList();

      state = state.copyWith(
        notifications: updatedList,
        unreadCount: (state.unreadCount - 1).clamp(0, 999),
      );
    } catch (_) {}
  }

  Future<void> markAllAsRead() async {
    try {
      await _repository.markAllAsRead();
      final updatedList = state.notifications.map((n) => n.copyWith(isRead: true)).toList();
      state = state.copyWith(
        notifications: updatedList,
        unreadCount: 0,
      );
    } catch (_) {}
  }
}

final notificationsProvider = StateNotifierProvider<NotificationsNotifier, NotificationsState>((ref) {
  final repo = ref.watch(notificationsRepositoryProvider);
  return NotificationsNotifier(repo, ref);
});
