import 'package:equatable/equatable.dart';

class ReportCommentModel extends Equatable {
  final String id;
  final String reportId;
  final String? userId;
  final String? userName;
  final String? userAvatar;
  final String content;
  final DateTime? createdAt;

  const ReportCommentModel({
    required this.id,
    required this.reportId,
    this.userId,
    this.userName,
    this.userAvatar,
    required this.content,
    this.createdAt,
  });

  static String _resolveCleanName(dynamic rawName, dynamic rawEmail) {
    final nameStr = rawName?.toString().trim() ?? '';
    const genericPlaceholders = {
      'Community Resident',
      'Community Guest',
      'Verified Resident',
      'Citizen',
      'Citizen Resident',
      'Community Neighbor',
      'Chidi Okafor',
      'John Doe',
      'Anonymous Resident',
      'Fix9ja User',
    };
    if (nameStr.isNotEmpty && !genericPlaceholders.contains(nameStr)) {
      return nameStr;
    }
    final emailStr = rawEmail?.toString().trim() ?? '';
    if (emailStr.contains('@')) {
      var local = emailStr.split('@').first;
      local = local.replaceAll(RegExp(r'\.?test\d+', caseSensitive: false), '');
      local = local.replaceAll(RegExp(r'\d+$'), '');
      local = local.replaceAll(RegExp(r'[._-]+'), ' ').trim();
      if (local.isNotEmpty && !{'resident', 'guest', 'user', 'citizen'}.contains(local.toLowerCase())) {
        return local
            .split(' ')
            .where((w) => w.isNotEmpty)
            .map((w) => '${w[0].toUpperCase()}${w.substring(1).toLowerCase()}')
            .join(' ');
      }
      return emailStr.split('@').first;
    }
    return nameStr.isNotEmpty ? nameStr : 'Resident';
  }

  factory ReportCommentModel.fromJson(Map<String, dynamic> json) {
    return ReportCommentModel(
      id: json['id']?.toString() ?? '',
      reportId: json['reportId']?.toString() ?? '',
      userId: json['userId']?.toString(),
      userName: _resolveCleanName(json['userName'], json['userEmail']),
      userAvatar: json['userAvatar']?.toString(),
      content: json['content']?.toString() ?? '',
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'reportId': reportId,
      'userId': userId,
      'userName': userName,
      'userAvatar': userAvatar,
      'content': content,
      'createdAt': createdAt?.toIso8601String(),
    };
  }

  @override
  List<Object?> get props => [id, reportId, userId, userName, content, createdAt];
}

class ReportHistoryModel extends Equatable {
  final String id;
  final String status;
  final String? changedById;
  final String? changedByName;
  final String? changedByRole;
  final String? note;
  final DateTime? timestamp;

  const ReportHistoryModel({
    required this.id,
    required this.status,
    this.changedById,
    this.changedByName,
    this.changedByRole,
    this.note,
    this.timestamp,
  });

  factory ReportHistoryModel.fromJson(Map<String, dynamic> json) {
    return ReportHistoryModel(
      id: json['id']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      changedById: json['changedById']?.toString(),
      changedByName: json['changedByName']?.toString(),
      changedByRole: json['changedByRole']?.toString(),
      note: json['note']?.toString(),
      timestamp: json['timestamp'] != null
          ? DateTime.tryParse(json['timestamp'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'status': status,
      'changedById': changedById,
      'changedByName': changedByName,
      'changedByRole': changedByRole,
      'note': note,
      'timestamp': timestamp?.toIso8601String(),
    };
  }

  @override
  List<Object?> get props => [id, status, changedById, changedByName, note, timestamp];
}

class PublicResponseModel extends Equatable {
  final String id;
  final String content;
  final String? authorId;
  final String? authorName;
  final String? authorRole;
  final DateTime? createdAt;

  const PublicResponseModel({
    required this.id,
    required this.content,
    this.authorId,
    this.authorName,
    this.authorRole,
    this.createdAt,
  });

  factory PublicResponseModel.fromJson(Map<String, dynamic> json) {
    return PublicResponseModel(
      id: json['id']?.toString() ?? '',
      content: json['content']?.toString() ?? '',
      authorId: json['authorId']?.toString(),
      authorName: json['authorName']?.toString() ?? 'Municipal Desk',
      authorRole: json['authorRole']?.toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'content': content,
      'authorId': authorId,
      'authorName': authorName,
      'authorRole': authorRole,
      'createdAt': createdAt?.toIso8601String(),
    };
  }

  @override
  List<Object?> get props => [id, content, authorId, authorName, createdAt];
}

class InternalNoteModel extends Equatable {
  final String id;
  final String content;
  final String? authorId;
  final String? authorName;
  final String? authorRole;
  final DateTime? createdAt;

  const InternalNoteModel({
    required this.id,
    required this.content,
    this.authorId,
    this.authorName,
    this.authorRole,
    this.createdAt,
  });

  factory InternalNoteModel.fromJson(Map<String, dynamic> json) {
    return InternalNoteModel(
      id: json['id']?.toString() ?? '',
      content: json['content']?.toString() ?? '',
      authorId: json['authorId']?.toString(),
      authorName: json['authorName']?.toString() ?? 'Staff Member',
      authorRole: json['authorRole']?.toString(),
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : null,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'content': content,
      'authorId': authorId,
      'authorName': authorName,
      'authorRole': authorRole,
      'createdAt': createdAt?.toIso8601String(),
    };
  }

  @override
  List<Object?> get props => [id, content, authorId, authorName, createdAt];
}

class ReportModel extends Equatable {
  final String id;
  final String title;
  final String description;
  final String severity;
  final String status;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final String reporterId;
  final String? categoryId;
  final String? categoryName;
  final String? departmentId;
  final String? departmentName;
  final String? assignedStaffId;
  final String? assignedStaffName;
  final String? assignedStaffPosition;
  final String? videoUrl;
  final String? audioUrl;
  final bool isLive;
  final String replayStatus;
  final String? replayError;
  final int? videoSizeBytes;
  final int? videoDurationSeconds;
  final int peakViewers;
  final String? reporterName;
  final String? reporterEmail;
  final String? reporterAvatar;
  final double? latitude;
  final double? longitude;
  final String? publicArea;
  final String? coverImage;
  final List<String> imageUrls;
  final List<ReportCommentModel> comments;
  final int commentsCount;
  final Map<String, int> reactions;
  final int reactionsCount;
  final int supportCount;
  final List<ReportHistoryModel> history;
  final List<PublicResponseModel> publicResponses;
  final List<InternalNoteModel> internalNotes;

  const ReportModel({
    required this.id,
    required this.title,
    required this.description,
    required this.severity,
    required this.status,
    this.createdAt,
    this.updatedAt,
    required this.reporterId,
    this.categoryId,
    this.categoryName,
    this.departmentId,
    this.departmentName,
    this.assignedStaffId,
    this.assignedStaffName,
    this.assignedStaffPosition,
    this.videoUrl,
    this.audioUrl,
    this.isLive = false,
    this.replayStatus = 'NONE',
    this.replayError,
    this.videoSizeBytes,
    this.videoDurationSeconds,
    this.peakViewers = 0,
    this.reporterName,
    this.reporterEmail,
    this.reporterAvatar,
    this.latitude,
    this.longitude,
    this.publicArea,
    this.coverImage,
    this.imageUrls = const [],
    this.comments = const [],
    this.commentsCount = 0,
    this.reactions = const {},
    this.reactionsCount = 0,
    this.supportCount = 0,
    this.history = const [],
    this.publicResponses = const [],
    this.internalNotes = const [],
  });

  factory ReportModel.fromJson(Map<String, dynamic> json) {
    // Extract images safely (prefer imageUrls strings; extract 'url' from Map objects in 'images')
    List<String> images = [];
    if (json['imageUrls'] is List) {
      images = (json['imageUrls'] as List)
          .map((e) => e is Map ? (e['url']?.toString() ?? '') : e.toString())
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toList();
    }
    if (images.isEmpty && json['images'] is List) {
      images = (json['images'] as List)
          .map((e) => e is Map ? (e['url']?.toString() ?? '') : e.toString())
          .map((s) => s.trim())
          .where((s) => s.isNotEmpty)
          .toList();
    }
    final rawCover = json['coverImage']?.toString().trim();
    if (images.isEmpty && rawCover != null && rawCover.isNotEmpty) {
      images = [rawCover];
    }

    // Extract reactions safely
    Map<String, int> reactionMap = {};
    if (json['reactions'] is Map) {
      (json['reactions'] as Map).forEach((k, v) {
        reactionMap[k.toString()] = int.tryParse(v.toString()) ?? 0;
      });
    }

    // Extract comments safely
    List<ReportCommentModel> commentList = [];
    if (json['comments'] is List) {
      commentList = (json['comments'] as List)
          .map((c) => ReportCommentModel.fromJson(c as Map<String, dynamic>))
          .toList();
    }

    // Extract history safely
    List<ReportHistoryModel> historyList = [];
    if (json['history'] is List) {
      historyList = (json['history'] as List)
          .map((h) => ReportHistoryModel.fromJson(h as Map<String, dynamic>))
          .toList();
    }

    // Extract public responses
    List<PublicResponseModel> responseList = [];
    if (json['publicResponses'] is List) {
      responseList = (json['publicResponses'] as List)
          .map((pr) => PublicResponseModel.fromJson(pr as Map<String, dynamic>))
          .toList();
    }

    // Extract internal notes
    List<InternalNoteModel> noteList = [];
    if (json['notes'] is List) {
      noteList = (json['notes'] as List)
          .map((n) => InternalNoteModel.fromJson(n as Map<String, dynamic>))
          .toList();
    }

    return ReportModel(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Civic Report',
      description: json['description']?.toString() ?? '',
      severity: json['severity']?.toString() ?? 'MEDIUM',
      status: json['status']?.toString() ?? 'SUBMITTED',
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : (json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null),
      updatedAt: json['updatedAt'] != null
          ? DateTime.tryParse(json['updatedAt'].toString())
          : (json['updated_at'] != null ? DateTime.tryParse(json['updated_at'].toString()) : null),
      reporterId: json['reporterId']?.toString() ?? '',
      categoryId: json['categoryId']?.toString(),
      categoryName: json['categoryName']?.toString() ?? 'General Civic',
      departmentId: json['departmentId']?.toString(),
      departmentName: json['departmentName']?.toString(),
      assignedStaffId: json['assignedStaffId']?.toString(),
      assignedStaffName: json['assignedStaffName']?.toString(),
      assignedStaffPosition: json['assignedStaffPosition']?.toString(),
      videoUrl: json['videoUrl']?.toString(),
      audioUrl: json['audioUrl']?.toString(),
      isLive: json['isLive'] == 1 || json['isLive'] == true,
      replayStatus: () {
        final rawStatus = json['replayStatus']?.toString().trim().toUpperCase();
        if (rawStatus != null && rawStatus.isNotEmpty) return rawStatus;
        final isLiveVal = json['isLive'] == 1 || json['isLive'] == true;
        if (isLiveVal) return 'RECORDING';
        final vid = json['videoUrl']?.toString().trim() ?? '';
        return vid.isNotEmpty ? 'SAVED' : 'NONE';
      }(),
      replayError: json['replayError']?.toString(),
      videoSizeBytes: json['videoSizeBytes'] is int
          ? json['videoSizeBytes'] as int
          : int.tryParse(json['videoSizeBytes']?.toString() ?? ''),
      videoDurationSeconds: json['videoDurationSeconds'] is int
          ? json['videoDurationSeconds'] as int
          : int.tryParse(json['videoDurationSeconds']?.toString() ?? ''),
      peakViewers: json['peakViewers'] is int
          ? json['peakViewers'] as int
          : (int.tryParse(json['peakViewers']?.toString() ?? '0') ?? 0),
      reporterName: ReportCommentModel._resolveCleanName(json['reporterName'], json['reporterEmail']),
      reporterEmail: json['reporterEmail']?.toString(),
      reporterAvatar: json['reporterAvatar']?.toString(),
      latitude: json['latitude'] != null ? double.tryParse(json['latitude'].toString()) : null,
      longitude: json['longitude'] != null ? double.tryParse(json['longitude'].toString()) : null,
      publicArea: json['publicArea']?.toString() ?? 'Nigeria',
      coverImage: (rawCover != null && rawCover.isNotEmpty)
          ? rawCover
          : (images.isNotEmpty ? images.first : null),
      imageUrls: images,
      comments: commentList,
      commentsCount: json['commentsCount'] is int
          ? json['commentsCount'] as int
          : (int.tryParse(json['commentsCount']?.toString() ?? '0') ?? commentList.length),
      reactions: reactionMap,
      reactionsCount: json['reactionsCount'] is int
          ? json['reactionsCount'] as int
          : (int.tryParse(json['reactionsCount']?.toString() ?? '0') ?? 0),
      supportCount: json['supportCount'] is int
          ? json['supportCount'] as int
          : (int.tryParse(json['supportCount']?.toString() ?? '0') ?? 0),
      history: historyList,
      publicResponses: responseList,
      internalNotes: noteList,
    );
  }

  bool get hasVerifiedReplay =>
      !isLive &&
      replayStatus == 'SAVED' &&
      videoUrl != null &&
      videoUrl!.trim().isNotEmpty;

  bool get isReplayProcessing => !isLive && replayStatus == 'PROCESSING';

  bool get isReplayFailed => !isLive && replayStatus == 'FAILED';

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'description': description,
      'severity': severity,
      'status': status,
      'createdAt': createdAt?.toIso8601String(),
      'updatedAt': updatedAt?.toIso8601String(),
      'reporterId': reporterId,
      'categoryId': categoryId,
      'categoryName': categoryName,
      'departmentId': departmentId,
      'departmentName': departmentName,
      'assignedStaffId': assignedStaffId,
      'assignedStaffName': assignedStaffName,
      'assignedStaffPosition': assignedStaffPosition,
      'videoUrl': videoUrl,
      'audioUrl': audioUrl,
      'isLive': isLive ? 1 : 0,
      'replayStatus': replayStatus,
      'replayError': replayError,
      'videoSizeBytes': videoSizeBytes,
      'videoDurationSeconds': videoDurationSeconds,
      'peakViewers': peakViewers,
      'reporterName': reporterName,
      'reporterEmail': reporterEmail,
      'reporterAvatar': reporterAvatar,
      'latitude': latitude,
      'longitude': longitude,
      'publicArea': publicArea,
      'coverImage': coverImage,
      'imageUrls': imageUrls,
      'commentsCount': commentsCount,
      'reactions': reactions,
      'reactionsCount': reactionsCount,
      'supportCount': supportCount,
      'history': history.map((h) => h.toJson()).toList(),
      'publicResponses': publicResponses.map((pr) => pr.toJson()).toList(),
      'internalNotes': internalNotes.map((n) => n.toJson()).toList(),
    };
  }

  ReportModel copyWith({
    String? id,
    String? title,
    String? description,
    String? severity,
    String? status,
    DateTime? createdAt,
    DateTime? updatedAt,
    String? reporterId,
    String? categoryId,
    String? categoryName,
    String? departmentId,
    String? departmentName,
    String? assignedStaffId,
    String? assignedStaffName,
    String? assignedStaffPosition,
    String? videoUrl,
    String? audioUrl,
    bool? isLive,
    String? replayStatus,
    String? replayError,
    int? videoSizeBytes,
    int? videoDurationSeconds,
    int? peakViewers,
    String? reporterName,
    String? reporterEmail,
    String? reporterAvatar,
    double? latitude,
    double? longitude,
    String? publicArea,
    String? coverImage,
    List<String>? imageUrls,
    List<ReportCommentModel>? comments,
    int? commentsCount,
    Map<String, int>? reactions,
    int? reactionsCount,
    int? supportCount,
    List<ReportHistoryModel>? history,
    List<PublicResponseModel>? publicResponses,
    List<InternalNoteModel>? internalNotes,
  }) {
    return ReportModel(
      id: id ?? this.id,
      title: title ?? this.title,
      description: description ?? this.description,
      severity: severity ?? this.severity,
      status: status ?? this.status,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      reporterId: reporterId ?? this.reporterId,
      categoryId: categoryId ?? this.categoryId,
      categoryName: categoryName ?? this.categoryName,
      departmentId: departmentId ?? this.departmentId,
      departmentName: departmentName ?? this.departmentName,
      assignedStaffId: assignedStaffId ?? this.assignedStaffId,
      assignedStaffName: assignedStaffName ?? this.assignedStaffName,
      assignedStaffPosition: assignedStaffPosition ?? this.assignedStaffPosition,
      videoUrl: videoUrl ?? this.videoUrl,
      audioUrl: audioUrl ?? this.audioUrl,
      isLive: isLive ?? this.isLive,
      replayStatus: replayStatus ?? this.replayStatus,
      replayError: replayError ?? this.replayError,
      videoSizeBytes: videoSizeBytes ?? this.videoSizeBytes,
      videoDurationSeconds: videoDurationSeconds ?? this.videoDurationSeconds,
      peakViewers: peakViewers ?? this.peakViewers,
      reporterName: reporterName ?? this.reporterName,
      reporterEmail: reporterEmail ?? this.reporterEmail,
      reporterAvatar: reporterAvatar ?? this.reporterAvatar,
      latitude: latitude ?? this.latitude,
      longitude: longitude ?? this.longitude,
      publicArea: publicArea ?? this.publicArea,
      coverImage: coverImage ?? this.coverImage,
      imageUrls: imageUrls ?? this.imageUrls,
      comments: comments ?? this.comments,
      commentsCount: commentsCount ?? this.commentsCount,
      reactions: reactions ?? this.reactions,
      reactionsCount: reactionsCount ?? this.reactionsCount,
      supportCount: supportCount ?? this.supportCount,
      history: history ?? this.history,
      publicResponses: publicResponses ?? this.publicResponses,
      internalNotes: internalNotes ?? this.internalNotes,
    );
  }

  @override
  List<Object?> get props => [
        id,
        title,
        status,
        severity,
        updatedAt,
        commentsCount,
        reactionsCount,
        supportCount,
        assignedStaffId,
      ];
}
