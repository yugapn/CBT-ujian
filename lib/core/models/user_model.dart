import '../constants.dart';

/// Model data koleksi `users/{uid}`.
class UserModel {
  const UserModel({
    required this.uid,
    required this.username,
    required this.name,
    required this.role,
    required this.classGroup,
    this.activeDeviceId,
  });

  final String uid;
  final String username;
  final String name;
  final String role;
  final String classGroup;
  final String? activeDeviceId;

  bool get isAdmin => role == AppConstants.roleAdmin;

  factory UserModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    return UserModel(
      uid: (docId ?? map['uid'] ?? '') as String,
      username: (map['username'] ?? '') as String,
      name: (map['name'] ?? '') as String,
      role: (map['role'] ?? AppConstants.roleStudent) as String,
      classGroup: (map['classGroup'] ?? '') as String,
      activeDeviceId: map['activeDeviceId'] as String?,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'uid': uid,
      'username': username,
      'name': name,
      'role': role,
      'classGroup': classGroup,
      'activeDeviceId': activeDeviceId,
    };
  }
}
