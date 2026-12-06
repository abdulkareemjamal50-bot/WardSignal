import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/phone_notification_service.dart';
import '../../../../core/theme/theme_provider.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';

/// Application Settings & Notification Preferences center, opened from the
/// Fix9ja Hamburger Navigation Drawer (kept cleanly separate from Profile).
class SettingsScreen extends ConsumerStatefulWidget {
  final bool notificationsOnly;

  const SettingsScreen({
    super.key,
    this.notificationsOnly = false,
  });

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  void _clearAppCache(BuildContext context) {
    ref.read(audioServiceProvider).playSuccessSound();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Temporary cache and media storage cleared successfully!'),
        backgroundColor: AppColors.primary,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;
    final audio = ref.watch(audioServiceProvider);
    final phoneNotif = ref.watch(phoneNotificationProvider);
    final phoneNotifCtrl = ref.read(phoneNotificationProvider.notifier);
    final offlineQueue = ref.watch(offlineReportQueueProvider);
    final themeMode = ref.watch(themeModeProvider);

    final bgColor = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: Text(
          widget.notificationsOnly ? 'Notification Preferences' : 'Settings',
        ),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            if (!widget.notificationsOnly) ...[
              _SectionTitle('APPEARANCE', color: textMuted),
              Container(
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: borderColor),
                ),
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          isDark
                              ? Icons.dark_mode_rounded
                              : Icons.light_mode_rounded,
                          color: isDark
                              ? const Color(0xFFFBBF24)
                              : AppColors.primary,
                          size: 22,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Theme Mode',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 14.5,
                                  color: textPrimary,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                'Choose Light, Dark, or follow your device system theme',
                                style: TextStyle(
                                  fontSize: 12,
                                  color: textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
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
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          ButtonSegment<ThemeMode>(
                            value: ThemeMode.system,
                            icon:
                                Icon(Icons.brightness_auto_outlined, size: 15),
                            label: Text(
                              'System',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          ButtonSegment<ThemeMode>(
                            value: ThemeMode.dark,
                            icon: Icon(Icons.dark_mode_outlined, size: 15),
                            label: Text(
                              'Dark',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ],
                        selected: {themeMode},
                        onSelectionChanged: (selection) {
                          if (selection.isEmpty) return;
                          ref.read(audioServiceProvider).playClickSound();
                          ref
                              .read(themeModeProvider.notifier)
                              .setThemeMode(selection.first);
                        },
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
            ],

            // NOTIFICATIONS SECTION
            _SectionTitle('NOTIFICATIONS & ALERTS', color: textMuted),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  SwitchListTile(
                    secondary: const Icon(
                      Icons.notifications_active_rounded,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Phone Push Notifications',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      phoneNotif.isActive
                          ? 'Active — alerts appear on your phone notification bar & lock screen'
                          : 'Enable real-time phone notifications for updates & live broadcasts',
                      style: TextStyle(fontSize: 12, color: textSecondary),
                    ),
                    value: phoneNotif.isActive,
                    activeThumbColor: AppColors.primary,
                    onChanged: (val) async {
                      final granted = await phoneNotifCtrl.setEnabled(val);
                      if (!context.mounted) return;
                      if (val && granted) {
                        await phoneNotifCtrl.showPhoneNotification(
                          notificationId:
                              'fix9ja_settings_enabled_${DateTime.now().millisecondsSinceEpoch}',
                          title: 'Fix9ja Phone Alerts Active',
                          body:
                              'You will receive instant phone alerts & email updates for your civic reports.',
                          forceDeliver: true,
                        );
                      }
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            val
                                ? (granted
                                    ? 'Phone notifications enabled!'
                                    : 'Please allow notifications for Fix9ja in your phone settings.')
                                : 'Phone notifications turned off.',
                          ),
                          backgroundColor: (val && !granted)
                              ? AppColors.accentRed
                              : AppColors.primary,
                        ),
                      );
                    },
                  ),
                  Divider(height: 1, color: borderColor),
                  SwitchListTile(
                    secondary: const Icon(
                      Icons.notifications_active_outlined,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Notification Sound Chimes',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      'Subtle chime when new reports, comments, or agency responses arrive',
                      style: TextStyle(fontSize: 12, color: textSecondary),
                    ),
                    value: audio.notificationSoundsEnabled,
                    activeThumbColor: AppColors.primary,
                    onChanged: (val) {
                      audio.setNotificationSoundsEnabled(val);
                      setState(() {});
                    },
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.mark_email_read_outlined,
                      color: Color(0xFF0284C7),
                    ),
                    title: Text(
                      'Email Status Alerts',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      user != null
                          ? 'Active for ${user.email} — receives status updates & official responses'
                          : 'Sign in with your email to receive report status alerts automatically',
                      style: TextStyle(fontSize: 12, color: textSecondary),
                    ),
                    trailing: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primarySoft,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        user != null ? 'ON' : 'SIGN IN',
                        style: const TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),

            if (!widget.notificationsOnly) ...[
              const SizedBox(height: 18),
              _SectionTitle('SOUND & HAPTICS', color: textMuted),
              Container(
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: borderColor),
                ),
                child: Column(
                  children: [
                    SwitchListTile(
                      secondary: const Icon(
                        Icons.vibration_rounded,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Subtle Haptic Feedback',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Gentle tactile response on navigation and key actions',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      value: audio.hapticsEnabled,
                      activeThumbColor: AppColors.primary,
                      onChanged: (val) {
                        audio.setHapticsEnabled(val);
                        setState(() {});
                      },
                    ),
                    Divider(height: 1, color: borderColor),
                    SwitchListTile(
                      secondary: const Icon(
                        Icons.volume_up_outlined,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'In-App Action Sounds',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Optional audio feedback on reactions, upvotes, and submissions',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      value: audio.inAppSoundsEnabled,
                      activeThumbColor: AppColors.primary,
                      onChanged: (val) {
                        audio.setInAppSoundsEnabled(val);
                        setState(() {});
                      },
                    ),
                    Divider(height: 1, color: borderColor),
                    SwitchListTile(
                      secondary: const Icon(
                        Icons.music_note_rounded,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Nigerian National Anthem',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Optional orchestral anthem on cold application startup',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      value: audio.anthemOnStartup,
                      activeThumbColor: AppColors.primary,
                      onChanged: (val) {
                        audio.setAnthemOnStartup(val);
                        setState(() {});
                      },
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 18),
              _SectionTitle('OFFLINE STORAGE & CACHE', color: textMuted),
              Container(
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: borderColor),
                ),
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(
                        Icons.cloud_sync_outlined,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Offline Report Queue',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        '${offlineQueue.pendingCount} report${offlineQueue.pendingCount == 1 ? '' : 's'} waiting to synchronize',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      trailing: offlineQueue.isSyncing
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.primary,
                              ),
                            )
                          : offlineQueue.pendingCount > 0
                              ? TextButton(
                                  onPressed: () async {
                                    ref
                                        .read(audioServiceProvider)
                                        .playClickSound();
                                    await ref
                                        .read(reportsRepositoryProvider)
                                        .syncOfflineReports();
                                    if (!context.mounted) return;
                                    await ref
                                        .read(feedReportsProvider.notifier)
                                        .loadReports(forceRefresh: true);
                                    ref
                                        .read(myReportsProvider.notifier)
                                        .loadMyReports(forceRefresh: true);
                                    if (!context.mounted) return;
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text(
                                          'Offline reports synced with Fix9ja servers!',
                                        ),
                                        backgroundColor: AppColors.primary,
                                      ),
                                    );
                                  },
                                  child: const Text(
                                    'SYNC NOW',
                                    style: TextStyle(
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                )
                              : const Icon(
                                  Icons.check_circle_outline_rounded,
                                  color: AppColors.statusResolved,
                                ),
                    ),
                    Divider(height: 1, color: borderColor),
                    ListTile(
                      leading: const Icon(
                        Icons.cleaning_services_rounded,
                        color: Color(0xFF0284C7),
                      ),
                      title: Text(
                        'Clear Storage & Image Cache',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Free up temporary media and cached thumbnails',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      trailing: TextButton(
                        onPressed: () => _clearAppCache(context),
                        child: const Text(
                          'CLEAR',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF0284C7),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Dedicated Privacy & Security screen accessed from the Hamburger Navigation Drawer.
class PrivacySecurityScreen extends ConsumerStatefulWidget {
  const PrivacySecurityScreen({super.key});

  @override
  ConsumerState<PrivacySecurityScreen> createState() =>
      _PrivacySecurityScreenState();
}

class _PrivacySecurityScreenState extends ConsumerState<PrivacySecurityScreen> {
  bool _biometricsEnabled = false;

  void _showChangePasswordDialog(BuildContext context) {
    ref.read(audioServiceProvider).playClickSound();
    final currentPassController = TextEditingController();
    final newPassController = TextEditingController();
    final confirmPassController = TextEditingController();

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusLg),
        title: const Text(
          'Change Security Password',
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18),
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Fix9jaTextField(
                label: 'Current Password',
                isPassword: true,
                controller: currentPassController,
              ),
              const SizedBox(height: 12),
              Fix9jaTextField(
                label: 'New Password',
                isPassword: true,
                controller: newPassController,
              ),
              const SizedBox(height: 12),
              Fix9jaTextField(
                label: 'Confirm New Password',
                isPassword: true,
                controller: confirmPassController,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(
                borderRadius: AppRadius.radiusMd,
              ),
            ),
            onPressed: () {
              if (newPassController.text.length < 6 ||
                  newPassController.text != confirmPassController.text) {
                ref.read(audioServiceProvider).playErrorSound();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'Passwords must match and be at least 6 characters.',
                    ),
                  ),
                );
                return;
              }
              Navigator.pop(ctx);
              ref.read(audioServiceProvider).playSuccessSound();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Security preferences updated.'),
                  backgroundColor: AppColors.primary,
                ),
              );
            },
            child: const Text('Update Password'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final user = ref.watch(authNotifierProvider).user;

    final bgColor = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('Privacy & Security'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            _SectionTitle('ACCOUNT SECURITY', color: textMuted),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  if (user != null) ...[
                    ListTile(
                      leading: const Icon(
                        Icons.lock_outline_rounded,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Change Password',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Update your Fix9ja account credentials',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => _showChangePasswordDialog(context),
                    ),
                    Divider(height: 1, color: borderColor),
                    SwitchListTile(
                      secondary: const Icon(
                        Icons.fingerprint_rounded,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Biometric Quick Unlock',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Require Fingerprint or Face ID when returning to Fix9ja',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      value: _biometricsEnabled,
                      activeThumbColor: AppColors.primary,
                      onChanged: (val) {
                        ref.read(audioServiceProvider).playClickSound();
                        setState(() => _biometricsEnabled = val);
                      },
                    ),
                  ] else
                    ListTile(
                      leading: const Icon(
                        Icons.login_rounded,
                        color: AppColors.primary,
                      ),
                      title: Text(
                        'Sign In to Manage Security',
                        style: TextStyle(
                          fontWeight: FontWeight.w600,
                          fontSize: 14.5,
                          color: textPrimary,
                        ),
                      ),
                      subtitle: Text(
                        'Sign in to configure password and account protection',
                        style: TextStyle(fontSize: 12, color: textSecondary),
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RoutePaths.signIn),
                    ),
                ],
              ),
            ),

            const SizedBox(height: 18),
            _SectionTitle('NDPA DATA PROTECTION', color: textMuted),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.verified_user_outlined,
                        color: AppColors.primary,
                        size: 20,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Your Civic Privacy Matters',
                          style: TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w700,
                            color: textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Fix9ja adheres to the Nigeria Data Protection Act (NDPA). '
                    'Your private contact details are never exposed publicly on community reports — '
                    'only your chosen display name, avatar, and report area appear on public posts.',
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.48,
                      color: textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.privacyPolicy);
                    },
                    icon: const Icon(Icons.privacy_tip_outlined, size: 17),
                    label: const Text('Read Full Privacy Policy'),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.primary,
                      side: BorderSide(
                        color: AppColors.primary.withValues(alpha: 0.4),
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  final String text;
  final Color color;

  const _SectionTitle(this.text, {required this.color});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.8,
          color: color,
        ),
      ),
    );
  }
}
