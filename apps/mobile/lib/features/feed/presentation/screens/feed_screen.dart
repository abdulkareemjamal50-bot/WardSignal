import 'dart:io';
import '../../../../core/config/app_config.dart';
import 'dart:convert';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/category_pill.dart';
import '../../../../core/widgets/empty_state_view.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_reaction_badge.dart';
import '../../../../core/widgets/fix9ja_top_navbar.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
import '../../../../core/widgets/fix9ja_voice_note_card.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/offline_banner.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../notifications/presentation/controllers/notifications_controller.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';
import '../controllers/civic_stories_controller.dart';
import '../widgets/advanced_mobile_filter_sheet.dart';
import '../widgets/civic_stories_bar.dart';
import '../widgets/civic_story_viewer_modal.dart';

class FeedScreen extends ConsumerStatefulWidget {
  const FeedScreen({super.key});

  @override
  ConsumerState<FeedScreen> createState() => _FeedScreenState();
}

class _FeedScreenState extends ConsumerState<FeedScreen> {
  final Set<String> _bookmarkedPostIds = {};
  final Set<String> _heartBurstPostIds = {};
  final Set<String> _expandedReactionTrayIds = {};
  final Map<String, String> _selectedPostReaction = {};
  final Set<String> _expandedCommentPostIds = {};
  final Map<String, TextEditingController> _inlineCommentControllers = {};
  final Map<String, FocusNode> _inlineCommentFocusNodes = {};
  final Map<String, ReportCommentModel?> _inlineReplyingTo = {};
  final Set<String> _submittingInlineCommentIds = {};
  final Map<String, String?> _inlineCommentErrors = {};

  TextEditingController _commentControllerFor(String reportId) {
    return _inlineCommentControllers.putIfAbsent(
      reportId,
      () => TextEditingController(),
    );
  }

  FocusNode _commentFocusFor(String reportId) {
    return _inlineCommentFocusNodes.putIfAbsent(
      reportId,
      () => FocusNode(),
    );
  }

  Future<void> _submitInlineComment(
    ReportModel report,
    FeedReportsNotifier feedNotifier,
  ) async {
    final controller = _commentControllerFor(report.id);
    final rawText = controller.text.trim();
    if (rawText.isEmpty || _submittingInlineCommentIds.contains(report.id)) {
      return;
    }

    final replyingTo = _inlineReplyingTo[report.id];
    final text = replyingTo != null
        ? '@${replyingTo.userName ?? 'Resident'} $rawText'
        : rawText;

    setState(() {
      _submittingInlineCommentIds.add(report.id);
      _inlineCommentErrors.remove(report.id);
    });

    final ok = await feedNotifier.addCommentInline(report.id, text);
    if (!mounted) return;

    setState(() {
      _submittingInlineCommentIds.remove(report.id);
      if (ok) {
        controller.clear();
        _inlineReplyingTo[report.id] = null;
        _inlineCommentErrors.remove(report.id);
        _expandedCommentPostIds.add(report.id);
      } else {
        _inlineCommentErrors[report.id] =
            'Could not send comment. Check your connection and tap Retry.';
      }
    });

    if (ok) {
      _commentFocusFor(report.id).unfocus();
      ref.read(audioServiceProvider).playSuccessSound();
    } else {
      ref.read(audioServiceProvider).playErrorSound();
    }
  }

  static const List<String> _nigerianStates = [
    'All 36 States + FCT',
    'Abia',
    'Adamawa',
    'Akwa Ibom',
    'Anambra',
    'Bauchi',
    'Bayelsa',
    'Benue',
    'Borno',
    'Cross River',
    'Delta',
    'Ebonyi',
    'Edo',
    'Ekiti',
    'Enugu',
    'FCT (Abuja)',
    'Gombe',
    'Imo',
    'Jigawa',
    'Kaduna',
    'Kano',
    'Katsina',
    'Kebbi',
    'Kogi',
    'Kwara',
    'Lagos',
    'Nasarawa',
    'Niger',
    'Ogun',
    'Ondo',
    'Osun',
    'Oyo',
    'Plateau',
    'Rivers',
    'Sokoto',
    'Taraba',
    'Yobe',
    'Zamfara',
  ];

  @override
  void dispose() {
    for (final c in _inlineCommentControllers.values) {
      c.dispose();
    }
    for (final f in _inlineCommentFocusNodes.values) {
      f.dispose();
    }
    super.dispose();
  }

  bool _hasPlayableAudio(ReportModel report) {
    final url = report.audioUrl?.trim() ?? '';
    return url.isNotEmpty &&
        !url.contains('dummy-data-null') &&
        (url.startsWith('http') ||
            url.startsWith('/') ||
            url.startsWith('data:') ||
            url.startsWith('file://'));
  }

  void _openStatePicker(BuildContext context, String currentState) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        String query = '';
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            final filtered = _nigerianStates.where((s) {
              return s.toLowerCase().contains(query.toLowerCase());
            }).toList();

            return Container(
              height: MediaQuery.of(context).size.height * 0.75,
              padding: const EdgeInsets.only(top: 20, left: 16, right: 16, bottom: 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'Select Nigerian State / FCT',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close_rounded),
                        onPressed: () => Navigator.pop(ctx),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    onChanged: (val) => setModalState(() => query = val),
                    decoration: InputDecoration(
                      hintText: 'Search 36 states or FCT...',
                      prefixIcon: Icon(Icons.search_rounded, color: AppColors.textMutedLight),
                      filled: true,
                      fillColor: AppColors.surfaceMutedLight,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      border: const OutlineInputBorder(
                        borderRadius: AppRadius.radiusMd,
                        borderSide: BorderSide.none,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Expanded(
                    child: ListView.separated(
                      itemCount: filtered.length,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (context, index) {
                        final state = filtered[index];
                        final isSelected = state == currentState;
                        return ListTile(
                          contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          title: Text(
                            state,
                            style: TextStyle(
                              fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                              color: isSelected ? AppColors.primary : AppColors.textPrimaryLight,
                            ),
                          ),
                          trailing: isSelected
                              ? const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 20)
                              : null,
                          onTap: () {
                            ref.read(feedReportsProvider.notifier).setStateFilter(state);
                            Navigator.pop(ctx);
                          },
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  void _openShareSheet(BuildContext context, ReportModel report) {
    final shareLink = 'https://fix9ja-web.onrender.com/report/${report.id}';
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.share_rounded, color: AppColors.primary, size: 22),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Share "${report.title}"',
                      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFF25D366),
                  child: Icon(Icons.chat_bubble_outline_rounded, color: Colors.white, size: 20),
                ),
                title: const Text('Share to WhatsApp Community', style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: const Text('Alert neighborhood group & community executives'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: '${report.title} — $shareLink'));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Report message copied for WhatsApp!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Colors.black,
                  child: Icon(Icons.alternate_email_rounded, color: Colors.white, size: 20),
                ),
                title: const Text('Share to X (Twitter)', style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: const Text('Tag LGA Chairman, Ministry & Fix9ja Desk'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: '${report.title} $shareLink #Fix9ja'));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Civic alert copied for X!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFF1877F2),
                  child: Icon(Icons.facebook_rounded, color: Colors.white, size: 20),
                ),
                title: const Text('Share to Facebook', style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: const Text('Post to LGA Community Voice & Youth Groups'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: shareLink));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Report link copied for Facebook!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.primarySoft,
                  child: Icon(Icons.link_rounded, color: AppColors.primary, size: 20),
                ),
                title: const Text('Copy Fix9ja Report Link', style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(
                  shareLink,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: shareLink));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Report link copied to clipboard!')),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  String? _lastAnnouncedNotifId;

  @override
  Widget build(BuildContext context) {
    final feedState = ref.watch(feedReportsProvider);
    final feedNotifier = ref.read(feedReportsProvider.notifier);
    final categoriesAsync = ref.watch(categoriesProvider);
    final authState = ref.watch(authNotifierProvider);
    final offlineQueue = ref.watch(offlineReportQueueProvider);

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
      // Only refresh the entire Feed for new posts or live broadcast transitions —
      // never force a full feed reload on likes/comments!
      final tUpper = latest.title.toUpperCase();
      if (latest.type == 'NEW_REPORT' || tUpper.contains('LIVE')) {
        ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      }
    }
  }
});
    final reports = feedState.filteredReports;
    final isStaff = authState.isStaff;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
      appBar: const Fix9jaTopNavbar(isFeed: true),
      body: Column(
        children: [
          // Offline Banner (automatically disappears once synced)
          OfflineBanner(
            isOffline: false,
            pendingCount: offlineQueue.pendingCount,
            isSyncing: offlineQueue.isSyncing,
            onSyncTap: () async {
              await ref.read(reportsRepositoryProvider).syncOfflineReports();
              if (!mounted) return;
              await feedNotifier.loadReports(forceRefresh: true);
              ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);
              if (!context.mounted) return;
              if (ref.read(offlineReportQueueProvider).pendingCount == 0) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('All queued offline reports synced successfully!'),
                    backgroundColor: AppColors.primary,
                  ),
                );
              }
            },
          ),

          // Staff Dispatch Quick Banner
          if (isStaff)
            InkWell(
              onTap: () => context.push('/app/staff/queue'),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                color: isDark ? const Color(0xFF064E3B) : const Color(0xFFEAF8EF),
                child: Row(
                  children: [
                    Icon(Icons.shield_outlined, size: 16, color: isDark ? const Color(0xFF6EE7B7) : AppColors.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Staff Mode Active • Tap to open Operations Queue',
                        style: TextStyle(
                          color: isDark ? const Color(0xFFECFDF5) : AppColors.primaryDark,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 18, color: isDark ? const Color(0xFF6EE7B7) : AppColors.primaryDark),
                  ],
                ),
              ),
            ),

          Expanded(
            child: RefreshIndicator(
              onRefresh: () => feedNotifier.loadReports(forceRefresh: true),
              color: AppColors.primary,
              child: CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // 1. 24-Hour Civic Stories / Community Status Bar (Web Parity)
                          const CivicStoriesBar(),
                          const SizedBox(height: 8),

                          // 2. Social Composer Card (Web Parity)
                          _buildSocialComposerCard(context),
                          const SizedBox(height: 12),

                          // 3. Community Pulse / Live Metrics Tracker (Web Parity)
                          _buildCommunityPulseCard(context, feedState),
                          const SizedBox(height: 12),

                          // 4. Unified Feed Filter System (Single Source of Truth)
                          _buildMobileFilterSection(context, feedState, feedNotifier, categoriesAsync),
                          const SizedBox(height: 14),

                          // Non-destructive network retry banner (never wipes loaded feed items)
                          if (feedState.errorMessage != null && feedState.errorMessage!.isNotEmpty)
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                                decoration: BoxDecoration(
                                  color: isDark
                                      ? const Color(0xFF451A03).withValues(alpha: 0.7)
                                      : const Color(0xFFFFFBEB),
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: const Color(0xFFF59E0B).withValues(alpha: 0.45),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(Icons.wifi_off_rounded, size: 18, color: Color(0xFFD97706)),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        feedState.reports.isNotEmpty
                                            ? 'Showing saved reports — pull down or tap Retry to refresh.'
                                            : feedState.errorMessage!,
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w600,
                                          color: isDark ? const Color(0xFFFDE68A) : const Color(0xFF92400E),
                                        ),
                                      ),
                                    ),
                                    TextButton(
                                      onPressed: () => feedNotifier.loadReports(forceRefresh: true),
                                      style: TextButton.styleFrom(
                                        minimumSize: const Size(0, 32),
                                        padding: const EdgeInsets.symmetric(horizontal: 10),
                                      ),
                                      child: const Text(
                                        'Retry',
                                        style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),

                  // 6. Lazy-Loaded Report Cards Feed List (prevents UI freeze on large feeds)
                  if (feedState.isLoading && feedState.reports.isEmpty)
                    const SliverToBoxAdapter(
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: 16),
                        child: Column(
                          children: [
                            ReportCardSkeleton(),
                            ReportCardSkeleton(),
                          ],
                        ),
                      ),
                    )
                  else if (reports.isEmpty)
                    const SliverToBoxAdapter(
                      child: Padding(
                        padding: EdgeInsets.symmetric(horizontal: 16, vertical: 32),
                        child: EmptyStateView(
                          title: 'No Reports Found',
                          message: 'No civic infrastructure reports match your current filters. Tap the center + button to report a defect.',
                          icon: Icons.search_off_rounded,
                        ),
                      ),
                    )
                  else
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(12, 0, 12, 20),
                      sliver: SliverList(
                        delegate: SliverChildBuilderDelegate(
                          (context, index) => _buildAdvancedReportCard(
                            context,
                            reports[index],
                            feedNotifier,
                          ),
                          childCount: reports.length,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  // 1. Social Composer Card
  Widget _buildSocialComposerCard(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Fix9jaCard(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            InkWell(
              onTap: () => context.push('/app/create'),
              borderRadius: AppRadius.radiusMd,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: AppColors.surfaceMutedLight,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Row(
                  children: [
                    Builder(
                      builder: (ctx) {
                        final auth = ref.watch(authNotifierProvider);
                        final user = auth.user;
                        return Fix9jaAvatar(
                          avatar: user?.avatar,
                          name: user?.name ?? 'Me',
                          radius: 15,
                        );
                      },
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'Share an infrastructure issue or update...',
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.textMutedLight,
                          fontWeight: FontWeight.w500,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _buildQuickActionBtn(
                    icon: Icons.camera_alt_outlined,
                    label: 'Photo',
                    color: const Color(0xFF10B981),
                    onTap: () => context.push('/app/create?mode=photo'),
                  ),
                  if (AppConfig.videoAndReplayUploadsAvailable) ...[
                    const SizedBox(width: 8),
                    _buildQuickActionBtn(
                      icon: Icons.videocam_outlined,
                      label: '5m Video',
                      color: const Color(0xFF3B82F6),
                      onTap: () => context.push('/app/create?mode=video'),
                    ),
                  ],
                  const SizedBox(width: 8),
                  _buildQuickActionBtn(
                    icon: Icons.mic_none_rounded,
                    label: 'Voice / AI',
                    color: const Color(0xFFF59E0B),
                    onTap: () => context.push('/app/create?mode=voice'),
                  ),
                  if (AppConfig.videoAndReplayUploadsAvailable) ...[
                    const SizedBox(width: 8),
                    _buildQuickActionBtn(
                      icon: Icons.sensors_rounded,
                      label: 'Go Live',
                      color: const Color(0xFFEF4444),
                      onTap: () => context.push('/app/create?mode=live'),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQuickActionBtn({
    required IconData icon,
    required String label,
    required Color color,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: color.withValues(alpha: 0.25)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 15, color: color),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // 2. Community Pulse Card
  Widget _buildCommunityPulseCard(BuildContext context, FeedReportsState feedState) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Fix9jaCard(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.analytics_outlined, size: 18, color: AppColors.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Community Pulse',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.textPrimaryLight,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF065F46).withValues(alpha: 0.45) : const Color(0xFFDCFCE7),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const CircleAvatar(radius: 3.5, backgroundColor: Color(0xFF10B981)),
                      const SizedBox(width: 4),
                      Text(
                        'Live Feed',
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: isDark ? const Color(0xFF6EE7B7) : const Color(0xFF166534),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _buildMetricTile(
                    count: feedState.totalCount.toString(),
                    label: 'Total Posts',
                    color: isDark ? const Color(0xFFA5B4FC) : const Color(0xFF4F46E5),
                    bgColor: isDark ? const Color(0xFF312E81).withValues(alpha: 0.35) : const Color(0xFFEEF2FF),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildMetricTile(
                    count: feedState.inProgressCount.toString(),
                    label: 'In Progress',
                    color: isDark ? const Color(0xFF7DD3FC) : const Color(0xFF0284C7),
                    bgColor: isDark ? const Color(0xFF0C4A6E).withValues(alpha: 0.38) : const Color(0xFFE0F2FE),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildMetricTile(
                    count: feedState.resolvedCount.toString(),
                    label: 'Resolved',
                    color: isDark ? const Color(0xFF6EE7B7) : const Color(0xFF16A34A),
                    bgColor: isDark ? const Color(0xFF064E3B).withValues(alpha: 0.45) : const Color(0xFFDCFCE7),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: () => context.go('/app/explore'),
                icon: const Icon(Icons.map_outlined, size: 16),
                label: const Text(
                  'Open Interactive Pinpoint Map',
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: isDark ? AppColors.primary : const Color(0xFF0B192C),
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMetricTile({
    required String count,
    required String label,
    required Color color,
    required Color bgColor,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: AppRadius.radiusMd,
      ),
      child: Column(
        children: [
          Text(
            count,
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: color.withValues(alpha: 0.85),
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }

  void _openAdvancedFilterSheet(BuildContext context) {
    ref.read(audioServiceProvider).playClickSound();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const AdvancedMobileFilterSheet(),
    );
  }

  void _openStatusPicker(BuildContext context, FeedReportsState feedState, FeedReportsNotifier feedNotifier) {
    ref.read(audioServiceProvider).playClickSound();
    final statusOptions = <Map<String, dynamic>>[
      {'key': 'ALL', 'label': 'All Statuses', 'icon': Icons.public_rounded, 'color': AppColors.primary},
      {'key': 'SUBMITTED', 'label': 'Submitted (Awaiting Dispatch)', 'icon': Icons.schedule_rounded, 'color': const Color(0xFFD97706)},
      {'key': 'ACKNOWLEDGED', 'label': 'Acknowledged by Agency', 'icon': Icons.verified_outlined, 'color': const Color(0xFF0284C7)},
      {'key': 'ASSIGNED', 'label': 'Field Crew Assigned', 'icon': Icons.engineering_rounded, 'color': const Color(0xFF7C3AED)},
      {'key': 'IN_PROGRESS', 'label': 'Work Underway', 'icon': Icons.handyman_rounded, 'color': const Color(0xFF2563EB)},
      {'key': 'RESOLVED', 'label': 'Fixed & Verified', 'icon': Icons.check_circle_rounded, 'color': const Color(0xFF008751)},
      {'key': 'CLOSED', 'label': 'Closed', 'icon': Icons.lock_outline_rounded, 'color': const Color(0xFF64748B)},
      {'key': 'REJECTED', 'label': 'Rejected', 'icon': Icons.cancel_rounded, 'color': const Color(0xFFDC2626)},
    ];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.of(context).size.height * 0.72,
          ),
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.label_outline_rounded, color: AppColors.primary, size: 20),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Filter by Ticket Status',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                ...statusOptions.map((opt) {
                  final isSel = feedState.filters.statusFilter == opt['key'];
                  final Color iconColor = opt['color'] as Color;
                  return ListTile(
                    dense: true,
                    contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                    leading: Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: iconColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(9),
                      ),
                      child: Icon(opt['icon'] as IconData, color: iconColor, size: 17),
                    ),
                    title: Text(
                      opt['label'] as String,
                      style: TextStyle(
                        fontWeight: isSel ? FontWeight.w800 : FontWeight.w600,
                        color: isSel ? AppColors.primary : AppColors.textPrimaryLight,
                      ),
                    ),
                    trailing: isSel ? const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 18) : null,
                    onTap: () {
                      feedNotifier.setStatusFilter(opt['key'] as String);
                      Navigator.pop(ctx);
                    },
                  );
                }),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _openSortPicker(BuildContext context, FeedReportsState feedState, FeedReportsNotifier feedNotifier) {
    ref.read(audioServiceProvider).playClickSound();
    final sortOptions = <Map<String, dynamic>>[
      {'key': 'newest', 'label': 'Latest First', 'desc': 'Newest community posts first', 'icon': Icons.schedule_rounded, 'color': AppColors.primary},
      {'key': 'supported', 'label': 'Most Supported', 'desc': 'Highest citizen endorsements & resonance', 'icon': Icons.local_fire_department_rounded, 'color': const Color(0xFFEA580C)},
      {'key': 'urgency', 'label': 'High Urgency', 'desc': 'Severe hazards requiring rapid dispatch', 'icon': Icons.bolt_rounded, 'color': const Color(0xFFDC2626)},
      {'key': 'solved', 'label': 'Solved / Fixed', 'desc': 'Verified completed public works proof', 'icon': Icons.verified_rounded, 'color': const Color(0xFF008751)},
    ];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  Icon(Icons.sort_rounded, color: AppColors.primary, size: 20),
                  SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Sort Feed By',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              ...sortOptions.map((opt) {
                final isSel = feedState.filters.sortBy == opt['key'];
                final Color iconColor = opt['color'] as Color;
                return ListTile(
                  dense: true,
                  contentPadding: const EdgeInsets.symmetric(horizontal: 8),
                  leading: Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: iconColor.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(opt['icon'] as IconData, color: iconColor, size: 18),
                  ),
                  title: Text(
                    opt['label'] as String,
                    style: TextStyle(
                      fontWeight: isSel ? FontWeight.w800 : FontWeight.w600,
                      color: isSel ? AppColors.primary : AppColors.textPrimaryLight,
                    ),
                  ),
                  subtitle: Text(opt['desc'] as String, style: TextStyle(fontSize: 11, color: AppColors.textMutedLight)),
                  trailing: isSel ? const Icon(Icons.check_circle_rounded, color: AppColors.primary, size: 18) : null,
                  onTap: () {
                    feedNotifier.setSortBy(opt['key'] as String);
                    Navigator.pop(ctx);
                  },
                );
              }),
            ],
          ),
        ),
      ),
    );
  }

  // 4. Modern Unified Mobile Filter Section
  Widget _buildMobileFilterSection(
    BuildContext context,
    FeedReportsState feedState,
    FeedReportsNotifier feedNotifier,
    AsyncValue<List<dynamic>> categoriesAsync,
  ) {
    // Count active filters (non-default)
    int activeFilterCount = 0;
    if (feedState.filters.selectedState != 'All 36 States + FCT') activeFilterCount++;
    if (feedState.filters.selectedHub != 'NG All Nigeria') activeFilterCount++;
    if (feedState.filters.statusFilter != 'ALL') activeFilterCount++;
    if (feedState.filters.sortBy != 'newest') activeFilterCount++;
    if (feedState.filters.selectedCategoryId != null) activeFilterCount++;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Row 1: Horizontally Scrolling Category Pills (From Django)
          categoriesAsync.when(
            data: (categories) {
              return SizedBox(
                height: 34,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: categories.length + 1,
                  separatorBuilder: (_, __) => const SizedBox(width: 6),
                  itemBuilder: (context, index) {
                    if (index == 0) {
                      final isSelected = feedState.filters.selectedCategoryId == null &&
                          feedState.filters.selectedCategoryName == null;
                      return CategoryPill(
                        label: 'All Feed',
                        count: feedState.reports.length,
                        isSelected: isSelected,
                        onTap: () => feedNotifier.setCategory(null, null),
                      );
                    }

                    final cat = categories[index - 1];
                    final isSelected = feedState.filters.selectedCategoryId == cat.id;
                    final count = feedState.reports.where((r) => r.categoryId == cat.id).length;

                    return CategoryPill(
                      label: cat.name,
                      count: count,
                      isSelected: isSelected,
                      onTap: () => feedNotifier.setCategory(cat.id, cat.name),
                    );
                  },
                ),
              );
            },
            loading: () => const SizedBox(height: 34),
            error: (_, __) => const SizedBox.shrink(),
          ),
          const SizedBox(height: 8),

          // Row 2: Single Unified Quick Filter Pills (Filters, 36 States, Status, Sort & Reset)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                // Unified Advanced Filters Pill (replaces duplicate top-bar filter button)
                _buildQuickFilterPill(
                  icon: Icons.tune_rounded,
                  label: activeFilterCount > 0 ? 'Filters ($activeFilterCount)' : 'Filters',
                  isActive: activeFilterCount > 0,
                  onTap: () => _openAdvancedFilterSheet(context),
                ),
                const SizedBox(width: 6),

                // 36 States Pill
                _buildQuickFilterPill(
                  icon: Icons.public_rounded,
                  label: feedState.filters.selectedState == 'All 36 States + FCT'
                      ? '36 States'
                      : feedState.filters.selectedState,
                  isActive: feedState.filters.selectedState != 'All 36 States + FCT',
                  onTap: () => _openStatePicker(context, feedState.filters.selectedState),
                ),
                const SizedBox(width: 6),

                // Status Pill
                _buildQuickFilterPill(
                  icon: Icons.label_outline_rounded,
                  label: _getStatusShortLabel(feedState.filters.statusFilter),
                  isActive: feedState.filters.statusFilter != 'ALL',
                  onTap: () => _openStatusPicker(context, feedState, feedNotifier),
                ),
                const SizedBox(width: 6),

                // Sort Pill
                _buildQuickFilterPill(
                  icon: Icons.sort_rounded,
                  label: _getSortShortLabel(feedState.filters.sortBy),
                  isActive: feedState.filters.sortBy != 'newest',
                  onTap: () => _openSortPicker(context, feedState, feedNotifier),
                ),
                const SizedBox(width: 6),

                // Reset Pill (if any active filters)
                if (activeFilterCount > 0)
                  InkWell(
                    onTap: () {
                      feedNotifier.setStateFilter('All 36 States + FCT');
                      feedNotifier.setHub('NG All Nigeria');
                      feedNotifier.setStatusFilter('ALL');
                      feedNotifier.setSortBy('newest');
                      feedNotifier.setCategory(null, null);
                      feedNotifier.setSearchQuery('');
                    },
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                      decoration: BoxDecoration(
                        color: Colors.red.shade50,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: Colors.red.shade200),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.close_rounded, size: 14, color: Colors.red.shade700),
                          const SizedBox(width: 3),
                          Text(
                            'Reset',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: Colors.red.shade700,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildQuickFilterPill({
    IconData? icon,
    required String label,
    required bool isActive,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: isActive
              ? (isDark ? const Color(0xFF064E3B) : AppColors.primarySoft)
              : AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isActive ? AppColors.primary : AppColors.borderLight,
            width: isActive ? 1.4 : 1.0,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(
                icon,
                size: 13.5,
                color: isActive
                    ? (isDark ? const Color(0xFF6EE7B7) : AppColors.primary)
                    : AppColors.textSecondaryLight,
              ),
              const SizedBox(width: 4),
            ],
            Text(
              label,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: isActive ? FontWeight.w800 : FontWeight.w600,
                color: isActive
                    ? (isDark ? const Color(0xFF6EE7B7) : AppColors.primary)
                    : AppColors.textPrimaryLight,
              ),
            ),
            const SizedBox(width: 3),
            Icon(
              Icons.arrow_drop_down_rounded,
              size: 16,
              color: isActive
                  ? (isDark ? const Color(0xFF6EE7B7) : AppColors.primary)
                  : AppColors.textMutedLight,
            ),
          ],
        ),
      ),
    );
  }

  String _getStatusShortLabel(String status) {
    switch (status) {
      case 'SUBMITTED':
        return 'Awaiting';
      case 'ACKNOWLEDGED':
        return 'Acknowledged';
      case 'ASSIGNED':
        return 'Assigned';
      case 'IN_PROGRESS':
        return 'Work Underway';
      case 'RESOLVED':
        return 'Fixed';
      case 'CLOSED':
        return 'Closed';
      case 'REJECTED':
        return 'Rejected';
      case 'ALL':
      default:
        return 'Status: All';
    }
  }

  String _getSortShortLabel(String sort) {
    switch (sort) {
      case 'supported':
        return 'Supported';
      case 'urgency':
        return 'Urgency';
      case 'solved':
        return 'Solved';
      case 'newest':
      default:
        return 'Latest';
    }
  }

  String _formatSocialTimeAgo(DateTime? dt) {
    if (dt == null) return 'Just now';
    final diff = DateTime.now().difference(dt.toLocal());
    if (diff.inSeconds < 60) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return DateFormat('dd MMM').format(dt.toLocal());
  }

  void _triggerDoubleTapSupport(ReportModel report, FeedReportsNotifier feedNotifier) {
    HapticFeedback.mediumImpact();
    ref.read(audioServiceProvider).playSuccessSound();
    setState(() {
      _heartBurstPostIds.add(report.id);
      _selectedPostReaction[report.id] = 'LOVE';
    });
    feedNotifier.supportReport(report.id);
    Future.delayed(const Duration(milliseconds: 900), () {
      if (mounted) {
        setState(() => _heartBurstPostIds.remove(report.id));
      }
    });
  }

  void _openPostMoreMenu(BuildContext context, ReportModel report) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final auth = ref.read(authNotifierProvider);
    final curUser = auth.user;
    final isAdmin = curUser != null && (auth.isAdmin || curUser.isAdminRole);
    final canDelete = curUser != null &&
        (curUser.id == report.reporterId ||
            (curUser.email.toLowerCase() == (report.reporterEmail ?? '').toLowerCase()) ||
            isAdmin);
    final canWarnAuthor = isAdmin &&
        report.reporterId.isNotEmpty &&
        report.reporterId != curUser.id;

    showModalBottomSheet(
      context: context,
      backgroundColor: isDark ? AppColors.surfaceDark : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 4,
                margin: const EdgeInsets.only(bottom: 14),
                decoration: BoxDecoration(
                  color: isDark ? AppColors.borderDark : Colors.grey.shade300,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
              ListTile(
                leading: const Icon(Icons.open_in_new_rounded, color: AppColors.primary),
                title: const Text('Inspect Full Case & Timeline', style: TextStyle(fontWeight: FontWeight.w700)),
                onTap: () {
                  Navigator.pop(ctx);
                  context.push('/app/report/${report.id}');
                },
              ),
              ListTile(
                leading: Icon(
                  _bookmarkedPostIds.contains(report.id)
                      ? Icons.bookmark_rounded
                      : Icons.bookmark_border_rounded,
                  color: AppColors.primary,
                ),
                title: Text(
                  _bookmarkedPostIds.contains(report.id) ? 'Remove from Saved Posts' : 'Save Post to Bookmarks',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() {
                    if (_bookmarkedPostIds.contains(report.id)) {
                      _bookmarkedPostIds.remove(report.id);
                    } else {
                      _bookmarkedPostIds.add(report.id);
                    }
                  });
                },
              ),
              ListTile(
                leading: const Icon(Icons.share_outlined, color: Color(0xFF0284C7)),
                title: const Text('Share Post to Community', style: TextStyle(fontWeight: FontWeight.w700)),
                onTap: () {
                  Navigator.pop(ctx);
                  _openShareSheet(context, report);
                },
              ),
              if (curUser != null && curUser.id != report.reporterId)
                ListTile(
                  leading: const Icon(Icons.flag_outlined, color: Color(0xFFD97706)),
                  title: const Text(
                    'Report Post (Hate Speech / Fraud / Abuse)',
                    style: TextStyle(fontWeight: FontWeight.w700),
                  ),
                  onTap: () {
                    Navigator.pop(ctx);
                    _openReportContentDialog(
                      context,
                      report.id,
                      label: report.title,
                    );
                  },
                ),
              if (canWarnAuthor)
                ListTile(
                  leading: const Icon(Icons.warning_amber_rounded, color: Color(0xFFD97706)),
                  title: const Text(
                    'Warn Author (Hate Speech)',
                    style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFFD97706)),
                  ),
                  onTap: () async {
                    Navigator.pop(ctx);
                    try {
                      final dio = ref.read(dioClientProvider).dio;
                      await dio.post(
                        '/api/users/${report.reporterId}/warn/',
                        data: {
                          'category': 'HATE_SPEECH',
                          'reportId': report.id,
                        },
                      );
                      if (!context.mounted) return;
                      showPhoneTopNotificationBanner(
                        context,
                        title: 'Warning Issued',
                        message: 'Official hate-speech warning sent to ${report.reporterName ?? 'user'}.',
                      );
                    } catch (_) {}
                  },
                ),
              if (canDelete)
                ListTile(
                  leading: const Icon(Icons.delete_outline_rounded, color: AppColors.accentRed),
                  title: const Text(
                    'Delete Post',
                    style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.accentRed),
                  ),
                  onTap: () async {
                    Navigator.pop(ctx);
                    try {
                      final dio = ref.read(dioClientProvider).dio;
                      await dio.delete('/api/reports/${report.id}/');
                      if (!context.mounted) return;
                      ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
                      showPhoneTopNotificationBanner(
                        context,
                        title: 'Post Deleted',
                        message: '"${report.title}" was removed from the feed.',
                      );
                    } catch (_) {}
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _openEditCommentDialog(
    BuildContext context,
    String reportId,
    String commentId,
    String currentContent,
  ) {
    final controller = TextEditingController(text: currentContent);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Comment', style: TextStyle(fontWeight: FontWeight.w800)),
        content: TextField(
          controller: controller,
          maxLines: 4,
          minLines: 2,
          autofocus: true,
          decoration: const InputDecoration(
            hintText: 'Update your comment...',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              final nextText = controller.text.trim();
              if (nextText.isEmpty) return;
              Navigator.pop(ctx);
              final ok = await ref
                  .read(feedReportsProvider.notifier)
                  .editCommentInline(reportId, commentId, nextText);
              if (!context.mounted) return;
              showPhoneTopNotificationBanner(
                context,
                title: ok ? 'Comment Updated' : 'Update Failed',
                message: ok
                    ? 'Your comment has been updated.'
                    : 'Could not update comment. Please try again.',
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
            ),
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  void _openReportContentDialog(
    BuildContext context,
    String reportId, {
    String? commentId,
    required String label,
  }) {
    String selectedCategory = 'HATE_SPEECH';
    final reasonController = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            commentId != null ? 'Report Comment to Admin' : 'Report Post to Admin',
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Flagging "$label" for Administrator review.',
                  style: const TextStyle(fontSize: 12.5, color: Colors.black54),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: selectedCategory,
                  decoration: const InputDecoration(
                    labelText: 'Reason Category',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                  items: const [
                    DropdownMenuItem(value: 'HATE_SPEECH', child: Text('Hate Speech / Abuse')),
                    DropdownMenuItem(value: 'FRAUD', child: Text('Fraud / Scam / Impersonation')),
                    DropdownMenuItem(value: 'HARASSMENT', child: Text('Harassment / Threats')),
                    DropdownMenuItem(value: 'SPAM', child: Text('Spam / Misleading')),
                    DropdownMenuItem(value: 'OTHER', child: Text('Other Bad Act')),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      setDialogState(() => selectedCategory = val);
                    }
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: reasonController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Details (Optional)',
                    hintText: 'Describe what happened...',
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () async {
                Navigator.pop(ctx);
                final ok = await ref.read(feedReportsProvider.notifier).flagContent(
                      reportId,
                      category: selectedCategory,
                      reason: reasonController.text.trim(),
                      commentId: commentId,
                    );
                if (!context.mounted) return;
                showPhoneTopNotificationBanner(
                  context,
                  title: ok ? 'Report Submitted' : 'Submission Failed',
                  message: ok
                      ? 'Submitted to Fix9ja Administrators for moderation review.'
                      : 'Could not submit report. Please sign in and try again.',
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFD97706),
                foregroundColor: Colors.white,
              ),
              child: const Text('Submit'),
            ),
          ],
        ),
      ),
    );
  }

  // 5. Authentic Instagram & Facebook Social Post Card
  Widget _buildAdvancedReportCard(BuildContext context, ReportModel report, FeedReportsNotifier feedNotifier) {
    final storiesState = ref.watch(civicStoriesProvider);
    final auth = ref.watch(authNotifierProvider);
    final curUser = auth.user;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final isMe = curUser != null &&
        (report.reporterId == curUser.id ||
            (curUser.email.isNotEmpty &&
                report.reporterEmail != null &&
                curUser.email.toLowerCase() == report.reporterEmail!.toLowerCase()) ||
            (curUser.name != null &&
                curUser.name!.isNotEmpty &&
                curUser.name!.toLowerCase() == (report.reporterName ?? '').toLowerCase()));

    final rawName = isMe ? (curUser.name ?? report.reporterName) : report.reporterName;
   final displayReporterName =
    (rawName?.trim().isNotEmpty == true &&
            !{
              'Resident',
              'Community Resident',
              'Community Guest',
              'Citizen',
              'Chidi Okafor',
            }.contains(rawName?.trim()))
        ? rawName!.trim()
      : (isMe
    ? (curUser.name?.trim() ?? '').isNotEmpty
        ? curUser.name!.trim()
        : (report.reporterEmail?.split('@').first ?? 'Resident')
    : (report.reporterEmail?.split('@').first ?? 'Resident'));
    final displayAvatar = isMe ? (curUser.avatar ?? report.reporterAvatar) : report.reporterAvatar;

    final matchingStoryIdx = storiesState.groups.indexWhere(
      (g) => g.userName.toLowerCase().contains(displayReporterName.split(' ').first.toLowerCase()),
    );
    final hasActiveStory = matchingStoryIdx >= 0;

    final isBookmarked = _bookmarkedPostIds.contains(report.id);
    final showHeartBurst = _heartBurstPostIds.contains(report.id);
    final showReactionTray = _expandedReactionTrayIds.contains(report.id);
    final activeRx = _selectedPostReaction[report.id];

    final totalEngagement = report.supportCount + report.reactionsCount;
    final isActuallyLive = AppConfig.videoAndLiveBroadcastUiEnabled &&
        report.isLive &&
        (report.videoUrl == null || report.videoUrl!.trim().isEmpty);
    final showReplayStage = AppConfig.liveReplaySavingAndPlaybackEnabled &&
        (report.isReplayProcessing ||
            (report.videoUrl != null && report.videoUrl!.trim().isNotEmpty));
    final showVideoStage = isActuallyLive || showReplayStage;
    final hasMedia = showVideoStage ||
        (report.coverImage != null && report.coverImage!.isNotEmpty);

    // Collect top reaction badges to display in the social summary row
    final activeBadgeTypes = <String>[];
    if (report.supportCount > 0 || activeRx == 'LOVE') activeBadgeTypes.add('LOVE');
    for (final entry in [
      ('LIKE', (report.reactions['endorse'] ?? 0) + (report.reactions['LIKE'] ?? 0)),
      ('FIRE', (report.reactions['urgent'] ?? 0) + (report.reactions['FIRE'] ?? 0)),
      ('CLAP', (report.reactions['commend'] ?? 0) + (report.reactions['CLAP'] ?? 0)),
      ('BULB', (report.reactions['insight'] ?? 0) + (report.reactions['BULB'] ?? 0)),
      ('ALERT', (report.reactions['critical'] ?? 0) + (report.reactions['ALERT'] ?? 0)),
    ]) {
      if ((entry.$2 > 0 || activeRx == entry.$1) && !activeBadgeTypes.contains(entry.$1)) {
        activeBadgeTypes.add(entry.$1);
      }
    }
    if (activeBadgeTypes.isEmpty && totalEngagement > 0) {
      activeBadgeTypes.addAll(['LOVE', 'LIKE']);
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: isDark ? AppColors.borderDark : const Color(0xFFE2E8F0),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.28 : 0.045),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. Instagram / Facebook Author Header
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 13, 10, 11),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                GestureDetector(
                  onTap: hasActiveStory
                      ? () {
                          Navigator.push(
                            context,
                            PageRouteBuilder(
                              opaque: false,
                              pageBuilder: (_, __, ___) => CivicStoryViewerModal(
                                groups: storiesState.groups,
                                initialGroupIndex: matchingStoryIdx,
                              ),
                            ),
                          );
                        }
                      : () => context.push('/app/report/${report.id}'),
                  child: Container(
                    padding: const EdgeInsets.all(2.2),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: hasActiveStory
                          ? const LinearGradient(
                              colors: [Color(0xFF008751), Color(0xFF10B981), Color(0xFFF59E0B)],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            )
                          : LinearGradient(
                              colors: [
                                AppColors.primary.withValues(alpha: 0.45),
                                const Color(0xFF10B981).withValues(alpha: 0.25),
                              ],
                            ),
                    ),
                    child: Container(
                      padding: const EdgeInsets.all(1.5),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.surfaceDark : Colors.white,
                        shape: BoxShape.circle,
                      ),
                      child: Fix9jaAvatar(
                        avatar: displayAvatar,
                        name: displayReporterName,
                        radius: 18,
                        showVerifiedBadge: true,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: GestureDetector(
                    onTap: () => context.push('/app/report/${report.id}'),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                displayReporterName,
                                style: TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 14,
                                  letterSpacing: -0.2,
                                  color: isDark ? AppColors.textPrimaryDark : const Color(0xFF0F172A),
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(width: 4),
                            const Icon(Icons.verified_rounded, size: 14.5, color: AppColors.primary),
                            const SizedBox(width: 5),
                            Text(
                              '• ${_formatSocialTimeAgo(report.createdAt)}',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: isDark ? AppColors.textMutedDark : const Color(0xFF64748B),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            const Icon(Icons.location_on_rounded, size: 12, color: AppColors.primary),
                            const SizedBox(width: 2.5),
                            Flexible(
                              child: Text(
                                '${report.publicArea ?? 'Nigeria'} • ${report.categoryName ?? 'Civic'}',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: isDark ? AppColors.textSecondaryDark : const Color(0xFF64748B),
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 112),
                  child: Fix9jaStatusBadge(status: report.status),
                ),
                IconButton(
                  icon: Icon(
                    Icons.more_horiz_rounded,
                    size: 20,
                    color: isDark ? AppColors.textSecondaryDark : const Color(0xFF64748B),
                  ),
                  visualDensity: VisualDensity.compact,
                  padding: const EdgeInsets.all(4),
                  constraints: const BoxConstraints(),
                  onPressed: () => _openPostMoreMenu(context, report),
                ),
              ],
            ),
          ),

          // 2. Edge-to-Edge Social Media Stage (Photo, Video, Live, OR Standalone Voice Report Stage)
          if (!hasMedia && _hasPlayableAudio(report))
            Fix9jaVoiceNoteCard(
              audioSource: report.audioUrl!,
              isStandalone: true,
              reporterName: displayReporterName,
              subtitle: report.publicArea,
            ),
          if (hasMedia)
            GestureDetector(
              onDoubleTap: () => _triggerDoubleTapSupport(report, feedNotifier),
              onTap: () => context.push('/app/report/${report.id}'),
              child: Stack(
                alignment: Alignment.center,
                children: [
                  if (showVideoStage)
                    Fix9jaVideoPlayer(
                      videoUrl: report.videoUrl ?? '',
                      coverImageUrl: report.coverImage,
                      isLive: isActuallyLive,
                      replayStatus: report.replayStatus,
                      replayError: report.replayError,
                      height: 265,
                      reportId: report.id,
                      title: report.title,
                      reporterName: displayReporterName,
                      publicArea: report.publicArea,
                      createdAt: report.createdAt,
                      updatedAt: report.updatedAt,
                    )
                  else if (report.coverImage != null && report.coverImage!.isNotEmpty)
                    SizedBox(
                      height: 255,
                      width: double.infinity,
                      child: _buildCoverImage(report.coverImage!, height: 255),
                    ),

                  // Top-Left Live or Category Glass Pill
                  Positioned(
                    top: 10,
                    left: 12,
                    child: isActuallyLive
                        ? Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFFDC2626),
                              borderRadius: BorderRadius.circular(20),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.35),
                                  blurRadius: 8,
                                ),
                              ],
                            ),
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                CircleAvatar(radius: 3.5, backgroundColor: Colors.white),
                                SizedBox(width: 5),
                                Text(
                                  'LIVE BROADCAST',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 0.5,
                                  ),
                                ),
                              ],
                            ),
                          )
                        : Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.62),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.verified_outlined, size: 12, color: Color(0xFF34D399)),
                                const SizedBox(width: 4),
                                Text(
                                  report.categoryName ?? 'Civic Issue',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                  ),

                  // Multi-Photo Counter Pill (Top Right)
                  if (report.imageUrls.length > 1)
                    Positioned(
                      top: 10,
                      right: 12,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.68),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Text(
                          '1/${report.imageUrls.length}',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),

                  // Instagram Double-Tap Heart Burst Animation
                  if (showHeartBurst)
                    TweenAnimationBuilder<double>(
                      tween: Tween(begin: 0.4, end: 1.15),
                      duration: const Duration(milliseconds: 360),
                      curve: Curves.elasticOut,
                      builder: (context, scale, child) => Transform.scale(
                        scale: scale,
                        child: child,
                      ),
                      child: Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: Colors.black.withValues(alpha: 0.25),
                        ),
                        child: const Fix9jaReactionBadge(type: 'LOVE', size: 64),
                      ),
                    ),
                ],
              ),
            ),

          // 3. Instagram / Facebook Primary Action Bar (Support, Comment, Share + Bookmark)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Floating Multi-Reaction Picker Tray (if toggled)
                if (showReactionTray)
                  Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                    decoration: BoxDecoration(
                      color: isDark ? const Color(0xFF1A2F25) : Colors.white,
                      borderRadius: BorderRadius.circular(30),
                      border: Border.all(
                        color: isDark ? const Color(0xFF2D4F40) : const Color(0xFFE2E8F0),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: isDark ? 0.45 : 0.12),
                          blurRadius: 18,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        for (final item in [
                          ('LOVE', 'Support'),
                          ('LIKE', 'Endorse'),
                          ('FIRE', 'Urgent'),
                          ('CLAP', 'Commend'),
                          ('BULB', 'Insight'),
                          ('ALERT', 'Critical'),
                        ])
                          Expanded(
                            child: GestureDetector(
                              onTap: () {
                                HapticFeedback.lightImpact();
                                ref.read(audioServiceProvider).playClickSound();
                                setState(() {
                                  _selectedPostReaction[report.id] = item.$1;
                                  _expandedReactionTrayIds.remove(report.id);
                                });
                                if (item.$1 == 'LOVE') {
                                  feedNotifier.supportReport(report.id);
                                } else {
                                  feedNotifier.reactToReport(report.id, item.$1);
                                }
                              },
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Fix9jaReactionBadge(type: item.$1, size: 26),
                                  const SizedBox(height: 3),
                                  FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Text(
                                      item.$2,
                                      maxLines: 1,
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w800,
                                        color: isDark ? AppColors.textSecondaryDark : const Color(0xFF475569),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),

                // Overflow-proof Primary Action Bar (Support, +, Comment, Share + pinned Bookmark)
                Row(
                  children: [
                    Expanded(
                      child: SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        physics: const BouncingScrollPhysics(),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // Primary Support / Reaction Trigger
                            InkWell(
                              onTap: () {
                                HapticFeedback.lightImpact();
                                ref.read(audioServiceProvider).playSuccessSound();
                                setState(() {
                                  _selectedPostReaction[report.id] = activeRx ?? 'LOVE';
                                });
                                feedNotifier.supportReport(report.id);
                              },
                              onLongPress: () {
                                HapticFeedback.mediumImpact();
                                setState(() {
                                  if (showReactionTray) {
                                    _expandedReactionTrayIds.remove(report.id);
                                  } else {
                                    _expandedReactionTrayIds.add(report.id);
                                  }
                                });
                              },
                              borderRadius: BorderRadius.circular(20),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: (activeRx != null || report.supportCount > 0)
                                      ? Fix9jaReactionBadge.colorFor(activeRx ?? 'LOVE').withValues(alpha: isDark ? 0.18 : 0.1)
                                      : (isDark ? AppColors.surfaceMutedDark : const Color(0xFFF1F5F9)),
                                  borderRadius: BorderRadius.circular(20),
                                  border: Border.all(
                                    color: (activeRx != null || report.supportCount > 0)
                                        ? Fix9jaReactionBadge.colorFor(activeRx ?? 'LOVE').withValues(alpha: 0.4)
                                        : (isDark ? AppColors.borderDark : const Color(0xFFE2E8F0)),
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Fix9jaReactionBadge(type: activeRx ?? 'LOVE', size: 18),
                                    const SizedBox(width: 5),
                                    Text(
                                      Fix9jaReactionBadge.labelFor(activeRx ?? 'LOVE'),
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w800,
                                        color: (activeRx != null || report.supportCount > 0)
                                            ? Fix9jaReactionBadge.colorFor(activeRx ?? 'LOVE')
                                            : (isDark ? AppColors.textPrimaryDark : const Color(0xFF1E293B)),
                                      ),
                                    ),
                                    if (totalEngagement > 0) ...[
                                      const SizedBox(width: 4),
                                      Text(
                                        '$totalEngagement',
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w900,
                                          color: (activeRx != null || report.supportCount > 0)
                                              ? Fix9jaReactionBadge.colorFor(activeRx ?? 'LOVE')
                                              : (isDark ? AppColors.textSecondaryDark : const Color(0xFF475569)),
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),

                            // Quick Reaction Tray Toggle Button (+)
                            InkWell(
                              onTap: () {
                                HapticFeedback.selectionClick();
                                setState(() {
                                  if (showReactionTray) {
                                    _expandedReactionTrayIds.remove(report.id);
                                  } else {
                                    _expandedReactionTrayIds.add(report.id);
                                  }
                                });
                              },
                              borderRadius: BorderRadius.circular(18),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7.5, vertical: 6),
                                decoration: BoxDecoration(
                                  color: showReactionTray
                                      ? AppColors.primary.withValues(alpha: 0.15)
                                      : (isDark ? AppColors.surfaceMutedDark : const Color(0xFFF1F5F9)),
                                  borderRadius: BorderRadius.circular(18),
                                  border: Border.all(
                                    color: showReactionTray
                                        ? AppColors.primary
                                        : (isDark ? AppColors.borderDark : const Color(0xFFE2E8F0)),
                                  ),
                                ),
                                child: Icon(
                                  showReactionTray ? Icons.keyboard_arrow_up_rounded : Icons.add_reaction_outlined,
                                  size: 16.5,
                                  color: showReactionTray
                                      ? AppColors.primary
                                      : (isDark ? AppColors.textSecondaryDark : const Color(0xFF475569)),
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),

                            // Comment Action Pill (Opens inline comments directly under post!)
                            InkWell(
                              onTap: () {
                                HapticFeedback.selectionClick();
                                setState(() {
                                  if (_expandedCommentPostIds.contains(report.id)) {
                                    _expandedCommentPostIds.remove(report.id);
                                  } else {
                                    _expandedCommentPostIds.add(report.id);
                                  }
                                });
                              },
                              borderRadius: BorderRadius.circular(20),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: _expandedCommentPostIds.contains(report.id)
                                      ? AppColors.primary.withValues(alpha: isDark ? 0.22 : 0.1)
                                      : (isDark ? AppColors.surfaceMutedDark : const Color(0xFFF1F5F9)),
                                  borderRadius: BorderRadius.circular(20),
                                  border: _expandedCommentPostIds.contains(report.id)
                                      ? Border.all(color: AppColors.primary.withValues(alpha: 0.45))
                                      : null,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.mode_comment_outlined,
                                      size: 15.5,
                                      color: _expandedCommentPostIds.contains(report.id)
                                          ? AppColors.primary
                                          : (isDark ? AppColors.textPrimaryDark : const Color(0xFF1E293B)),
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      report.commentsCount > 0 ? '${report.commentsCount}' : 'Comment',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: _expandedCommentPostIds.contains(report.id)
                                            ? AppColors.primary
                                            : (isDark ? AppColors.textPrimaryDark : const Color(0xFF1E293B)),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),

                            // Share Action Pill
                            InkWell(
                              onTap: () => _openShareSheet(context, report),
                              borderRadius: BorderRadius.circular(20),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 9.5, vertical: 6),
                                decoration: BoxDecoration(
                                  color: isDark ? AppColors.surfaceMutedDark : const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Icon(
                                  Icons.send_rounded,
                                  size: 15.5,
                                  color: isDark ? AppColors.textPrimaryDark : const Color(0xFF1E293B),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),

                    // Bookmark Button (Always pinned cleanly on right)
                    IconButton(
                      icon: Icon(
                        isBookmarked ? Icons.bookmark_rounded : Icons.bookmark_border_rounded,
                        size: 21,
                        color: isBookmarked
                            ? AppColors.primary
                            : (isDark ? AppColors.textSecondaryDark : const Color(0xFF475569)),
                      ),
                      visualDensity: VisualDensity.compact,
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(minWidth: 28, minHeight: 28),
                      onPressed: () {
                        HapticFeedback.selectionClick();
                        setState(() {
                          if (isBookmarked) {
                            _bookmarkedPostIds.remove(report.id);
                          } else {
                            _bookmarkedPostIds.add(report.id);
                          }
                        });
                      },
                    ),
                  ],
                ),
              ],
            ),
          ),

          // 4. Stacked Reaction Medallions & Endorsement Summary + Caption + Official Update + Comment Preview
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 4, 14, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (totalEngagement > 0 || activeBadgeTypes.isNotEmpty) ...[
                  Row(
                    children: [
                      SizedBox(
                        width: (activeBadgeTypes.take(3).length * 14.0) + 8,
                        height: 20,
                        child: Stack(
                          children: List.generate(activeBadgeTypes.take(3).length, (idx) {
                            return Positioned(
                              left: idx * 13.0,
                              child: Container(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: isDark ? AppColors.surfaceDark : Colors.white,
                                    width: 1.5,
                                  ),
                                ),
                                child: Fix9jaReactionBadge(
                                  type: activeBadgeTypes[idx],
                                  size: 16,
                                ),
                              ),
                            );
                          }),
                        ),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          '$totalEngagement Community Endorsement${totalEngagement == 1 ? '' : 's'}${activeRx != null ? ' • You reacted' : ''}',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: isDark ? AppColors.textPrimaryDark : const Color(0xFF0F172A),
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 7),
                ],

                // Instagram / Facebook Rich Caption Block (Author + Bold Title + Description)
                GestureDetector(
                  onTap: () => context.push('/app/report/${report.id}'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        report.title,
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          height: 1.28,
                          color: isDark ? AppColors.textPrimaryDark : const Color(0xFF0F172A),
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        report.description,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 13.2,
                          height: 1.42,
                          color: isDark ? AppColors.textSecondaryDark : const Color(0xFF334155),
                        ),
                      ),
                    ],
                  ),
                ),

                // 3.5 Attached Resident Voice Note Strip (shown when posted alongside photo or video)
                if (hasMedia && _hasPlayableAudio(report)) ...[
                  Fix9jaVoiceNoteCard(
                    audioSource: report.audioUrl!,
                    isStandalone: false,
                    reporterName: displayReporterName,
                  ),
                ],

                // Official Agency Update Banner (Dark-Mode Adaptive)
                if (report.publicResponses.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                    decoration: BoxDecoration(
                      color: isDark
                          ? const Color(0xFF064E3B).withValues(alpha: 0.35)
                          : const Color(0xFFF0FDF4),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: isDark
                            ? const Color(0xFF10B981).withValues(alpha: 0.35)
                            : const Color(0xFFA7F3D0),
                      ),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Padding(
                          padding: const EdgeInsets.only(top: 1),
                          child: Icon(
                            Icons.verified_rounded,
                            size: 15,
                            color: isDark ? const Color(0xFF34D399) : AppColors.primary,
                          ),
                        ),
                        const SizedBox(width: 7),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Official Update • ${report.publicResponses.last.authorName ?? "Municipal Desk"}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? const Color(0xFF6EE7B7) : const Color(0xFF065F46),
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                report.publicResponses.last.content,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12,
                                  height: 1.35,
                                  color: isDark ? const Color(0xFFD1FAE5) : const Color(0xFF064E3B),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],

                // Compact Quick Reaction Strip (Instagram / Facebook Civic Pills)
                const SizedBox(height: 10),
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      _buildEmojiReactionBtn(
                        emoji: 'LOVE',
                        label: 'Support',
                        count: report.supportCount,
                        isSelected: activeRx == 'LOVE',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playSuccessSound();
                          setState(() => _selectedPostReaction[report.id] = 'LOVE');
                          feedNotifier.supportReport(report.id);
                        },
                      ),
                      const SizedBox(width: 6),
                      _buildEmojiReactionBtn(
                        emoji: 'LIKE',
                        label: 'Endorse',
                        count: (report.reactions['endorse'] ?? 0) + (report.reactions['LIKE'] ?? 0),
                        isSelected: activeRx == 'LIKE',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playClickSound();
                          setState(() => _selectedPostReaction[report.id] = 'LIKE');
                          feedNotifier.reactToReport(report.id, 'LIKE');
                        },
                      ),
                      const SizedBox(width: 6),
                      _buildEmojiReactionBtn(
                        emoji: 'FIRE',
                        label: 'Urgent',
                        count: (report.reactions['urgent'] ?? 0) + (report.reactions['FIRE'] ?? 0),
                        isSelected: activeRx == 'FIRE',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playClickSound();
                          setState(() => _selectedPostReaction[report.id] = 'FIRE');
                          feedNotifier.reactToReport(report.id, 'FIRE');
                        },
                      ),
                      const SizedBox(width: 6),
                      _buildEmojiReactionBtn(
                        emoji: 'CLAP',
                        label: 'Commend',
                        count: (report.reactions['commend'] ?? 0) + (report.reactions['CLAP'] ?? 0),
                        isSelected: activeRx == 'CLAP',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playClickSound();
                          setState(() => _selectedPostReaction[report.id] = 'CLAP');
                          feedNotifier.reactToReport(report.id, 'CLAP');
                        },
                      ),
                      const SizedBox(width: 6),
                      _buildEmojiReactionBtn(
                        emoji: 'BULB',
                        label: 'Insight',
                        count: (report.reactions['insight'] ?? 0) + (report.reactions['BULB'] ?? 0),
                        isSelected: activeRx == 'BULB',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playClickSound();
                          setState(() => _selectedPostReaction[report.id] = 'BULB');
                          feedNotifier.reactToReport(report.id, 'BULB');
                        },
                      ),
                      const SizedBox(width: 6),
                      _buildEmojiReactionBtn(
                        emoji: 'ALERT',
                        label: 'Critical',
                        count: (report.reactions['critical'] ?? 0) + (report.reactions['ALERT'] ?? 0),
                        isSelected: activeRx == 'ALERT',
                        onTap: () {
                          HapticFeedback.lightImpact();
                          ref.read(audioServiceProvider).playClickSound();
                          setState(() => _selectedPostReaction[report.id] = 'ALERT');
                          feedNotifier.reactToReport(report.id, 'ALERT');
                        },
                      ),
                    ],
                  ),
                ),

                // Inline Comments Section Directly Under Post (View, Reply, Delete & Comment without leaving Feed!)
                Builder(
                  builder: (ctx) {
                    final isExpanded = _expandedCommentPostIds.contains(report.id);
                    final allComments = report.comments;
                    final visibleComments = isExpanded
                        ? allComments
                        : (allComments.length > 2
                            ? allComments.sublist(allComments.length - 2)
                            : allComments);
                    final replyingTo = _inlineReplyingTo[report.id];
                    final isSending = _submittingInlineCommentIds.contains(report.id);
                    final commentCtrl = _commentControllerFor(report.id);
                    final commentFocus = _commentFocusFor(report.id);

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        if (allComments.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          if (allComments.length > 2 || isExpanded)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: GestureDetector(
                                onTap: () {
                                  setState(() {
                                    if (isExpanded) {
                                      _expandedCommentPostIds.remove(report.id);
                                    } else {
                                      _expandedCommentPostIds.add(report.id);
                                    }
                                  });
                                },
                                child: Text(
                                  isExpanded
                                      ? 'Hide comments'
                                      : 'View all ${report.commentsCount > allComments.length ? report.commentsCount : allComments.length} comments',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: isDark ? const Color(0xFF6EE7B7) : AppColors.primary,
                                  ),
                                ),
                              ),
                            ),
                          ...visibleComments.map((c) {
                            final canDeleteComment = curUser != null &&
                                (curUser.id == c.userId ||
                                    auth.isAdmin ||
                                    curUser.isAdminRole);
                            return Container(
                              margin: const EdgeInsets.only(bottom: 6),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                              decoration: BoxDecoration(
                                color: isDark
                                    ? AppColors.surfaceMutedDark.withValues(alpha: 0.65)
                                    : const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(
                                  color: isDark ? AppColors.borderDark : const Color(0xFFE2E8F0),
                                ),
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Fix9jaAvatar(
                                    avatar: c.userAvatar,
                                    name: c.userName ?? 'Resident',
                                    radius: 13,
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Flexible(
                                              child: Text(
                                                c.userName ?? 'Resident',
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w800,
                                                  color: isDark ? AppColors.textPrimaryDark : const Color(0xFF0F172A),
                                                ),
                                              ),
                                            ),
                                            const SizedBox(width: 6),
                                            Text(
                                              _formatSocialTimeAgo(c.createdAt),
                                              style: TextStyle(
                                                fontSize: 10.5,
                                                color: isDark ? AppColors.textMutedDark : const Color(0xFF64748B),
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          c.content,
                                          style: TextStyle(
                                            fontSize: 12.5,
                                            height: 1.35,
                                            color: isDark ? AppColors.textSecondaryDark : const Color(0xFF334155),
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Wrap(
                                          spacing: 12,
                                          runSpacing: 2,
                                          children: [
                                            InkWell(
                                              onTap: () {
                                                ref.read(audioServiceProvider).playClickSound();
                                                setState(() {
                                                  _expandedCommentPostIds.add(report.id);
                                                  _inlineReplyingTo[report.id] = c;
                                                });
                                                commentFocus.requestFocus();
                                              },
                                              child: Text(
                                                'Reply',
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w700,
                                                  color: isDark ? const Color(0xFF6EE7B7) : AppColors.primary,
                                                ),
                                              ),
                                            ),
                                            if (curUser != null && curUser.id == c.userId)
                                              InkWell(
                                                onTap: () {
                                                  ref.read(audioServiceProvider).playClickSound();
                                                  _openEditCommentDialog(
                                                    context,
                                                    report.id,
                                                    c.id,
                                                    c.content,
                                                  );
                                                },
                                                child: Text(
                                                  'Edit',
                                                  style: TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: isDark ? const Color(0xFF93C5FD) : const Color(0xFF0284C7),
                                                  ),
                                                ),
                                              ),
                                            if (curUser != null && curUser.id != c.userId)
                                              InkWell(
                                                onTap: () {
                                                  ref.read(audioServiceProvider).playClickSound();
                                                  _openReportContentDialog(
                                                    context,
                                                    report.id,
                                                    commentId: c.id,
                                                    label: 'comment by ${c.userName ?? 'Resident'}',
                                                  );
                                                },
                                                child: const Text(
                                                  'Report',
                                                  style: TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: Color(0xFFD97706),
                                                  ),
                                                ),
                                              ),
                                            if (canDeleteComment)
                                              InkWell(
                                                onTap: () async {
                                                  ref.read(audioServiceProvider).playClickSound();
                                                  await feedNotifier.deleteCommentInline(report.id, c.id);
                                                },
                                                child: const Text(
                                                  'Delete',
                                                  style: TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: AppColors.accentRed,
                                                  ),
                                                ),
                                              ),
                                          ],
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ] else if (isExpanded) ...[
                          const SizedBox(height: 8),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text(
                              'No comments yet. Be the first to comment below.',
                              style: TextStyle(
                                fontSize: 11.5,
                                color: isDark ? AppColors.textMutedDark : const Color(0xFF64748B),
                              ),
                            ),
                          ),
                        ],

                        if (replyingTo != null) ...[
                          const SizedBox(height: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: isDark
                                  ? const Color(0xFF064E3B).withValues(alpha: 0.45)
                                  : AppColors.primarySoft,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.reply_rounded, size: 13, color: AppColors.primary),
                                const SizedBox(width: 5),
                                Expanded(
                                  child: Text(
                                    'Replying to @${replyingTo.userName ?? 'Resident'}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: isDark ? const Color(0xFF6EE7B7) : AppColors.primaryDark,
                                    ),
                                  ),
                                ),
                                GestureDetector(
                                  onTap: () => setState(() => _inlineReplyingTo[report.id] = null),
                                  child: Icon(
                                    Icons.close_rounded,
                                    size: 15,
                                    color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],

                        const SizedBox(height: 8),
                        // Advanced Multiline Comment Composer with Dynamic Enabled/Disabled Send & Retry
                        ValueListenableBuilder<TextEditingValue>(
                          valueListenable: commentCtrl,
                          builder: (context, textVal, _) {
                            final hasText = textVal.text.trim().isNotEmpty;
                            final canSend = hasText && !isSending;
                            final inlineErr = _inlineCommentErrors[report.id];

                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  padding: const EdgeInsets.fromLTRB(10, 5, 6, 5),
                                  decoration: BoxDecoration(
                                    color: isDark
                                        ? AppColors.surfaceMutedDark.withValues(alpha: 0.7)
                                        : const Color(0xFFF8FAFC),
                                    borderRadius: BorderRadius.circular(18),
                                    border: Border.all(
                                      color: inlineErr != null
                                          ? AppColors.accentRed.withValues(alpha: 0.55)
                                          : (hasText
                                              ? AppColors.primary.withValues(alpha: 0.45)
                                              : (isDark ? AppColors.borderDark : const Color(0xFFE2E8F0))),
                                    ),
                                  ),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Padding(
                                        padding: const EdgeInsets.only(bottom: 5),
                                        child: Fix9jaAvatar(
                                          avatar: curUser?.avatar,
                                          name: curUser?.name ?? 'Me',
                                          radius: 13,
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: TextField(
                                          controller: commentCtrl,
                                          focusNode: commentFocus,
                                          minLines: 1,
                                          maxLines: 4,
                                          keyboardType: TextInputType.multiline,
                                          textInputAction: TextInputAction.newline,
                                          style: TextStyle(
                                            fontSize: 13,
                                            height: 1.35,
                                            color: isDark ? AppColors.textPrimaryDark : const Color(0xFF0F172A),
                                          ),
                                          decoration: InputDecoration(
                                            hintText: replyingTo != null
                                                ? 'Reply to @${replyingTo.userName ?? 'Resident'}...'
                                                : 'Write a comment...',
                                            hintStyle: TextStyle(
                                              fontSize: 12.5,
                                              color: isDark ? AppColors.textMutedDark : const Color(0xFF94A3B8),
                                            ),
                                            border: InputBorder.none,
                                            isDense: true,
                                            contentPadding: const EdgeInsets.symmetric(vertical: 7),
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Semantics(
                                        button: true,
                                        enabled: canSend,
                                        label: 'Send comment',
                                        child: Material(
                                          color: canSend
                                              ? AppColors.primary
                                              : (isDark ? AppColors.borderDark : const Color(0xFFE2E8F0)),
                                          shape: const CircleBorder(),
                                          child: InkWell(
                                            customBorder: const CircleBorder(),
                                            onTap: canSend
                                                ? () => _submitInlineComment(report, feedNotifier)
                                                : null,
                                            child: SizedBox(
                                              width: 34,
                                              height: 34,
                                              child: Center(
                                                child: isSending
                                                    ? const SizedBox(
                                                        width: 15,
                                                        height: 15,
                                                        child: CircularProgressIndicator(
                                                          strokeWidth: 2,
                                                          color: Colors.white,
                                                        ),
                                                      )
                                                    : Icon(
                                                        Icons.send_rounded,
                                                        size: 16,
                                                        color: canSend
                                                            ? Colors.white
                                                            : (isDark ? AppColors.textMutedDark : const Color(0xFF94A3B8)),
                                                      ),
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                if (inlineErr != null) ...[
                                  const SizedBox(height: 5),
                                  Row(
                                    children: [
                                      const Icon(Icons.error_outline_rounded, size: 13.5, color: AppColors.accentRed),
                                      const SizedBox(width: 4),
                                      Expanded(
                                        child: Text(
                                          inlineErr,
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            color: AppColors.accentRed,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ),
                                      TextButton(
                                        onPressed: isSending
                                            ? null
                                            : () => _submitInlineComment(report, feedNotifier),
                                        style: TextButton.styleFrom(
                                          visualDensity: VisualDensity.compact,
                                          padding: const EdgeInsets.symmetric(horizontal: 8),
                                          minimumSize: Size.zero,
                                        ),
                                        child: const Text(
                                          'Retry',
                                          style: TextStyle(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.primary,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            );
                          },
                        ),
                      ],
                    );
                  },
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmojiReactionBtn({
    required String emoji,
    required String label,
    required int count,
    bool isSelected = false,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final hasCount = count > 0 || isSelected;
    final accentColor = Fix9jaReactionBadge.colorFor(emoji);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
        decoration: BoxDecoration(
          color: hasCount
              ? accentColor.withValues(alpha: isDark ? 0.18 : 0.1)
              : (isDark ? AppColors.surfaceMutedDark : AppColors.surfaceLight),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: hasCount
                ? accentColor.withValues(alpha: 0.45)
                : (isDark ? AppColors.borderDark : AppColors.borderLight),
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Fix9jaReactionBadge(type: emoji, size: 16),
            const SizedBox(width: 5),
            Text(
              count > 0 ? '$label · $count' : label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: hasCount ? FontWeight.w800 : FontWeight.w600,
                color: hasCount
                    ? accentColor
                    : (isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCoverImage(String url, {double height = 255}) {
    final trimmed = url.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      final resolvedUrl = (trimmed.startsWith('http://localhost:8000/') || trimmed.startsWith('http://127.0.0.1:8000/'))
          ? '${AppConfig.apiBaseUrl}${Uri.parse(trimmed).path}'
          : trimmed;
      return CachedNetworkImage(
        imageUrl: resolvedUrl,
        height: height,
        width: double.infinity,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(height: height, color: AppColors.shimmerBase),
        errorWidget: (_, __, ___) => Container(
          height: height,
          width: double.infinity,
          color: AppColors.surfaceMutedLight,
          child: Center(
            child: Icon(Icons.broken_image_outlined, size: 32, color: AppColors.textMutedLight),
          ),
        ),
      );
    } else if (trimmed.startsWith('/media/')) {
      final fullUrl = '${AppConfig.apiBaseUrl}$trimmed';
      return CachedNetworkImage(
        imageUrl: fullUrl,
        height: height,
        width: double.infinity,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(height: height, color: AppColors.shimmerBase),
        errorWidget: (_, __, ___) => Container(
          height: height,
          width: double.infinity,
          color: AppColors.surfaceMutedLight,
          child: Center(
            child: Icon(Icons.broken_image_outlined, size: 32, color: AppColors.textMutedLight),
          ),
        ),
      );
    } else if (trimmed.startsWith('data:image/')) {
      try {
        final commaIdx = trimmed.indexOf(',');
        final base64Str = commaIdx != -1 ? trimmed.substring(commaIdx + 1) : trimmed;
        final bytes = base64Decode(base64Str);
        return Image.memory(bytes, height: height, width: double.infinity, fit: BoxFit.cover);
      } catch (_) {}
    } else if (trimmed.startsWith('assets/')) {
      return Image.asset(trimmed, height: height, width: double.infinity, fit: BoxFit.cover);
    } else if (trimmed.startsWith('file://') || trimmed.startsWith('/')) {
      try {
        final cleanPath = trimmed.startsWith('file://') ? trimmed.replaceFirst('file://', '') : trimmed;
        final file = File(cleanPath);
        if (file.existsSync()) {
          return Image.file(file, height: height, width: double.infinity, fit: BoxFit.cover);
        }
      } catch (_) {}
    }
    return Container(
      height: height,
      width: double.infinity,
      color: AppColors.surfaceMutedLight,
      child: Center(
        child: Icon(Icons.image_not_supported_outlined, size: 32, color: AppColors.textMutedLight),
      ),
    );
  }
}