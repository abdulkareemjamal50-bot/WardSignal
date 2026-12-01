import 'package:flutter/material.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';

class Fix9jaStatusBadge extends StatelessWidget {
  final String status;

  const Fix9jaStatusBadge({
    super.key,
    required this.status,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark || AppColors.isDarkMode;
    Color bg;
    Color fg;
    Color dotColor;
    String label;

    final normalized = status.toUpperCase().replaceAll(' ', '_');

    switch (normalized) {
      case 'SUBMITTED':
      case 'PENDING':
        bg = isDark ? const Color(0xFFD97706).withValues(alpha: 0.18) : AppColors.accentAmberLight;
        fg = isDark ? const Color(0xFFFCD34D) : const Color(0xFFB45309);
        dotColor = isDark ? const Color(0xFFFBBF24) : AppColors.accentAmber;
        label = 'Submitted';
        break;
      case 'ACKNOWLEDGED':
        bg = isDark ? const Color(0xFF0284C7).withValues(alpha: 0.2) : const Color(0xFFE0F2FE);
        fg = isDark ? const Color(0xFF7DD3FC) : const Color(0xFF0369A1);
        dotColor = isDark ? const Color(0xFF38BDF8) : const Color(0xFF0284C7);
        label = 'Acknowledged';
        break;
      case 'INFO_REQUESTED':
        bg = isDark ? const Color(0xFF9333EA).withValues(alpha: 0.2) : const Color(0xFFF3E8FF);
        fg = isDark ? const Color(0xFFD8B4FE) : const Color(0xFF7E22CE);
        dotColor = isDark ? const Color(0xFFC084FC) : const Color(0xFF9333EA);
        label = 'Info Requested';
        break;
      case 'ASSIGNED':
        bg = isDark ? const Color(0xFF4F46E5).withValues(alpha: 0.22) : const Color(0xFFEEF2FF);
        fg = isDark ? const Color(0xFFA5B4FC) : const Color(0xFF4338CA);
        dotColor = isDark ? const Color(0xFF818CF8) : const Color(0xFF4F46E5);
        label = 'Assigned';
        break;
      case 'UNDER_REVIEW':
      case 'REVIEW':
        bg = isDark ? const Color(0xFF2563EB).withValues(alpha: 0.2) : AppColors.accentBlueLight;
        fg = isDark ? const Color(0xFF93C5FD) : const Color(0xFF1D4ED8);
        dotColor = isDark ? const Color(0xFF60A5FA) : AppColors.accentBlue;
        label = 'Under Review';
        break;
      case 'IN_PROGRESS':
      case 'WORK_UNDERWAY':
        bg = isDark ? const Color(0xFF10B981).withValues(alpha: 0.2) : AppColors.primarySoft;
        fg = isDark ? const Color(0xFF6EE7B7) : AppColors.primaryDark;
        dotColor = isDark ? const Color(0xFF34D399) : AppColors.primary;
        label = 'Work Underway';
        break;
      case 'RESOLVED':
      case 'FIXED':
      case 'FIXED_AND_VERIFIED':
        bg = isDark ? const Color(0xFF059669).withValues(alpha: 0.24) : const Color(0xFFD1FAE5);
        fg = isDark ? const Color(0xFF6EE7B7) : const Color(0xFF065F46);
        dotColor = isDark ? const Color(0xFF34D399) : AppColors.statusResolved;
        label = 'Fixed & Verified';
        break;
      case 'CLOSED':
        bg = isDark ? AppColors.surfaceMutedDark : AppColors.surfaceMutedLight;
        fg = isDark ? const Color(0xFFCBD5E1) : const Color(0xFF4B5563);
        dotColor = const Color(0xFF9CA3AF);
        label = 'Closed';
        break;
      case 'REJECTED':
        bg = isDark ? const Color(0xFFEF4444).withValues(alpha: 0.2) : const Color(0xFFFEE2E2);
        fg = isDark ? const Color(0xFFFCA5A5) : const Color(0xFFB91C1C);
        dotColor = const Color(0xFFEF4444);
        label = 'Rejected';
        break;
      case 'REOPENED':
        bg = isDark ? const Color(0xFFF97316).withValues(alpha: 0.2) : const Color(0xFFFFEDD5);
        fg = isDark ? const Color(0xFFFDBA74) : const Color(0xFFC2410C);
        dotColor = const Color(0xFFF97316);
        label = 'Reopened';
        break;
      default:
        bg = isDark ? const Color(0xFF10B981).withValues(alpha: 0.2) : AppColors.primarySoft;
        fg = isDark ? const Color(0xFF6EE7B7) : AppColors.primary;
        dotColor = isDark ? const Color(0xFF34D399) : AppColors.primary;
        label = status;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8.5, vertical: 3.5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: AppRadius.radiusFull,
        border: Border.all(
          color: dotColor.withValues(alpha: isDark ? 0.35 : 0.2),
          width: 1,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 5.5,
            height: 5.5,
            decoration: BoxDecoration(
              color: dotColor,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 4.5),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: fg,
                fontSize: 11,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.1,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
