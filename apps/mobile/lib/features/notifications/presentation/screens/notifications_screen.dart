import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/phone_notification_service.dart';
import '../../../../core/widgets/empty_state_view.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../controllers/notifications_controller.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(notificationsProvider);
    final notifier = ref.read(notificationsProvider.notifier);
    final phoneNotif = ref.watch(phoneNotificationProvider);
    final phoneNotifCtrl = ref.read(phoneNotificationProvider.notifier);

    return Scaffold(
      backgroundColor: AppColors.backgroundLight,
      appBar: AppBar(
        backgroundColor: AppColors.surfaceLight,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        titleSpacing: 0,
        title: Row(
          children: [
            Flexible(
              child: Text(
                'Civic Notifications',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimaryLight,
                ),
              ),
            ),
            if (state.unreadCount > 0) ...[
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: const BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: AppRadius.radiusFull,
                ),
                child: Text(
                  state.unreadCount > 99 ? '99+' : state.unreadCount.toString(),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ],
        ),
        actions: [
          if (state.unreadCount > 0)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: TextButton.icon(
                onPressed: () => notifier.markAllAsRead(),
                style: TextButton.styleFrom(
                  foregroundColor: AppColors.primary,
                  backgroundColor: AppColors.primarySoft,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(20),
                  ),
                ),
                icon: const Icon(Icons.done_all_rounded, size: 15, color: AppColors.primary),
                label: const Text(
                  'Mark Read',
                  style: TextStyle(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w700,
                    fontSize: 11.5,
                  ),
                ),
              ),
            ),
        ],
      ),
      body: Column(
        children: [
          if (phoneNotif.isInitialized && !phoneNotif.isActive)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.fromLTRB(16, 12, 16, 4),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.notifications_active_rounded, color: AppColors.primary, size: 22),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Enable Phone Notifications',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w800,
                            color: AppColors.textPrimaryLight,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Receive instant alerts on your phone screen & Gmail for staff responses, live broadcasts, and updates.',
                          style: TextStyle(fontSize: 11.5, color: AppColors.textSecondaryLight),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed: () async {
                      final enabled = await phoneNotifCtrl.setEnabled(true);
                      if (!context.mounted) return;
                      if (enabled) {
                        await phoneNotifCtrl.showPhoneNotification(
                          notificationId: 'fix9ja_enabled_confirm',
                          title: 'Fix9ja Phone Alerts Enabled',
                          body: 'You will now receive real-time Fix9ja civic updates on your phone and Gmail.',
                          forceDeliver: true,
                        );
                      }
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            enabled
                                ? 'Phone notifications enabled!'
                                : 'Notification permission was denied in system settings.',
                          ),
                          backgroundColor: enabled ? AppColors.primary : AppColors.accentRed,
                        ),
                      );
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                    child: const Text('Enable', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
            ),
          Expanded(
            child: RefreshIndicator(
        onRefresh: () => notifier.loadNotifications(),
        color: AppColors.primary,
        child: state.isLoading && state.notifications.isEmpty
            ? const Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              )
            : state.notifications.isEmpty
                ? const EmptyStateView(
                    title: 'No Notifications Yet',
                    message: 'You will receive real-time alerts when municipal officers review, acknowledge, or resolve defects in your community.',
                    icon: Icons.notifications_none_rounded,
                  )
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: state.notifications.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, index) {
                      final notif = state.notifications[index];
                      final isUnread = !notif.isRead;

                      IconData iconData = Icons.notifications_active_rounded;
                      Color iconColor = AppColors.primary;

                      final titleUpper = notif.title.toUpperCase();
                      if (titleUpper.contains('LIVE') && !titleUpper.contains('ENDED')) {
                        iconData = Icons.sensors_rounded;
                        iconColor = const Color(0xFFDC2626);
                      } else if (notif.type == 'REACTION') {
                        iconData = Icons.favorite_rounded;
                        iconColor = const Color(0xFFE11D48);
                      } else if (notif.type == 'STATUS_UPDATE') {
                        iconData = Icons.trending_up_rounded;
                        iconColor = AppColors.accentBlue;
                      } else if (notif.type == 'PUBLIC_RESPONSE') {
                        iconData = Icons.forum_rounded;
                        iconColor = AppColors.statusResolved;
                      } else if (notif.type == 'NEW_REPORT') {
                        iconData = Icons.campaign_rounded;
                        iconColor = AppColors.accentAmber;
                      } else if (notif.type == 'COMMENT') {
                        iconData = Icons.chat_bubble_rounded;
                        iconColor = AppColors.primary;
                      }

                      final isDark = Theme.of(context).brightness == Brightness.dark;
                      return Fix9jaCard(
                        padding: const EdgeInsets.all(14),
                        backgroundColor: isUnread
                            ? (isDark ? const Color(0xFF172E24) : Colors.white)
                            : (isDark ? AppColors.surfaceDark : AppColors.surfaceLight),
                        borderColor: isUnread
                            ? AppColors.primary.withValues(alpha: isDark ? 0.45 : 0.3)
                            : (isDark ? AppColors.borderDark : AppColors.borderLight),
                        onTap: () {
                          ref.read(audioServiceProvider).playClickSound();
                          notifier.markAsRead(notif.id);
                          if (notif.reportId != null && notif.reportId!.isNotEmpty) {
                            context.push('/app/report/${notif.reportId}');
                          }
                        },
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Sender Profile Picture (or clean default Fix9ja avatar) + Type Corner Badge
                            Stack(
                              clipBehavior: Clip.none,
                              children: [
                                Fix9jaAvatar(
                                  avatar: notif.actorAvatar,
                                  name: notif.actorName,
                                  radius: 21,
                                  showVerifiedBadge: false,
                                ),
                                Positioned(
                                  right: -3,
                                  bottom: -2,
                                  child: Container(
                                    width: 20,
                                    height: 20,
                                    decoration: BoxDecoration(
                                      color: iconColor,
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                        color: isDark ? AppColors.surfaceDark : Colors.white,
                                        width: 1.8,
                                      ),
                                    ),
                                    child: Icon(iconData, size: 10.5, color: Colors.white),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        child: Text(
                                          notif.actorName,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                                          ),
                                        ),
                                      ),
                                      if (isUnread) ...[
                                        const SizedBox(width: 6),
                                        Padding(
                                          padding: const EdgeInsets.only(top: 4),
                                          child: Container(
                                            width: 8,
                                            height: 8,
                                            decoration: const BoxDecoration(
                                              color: AppColors.primary,
                                              shape: BoxShape.circle,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    notif.title,
                                    style: TextStyle(
                                      fontSize: 13,
                                      fontWeight: isUnread ? FontWeight.w700 : FontWeight.w600,
                                      color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                                      height: 1.35,
                                    ),
                                  ),
                                  if (notif.message.trim().isNotEmpty) ...[
                                    const SizedBox(height: 3),
                                    Text(
                                      notif.message,
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight,
                                        height: 1.4,
                                      ),
                                    ),
                                  ],
                                  const SizedBox(height: 7),
                                  Text(
                                    notif.createdAt != null
                                        ? DateFormat('dd MMM yyyy • hh:mm a').format(notif.createdAt!.toLocal())
                                        : 'Just now',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight,
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
            ),
          ),
        ],
      ),
    );
  }
}