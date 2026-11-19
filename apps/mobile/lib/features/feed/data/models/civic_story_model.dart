class StorySlide {
  final String id;
  final String type; // 'text', 'photo', 'video'
  final String content; // text content or image/video url
  final String? bgGradient; // e.g. 'fix9ja', 'sunset', 'indigo', 'cyan', 'amber'
  final String location;
  final DateTime createdAt;

  StorySlide({
    required this.id,
    required this.type,
    required this.content,
    this.bgGradient,
    required this.location,
    required this.createdAt,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'content': content,
        'bgGradient': bgGradient,
        'location': location,
        'createdAt': createdAt.toIso8601String(),
      };

  factory StorySlide.fromJson(Map<String, dynamic> json) => StorySlide(
        id: json['id'] as String,
        type: json['type'] as String? ?? 'text',
        content: json['content'] as String? ?? '',
        bgGradient: json['bgGradient'] as String?,
        location: json['location'] as String? ?? 'Nigeria',
        createdAt: json['createdAt'] != null
            ? DateTime.tryParse(json['createdAt'] as String) ?? DateTime.now()
            : DateTime.now(),
      );
}

class UserStoryGroup {
  final String userId;
  final String userName;
  final String? userAvatar;
  final String location;
  final bool isLive;
  final List<StorySlide> slides;

  UserStoryGroup({
    required this.userId,
    required this.userName,
    this.userAvatar,
    required this.location,
    this.isLive = false,
    required this.slides,
  });

  Map<String, dynamic> toJson() => {
        'userId': userId,
        'userName': userName,
        'userAvatar': userAvatar,
        'location': location,
        'isLive': isLive,
        'slides': slides.map((s) => s.toJson()).toList(),
      };

  factory UserStoryGroup.fromJson(Map<String, dynamic> json) => UserStoryGroup(
        userId: json['userId'] as String,
        userName: json['userName'] as String? ?? 'Citizen',
        userAvatar: json['userAvatar'] as String?,
        location: json['location'] as String? ?? 'Nigeria',
        isLive: json['isLive'] as bool? ?? false,
        slides: (json['slides'] as List<dynamic>?)
                ?.map((s) => StorySlide.fromJson(s as Map<String, dynamic>))
                .toList() ??
            [],
      );
}
