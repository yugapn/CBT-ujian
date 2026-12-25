import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../widgets/organic_backdrop.dart';

/// Halaman Ganti Password sukarela dari menu Profile.
/// Berbeda dengan dialog wajib `F-003`, halaman ini punya tombol kembali
/// agar pengguna bisa menutupnya kapan saja.
class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _oldPasswordCtrl = TextEditingController();
  final _newPasswordCtrl = TextEditingController();
  final _confirmPasswordCtrl = TextEditingController();
  bool _obscureOld = true;
  bool _obscureNew = true;
  bool _obscureConfirm = true;

  @override
  void dispose() {
    _oldPasswordCtrl.dispose();
    _newPasswordCtrl.dispose();
    _confirmPasswordCtrl.dispose();
    super.dispose();
  }

  void _submit() {
    if (!_formKey.currentState!.validate()) return;
    Navigator.of(context).pop();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Password berhasil diperbarui (pratinjau UI).'),
        backgroundColor: AppColors.deepBlue,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardSoftBackdrop()),
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topPad + 160.0,
            child: const HeroHeaderBackdrop(),
          ),
          SafeArea(
            bottom: false,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 8, 16, 12),
                  child: Row(
                    children: [
                      IconButton(
                        onPressed: () => Navigator.of(context).pop(),
                        tooltip: 'Kembali',
                        style: IconButton.styleFrom(
                          backgroundColor:
                              AppColors.pureWhite.withValues(alpha: 0.14),
                          minimumSize: const Size(40, 40),
                          shape: const CircleBorder(),
                          side: BorderSide(
                            color: AppColors.pastelTurquoise
                                .withValues(alpha: 0.25),
                          ),
                        ),
                        icon: const Icon(
                          Icons.arrow_back_rounded,
                          color: AppColors.pureWhite,
                        ),
                      ),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: Text(
                          'Ganti Password',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            color: AppColors.pureWhite,
                            letterSpacing: 0.3,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(20),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: AppColors.softAqua.withValues(alpha: 0.9),
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.08),
                            blurRadius: 16,
                            offset: const Offset(0, 6),
                          ),
                        ],
                      ),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Perbarui kata sandi akun kamu dengan kombinasi minimal 6 karakter yang mudah diingat.',
                              style: TextStyle(
                                fontSize: 13.5,
                                height: 1.45,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 18),
                            const _FieldLabel('Password Saat Ini'),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _oldPasswordCtrl,
                              obscureText: _obscureOld,
                              decoration: _passwordDecoration(
                                hint: 'Masukkan password saat ini',
                                icon: Icons.lock_outline_rounded,
                                obscure: _obscureOld,
                                onToggle: () => setState(
                                  () => _obscureOld = !_obscureOld,
                                ),
                              ),
                              validator: (v) {
                                if (v == null || v.trim().isEmpty) {
                                  return 'Password saat ini wajib diisi';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            const _FieldLabel('Password Baru'),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _newPasswordCtrl,
                              obscureText: _obscureNew,
                              decoration: _passwordDecoration(
                                hint: 'Minimal 6 karakter',
                                icon: Icons.lock_reset_rounded,
                                obscure: _obscureNew,
                                onToggle: () => setState(
                                  () => _obscureNew = !_obscureNew,
                                ),
                              ),
                              validator: (v) {
                                if (v == null || v.trim().length < 6) {
                                  return 'Password minimal 6 karakter';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 14),
                            const _FieldLabel('Konfirmasi Password Baru'),
                            const SizedBox(height: 6),
                            TextFormField(
                              controller: _confirmPasswordCtrl,
                              obscureText: _obscureConfirm,
                              decoration: _passwordDecoration(
                                hint: 'Ulangi password baru',
                                icon: Icons.verified_user_outlined,
                                obscure: _obscureConfirm,
                                onToggle: () => setState(
                                  () => _obscureConfirm = !_obscureConfirm,
                                ),
                              ),
                              validator: (v) {
                                if (v != _newPasswordCtrl.text) {
                                  return 'Password tidak sama';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 22),
                            SizedBox(
                              width: double.infinity,
                              child: ElevatedButton(
                                onPressed: _submit,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.darkNavy,
                                  minimumSize: const Size(double.infinity, 50),
                                ),
                                child: const Text('Simpan Password Baru'),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  InputDecoration _passwordDecoration({
    required String hint,
    required IconData icon,
    required bool obscure,
    required VoidCallback onToggle,
  }) {
    return InputDecoration(
      hintText: hint,
      prefixIcon: Icon(icon, color: AppColors.mutedTeal, size: 20),
      suffixIcon: IconButton(
        onPressed: onToggle,
        icon: Icon(
          obscure ? Icons.visibility_off_outlined : Icons.visibility_outlined,
          color: AppColors.gray,
          size: 20,
        ),
      ),
    );
  }
}

class _FieldLabel extends StatelessWidget {
  const _FieldLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w700,
        color: AppColors.darkNavy,
      ),
    );
  }
}
