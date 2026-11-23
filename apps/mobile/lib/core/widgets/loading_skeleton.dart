import 'package:flutter/material.dart';
import 'package:shimmer/shimmer.dart';
import '../constants/app_colors.dart';
import '../constants/app_radius.dart';

class LoadingSkeleton extends StatelessWidget {
  final double width;
  final double height;
  final BorderRadius? borderRadius;

  const LoadingSkeleton({
    super.key,
    required this.width,
    required this.height,
    this.borderRadius,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Shimmer.fromColors(
      baseColor: isDark ? AppColors.shimmerBaseDark : AppColors.shimmerBase,
      highlightColor: isDark ? AppColors.shimmerHighlightDark : AppColors.shimmerHighlight,
      child: Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: isDark ? AppColors.surfaceDark : Colors.white,
          borderRadius: borderRadius ?? AppRadius.radiusSm,
        ),
      ),
    );
  }
}

class ReportCardSkeleton extends StatelessWidget {
  const ReportCardSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: AppRadius.radiusLg,
        border: Border.all(color: AppColors.borderLight),
      ),
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              LoadingSkeleton(width: 40, height: 40, borderRadius: AppRadius.radiusFull),
              SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  LoadingSkeleton(width: 120, height: 14),
                  SizedBox(height: 6),
                  LoadingSkeleton(width: 80, height: 12),
                ],
              ),
              Spacer(),
              LoadingSkeleton(width: 70, height: 22, borderRadius: AppRadius.radiusFull),
            ],
          ),
          SizedBox(height: 16),
          LoadingSkeleton(width: double.infinity, height: 180, borderRadius: AppRadius.radiusMd),
          SizedBox(height: 12),
          LoadingSkeleton(width: 200, height: 16),
          SizedBox(height: 8),
          LoadingSkeleton(width: double.infinity, height: 14),
          SizedBox(height: 6),
          LoadingSkeleton(width: 150, height: 14),
        ],
      ),
    );
  }
}