import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_navigation_drawer.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';

class AppShell extends ConsumerWidget {
  final StatefulNavigationShell navigationShell;

  const AppShell({
    super.key,
    required this.navigationShell,
  });

  void _onTap(BuildContext context, WidgetRef ref, int index) {
    ref.read(audioServiceProvider).playClickSound();
    navigationShell.goBranch(
      index,
      initialLocation: index == navigationShell.currentIndex,
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final currentIndex = navigationShell.currentIndex;
    final auth = ref.watch(authNotifierProvider);
    final user = auth.user;

    return Scaffold(
      key: fix9jaShellScaffoldKey,
      endDrawer: const Fix9jaNavigationDrawer(),
      endDrawerEnableOpenDragGesture: true,
      body: navigationShell,
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
          border: Border(
            top: BorderSide(
              color: isDark ? AppColors.borderDark : AppColors.borderLight,
              width: 1,
            ),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, -2),
            ),
          ],
        ),
        child: SafeArea(
          child: SizedBox(
            height: 64,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                Expanded(
                  child: _NavBarItem(
                    icon: Icons.home_rounded,
                    unselectedIcon: Icons.home_outlined,
                    label: 'Feed',
                    isSelected: currentIndex == 0,
                    onTap: () => _onTap(context, ref, 0),
                  ),
                ),
                Expanded(
                  child: _NavBarItem(
                    icon: Icons.map_rounded,
                    unselectedIcon: Icons.map_outlined,
                    label: 'Explore',
                    isSelected: currentIndex == 1,
                    onTap: () => _onTap(context, ref, 1),
                  ),
                ),
                // Center Create Report Primary CTA (+)
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => _onTap(context, ref, 2),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                    child: Container(
                      width: 50,
                      height: 50,
                      decoration: BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.primary.withValues(alpha: 0.38),
                            blurRadius: 12,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: const Icon(
                        Icons.add_rounded,
                        color: Colors.white,
                        size: 30,
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: _NavBarItem(
                    icon: Icons.assignment_rounded,
                    unselectedIcon: Icons.assignment_outlined,
                    label: 'My Reports',
                    isSelected: currentIndex == 3,
                    onTap: () => _onTap(context, ref, 3),
                  ),
                ),
                Expanded(
                  child: _NavBarItem(
                    icon: Icons.person_rounded,
                    unselectedIcon: Icons.person_outline_rounded,
                    label: 'Profile',
                    isSelected: currentIndex == 4,
                    customAvatar: user?.avatar != null && user!.avatar!.isNotEmpty
                        ? Fix9jaAvatar(avatar: user.avatar, name: user.name, radius: 11)
                        : null,
                    onTap: () => _onTap(context, ref, 4),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NavBarItem extends StatelessWidget {
  final IconData icon;
  final IconData unselectedIcon;
  final String label;
  final bool isSelected;
  final Widget? customAvatar;
  final VoidCallback onTap;

  const _NavBarItem({
    required this.icon,
    required this.unselectedIcon,
    required this.label,
    required this.isSelected,
    this.customAvatar,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final color = isSelected
        ? AppColors.primary
        : (isDark ? AppColors.textMutedDark : AppColors.textSecondaryLight);

    Widget iconWidget;
    if (customAvatar != null) {
      iconWidget = Container(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(
            color: isSelected ? AppColors.primary : Colors.transparent,
            width: 1.5,
          ),
        ),
        child: customAvatar,
      );
    } else {
      iconWidget = Icon(
        isSelected ? icon : unselectedIcon,
        color: color,
        size: 22,
      );
    }

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            iconWidget,
            const SizedBox(height: 2),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: color,
                  fontSize: 10.5,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
