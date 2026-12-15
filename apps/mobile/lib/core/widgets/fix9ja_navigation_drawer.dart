import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';
import '../routing/app_router.dart';
import '../routing/route_paths.dart';
import '../services/audio_service_provider.dart';
import '../services/whatsapp_contact_service.dart';
import '../theme/theme_provider.dart';
import 'fix9ja_avatar.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/notifications/presentation/controllers/notifications_controller.dart';
import '../../features/reports/presentation/controllers/reports_controller.dart';

/// Shared scaffold key for [AppShell] so tapping the hamburger icon inside any
/// tab opens the native Material [Drawer] with smooth animation & swipe-to-close.
final GlobalKey<ScaffoldState> fix9jaShellScaffoldKey =
    GlobalKey<ScaffoldState>(debugLabel: 'fix9ja_shell_scaffold');

/// Opens the Fix9ja navigation drawer cleanly from any screen.
/// Uses the native Material [ScaffoldState.openEndDrawer] whenever available
/// (for full swipe-to-close, scrim, and back-button handling) and falls back
/// to a slide-in drawer dialog if a screen is rendered outside [AppShell].
Future<void> openFix9jaNavigationDrawer(BuildContext context) async {
  final shellState = fix9jaShellScaffoldKey.currentState;
  if (shellState != null && shellState.mounted && shellState.hasEndDrawer) {
    shellState.openEndDrawer();
    return;
  }

  final nearestScaffold = Scaffold.maybeOf(context);
  if (nearestScaffold != null) {
    if (nearestScaffold.hasEndDrawer) {
      nearestScaffold.openEndDrawer();
      return;
    }
    if (nearestScaffold.hasDrawer) {
      nearestScaffold.openDrawer();
      return;
    }
  }

  // Fallback for standalone scaffolds (e.g. unit/widget test harnesses)
  await showGeneralDialog<void>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Close navigation menu',
    barrierColor: Colors.black.withValues(alpha: 0.45),
    transitionDuration: const Duration(milliseconds: 240),
    pageBuilder: (ctx, _, __) => const Align(
      alignment: Alignment.centerRight,
      child: Fix9jaNavigationDrawer(
        isDialogFallback: true,
      ),
    ),
    transitionBuilder: (ctx, animation, _, child) {
      final curved = CurvedAnimation(
        parent: animation,
        curve: Curves.easeOutCubic,
        reverseCurve: Curves.easeInCubic,
      );
      return SlideTransition(
        position: Tween<Offset>(
          begin: const Offset(1.0, 0.0),
          end: Offset.zero,
        ).animate(curved),
        child: child,
      );
    },
  );
}

/// Refined civic-tech Navigation Drawer for Fix9ja.
///
/// Features:
/// - Compact brand header (properly proportioned Fix9ja logo, brand name,
///   tagline, close button, and compact signed-in user strip with subtle profile action)
/// - Consistent Material rounded icons on every visible navigation row
/// - Only real working routes (Main, role-gated Operations, Activity, Support, Preferences, Account)
/// - Safe Sign Out lifecycle that captures providers BEFORE closing the drawer
class Fix9jaNavigationDrawer extends ConsumerWidget {
  final bool isDialogFallback;

  const Fix9jaNavigationDrawer({
    super.key,
    this.isDialogFallback = false,
  });

  void _closeDrawer(BuildContext context) {
    if (Navigator.of(context).canPop()) {
      Navigator.of(context).pop();
    }
  }

  void _navigateTo(
    BuildContext context,
    WidgetRef ref,
    String route, {
    bool useGo = false,
  }) {
    ref.read(audioServiceProvider).playClickSound();
    final router = GoRouter.maybeOf(context);
    _closeDrawer(context);
    if (router == null) return;
    if (useGo) {
      router.go(route);
    } else {
      router.push(route);
    }
  }

  void _showShareFix9jaSheet(BuildContext context, WidgetRef ref) {
    ref.read(audioServiceProvider).playClickSound();
    final rootCtx = Navigator.of(context, rootNavigator: true).context;
    _closeDrawer(context);

    const shareMessage =
        'Join me on Fix9ja — report community infrastructure issues and track real municipal repairs across Nigeria: ${AppConfig.webAppUrl}';

    showModalBottomSheet<void>(
      context: rootCtx,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) {
        final isDark = Theme.of(ctx).brightness == Brightness.dark;
        final textPrimary =
            isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
        final textSecondary =
            isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
        final border = isDark ? AppColors.borderDark : AppColors.borderLight;
        return Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 22),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(
                    color: border,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Container(
                    width: 38,
                    height: 38,
                    decoration: BoxDecoration(
                      color: AppColors.primary.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(
                      Icons.share_rounded,
                      color: AppColors.primary,
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Share Fix9ja',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: textPrimary,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Invite neighbors to report & track civic fixes',
                          style:
                              TextStyle(fontSize: 12.5, color: textSecondary),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.backgroundDark
                      : const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: border),
                ),
                child: const Text(
                  AppConfig.webAppUrl,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: AppColors.primary,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton.icon(
                  onPressed: () async {
                    await Clipboard.setData(
                      const ClipboardData(text: shareMessage),
                    );
                    if (!ctx.mounted) return;
                    Navigator.of(ctx).pop();
                    ScaffoldMessenger.of(rootCtx).showSnackBar(
                      const SnackBar(
                        content:
                            Text('Fix9ja invite link copied to clipboard!'),
                        backgroundColor: AppColors.primary,
                      ),
                    );
                  },
                  icon: const Icon(Icons.copy_rounded, size: 18),
                  label: const Text(
                    'Copy Invite Link',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  /// Captures all Riverpod notifiers and router BEFORE closing the drawer so
  /// tapping Sign Out inside the dialog NEVER accesses a disposed `WidgetRef`.
  void _confirmLogout(BuildContext context, WidgetRef ref) {
    ref.read(audioServiceProvider).playClickSound();
    final authNotifier = ref.read(authNotifierProvider.notifier);
    final notificationsNotifier = ref.read(notificationsProvider.notifier);
    MyReportsNotifier? myReportsNotifier;
    try {
      myReportsNotifier = ref.read(myReportsProvider.notifier);
    } catch (_) {}
    final router = GoRouter.maybeOf(context);
    final rootCtx = Navigator.of(context, rootNavigator: true).context;

    _closeDrawer(context);

    showDialog<void>(
      context: rootCtx,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Row(
          children: [
            Icon(Icons.logout_rounded, color: AppColors.accentRed, size: 22),
            SizedBox(width: 10),
            Text(
              'Sign Out',
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
            ),
          ],
        ),
        content: const Text(
          'Are you sure you want to sign out of Fix9ja? Your reports and offline drafts remain safe.',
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
              await authNotifier.logout();
              // Reset account-scoped state cleanly without throwing if unmounted
              try {
                await notificationsNotifier.loadNotifications(silent: true);
              } catch (_) {}
              try {
                await myReportsNotifier?.loadMyReports(forceRefresh: true);
              } catch (_) {}
              final targetRouter = router ?? appRouter;
              try {
                targetRouter.go(RoutePaths.signIn);
              } catch (_) {}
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

    final screenWidth = MediaQuery.of(context).size.width;
    final drawerWidth = math.min(screenWidth * 0.84, 316.0);

    String currentLocation = '';
    try {
      currentLocation = GoRouterState.of(context).uri.path;
    } catch (_) {}

    final surface = isDark ? AppColors.surfaceDark : Colors.white;
    final headerBg = isDark ? const Color(0xFF0A2A1E) : const Color(0xFFF6FBF8);
    final border = isDark ? AppColors.borderDark : const Color(0xFFE5ECE8);
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;
    final brandTitleColor = isDark ? Colors.white : const Color(0xFF064E3B);
    final taglineColor =
        isDark ? const Color(0xFFA7F3D0) : const Color(0xFF3F6254);

    final drawerBody = Drawer(
      width: drawerWidth,
      backgroundColor: surface,
      surfaceTintColor: Colors.transparent,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.horizontal(left: Radius.circular(18)),
      ),
      child: Column(
        children: [
          // 1. Compact Civic Brand + Signed-in Identity Header
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: headerBg,
              border: Border(bottom: BorderSide(color: border, width: 1)),
            ),
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Brand Row: Proportional Logo + Brand Name + Tagline + Close
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Container(
                          width: 34,
                          height: 34,
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: isDark
                                ? Colors.white.withValues(alpha: 0.10)
                                : Colors.white,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white.withValues(alpha: 0.16)
                                  : const Color(0xFFD5E6DC),
                            ),
                          ),
                          child: Image.asset(
                            isDark
                                ? 'assets/images/fix9ja_dark_icon.png'
                                : 'assets/images/fix9ja_icon.png',
                            fit: BoxFit.contain,
                            semanticLabel: 'Fix9ja Logo',
                            errorBuilder: (_, __, ___) => const Icon(
                              Icons.campaign_rounded,
                              color: AppColors.primary,
                              size: 20,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'Fix9ja',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: brandTitleColor,
                                  fontSize: 16.5,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: -0.25,
                                  height: 1.15,
                                ),
                              ),
                              const SizedBox(height: 1),
                              Text(
                                'Building better communities together.',
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  color: taglineColor,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w500,
                                  height: 1.25,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Close menu',
                          icon: Icon(
                            Icons.close_rounded,
                            color: textSecondary,
                            size: 20,
                          ),
                          constraints: const BoxConstraints(
                            minWidth: 40,
                            minHeight: 40,
                          ),
                          onPressed: () {
                            ref.read(audioServiceProvider).playClickSound();
                            _closeDrawer(context);
                          },
                        ),
                      ],
                    ),

                    // Compact Signed-in Account Row (subtle profile-view action)
                    if (user != null) ...[
                      const SizedBox(height: 10),
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: Material(
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.06)
                              : Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          child: InkWell(
                            borderRadius: BorderRadius.circular(12),
                            onTap: () => _navigateTo(
                              context,
                              ref,
                              RoutePaths.profile,
                              useGo: true,
                            ),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: border),
                              ),
                              child: Row(
                                children: [
                                  Fix9jaAvatar(
                                    avatar: user.avatar,
                                    name: user.name,
                                    radius: 17,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          (user.name != null &&
                                                  user.name!.trim().isNotEmpty)
                                              ? user.name!.trim()
                                              : user.email.split('@').first,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w700,
                                            color: textPrimary,
                                            height: 1.2,
                                          ),
                                        ),
                                        const SizedBox(height: 1),
                                        Text(
                                          user.email,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 11,
                                            color: textSecondary,
                                            height: 1.2,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Tooltip(
                                    message: 'View profile',
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Text(
                                          'Profile',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                            color: isDark
                                                ? const Color(0xFF34D399)
                                                : AppColors.primary,
                                          ),
                                        ),
                                        Icon(
                                          Icons.chevron_right_rounded,
                                          size: 16,
                                          color: isDark
                                              ? const Color(0xFF34D399)
                                              : AppColors.primary,
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),

          // 2. Scrollable Structured Navigation Sections
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(12, 10, 12, 14),
              children: [
                // 1. MAIN
                const _DrawerSectionHeading('MAIN'),
                _DrawerNavItem(
                  icon: Icons.home_rounded,
                  label: 'Home',
                  isSelected: currentLocation == RoutePaths.feed,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.feed,
                    useGo: true,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.explore_rounded,
                  label: 'Explore',
                  isSelected: currentLocation == RoutePaths.explore,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.explore,
                    useGo: true,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.add_a_photo_rounded,
                  label: 'Report an Issue',
                  isSelected: currentLocation == RoutePaths.createReport,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.createReport,
                    useGo: true,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.assignment_rounded,
                  label: 'My Reports',
                  isSelected: currentLocation == RoutePaths.myReports,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.myReports,
                    useGo: true,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.map_rounded,
                  label: 'Community Map',
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.explore,
                    useGo: true,
                  ),
                ),

                // ROLE-GATED OPERATIONS (Staff / Admin only)
                if (user != null && user.isStaffRole) ...[
                  _DrawerDivider(color: border),
                  _DrawerSectionHeading(
                    user.isAdminRole ? 'ADMIN OPERATIONS' : 'STAFF OPERATIONS',
                  ),
                  _DrawerNavItem(
                    icon: Icons.admin_panel_settings_rounded,
                    iconColor: const Color(0xFFD97706),
                    label: 'Staff Operations Queue',
                    isSelected: currentLocation == RoutePaths.staffQueue,
                    onTap: () => _navigateTo(
                      context,
                      ref,
                      RoutePaths.staffQueue,
                    ),
                  ),
                ],

                // 2. ACTIVITY
                _DrawerDivider(color: border),
                const _DrawerSectionHeading('ACTIVITY'),
                _DrawerNavItem(
                  icon: Icons.notifications_rounded,
                  label: 'Notifications',
                  badgeCount: notifState.unreadCount,
                  isSelected: currentLocation == RoutePaths.notifications,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.notifications,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.person_rounded,
                  label: 'My Profile',
                  isSelected: currentLocation == RoutePaths.profile,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.profile,
                    useGo: true,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.manage_accounts_rounded,
                  label: 'Edit Profile',
                  isSelected: currentLocation == RoutePaths.editProfile,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    user != null ? RoutePaths.editProfile : RoutePaths.signIn,
                  ),
                ),

                // 3. SUPPORT
                _DrawerDivider(color: border),
                const _DrawerSectionHeading('SUPPORT'),
                _DrawerNavItem(
                  icon: Icons.email_rounded,
                  label: 'Email / Contact',
                  isSelected: currentLocation == RoutePaths.contactSupport,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.contactSupport,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.chat_bubble_rounded,
                  iconColor: const Color(0xFF16A34A),
                  label: 'WhatsApp Support Desk',
                  onTap: () {
                    ref.read(audioServiceProvider).playClickSound();
                    final rootCtx =
                        Navigator.of(context, rootNavigator: true).context;
                    _closeDrawer(context);
                    WhatsAppContactService.openFix9jaWhatsAppSupport(rootCtx);
                  },
                ),
                _DrawerNavItem(
                  icon: Icons.help_outline_rounded,
                  label: 'Help Center',
                  isSelected: currentLocation == RoutePaths.helpCenter,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.helpCenter,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.quiz_rounded,
                  label: 'FAQs',
                  isSelected: currentLocation == RoutePaths.faq,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.faq,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.info_outline_rounded,
                  label: 'About Fix9ja',
                  isSelected: currentLocation == RoutePaths.about,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.about,
                  ),
                ),

                // 4. PREFERENCES
                _DrawerDivider(color: border),
                const _DrawerSectionHeading('PREFERENCES'),
                _DrawerNavItem(
                  icon: Icons.settings_rounded,
                  label: 'Settings',
                  isSelected: currentLocation == RoutePaths.settings,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.settings,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.privacy_tip_rounded,
                  label: 'Privacy & Security',
                  isSelected: currentLocation == RoutePaths.privacySecurity,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.privacySecurity,
                  ),
                ),
                // Compact Inline Theme Selector
                Padding(
                  padding: const EdgeInsets.fromLTRB(10, 6, 10, 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          SizedBox(
                            width: 24,
                            child: Center(
                              child: Icon(
                                isDark
                                    ? Icons.dark_mode_rounded
                                    : Icons.light_mode_rounded,
                                size: 20,
                                color: isDark
                                    ? const Color(0xFF34D399)
                                    : AppColors.primary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              'Appearance',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: textPrimary,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      SizedBox(
                        width: double.infinity,
                        child: SegmentedButton<ThemeMode>(
                          showSelectedIcon: false,
                          style: ButtonStyle(
                            visualDensity: VisualDensity.compact,
                            padding: const WidgetStatePropertyAll(
                              EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                            ),
                            shape: WidgetStatePropertyAll(
                              RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                          ),
                          segments: const [
                            ButtonSegment<ThemeMode>(
                              value: ThemeMode.light,
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  'Light',
                                  maxLines: 1,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ),
                            ButtonSegment<ThemeMode>(
                              value: ThemeMode.system,
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  'System',
                                  maxLines: 1,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                            ),
                            ButtonSegment<ThemeMode>(
                              value: ThemeMode.dark,
                              label: FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  'Dark',
                                  maxLines: 1,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w600,
                                  ),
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
                _DrawerNavItem(
                  icon: Icons.policy_rounded,
                  label: 'Privacy Policy',
                  isSelected: currentLocation == RoutePaths.privacyPolicy,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.privacyPolicy,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.description_rounded,
                  label: 'Terms & Conditions',
                  isSelected: currentLocation == RoutePaths.terms,
                  onTap: () => _navigateTo(
                    context,
                    ref,
                    RoutePaths.terms,
                  ),
                ),
                _DrawerNavItem(
                  icon: Icons.share_rounded,
                  label: 'Share Fix9ja',
                  onTap: () => _showShareFix9jaSheet(context, ref),
                ),
              ],
            ),
          ),

          // 3. ACCOUNT — Pinned Footer with SafeArea
          Container(
            decoration: BoxDecoration(
              color: surface,
              border: Border(top: BorderSide(color: border, width: 1)),
            ),
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (user != null)
                      _DrawerNavItem(
                        icon: Icons.logout_rounded,
                        iconColor: AppColors.accentRed,
                        labelColor: AppColors.accentRed,
                        label: 'Sign Out',
                        showChevron: false,
                        backgroundColor:
                            AppColors.accentRed.withValues(alpha: 0.08),
                        onTap: () => _confirmLogout(context, ref),
                      )
                    else
                      ElevatedButton.icon(
                        onPressed: () => _navigateTo(
                          context,
                          ref,
                          RoutePaths.signIn,
                        ),
                        icon: const Icon(Icons.login_rounded, size: 18),
                        label: const Text(
                          'Sign In / Create Account',
                          style: TextStyle(fontWeight: FontWeight.w700),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                      ),
                    const SizedBox(height: 6),
                    Text(
                      'Fix9ja v${AppConfig.appVersion}',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        color: textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );

    if (isDialogFallback) {
      return GestureDetector(
        onHorizontalDragEnd: (details) {
          if ((details.primaryVelocity ?? 0) > 250) {
            _closeDrawer(context);
          }
        },
        child: drawerBody,
      );
    }
    return drawerBody;
  }
}

class _DrawerSectionHeading extends StatelessWidget {
  final String title;

  const _DrawerSectionHeading(this.title);

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.fromLTRB(10, 6, 10, 4),
      child: Text(
        title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.9,
          color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight,
        ),
      ),
    );
  }
}

class _DrawerDivider extends StatelessWidget {
  final Color color;

  const _DrawerDivider({required this.color});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 6),
      child: Divider(height: 1, thickness: 1, color: color),
    );
  }
}

class _DrawerNavItem extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color? iconColor;
  final Color? labelColor;
  final Color? backgroundColor;
  final int badgeCount;
  final bool isSelected;
  final bool showChevron;
  final VoidCallback onTap;

  const _DrawerNavItem({
    required this.icon,
    required this.label,
    this.iconColor,
    this.labelColor,
    this.backgroundColor,
    this.badgeCount = 0,
    this.isSelected = false,
    this.showChevron = true,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final defaultText =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final defaultIcon =
        isDark ? AppColors.textSecondaryDark : const Color(0xFF4B5563);
    final activeBg = isDark
        ? AppColors.primary.withValues(alpha: 0.18)
        : const Color(0xFFECFDF5);
    final activeColor = isDark ? const Color(0xFF34D399) : AppColors.primary;

    final effectiveIconColor =
        isSelected ? activeColor : (iconColor ?? defaultIcon);
    final effectiveLabelColor =
        isSelected ? activeColor : (labelColor ?? defaultText);
    final effectiveBg =
        isSelected ? activeBg : (backgroundColor ?? Colors.transparent);

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 1.5),
      child: Semantics(
        button: true,
        selected: isSelected,
        label: label,
        child: Material(
          color: effectiveBg,
          borderRadius: BorderRadius.circular(10),
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 44),
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                child: Row(
                  children: [
                    // Fixed-width leading slot ensures perfect vertical icon alignment
                    SizedBox(
                      width: 24,
                      child: Center(
                        child: Icon(
                          icon,
                          size: 20,
                          color: effectiveIconColor,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight:
                              isSelected ? FontWeight.w700 : FontWeight.w600,
                          color: effectiveLabelColor,
                          height: 1.25,
                        ),
                      ),
                    ),
                    if (badgeCount > 0) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.accentRed,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          badgeCount > 99 ? '99+' : '$badgeCount',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ] else if (showChevron) ...[
                      const SizedBox(width: 6),
                      Icon(
                        Icons.chevron_right_rounded,
                        size: 18,
                        color: isDark
                            ? AppColors.textMutedDark
                            : AppColors.textMutedLight,
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
