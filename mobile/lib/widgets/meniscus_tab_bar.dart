import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import '../theme/app_colors.dart';

class MeniscusTabItem {
  const MeniscusTabItem({
    required this.label,
    required this.icon,
    required this.accent,
  });

  final String label;
  final IconData icon;
  final Color accent;
}

/// Port Flutter dari Meniscus Liquid Bottom Tab Bar.
/// Permukaan atas bar memiliki cekungan parametrik (3 busur tangen) yang
/// mengikuti bola (bead) tab aktif menggunakan pegas teredam kritis
/// (tanpa overshoot/wobble) dan mendukung gesture tap maupun geser (drag).
class MeniscusLiquidTabBar extends StatefulWidget {
  /// Padding atas untuk ruang bola (bead) mengambang di atas permukaan bar.
  static const double topBeadPadding = 22.0;

  const MeniscusLiquidTabBar({
    super.key,
    required this.items,
    required this.currentIndex,
    required this.onChanged,
    this.darkTheme = false,
    this.height = 74,
    this.stiffness = 180,
    this.liquid = 1.0,
  });

  final List<MeniscusTabItem> items;
  final int currentIndex;
  final ValueChanged<int> onChanged;
  final bool darkTheme;
  final double height;
  final double stiffness;
  final double liquid;

  @override
  State<MeniscusLiquidTabBar> createState() => _MeniscusLiquidTabBarState();
}

class _MeniscusLiquidTabBarState extends State<MeniscusLiquidTabBar>
    with SingleTickerProviderStateMixin {
  late final Ticker _ticker;
  Duration _lastTick = Duration.zero;

  double _x = 0;
  double _v = 0;
  double _target = 0;
  bool _dragging = false;
  bool _initialized = false;

  // Geometri terukur dari lebar bar
  double _width = 0;
  double _span = 72;
  double _beadD = 50;
  double _shoulder = 11;
  double _bowlR = 31;
  double _cornerR = 16;
  List<double> _slots = const [];

  static const double _hPad = 24;

  @override
  void initState() {
    super.initState();
    _ticker = createTicker(_onTick);
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant MeniscusLiquidTabBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.currentIndex != widget.currentIndex &&
        _slots.isNotEmpty &&
        !_dragging) {
      final idx = widget.currentIndex.clamp(0, _slots.length - 1);
      _jumpTo(_slots[idx]);
    }
  }

  double _reach(double s, double rb, double by) {
    return math.sqrt(math.max(math.pow(s + rb, 2) - math.pow(s - by, 2), 1));
  }

  void _measure(double width) {
    final count = widget.items.length;
    if (count == 0 || width < 40) return;

    final innerW = width - _hPad * 2;
    _span = innerW / count;
    _slots = List<double>.generate(
      count,
      (i) => _hPad + _span * (i + 0.5),
    );
    _width = width;
    _cornerR = (widget.height * 0.24).clamp(14.0, 20.0);

    double d = math.min(widget.height * 0.68, _span * 0.78);
    final room = _slots.first - _cornerR - 4;
    for (int i = 0; i < 3; i++) {
      final hw = _reach(d * 0.22, d / 2 + 5.5, 0);
      if (hw <= room) break;
      d *= room / hw;
    }
    _beadD = d.clamp(34.0, 56.0);
    _shoulder = _beadD * 0.22;
    _bowlR = _beadD / 2 + 5.5;

    if (!_initialized) {
      final idx = widget.currentIndex.clamp(0, count - 1);
      _x = _target = _slots[idx];
      _v = 0;
      _initialized = true;
    } else {
      final idx = widget.currentIndex.clamp(0, count - 1);
      _target = _slots[idx];
      if (!_ticker.isActive && !_dragging) {
        _x = _target;
      }
    }
  }

  void _onTick(Duration elapsed) {
    final dt = ((elapsed - _lastTick).inMicroseconds / 1e6).clamp(0.0, 1 / 30);
    _lastTick = elapsed;

    // Pegas teredam kritis (zeta = 1): tidak memantul/wobble
    final k = _dragging ? 900.0 : widget.stiffness;
    final c = 2 * math.sqrt(k);

    double rem = dt;
    while (rem > 0) {
      final h = math.min(rem, 1 / 240);
      _v += (-k * (_x - _target) - c * _v) * h;
      _x += _v * h;
      rem -= h;
    }

    final settled =
        (_x - _target).abs() < 0.08 && _v.abs() < 0.8 && !_dragging;
    if (settled) {
      _x = _target;
      _v = 0;
      _ticker.stop();
    }
    setState(() {});
  }

  void _startLoop() {
    if (_ticker.isActive) return;
    _lastTick = Duration.zero;
    _ticker.start();
  }

  void _jumpTo(double to) {
    _target = to;
    _startLoop();
  }

  void _selectIndex(int index) {
    final clamped = index.clamp(0, widget.items.length - 1);
    if (_slots.isNotEmpty) {
      _jumpTo(_slots[clamped]);
    }
    if (clamped != widget.currentIndex) {
      widget.onChanged(clamped);
    }
  }

  Color _currentGlowColor() {
    if (_slots.isEmpty) return widget.items.first.accent;
    int near = 0;
    double nd = double.infinity;
    for (int i = 0; i < _slots.length; i++) {
      final dx = (_x - _slots[i]).abs();
      if (dx < nd) {
        nd = dx;
        near = i;
      }
    }
    final side = _x >= _slots[near] ? 1 : -1;
    final other = (near + side).clamp(0, _slots.length - 1);
    final t = other == near
        ? 0.0
        : ((_x - _slots[near]).abs() / _span).clamp(0.0, 1.0);
    return Color.lerp(
          widget.items[near].accent,
          widget.items[other].accent,
          t,
        ) ??
        widget.items[near].accent;
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final isDark = widget.darkTheme;
    final plateHi = isDark ? AppColors.navyBlue : AppColors.pureWhite;
    final plateLo = isDark ? AppColors.darkNavy : AppColors.offWhite;
    final rimColor = isDark
        ? AppColors.pastelTurquoise.withValues(alpha: 0.25)
        : AppColors.pureWhite;
    final iconOff = isDark ? AppColors.mutedTeal : AppColors.textSecondary;
    final iconOn = AppColors.darkNavy;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        14,
        MeniscusLiquidTabBar.topBeadPadding,
        14,
        math.max(bottomInset, 12),
      ),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final w = constraints.maxWidth;
          if ((w - _width).abs() > 0.5 || _slots.isEmpty) {
            _measure(w);
          }

          final q =
              (_v / 1100.0).clamp(-1.0, 1.0) * (_dragging ? 0.5 : 1.0) * widget.liquid;
          final mag = q.abs();
          final sL = (_shoulder * (1 + 0.06 * mag + 0.4 * q))
              .clamp(_shoulder * 0.55, _shoulder * 2.1);
          final sR = (_shoulder * (1 + 0.06 * mag - 0.4 * q))
              .clamp(_shoulder * 0.55, _shoulder * 2.1);
          final stretchX = 1 + 0.06 * math.min(mag, 1.0);
          final glow = _currentGlowColor();

          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onHorizontalDragStart: (details) {
              _dragging = true;
              _target = details.localPosition.dx
                  .clamp(_slots.first, _slots.last);
              _startLoop();
            },
            onHorizontalDragUpdate: (details) {
              _target = details.localPosition.dx
                  .clamp(_slots.first, _slots.last);
              _startLoop();
            },
            onHorizontalDragEnd: (_) {
              _dragging = false;
              int near = 0;
              double nd = double.infinity;
              for (int i = 0; i < _slots.length; i++) {
                final dist = (_target - _slots[i]).abs();
                if (dist < nd) {
                  nd = dist;
                  near = i;
                }
              }
              _selectIndex(near);
            },
            onHorizontalDragCancel: () {
              _dragging = false;
              _selectIndex(widget.currentIndex);
            },
            child: SizedBox(
              height: widget.height,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  // Bayangan lembut di bawah setengah bar
                  Positioned(
                    left: w * 0.06,
                    right: w * 0.06,
                    top: widget.height * 0.46,
                    bottom: 4,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(32),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy
                                .withValues(alpha: isDark ? 0.45 : 0.16),
                            blurRadius: 22,
                            offset: const Offset(0, 10),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // Permukaan bar dengan cekungan cair (socket path)
                  Positioned.fill(
                    child: CustomPaint(
                      painter: _MeniscusSurfacePainter(
                        bx: _x,
                        rb: _bowlR,
                        sL: sL,
                        sR: sR,
                        cornerR: _cornerR,
                        plateHi: plateHi,
                        plateLo: plateLo,
                        rimColor: rimColor,
                        shadowColor: AppColors.darkNavy
                            .withValues(alpha: isDark ? 0.40 : 0.10),
                      ),
                    ),
                  ),

                  // Bola (bead) mengambang yang mengikuti posisi tab aktif
                  if (_initialized)
                    Positioned(
                      left: _x - _beadD / 2,
                      top: -_beadD / 2,
                      child: Transform.scale(
                        scaleX: stretchX,
                        scaleY: 1 / stretchX,
                        child: Container(
                          width: _beadD,
                          height: _beadD,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Color.lerp(glow, AppColors.pureWhite, 0.28)!,
                                glow,
                              ],
                            ),
                            border: Border.all(
                              color: AppColors.pureWhite.withValues(alpha: 0.55),
                              width: 1.2,
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: glow.withValues(alpha: 0.42),
                                blurRadius: 18,
                                spreadRadius: 1,
                              ),
                              BoxShadow(
                                color: AppColors.darkNavy.withValues(alpha: 0.25),
                                blurRadius: 12,
                                offset: const Offset(0, 6),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),

                  // Tombol tab + ikon yang naik ke dalam bead
                  Positioned.fill(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: _hPad),
                      child: Row(
                        children: List.generate(widget.items.length, (i) {
                          final item = widget.items[i];
                          final slot = _slots.isNotEmpty ? _slots[i] : 0.0;
                          final dx = (_x - slot).abs();
                          final rawT =
                              (1 - dx / (_span * 0.55)).clamp(0.0, 1.0);
                          final smoothT = rawT * rawT * (3 - 2 * rawT);
                          final rise = smoothT * (widget.height / 2);
                          final showLabel =
                              (i == widget.currentIndex || _dragging)
                                  ? smoothT
                                  : 0.0;
                          final iconColor =
                              Color.lerp(iconOff, iconOn, smoothT) ?? iconOff;
                          final labelColor = isDark
                              ? item.accent
                              : AppColors.darkNavy;

                          return Expanded(
                            child: GestureDetector(
                              behavior: HitTestBehavior.opaque,
                              onTap: () => _selectIndex(i),
                              child: Stack(
                                clipBehavior: Clip.none,
                                alignment: Alignment.center,
                                children: [
                                  Transform.translate(
                                    offset: Offset(0, -rise),
                                    child: Icon(
                                      item.icon,
                                      size: 23,
                                      color: iconColor,
                                    ),
                                  ),
                                  Positioned(
                                    bottom: 10,
                                    child: Opacity(
                                      opacity: showLabel,
                                      child: Transform.translate(
                                        offset:
                                            Offset(0, (1 - smoothT) * 7),
                                        child: Text(
                                          item.label,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                            color: labelColor,
                                            letterSpacing: 0.2,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

class _MeniscusSurfacePainter extends CustomPainter {
  const _MeniscusSurfacePainter({
    required this.bx,
    required this.rb,
    required this.sL,
    required this.sR,
    required this.cornerR,
    required this.plateHi,
    required this.plateLo,
    required this.rimColor,
    required this.shadowColor,
  });

  final double bx;
  final double rb;
  final double sL;
  final double sR;
  final double cornerR;
  final Color plateHi;
  final Color plateLo;
  final Color rimColor;
  final Color shadowColor;

  double _reach(double s) {
    return math.sqrt(math.max(math.pow(s + rb, 2) - math.pow(s, 2), 1));
  }

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final r = cornerR;

    final leftL = sL + rb;
    final sxL = bx - _reach(sL);
    final txL = sxL + ((bx - sxL) / leftL) * sL;
    final tyL = sL + ((0 - sL) / leftL) * sL;

    final rightL = sR + rb;
    final sxR = bx + _reach(sR);
    final txR = sxR + ((bx - sxR) / rightL) * sR;
    final tyR = sR + ((0 - sR) / rightL) * sR;

    final path = Path()
      ..moveTo(0, r)
      ..arcToPoint(
        Offset(r, 0),
        radius: Radius.circular(r),
        clockwise: true,
      )
      ..lineTo(sxL.clamp(r, w - r), 0)
      ..arcToPoint(
        Offset(txL, tyL),
        radius: Radius.circular(sL),
        clockwise: true,
      )
      ..arcToPoint(
        Offset(txR, tyR),
        radius: Radius.circular(rb),
        clockwise: false,
      )
      ..arcToPoint(
        Offset(sxR.clamp(r, w - r), 0),
        radius: Radius.circular(sR),
        clockwise: true,
      )
      ..lineTo(w - r, 0)
      ..arcToPoint(
        Offset(w, r),
        radius: Radius.circular(r),
        clockwise: true,
      )
      ..lineTo(w, h - r)
      ..arcToPoint(
        Offset(w - r, h),
        radius: Radius.circular(r),
        clockwise: true,
      )
      ..lineTo(r, h)
      ..arcToPoint(
        Offset(0, h - r),
        radius: Radius.circular(r),
        clockwise: true,
      )
      ..close();

    // Shadow halus di belakang bar
    canvas.drawShadow(path, shadowColor, 8, false);

    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [plateHi, plateLo],
      ).createShader(Rect.fromLTWH(0, 0, w, h));
    canvas.drawPath(path, fillPaint);

    final rimPaint = Paint()
      ..color = rimColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    canvas.drawPath(path, rimPaint);
  }

  @override
  bool shouldRepaint(covariant _MeniscusSurfacePainter oldDelegate) {
    return oldDelegate.bx != bx ||
        oldDelegate.sL != sL ||
        oldDelegate.sR != sR ||
        oldDelegate.plateHi != plateHi;
  }
}
