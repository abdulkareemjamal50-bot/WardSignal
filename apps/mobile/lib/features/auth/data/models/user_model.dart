import 'package:equatable/equatable.dart';

class UserModel extends Equatable {
  final String id;
  final String email;
  final String role;
  final String? name;
  final String? avatar;
  final String? phone;
  final String? community;
  final String? bio;
  final bool isStaff;
  final String? staffProfileId;
  final String? departmentId;
  final String? departmentName;
  final String? position;
  final String? employeeCode;

  const UserModel({
    required this.id,
    required this.email,
    required this.role,
    this.name,
    this.avatar,
    this.phone,
    this.community,
    this.bio,
    this.isStaff = false,
    this.staffProfileId,
    this.departmentId,
    this.departmentName,
    this.position,
    this.employeeCode,
  });

  bool get isAdminRole => role == 'ADMIN' || role == 'SUPERADMIN';

  bool get isStaffRole =>
      role == 'STAFF' ||
      role == 'SUPERVISOR' ||
      role == 'MODERATOR' ||
      role == 'ADMIN' ||
      role == 'SUPERADMIN' ||
      isStaff;

  bool get isResidentRole => role == 'RESIDENT';

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      id: json['id']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      role: json['role']?.toString().toUpperCase() ?? 'RESIDENT',
      name: json['name']?.toString(),
      avatar: json['avatar']?.toString(),
      phone: json['phone']?.toString(),
      community: json['community']?.toString() ?? 'Fix9ja Nigerian Civic Network',
      bio: json['bio']?.toString(),
      isStaff: json['isStaff'] == true || json['is_staff'] == true,
      staffProfileId: json['staffProfileId']?.toString(),
      departmentId: json['departmentId']?.toString(),
      departmentName: json['departmentName']?.toString(),
      position: json['position']?.toString(),
      employeeCode: json['employeeCode']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'email': email,
      'role': role,
      'name': name,
      'avatar': avatar,
      'phone': phone,
      'community': community,
      'bio': bio,
      'isStaff': isStaff,
      'staffProfileId': staffProfileId,
      'departmentId': departmentId,
      'departmentName': departmentName,
      'position': position,
      'employeeCode': employeeCode,
    };
  }

  UserModel copyWith({
    String? name,
    String? phone,
    String? bio,
    String? avatar,
    String? community,
  }) {
    return UserModel(
      id: id,
      email: email,
      role: role,
      name: name ?? this.name,
      avatar: avatar ?? this.avatar,
      phone: phone ?? this.phone,
      community: community ?? this.community,
      bio: bio ?? this.bio,
      isStaff: isStaff,
      staffProfileId: staffProfileId,
      departmentId: departmentId,
      departmentName: departmentName,
      position: position,
      employeeCode: employeeCode,
    );
  }

  @override
  List<Object?> get props => [
        id,
        email,
        role,
        name,
        avatar,
        phone,
        community,
        bio,
        isStaff,
        staffProfileId,
        departmentId,
        departmentName,
        position,
        employeeCode,
      ];
}
