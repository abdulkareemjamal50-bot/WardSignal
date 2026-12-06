import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/theme/theme_provider.dart';
import '../../../../core/widgets/category_pill.dart';
import '../../../../core/widgets/empty_state_view.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/staff_composer_sheet.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../notifications/presentation/controllers/notifications_controller.dart';
import '../../../reports/data/models/report_model.dart';
import '../controllers/staff_controller.dart';

class StaffDashboardScreen extends ConsumerStatefulWidget {
  const StaffDashboardScreen({super.key});

  @override
  ConsumerState<StaffDashboardScreen> createState() => _StaffDashboardScreenState();
}

class _StaffDashboardScreenState extends ConsumerState<StaffDashboardScreen> {
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _openStatusSheet(BuildContext context, ReportModel report) {
    showStaffStatusSheet(
      context: context,
      currentStatus: report.status,
      history: report.history
          .map(
            (h) => StaffSheetEntry(
              author: h.changedByName ?? 'Fix9ja System',
              role: h.changedByRole,
              content: h.note ?? 'Operational status transitioned to ${h.status.replaceAll("_", " ")}.',
              createdAt: h.timestamp,
              statusBadge: h.status,
            ),
          )
          .toList(),
      onSubmit: (newStatus, note) async {
        final err = await ref
            .read(staffQueueProvider.notifier)
            .updateStatus(report.id, newStatus, note: note);
        if (err == null && context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                '"${report.title}" updated to ${newStatus.replaceAll("_", " ")}',
              ),
              backgroundColor: AppColors.primary,
            ),
          );
        }
        return err;
      },
    );
  }

  void _openPublicResponseSheet(BuildContext context, ReportModel report) {
    showStaffComposerSheet(
      context: context,
      icon: Icons.campaign_rounded,
      accent: AppColors.primary,
      title: 'Official Public Update',
      subtitle: '${report.categoryName ?? 'Civic Report'} • ${report.title}',
      badgeLabel: 'Official Public Broadcast',
      hint: 'Write an official update for the citizen and community...',
      buttonLabel: 'Publish Public Update',
      historyLabel: 'Published Official Responses',
      quickTemplates: const [
        'Field engineering crew has been dispatched to inspect and resolve this issue.',
        'Site inspection completed. Materials have been scheduled for repair works.',
        'Repair work is actively underway on site. Thank you for alerting the community.',
        'Issue has been resolved and verified by our municipal field team.',
      ],
      history: report.publicResponses
          .map(
            (pr) => StaffSheetEntry(
              author: pr.authorName ?? 'Fix9ja Municipal Desk',
              role: pr.authorRole ?? 'OFFICIAL',
              content: pr.content,
              createdAt: pr.createdAt,
            ),
          )
          .toList(),
      onSubmit: (text) async {
        final err = await ref
            .read(staffQueueProvider.notifier)
            .addPublicResponse(report.id, text);
        if (err == null && context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Official public response published'),
              backgroundColor: AppColors.primary,
            ),
          );
        }
        return err;
      },
    );
  }

  void _openInternalNoteSheet(BuildContext context, ReportModel report) {
    showStaffComposerSheet(
      context: context,
      icon: Icons.lock_outline_rounded,
      accent: const Color(0xFFD97706),
      title: 'Internal Staff Notes',
      subtitle: '${report.categoryName ?? 'Civic Report'} • ${report.title}',
      badgeLabel: 'Restricted • Staff & Agency Only',
      hint: 'Write an internal note (e.g. site measurements, equipment needed, contractor updates)...',
      buttonLabel: 'Save Internal Note',
      historyLabel: 'Internal Staff Note Log',
      quickTemplates: const [
        'Verified defect on site; measurements logged for field crew.',
        'Escalated to Works Supervisor for priority equipment dispatch.',
        'Awaiting utility clearance before physical repair begins.',
        'Follow-up inspection scheduled for tomorrow morning.',
      ],
      history: report.internalNotes
          .map(
            (n) => StaffSheetEntry(
              author: n.authorName ?? 'Staff Officer',
              role: n.authorRole ?? 'STAFF',
              content: n.content,
              createdAt: n.createdAt,
            ),
          )
          .toList(),
      onSubmit: (text) async {
        final err = await ref
            .read(staffQueueProvider.notifier)
            .addInternalNote(report.id, text);
        if (err == null && context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Internal staff note saved'),
              backgroundColor: Color(0xFFD97706),
            ),
          );
        }
        return err;
      },
    );
  }

  String _formatSeverityLabel(String? severity) {
    switch ((severity ?? 'MEDIUM').toUpperCase()) {
      case 'CRITICAL':
        return 'CRITICAL';
      case 'HIGH':
        return 'HIGH';
      case 'LOW':
        return 'LOW';
      default:
        return 'MEDIUM';
    }
  }

  String? _lastAnnouncedNotifId;

  @override
  Widget build(BuildContext context) {
    final queueState = ref.watch(staffQueueProvider);
    final queueNotifier = ref.read(staffQueueProvider.notifier);

    ref.listen<NotificationsState>(notificationsProvider, (prev, next) {
      if (prev != null &&
          next.unreadCount > prev.unreadCount &&
          next.notifications.isNotEmpty) {
        final latest = next.notifications.first;
        if (_lastAnnouncedNotifId != latest.id) {
          _lastAnnouncedNotifId = latest.id;
          showPhoneTopNotificationBanner(
            context,
            title: latest.title,
            message: latest.message,
          );
          queueNotifier.loadQueue(forceRefresh: true);
        }
      }
    });

    return Scaffold(
      backgroundColor: AppColors.backgroundLight,
      appBar: AppBar(
        backgroundColor: AppColors.surfaceLight,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        titleSpacing: 4,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(7),
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.shield_outlined, color: AppColors.primary, size: 19),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Staff Reports Queue',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 16.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimaryLight,
                    ),
                  ),
                  Text(
                    'Review, assign, and update resident reports',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      color: AppColors.textSecondaryLight,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: Theme.of(context).brightness == Brightness.dark
                ? 'Switch to Light Mode'
                : 'Switch to Dark Mode',
            icon: Icon(
              Theme.of(context).brightness == Brightness.dark
                  ? Icons.light_mode_rounded
                  : Icons.dark_mode_outlined,
              size: 20,
              color: Theme.of(context).brightness == Brightness.dark
                  ? const Color(0xFFFBBF24)
                  : null,
            ),
            onPressed: () => ref.read(themeModeProvider.notifier).toggleTheme(),
          ),
          IconButton(
            tooltip: 'Refresh Queue',
            icon: const Icon(Icons.refresh_rounded, size: 21),
            onPressed: () => queueNotifier.loadQueue(forceRefresh: true),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => queueNotifier.loadQueue(forceRefresh: true),
        color: AppColors.primary,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
          children: [
            // KPI Summary Row
            Row(
              children: [
                _buildKpiCard(
                  'Submitted',
                  queueState.submittedCount.toString(),
                  const Color(0xFFD97706),
                  const Color(0xFFFFFBEB),
                  Icons.inbox_rounded,
                ),
                const SizedBox(width: 10),
                _buildKpiCard(
                  'Underway',
                  queueState.inProgressCount.toString(),
                  AppColors.primary,
                  const Color(0xFFECFDF5),
                  Icons.engineering_rounded,
                ),
                const SizedBox(width: 10),
                _buildKpiCard(
                  'Resolved',
                  queueState.resolvedCount.toString(),
                  const Color(0xFF0284C7),
                  const Color(0xFFF0F9FF),
                  Icons.verified_rounded,
                ),
              ],
            ),
            const SizedBox(height: 14),

            // Search Bar
            Container(
              decoration: BoxDecoration(
                color: AppColors.surfaceLight,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: TextField(
                controller: _searchController,
                onChanged: (val) => queueNotifier.setSearchQuery(val),
                style: TextStyle(fontSize: 13.5, color: AppColors.textPrimaryLight),
                decoration: InputDecoration(
                  hintText: 'Search issue, category, community, or reporter...',
                  hintStyle: TextStyle(fontSize: 13, color: AppColors.textMutedLight),
                  prefixIcon: Icon(Icons.search_rounded, size: 20, color: AppColors.textMutedLight),
                  suffixIcon: queueState.searchQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear_rounded, size: 18),
                          onPressed: () {
                            _searchController.clear();
                            queueNotifier.setSearchQuery('');
                          },
                        )
                      : null,
                  border: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                ),
              ),
            ),
            const SizedBox(height: 12),

            // Status Filter Tabs
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  CategoryPill(
                    label: 'All Tickets',
                    count: queueState.reports.length,
                    isSelected: queueState.selectedStatusFilter == 'ALL',
                    onTap: () => queueNotifier.setStatusFilter('ALL'),
                  ),
                  const SizedBox(width: 8),
                  CategoryPill(
                    label: 'Submitted',
                    count: queueState.submittedCount,
                    isSelected: queueState.selectedStatusFilter == 'SUBMITTED',
                    onTap: () => queueNotifier.setStatusFilter('SUBMITTED'),
                  ),
                  const SizedBox(width: 8),
                  CategoryPill(
                    label: 'In Progress',
                    count: queueState.inProgressCount,
                    isSelected: queueState.selectedStatusFilter == 'IN_PROGRESS',
                    onTap: () => queueNotifier.setStatusFilter('IN_PROGRESS'),
                  ),
                  const SizedBox(width: 8),
                  CategoryPill(
                    label: 'Resolved',
                    count: queueState.resolvedCount,
                    isSelected: queueState.selectedStatusFilter == 'RESOLVED',
                    onTap: () => queueNotifier.setStatusFilter('RESOLVED'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Queue List
            if (queueState.isLoading && queueState.reports.isEmpty)
              const Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(vertical: 48),
                  child: CircularProgressIndicator(color: AppColors.primary),
                ),
              )
            else if (queueState.filteredReports.isEmpty)
              const EmptyStateView(
                title: 'Queue is Clear',
                message: 'No reports matching this filter require operational triage right now.',
                icon: Icons.done_all_rounded,
              )
            else
              ...queueState.filteredReports.map((rep) => _buildQueueCard(context, rep)),
          ],
        ),
      ),
    );
  }

  Widget _buildQueueCard(BuildContext context, ReportModel rep) {
    final latestResponse = rep.publicResponses.isNotEmpty ? rep.publicResponses.last : null;
    final latestNote = rep.internalNotes.isNotEmpty ? rep.internalNotes.last : null;

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.borderLight),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Tappable main body -> opens full ReportDetailScreen
          InkWell(
            onTap: () async {
              await context.push('/app/report/${rep.id}');
              if (mounted) {
                ref.read(staffQueueProvider.notifier).loadQueue(forceRefresh: true);
              }
            },
            borderRadius: const BorderRadius.vertical(top: Radius.circular(18)),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top metadata bar: Severity + Category + Status Badge
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
                        decoration: BoxDecoration(
                          color: AppColors.surfaceMutedLight,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          _formatSeverityLabel(rep.severity),
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.3,
                            color: AppColors.textPrimaryLight,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3.5),
                          decoration: BoxDecoration(
                            color: Theme.of(context).brightness == Brightness.dark
                                ? const Color(0xFF064E3B)
                                : AppColors.primarySoft,
                            borderRadius: AppRadius.radiusFull,
                          ),
                          child: Text(
                            rep.categoryName ?? 'Civic Defect',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: Theme.of(context).brightness == Brightness.dark
                                  ? const Color(0xFF6EE7B7)
                                  : AppColors.primary,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 120),
                        child: Fix9jaStatusBadge(status: rep.status),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),

                  // Title
                  Text(
                    rep.title,
                    style: TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimaryLight,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 5),

                  // Description
                  Text(
                    rep.description,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.45,
                      color: AppColors.textSecondaryLight,
                    ),
                  ),
                  const SizedBox(height: 10),

                  // Location + Reporter + Timestamp row
                  Row(
                    children: [
                      const Icon(Icons.location_on_outlined, size: 14, color: AppColors.primary),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          rep.publicArea ?? 'Nigeria',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textSecondaryLight,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        rep.createdAt != null
                            ? DateFormat('dd MMM • hh:mm a').format(rep.createdAt!.toLocal())
                            : '',
                        style: TextStyle(fontSize: 11, color: AppColors.textMutedLight),
                      ),
                    ],
                  ),

                  // Latest Public Update preview (if any)
                  if (latestResponse != null) ...[
                    const SizedBox(height: 10),
                    Builder(
                      builder: (ctx) {
                        final isDark = Theme.of(ctx).brightness == Brightness.dark;
                        return GestureDetector(
                          onTap: () => _openPublicResponseSheet(context, rep),
                          child: Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: isDark
                                  ? const Color(0xFF064E3B).withValues(alpha: 0.38)
                                  : const Color(0xFFF0FDF4),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isDark
                                    ? const Color(0xFF10B981).withValues(alpha: 0.35)
                                    : const Color(0xFFA7F3D0),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      Icons.verified_rounded,
                                      size: 14,
                                      color: isDark ? const Color(0xFF34D399) : AppColors.primary,
                                    ),
                                    const SizedBox(width: 5),
                                    Expanded(
                                      child: Text(
                                        'Official Response • ${latestResponse.authorName ?? "Municipal Desk"}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          color: isDark ? const Color(0xFF6EE7B7) : const Color(0xFF065F46),
                                        ),
                                      ),
                                    ),
                                    Text(
                                      'View all (${rep.publicResponses.length})',
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? const Color(0xFF34D399) : AppColors.primary,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  latestResponse.content,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    height: 1.4,
                                    color: isDark ? const Color(0xFFD1FAE5) : const Color(0xFF064E3B),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ],

                  // Latest Internal Note preview (if any)
                  if (latestNote != null) ...[
                    const SizedBox(height: 8),
                    Builder(
                      builder: (ctx) {
                        final isDark = Theme.of(ctx).brightness == Brightness.dark;
                        return GestureDetector(
                          onTap: () => _openInternalNoteSheet(context, rep),
                          child: Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: isDark
                                  ? const Color(0xFF78350F).withValues(alpha: 0.28)
                                  : const Color(0xFFFFFBEB),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: isDark
                                    ? const Color(0xFFF59E0B).withValues(alpha: 0.4)
                                    : const Color(0xFFFDE68A),
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      Icons.lock_rounded,
                                      size: 14,
                                      color: isDark ? const Color(0xFFFBBF24) : const Color(0xFFB45309),
                                    ),
                                    const SizedBox(width: 5),
                                    Expanded(
                                      child: Text(
                                        'Internal Note • ${latestNote.authorName ?? "Staff Officer"}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          color: isDark ? const Color(0xFFFDE68A) : const Color(0xFF92400E),
                                        ),
                                      ),
                                    ),
                                    Text(
                                      'View all (${rep.internalNotes.length})',
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark ? const Color(0xFFFBBF24) : const Color(0xFFB45309),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  latestNote.content,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    height: 1.4,
                                    color: isDark ? const Color(0xFFFEF3C7) : const Color(0xFF78350F),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ],
              ),
            ),
          ),

          // Divider
          Divider(height: 1, color: AppColors.surfaceMutedLight),

          // Quick Staff Action Buttons Bar (Zero overflow, equal-flex chips)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Row(
              children: [
                _buildQuickActionChip(
                  icon: Icons.tune_rounded,
                  label: 'Status',
                  color: AppColors.primary,
                  filled: true,
                  onTap: () => _openStatusSheet(context, rep),
                ),
                const SizedBox(width: 6),
                _buildQuickActionChip(
                  icon: Icons.campaign_rounded,
                  label: 'Public Update',
                  count: rep.publicResponses.length,
                  color: AppColors.primary,
                  onTap: () => _openPublicResponseSheet(context, rep),
                ),
                const SizedBox(width: 6),
                _buildQuickActionChip(
                  icon: Icons.lock_outline_rounded,
                  label: 'Internal Note',
                  count: rep.internalNotes.length,
                  color: const Color(0xFFD97706),
                  onTap: () => _openInternalNoteSheet(context, rep),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickActionChip({
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onTap,
    bool filled = false,
    int count = 0,
  }) {
    return Expanded(
      child: Material(
        color: filled ? color : color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(10),
              border: Border.all(
                color: filled ? color : color.withValues(alpha: 0.25),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 14, color: filled ? Colors.white : color),
                const SizedBox(width: 4),
                Flexible(
                  child: Text(
                    count > 0 ? '$label ($count)' : label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: filled ? Colors.white : color,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildKpiCard(String label, String value, Color color, Color bg, IconData icon) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 12),
        decoration: BoxDecoration(
          color: AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(5),
                  decoration: BoxDecoration(
                    color: bg,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Icon(icon, size: 15, color: color),
                ),
                const Spacer(),
                Flexible(
                  child: Text(
                    value,
                    style: TextStyle(
                      fontSize: 19,
                      fontWeight: FontWeight.w800,
                      color: color,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondaryLight,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}