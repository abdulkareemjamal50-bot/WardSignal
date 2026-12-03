import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../constants/app_colors.dart';
import '../routing/route_paths.dart';
import '../services/audio_service_provider.dart';
import '../services/whatsapp_contact_service.dart';
import '../theme/theme_provider.dart';
import 'fix9ja_avatar.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/notifications/presentation/controllers/notifications_controller.dart';

/// Compact, production-grade account & secondary navigation sheet opened from
/// the global top navbar avatar button. Reuses 100% of existing routes,
/// authentication, theme, and notification state without duplicating pages.
Future<void> showFix9jaAccountMenuSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const Fix9jaAccountMenuSheet(),
  );
}

class Fix9jaAccountMenuSheet extends ConsumerWidget {
  const Fix9jaAccountMenuSheet({super.key});

  void _navigateTo(BuildContext context, WidgetRef ref, String route,
      {bool useGo = false}) {
    ref.read(audioServiceProvider).playClickSound();
    Navigator.of(context).pop();
    if (useGo) {
      context.go(route);
    } else {
      context.push(route);
    }
  }

  void _showAboutFix9ja(BuildContext context, WidgetRef ref) {
    ref.read(audioServiceProvider).playClickSound();
    final rootNav = Navigator.of(context, rootNavigator: true);
    Navigator.of(context).pop();
    showDialog<void>(
      context: rootNav.context,
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        return AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: Row(
            children: [
              Image.asset(
                'assets/images/fix9ja_icon.png',
                height: 26,
                width: 26,
                errorBuilder: (_, __, ___) => const Icon(
                  Icons.campaign_rounded,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(width: 8),
              const Expanded(
                child: Text(
                  'About Fix9ja',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
                ),
              ),
            ],
          ),
          content: Text(
            'Fix9ja is Nigeria’s civic infrastructure reporting and public works tracking platform.\n\n'
            '• Report road, power, water, drainage, and sanitation issues with photos, video, live broadcast, or voice notes.\n'
            '• Track real-time municipal status progression and verified agency resolutions.',
            style: TextStyle(
              fontSize: 13.5,
              height: 1.5,
              color: isDark
                  ? AppColors.textSecondaryDark
                  : AppColors.textSecondaryLight,
            ),
          ),
          actions: [
            ElevatedButton(
              onPressed: () => Navigator.of(ctx).pop(),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: const Text('Close'),
            ),
          ],
        );
      },
    );
  }

  void _confirmLogout(BuildContext context, WidgetRef ref) {
    ref.read(audioServiceProvider).playClickSound();
    final router = GoRouter.of(context);
    final rootCtx = Navigator.of(context, rootNavigator: true).context;
    Navigator.of(context).pop();
    showDialog<void>(
      context: rootCtx,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: const Text(
          'Sign Out',
          style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
        ),
        content: const Text(
          'Are you sure you want to sign out of Fix9ja? Unsynced offline reports will stay safely on this device.',
          style: TextStyle(fontSize: 13.5, height: 1.45),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.accentRed,
              foregroundColor: Colors.white,
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            onPressed: () async {
              Navigator.of(ctx).pop();
              await ref.read(authNotifierProvider.notifier).logout();
              router.go(RoutePaths.signIn);
            },
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final auth = ref.watch(authNotifierProvider);
    final user = auth.user;
    final notifState = ref.watch(notificationsProvider);
    final themeMode = ref.watch(themeModeProvider);

    final surface = isDark ? AppColors.surfaceDark : Colors.white;
    final subtleBg =
        isDark ? AppColors.backgroundDark : const Color(0xFFF8FAFC);
    final border = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;

    return Material(
      color: surface,
      borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.86,
        ),
        child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          16,
          12,
          16,
          MediaQuery.of(context).viewPadding.bottom + 16,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Center(
              child: Container(
                width: 38,
                height: 4,
                decoration: BoxDecoration(
                  color: border,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 14),

            // Account Header Card
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: subtleBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: border),
              ),
              child: Row(
                children: [
                  Fix9jaAvatar(
                    avatar: user?.avatar,
                    name: user?.name ?? 'Guest',
                    radius: 24,
                    showVerifiedBadge: user != null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.name?.trim().isNotEmpty == true
                              ? user!.name!
                              : (user?.email ?? 'Guest Mode'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w800,
                            color: textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          user != null
                              ? user.email
                              : 'Sign in to report issues and track repairs',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 12.5,
                            color: textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (user != null)
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        user.isStaffRole ? 'Staff' : 'Resident',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Compact inline Appearance selector (Light / System / Dark)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Text(
                'APPEARANCE',
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.7,
                  color: textMuted,
                ),
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: SegmentedButton<ThemeMode>(
                showSelectedIcon: false,
                style: ButtonStyle(
                  visualDensity: VisualDensity.compact,
                  shape: WidgetStatePropertyAll(
                    RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
                segments: const [
                  ButtonSegment<ThemeMode>(
                    value: ThemeMode.light,
                    icon: Icon(Icons.light_mode_outlined, size: 15),
                    label: Text(
                      'Light',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                  ButtonSegment<ThemeMode>(
                    value: ThemeMode.system,
                    icon: Icon(Icons.brightness_auto_outlined, size: 15),
                    label: Text(
                      'System',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                  ButtonSegment<ThemeMode>(
                    value: ThemeMode.dark,
                    icon: Icon(Icons.dark_mode_outlined, size: 15),
                    label: Text(
                      'Dark',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
                selected: {themeMode},
                onSelectionChanged: (sel) {
                  if (sel.isEmpty) return;
                  ref.read(audioServiceProvider).playClickSound();
                  ref.read(themeModeProvider.notifier).setThemeMode(sel.first);
                },
              ),
            ),

            const SizedBox(height: 14),
            Divider(height: 1, color: border),
            const SizedBox(height: 6),

            // Account & Quick Actions (reuses existing routes)
            _MenuActionTile(
              icon: Icons.person_outline_rounded,
              label: 'Profile & Settings',
              onTap: () => _navigateTo(
                context,
                ref,
                RoutePaths.profile,
                useGo: true,
              ),
            ),
            _MenuActionTile(
              icon: Icons.assignment_outlined,
              label: 'My Reports',
              onTap: () => _navigateTo(
                context,
                ref,
                RoutePaths.myReports,
                useGo: true,
              ),
            ),
            _MenuActionTile(
              icon: Icons.sensors_rounded,
              iconColor: const Color(0xFFDC2626),
              label: 'Go Live Broadcast',
              onTap: () => _navigateTo(
                context,
                ref,
                '${RoutePaths.createReport}?mode=live',
              ),
            ),
            _MenuActionTile(
              icon: Icons.notifications_none_rounded,
              label: 'Notifications',
              badgeCount: notifState.unreadCount,
              onTap: () => _navigateTo(context, ref, RoutePaths.notifications),
            ),
            if (user != null && user.isStaffRole)
              _MenuActionTile(
                icon: Icons.shield_outlined,
                iconColor: const Color(0xFFD97706),
                label: 'Staff Operations Queue',
                onTap: () => _navigateTo(context, ref, RoutePaths.staffQueue),
              ),

            const SizedBox(height: 4),
            Divider(height: 1, color: border),
            const SizedBox(height: 4),

            _MenuActionTile(
              icon: Icons.chat_bubble_outline_rounded,
              iconColor: const Color(0xFF25D366),
              label: 'WhatsApp Civic Support',
              onTap: () {
                ref.read(audioServiceProvider).playClickSound();
                final rootCtx = Navigator.of(context, rootNavigator: true).context;
                Navigator.of(context).pop();
                WhatsAppContactService.openFix9jaWhatsAppSupport(rootCtx);
              },
            ),
            _MenuActionTile(
              icon: Icons.help_outline_rounded,
              label: 'Help & About Fix9ja',
              onTap: () => _showAboutFix9ja(context, ref),
            ),

            if (user != null)
              _MenuActionTile(
                icon: Icons.logout_rounded,
                iconColor: AppColors.accentRed,
                labelColor: AppColors.accentRed,
                label: 'Sign Out',
                onTap: () => _confirmLogout(context, ref),
              )
            else
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () =>
                        _navigateTo(context, ref, RoutePaths.signIn),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: const Text(
                      'Sign In / Create Account',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
      ),
    );
  }
}

class _MenuActionTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color? iconColor;
  final Color? labelColor;
  final int badgeCount;
  final VoidCallback onTap;

  const _MenuActionTile({
    required this.icon,
    required this.label,
    this.iconColor,
    this.labelColor,
    this.badgeCount = 0,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final defaultText =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final defaultIcon =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return ListTile(
      dense: true,
      visualDensity: const VisualDensity(vertical: -1),
      contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      leading: Icon(icon, size: 21, color: iconColor ?? defaultIcon),
      title: Text(
        label,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: labelColor ?? defaultText,
        ),
      ),
      trailing: badgeCount > 0
          ? Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
              decoration: BoxDecoration(
                color: AppColors.accentRed,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                badgeCount > 99 ? '99+' : '$badgeCount',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                ),
              ),
            )
          : Icon(
              Icons.chevron_right_rounded,
              size: 18,
              color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight,
            ),
      onTap: onTap,
    );
  }
}
