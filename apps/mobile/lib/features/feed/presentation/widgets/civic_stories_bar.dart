import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../controllers/civic_stories_controller.dart';
import 'civic_story_viewer_modal.dart';
import 'create_civic_status_sheet.dart';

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

  void _openStoryViewer(BuildContext context, WidgetRef ref, int index, List<dynamic> groups) {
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
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      height: 112,
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        itemCount: storiesState.groups.length + 1,
        itemBuilder: (context, index) {
          if (index == 0) {
            // 1. "Your Status" / Add Status circle
            return Padding(
              padding: const EdgeInsets.only(right: 12),
              child: InkWell(
                onTap: () => _openCreateStatus(context, ref),
                borderRadius: BorderRadius.circular(36),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Stack(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(2.5),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.grey.shade300, width: 1.5),
                          ),
                          child: Fix9jaAvatar(
                            name: user?.name ?? 'Me',
                            avatar: user?.avatar,
                            radius: 25,
                          ),
                        ),
                        Positioned(
                          bottom: 0,
                          right: 0,
                          child: Container(
                            width: 20,
                            height: 20,
                            decoration: BoxDecoration(
                              color: AppColors.primary,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                            child: const Center(
                              child: Icon(Icons.add_rounded, size: 14, color: Colors.white),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 5),
                    SizedBox(
                      width: 66,
                      child: Text(
                        'Your Status',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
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

          // 2. Community civic stories
          final groupIndex = index - 1;
          final group = storiesState.groups[groupIndex];

          return Padding(
            padding: const EdgeInsets.only(right: 12),
            child: InkWell(
              onTap: () => _openStoryViewer(context, ref, groupIndex, storiesState.groups),
              borderRadius: BorderRadius.circular(36),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    padding: const EdgeInsets.all(2.5),
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: LinearGradient(
                        colors: [Color(0xFF008751), Color(0xFF10B981), Color(0xFFF59E0B)],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                    ),
                    child: Container(
                      padding: const EdgeInsets.all(2),
                      decoration: BoxDecoration(
                        color: Theme.of(context).brightness == Brightness.dark
                            ? AppColors.surfaceDark
                            : Colors.white,
                        shape: BoxShape.circle,
                      ),
                      child: Fix9jaAvatar(
                        name: group.userName,
                        avatar: group.userAvatar,
                        radius: 24,
                      ),
                    ),
                  ),
                  const SizedBox(height: 5),
                  SizedBox(
                    width: 68,
                    child: Text(
                      group.userName.split(' ').first,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: AppColors.textPrimaryLight,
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
