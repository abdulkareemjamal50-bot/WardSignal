import 'package:flutter/material.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';

enum Fix9jaButtonVariant {
  primary,
  secondary,
  outline,
  danger,
  ghost,
}

class Fix9jaButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final Fix9jaButtonVariant variant;
  final bool isLoading;
  final Widget? icon;
  final double? width;
  final double height;
  final EdgeInsetsGeometry? padding;

  const Fix9jaButton({
    super.key,
    required this.label,
    this.onPressed,
    this.variant = Fix9jaButtonVariant.primary,
    this.isLoading = false,
    this.icon,
    this.width,
    this.height = 50.0,
    this.padding,
  });

  @override
  Widget build(BuildContext context) {
    Color bg;
    Color fg;
    BorderSide border = BorderSide.none;

    switch (variant) {
      case Fix9jaButtonVariant.primary:
        bg = AppColors.primary;
        fg = Colors.white;
        break;
      case Fix9jaButtonVariant.secondary:
        bg = AppColors.primarySoft;
        fg = AppColors.primary;
        break;
      case Fix9jaButtonVariant.outline:
        bg = Colors.transparent;
        fg = AppColors.primary;
        border = const BorderSide(color: AppColors.primary, width: 1.5);
        break;
      case Fix9jaButtonVariant.danger:
        bg = AppColors.accentRed;
        fg = Colors.white;
        break;
      case Fix9jaButtonVariant.ghost:
        bg = Colors.transparent;
        fg = AppColors.textPrimaryLight;
        break;
    }

    final child = isLoading
        ? SizedBox(
            height: 20,
            width: 20,
            child: CircularProgressIndicator(
              strokeWidth: 2.2,
              valueColor: AlwaysStoppedAnimation<Color>(fg),
            ),
          )
        : Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (icon != null) ...[
                icon!,
                const SizedBox(width: 6),
              ],
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w600,
                    color: fg,
                    letterSpacing: 0.1,
                  ),
                ),
              ),
            ],
          );

    return SizedBox(
      width: width ?? double.infinity,
      height: height,
      child: ElevatedButton(
        onPressed: isLoading ? null : onPressed,
        style: ElevatedButton.styleFrom(
          backgroundColor: bg,
          foregroundColor: fg,
          elevation: 0,
          shadowColor: Colors.transparent,
          side: border,
          padding: padding ?? const EdgeInsets.symmetric(horizontal: 16),
          shape: const RoundedRectangleBorder(
            borderRadius: AppRadius.radiusMd,
          ),
          disabledBackgroundColor: bg.withValues(alpha: 0.5),
        ),
        child: child,
      ),
    );
  }
}
