import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../constants/app_colors.dart';

/// Displays a clean, high-visibility Pop-Up Dialog for errors, incorrect password,
/// validation alerts, or success confirmations across the mobile app.
Future<void> showFix9jaFeedbackPopup(
  BuildContext context, {
  required String title,
  required String message,
  bool isError = true,
  String buttonLabel = 'OK',
  VoidCallback? onConfirm,
}) async {
  if (!context.mounted) return;
  HapticFeedback.mediumImpact();

  final accent = isError ? const Color(0xFFDC2626) : AppColors.primary;
  final softBg = isError ? const Color(0xFFFEF2F2) : const Color(0xFFECFDF5);
  final borderCol = isError ? const Color(0xFFFECACA) : const Color(0xFFA7F3D0);

  await showDialog(
    context: context,
    barrierDismissible: true,
    builder: (ctx) => Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      backgroundColor: AppColors.surfaceLight,
      surfaceTintColor: Colors.transparent,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                color: softBg,
                shape: BoxShape.circle,
                border: Border.all(color: borderCol, width: 2),
              ),
              child: Icon(
                isError ? Icons.error_outline_rounded : Icons.check_circle_rounded,
                color: accent,
                size: 32,
              ),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimaryLight,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13.5,
                color: AppColors.textSecondaryLight,
                height: 1.45,
              ),
            ),
            const SizedBox(height: 22),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: accent,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  elevation: 0,
                ),
                onPressed: () {
                  Navigator.pop(ctx);
                  onConfirm?.call();
                },
                child: Text(
                  buttonLabel,
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

OverlayEntry? _activeNotificationOverlay;
Timer? _activeNotificationTimer;

/// Slides down a realistic Android/iOS Phone Heads-Up Notification Banner from the top of the screen
/// whenever a new notification occurs in the Fix9ja app.
void showPhoneTopNotificationBanner(
  BuildContext context, {
  required String title,
  required String message,
  String tag = 'FIX9JA CIVIC ALERT • now',
  VoidCallback? onTap,
}) {
  if (!context.mounted) return;
  final overlay = Overlay.maybeOf(context);
  if (overlay == null) return;

  _activeNotificationTimer?.cancel();
  _activeNotificationOverlay?.remove();
  _activeNotificationOverlay = null;

  HapticFeedback.heavyImpact();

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
  State<_TopPhoneNotificationBannerWidget> createState() => _TopPhoneNotificationBannerWidgetState();
}

class _TopPhoneNotificationBannerWidgetState extends State<_TopPhoneNotificationBannerWidget>
    with SingleTickerProviderStateMixin {
  late final AnimationController _animController;
  late final Animation<Offset> _slideAnim;

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 320),
    );
    _slideAnim = Tween<Offset>(
      begin: const Offset(0, -1.2),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: _animController, curve: Curves.easeOutBack));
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
        child: Material(
          color: Colors.transparent,
          child: GestureDetector(
            onTap: widget.onTap,
            onVerticalDragEnd: (_) => widget.onDismiss(),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: const Color(0xFF0F172A).withValues(alpha: 0.96),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: const Color(0xFF10B981).withValues(alpha: 0.45), width: 1.2),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.32),
                    blurRadius: 20,
                    offset: const Offset(0, 8),
                  ),
                ],
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    padding: const EdgeInsets.all(5),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceLight,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Image.asset(
                      'assets/images/fix9ja_icon.png',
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
                              width: 6,
                              height: 6,
                              decoration: const BoxDecoration(
                                color: Color(0xFF10B981),
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 5),
                            Expanded(
                              child: Text(
                                widget.tag,
                                style: const TextStyle(
                                  color: Color(0xFF6EE7B7),
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: 0.6,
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
                            fontSize: 13.5,
                            fontWeight: FontWeight.w800,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          widget.message,
                          style: const TextStyle(
                            color: Color(0xFFCBD5E1),
                            fontSize: 12,
                            height: 1.3,
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  InkWell(
                    onTap: widget.onDismiss,
                    child: const Padding(
                      padding: EdgeInsets.all(4),
                      child: Icon(Icons.close_rounded, color: Colors.white54, size: 18),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}