import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../reports/data/models/report_model.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';
import '../controllers/civic_stories_controller.dart';
import 'civic_story_viewer_modal.dart';
import 'create_civic_status_sheet.dart';

class _UnifiedProfileCircle {
  final String identityKey;
  final String userName;
  final String? userAvatar;
  final ReportModel? activeLiveReport;
  final int? storyGroupIndex;

  const _UnifiedProfileCircle({
    required this.identityKey,
    required this.userName,
    this.userAvatar,
    this.activeLiveReport,
    this.storyGroupIndex,
  });

  bool get isLive => activeLiveReport != null;
}

class CivicStoriesBar extends ConsumerWidget {
  const CivicStoriesBar({super.key});

  void _openCreateStatus(BuildContext context, WidgetRef ref) {
    ref.read(audioServiceProvider).playClickSound();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const CreateCivicStatusSheet(),
    );
  }

  void _openStoryViewer(
      BuildContext context, WidgetRef ref, int index, List<dynamic> groups) {
    ref.read(audioServiceProvider).playClickSound();
    Navigator.push(
      context,
      PageRouteBuilder(
        opaque: false,
        pageBuilder: (_, __, ___) => CivicStoryViewerModal(
          groups: groups.cast(),
          initialGroupIndex: index,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final storiesState = ref.watch(civicStoriesProvider);
    final feedState = ref.watch(feedReportsProvider);
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    // Identify whether the current user has an active live broadcast.
    // Strict truth: ONLY active live broadcasts (never completed replays with videoUrl).
    ReportModel? myActiveLive;
    final activeLiveReports = AppConfig.videoAndReplayUploadsAvailable
        ? feedState.reports
            .where((r) => r.isLive && (r.videoUrl == null || r.videoUrl!.trim().isEmpty))
            .toList()
        : const <ReportModel>[];

    // Unify active live broadcasters + 24h stories strictly by stable userId
    // so ONE user = ONE permanent profile circle (never duplicated!).
    final Map<String, _UnifiedProfileCircle> circleMap = {};

    for (final liveRep in activeLiveReports) {
      final isMe = user != null &&
          ((liveRep.reporterId.isNotEmpty && liveRep.reporterId == user.id) ||
              (user.email.isNotEmpty &&
                  liveRep.reporterEmail != null &&
                  liveRep.reporterEmail!.toLowerCase() ==
                      user.email.toLowerCase()));
      if (isMe) {
        myActiveLive ??= liveRep;
        continue;
      }

      final key = liveRep.reporterId.isNotEmpty
          ? 'uid:${liveRep.reporterId}'
          : 'name:${(liveRep.reporterName ?? 'resident').toLowerCase().trim()}';

      circleMap.putIfAbsent(
        key,
        () => _UnifiedProfileCircle(
          identityKey: key,
          userName: liveRep.reporterName ?? 'Resident',
          userAvatar: liveRep.reporterAvatar,
          activeLiveReport: liveRep,
        ),
      );
    }

    for (int i = 0; i < storiesState.groups.length; i++) {
      final g = storiesState.groups[i];
      final isMe = user != null &&
          ((g.userId.isNotEmpty && g.userId == user.id) ||
              (user.name != null &&
                  g.userName.toLowerCase() == user.name!.toLowerCase()));
      if (isMe) continue;

      final key = g.userId.isNotEmpty
          ? 'uid:${g.userId}'
          : 'name:${g.userName.toLowerCase().trim()}';

      if (circleMap.containsKey(key)) {
        final prev = circleMap[key]!;
        circleMap[key] = _UnifiedProfileCircle(
          identityKey: key,
          userName: prev.userName,
          userAvatar: prev.userAvatar ?? g.userAvatar,
          activeLiveReport: prev.activeLiveReport,
          storyGroupIndex: i,
        );
      } else {
        circleMap[key] = _UnifiedProfileCircle(
          identityKey: key,
          userName: g.userName,
          userAvatar: g.userAvatar,
          storyGroupIndex: i,
        );
      }
    }

    final unifiedCircles = circleMap.values.toList();

    return Container(
      height: 112,
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        itemCount: unifiedCircles.length + 1,
        itemBuilder: (context, index) {
          if (index == 0) {
            final isMeLive = myActiveLive != null;
            return Padding(
              padding: const EdgeInsets.only(right: 12),
              child: InkWell(
                onTap: () {
                  if (myActiveLive != null) {
                    Fix9jaVideoPlayer.openLiveRoom(context, myActiveLive);
                  } else {
                    _openCreateStatus(context, ref);
                  }
                },
                borderRadius: BorderRadius.circular(36),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Stack(
                      clipBehavior: Clip.none,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(2.5),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: isMeLive
                                ? const LinearGradient(
                                    colors: [
                                      Color(0xFFDC2626),
                                      Color(0xFFEC4899),
                                      Color(0xFFF59E0B),
                                    ],
                                  )
                                : null,
                            border: isMeLive
                                ? null
                                : Border.all(
                                    color: Colors.grey.shade300, width: 1.5),
                          ),
                          child: Container(
                            padding: const EdgeInsets.all(1.5),
                            decoration: BoxDecoration(
                              color:
                                  isDark ? AppColors.surfaceDark : Colors.white,
                              shape: BoxShape.circle,
                            ),
                            child: Fix9jaAvatar(
                              name: user?.name ?? 'Me',
                              avatar: user?.avatar,
                              radius: 24,
                            ),
                          ),
                        ),
                        if (isMeLive)
                          Positioned(
                            bottom: -2,
                            left: 0,
                            right: 0,
                            child: Center(
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 6, vertical: 1.5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFDC2626),
                                  borderRadius: BorderRadius.circular(8),
                                  border:
                                      Border.all(color: Colors.white, width: 1.5),
                                ),
                                child: const Text(
                                  'LIVE',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 8,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 0.6,
                                  ),
                                ),
                              ),
                            ),
                          )
                        else
                          Positioned(
                            bottom: 0,
                            right: 0,
                            child: Container(
                              width: 20,
                              height: 20,
                              decoration: BoxDecoration(
                                color: AppColors.primary,
                                shape: BoxShape.circle,
                                border:
                                    Border.all(color: Colors.white, width: 2),
                              ),
                              child: const Center(
                                child: Icon(Icons.add_rounded,
                                    size: 14, color: Colors.white),
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    SizedBox(
                      width: 68,
                      child: Text(
                        isMeLive ? 'You (LIVE)' : 'Your Status',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight:
                              isMeLive ? FontWeight.w800 : FontWeight.w600,
                          color: isMeLive
                              ? const Color(0xFFDC2626)
                              : (isDark
                                  ? AppColors.textPrimaryDark
                                  : AppColors.textPrimaryLight),
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }

          final circle = unifiedCircles[index - 1];
          final firstName = circle.userName.trim().split(' ').first;

          return Padding(
            padding: const EdgeInsets.only(right: 12),
            child: InkWell(
              onTap: () {
                if (circle.isLive && circle.activeLiveReport != null) {
                  ref.read(audioServiceProvider).playClickSound();
                  Fix9jaVideoPlayer.openLiveRoom(
                      context, circle.activeLiveReport!);
                } else if (circle.storyGroupIndex != null) {
                  _openStoryViewer(
                    context,
                    ref,
                    circle.storyGroupIndex!,
                    storiesState.groups,
                  );
                }
              },
              borderRadius: BorderRadius.circular(36),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(2.5),
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          gradient: circle.isLive
                              ? const LinearGradient(
                                  colors: [
                                    Color(0xFFDC2626),
                                    Color(0xFFEC4899),
                                    Color(0xFFF59E0B),
                                  ],
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                )
                              : const LinearGradient(
                                  colors: [
                                    Color(0xFF008751),
                                    Color(0xFF10B981),
                                    Color(0xFFF59E0B),
                                  ],
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                ),
                        ),
                        child: Container(
                          padding: const EdgeInsets.all(2),
                          decoration: BoxDecoration(
                            color: isDark ? AppColors.surfaceDark : Colors.white,
                            shape: BoxShape.circle,
                          ),
                          child: Fix9jaAvatar(
                            name: circle.userName,
                            avatar: circle.userAvatar,
                            radius: 24,
                          ),
                        ),
                      ),
                      if (circle.isLive)
                        Positioned(
                          bottom: -2,
                          left: 0,
                          right: 0,
                          child: Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 6, vertical: 1.5),
                              decoration: BoxDecoration(
                                color: const Color(0xFFDC2626),
                                borderRadius: BorderRadius.circular(8),
                                border:
                                    Border.all(color: Colors.white, width: 1.5),
                              ),
                              child: const Text(
                                'LIVE',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 8,
                                  fontWeight: FontWeight.w900,
                                  letterSpacing: 0.6,
                                ),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  SizedBox(
                    width: 68,
                    child: Text(
                      firstName.isNotEmpty ? firstName : 'Resident',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight:
                            circle.isLive ? FontWeight.w800 : FontWeight.w600,
                        color: circle.isLive
                            ? const Color(0xFFDC2626)
                            : (isDark
                                ? AppColors.textPrimaryDark
                                : AppColors.textPrimaryLight),
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
