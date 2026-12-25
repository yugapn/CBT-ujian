import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app_user.dart';

class AuthResult<T> {
  final bool ok;
  final T? data;
  final String? error;

  const AuthResult.success([this.data])
      : ok = true,
        error = null;

  const AuthResult.failure(this.error)
      : ok = false,
        data = null;
}

class DeviceOption {
  final String id;
  final String label;
  const DeviceOption({required this.id, required this.label});
}

class SessionService extends ChangeNotifier {
  static const String _usersKey = 'saksiujian_users_db_v2';
  static const String _sessionUserKey = 'saksiujian_session_user_id';
  static const String _sessionDeviceKey = 'saksiujian_session_device_id';
  static const String _currentDeviceKey = 'saksiujian_current_device_id';

  static const List<DeviceOption> deviceOptions = [
    DeviceOption(id: 'WEB-DEV-A1', label: 'Chrome Desktop A'),
    DeviceOption(id: 'WEB-DEV-B2', label: 'Chrome Laptop B'),
  ];

  List<AppUser> _users = [];
  AppUser? _currentUser;
  DeviceOption _currentDevice = deviceOptions.first;

  List<AppUser> get users => List.unmodifiable(_users);
  AppUser? get currentUser => _currentUser;
  DeviceOption get currentDevice => _currentDevice;

  bool get isLogoutBlocked {
    final user = _currentUser;
    if (user == null) return false;
    return user.role == UserRole.siswa && user.examStatus.blocksLogout;
  }

  static List<AppUser> _defaultUsers() => const [
        AppUser(
          id: 'u-admin-1',
          name: 'Hendra Wijaya',
          email: 'admin.saksiujian@smk.id',
          password: 'admin123',
          role: UserRole.admin,
          roleTitle: 'Admin Ujian',
          subtitle: 'Kelola akun, sesi perangkat & jadwal',
        ),
        AppUser(
          id: 'u-guru-2mapel',
          name: 'Budi Santoso, S.Pd.',
          email: 'budi.santoso12@guru.smk.id',
          password: 'guru123',
          role: UserRole.guru,
          roleTitle: 'Guru (2 Mapel: PABP & DPK)',
          subtitle: 'PABP & DPK',
          subjects: ['PABP', 'DPK'],
        ),
        AppUser(
          id: 'u-guru-1mapel',
          name: 'Siti Rahma, S.Ag.',
          email: 'siti.rahma45@guru.smk.id',
          password: 'guru123',
          role: UserRole.guru,
          roleTitle: 'Guru (1 Mapel: PABP)',
          subtitle: 'PABP',
          subjects: ['PABP'],
        ),
        AppUser(
          id: 'u-siswa-1',
          name: 'Andi Pratama',
          email: 'andi.pratama@smk.id',
          password: 'siswa123',
          role: UserRole.siswa,
          roleTitle: 'Siswa Peserta',
          subtitle: 'Kelas XII TKJ 1',
          mustChangePassword: true,
        ),
      ];

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedDeviceId = prefs.getString(_currentDeviceKey);
    _currentDevice = deviceOptions.firstWhere(
      (d) => d.id == savedDeviceId,
      orElse: () => deviceOptions.first,
    );

    final rawUsers = prefs.getString(_usersKey);
    if (rawUsers == null || rawUsers.isEmpty) {
      _users = _defaultUsers();
      await _persistUsers(prefs);
    } else {
      final decoded = jsonDecode(rawUsers) as List<dynamic>;
      _users = decoded
          .map((item) => AppUser.fromJson(item as Map<String, dynamic>))
          .toList();
    }

    final savedUserId = prefs.getString(_sessionUserKey);
    final sessionDeviceId = prefs.getString(_sessionDeviceKey);
    if (savedUserId != null) {
      final match = _users.where((u) => u.id == savedUserId).toList();
      if (match.isNotEmpty) {
        final user = match.first;
        if (user.boundDeviceId == null ||
            user.boundDeviceId == sessionDeviceId) {
          _currentUser = user;
        } else {
          await prefs.remove(_sessionUserKey);
          await prefs.remove(_sessionDeviceKey);
        }
      }
    }
    notifyListeners();
  }

  Future<void> _persistUsers(SharedPreferences prefs) async {
    await prefs.setString(
      _usersKey,
      jsonEncode(_users.map((u) => u.toJson()).toList()),
    );
  }

  Future<void> switchDevice(String deviceId) async {
    _currentDevice = deviceOptions.firstWhere(
      (d) => d.id == deviceId,
      orElse: () => deviceOptions.first,
    );
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_currentDeviceKey, _currentDevice.id);
    notifyListeners();
  }

  Future<AuthResult<AppUser>> login(String emailInput, String password) async {
    final email = emailInput.trim().toLowerCase();
    if (email.isEmpty || password.isEmpty) {
      return const AuthResult.failure('Email dan password wajib diisi.');
    }

    final idx = _users.indexWhere((u) => u.email.toLowerCase() == email);
    if (idx == -1 || _users[idx].password != password) {
      return const AuthResult.failure(
        'Email atau password tidak sesuai. Periksa kembali akun Anda.',
      );
    }

    final user = _users[idx];
    if (user.boundDeviceId != null && user.boundDeviceId != _currentDevice.id) {
      return AuthResult.failure(
        'Akun ini masih aktif di ${user.boundDeviceLabel ?? user.boundDeviceId}. '
        'Keluar dari perangkat lama atau minta Admin Sekolah mereset sesi.',
      );
    }

    final updated = user.copyWith(
      boundDeviceId: _currentDevice.id,
      boundDeviceLabel: _currentDevice.label,
      lastLoginAt: DateTime.now().toIso8601String(),
    );
    _users = [..._users]..[idx] = updated;
    _currentUser = updated;

    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    await prefs.setString(_sessionUserKey, updated.id);
    await prefs.setString(_sessionDeviceKey, _currentDevice.id);
    notifyListeners();
    return AuthResult.success(updated);
  }

  Future<AuthResult<AppUser>> changePassword(
    String newPassword,
    String confirmPassword,
  ) async {
    final user = _currentUser;
    if (user == null) return const AuthResult.failure('Tidak ada sesi aktif.');
    if (newPassword.length < 8) {
      return const AuthResult.failure('Password baru minimal 8 karakter.');
    }
    if (newPassword != confirmPassword) {
      return const AuthResult.failure('Konfirmasi password tidak cocok.');
    }
    if (newPassword == user.password) {
      return const AuthResult.failure('Password baru harus berbeda.');
    }

    final idx = _users.indexWhere((u) => u.id == user.id);
    final updated = user.copyWith(
      password: newPassword,
      mustChangePassword: false,
    );
    _users = [..._users]..[idx] = updated;
    _currentUser = updated;

    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    notifyListeners();
    return AuthResult.success(updated);
  }

  Future<AuthResult<void>> logout() async {
    final user = _currentUser;
    if (user == null) return const AuthResult.success();
    if (isLogoutBlocked) {
      return AuthResult.failure(
        'Tidak dapat keluar saat status ujian "${user.examStatus.label}".',
      );
    }

    final idx = _users.indexWhere((u) => u.id == user.id);
    if (idx != -1) {
      _users = [..._users]
        ..[idx] = _users[idx].copyWith(
          boundDeviceId: null,
          boundDeviceLabel: null,
        );
    }
    _currentUser = null;
    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    await prefs.remove(_sessionUserKey);
    await prefs.remove(_sessionDeviceKey);
    notifyListeners();
    return const AuthResult.success();
  }

  Future<void> updateExamStatus(String userId, ExamStatus status) async {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx == -1) return;
    final updated = _users[idx].copyWith(examStatus: status);
    _users = [..._users]..[idx] = updated;
    if (_currentUser?.id == userId) _currentUser = updated;
    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    notifyListeners();
  }

  Future<void> adminResetDevice(String userId) async {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx == -1) return;
    final updated = _users[idx].copyWith(
      boundDeviceId: null,
      boundDeviceLabel: null,
    );
    _users = [..._users]..[idx] = updated;
    if (_currentUser?.id == userId) _currentUser = updated;
    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    notifyListeners();
  }

  Future<void> adminResetPassword(String userId) async {
    final idx = _users.indexWhere((u) => u.id == userId);
    if (idx == -1) return;
    final role = _users[idx].role;
    final defaultPass = role == UserRole.admin
        ? 'admin123'
        : (role == UserRole.guru ? 'guru123' : 'siswa123');
    final updated = _users[idx].copyWith(
      password: defaultPass,
      mustChangePassword: true,
      boundDeviceId: null,
      boundDeviceLabel: null,
    );
    _users = [..._users]..[idx] = updated;
    if (_currentUser?.id == userId) _currentUser = updated;
    final prefs = await SharedPreferences.getInstance();
    await _persistUsers(prefs);
    notifyListeners();
  }
}
