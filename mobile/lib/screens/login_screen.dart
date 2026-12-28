import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/auth_session_store.dart';
import '../core/exam_runtime.dart';
import '../core/supabase_config.dart';
import '../features/student_exam/data/supabase_exam_repository.dart';
import '../theme/app_colors.dart';
import '../widgets/saksi_avatar.dart';
import 'proctor_home_screen.dart';
import 'student_home_screen.dart';

/// F-001: Halaman Masuk (Login)
/// Satu halaman login untuk Siswa & Guru/Pengawas dengan 2 isian:
/// Email dan Password. Maskot black cat bereaksi saat mengetik!
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _emailFocus = FocusNode();
  final _passwordFocus = FocusNode();
  bool _obscurePassword = true;
  bool _submitting = false;
  double _lookX = 0.0;

  @override
  void initState() {
    super.initState();
    _emailFocus.addListener(_onFocusChange);
    _passwordFocus.addListener(_onFocusChange);
    _emailCtrl.addListener(_onEmailTyped);
  }

  @override
  void dispose() {
    _emailFocus.removeListener(_onFocusChange);
    _passwordFocus.removeListener(_onFocusChange);
    _emailCtrl.removeListener(_onEmailTyped);
    _emailFocus.dispose();
    _passwordFocus.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  void _onFocusChange() {
    setState(() {
      if (!_emailFocus.hasFocus) {
        _lookX = 0.0;
      } else {
        _updateLookX();
      }
    });
  }

  void _onEmailTyped() {
    if (_emailFocus.hasFocus) {
      setState(_updateLookX);
    }
  }

  void _updateLookX() {
    final len = _emailCtrl.text.length;
    _lookX = ((len / 20.0) * 2.0 - 1.0).clamp(-1.0, 1.0);
  }

  BlackCatMood _currentCatMood() {
    if (_passwordFocus.hasFocus) {
      return _obscurePassword ? BlackCatMood.coverEyes : BlackCatMood.peek;
    }
    return BlackCatMood.idle;
  }

  Future<void> _navigateToRole({required bool isProctor}) async {
    await AuthSessionStore.saveRole(isProctor ? 'guru' : 'siswa');
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) =>
            isProctor ? const ProctorHomeScreen() : const StudentHomeScreen(),
      ),
    );
  }

  Future<void> _handleLogin() async {
    if (!_formKey.currentState!.validate() || _submitting) return;
    final email = _emailCtrl.text.trim().toLowerCase();
    final password = _passwordCtrl.text;

    if (!SupabaseConfig.isConfigured) {
      _navigateToRole(isProctor: email.contains('@guru'));
      return;
    }

    setState(() => _submitting = true);
    try {
      await Supabase.instance.client.auth.signInWithPassword(
        email: email,
        password: password,
      );
      final deviceId = await ExamLocalStore.instance.getOrCreateDeviceId();
      await SupabaseStudentExamRepository.bindDevice(deviceId);
      final flags =
          await SupabaseStudentExamRepository.fetchCurrentAccountFlags();
      if (!mounted) return;
      _navigateToRole(isProctor: flags.peran == 'guru');
    } on AuthException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.message),
          backgroundColor: AppColors.coralRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } on PostgrestException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.message),
          backgroundColor: AppColors.coralRed,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final screenHeight = MediaQuery.sizeOf(context).height;

    return Scaffold(
      backgroundColor: AppColors.pastelTurquoise,
      body: Stack(
        children: [
          const Positioned.fill(
            child: CustomPaint(painter: _LoginIllustratedBackdropPainter()),
          ),
          SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 22),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: screenHeight -
                      MediaQuery.paddingOf(context).top -
                      MediaQuery.paddingOf(context).bottom,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const SizedBox(height: 18),

                    // Maskot black cat hidup + aksen garis coral ceria
                    Stack(
                      clipBehavior: Clip.none,
                      alignment: Alignment.center,
                      children: [
                        SaksiAvatar(
                          size: 86,
                          variant: SaksiAvatarVariant.student,
                          mood: _currentCatMood(),
                          lookX: _lookX,
                          enableTapBubble: true,
                        ),
                        const Positioned(
                          right: -18,
                          top: 2,
                          child: SizedBox(
                            width: 22,
                            height: 24,
                            child: CustomPaint(
                              painter: _LoginCoralRaysPainter(),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'SaksiUjian',
                      style: TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                        letterSpacing: -0.7,
                      ),
                    ),
                    const SizedBox(height: 10),

                    // Garis tipis mengapit badge tagline
                    Row(
                      children: [
                        Expanded(
                          child: Container(
                            height: 2,
                            decoration: BoxDecoration(
                              color:
                                  AppColors.mutedTeal.withValues(alpha: 0.55),
                              borderRadius: BorderRadius.circular(99),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 7,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.darkNavy,
                            borderRadius: BorderRadius.circular(999),
                            boxShadow: [
                              BoxShadow(
                                color:
                                    AppColors.darkNavy.withValues(alpha: 0.16),
                                blurRadius: 10,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: const Text(
                            'CBT Sekolah • Aman & Terpercaya',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AppColors.pureWhite,
                              letterSpacing: 0.15,
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Container(
                            height: 2,
                            decoration: BoxDecoration(
                              color:
                                  AppColors.mutedTeal.withValues(alpha: 0.55),
                              borderRadius: BorderRadius.circular(99),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),

                    // Card form login putih bersih
                    Container(
                      width: double.infinity,
                      constraints: const BoxConstraints(maxWidth: 420),
                      padding: const EdgeInsets.fromLTRB(22, 26, 22, 22),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(28),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.10),
                            blurRadius: 30,
                            offset: const Offset(0, 14),
                          ),
                        ],
                      ),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Center(
                              child: Text(
                                'Masuk',
                                style: TextStyle(
                                  fontSize: 25,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.darkNavy,
                                  letterSpacing: -0.4,
                                ),
                              ),
                            ),
                            const SizedBox(height: 5),
                            const Center(
                              child: Text(
                                'Gunakan akun email yang diberikan sekolah',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 13.5,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ),
                            const SizedBox(height: 22),

                            // Label Email dengan ikon kecil
                            const Row(
                              children: [
                                Icon(
                                  Icons.mail_rounded,
                                  size: 16,
                                  color: AppColors.darkNavy,
                                ),
                                SizedBox(width: 7),
                                Text(
                                  'Email',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            TextFormField(
                              controller: _emailCtrl,
                              focusNode: _emailFocus,
                              keyboardType: TextInputType.emailAddress,
                              textInputAction: TextInputAction.next,
                              autocorrect: false,
                              decoration: _fieldDecoration(
                                hint: 'nama@smk.belajar.id',
                                icon: Icons.mail_outline_rounded,
                              ),
                              validator: (value) {
                                final text = value?.trim() ?? '';
                                if (text.isEmpty) {
                                  return 'Email wajib diisi';
                                }
                                if (!text.contains('@')) {
                                  return 'Format email tidak valid';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 16),

                            // Label Password dengan ikon kecil
                            const Row(
                              children: [
                                Icon(
                                  Icons.lock_rounded,
                                  size: 16,
                                  color: AppColors.darkNavy,
                                ),
                                SizedBox(width: 7),
                                Text(
                                  'Password',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            TextFormField(
                              controller: _passwordCtrl,
                              focusNode: _passwordFocus,
                              obscureText: _obscurePassword,
                              textInputAction: TextInputAction.done,
                              onFieldSubmitted: (_) => _handleLogin(),
                              decoration: _fieldDecoration(
                                hint: 'Masukkan password',
                                icon: Icons.lock_outline_rounded,
                                suffix: IconButton(
                                  onPressed: () {
                                    setState(() {
                                      _obscurePassword = !_obscurePassword;
                                    });
                                  },
                                  tooltip: _obscurePassword
                                      ? 'Tampilkan password'
                                      : 'Sembunyikan password',
                                  icon: Icon(
                                    _obscurePassword
                                        ? Icons.visibility_off_outlined
                                        : Icons.visibility_outlined,
                                    color: AppColors.gray,
                                    size: 20,
                                  ),
                                ),
                              ),
                              validator: (value) {
                                if (value == null || value.isEmpty) {
                                  return 'Password wajib diisi';
                                }
                                return null;
                              },
                            ),
                            const SizedBox(height: 22),

                            // Tombol Masuk dengan ikon panah bulat kanan
                            ElevatedButton(
                              onPressed: _submitting ? null : _handleLogin,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.darkNavy,
                                minimumSize: const Size(double.infinity, 52),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(16),
                                ),
                              ),
                              child: _submitting
                                  ? const SizedBox(
                                      width: 20,
                                      height: 20,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: AppColors.pureWhite,
                                      ),
                                    )
                                  : Row(
                                      mainAxisAlignment:
                                          MainAxisAlignment.center,
                                      children: [
                                        const Text(
                                          'Masuk',
                                          style: TextStyle(
                                            fontSize: 16,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                        const SizedBox(width: 10),
                                        Container(
                                          width: 24,
                                          height: 24,
                                          decoration: BoxDecoration(
                                            color: AppColors.pureWhite
                                                .withValues(alpha: 0.14),
                                            shape: BoxShape.circle,
                                          ),
                                          child: const Icon(
                                            Icons.arrow_forward_rounded,
                                            size: 15,
                                            color: AppColors.pureWhite,
                                          ),
                                        ),
                                      ],
                                    ),
                            ),
                            const SizedBox(height: 18),

                            // Divider + Hubungi admin sekolah
                            Row(
                              children: [
                                const Expanded(
                                  child: Divider(color: AppColors.borderLight),
                                ),
                                const Padding(
                                  padding: EdgeInsets.symmetric(horizontal: 10),
                                  child: Text(
                                    'Lupa password atau kendala login?',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      color: AppColors.textSecondary,
                                    ),
                                  ),
                                ),
                                const Expanded(
                                  child: Divider(color: AppColors.borderLight),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            const Center(
                              child: Text(
                                'Hubungi admin sekolah',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.deepBlue,
                                  decoration: TextDecoration.underline,
                                  decorationColor: AppColors.deepBlue,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Pill Pratinjau: Siswa | Pengawas
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite.withValues(alpha: 0.88),
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: AppColors.pureWhite,
                          width: 1.3,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.12),
                            blurRadius: 14,
                            offset: const Offset(0, 6),
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Text(
                            'Pratinjau:',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(width: 8),
                          _PreviewChip(
                            label: 'Siswa',
                            icon: Icons.school_rounded,
                            color: AppColors.deepBlue,
                            bg: AppColors.lightAqua,
                            onTap: () => _navigateToRole(isProctor: false),
                          ),
                          Container(
                            width: 1,
                            height: 18,
                            margin: const EdgeInsets.symmetric(horizontal: 8),
                            color: AppColors.softAqua,
                          ),
                          _PreviewChip(
                            label: 'Pengawas',
                            icon: Icons.groups_rounded,
                            color: AppColors.coralRed,
                            bg: AppColors.coralSoft.withValues(alpha: 0.22),
                            onTap: () => _navigateToRole(isProctor: true),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 98),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  InputDecoration _fieldDecoration({
    required String hint,
    required IconData icon,
    Widget? suffix,
  }) {
    return InputDecoration(
      hintText: hint,
      filled: true,
      fillColor: const Color(0xFFF1F8F9),
      prefixIcon: Icon(icon, color: AppColors.deepBlue, size: 20),
      suffixIcon: suffix,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFBBD8DC), width: 1.2),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.deepBlue, width: 1.5),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.coralRed, width: 1.2),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: AppColors.coralRed, width: 1.5),
      ),
    );
  }
}

class _PreviewChip extends StatelessWidget {
  const _PreviewChip({
    required this.label,
    required this.icon,
    required this.color,
    required this.bg,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final Color color;
  final Color bg;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: color),
            const SizedBox(width: 5),
            Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LoginCoralRaysPainter extends CustomPainter {
  const _LoginCoralRaysPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = AppColors.coralSoft
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(2, 13), const Offset(8, 2), p);
    canvas.drawLine(const Offset(8, 20), const Offset(19, 14), p);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Backdrop ilustratif bergaya SaksiUjian: pastel aqua waves, dot-grid,
/// sparkles, bukit navy, tumpukan buku di kiri, dan topi toga di kanan.
class _LoginIllustratedBackdropPainter extends CustomPainter {
  const _LoginIllustratedBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    // 1. Gradasi latar lembut pastel turquoise -> light aqua
    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFFCDE7E9),
            Color(0xFFE3F4F4),
            Color(0xFFD0E9EB),
          ],
          stops: [0.0, 0.5, 1.0],
        ).createShader(Rect.fromLTWH(0, 0, w, h)),
    );

    // 2. Lingkaran & gelombang lembut bagian atas
    canvas.drawCircle(
      Offset(w * 0.08, h * 0.08),
      w * 0.34,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.24),
    );
    canvas.drawCircle(
      Offset(w * 0.94, h * 0.10),
      w * 0.28,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.22),
    );
    canvas.drawCircle(
      Offset(w * 0.96, h * 0.14),
      w * 0.14,
      Paint()
        ..color = AppColors.pureWhite.withValues(alpha: 0.45)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0,
    );

    // 3. Dot-grid kiri atas & kanan atas
    final dotPaint = Paint()
      ..color = AppColors.mutedTeal.withValues(alpha: 0.36);
    for (int r = 0; r < 4; r++) {
      for (int c = 0; c < 4; c++) {
        canvas.drawCircle(
          Offset(18.0 + c * 11.0, h * 0.09 + r * 11.0),
          1.8,
          dotPaint,
        );
      }
    }
    for (int r = 0; r < 4; r++) {
      for (int c = 0; c < 4; c++) {
        canvas.drawCircle(
          Offset(w - 54.0 + c * 11.0, h * 0.22 + r * 11.0),
          1.8,
          dotPaint,
        );
      }
    }

    // 4. Sparkle bintang 4-titik
    final starLight = Paint()
      ..color = AppColors.mutedTeal.withValues(alpha: 0.58);
    _drawStar(canvas, Offset(w * 0.22, h * 0.20), 8, starLight);
    _drawStar(canvas, Offset(w * 0.80, h * 0.20), 10, starLight);

    // 5. Gelombang bukit bawah (muted teal + deep blue + dark navy)
    final backHill = Path()
      ..moveTo(0, h * 0.84)
      ..quadraticBezierTo(w * 0.28, h * 0.78, w * 0.56, h * 0.86)
      ..quadraticBezierTo(w * 0.80, h * 0.92, w, h * 0.82)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      backHill,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.45),
    );

    final midHill = Path()
      ..moveTo(0, h * 0.87)
      ..quadraticBezierTo(w * 0.25, h * 0.82, w * 0.52, h * 0.91)
      ..quadraticBezierTo(w * 0.78, h * 0.96, w, h * 0.86)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      midHill,
      Paint()..color = AppColors.deepBlue.withValues(alpha: 0.85),
    );

    final frontHill = Path()
      ..moveTo(0, h * 0.91)
      ..quadraticBezierTo(w * 0.30, h * 0.88, w * 0.60, h * 0.94)
      ..quadraticBezierTo(w * 0.84, h * 0.98, w, h * 0.90)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(frontHill, Paint()..color = AppColors.darkNavy);

    // 6. Daun dekoratif kecil di kiri bawah
    final leaf = Path()
      ..moveTo(w * 0.08, h * 0.86)
      ..quadraticBezierTo(w * 0.02, h * 0.79, w * 0.07, h * 0.74)
      ..quadraticBezierTo(w * 0.12, h * 0.80, w * 0.08, h * 0.86)
      ..close();
    canvas.drawPath(leaf, Paint()..color = AppColors.deepBlue);

    // 7. Tumpukan buku di kiri bawah + bookmark coral
    _drawBook(
      canvas,
      Rect.fromLTWH(w * 0.04, h * 0.925, w * 0.28, 16),
      const Color(0xFF285573),
    );
    _drawBook(
      canvas,
      Rect.fromLTWH(w * 0.07, h * 0.900, w * 0.25, 15),
      const Color(0xFF3E7895),
    );
    // Bookmark coral
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.23, h * 0.925)
        ..lineTo(w * 0.255, h * 0.925)
        ..lineTo(w * 0.255, h * 0.955)
        ..lineTo(w * 0.2425, h * 0.945)
        ..lineTo(w * 0.23, h * 0.955)
        ..close(),
      Paint()..color = AppColors.coralSoft,
    );

    // 8. Topi wisuda (toga) di kanan bawah + tassel coral
    final capCenter = Offset(w * 0.84, h * 0.89);
    final capTop = Path()
      ..moveTo(capCenter.dx, capCenter.dy - 18)
      ..lineTo(capCenter.dx + 44, capCenter.dy - 2)
      ..lineTo(capCenter.dx, capCenter.dy + 13)
      ..lineTo(capCenter.dx - 44, capCenter.dy - 2)
      ..close();
    canvas.drawPath(capTop, Paint()..color = AppColors.darkNavy);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(capCenter.dx, capCenter.dy + 16),
          width: 44,
          height: 18,
        ),
        const Radius.circular(6),
      ),
      Paint()..color = const Color(0xFF1A3A53),
    );
    // Tassel coral
    canvas.drawLine(
      Offset(capCenter.dx + 34, capCenter.dy + 1),
      Offset(capCenter.dx + 34, capCenter.dy + 28),
      Paint()
        ..color = AppColors.coralSoft
        ..strokeWidth = 2.6,
    );
    canvas.drawCircle(
      Offset(capCenter.dx + 34, capCenter.dy + 31),
      4.2,
      Paint()..color = AppColors.coralSoft,
    );

    _drawStar(
      canvas,
      Offset(w * 0.54, h * 0.92),
      6.5,
      Paint()..color = AppColors.deepBlue.withValues(alpha: 0.72),
    );
  }

  void _drawBook(Canvas canvas, Rect rect, Color coverColor) {
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, const Radius.circular(4)),
      Paint()..color = coverColor,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(rect.left + 8, rect.top + 4, rect.width - 12, rect.height - 8),
        const Radius.circular(2),
      ),
      Paint()..color = AppColors.lightAqua.withValues(alpha: 0.85),
    );
  }

  void _drawStar(Canvas canvas, Offset c, double r, Paint paint) {
    final path = Path()
      ..moveTo(c.dx, c.dy - r)
      ..quadraticBezierTo(c.dx, c.dy, c.dx + r * 0.75, c.dy)
      ..quadraticBezierTo(c.dx, c.dy, c.dx, c.dy + r)
      ..quadraticBezierTo(c.dx, c.dy, c.dx - r * 0.75, c.dy)
      ..quadraticBezierTo(c.dx, c.dy, c.dx, c.dy - r)
      ..close();
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
