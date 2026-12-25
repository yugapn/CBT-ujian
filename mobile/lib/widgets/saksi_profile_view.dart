import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import 'saksi_avatar.dart';

class ProfileStatItem {
  const ProfileStatItem({
    required this.label,
    required this.value,
    required this.color,
    required this.bg,
  });

  final String label;
  final String value;
  final Color color;
  final Color bg;
}

/// Tampilan halaman Profile ringkas & relevan khusus aplikasi CBT SaksiUjian.
/// Hanya menampilkan data yang memang ada di database (`siswa`/`guru`, `akun`,
/// `kelas`, `sekolah`) tanpa field administratif kosong seperti berat badan/agama.
class SaksiProfileView extends StatelessWidget {
  const SaksiProfileView({
    super.key,
    required this.name,
    required this.badgePrimary,
    required this.badgeSecondary,
    required this.email,
    required this.roleLabel,
    required this.schoolName,
    required this.academicYear,
    required this.deviceStatus,
    required this.variant,
    required this.stats,
    required this.canLogout,
    required this.onChangePassword,
    required this.onOpenSettings,
    required this.onLogout,
  });

  final String name;
  final String badgePrimary;
  final String badgeSecondary;
  final String email;
  final String roleLabel;
  final String schoolName;
  final String academicYear;
  final String deviceStatus;
  final SaksiAvatarVariant variant;
  final List<ProfileStatItem> stats;
  final bool canLogout;
  final VoidCallback onChangePassword;
  final VoidCallback onOpenSettings;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Column(
        children: [
          // 1. Kartu Identitas Utama bergaya ilustrasi gelombang + Tombol Gear
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              border: Border.all(
                color: AppColors.pureWhite.withValues(alpha: 0.95),
                width: 1.6,
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(alpha: 0.12),
                  blurRadius: 20,
                  offset: const Offset(0, 8),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(22.5),
              child: Stack(
                children: [
                  const Positioned.fill(
                    child: CustomPaint(painter: _ProfileCardBackdropPainter()),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 20, 16, 20),
                    child: Column(
                      children: [
                        Stack(
                          clipBehavior: Clip.none,
                          alignment: Alignment.center,
                          children: [
                            // Ring putih halus di belakang avatar
                            Container(
                              padding: const EdgeInsets.all(5),
                              decoration: BoxDecoration(
                                color: AppColors.pureWhite,
                                shape: BoxShape.circle,
                                boxShadow: [
                                  BoxShadow(
                                    color: AppColors.darkNavy
                                        .withValues(alpha: 0.12),
                                    blurRadius: 14,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              child: SaksiAvatar(
                                size: 84,
                                variant: variant,
                                autoCycle: true,
                                enableTapBubble: true,
                              ),
                            ),
                            // Dua aksen garis coral ceria di kanan atas avatar
                            const Positioned(
                              right: -18,
                              top: 4,
                              child: SizedBox(
                                width: 22,
                                height: 22,
                                child: CustomPaint(
                                  painter: _CoralRaysPainter(),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(
                          name,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 21,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkNavy,
                            letterSpacing: 0.1,
                          ),
                        ),
                        const SizedBox(height: 8),
                        // Garis dekoratif ── ✦ ──
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              width: 42,
                              height: 2,
                              decoration: BoxDecoration(
                                color:
                                    AppColors.mutedTeal.withValues(alpha: 0.65),
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                            Padding(
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 8),
                              child: SizedBox(
                                width: 12,
                                height: 12,
                                child: CustomPaint(
                                  painter: _SingleSparklePainter(
                                    color: AppColors.mutedTeal,
                                  ),
                                ),
                              ),
                            ),
                            Container(
                              width: 42,
                              height: 2,
                              decoration: BoxDecoration(
                                color:
                                    AppColors.mutedTeal.withValues(alpha: 0.65),
                                borderRadius: BorderRadius.circular(99),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Wrap(
                          alignment: WrapAlignment.center,
                          spacing: 10,
                          runSpacing: 8,
                          children: [
                            _IdentityBadge(
                              icon: variant == SaksiAvatarVariant.student
                                  ? Icons.school_rounded
                                  : Icons.badge_rounded,
                              text: badgePrimary,
                            ),
                            _IdentityBadge(
                              icon: Icons.badge_outlined,
                              text: badgeSecondary,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  // Tombol bulat Pengaturan di sudut kanan atas
                  Positioned(
                    right: 12,
                    top: 12,
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.10),
                            blurRadius: 10,
                            offset: const Offset(0, 3),
                          ),
                        ],
                      ),
                      child: IconButton(
                        onPressed: onOpenSettings,
                        tooltip: 'Pengaturan Aplikasi',
                        style: IconButton.styleFrom(
                          backgroundColor:
                              AppColors.pureWhite.withValues(alpha: 0.94),
                          minimumSize: const Size(42, 42),
                          padding: EdgeInsets.zero,
                          shape: const CircleBorder(),
                          side: BorderSide(
                            color: AppColors.softAqua.withValues(alpha: 0.9),
                            width: 1.2,
                          ),
                        ),
                        icon: const Icon(
                          Icons.settings_rounded,
                          color: AppColors.darkNavy,
                          size: 21,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),

          // 2. Ringkasan 3 kotak
          if (stats.isNotEmpty) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: AppColors.softAqua.withValues(alpha: 0.8),
                ),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.darkNavy.withValues(alpha: 0.04),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Row(
                children: [
                  for (int i = 0; i < stats.length; i++) ...[
                    if (i > 0) const SizedBox(width: 8),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          vertical: 10,
                          horizontal: 6,
                        ),
                        decoration: BoxDecoration(
                          color: stats[i].bg,
                          borderRadius: BorderRadius.circular(13),
                        ),
                        child: Column(
                          children: [
                            Text(
                              stats[i].value,
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: stats[i].color,
                              ),
                            ),
                            const SizedBox(height: 1),
                            Text(
                              stats[i].label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],

          // 3. Data Akun & Sekolah (read-only)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: AppColors.softAqua.withValues(alpha: 0.8),
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'DATA AKUN & SEKOLAH',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    color: AppColors.mutedTeal,
                    letterSpacing: 0.7,
                  ),
                ),
                const SizedBox(height: 8),
                _InfoRow(
                  icon: Icons.mail_outline_rounded,
                  label: 'Email',
                  value: email,
                ),
                const Divider(height: 1, color: AppColors.borderLight),
                _InfoRow(
                  icon: Icons.apartment_rounded,
                  label: 'Sekolah',
                  value: schoolName,
                ),
                const Divider(height: 1, color: AppColors.borderLight),
                _InfoRow(
                  icon: Icons.calendar_today_outlined,
                  label: 'Tahun Pelajaran',
                  value: academicYear,
                ),
                const Divider(height: 1, color: AppColors.borderLight),
                _InfoRow(
                  icon: Icons.verified_user_outlined,
                  label: 'Peran',
                  value: roleLabel,
                ),
                const Divider(height: 1, color: AppColors.borderLight),
                _InfoRow(
                  icon: Icons.smartphone_rounded,
                  label: 'Perangkat',
                  value: deviceStatus,
                  highlightValue: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // 4. Aksi Utama
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: AppColors.softAqua.withValues(alpha: 0.8),
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              children: [
                _ActionTile(
                  icon: Icons.lock_reset_rounded,
                  iconColor: AppColors.deepBlue,
                  title: 'Ganti Password',
                  subtitle: 'Perbarui kata sandi akun kamu',
                  onTap: onChangePassword,
                ),
                const Divider(
                  height: 1,
                  indent: 58,
                  endIndent: 14,
                  color: AppColors.borderLight,
                ),
                _ActionTile(
                  icon: Icons.logout_rounded,
                  iconColor: AppColors.coralRed,
                  title: canLogout
                      ? 'Keluar / Log Out'
                      : 'Log Out Nonaktif (Sedang Ujian)',
                  subtitle: canLogout
                      ? 'Lepas sesi perangkat ini'
                      : 'Selesaikan ujian terlebih dahulu',
                  titleColor: canLogout ? AppColors.coralRed : AppColors.gray,
                  onTap: canLogout ? onLogout : null,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _IdentityBadge extends StatelessWidget {
  const _IdentityBadge({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
      decoration: BoxDecoration(
        color: AppColors.lightAqua.withValues(alpha: 0.94),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: AppColors.pureWhite.withValues(alpha: 0.9),
          width: 1.3,
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.darkNavy.withValues(alpha: 0.10),
            blurRadius: 8,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: AppColors.darkNavy),
          const SizedBox(width: 6),
          Text(
            text,
            style: const TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileCardBackdropPainter extends CustomPainter {
  const _ProfileCardBackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    // 1. Gradasi dasar terang off-white -> pale cyan
    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xFFF6FCFC),
            Color(0xFFEAF6F7),
            Color(0xFFF8FCFC),
          ],
        ).createShader(Rect.fromLTWH(0, 0, w, h)),
    );

    // 2. Gelombang pastel aqua kiri atas
    final topLeftWave = Path()
      ..moveTo(0, 0)
      ..lineTo(w * 0.28, 0)
      ..quadraticBezierTo(w * 0.18, h * 0.26, 0, h * 0.28)
      ..close();
    canvas.drawPath(
      topLeftWave,
      Paint()..color = AppColors.pastelTurquoise.withValues(alpha: 0.72),
    );

    // 3. Pita gelombang pastel lembut melintas dari tengah ke kanan atas
    final midWave = Path()
      ..moveTo(0, h * 0.56)
      ..quadraticBezierTo(w * 0.28, h * 0.34, w * 0.54, h * 0.42)
      ..quadraticBezierTo(w * 0.78, h * 0.48, w, h * 0.16)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      midWave,
      Paint()..color = AppColors.pastelTurquoise.withValues(alpha: 0.52),
    );

    // 4. Gelombang putih tipis pemisah di belakang nama/badge
    final softHighlight = Path()
      ..moveTo(0, h * 0.72)
      ..quadraticBezierTo(w * 0.32, h * 0.52, w * 0.64, h * 0.62)
      ..quadraticBezierTo(w * 0.86, h * 0.68, w, h * 0.44)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      softHighlight,
      Paint()..color = AppColors.pureWhite.withValues(alpha: 0.78),
    );

    // 5. Dot-grid lembut di kiri (6x4)
    final dotPaint = Paint()
      ..color = AppColors.mutedTeal.withValues(alpha: 0.38);
    for (int r = 0; r < 4; r++) {
      for (int c = 0; c < 6; c++) {
        canvas.drawCircle(
          Offset(14.0 + c * 11.0, h * 0.30 + r * 11.0),
          1.7,
          dotPaint,
        );
      }
    }

    // 6. Bukit kanan bawah (muted teal + dark navy)
    final rightTeal = Path()
      ..moveTo(w * 0.62, h)
      ..quadraticBezierTo(w * 0.80, h * 0.76, w, h * 0.70)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(
      rightTeal,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.65),
    );

    final rightNavy = Path()
      ..moveTo(w * 0.76, h)
      ..quadraticBezierTo(w * 0.90, h * 0.85, w, h * 0.80)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(rightNavy, Paint()..color = AppColors.darkNavy);

    // 7. Pita coral lembut di atas bukit navy kiri bawah
    final leftCoral = Path()
      ..moveTo(0, h * 0.64)
      ..quadraticBezierTo(w * 0.14, h * 0.68, w * 0.25, h * 0.90)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      leftCoral,
      Paint()..color = AppColors.coralSoft.withValues(alpha: 0.92),
    );

    // 8. Bukit navy kiri bawah
    final leftNavy = Path()
      ..moveTo(0, h * 0.72)
      ..quadraticBezierTo(w * 0.16, h * 0.76, w * 0.32, h * 0.94)
      ..quadraticBezierTo(w * 0.40, h, w * 0.46, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(leftNavy, Paint()..color = AppColors.darkNavy);

    // 9. Sparkles 4-titik
    _drawStar(
      canvas,
      Offset(w * 0.21, h * 0.24),
      6.5,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.65),
    );
    _drawStar(
      canvas,
      Offset(w * 0.81, h * 0.37),
      6.5,
      Paint()..color = AppColors.darkNavy,
    );
    _drawStar(
      canvas,
      Offset(w * 0.91, h * 0.50),
      8.0,
      Paint()..color = AppColors.deepBlue.withValues(alpha: 0.78),
    );
    _drawStar(
      canvas,
      Offset(w * 0.80, h * 0.58),
      4.8,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.58),
    );
    _drawStar(
      canvas,
      Offset(w * 0.08, h * 0.90),
      4.5,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.55),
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

class _CoralRaysPainter extends CustomPainter {
  const _CoralRaysPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = AppColors.coralSoft
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(2, 12), const Offset(8, 2), p);
    canvas.drawLine(const Offset(8, 18), const Offset(19, 13), p);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _SingleSparklePainter extends CustomPainter {
  const _SingleSparklePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final r = size.width * 0.5;
    final path = Path()
      ..moveTo(c.dx, c.dy - r)
      ..quadraticBezierTo(c.dx, c.dy, c.dx + r * 0.8, c.dy)
      ..quadraticBezierTo(c.dx, c.dy, c.dx, c.dy + r)
      ..quadraticBezierTo(c.dx, c.dy, c.dx - r * 0.8, c.dy)
      ..quadraticBezierTo(c.dx, c.dy, c.dx, c.dy - r)
      ..close();
    canvas.drawPath(path, Paint()..color = color);
  }

  @override
  bool shouldRepaint(covariant _SingleSparklePainter oldDelegate) =>
      oldDelegate.color != color;
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
    this.highlightValue = false,
  });

  final IconData icon;
  final String label;
  final String value;
  final bool highlightValue;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          Icon(icon, size: 17, color: AppColors.mutedTeal),
          const SizedBox(width: 10),
          Text(
            label,
            style: const TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: highlightValue ? AppColors.deepBlue : AppColors.darkNavy,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.titleColor,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;
  final Color? titleColor;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
      enabled: onTap != null,
      onTap: onTap,
      leading: Container(
        width: 34,
        height: 34,
        decoration: BoxDecoration(
          color: iconColor.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, size: 19, color: iconColor),
      ),
      title: Text(
        title,
        style: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: titleColor ?? AppColors.darkNavy,
        ),
      ),
      subtitle: Text(subtitle, style: const TextStyle(fontSize: 12)),
      trailing: onTap != null
          ? const Icon(Icons.chevron_right_rounded, color: AppColors.gray)
          : null,
    );
  }
}
