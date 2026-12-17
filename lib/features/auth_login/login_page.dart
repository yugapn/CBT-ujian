import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/constants.dart';
import '../../core/theme.dart';

/// [Issue #2 — Paket Anggota 1]
/// Halaman Login + pemilihan peran sementara (preview).
/// TODO(Issue #2):
/// 1. Hubungkan autentikasi ke Firebase Auth (username/email + password).
/// 2. Buat UUID `deviceId` (simpan di flutter_secure_storage).
/// 3. Cek `users.activeDeviceId` untuk mencegah login ganda (Single-Device Lock).
/// 4. Jika terjadi login dari HP ke-2 saat ujian aktif, simpan log
///    `AppConstants.violationSessionConflict` ke koleksi `violations`.
class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _usernameController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  void _loginAsPreview(String role) {
    final target = role == AppConstants.roleAdmin
        ? AppRoutes.adminMonitor
        : AppRoutes.examList;
    Navigator.of(context).pushReplacementNamed(target);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Icon(
                      Icons.shield_outlined,
                      size: 48,
                      color: AppTheme.primary,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      AppConstants.appName,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.headlineSmall
                          ?.copyWith(fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Masuk menggunakan akun peserta atau pengawas',
                      textAlign: TextAlign.center,
                      style: TextStyle(color: AppTheme.neutral),
                    ),
                    const SizedBox(height: 24),
                    TextField(
                      controller: _usernameController,
                      decoration: const InputDecoration(
                        labelText: 'Username',
                        prefixIcon: Icon(Icons.person_outline),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _passwordController,
                      obscureText: _obscure,
                      decoration: InputDecoration(
                        labelText: 'Password',
                        prefixIcon: const Icon(Icons.lock_outline),
                        suffixIcon: IconButton(
                          onPressed: () => setState(() => _obscure = !_obscure),
                          icon: Icon(
                            _obscure ? Icons.visibility : Icons.visibility_off,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: () =>
                          _loginAsPreview(AppConstants.roleStudent),
                      child: const Text('Masuk sebagai Siswa (Preview)'),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: () => _loginAsPreview(AppConstants.roleAdmin),
                      icon: const Icon(Icons.admin_panel_settings_outlined),
                      label: const Text('Masuk sebagai Admin (Preview)'),
                    ),
                    const SizedBox(height: 16),
                    const Text(
                      'Issue #2 • Folder kerja: lib/features/auth_login/',
                      textAlign: TextAlign.center,
                      style: TextStyle(fontSize: 12, color: AppTheme.neutral),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
