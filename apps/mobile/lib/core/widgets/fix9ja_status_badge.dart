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
    Color bg;
    Color fg;
    Color dotColor;
    String label;

    final normalized = status.toUpperCase().replaceAll(' ', '_');

    switch (normalized) {
      case 'SUBMITTED':
      case 'PENDING':
        bg = AppColors.accentAmberLight;
        fg = const Color(0xFFB45309);
        dotColor = AppColors.accentAmber;
        label = 'Submitted';
        break;
      case 'ACKNOWLEDGED':
        bg = const Color(0xFFE0F2FE);
        fg = const Color(0xFF0369A1);
        dotColor = const Color(0xFF0284C7);
        label = 'Acknowledged';
        break;
      case 'INFO_REQUESTED':
        bg = const Color(0xFFF3E8FF);
        fg = const Color(0xFF7E22CE);
        dotColor = const Color(0xFF9333EA);
        label = 'Info Requested';
        break;
      case 'ASSIGNED':
        bg = const Color(0xFFEEF2FF);
        fg = const Color(0xFF4338CA);
        dotColor = const Color(0xFF4F46E5);
        label = 'Assigned';
        break;
      case 'UNDER_REVIEW':
      case 'REVIEW':
        bg = AppColors.accentBlueLight;
        fg = const Color(0xFF1D4ED8);
        dotColor = AppColors.accentBlue;
        label = 'Under Review';
        break;
      case 'IN_PROGRESS':
      case 'WORK_UNDERWAY':
        bg = AppColors.primarySoft;
        fg = AppColors.primaryDark;
        dotColor = AppColors.primary;
        label = 'Work Underway';
        break;
      case 'RESOLVED':
      case 'FIXED':
      case 'FIXED_AND_VERIFIED':
        bg = const Color(0xFFD1FAE5);
        fg = const Color(0xFF065F46);
        dotColor = AppColors.statusResolved;
        label = 'Fixed & Verified';
        break;
      case 'CLOSED':
        bg = AppColors.surfaceMutedLight;
        fg = const Color(0xFF4B5563);
        dotColor = const Color(0xFF9CA3AF);
        label = 'Closed';
        break;
      case 'REJECTED':
        bg = const Color(0xFFFEE2E2);
        fg = const Color(0xFFB91C1C);
        dotColor = const Color(0xFFEF4444);
        label = 'Rejected';
        break;
      case 'REOPENED':
        bg = const Color(0xFFFFEDD5);
        fg = const Color(0xFFC2410C);
        dotColor = const Color(0xFFF97316);
        label = 'Reopened';
        break;
      default:
        bg = AppColors.primarySoft;
        fg = AppColors.primary;
        dotColor = AppColors.primary;
        label = status;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: AppRadius.radiusFull,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              color: dotColor,
              shape: BoxShape.circle,
            ),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(
              color: fg,
              fontSize: 12,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.1,
            ),
          ),
        ],
      ),
    );
  }
}
