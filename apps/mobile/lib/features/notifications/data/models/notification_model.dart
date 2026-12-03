import 'package:equatable/equatable.dart';

class NotificationModel extends Equatable {
  final String id;
  final String recipientId;
  final String? actorId;
  final String actorName;
  final String? actorAvatar;
  final String? reportId;
  final String type;
  final String title;
  final String message;
  final bool isRead;
  final DateTime? createdAt;

  const NotificationModel({
    required this.id,
    required this.recipientId,
    this.actorId,
    required this.actorName,
    this.actorAvatar,
    this.reportId,
    required this.type,
    required this.title,
    required this.message,
    required this.isRead,
    this.createdAt,
  });

  factory NotificationModel.fromJson(Map<String, dynamic> json) {
    final rawName = json['actorName']?.toString().trim() ?? '';
    return NotificationModel(
      id: json['id']?.toString() ?? '',
      recipientId: json['recipientId']?.toString() ?? '',
      actorId: json['actorId']?.toString(),
      actorName: rawName.isNotEmpty ? rawName : 'Fix9ja Municipal Desk',
      actorAvatar: json['actorAvatar']?.toString(),
      reportId: json['reportId']?.toString(),
      type: json['type']?.toString() ?? 'STATUS_UPDATE',
      title: json['title']?.toString() ?? 'Civic Notification',
      message: json['message']?.toString() ?? '',
      isRead: json['isRead'] == true || json['is_read'] == true,
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'].toString())
          : (json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'recipientId': recipientId,
      'actorId': actorId,
      'actorName': actorName,
      'actorAvatar': actorAvatar,
      'reportId': reportId,
      'type': type,
      'title': title,
      'message': message,
      'isRead': isRead,
      'createdAt': createdAt?.toIso8601String(),
    };
  }

  NotificationModel copyWith({
    bool? isRead,
  }) {
    return NotificationModel(
      id: id,
      recipientId: recipientId,
      actorId: actorId,
      actorName: actorName,
      actorAvatar: actorAvatar,
      reportId: reportId,
      type: type,
      title: title,
      message: message,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt,
    );
  }

  @override
  List<Object?> get props => [id, recipientId, actorName, actorAvatar, reportId, type, title, isRead, createdAt];
}
