import 'package:flutter/material.dart';
import '../../core/theme.dart';
import 'auth_session_service.dart';

Future<void> showForceChangePasswordDialog(
  BuildContext context, {
  required SessionService sessionService,
}) {
  return showGeneralDialog<void>(
    context: context,
    barrierDismissible: false,
    barrierColor: const Color(0xB8091624),
    transitionDuration: const Duration(milliseconds: 280),
    pageBuilder: (ctx, _, __) => _ForceChangePasswordDialog(
      sessionService: sessionService,
    ),
    transitionBuilder: (ctx, anim, __, child) {
      final curved = CurvedAnimation(parent: anim, curve: Curves.easeOutCubic);
      return FadeTransition(
        opacity: curved,
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.94, end: 1.0).animate(curved),
          child: child,
        ),
      );
    },
  );
}

class _ForceChangePasswordDialog extends StatefulWidget {
  final SessionService sessionService;
  const _ForceChangePasswordDialog({required this.sessionService});

  @override
  State<_ForceChangePasswordDialog> createState() =>
      _ForceChangePasswordDialogState();
}

class _ForceChangePasswordDialogState
    extends State<_ForceChangePasswordDialog> {
  final _newPwdCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();
  bool _obscureNew = true;
  bool _obscureConfirm = true;
  String? _error;

  @override
  void dispose() {
    _newPwdCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final res = await widget.sessionService.changePassword(
      _newPwdCtrl.text,
      _confirmCtrl.text,
    );
    if (!mounted) return;
    if (res.ok) {
      Navigator.of(context).pop();
    } else {
      setState(() => _error = res.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.saksi;
    final userName = widget.sessionService.currentUser?.name ?? '';

    return PopScope(
      canPop: false,
      child: AlertDialog(
        backgroundColor: palette.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: palette.border),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Keamanan Akun · Wajib Diselesaikan',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: palette.warning,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Ganti Password Baru',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w700,
                color: palette.textMain,
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: 400,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Halo $userName. Karena ini login pertama atau setelah reset '
                'password oleh Admin Sekolah, buat password baru terlebih dahulu.',
                style: TextStyle(fontSize: 13, color: palette.textMuted),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _newPwdCtrl,
                obscureText: _obscureNew,
                decoration: InputDecoration(
                  labelText: 'Password Baru',
                  hintText: 'Minimal 8 karakter',
                  suffixIcon: IconButton(
                    icon: Icon(
                      _obscureNew
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                    onPressed: () =>
                        setState(() => _obscureNew = !_obscureNew),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _confirmCtrl,
                obscureText: _obscureConfirm,
                decoration: InputDecoration(
                  labelText: 'Konfirmasi Password Baru',
                  hintText: 'Ulangi password baru Anda',
                  suffixIcon: IconButton(
                    icon: Icon(
                      _obscureConfirm
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                    onPressed: () =>
                        setState(() => _obscureConfirm = !_obscureConfirm),
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: palette.dangerBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: palette.danger),
                  ),
                  child: Text(
                    _error!,
                    style: TextStyle(fontSize: 12, color: palette.danger),
                  ),
                ),
              ],
            ],
          ),
        ),
        actions: [
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: _submit,
              icon: const Icon(Icons.lock_outline, size: 18),
              label: const Text('Simpan Password & Lanjutkan'),
            ),
          ),
        ],
      ),
    );
  }
}