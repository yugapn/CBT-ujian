import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../core/theme.dart';

/// Ilustrasi meja ujian sekolah 2D flat tampak atas:
/// - Mode Terang: bersih & tenang tanpa sorotan cahaya.
/// - Mode Gelap: sorotan cahaya lembut dari layar monitor + partikel halus beranimasi.
class DeskIllustration extends StatefulWidget {
  const DeskIllustration({super.key});

  @override
  State<DeskIllustration> createState() => _DeskIllustrationState();
}

class _DeskIllustrationState extends State<DeskIllustration>
    with SingleTickerProviderStateMixin {
  late final AnimationController _glowCtrl;

  @override
  void initState() {
    super.initState();
    _glowCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 4400),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _glowCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = context.isDarkMode;

    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: isDark ? 1.0 : 0.0),
      duration: const Duration(milliseconds: 560),
      curve: Curves.easeInOutCubic,
      builder: (context, darkT, _) {
        return AspectRatio(
          aspectRatio: 520 / 392,
          child: AnimatedBuilder(
            animation: _glowCtrl,
            builder: (context, _) {
              return CustomPaint(
                painter: _SchoolExamDeskPainter(
                  darkT: darkT,
                  pulseT: _glowCtrl.value,
                ),
              );
            },
          ),
        );
      },
    );
  }
}

class _SchoolExamDeskPainter extends CustomPainter {
  final double darkT;
  final double pulseT;

  const _SchoolExamDeskPainter({required this.darkT, required this.pulseT});

  Color _c(Color light, Color dark) => Color.lerp(light, dark, darkT)!;

  void _drawText(
    Canvas canvas,
    String text,
    Offset center,
    double size,
    Color color, {
    FontWeight weight = FontWeight.w700,
  }) {
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(color: color, fontSize: size, fontWeight: weight),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(center.dx - tp.width / 2, center.dy - tp.height / 2));
  }

  @override
  void paint(Canvas canvas, Size size) {
    final sx = size.width / 520;
    final sy = size.height / 392;
    canvas.save();
    canvas.scale(sx, sy);

    // Garis meja sangat halus
    final woodPaint = Paint()
      ..color = _c(const Color(0x0D1E4358), const Color(0x1081B4B5))
      ..strokeWidth = 1.2;
    canvas.drawLine(const Offset(18, 128), const Offset(502, 128), woodPaint);
    canvas.drawLine(const Offset(18, 206), const Offset(502, 206), woodPaint);
    canvas.drawLine(const Offset(18, 288), const Offset(502, 288), woodPaint);

    // Kabel monitor atas
    final cablePaint = Paint()
      ..color = _c(const Color(0xFF9AAEB5), const Color(0xFF425E74))
      ..strokeWidth = 3
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(
      Path()..moveTo(236, 66)..cubicTo(234, 46, 224, 38, 221, 26),
      cablePaint,
    );
    canvas.drawPath(
      Path()..moveTo(254, 66)..cubicTo(256, 46, 266, 38, 270, 26),
      cablePaint,
    );

    // Tempat pensil bulat (kiri atas)
    canvas.drawCircle(
      const Offset(102, 95),
      32,
      Paint()..color = _c(Colors.white, const Color(0xFF1A344B)),
    );
    canvas.drawCircle(
      const Offset(102, 95),
      24,
      Paint()..color = _c(const Color(0xFFD9ECEE), const Color(0xFF122638)),
    );
    canvas.drawCircle(const Offset(91, 88), 7.5, Paint()..color = const Color(0xFFF2CA52));
    canvas.drawCircle(const Offset(91, 88), 3.6, Paint()..color = const Color(0xFFEEDBC2));
    canvas.drawCircle(const Offset(112, 85), 6.5, Paint()..color = const Color(0xFFD05151));
    canvas.drawCircle(const Offset(112, 85), 3.5, Paint()..color = const Color(0xFFE59D9C));
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(90, 102, 22, 10), const Radius.circular(3.5)),
      Paint()..color = const Color(0xFF81B4B5),
    );
    canvas.drawCircle(const Offset(114, 100), 4.5, Paint()..color = const Color(0xFF1E4358));

    // Lembar Jawaban Ujian (LJK) + Stempel A+ (kanan atas)
    canvas.save();
    canvas.translate(362, 58);
    canvas.rotate(10 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 106, 140), const Radius.circular(6)),
      Paint()..color = _c(Colors.white, const Color(0xFFDCE7EB)),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(12, 14, 52, 5), const Radius.circular(2.5)),
      Paint()..color = const Color(0xB31E4358),
    );
    for (int row = 0; row < 5; row++) {
      final y = 39.0 + row * 12;
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromLTWH(12, y - 2, 10, 4), const Radius.circular(2)),
        Paint()..color = const Color(0xFFB8CCD1),
      );
      for (int col = 0; col < 4; col++) {
        final filled = (row == 0 && col == 1) || (row == 1 && col == 3) || (row == 2 && col == 0) || (row == 3 && col == 2) || (row == 4 && col == 1);
        canvas.drawCircle(
          Offset(32.0 + col * 11, y),
          3.2,
          Paint()
            ..color = filled ? const Color(0xFF1E4358) : const Color(0xFFA9BFC4)
            ..style = filled ? PaintingStyle.fill : PaintingStyle.stroke
            ..strokeWidth = 1.2,
        );
      }
    }
    canvas.save();
    canvas.translate(68, 108);
    canvas.rotate(-12 * math.pi / 180);
    canvas.drawCircle(
      Offset.zero,
      18,
      Paint()
        ..color = const Color(0xFFD05151)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.2,
    );
    _drawText(canvas, 'A+', Offset.zero, 13.5, const Color(0xFFD05151), weight: FontWeight.w800);
    canvas.restore();
    canvas.restore();

    // Monitor CBT tampak atas (dengan opsi radio aktif & grid soal)
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(148, 66, 212, 92), const Radius.circular(10)),
      Paint()..color = _c(const Color(0xFF1E4358), const Color(0xFF102133)),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(160, 78, 188, 68), const Radius.circular(5)),
      Paint()..color = _c(const Color(0xFFF4F9F9), const Color(0xFFEEF6F7)),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(169, 95, 112, 41), const Radius.circular(4)),
      Paint()..color = Colors.white,
    );
    final blinkAlpha = (145 + (math.sin(pulseT * math.pi) * 110)).round();
    canvas.drawCircle(
      const Offset(179, 124),
      2.8,
      Paint()..color = Color.fromARGB(blinkAlpha, 208, 81, 81),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(185, 122, 68, 3.6), const Radius.circular(1.8)),
      Paint()..color = const Color(0xFF81B4B5),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(289, 95, 48, 41), const Radius.circular(4)),
      Paint()..color = const Color(0xFFDCECEF),
    );
    for (int r = 0; r < 3; r++) {
      for (int c = 0; c < 4; c++) {
        final idx = r * 4 + c;
        final color = idx < 5
            ? const Color(0xFF1E4358)
            : idx == 5
                ? Color.fromARGB(blinkAlpha, 208, 81, 81)
                : idx == 6
                    ? const Color(0xFF81B4B5)
                    : Colors.white;
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(295 + c * 9.5, 101 + r * 10.0, 7.2, 7.2),
            const Radius.circular(1.6),
          ),
          Paint()..color = color,
        );
      }
    }

    // Keyboard flat
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(150, 186, 206, 72), const Radius.circular(10)),
      Paint()..color = _c(const Color(0xFF1E4358), const Color(0xFF17314A)),
    );
    final keyP = Paint()..color = _c(const Color(0xFF315A72), const Color(0xFF2B4A68));
    for (int r = 0; r < 3; r++) {
      for (int c = 0; c < 12; c++) {
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(162 + c * 15.4, 197 + r * 14.0, 12, 10),
            const Radius.circular(2.5),
          ),
          keyP,
        );
      }
    }
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(191, 239, 96, 10), const Radius.circular(2.5)),
      Paint()..color = _c(const Color(0xFF3E6B84), const Color(0xFF355A7C)),
    );

    // Map Ujian merah + tab mapel + sticky note "Penting!"
    canvas.save();
    canvas.translate(46, 166);
    canvas.rotate(-4 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(92, 18, 12, 26), const Radius.circular(3)),
      Paint()..color = const Color(0xFF81B4B5),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(92, 50, 12, 26), const Radius.circular(3)),
      Paint()..color = const Color(0xFFF2CA52),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 98, 136), const Radius.circular(9)),
      Paint()..color = const Color(0xFFD05151),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(10, 28, 16, 6), const Radius.circular(3)),
      Paint()..color = const Color(0xFFEEF6F7),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(10, 96, 16, 6), const Radius.circular(3)),
      Paint()..color = const Color(0xFFEEF6F7),
    );
    canvas.save();
    canvas.translate(34, 38);
    canvas.rotate(5 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 56, 56), const Radius.circular(3)),
      Paint()..color = const Color(0xFFF9E389),
    );
    _drawText(canvas, 'Penting!', const Offset(28, 30), 10, const Color(0xFF4A3B12));
    canvas.restore();
    canvas.restore();

    // Nomor Meja Ujian "MEJA 14"
    canvas.save();
    canvas.translate(154, 286);
    canvas.rotate(-6 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 38, 34), const Radius.circular(3)),
      Paint()..color = const Color(0xFFD68583),
    );
    _drawText(canvas, 'MEJA', const Offset(19, 10), 6.5, Colors.white, weight: FontWeight.w600);
    _drawText(canvas, '14', const Offset(19, 23), 11.5, Colors.white, weight: FontWeight.w800);
    canvas.restore();

    // Kartu Peserta Ujian + QR Scan
    canvas.save();
    canvas.translate(198, 278);
    canvas.rotate(-14 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 48, 74), const Radius.circular(6)),
      Paint()..color = _c(Colors.white, const Color(0xFF122638)),
    );
    canvas.drawRect(
      const Rect.fromLTWH(0, 10, 48, 10),
      Paint()..color = _c(const Color(0xFF1E4358), const Color(0xFFD05151)),
    );
    canvas.drawCircle(const Offset(24, 30), 6, Paint()..color = const Color(0xFF81B4B5));
    canvas.drawRect(const Rect.fromLTWH(14, 47, 20, 20), Paint()..color = const Color(0xFFF1F7F7));
    canvas.drawRect(const Rect.fromLTWH(17, 50, 6, 6), Paint()..color = const Color(0xFF1E4358));
    canvas.drawRect(const Rect.fromLTWH(25, 50, 6, 6), Paint()..color = const Color(0xFFD05151));
    canvas.drawRect(const Rect.fromLTWH(17, 58, 6, 6), Paint()..color = const Color(0xFF81B4B5));
    canvas.restore();

    // Penghapus dua warna + Busur derajat
    canvas.save();
    canvas.translate(260, 286);
    canvas.rotate(12 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 34, 16), const Radius.circular(3)),
      Paint()..color = const Color(0xFF81B4B5),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 17, 16), const Radius.circular(3)),
      Paint()..color = const Color(0xFFD68583),
    );
    canvas.restore();

    canvas.save();
    canvas.translate(254, 316);
    canvas.rotate(-8 * math.pi / 180);
    canvas.drawArc(
      const Rect.fromLTWH(0, 0, 56, 48),
      math.pi,
      math.pi,
      true,
      Paint()..color = _c(const Color(0xD9FFFFFF), const Color(0x3DCFE8E9)),
    );
    canvas.drawArc(
      const Rect.fromLTWH(0, 0, 56, 48),
      math.pi,
      math.pi,
      true,
      Paint()
        ..color = _c(const Color(0xFF6F9AA0), const Color(0xFF81B4B5))
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2,
    );
    canvas.restore();

    // Mouse flat
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(327, 274, 34, 54), const Radius.circular(17)),
      Paint()..color = _c(const Color(0xFF1E4358), const Color(0xFF1A344B)),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(341.5, 282, 5, 10), const Radius.circular(2.5)),
      Paint()..color = const Color(0xFF81B4B5),
    );

    // Buku Tulis Sekolah (Topi Toga) + Penggaris + Pensil
    canvas.save();
    canvas.translate(384, 212);
    canvas.rotate(3 * math.pi / 180);
    canvas.save();
    canvas.translate(-12, 18);
    canvas.rotate(-12 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 22, 108), const Radius.circular(3)),
      Paint()..color = const Color(0xFFE8C96D),
    );
    canvas.restore();
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 92, 120), const Radius.circular(8)),
      Paint()..color = _c(const Color(0xFF112840), const Color(0xFF19314A)),
    );
    // Lambang topi kelulusan
    final cap = Path()
      ..moveTo(49, 33)
      ..lineTo(70, 42)
      ..lineTo(49, 51)
      ..lineTo(28, 42)
      ..close();
    canvas.drawPath(cap, Paint()..color = const Color(0xFFE1F5F5));
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(38, 48, 22, 9), const Radius.circular(3)),
      Paint()..color = const Color(0xFF81B4B5),
    );
    canvas.drawLine(
      const Offset(70, 42),
      const Offset(70, 57),
      Paint()..color = const Color(0xFFD05151)..strokeWidth = 2.2,
    );
    canvas.drawCircle(const Offset(70, 58), 2.5, Paint()..color = const Color(0xFFD05151));
    // Pensil kuning
    canvas.save();
    canvas.translate(-14, 80);
    canvas.rotate(14 * math.pi / 180);
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 76, 8), const Radius.circular(2)),
      Paint()..color = const Color(0xFFF2CA52),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 11, 8), const Radius.circular(2)),
      Paint()..color = const Color(0xFFD68583),
    );
    canvas.restore();
    canvas.restore();

    // === KHUSUS MODE GELAP: Sorotan Cahaya Layar Beranimasi + Partikel Halus ===
    if (darkT > 0.01) {
      final breath = 0.78 + math.sin(pulseT * math.pi) * 0.22;
      final beamAlpha = (darkT * breath * 115).round().clamp(0, 130);

      final beamPath = Path()
        ..moveTo(158, 154)
        ..lineTo(350, 154)
        ..lineTo(452, 380)
        ..lineTo(58, 380)
        ..close();
      final beamPaint = Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color.fromARGB(beamAlpha, 225, 245, 245),
            Color.fromARGB((beamAlpha * 0.48).round(), 184, 220, 224),
            Color.fromARGB(0, 129, 180, 181),
          ],
        ).createShader(const Rect.fromLTWH(58, 154, 394, 226));
      canvas.drawPath(beamPath, beamPaint);

      final dy = math.sin(pulseT * math.pi) * -9.0;
      final motePaint = Paint()
        ..color = Color.fromARGB((darkT * breath * 145).round(), 225, 245, 245);
      canvas.drawCircle(Offset(195, 212 + dy), 2.0, motePaint);
      canvas.drawCircle(Offset(295, 238 - dy * 0.7), 1.6, motePaint);
      canvas.drawCircle(Offset(238, 274 + dy * 0.8), 1.8, motePaint);
      canvas.drawCircle(Offset(322, 306 + dy * 0.5), 1.4, motePaint);
      canvas.drawCircle(Offset(164, 296 - dy * 0.6), 1.5, motePaint);
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _SchoolExamDeskPainter oldDelegate) =>
      oldDelegate.darkT != darkT || oldDelegate.pulseT != pulseT;
}
