import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../constants/app_colors.dart';
import '../routing/route_paths.dart';
import '../services/audio_service_provider.dart';
import 'fix9ja_account_menu_sheet.dart';
import 'fix9ja_avatar.dart';
import 'fix9ja_global_search_sheet.dart';
import '../../features/auth/presentation/controllers/auth_controller.dart';
import '../../features/notifications/presentation/controllers/notifications_controller.dart';

/// Clean, compact, production-grade global top navbar shared across Fix9ja's
/// primary navigation screens.
///
/// Hierarchy:
/// - LEFT: Compact Fix9ja mark + brand wordmark (Feed) or concise page title.
/// - RIGHT: Strictly 3 lightweight global actions:
///   1. Global Search (real backend-backed search sheet)
///   2. Notifications (live unread count badge -> existing NotificationsScreen)
///   3. Profile / Account Menu (compact avatar -> Account & quick navigation sheet)
class Fix9jaTopNavbar extends ConsumerWidget implements PreferredSizeWidget {
  final String? title;
  final bool isFeed;
  final bool showLiveIndicator;
  final PreferredSizeWidget? bottom;

  const Fix9jaTopNavbar({
    super.key,
    this.title,
    this.isFeed = false,
    this.showLiveIndicator = false,
    this.bottom,
  });

  static const double _toolbarHeight = 56.0;

  @override
  Size get preferredSize => Size.fromHeight(
        _toolbarHeight + (bottom?.preferredSize.height ?? 0.0) + 1.0,
      );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;
    final unreadCount = ref.watch(
      notificationsProvider.select((s) => s.unreadCount),
    );

    final bgColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final iconColor =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final brandTextColor =
        isDark ? const Color(0xFF34D399) : AppColors.primary;

    return AppBar(
      automaticallyImplyLeading: false,
      toolbarHeight: _toolbarHeight,
      elevation: 0,
      scrolledUnderElevation: 0.5,
      surfaceTintColor: Colors.transparent,
      backgroundColor: bgColor,
      titleSpacing: 16,
      bottom: bottom != null
          ? PreferredSize(
              preferredSize: Size.fromHeight(bottom!.preferredSize.height + 1.0),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  bottom!,
                  Divider(height: 1, thickness: 1, color: borderColor),
                ],
              ),
            )
          : PreferredSize(
              preferredSize: const Size.fromHeight(1.0),
              child: Divider(height: 1, thickness: 1, color: borderColor),
            ),
      title: Row(
        children: [
          // Compact Fix9ja logo mark (never oversized)
          Image.asset(
            'assets/images/fix9ja_icon.png',
            width: 28,
            height: 28,
            fit: BoxFit.contain,
            semanticLabel: 'Fix9ja',
            errorBuilder: (_, __, ___) => const Icon(
              Icons.campaign_rounded,
              color: AppColors.primary,
              size: 24,
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: Text(
                    isFeed ? 'Fix9ja' : (title ?? 'Fix9ja'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: isFeed ? 19 : 17.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.35,
                      color: isFeed ? brandTextColor : iconColor,
                    ),
                  ),
                ),
                if (showLiveIndicator) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 7,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFDC2626),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Text(
                      'LIVE',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                        letterSpacing: 0.4,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
      actions: [
        // 1. Global Search Action
        IconButton(
          tooltip: 'Search reports',
          icon: Icon(Icons.search_rounded, size: 22, color: iconColor),
          constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
          onPressed: () {
            ref.read(audioServiceProvider).playClickSound();
            openFix9jaGlobalSearch(context);
          },
        ),

        // 2. Notifications Action with Live Unread Badge
        Semantics(
          button: true,
          label: unreadCount > 0
              ? 'Notifications, $unreadCount unread'
              : 'Notifications',
          child: Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.center,
            children: [
              IconButton(
                tooltip: 'Notifications',
                icon: Icon(
                  Icons.notifications_none_rounded,
                  size: 22,
                  color: iconColor,
                ),
                constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
                onPressed: () {
                  ref.read(audioServiceProvider).playClickSound();
                  context.push(RoutePaths.notifications);
                },
              ),
              if (unreadCount > 0)
                Positioned(
                  top: 7,
                  right: 6,
                  child: IgnorePointer(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 4.5,
                        vertical: 1.5,
                      ),
                      constraints: const BoxConstraints(
                        minWidth: 16,
                        minHeight: 16,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.accentRed,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: bgColor, width: 1.5),
                      ),
                      child: Text(
                        unreadCount > 9 ? '9+' : '$unreadCount',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          height: 1.1,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),

        // 3. Compact Profile / Account Menu Button
        Padding(
          padding: const EdgeInsets.only(left: 2, right: 12),
          child: Tooltip(
            message: user != null
                ? 'Account menu (${user.name ?? user.email})'
                : 'Account menu',
            child: Semantics(
              button: true,
              label: 'Account menu',
              child: InkWell(
                borderRadius: BorderRadius.circular(22),
                onTap: () {
                  ref.read(audioServiceProvider).playClickSound();
                  showFix9jaAccountMenuSheet(context);
                },
                child: SizedBox(
                  width: 44,
                  height: 44,
                  child: Center(
                    child: Container(
                      padding: const EdgeInsets.all(1.5),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: user != null
                              ? AppColors.primary.withValues(alpha: 0.45)
                              : borderColor,
                          width: 1.4,
                        ),
                      ),
                      child: Fix9jaAvatar(
                        avatar: user?.avatar,
                        name: user?.name ?? 'Guest',
                        radius: 14,
                        showVerifiedBadge: false,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
