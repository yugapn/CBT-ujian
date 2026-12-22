import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'cat_config.dart';
import 'cat_pose.dart';

/// Snapshot data yang dipakai `CatPainter` agar hanya CustomPaint maskot yang
/// di-repaint tiap frame tanpa rebuild seluruh halaman.
class CatRenderState {
  const CatRenderState({
    required this.pose,
    required this.scale,
    required this.dir,
    required this.squash,
    required this.amp,
    required this.phase,
    required this.time,
    required this.moving,
    required this.climbing,
    required this.grooming,
    required this.patting,
    required this.blinking,
    required this.lookX,
    required this.lookY,
    required this.bodyRotOverride,
    this.showGlasses = false,
  });

  final CatPose pose;
  final double scale;
  final int dir; // 1 = kanan, -1 = kiri
  final double squash;
  final double amp;
  final double phase;
  final double time;
  final bool moving;
  final bool climbing;
  final bool grooming;
  final bool patting;
  final bool blinking;
  final double lookX;
  final double lookY;
  final double? bodyRotOverride;
  final bool showGlasses;
}

/// Menggambar kucing hitam prosedural (tampak samping untuk badan, depan untuk
/// kepala) dengan ekor 7 segmen, 4 kaki, mata celah hijau-limau, kumis, telinga,
/// dan pose yang di-lerp halus — di-port dari SVG `kucing-rintangan.html`.
class CatPainter extends CustomPainter {
  CatPainter({
    required this.state,
  });

  final CatRenderState state;

  static const double _degToRad = math.pi / 180.0;

  // Ukuran ruang koordinat internal sesuai viewBox="-110 -150 220 170".
  static const double canvasOriginX = 110.0;
  static const double canvasOriginY = 150.0;
  static const double logicalWidth = 220.0;
  static const double logicalHeight = 170.0;

  @override
  void paint(Canvas canvas, Size size) {
    final c = state.pose;
    final s = state.scale;
    final t = state.time;
    final p = state.phase;
    final amp = state.amp;
    final mv = state.moving && !state.climbing;
    final cl = state.climbing;

    final bob = mv ? math.sin(p).abs() * 2.5 : math.sin(t * 2.0) * 0.8;
    final pr = state.patting ? math.sin(t * 22.0) * 0.7 : 0.0;

    canvas.save();
    // Pusatkan titik kaki (0, 0) tepat pada (110*s, 150*s)
    canvas.translate(canvasOriginX * s, canvasOriginY * s);
    canvas.scale(
      state.dir * (1.0 + state.squash * CatConfig.squashScaleXFactor) * s,
      (1.0 - state.squash * CatConfig.squashScaleYFactor) * s,
    );

    // 1. Ekor (rantai 7 segmen bergelombang)
    _drawTail(canvas, c, t);

    // 2. Kaki jauh (farH, farF) — lebih gelap
    double lift(double ph) => 1.0 - 0.2 * math.max(0.0, math.cos(ph));
    _drawLeg(
      canvas,
      hx: c.hhx + 7,
      hy: c.hhy,
      angleDeg: c.ha + amp * math.sin(p),
      length: c.hl,
      lift: cl ? 1.0 : lift(p),
      color: CatConfig.farLegColor,
    );
    _drawLeg(
      canvas,
      hx: c.fhx + 7,
      hy: c.fhy + bob * 0.3,
      angleDeg: c.fa + amp * math.sin(p + math.pi),
      length: c.fl,
      lift: cl ? 1.0 : lift(p + math.pi),
      color: CatConfig.farLegColor,
    );

    // 3. Badan elips + paha (haunch)
    final bodyY = c.by - bob;
    final bodyRot = state.bodyRotOverride ?? c.brot;
    canvas.save();
    canvas.translate(c.bx, bodyY);
    canvas.rotate(bodyRot * _degToRad);
    final bodyRect = Rect.fromCenter(
      center: Offset.zero,
      width: c.brx * 2,
      height: (c.bry + pr) * 2,
    );
    canvas.drawOval(bodyRect, Paint()..color = CatConfig.bodyColor);
    canvas.drawOval(
      bodyRect,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = CatConfig.rimWidth,
    );
    canvas.restore();

    final haunchRect = Rect.fromCenter(
      center: Offset(c.hcx, c.hcy - bob * 0.5),
      width: c.hs * 2,
      height: c.hs * 0.9 * 2,
    );
    canvas.drawOval(haunchRect, Paint()..color = CatConfig.bodyColor);
    canvas.drawOval(
      haunchRect,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = CatConfig.rimWidth,
    );

    // 4. Kaki dekat (nearH, nearF)
    _drawLeg(
      canvas,
      hx: c.hhx,
      hy: c.hhy,
      angleDeg: c.ha + amp * math.sin(p + math.pi),
      length: c.hl,
      lift: cl ? 1.0 : lift(p + math.pi),
      color: CatConfig.bodyColor,
    );
    _drawLeg(
      canvas,
      hx: c.fhx,
      hy: c.fhy + bob * 0.3,
      angleDeg: c.na + amp * math.sin(p),
      length: c.nl,
      lift: cl ? 1.0 : lift(p),
      color: CatConfig.bodyColor,
    );

    // 5. Kepala menghadap depan
    final headBob = state.grooming ? math.sin(t * 9.0) * 2.5 : 0.0;
    final headY = c.hy - bob + (mv ? math.sin(p * 2.0) * 1.2 : 0.0) + headBob;
    final headRot =
        c.hrot + (state.grooming ? math.sin(t * 9.0) * 4.0 : 0.0);

    canvas.save();
    canvas.translate(c.hx + pr * 0.5, headY);
    canvas.rotate(headRot * _degToRad);
    _drawHead(canvas, c, t);
    canvas.restore();

    canvas.restore();
  }

  void _drawTail(Canvas canvas, CatPose c, double t) {
    final path = Path()..moveTo(c.tbx, c.tby);
    double x = c.tbx;
    double y = c.tby;
    for (int i = 1; i <= CatConfig.tailSegments; i++) {
      final a = (c.ta +
              c.tc * i +
              c.tamp * math.sin(t * 2.4 - i * 0.7) * (i / 7.0)) *
          _degToRad;
      x += math.sin(a) * c.tl;
      y -= math.cos(a) * c.tl;
      path.lineTo(x, y);
    }

    canvas.drawPath(
      path,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 11.0
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
    canvas.drawPath(
      path,
      Paint()
        ..color = CatConfig.bodyColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 8.5
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );
  }

  void _drawLeg(
    Canvas canvas, {
    required double hx,
    required double hy,
    required double angleDeg,
    required double length,
    required double lift,
    required Color color,
  }) {
    final a = angleDeg * _degToRad;
    final x2 = hx + length * lift * math.sin(a);
    final y2 = hy + length * lift * math.cos(a);

    final p1 = Offset(hx, hy);
    final p2 = Offset(x2, y2);

    canvas.drawLine(
      p1,
      p2,
      Paint()
        ..color = CatConfig.rimColor
        ..strokeWidth = 12.0
        ..strokeCap = StrokeCap.round,
    );
    canvas.drawLine(
      p1,
      p2,
      Paint()
        ..color = color
        ..strokeWidth = 10.0
        ..strokeCap = StrokeCap.round,
    );

    final pawRect = Rect.fromCenter(
      center: Offset(x2 + 3.0, y2 + 1.0),
      width: 14.0,
      height: 8.0,
    );
    canvas.drawOval(pawRect, Paint()..color = color);
    canvas.drawOval(
      pawRect,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );
  }

  void _drawHead(Canvas canvas, CatPose c, double t) {
    final tw = math.sin(t * 0.9) > 0.97 ? -8.0 : 0.0;

    // Telinga kiri
    canvas.save();
    canvas.rotate(tw * _degToRad);
    _drawEar(canvas, left: true);
    canvas.restore();

    // Telinga kanan
    canvas.save();
    canvas.rotate((-tw * 0.5) * _degToRad);
    _drawEar(canvas, left: false);
    canvas.restore();

    // Wajah elips
    final faceRect = Rect.fromCenter(center: Offset.zero, width: 42, height: 34);
    canvas.drawOval(faceRect, Paint()..color = CatConfig.bodyColor);
    canvas.drawOval(
      faceRect,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = CatConfig.rimWidth,
    );

    // Mata terbuka + pupil celah mengikuti pointer
    final bl = state.blinking ? 0.1 : 1.0;
    final ry = math.max(0.4, 4.9 * c.eye * bl);
    final openOpacity = (1.0 - c.cl).clamp(0.0, 1.0);

    if (openOpacity > 0.01) {
      final eyePaint = Paint()
        ..color = CatConfig.eyeColor.withValues(alpha: openOpacity);
      for (final cx in [-8.0, 8.0]) {
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset(cx, -1),
            width: 8.8,
            height: ry * 2,
          ),
          eyePaint,
        );
      }

      if (ry > 1.5) {
        final pupilPaint = Paint()
          ..color = CatConfig.bodyColor.withValues(alpha: openOpacity);
        for (final cx in [-8.0, 8.0]) {
          canvas.drawOval(
            Rect.fromCenter(
              center: Offset(cx + state.lookX, -1 + state.lookY),
              width: 3.0,
              height: ry * 0.95 * 2,
            ),
            pupilPaint,
          );
        }
      }
    }

    // Mata tertutup (lengkung bahagia saat pat / sedih datar saat tidur & splat)
    if (c.cl > 0.01) {
      final q = -5.0 * (2.0 * c.hp - 1.0);
      final arcPaint = Paint()
        ..color = CatConfig.eyeColor.withValues(alpha: c.cl.clamp(0.0, 1.0))
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0
        ..strokeCap = StrokeCap.round;
      canvas.drawPath(
        Path()
          ..moveTo(-13, 1)
          ..quadraticBezierTo(-8.5, 1 + q, -4, 1),
        arcPaint,
      );
      canvas.drawPath(
        Path()
          ..moveTo(4, 1)
          ..quadraticBezierTo(8.5, 1 + q, 13, 1),
        arcPaint,
      );
    }

    // Kacamata tipis khusus mode Pengawas
    if (state.showGlasses) {
      final glassPaint = Paint()
        ..color = const Color(0xFFCFE8E9).withValues(alpha: 0.85)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4;
      canvas.drawCircle(const Offset(-8, -1), 6.8, glassPaint);
      canvas.drawCircle(const Offset(8, -1), 6.8, glassPaint);
      canvas.drawLine(const Offset(-1.2, -1), const Offset(1.2, -1), glassPaint);
    }

    // Hidung segitiga pink lembut
    final nose = Path()
      ..moveTo(-2.4, 5)
      ..lineTo(2.4, 5)
      ..lineTo(0, 8)
      ..close();
    canvas.drawPath(nose, Paint()..color = CatConfig.noseColor);

    // Mulut
    final mouthPaint = Paint()
      ..color = CatConfig.mouthColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(
      Path()
        ..moveTo(0, 8)
        ..quadraticBezierTo(-3, 11, -6, 9)
        ..moveTo(0, 8)
        ..quadraticBezierTo(3, 11, 6, 9),
      mouthPaint,
    );

    // Kumis
    final whiskerPaint = Paint()
      ..color = CatConfig.whiskerColor.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.8
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(-14, 6), const Offset(-28, 4), whiskerPaint);
    canvas.drawLine(const Offset(-14, 8), const Offset(-28, 11), whiskerPaint);
    canvas.drawLine(const Offset(14, 6), const Offset(28, 4), whiskerPaint);
    canvas.drawLine(const Offset(14, 8), const Offset(28, 11), whiskerPaint);
  }

  void _drawEar(Canvas canvas, {required bool left}) {
    final sign = left ? -1.0 : 1.0;
    final outer = Path()
      ..moveTo(sign * 18, -6)
      ..lineTo(sign * 16, -27)
      ..lineTo(sign * 3, -16)
      ..close();
    canvas.drawPath(outer, Paint()..color = CatConfig.bodyColor);
    canvas.drawPath(
      outer,
      Paint()
        ..color = CatConfig.rimColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..strokeJoin = StrokeJoin.round,
    );

    final inner = Path()
      ..moveTo(sign * 14, -10)
      ..lineTo(sign * 14, -21)
      ..lineTo(sign * 8, -15)
      ..close();
    canvas.drawPath(inner, Paint()..color = CatConfig.earInnerColor);
  }

  @override
  bool shouldRepaint(covariant CatPainter oldDelegate) => true;
}
