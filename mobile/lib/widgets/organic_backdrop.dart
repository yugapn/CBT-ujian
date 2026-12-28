import 'package:flutter/material.dart';
import '../theme/app_colors.dart';

/// Ilustrasi latar organik bernuansa pastel turquoise & dark navy
/// mengikuti gaya referensi desain login (bukit & daun geometris lembut).
class LightOrganicBackdrop extends StatelessWidget {
  const LightOrganicBackdrop({super.key});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        painter: _LightOrganicPainter(),
        size: Size.infinite,
      ),
    );
  }
}

class _LightOrganicPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final bgPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          AppColors.pastelTurquoise,
          AppColors.lightAqua,
          AppColors.paleCyan,
        ],
        stops: [0.0, 0.52, 1.0],
      ).createShader(Rect.fromLTWH(0, 0, w, h));
    canvas.drawRect(Rect.fromLTWH(0, 0, w, h), bgPaint);

    final linePaint = Paint()
      ..color = AppColors.mutedTeal.withValues(alpha: 0.35)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4;
    canvas.drawCircle(Offset(w * 0.14, h * 0.08), w * 0.22, linePaint);
    canvas.drawCircle(Offset(w * 0.90, h * 0.12), w * 0.16, linePaint);
    canvas.drawCircle(Offset(w * 0.78, h * 0.24), 10, linePaint);
    canvas.drawCircle(Offset(w * 0.18, h * 0.22), 6, linePaint);

    final p1 = Path()
      ..moveTo(0, h * 0.80)
      ..quadraticBezierTo(w * 0.30, h * 0.72, w * 0.56, h * 0.82)
      ..quadraticBezierTo(w * 0.82, h * 0.91, w, h * 0.77)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(p1, Paint()..color = AppColors.softAqua);

    final p2 = Path()
      ..moveTo(0, h * 0.87)
      ..quadraticBezierTo(w * 0.22, h * 0.80, w * 0.45, h * 0.89)
      ..quadraticBezierTo(w * 0.76, h * 0.98, w, h * 0.84)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      p2,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.85),
    );

    final p3 = Path()
      ..moveTo(0, h * 0.90)
      ..quadraticBezierTo(w * 0.20, h * 0.85, w * 0.42, h * 0.95)
      ..lineTo(w * 0.52, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(p3, Paint()..color = AppColors.deepBlue);

    final p4 = Path()
      ..moveTo(w * 0.50, h)
      ..quadraticBezierTo(w * 0.72, h * 0.86, w, h * 0.90)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(p4, Paint()..color = AppColors.darkNavy);

    final leaf1 = Path()
      ..moveTo(w * 0.08, h * 0.96)
      ..quadraticBezierTo(w * 0.02, h * 0.84, w * 0.14, h * 0.80)
      ..quadraticBezierTo(w * 0.19, h * 0.89, w * 0.08, h * 0.96)
      ..close();
    canvas.drawPath(leaf1, Paint()..color = AppColors.darkNavy);

    final leaf2 = Path()
      ..moveTo(w * 0.88, h * 0.95)
      ..quadraticBezierTo(w * 0.78, h * 0.85, w * 0.87, h * 0.78)
      ..quadraticBezierTo(w * 0.96, h * 0.86, w * 0.88, h * 0.95)
      ..close();
    canvas.drawPath(leaf2, Paint()..color = AppColors.mutedTeal);

    final coralDot = Paint()..color = AppColors.coralSoft.withValues(alpha: 0.9);
    canvas.drawCircle(Offset(w * 0.24, h * 0.84), 5, coralDot);
    canvas.drawCircle(Offset(w * 0.75, h * 0.86), 4, coralDot);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

/// Capsule AppBar bergaya frosted-glass menyatu sesuai referensi mockup
/// (ikon menu kiri bulat, logo tengah, lonceng kanan bulat dengan titik coral).
class CapsuleAppBar extends StatelessWidget {
  const CapsuleAppBar({
    super.key,
    required this.onMenuPressed,
    this.onNotificationPressed,
    this.title = 'SaksiUjian',
    this.icon = Icons.school_rounded,
    this.accentIconColor = AppColors.pureWhite,
    this.showNotificationDot = false,
    this.showNotificationButton = false,
  });

  final VoidCallback onMenuPressed;
  final VoidCallback? onNotificationPressed;
  final String title;
  final IconData icon;
  final Color accentIconColor;
  final bool showNotificationDot;
  final bool showNotificationButton;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 6, 16, 6),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
      decoration: BoxDecoration(
        color: AppColors.pureWhite.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: AppColors.pastelTurquoise.withValues(alpha: 0.24),
          width: 1.0,
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          _CircleGlassButton(
            icon: Icons.menu_rounded,
            tooltip: 'Menu',
            onPressed: onMenuPressed,
          ),
          Flexible(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 22, color: accentIconColor),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.pureWhite,
                      letterSpacing: 0.2,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (showNotificationButton && onNotificationPressed != null)
            _CircleGlassButton(
              icon: Icons.notifications_rounded,
              tooltip: 'Notifikasi',
              showDot: showNotificationDot,
              onPressed: onNotificationPressed!,
            )
          else
            const SizedBox(width: 38),
        ],
      ),
    );
  }
}

class _CircleGlassButton extends StatelessWidget {
  const _CircleGlassButton({
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.showDot = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onPressed;
  final bool showDot;

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        IconButton(
          onPressed: onPressed,
          tooltip: tooltip,
          style: IconButton.styleFrom(
            backgroundColor: AppColors.pureWhite.withValues(alpha: 0.10),
            minimumSize: const Size(38, 38),
            padding: EdgeInsets.zero,
            shape: const CircleBorder(),
            side: BorderSide(
              color: AppColors.pastelTurquoise.withValues(alpha: 0.22),
            ),
          ),
          icon: Icon(icon, color: AppColors.pureWhite, size: 20),
        ),
        if (showDot)
          Positioned(
            right: 4,
            top: 4,
            child: Container(
              width: 8.5,
              height: 8.5,
              decoration: BoxDecoration(
                color: AppColors.coralRed,
                shape: BoxShape.circle,
                border: Border.all(
                  color: const Color(0xFF0C2135),
                  width: 1.3,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

/// Latar belakang header terpadu (menyatu dari status bar sampai gelombang
/// bawah di belakang kartu menu) mengikuti mockup SaksiUjian terbaru:
/// - Splash organik teal & coral di sudut kiri atas
/// - Gradasi ocean navy dalam + swirl lembut
/// - Watermark topi toga besar halus di kanan tengah
/// - Cluster dot-grid kiri atas & kanan tengah
/// - Arc orbital halus + sparkle bintang 4-titik
/// - Gelombang pastel layered (coral soft + pastel turquoise + off white)
class HeroHeaderBackdrop extends StatelessWidget {
  const HeroHeaderBackdrop({super.key, this.isProctor = false});

  final bool isProctor;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        painter: _HeroHeaderBackdropPainter(isProctor: isProctor),
        size: Size.infinite,
      ),
    );
  }
}

class _HeroHeaderBackdropPainter extends CustomPainter {
  const _HeroHeaderBackdropPainter({required this.isProctor});

  final bool isProctor;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    // 1. Gradasi utama deep ocean navy
    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h),
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: isProctor
              ? const [
                  Color(0xFF091B2C),
                  Color(0xFF0F263B),
                  Color(0xFF17364C),
                ]
              : const [
                  Color(0xFF0A1F33),
                  Color(0xFF112A40),
                  Color(0xFF18394F),
                ],
        ).createShader(Rect.fromLTWH(0, 0, w, h)),
    );

    // 2. Swirl / bentuk organik biru lembut di tengah
    final swirl = Path()
      ..moveTo(0, h * 0.54)
      ..quadraticBezierTo(w * 0.24, h * 0.22, w * 0.66, h * 0.26)
      ..quadraticBezierTo(w * 0.90, h * 0.28, w, h * 0.42)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      swirl,
      Paint()..color = const Color(0xFF1D415A).withValues(alpha: 0.42),
    );

    // 3. Splash organik kecil di sudut kiri atas (seperti referensi)
    final topBlobTeal = Path()
      ..moveTo(0, 0)
      ..lineTo(w * 0.22, 0)
      ..quadraticBezierTo(w * 0.20, h * 0.08, w * 0.08, h * 0.11)
      ..quadraticBezierTo(w * 0.03, h * 0.13, 0, h * 0.16)
      ..close();
    canvas.drawPath(
      topBlobTeal,
      Paint()
        ..color = (isProctor ? AppColors.mutedTeal : AppColors.mutedTeal)
            .withValues(alpha: 0.46),
    );

    final topBlobCoral = Path()
      ..moveTo(0, 0)
      ..lineTo(w * 0.11, 0)
      ..quadraticBezierTo(w * 0.09, h * 0.06, 0, h * 0.08)
      ..close();
    canvas.drawPath(
      topBlobCoral,
      Paint()
        ..color = (isProctor ? AppColors.coralRed : AppColors.coralSoft)
            .withValues(alpha: 0.58),
    );

    // 4. Watermark topi toga (atau perisai pengawas) halus di kanan tengah
    _drawCapWatermark(canvas, Offset(w * 0.78, h * 0.44), w * 0.34);

    // 5. Cluster dot-grid kiri atas & kanan bawah-tengah
    final dotPaint = Paint()
      ..color = AppColors.pastelTurquoise.withValues(alpha: 0.18);
    // Kiri atas (6x4)
    for (int r = 0; r < 4; r++) {
      for (int c = 0; c < 6; c++) {
        canvas.drawCircle(
          Offset(10.0 + c * 14.0, h * 0.26 + r * 14.0),
          1.8,
          dotPaint,
        );
      }
    }
    // Kanan tengah (4x4)
    for (int r = 0; r < 4; r++) {
      for (int c = 0; c < 4; c++) {
        canvas.drawCircle(
          Offset(w - 50.0 + c * 14.0, h * 0.56 + r * 14.0),
          1.8,
          dotPaint,
        );
      }
    }

    // 6. Arc orbital tipis
    final arcPaint = Paint()
      ..color = AppColors.pastelTurquoise.withValues(alpha: 0.28)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1;
    canvas.drawCircle(Offset(w * 1.02, h * 0.32), w * 0.22, arcPaint);
    canvas.drawCircle(Offset(w * 0.02, h * 0.62), w * 0.24, arcPaint);

    // 7. Sparkle bintang 4-titik
    final starLight = Paint()
      ..color = AppColors.pastelTurquoise.withValues(alpha: 0.55);
    _drawSparkle(canvas, Offset(w * 0.76, h * 0.32), 6.5, starLight);
    _drawSparkle(canvas, Offset(w * 0.11, h * 0.55), 5.5, starLight);
    _drawSparkle(canvas, Offset(w * 0.62, h * 0.80), 4.8, starLight);

    // 8. Gelombang pastel berlapis di bagian bawah header
    // 8a. Bukit coral lembut mengintip di kiri
    final coralHill = Path()
      ..moveTo(0, h * 0.83)
      ..quadraticBezierTo(w * 0.14, h * 0.84, w * 0.22, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      coralHill,
      Paint()..color = const Color(0xFFE38F8D).withValues(alpha: 0.88),
    );

    // 8b. Bukit pastel aqua mengintip di kanan
    final rightAquaHill = Path()
      ..moveTo(w * 0.68, h)
      ..quadraticBezierTo(w * 0.78, h * 0.79, w, h * 0.82)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(
      rightAquaHill,
      Paint()..color = AppColors.mutedTeal.withValues(alpha: 0.50),
    );

    // 8c. Gelombang utama pastel turquoise -> light aqua -> off white
    final backTurquoise = Path()
      ..moveTo(0, h * 0.74)
      ..quadraticBezierTo(w * 0.16, h * 0.79, w * 0.34, h * 0.88)
      ..quadraticBezierTo(w * 0.56, h * 0.96, w * 0.82, h * 0.86)
      ..quadraticBezierTo(w * 0.94, h * 0.82, w, h * 0.84)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      backTurquoise,
      Paint()..color = AppColors.pastelTurquoise.withValues(alpha: 0.92),
    );

    final midAqua = Path()
      ..moveTo(0, h * 0.80)
      ..quadraticBezierTo(w * 0.22, h * 0.90, w * 0.44, h * 0.92)
      ..quadraticBezierTo(w * 0.70, h * 0.95, w, h * 0.88)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(midAqua, Paint()..color = AppColors.lightAqua);

    // 8d. Lapisan putih-off-white tipis agar menyambung mulus ke background body
    final bottomBlend = Path()
      ..moveTo(0, h * 0.92)
      ..quadraticBezierTo(w * 0.34, h * 0.97, w * 0.68, h * 0.94)
      ..quadraticBezierTo(w * 0.88, h * 0.92, w, h * 0.94)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(bottomBlend, Paint()..color = AppColors.offWhite);
  }

  void _drawCapWatermark(Canvas canvas, Offset center, double width) {
    final fill = Paint()
      ..color = const Color(0xFF284F6B).withValues(alpha: 0.38);

    // Diamond atas topi toga
    final h = width * 0.32;
    final diamond = Path()
      ..moveTo(center.dx, center.dy - h * 0.65)
      ..lineTo(center.dx + width * 0.60, center.dy)
      ..lineTo(center.dx, center.dy + h * 0.45)
      ..lineTo(center.dx - width * 0.60, center.dy)
      ..close();
    canvas.drawPath(diamond, fill);

    // Bagian kepala topi
    final base = Path()
      ..moveTo(center.dx - width * 0.32, center.dy + h * 0.22)
      ..lineTo(center.dx + width * 0.32, center.dy + h * 0.22)
      ..lineTo(center.dx + width * 0.28, center.dy + h * 0.98)
      ..quadraticBezierTo(
        center.dx,
        center.dy + h * 1.12,
        center.dx - width * 0.28,
        center.dy + h * 0.98,
      )
      ..close();
    canvas.drawPath(
      base,
      Paint()..color = const Color(0xFF224660).withValues(alpha: 0.34),
    );

    // Tali & rumbai toga di kanan
    final tasselLine = Paint()
      ..color = const Color(0xFF2D5978).withValues(alpha: 0.42)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(center.dx + width * 0.46, center.dy + h * 0.08),
      Offset(center.dx + width * 0.46, center.dy + h * 0.95),
      tasselLine,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: Offset(center.dx + width * 0.46, center.dy + h * 1.05),
          width: 10,
          height: 16,
        ),
        const Radius.circular(4),
      ),
      fill,
    );
  }

  void _drawSparkle(Canvas canvas, Offset center, double r, Paint paint) {
    final path = Path()
      ..moveTo(center.dx, center.dy - r)
      ..quadraticBezierTo(center.dx, center.dy, center.dx + r, center.dy)
      ..quadraticBezierTo(center.dx, center.dy, center.dx, center.dy + r)
      ..quadraticBezierTo(center.dx, center.dy, center.dx - r, center.dy)
      ..quadraticBezierTo(center.dx, center.dy, center.dx, center.dy - r)
      ..close();
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _HeroHeaderBackdropPainter oldDelegate) =>
      oldDelegate.isProctor != isProctor;
}

/// Latar belakang dashboard yang lembut & tidak polos: gradasi Off White ke
/// Light Aqua dengan bentuk blob organik tipis di tepi layar.
class DashboardSoftBackdrop extends StatelessWidget {
  const DashboardSoftBackdrop({super.key});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: CustomPaint(
        painter: _DashboardSoftPainter(),
        size: Size.infinite,
      ),
    );
  }
}

class _DashboardSoftPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    canvas.drawRect(
      Rect.fromLTWH(0, 0, w, h),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            AppColors.offWhite,
            Color(0xFFEDF6F6),
            AppColors.lightAqua,
          ],
          stops: [0.0, 0.58, 1.0],
        ).createShader(Rect.fromLTWH(0, 0, w, h)),
    );

    canvas.drawCircle(
      Offset(w * 0.96, h * 0.42),
      w * 0.34,
      Paint()..color = AppColors.pastelTurquoise.withValues(alpha: 0.42),
    );
    canvas.drawCircle(
      Offset(w * 0.04, h * 0.72),
      w * 0.28,
      Paint()..color = AppColors.softAqua.withValues(alpha: 0.34),
    );
    canvas.drawCircle(
      Offset(w * 0.88, h * 0.80),
      w * 0.16,
      Paint()..color = AppColors.coralSoft.withValues(alpha: 0.10),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
