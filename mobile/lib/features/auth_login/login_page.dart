import 'package:flutter/material.dart';
import '../../core/theme.dart';
import '../../core/theme_controller.dart';
import 'app_user.dart';
import 'auth_session_service.dart';
import 'desk_illustration.dart';

class LoginPage extends StatefulWidget {
  final ThemeController themeController;
  final SessionService sessionService;

  const LoginPage({
    super.key,
    required this.themeController,
    required this.sessionService,
  });

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage>
    with SingleTickerProviderStateMixin {
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  bool _obscurePassword = true;
  String? _errorMessage;

  late final AnimationController _entryCtrl;
  late final Animation<double> _cardFade;
  late final Animation<Offset> _cardSlide;

  @override
  void initState() {
    super.initState();
    _entryCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 520),
    )..forward();
    final curve = CurvedAnimation(parent: _entryCtrl, curve: Curves.easeOutCubic);
    _cardFade = curve;
    _cardSlide = Tween<Offset>(begin: const Offset(0, 0.03), end: Offset.zero)
        .animate(curve);
  }

  @override
  void dispose() {
    _entryCtrl.dispose();
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleLogin({String? email, String? password}) async {
    final res = await widget.sessionService.login(
      email ?? _emailCtrl.text,
      password ?? _passwordCtrl.text,
    );
    if (!mounted) return;
    setState(() => _errorMessage = res.ok ? null : res.error);
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.saksi;
    final isDark = context.isDarkMode;
    final demoAccounts = widget.sessionService.users
        .where((u) => u.role == UserRole.admin || u.role == UserRole.guru)
        .toList();

    return Scaffold(
      body: AnimatedContainer(
        duration: const Duration(milliseconds: 520),
        curve: Curves.easeInOutCubic,
        width: double.infinity,
        height: double.infinity,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [palette.bgStart, palette.bgEnd],
          ),
        ),
        child: CustomPaint(
          painter: _SchoolDoodlePainter(color: palette.doodleColor),
          child: SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 1060),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Align(
                        alignment: Alignment.centerRight,
                        child: _DualIconThemeToggle(
                          isDark: isDark,
                          palette: palette,
                          onTap: widget.themeController.toggle,
                        ),
                      ),
                      const SizedBox(height: 18),
                      FadeTransition(
                        opacity: _cardFade,
                        child: SlideTransition(
                          position: _cardSlide,
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 520),
                            curve: Curves.easeInOutCubic,
                            decoration: BoxDecoration(
                              color: palette.surface,
                              borderRadius: BorderRadius.circular(28),
                              border: Border.all(color: palette.border),
                              boxShadow: [
                                BoxShadow(
                                  color: isDark
                                      ? Colors.black.withAlpha(125)
                                      : const Color(0xFF112840).withAlpha(32),
                                  blurRadius: 48,
                                  offset: const Offset(0, 18),
                                ),
                              ],
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: LayoutBuilder(
                              builder: (context, constraints) {
                                final isWide = constraints.maxWidth >= 820;
                                if (isWide) {
                                  return IntrinsicHeight(
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.stretch,
                                      children: [
                                        Expanded(
                                          flex: 103,
                                          child: Stack(
                                            children: [
                                              _buildLeftPanel(palette, isDark),
                                              Positioned(
                                                top: 0,
                                                bottom: 0,
                                                right: 0,
                                                width: 34,
                                                child: CustomPaint(
                                                  painter: _WaveDividerPainter(
                                                    rightColor: palette.surface,
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Expanded(
                                          flex: 100,
                                          child: _buildRightPanel(
                                            palette,
                                            isDark,
                                            demoAccounts,
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                }
                                return Column(
                                  children: [
                                    _buildLeftPanel(palette, isDark),
                                    _buildRightPanel(palette, isDark, demoAccounts),
                                  ],
                                );
                              },
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLeftPanel(SaksiColors palette, bool isDark) {
    return AnimatedContainer(
      duration: const Duration(milliseconds: 520),
      curve: Curves.easeInOutCubic,
      color: palette.panelLeft,
      padding: const EdgeInsets.fromLTRB(32, 32, 44, 32),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 12,
            runSpacing: 12,
            children: [
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 440),
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: palette.primary,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.verified_user_outlined,
                      color: Colors.white,
                      size: 22,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'SaksiUjian',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: palette.textMain,
                        ),
                      ),
                      Text(
                        'Sistem CBT Sekolah',
                        style: TextStyle(
                          fontSize: 11,
                          color: palette.textMuted,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                decoration: BoxDecoration(
                  color: isDark
                      ? palette.accent.withAlpha(30)
                      : Colors.white.withAlpha(190),
                  borderRadius: BorderRadius.circular(99),
                  border: Border.all(
                    color: isDark
                        ? palette.accent.withAlpha(65)
                        : const Color(0xFFC7DFE0),
                  ),
                ),
                child: Text(
                  'Akses Web: Admin & Guru',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: isDark ? const Color(0xFFD9EBED) : palette.primary,
                  ),
                ),
              ),
            ],
          ),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 28),
            child: DeskIllustration(),
          ),
          const SizedBox(height: 4),
        ],
      ),
    );
  }

  Widget _buildRightPanel(
    SaksiColors palette,
    bool isDark,
    List<AppUser> demoAccounts,
  ) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(36, 36, 40, 36),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            'Masuk ke SaksiUjian',
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w800,
              color: palette.textMain,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Satu akun untuk pengelolaan ujian sekolah',
            style: TextStyle(fontSize: 13.5, color: palette.textMuted),
          ),
          const SizedBox(height: 24),
          Text(
            'Email',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: palette.textMain,
            ),
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _emailCtrl,
            keyboardType: TextInputType.emailAddress,
            onChanged: (_) {
              if (_errorMessage != null) setState(() => _errorMessage = null);
            },
            decoration: InputDecoration(
              hintText: 'nama.akun@smk.id atau @guru.smk.id',
              prefixIcon: Icon(Icons.mail_outline, size: 18, color: palette.textSubtle),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'Password',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: palette.textMain,
            ),
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _passwordCtrl,
            obscureText: _obscurePassword,
            onSubmitted: (_) => _handleLogin(),
            onChanged: (_) {
              if (_errorMessage != null) setState(() => _errorMessage = null);
            },
            decoration: InputDecoration(
              hintText: 'Masukkan password Anda',
              prefixIcon: Icon(Icons.lock_outline, size: 18, color: palette.textSubtle),
              suffixIcon: IconButton(
                icon: Icon(
                  _obscurePassword
                      ? Icons.visibility_outlined
                      : Icons.visibility_off_outlined,
                  size: 18,
                  color: palette.textMuted,
                ),
                onPressed: () =>
                    setState(() => _obscurePassword = !_obscurePassword),
              ),
            ),
          ),
          if (_errorMessage != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: palette.dangerBg,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: palette.danger),
              ),
              child: Text(
                _errorMessage!,
                style: TextStyle(fontSize: 12, color: palette.danger),
              ),
            ),
          ],
          const SizedBox(height: 20),
          ElevatedButton(
            onPressed: _handleLogin,
            child: const Text('Masuk'),
          ),
          const SizedBox(height: 12),
          Text(
            'Lupa password? Reset password dilakukan oleh Admin Sekolah.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: palette.textMuted),
          ),
          const SizedBox(height: 22),
          Row(
            children: [
              Expanded(child: Divider(color: palette.border)),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Text(
                  'AKUN DEMO',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.1,
                    color: palette.textSubtle,
                  ),
                ),
              ),
              Expanded(child: Divider(color: palette.border)),
            ],
          ),
          const SizedBox(height: 14),
          ...demoAccounts.map((account) {
            final isAdmin = account.role == UserRole.admin;
            final passHint = isAdmin ? 'admin123' : 'guru123';
            return AnimatedContainer(
              duration: const Duration(milliseconds: 420),
              margin: const EdgeInsets.only(bottom: 9),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              decoration: BoxDecoration(
                color: palette.surfaceAlt,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: palette.border),
              ),
              child: Row(
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: isAdmin
                          ? const Color(0xFFD05151).withAlpha(isDark ? 42 : 34)
                          : const Color(0xFF81B4B5).withAlpha(isDark ? 42 : 68),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      isAdmin ? Icons.verified_user_outlined : Icons.school_outlined,
                      size: 18,
                      color: isAdmin
                          ? (isDark ? const Color(0xFFE3807E) : const Color(0xFFD05151))
                          : (isDark ? const Color(0xFFB9DCDD) : palette.primary),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          account.roleTitle,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: palette.textMain,
                          ),
                        ),
                        Text(
                          '${account.email} · Pass: $passHint',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 11,
                            color: palette.textMuted,
                          ),
                        ),
                      ],
                    ),
                  ),
                  OutlinedButton(
                    onPressed: () {
                      _emailCtrl.text = account.email;
                      _passwordCtrl.text = account.password;
                      _handleLogin(
                        email: account.email,
                        password: account.password,
                      );
                    },
                    style: OutlinedButton.styleFrom(
                      backgroundColor: isDark
                          ? const Color(0xFF1D3C56)
                          : const Color(0xFFF4FAFB),
                      foregroundColor: isDark ? Colors.white : palette.primary,
                      side: BorderSide(
                        color: isDark
                            ? const Color(0xFF2D516E)
                            : const Color(0xFFCCE2E4),
                      ),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 8,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                    child: const Text(
                      'Masuk',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _DualIconThemeToggle extends StatelessWidget {
  final bool isDark;
  final SaksiColors palette;
  final VoidCallback onTap;

  const _DualIconThemeToggle({
    required this.isDark,
    required this.palette,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(99),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 420),
          padding: const EdgeInsets.fromLTRB(6, 6, 16, 6),
          decoration: BoxDecoration(
            color: isDark ? const Color(0xFF142A40) : const Color(0xFFF4FAFB),
            borderRadius: BorderRadius.circular(99),
            border: Border.all(
              color: isDark ? const Color(0xFF274662) : const Color(0xFFD5E6E7),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                width: 60,
                height: 28,
                child: Stack(
                  children: [
                    AnimatedAlign(
                      duration: const Duration(milliseconds: 420),
                      curve: Curves.easeOutBack,
                      alignment: isDark ? Alignment.centerRight : Alignment.centerLeft,
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 420),
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: isDark ? const Color(0xFFD05151) : const Color(0xFFD7ECEF),
                          shape: BoxShape.circle,
                        ),
                      ),
                    ),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        Icon(
                          Icons.wb_sunny_outlined,
                          size: 14,
                          color: isDark ? const Color(0xFF768D9B) : palette.primary,
                        ),
                        Icon(
                          Icons.nightlight_round,
                          size: 14,
                          color: isDark ? Colors.white : const Color(0xFF8DA2AA),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                isDark ? 'Mode Gelap' : 'Mode Terang',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: palette.textMain,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _WaveDividerPainter extends CustomPainter {
  final Color rightColor;
  const _WaveDividerPainter({required this.rightColor});

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final path = Path()
      ..moveTo(w, 0)
      ..lineTo(w, h)
      ..lineTo(w * 0.38, h)
      ..cubicTo(w * 0.05, h * 0.85, w * 0.72, h * 0.7, w * 0.34, h * 0.52)
      ..cubicTo(0, h * 0.36, w * 0.78, h * 0.18, w * 0.38, 0)
      ..close();
    canvas.drawPath(path, Paint()..color = rightColor);
  }

  @override
  bool shouldRepaint(covariant _WaveDividerPainter oldDelegate) =>
      oldDelegate.rightColor != rightColor;
}

class _SchoolDoodlePainter extends CustomPainter {
  final Color color;
  const _SchoolDoodlePainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6
      ..strokeCap = StrokeCap.round;

    const tile = 260.0;
    for (double y = 0; y < size.height + tile; y += tile) {
      for (double x = 0; x < size.width + tile; x += tile) {
        // Buku terbuka
        canvas.drawRect(Rect.fromLTWH(x + 24, y + 26, 20, 22), p);
        canvas.drawRect(Rect.fromLTWH(x + 44, y + 26, 20, 22), p);
        // Busur derajat
        canvas.drawArc(Rect.fromLTWH(x + 28, y + 116, 44, 44), 3.14, 3.14, true, p);
        // Jam dinding
        canvas.drawCircle(Offset(x + 146, y + 118), 16, p);
        canvas.drawLine(Offset(x + 146, y + 118), Offset(x + 146, y + 109), p);
        canvas.drawLine(Offset(x + 146, y + 118), Offset(x + 153, y + 122), p);
        // Kalkulator
        canvas.drawRRect(
          RRect.fromRectAndRadius(Rect.fromLTWH(x + 186, y + 190, 28, 36), const Radius.circular(4)),
          p,
        );
        // Penggaris
        canvas.drawRect(Rect.fromLTWH(x + 190, y + 36, 44, 12), p);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SchoolDoodlePainter oldDelegate) =>
      oldDelegate.color != color;
}
