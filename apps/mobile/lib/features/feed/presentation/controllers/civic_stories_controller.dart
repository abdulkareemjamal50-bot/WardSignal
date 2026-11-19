import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import '../../../../core/storage/cache_storage_service.dart';
import '../../data/models/civic_story_model.dart';

class CivicStoriesState {
  final List<UserStoryGroup> groups;
  final bool isLoading;

  CivicStoriesState({
    required this.groups,
    this.isLoading = false,
  });

  CivicStoriesState copyWith({
    List<UserStoryGroup>? groups,
    bool? isLoading,
  }) {
    return CivicStoriesState(
      groups: groups ?? this.groups,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class CivicStoriesNotifier extends StateNotifier<CivicStoriesState> {
  CivicStoriesNotifier() : super(CivicStoriesState(groups: _getInitialSeedStories())) {
    _loadCachedStories();
  }

  static const String _storageKey = 'fix9ja_civic_stories_cache';

  static List<UserStoryGroup> _getInitialSeedStories() {
    final now = DateTime.now();
    return [
      UserStoryGroup(
        userId: 'seed-chidi',
        userName: 'Chidi Okonkwo',
        location: 'Independence Layout, Enugu',
        slides: [
          StorySlide(
            id: 'story-civic-1',
            type: 'text',
            content: 'Drainage culvert desilting completed along the avenue this morning! Big relief for the rainy season.',
            bgGradient: 'fix9ja',
            location: 'Independence Layout, Enugu',
            createdAt: now.subtract(const Duration(minutes: 35)),
          ),
        ],
      ),
      UserStoryGroup(
        userId: 'seed-folake',
        userName: 'Folake Adeyemi',
        location: 'Bodija, Ibadan, Oyo',
        slides: [
          StorySlide(
            id: 'story-civic-2',
            type: 'photo',
            content: 'assets/images/fixed-road.jpg',
            bgGradient: null,
            location: 'Bodija, Ibadan, Oyo',
            createdAt: now.subtract(const Duration(hours: 2)),
          ),
        ],
      ),
      UserStoryGroup(
        userId: 'seed-babajide',
        userName: 'Babajide S.',
        location: 'Wuse 2, Abuja (FCT)',
        slides: [
          StorySlide(
            id: 'story-civic-3',
            type: 'text',
            content: 'New solar streetlights powered along the junction. Night movement is much safer!',
            bgGradient: 'indigo',
            location: 'Wuse 2, Abuja (FCT)',
            createdAt: now.subtract(const Duration(hours: 5)),
          ),
        ],
      ),
      UserStoryGroup(
        userId: 'seed-amina',
        userName: 'Amina Bello',
        location: 'Kano Municipal, Kano',
        slides: [
          StorySlide(
            id: 'story-civic-4',
            type: 'text',
            content: 'Sanitation dump cleared early by state environmental taskforce. Clean streets for our market!',
            bgGradient: 'amber',
            location: 'Kano Municipal, Kano',
            createdAt: now.subtract(const Duration(hours: 8)),
          ),
        ],
      ),
      UserStoryGroup(
        userId: 'seed-tamuno',
        userName: 'Tamuno Briggs',
        location: 'Trans-Amadi, Port Harcourt',
        slides: [
          StorySlide(
            id: 'story-civic-5',
            type: 'photo',
            content: 'assets/images/drainage.jpg',
            bgGradient: null,
            location: 'Trans-Amadi, Port Harcourt',
            createdAt: now.subtract(const Duration(hours: 11)),
          ),
        ],
      ),
    ];
  }

  void _loadCachedStories() {
    try {
      if (Hive.isBoxOpen(CacheStorageService.boxMetadata)) {
        final box = Hive.box(CacheStorageService.boxMetadata);
        final cached = box.get(_storageKey);
        if (cached is String) {
          final decoded = jsonDecode(cached) as List<dynamic>;
          final userStories = decoded.map((e) => UserStoryGroup.fromJson(e as Map<String, dynamic>)).toList();

          final now = DateTime.now();
          final validUserStories = userStories.where((UserStoryGroup g) {
            return g.slides.any((s) => now.difference(s.createdAt).inHours < 24);
          }).toList();

          final merged = [...validUserStories, ..._getInitialSeedStories()];
          state = state.copyWith(groups: merged);
        }
      }
    } catch (_) {}
  }

  void addStory({
    required String userId,
    required String userName,
    String? userAvatar,
    required String location,
    required String type,
    required String content,
    String? bgGradient,
  }) {
    final newSlide = StorySlide(
      id: 'story-${DateTime.now().millisecondsSinceEpoch}',
      type: type,
      content: content,
      bgGradient: bgGradient,
      location: location,
      createdAt: DateTime.now(),
    );

    final existingIndex = state.groups.indexWhere((UserStoryGroup g) => g.userId == userId);
    List<UserStoryGroup> updatedGroups = List.from(state.groups);

    if (existingIndex >= 0) {
      final existingGroup = updatedGroups[existingIndex];
      final updatedSlides = [newSlide, ...existingGroup.slides];
      updatedGroups[existingIndex] = UserStoryGroup(
        userId: existingGroup.userId,
        userName: existingGroup.userName,
        userAvatar: existingGroup.userAvatar ?? userAvatar,
        location: location,
        slides: updatedSlides,
      );
    } else {
      final newGroup = UserStoryGroup(
        userId: userId,
        userName: userName,
        userAvatar: userAvatar,
        location: location,
        slides: [newSlide],
      );
      updatedGroups.insert(0, newGroup);
    }

    state = state.copyWith(groups: updatedGroups);
    _persistUserStories(updatedGroups);
  }

  void _persistUserStories(List<UserStoryGroup> allGroups) {
    try {
      final userGroups = allGroups.where((UserStoryGroup g) => !g.userId.startsWith('seed-')).toList();
      final encoded = jsonEncode(userGroups.map((g) => g.toJson()).toList());
      if (Hive.isBoxOpen(CacheStorageService.boxMetadata)) {
        Hive.box(CacheStorageService.boxMetadata).put(_storageKey, encoded);
      }
    } catch (_) {}
  }
}

final civicStoriesProvider = StateNotifierProvider<CivicStoriesNotifier, CivicStoriesState>((ref) {
  return CivicStoriesNotifier();
});
