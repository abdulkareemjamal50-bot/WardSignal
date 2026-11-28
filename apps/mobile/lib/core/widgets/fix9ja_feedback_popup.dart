import 'dart:async';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../constants/app_colors.dart';

/// Displays an advanced, iOS/Instagram-grade Modal Pop-Up Dialog for errors,
/// authentication alerts, validation warnings, or success confirmations.
/// Fully adapts to Light & Dark Mode with spring scale animation and haptic feedback.
Future<void> showFix9jaFeedbackPopup(
  BuildContext context, {
  required String title,
  required String message,
  bool isError = true,
  String buttonLabel = 'OK',
  VoidCallback? onConfirm,
}) async {
  if (!context.mounted) return;
  if (isError) {
    HapticFeedback.heavyImpact();
  } else {
    HapticFeedback.mediumImpact();
  }

  await showGeneralDialog(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Dismiss',
    barrierColor: Colors.black.withValues(alpha: 0.58),
    transitionDuration: const Duration(milliseconds: 280),
    pageBuilder: (ctx, anim1, anim2) {
      return const SizedBox.shrink();
    },
    transitionBuilder: (ctx, anim1, anim2, _) {
      final isDark = Theme.of(ctx).brightness == Brightness.dark || AppColors.isDarkMode;
      final curved = CurvedAnimation(parent: anim1, curve: Curves.easeOutBack);

      final accent = isError ? const Color(0xFFEF4444) : const Color(0xFF10B981);
      final deepAccent = isError ? const Color(0xFFDC2626) : AppColors.primary;
      final cardBg = isDark ? const Color(0xFF13221B) : Colors.white;
      final cardBorder = isDark
          ? (isError ? const Color(0xFF7F1D1D) : const Color(0xFF065F46))
          : (isError ? const Color(0xFFFECACA) : const Color(0xFFA7F3D0));
      final iconRingBg = isDark
          ? (isError
              ? const Color(0xFFEF4444).withValues(alpha: 0.16)
              : const Color(0xFF10B981).withValues(alpha: 0.16))
          : (isError ? const Color(0xFFFEF2F2) : const Color(0xFFECFDF5));
      final titleCol = isDark ? const Color(0xFFF8FAFC) : const Color(0xFF0F172A);
      final msgCol = isDark ? const Color(0xFFCBD5E1) : const Color(0xFF475569);

      return ScaleTransition(
        scale: Tween<double>(begin: 0.86, end: 1.0).animate(curved),
        child: FadeTransition(
          opacity: anim1,
          child: Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 28),
              child: Material(
                color: Colors.transparent,
                child: Container(
                  constraints: const BoxConstraints(maxWidth: 370),
                  decoration: BoxDecoration(
                    color: cardBg,
                    borderRadius: BorderRadius.circular(28),
                    border: Border.all(color: cardBorder, width: 1.4),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: isDark ? 0.55 : 0.18),
                        blurRadius: 32,
                        offset: const Offset(0, 14),
                      ),
                      BoxShadow(
                        color: accent.withValues(alpha: 0.14),
                        blurRadius: 24,
                        spreadRadius: 1,
                      ),
                    ],
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Top Gradient Accent Strip
                      Container(
                        height: 5,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: isError
                                ? const [Color(0xFFEF4444), Color(0xFFF97316), Color(0xFFDC2626)]
                                : const [Color(0xFF008751), Color(0xFF10B981), Color(0xFF059669)],
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(24, 24, 24, 22),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // Glowing 3D Icon Medallion
                            Container(
                              width: 68,
                              height: 68,
                              decoration: BoxDecoration(
                                color: iconRingBg,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: accent.withValues(alpha: 0.35),
                                  width: 2,
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: accent.withValues(alpha: 0.2),
                                    blurRadius: 18,
                                    offset: const Offset(0, 6),
                                  ),
                                ],
                              ),
                              child: Center(
                                child: Container(
                                  width: 46,
                                  height: 46,
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    gradient: LinearGradient(
                                      colors: isError
                                          ? const [Color(0xFFEF4444), Color(0xFFB91C1C)]
                                          : const [Color(0xFF10B981), Color(0xFF008751)],
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                    ),
                                  ),
                                  child: Icon(
                                    isError ? Icons.priority_high_rounded : Icons.check_rounded,
                                    color: Colors.white,
                                    size: 26,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 18),
                            // Status Pill Tag
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3.5),
                              decoration: BoxDecoration(
                                color: iconRingBg,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                isError ? 'ACTION REQUIRED' : 'VERIFIED SUCCESS',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.9,
                                  color: accent,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            Text(
                              title,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 19,
                                fontWeight: FontWeight.w800,
                                color: titleCol,
                                letterSpacing: -0.3,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              message,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontSize: 13.5,
                                color: msgCol,
                                height: 1.48,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const SizedBox(height: 24),
                            SizedBox(
                              width: double.infinity,
                              height: 48,
                              child: DecoratedBox(
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(16),
                                  gradient: LinearGradient(
                                    colors: isError
                                        ? const [Color(0xFFEF4444), Color(0xFFDC2626)]
                                        : const [Color(0xFF008751), Color(0xFF059669)],
                                  ),
                                  boxShadow: [
                                    BoxShadow(
                                      color: deepAccent.withValues(alpha: 0.32),
                                      blurRadius: 12,
                                      offset: const Offset(0, 4),
                                    ),
                                  ],
                                ),
                                child: ElevatedButton(
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: Colors.transparent,
                                    shadowColor: Colors.transparent,
                                    foregroundColor: Colors.white,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(16),
                                    ),
                                  ),
                                  onPressed: () {
                                    Navigator.of(ctx).pop();
                                    onConfirm?.call();
                                  },
                                  child: Text(
                                    buttonLabel,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 14.5,
                                      letterSpacing: 0.2,
                                    ),
                                  ),
                                ),
                              ),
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
        ),
      );
    },
  );
}

OverlayEntry? _activeNotificationOverlay;
Timer? _activeNotificationTimer;

/// Slides down an iOS Dynamic-Island / Android 14 Heads-Up Push Notification Banner
/// from the top of the phone screen whenever a live alert, reaction, comment, or status change occurs.
void showPhoneTopNotificationBanner(
  BuildContext context, {
  required String title,
  required String message,
  String tag = 'FIX9JA LIVE PUSH • NOW',
  VoidCallback? onTap,
}) {
  if (!context.mounted) return;
  final overlay = Overlay.maybeOf(context);
  if (overlay == null) return;

  _activeNotificationTimer?.cancel();
  _activeNotificationOverlay?.remove();
  _activeNotificationOverlay = null;

  HapticFeedback.mediumImpact();

  late OverlayEntry entry;
  entry = OverlayEntry(
    builder: (ctx) => _TopPhoneNotificationBannerWidget(
      title: title,
      message: message,
      tag: tag,
      onDismiss: () {
        _activeNotificationTimer?.cancel();
        if (_activeNotificationOverlay == entry) {
          entry.remove();
          _activeNotificationOverlay = null;
        }
      },
      onTap: () {
        _activeNotificationTimer?.cancel();
        if (_activeNotificationOverlay == entry) {
          entry.remove();
          _activeNotificationOverlay = null;
        }
        onTap?.call();
      },
    ),
  );

  _activeNotificationOverlay = entry;
  overlay.insert(entry);

  _activeNotificationTimer = Timer(const Duration(seconds: 5), () {
    if (_activeNotificationOverlay == entry) {
      entry.remove();
      _activeNotificationOverlay = null;
    }
  });
}

class _TopPhoneNotificationBannerWidget extends StatefulWidget {
  final String title;
  final String message;
  final String tag;
  final VoidCallback onDismiss;
  final VoidCallback onTap;

  const _TopPhoneNotificationBannerWidget({
    required this.title,
    required this.message,
    required this.tag,
    required this.onDismiss,
    required this.onTap,
  });

  @override
  State<_TopPhoneNotificationBannerWidget> createState() =>
      _TopPhoneNotificationBannerWidgetState();
}

class _TopPhoneNotificationBannerWidgetState
    extends State<_TopPhoneNotificationBannerWidget>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animController;
  late final Animation<Offset> _slideAnim;
  late final Animation<double> _scaleAnim;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 360),
    );
    _slideAnim = Tween<Offset>(
      begin: const Offset(0, -1.3),
      end: Offset.zero,
    ).animate(
      CurvedAnimation(parent: _animController, curve: Curves.easeOutBack),
    );
    _scaleAnim = Tween<double>(begin: 0.92, end: 1.0).animate(
      CurvedAnimation(parent: _animController, curve: Curves.easeOutCubic),
    );
    _animController.forward();
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.of(context).padding.top + 8;
    return Positioned(
      top: topPad,
      left: 12,
      right: 12,
      child: SlideTransition(
        position: _slideAnim,
        child: ScaleTransition(
          scale: _scaleAnim,
          child: Material(
            color: Colors.transparent,
            child: GestureDetector(
              onTap: widget.onTap,
              onVerticalDragEnd: (_) => widget.onDismiss(),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(22),
                child: BackdropFilter(
                  filter: ImageFilter.blur(sigmaX: 14, sigmaY: 14),
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        colors: [
                          const Color(0xFF0A1912).withValues(alpha: 0.96),
                          const Color(0xFF0F291E).withValues(alpha: 0.96),
                        ],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(
                        color: const Color(0xFF10B981).withValues(alpha: 0.48),
                        width: 1.2,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.38),
                          blurRadius: 24,
                          offset: const Offset(0, 10),
                        ),
                        BoxShadow(
                          color: const Color(0xFF008751).withValues(alpha: 0.22),
                          blurRadius: 18,
                          spreadRadius: 1,
                        ),
                      ],
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        // App Emblem Icon inside crisp white badge
                        Container(
                          width: 42,
                          height: 42,
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(13),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(0xFF10B981).withValues(alpha: 0.35),
                                blurRadius: 10,
                              ),
                            ],
                          ),
                          child: Image.asset(
                            'assets/images/fix9ja_splash_icon.png',
                            fit: BoxFit.contain,
                            errorBuilder: (_, __, ___) => const Icon(
                              Icons.notifications_active_rounded,
                              color: AppColors.primary,
                              size: 22,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    width: 7,
                                    height: 7,
                                    decoration: const BoxDecoration(
                                      color: Color(0xFF34D399),
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Expanded(
                                    child: Text(
                                      widget.tag,
                                      style: const TextStyle(
                                        color: Color(0xFF6EE7B7),
                                        fontSize: 10,
                                        fontWeight: FontWeight.w800,
                                        letterSpacing: 0.7,
                                      ),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(
                                widget.title,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: -0.2,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const SizedBox(height: 2),
                              Text(
                                widget.message,
                                style: const TextStyle(
                                  color: Color(0xFFD1FAE5),
                                  fontSize: 12,
                                  height: 1.32,
                                  fontWeight: FontWeight.w500,
                                ),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        InkWell(
                          onTap: widget.onDismiss,
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.all(5),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.1),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.close_rounded,
                              color: Colors.white70,
                              size: 16,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
