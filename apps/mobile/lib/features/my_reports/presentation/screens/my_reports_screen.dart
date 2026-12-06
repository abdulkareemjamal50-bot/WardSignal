import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/widgets/empty_state_view.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_top_navbar.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class MyReportsScreen extends ConsumerWidget {
  const MyReportsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authNotifierProvider);
    final myReportsState = ref.watch(myReportsProvider);
    final myReportsNotifier = ref.read(myReportsProvider.notifier);

    if (!authState.isAuthenticated) {
      return Scaffold(
        appBar: const Fix9jaTopNavbar(title: 'My Reports'),
        body: EmptyStateView(
          title: 'Sign In Required',
          message: 'Sign in to track real-time agency updates and resolution progress on your submitted defects.',
          icon: Icons.lock_outline_rounded,
          actionLabel: 'Sign In',
          onAction: () => context.push(RoutePaths.signIn),
        ),
      );
    }

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: Fix9jaTopNavbar(
          title: 'My Reports',
          bottom: TabBar(
            indicatorColor: AppColors.primary,
            labelColor: AppColors.primary,
            unselectedLabelColor: AppColors.textSecondaryLight,
            tabs: [
              Tab(text: 'Active (${myReportsState.activeReports.length})'),
              Tab(text: 'Resolved (${myReportsState.resolvedReports.length})'),
            ],
          ),
        ),
        body: RefreshIndicator(
          onRefresh: () => myReportsNotifier.loadMyReports(forceRefresh: true),
          color: AppColors.primary,
          child: TabBarView(
            children: [
              _buildReportList(context, myReportsState.activeReports, 'No active reports currently under agency review.'),
              _buildReportList(context, myReportsState.resolvedReports, 'No resolved reports yet.'),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildReportList(BuildContext context, List<ReportModel> reports, String emptyMsg) {
    if (reports.isEmpty) {
      return EmptyStateView(
        title: 'No Reports',
        message: emptyMsg,
        icon: Icons.inbox_outlined,
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: reports.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final report = reports[index];
        return Fix9jaCard(
          padding: const EdgeInsets.all(16),
          onTap: () => context.push('/app/report/${report.id}'),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Flexible(
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.primarySoft,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        report.categoryName ?? 'Civic Issue',
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primary,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Fix9jaStatusBadge(status: report.status),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                report.title,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimaryLight,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                report.description,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 13, color: AppColors.textSecondaryLight),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Icon(Icons.location_on_outlined, size: 14, color: AppColors.textMutedLight),
                  const SizedBox(width: 4),
                  Expanded(
                    child: Text(
                      report.publicArea ?? 'Nigeria',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(fontSize: 12, color: AppColors.textSecondaryLight),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    report.createdAt != null
                        ? DateFormat('dd MMM yyyy').format(report.createdAt!.toLocal())
                        : '',
                    style: TextStyle(fontSize: 11, color: AppColors.textMutedLight),
                  ),
                ],
              ),
            ],
          ),
        );
      },
    );
  }
}
