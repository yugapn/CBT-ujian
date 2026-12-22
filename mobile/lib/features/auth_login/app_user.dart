enum UserRole { admin, guru, siswa }

enum ExamStatus {
  belumMulai('Belum mulai'),
  mengerjakan('Mengerjakan'),
  terkunci('Terkunci'),
  menungguScan('Menunggu scan'),
  selesai('Selesai');

  final String label;
  const ExamStatus(this.label);

  bool get blocksLogout =>
      this == ExamStatus.mengerjakan ||
      this == ExamStatus.terkunci ||
      this == ExamStatus.menungguScan;

  static ExamStatus fromNameSafe(String? value) {
    return ExamStatus.values.firstWhere(
      (e) => e.name == value,
      orElse: () => ExamStatus.belumMulai,
    );
  }
}

class AppUser {
  final String id;
  final String name;
  final String email;
  final String password;
  final UserRole role;
  final String roleTitle;
  final String subtitle;
  final List<String> subjects;
  final bool mustChangePassword;
  final String? boundDeviceId;
  final String? boundDeviceLabel;
  final ExamStatus examStatus;
  final String? lastLoginAt;

  const AppUser({
    required this.id,
    required this.name,
    required this.email,
    required this.password,
    required this.role,
    required this.roleTitle,
    required this.subtitle,
    this.subjects = const [],
    this.mustChangePassword = false,
    this.boundDeviceId,
    this.boundDeviceLabel,
    this.examStatus = ExamStatus.belumMulai,
    this.lastLoginAt,
  });

  AppUser copyWith({
    String? password,
    bool? mustChangePassword,
    Object? boundDeviceId = _sentinel,
    Object? boundDeviceLabel = _sentinel,
    ExamStatus? examStatus,
    String? lastLoginAt,
  }) {
    return AppUser(
      id: id,
      name: name,
      email: email,
      password: password ?? this.password,
      role: role,
      roleTitle: roleTitle,
      subtitle: subtitle,
      subjects: subjects,
      mustChangePassword: mustChangePassword ?? this.mustChangePassword,
      boundDeviceId: boundDeviceId == _sentinel
          ? this.boundDeviceId
          : boundDeviceId as String?,
      boundDeviceLabel: boundDeviceLabel == _sentinel
          ? this.boundDeviceLabel
          : boundDeviceLabel as String?,
      examStatus: examStatus ?? this.examStatus,
      lastLoginAt: lastLoginAt ?? this.lastLoginAt,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'email': email,
        'password': password,
        'role': role.name,
        'roleTitle': roleTitle,
        'subtitle': subtitle,
        'subjects': subjects,
        'mustChangePassword': mustChangePassword,
        'boundDeviceId': boundDeviceId,
        'boundDeviceLabel': boundDeviceLabel,
        'examStatus': examStatus.name,
        'lastLoginAt': lastLoginAt,
      };

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
        id: json['id'] as String,
        name: json['name'] as String,
        email: json['email'] as String,
        password: json['password'] as String,
        role: UserRole.values.firstWhere(
          (r) => r.name == json['role'],
          orElse: () => UserRole.siswa,
        ),
        roleTitle: json['roleTitle'] as String,
        subtitle: json['subtitle'] as String,
        subjects: (json['subjects'] as List<dynamic>? ?? [])
            .map((e) => e.toString())
            .toList(),
        mustChangePassword: json['mustChangePassword'] as bool? ?? false,
        boundDeviceId: json['boundDeviceId'] as String?,
        boundDeviceLabel: json['boundDeviceLabel'] as String?,
        examStatus: ExamStatus.fromNameSafe(json['examStatus'] as String?),
        lastLoginAt: json['lastLoginAt'] as String?,
      );
}

const Object _sentinel = Object();
