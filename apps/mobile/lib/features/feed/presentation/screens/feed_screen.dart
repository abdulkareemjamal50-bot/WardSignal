import 'dart:io';
import '../../../../core/config/app_config.dart';
import 'dart:convert';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/theme/theme_provider.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/category_pill.dart';
import '../../../../core/widgets/empty_state_view.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_reaction_badge.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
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
  final TextEditingController _searchController = TextEditingController();
  bool _showHowItWorks = false;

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
    _searchController.dispose();
    super.dispose();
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
                      const Text(
                        'Select Nigerian State / FCT',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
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
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.share_rounded, color: AppColors.primary, size: 24),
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
            const SizedBox(height: 20),
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: Color(0xFF25D366),
                child: Icon(Icons.chat_bubble_outline_rounded, color: Colors.white, size: 20),
              ),
              title: const Text('Share to WhatsApp Community', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: const Text('Alert neighborhood group & community executives'),
              onTap: () {
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Sharing civic report to WhatsApp...')),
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
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Composing civic alert for X...')),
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
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Sharing to Facebook...')),
                );
              },
            ),
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: AppColors.primarySoft,
                child: Icon(Icons.link_rounded, color: AppColors.primary, size: 20),
              ),
              title: const Text('Copy Fix9ja Report Link', style: TextStyle(fontWeight: FontWeight.w600)),
              subtitle: const Text('https://fix9ja.ng/report/...'),
              onTap: () {
                Navigator.pop(ctx);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Report link copied to clipboard!')),
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final feedState = ref.watch(feedReportsProvider);
    final feedNotifier = ref.read(feedReportsProvider.notifier);
    final categoriesAsync = ref.watch(categoriesProvider);
    final notifState = ref.watch(notificationsProvider);
    final authState = ref.watch(authNotifierProvider);
    final offlineQueue = ref.watch(offlineReportQueueProvider);

  ref.listen<NotificationsState>(notificationsProvider, (prev, next) {
  if (prev != null &&
      next.unreadCount > prev.unreadCount &&
      next.notifications.isNotEmpty) {
    final latest = next.notifications.first;
    showPhoneTopNotificationBanner(
      context,
      title: latest.title,
      message: latest.message,
    );
  }
});
    final reports = feedState.filteredReports;
    final isStaff = authState.isStaff;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
      appBar: AppBar(
        titleSpacing: 16,
        title: Row(
          children: [
            // App Logo: Just the icon alone without "Fix9ja" text
            Image.asset(
              'assets/images/fix9ja_icon.png',
              height: 36,
              width: 36,
              fit: BoxFit.contain,
              errorBuilder: (_, __, ___) => const Icon(
                Icons.campaign_rounded,
                color: AppColors.primary,
                size: 30,
              ),
            ),
            const SizedBox(width: 8),
            // Location Hub Selector Pill
            Flexible(
              child: InkWell(
                onTap: () => _openStatePicker(context, feedState.filters.selectedState),
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.surfaceDark : AppColors.surfaceMutedLight,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.location_on_rounded, size: 13, color: AppColors.primary),
                      const SizedBox(width: 3),
                      Flexible(
                        child: Text(
                          feedState.filters.selectedState == 'All 36 States + FCT'
                              ? (feedState.filters.selectedHub == 'NG All Nigeria' ? 'Nigeria Network' : feedState.filters.selectedHub)
                              : feedState.filters.selectedState,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(Icons.keyboard_arrow_down_rounded, size: 15, color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
        actions: [
          // Dark / Light Mode Toggle
          IconButton(
            icon: Icon(
              isDark ? Icons.light_mode_rounded : Icons.dark_mode_outlined,
              size: 20,
              color: isDark ? const Color(0xFFFBBF24) : null,
            ),
            tooltip: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
            padding: const EdgeInsets.all(6),
            constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
            onPressed: () {
              ref.read(audioServiceProvider).playClickSound();
              ref.read(themeModeProvider.notifier).toggleTheme();
            },
          ),
          // Filter Button
          IconButton(
            icon: const Icon(Icons.tune_rounded, size: 20),
            tooltip: 'Filter Feed',
            padding: const EdgeInsets.all(6),
            constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
            onPressed: () => _openAdvancedFilterSheet(context),
          ),
          // Notification Bell with Badge
          Stack(
            alignment: Alignment.center,
            children: [
              IconButton(
                icon: const Icon(Icons.notifications_none_rounded, size: 22),
                padding: const EdgeInsets.all(6),
                constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
                onPressed: () {
                  ref.read(audioServiceProvider).playNotificationSound();
                  context.push('/app/notifications');
                },
              ),
              if (notifState.unreadCount > 0)
                Positioned(
                  top: 6,
                  right: 6,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: const BoxDecoration(
                      color: AppColors.accentRed,
                      shape: BoxShape.circle,
                    ),
                    constraints: const BoxConstraints(minWidth: 15, minHeight: 15),
                    child: Text(
                      notifState.unreadCount > 9 ? '9+' : notifState.unreadCount.toString(),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 8.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          IconButton(
            icon: const Icon(Icons.help_outline_rounded, size: 20),
            padding: const EdgeInsets.all(6),
            constraints: const BoxConstraints(minWidth: 34, minHeight: 34),
            onPressed: () {
              setState(() => _showHowItWorks = !_showHowItWorks);
            },
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          // Offline Banner
          OfflineBanner(
            isOffline: false,
            pendingCount: offlineQueue.pendingCount,
            onSyncTap: () => ref.read(reportsRepositoryProvider).syncOfflineReports(),
          ),

          // Staff Dispatch Quick Banner
          if (isStaff)
            InkWell(
              onTap: () => context.push('/app/staff/queue'),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                color: const Color(0xFFEAF8EF),
                child: const Row(
                  children: [
                    Icon(Icons.shield_outlined, size: 16, color: AppColors.primary),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Staff Mode Active • Tap to open Operations Queue',
                        style: TextStyle(
                          color: AppColors.primaryDark,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Icon(Icons.chevron_right_rounded, size: 18, color: AppColors.primaryDark),
                  ],
                ),
              ),
            ),

          Expanded(
            child: RefreshIndicator(
              onRefresh: () => feedNotifier.loadReports(forceRefresh: true),
              color: AppColors.primary,
              child: ListView(
                padding: const EdgeInsets.symmetric(vertical: 8),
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

                  // 4. How Fix9ja Works (Expandable Card)
                  if (_showHowItWorks) ...[
                    _buildHowItWorksCard(),
                    const SizedBox(height: 12),
                  ],

                  // 5. Modern Unified Mobile Filter Section
                  _buildMobileFilterSection(context, feedState, feedNotifier, categoriesAsync),
                  const SizedBox(height: 14),

                  // 6. Report Cards Feed List
                  if (feedState.isLoading && feedState.reports.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 16),
                      child: Column(
                        children: [
                          ReportCardSkeleton(),
                          ReportCardSkeleton(),
                        ],
                      ),
                    )
                  else if (reports.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 16, vertical: 32),
                      child: EmptyStateView(
                        title: 'No Reports Found',
                        message: 'No civic infrastructure reports match your current filters. Tap the center + button to report a defect.',
                        icon: Icons.search_off_rounded,
                      ),
                    )
                  else
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Column(
                        children: reports.map((r) => _buildAdvancedReportCard(context, r, feedNotifier)).toList(),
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
                  const SizedBox(width: 8),
                  _buildQuickActionBtn(
                    icon: Icons.videocam_outlined,
                    label: '5m Video',
                    color: const Color(0xFF3B82F6),
                    onTap: () => context.push('/app/create?mode=video'),
                  ),
                  const SizedBox(width: 8),
                  _buildQuickActionBtn(
                    icon: Icons.mic_none_rounded,
                    label: 'Voice / AI',
                    color: const Color(0xFFF59E0B),
                    onTap: () => context.push('/app/create?mode=voice'),
                  ),
                  const SizedBox(width: 8),
                  _buildQuickActionBtn(
                    icon: Icons.sensors_rounded,
                    label: 'Go Live',
                    color: const Color(0xFFEF4444),
                    onTap: () => context.push('/app/create?mode=live'),
                  ),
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
                Text(
                  'Community Pulse',
                  style: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimaryLight,
                  ),
                ),
                const Spacer(),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: const Color(0xFFDCFCE7),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircleAvatar(radius: 3.5, backgroundColor: Color(0xFF16A34A)),
                      SizedBox(width: 4),
                      Text(
                        'Live Feed',
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF166534),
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
                    color: const Color(0xFF4F46E5),
                    bgColor: const Color(0xFFEEF2FF),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildMetricTile(
                    count: feedState.inProgressCount.toString(),
                    label: 'In Progress',
                    color: const Color(0xFF0284C7),
                    bgColor: const Color(0xFFE0F2FE),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildMetricTile(
                    count: feedState.resolvedCount.toString(),
                    label: 'Resolved',
                    color: const Color(0xFF16A34A),
                    bgColor: const Color(0xFFDCFCE7),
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
                  backgroundColor: const Color(0xFF0B192C),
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

  // 3. How Fix9ja Works
  Widget _buildHowItWorksCard() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Fix9jaCard(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.lightbulb_outline_rounded, size: 18, color: AppColors.accentAmber),
                const SizedBox(width: 6),
                const Text(
                  'How Fix9ja Works',
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
                ),
                const Spacer(),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 18),
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(),
                  onPressed: () => setState(() => _showHowItWorks = false),
                ),
              ],
            ),
            const SizedBox(height: 10),
            _buildHowStep(
              icon: Icons.photo_camera_back_outlined,
              title: '1. Capture Photo, 5-Min Video, or Live',
              desc: 'Upload photo, record voice note, or stream live to alert municipal dispatchers.',
            ),
            const SizedBox(height: 8),
            _buildHowStep(
              icon: Icons.timeline_rounded,
              title: '2. Track Progress & Public Transparency',
              desc: 'Follow real-time status updates, official agency responses, and community verification.',
            ),
            const SizedBox(height: 8),
            _buildHowStep(
              icon: Icons.verified_user_outlined,
              title: '3. Real-Time Field Dispatch',
              desc: 'Municipal field crews receive GPS coordinates and publish status updates.',
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHowStep({required IconData icon, required String title, required String desc}) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 16, color: AppColors.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5)),
              Text(desc, style: TextStyle(fontSize: 11.5, color: AppColors.textSecondaryLight)),
            ],
          ),
        ),
      ],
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
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.label_outline_rounded, color: AppColors.primary, size: 20),
                SizedBox(width: 8),
                Text('Filter by Ticket Status', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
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
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.sort_rounded, color: AppColors.primary, size: 20),
                SizedBox(width: 8),
                Text('Sort Feed By', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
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
          // Row 1: Modern Integrated Search + Advanced Filter Button
          Row(
            children: [
              Expanded(
                child: Container(
                  height: 44,
                  decoration: BoxDecoration(
                    color: AppColors.surfaceLight,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: AppColors.borderLight),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.03),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: TextField(
                    controller: _searchController,
                    onChanged: (val) => feedNotifier.setSearchQuery(val),
                    decoration: InputDecoration(
                      hintText: 'Search LGA, community, defect...',
                      hintStyle: TextStyle(fontSize: 12.5, color: AppColors.textMutedLight),
                      prefixIcon: const Icon(Icons.search_rounded, size: 19, color: AppColors.primary),
                      suffixIcon: _searchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear_rounded, size: 16),
                              onPressed: () {
                                _searchController.clear();
                                feedNotifier.setSearchQuery('');
                              },
                            )
                          : null,
                      border: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              // Advanced Filter Trigger Button with badge
              InkWell(
                onTap: () => _openAdvancedFilterSheet(context),
                borderRadius: BorderRadius.circular(22),
                child: Container(
                  height: 44,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: activeFilterCount > 0 ? AppColors.primarySoft : Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(
                      color: activeFilterCount > 0 ? AppColors.primary : AppColors.borderLight,
                      width: activeFilterCount > 0 ? 1.5 : 1.0,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.03),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.tune_rounded,
                        size: 18,
                        color: activeFilterCount > 0 ? AppColors.primary : AppColors.textPrimaryLight,
                      ),
                      if (activeFilterCount > 0) ...[
                        const SizedBox(width: 5),
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: const BoxDecoration(
                            color: AppColors.primary,
                            shape: BoxShape.circle,
                          ),
                          constraints: const BoxConstraints(minWidth: 16, minHeight: 16),
                          child: Text(
                            activeFilterCount.toString(),
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Row 2: Horizontally Scrolling Category Pills (From Django)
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

          // Row 3: Quick Filter Pills (State, Status, Sort & Reset)
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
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
                      _searchController.clear();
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: isActive ? AppColors.primarySoft : AppColors.surfaceLight,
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
                color: isActive ? AppColors.primary : AppColors.textSecondaryLight,
              ),
              const SizedBox(width: 4),
            ],
            Text(
              label,
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: isActive ? FontWeight.w800 : FontWeight.w600,
                color: isActive ? AppColors.primary : AppColors.textPrimaryLight,
              ),
            ),
            const SizedBox(width: 3),
            Icon(
              Icons.arrow_drop_down_rounded,
              size: 16,
              color: isActive ? AppColors.primary : AppColors.textMutedLight,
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

  // 5. Advanced Report Card (Zero Overflows + Emojis + TTS)
  Widget _buildAdvancedReportCard(BuildContext context, ReportModel report, FeedReportsNotifier feedNotifier) {
    final storiesState = ref.watch(civicStoriesProvider);

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      child: Fix9jaCard(
        padding: const EdgeInsets.all(14),
        onTap: () => context.push('/app/report/${report.id}'),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Reporter Header with zero overflow & story ring if active
            Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Builder(
                  builder: (ctx) {
                    final matchingIndex = storiesState.groups.indexWhere((g) =>
                        report.reporterName != null &&
                        g.userName.toLowerCase().contains(report.reporterName!.toLowerCase()));
                    final hasActiveStory = matchingIndex >= 0;

                    if (hasActiveStory) {
                      return InkWell(
                        onTap: () {
                          Navigator.push(
                            context,
                            PageRouteBuilder(
                              opaque: false,
                              pageBuilder: (_, __, ___) => CivicStoryViewerModal(
                                groups: storiesState.groups,
                                initialGroupIndex: matchingIndex,
                              ),
                            ),
                          );
                        },
                        borderRadius: BorderRadius.circular(22),
                        child: Container(
                          padding: const EdgeInsets.all(2),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              colors: [Color(0xFF008751), Color(0xFF10B981), Color(0xFFF59E0B)],
                            ),
                          ),
                          child: Container(
                            padding: const EdgeInsets.all(1.5),
                            decoration: BoxDecoration(
                              color: AppColors.surfaceLight,
                              shape: BoxShape.circle,
                            ),
                            child: Builder(
                              builder: (ctx) {
                                final auth = ref.watch(authNotifierProvider);
                                final curUser = auth.user;
                                final isMe = curUser != null && (report.reporterId == curUser.id || (curUser.name != null && curUser.name == report.reporterName));
                                return Fix9jaAvatar(
                                  avatar: isMe ? (curUser.avatar ?? report.reporterAvatar) : report.reporterAvatar,
                                  name: isMe ? (curUser.name ?? report.reporterName) : report.reporterName,
                                  radius: 17,
                                  showVerifiedBadge: true,
                                );
                              },
                            ),
                          ),
                        ),
                      );
                    }

                    return Builder(
                      builder: (ctx) {
                        final auth = ref.watch(authNotifierProvider);
                        final curUser = auth.user;
                        final isMe = curUser != null && (report.reporterId == curUser.id || (curUser.name != null && curUser.name == report.reporterName));
                        return Fix9jaAvatar(
                          avatar: isMe ? (curUser.avatar ?? report.reporterAvatar) : report.reporterAvatar,
                          name: isMe ? (curUser.name ?? report.reporterName) : report.reporterName,
                          radius: 18,
                          showVerifiedBadge: true,
                        );
                      },
                    );
                  },
                ),

                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Flexible(
                            child: Text(
                              report.reporterName ?? 'Citizen',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 13.5,
                                color: AppColors.textPrimaryLight,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: 4),
                          const Icon(Icons.verified_rounded, size: 14, color: AppColors.primary),
                        ],
                      ),
                      Text(
                        '${report.publicArea ?? 'Nigeria'} • ${report.categoryName ?? 'Civic'}',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: AppColors.textMutedLight,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 6),
                Fix9jaStatusBadge(status: report.status),
              ],
            ),
            const SizedBox(height: 10),

            // Title
            Text(
              report.title,
              style: TextStyle(
                fontSize: 15.5,
                fontWeight: FontWeight.w800,
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppColors.textPrimaryDark
                    : AppColors.textPrimaryLight,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 5),

            // Description
            Text(
              report.description,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 13,
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppColors.textSecondaryDark
                    : AppColors.textSecondaryLight,
                height: 1.35,
              ),
            ),

            // Media Evidence: Native Video Player (for Live Broadcasts & 5-Min Videos) OR Cover Photo
            if (report.videoUrl != null && report.videoUrl!.trim().isNotEmpty) ...[
              const SizedBox(height: 10),
              Fix9jaVideoPlayer(
                videoUrl: report.videoUrl!,
                coverImageUrl: report.coverImage,
                isLive: report.isLive,
                height: 215,
                reportId: report.id,
                title: report.title,
                reporterName: report.reporterName,
                publicArea: report.publicArea,
                createdAt: report.createdAt,
                updatedAt: report.updatedAt,
              ),
            ] else if (report.coverImage != null && report.coverImage!.isNotEmpty) ...[
              const SizedBox(height: 10),
              Stack(
                children: [
                  ClipRRect(
                    borderRadius: AppRadius.radiusMd,
                    child: _buildCoverImage(report.coverImage!),
                  ),
                  if (report.isLive)
                    Positioned(
                      top: 8,
                      left: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: const Color(0xFFDC2626),
                          borderRadius: BorderRadius.circular(12),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.3),
                              blurRadius: 4,
                            ),
                          ],
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            CircleAvatar(radius: 3, backgroundColor: Colors.white),
                            SizedBox(width: 4),
                            Text(
                              'LIVE RECORDED',
                              style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w900),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ],

            if (report.publicResponses.isNotEmpty) ...[
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                decoration: BoxDecoration(
                  color: const Color(0xFFF0FDF4),
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: const Color(0xFFA7F3D0)),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Padding(
                      padding: EdgeInsets.only(top: 1),
                      child: Icon(Icons.verified_rounded, size: 15, color: AppColors.primary),
                    ),
                    const SizedBox(width: 7),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Official Response • ${report.publicResponses.last.authorName ?? "Municipal Desk"}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFF065F46),
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            report.publicResponses.last.content,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12,
                              height: 1.35,
                              color: Color(0xFF064E3B),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 10),

            // Interactive 3D-Gradient Vector Reaction Bar (Web Parity)
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _buildEmojiReactionBtn(
                    emoji: 'LOVE',
                    label: 'Support',
                    count: report.supportCount,
                    onTap: () {
                      ref.read(audioServiceProvider).playSuccessSound();
                      feedNotifier.supportReport(report.id);
                    },
                  ),
                  const SizedBox(width: 6),
                  _buildEmojiReactionBtn(
                    emoji: 'LIKE',
                    label: 'Endorse',
                    count: (report.reactions['endorse'] ?? 0) + (report.reactions['LIKE'] ?? 0),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      feedNotifier.reactToReport(report.id, 'LIKE');
                    },
                  ),
                  const SizedBox(width: 6),
                  _buildEmojiReactionBtn(
                    emoji: 'FIRE',
                    label: 'Urgent',
                    count: (report.reactions['urgent'] ?? 0) + (report.reactions['FIRE'] ?? 0),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      feedNotifier.reactToReport(report.id, 'FIRE');
                    },
                  ),
                  const SizedBox(width: 6),
                  _buildEmojiReactionBtn(
                    emoji: 'CLAP',
                    label: 'Commend',
                    count: (report.reactions['commend'] ?? 0) + (report.reactions['CLAP'] ?? 0),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      feedNotifier.reactToReport(report.id, 'CLAP');
                    },
                  ),
                  const SizedBox(width: 6),
                  _buildEmojiReactionBtn(
                    emoji: 'BULB',
                    label: 'Insight',
                    count: (report.reactions['insight'] ?? 0) + (report.reactions['BULB'] ?? 0),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      feedNotifier.reactToReport(report.id, 'BULB');
                    },
                  ),
                  const SizedBox(width: 6),
                  _buildEmojiReactionBtn(
                    emoji: 'ALERT',
                    label: 'Critical',
                    count: (report.reactions['critical'] ?? 0) + (report.reactions['ALERT'] ?? 0),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      feedNotifier.reactToReport(report.id, 'ALERT');
                    },
                  ),
                ],
              ),
            ),

            const SizedBox(height: 10),
            const Divider(height: 1),
            const SizedBox(height: 8),

            // Card Footer (Comments, Share & Date)
            Row(
              children: [
                InkWell(
                  onTap: () => context.push('/app/report/${report.id}'),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                    child: Row(
                      children: [
                        Icon(Icons.chat_bubble_outline_rounded, size: 15, color: AppColors.textSecondaryLight),
                        const SizedBox(width: 4),
                        Text(
                          '${report.commentsCount} comments',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textSecondaryLight,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                InkWell(
                  onTap: () => _openShareSheet(context, report),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                    child: Row(
                      children: [
                        Icon(Icons.share_outlined, size: 15, color: AppColors.textSecondaryLight),
                        SizedBox(width: 4),
                        Text(
                          'Share',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textSecondaryLight,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Spacer(),
                Text(
                  report.createdAt != null
                      ? DateFormat('dd MMM').format(report.createdAt!.toLocal())
                      : '',
                  style: TextStyle(fontSize: 11, color: AppColors.textMutedLight),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmojiReactionBtn({
    required String emoji,
    required String label,
    required int count,
    required VoidCallback onTap,
  }) {
    final hasCount = count > 0;
    final accentColor = Fix9jaReactionBadge.colorFor(emoji);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
        decoration: BoxDecoration(
          color: hasCount ? accentColor.withValues(alpha: 0.1) : AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: hasCount ? accentColor.withValues(alpha: 0.35) : AppColors.borderLight,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Fix9jaReactionBadge(type: emoji, size: 17),
            const SizedBox(width: 5),
            Text(
              hasCount ? '$label · $count' : label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: hasCount ? FontWeight.w700 : FontWeight.w600,
                color: hasCount ? accentColor : AppColors.textSecondaryLight,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCoverImage(String url) {
    final trimmed = url.trim();
    if (trimmed.startsWith('data:image/')) {
      try {
        final commaIdx = trimmed.indexOf(',');
        final base64Str = commaIdx != -1 ? trimmed.substring(commaIdx + 1) : trimmed;
        final bytes = base64Decode(base64Str);
        return Image.memory(bytes, height: 175, width: double.infinity, fit: BoxFit.cover);
      } catch (_) {}
    } else if (trimmed.startsWith('file://') || File(trimmed).existsSync()) {
      try {
        final cleanPath = trimmed.startsWith('file://') ? trimmed.replaceFirst('file://', '') : trimmed;
        final file = File(cleanPath);
        if (file.existsSync()) {
          return Image.file(file, height: 175, width: double.infinity, fit: BoxFit.cover);
        }
      } catch (_) {}
    } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      final resolvedUrl = (trimmed.startsWith('http://localhost:8000/') || trimmed.startsWith('http://127.0.0.1:8000/'))
          ? '${AppConfig.apiBaseUrl}${Uri.parse(trimmed).path}'
          : trimmed;
      return CachedNetworkImage(
        imageUrl: resolvedUrl,
        height: 175,
        width: double.infinity,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(height: 175, color: AppColors.shimmerBase),
        errorWidget: (_, __, ___) => Image.asset('assets/images/awolowo-crater.jpg', height: 175, width: double.infinity, fit: BoxFit.cover),
      );
    } else if (trimmed.startsWith('/media/')) {
      final fullUrl = '${AppConfig.apiBaseUrl}$trimmed';
      return CachedNetworkImage(
        imageUrl: fullUrl,
        height: 175,
        width: double.infinity,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(height: 175, color: AppColors.shimmerBase),
        errorWidget: (_, __, ___) => Image.asset('assets/images/awolowo-crater.jpg', height: 175, width: double.infinity, fit: BoxFit.cover),
      );
    } else if (trimmed.startsWith('assets/')) {
      return Image.asset(trimmed, height: 175, width: double.infinity, fit: BoxFit.cover);
    }
    return Image.asset('assets/images/awolowo-crater.jpg', height: 175, width: double.infinity, fit: BoxFit.cover);
  }
}