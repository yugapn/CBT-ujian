import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import '../../widgets/meniscus_tab_bar.dart';
import 'cat_config.dart';
import 'cat_controller.dart';
import 'cat_painter.dart';
import 'mascot_settings.dart';
import 'surface_registry.dart';

/// Overlay maskot kucing hitam interaktif untuk halaman beranda Siswa & Pengawas.
///
/// Pasang di `Stack` teratas atau bungkus konten halaman dengan [CatOverlayHost]
/// sehingga setiap widget [CatSurface] di dalamnya otomatis menjadi rintangan
/// pijakan, dan tap pada tombol/kartu asli tetap diteruskan normal.
class CatOverlayHost extends StatefulWidget {
  const CatOverlayHost({
    super.key,
    required this.child,
    this.floorOffset = 86.0,
    this.floorKey,
    this.topVisibleKey,
    this.activeTab,
    this.isActive = true,
    this.showGlasses = false,
    this.controller,
  });

  final Widget child;

  /// Cadangan jarak atas bottom navigation bar dari tepi bawah layar jika
  /// [floorKey] belum terukur.
  final double floorOffset;

  /// `GlobalKey` milik `MeniscusLiquidTabBar` untuk mengukur sisi atas bar
  /// secara presisi pixel di semua ukuran layar & safe area (anti ngambang).
  final GlobalKey? floorKey;

  /// `GlobalKey` milik AppBar agar kartu di balik AppBar tidak dianggap pijakan.
  final GlobalKey? topVisibleKey;

  /// Indeks tab aktif saat ini agar kartu dari tab lama yang masih fade-out
  /// langsung dilepas saat berpindah halaman.
  final int? activeTab;

  /// False ketika halaman/tab sedang tidak aktif agar animasi dijeda.
  final bool isActive;

  /// True untuk mode Pengawas (kacamata tipis).
  final bool showGlasses;

  /// Controller opsional untuk testing / debug panel.
  final CatController? controller;

  @override
  State<CatOverlayHost> createState() => _CatOverlayHostState();
}

class _CatOverlayHostState extends State<CatOverlayHost>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  final SurfaceRegistry _registry = SurfaceRegistry();
  final GlobalKey _overlayKey = GlobalKey();

  late final CatController _controller;
  late final bool _ownsController;
  late final Ticker _ticker;

  Duration _lastElapsed = Duration.zero;
  bool _appResumed = true;
  bool _surfaceDirty = true;
  bool _disableAnimations = false;
  Size _lastSize = Size.zero;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _ownsController = widget.controller == null;
    _controller = widget.controller ??
        CatController(showGlasses: widget.showGlasses);
    _controller.onHeartSpawned = _triggerLightHaptic;

    MascotSettings.instance.addListener(_onSettingsChanged);
    if (!MascotSettings.instance.loaded) {
      MascotSettings.instance.load();
    }

    _ticker = createTicker(_onTick);
    _syncTicker();
    WidgetsBinding.instance.addPostFrameCallback((_) => _rescanSurfaces());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final disable = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (disable != _disableAnimations) {
      _disableAnimations = disable;
      if (_disableAnimations) {
        _controller.freezeIdle();
      }
      _syncTicker();
    }
  }

  @override
  void didUpdateWidget(covariant CatOverlayHost oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isActive != widget.isActive ||
        oldWidget.floorOffset != widget.floorOffset ||
        oldWidget.activeTab != widget.activeTab) {
      _surfaceDirty = true;
      _syncTicker();
      if (oldWidget.activeTab != widget.activeTab) {
        WidgetsBinding.instance.addPostFrameCallback((_) => _rescanSurfaces());
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _appResumed = state == AppLifecycleState.resumed;
    _syncTicker();
  }

  void _onSettingsChanged() {
    if (!mounted) return;
    _syncTicker();
    setState(() {});
  }

  bool get _shouldAnimate =>
      MascotSettings.instance.enabled &&
      widget.isActive &&
      _appResumed &&
      !_disableAnimations;

  void _syncTicker() {
    if (_shouldAnimate) {
      if (!_ticker.isActive) {
        _lastElapsed = Duration.zero;
        _ticker.start();
      }
    } else {
      if (_ticker.isActive) {
        _ticker.stop();
      }
    }
  }

  void _triggerLightHaptic() {
    HapticFeedback.selectionClick();
  }

  void _markSurfaceDirty() {
    _surfaceDirty = true;
  }

  void _rescanSurfaces({bool forceClamp = false}) {
    if (!mounted) return;
    final box = _overlayKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.attached || !box.hasSize) return;

    final size = box.size;
    final overlayOrigin = box.localToGlobal(Offset.zero);

    // Ukur posisi aktual bagian atas putih MeniscusLiquidTabBar (anti ngambang).
    double floorTop = math.max(120.0, size.height - widget.floorOffset);
    final floorCtx = widget.floorKey?.currentContext;
    if (floorCtx != null && floorCtx.mounted) {
      final floorBox = floorCtx.findRenderObject();
      if (floorBox is RenderBox && floorBox.attached && floorBox.hasSize) {
        final topGlobal = floorBox.localToGlobal(
          const Offset(0, MeniscusLiquidTabBar.topBeadPadding),
        );
        floorTop = (topGlobal.dy - overlayOrigin.dy)
            .clamp(120.0, size.height);
      }
    }

    // Ukur batas bawah AppBar agar kucing tidak berdiri di belakang AppBar.
    double topVisibleY = 0.0;
    final topCtx = widget.topVisibleKey?.currentContext;
    if (topCtx != null && topCtx.mounted) {
      final topBox = topCtx.findRenderObject();
      if (topBox is RenderBox && topBox.attached && topBox.hasSize) {
        final botGlobal = topBox.localToGlobal(Offset(0, topBox.size.height));
        topVisibleY = (botGlobal.dy - overlayOrigin.dy).clamp(0.0, floorTop);
      }
    }

    final surfaces = _registry.scan(
      overlayBox: box,
      screenWidth: size.width,
      screenHeight: size.height,
      floorTop: floorTop,
      topVisibleY: topVisibleY,
      activeTab: widget.activeTab,
      scale: CatConfig.computeScale(size.width),
    );
    _controller.updateSurfaces(
      newSurfaces: surfaces,
      width: size.width,
      height: size.height,
      topVisibleY: topVisibleY,
      forceClampToFloor: forceClamp,
    );
    _surfaceDirty = false;
  }

  void _onTick(Duration elapsed) {
    if (_lastElapsed == Duration.zero) {
      _lastElapsed = elapsed;
      if (_surfaceDirty) _rescanSurfaces();
      return;
    }

    final rawDt = (elapsed - _lastElapsed).inMicroseconds / 1e6;
    _lastElapsed = elapsed;

    if (_surfaceDirty) {
      _rescanSurfaces();
    }
    _controller.tick(rawDt);
  }

  Offset _toLocal(Offset globalPosition) {
    final box = _overlayKey.currentContext?.findRenderObject() as RenderBox?;
    if (box == null || !box.attached) return globalPosition;
    return box.globalToLocal(globalPosition);
  }

  @override
  void dispose() {
    MascotSettings.instance.removeListener(_onSettingsChanged);
    WidgetsBinding.instance.removeObserver(this);
    _ticker.dispose();
    if (_ownsController) {
      _controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final enabled = MascotSettings.instance.enabled;

    return CatSurfaceScope(
      registry: _registry,
      onLayoutChanged: _markSurfaceDirty,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final currentSize =
              Size(constraints.maxWidth, constraints.maxHeight);
          if (_lastSize != currentSize) {
            final widthChanged =
                _lastSize != Size.zero &&
                (_lastSize.width - currentSize.width).abs() > 40.0;
            _lastSize = currentSize;
            WidgetsBinding.instance.addPostFrameCallback((_) {
              _rescanSurfaces(forceClamp: widthChanged);
            });
          }

          return NotificationListener<ScrollNotification>(
            onNotification: (notification) {
              if (notification is ScrollUpdateNotification &&
                  notification.scrollDelta != null) {
                _controller.onScrollDelta(notification.scrollDelta!);
              }
              _markSurfaceDirty();
              return false;
            },
            child: Stack(
              key: _overlayKey,
              fit: StackFit.expand,
              children: [
                // Seluruh halaman asli tetap interaktif tanpa terblokir.
                Listener(
                  behavior: HitTestBehavior.translucent,
                  onPointerHover: enabled && !_disableAnimations
                      ? (e) {
                          final local = _toLocal(e.position);
                          _controller.onPointerMove(local.dx, local.dy);
                        }
                      : null,
                  onPointerDown: enabled && !_disableAnimations
                      ? (e) {
                          final local = _toLocal(e.position);
                          _controller.onPointerDown(local.dx, local.dy);
                        }
                      : null,
                  onPointerMove: enabled && !_disableAnimations
                      ? (e) {
                          final local = _toLocal(e.position);
                          _controller.onPointerMove(local.dx, local.dy);
                        }
                      : null,
                  onPointerUp: enabled && !_disableAnimations
                      ? (_) => _controller.onPointerUp()
                      : null,
                  onPointerCancel: enabled && !_disableAnimations
                      ? (_) => _controller.onPointerUp()
                      : null,
                  child: widget.child,
                ),

                // Layer render maskot (di-isolate dengan RepaintBoundary).
                if (enabled && widget.isActive)
                  Positioned.fill(
                    child: IgnorePointer(
                      child: RepaintBoundary(
                        child: CustomPaint(
                          painter: _CatScenePainter(controller: _controller),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

/// Painter tunggal untuk seluruh elemen maskot: kucing prosedural, ring tap,
/// bubble ucapan, tangan pat-pat, dan hati melayang.
class _CatScenePainter extends CustomPainter {
  _CatScenePainter({required this.controller})
      : super(repaint: controller.repaintTick);

  final CatController controller;

  @override
  void paint(Canvas canvas, Size size) {
    final s = controller.scale;

    // 1. Tap ripple ring
    for (final ring in controller.rings) {
      final t = (ring.age / CatConfig.ringDurationSec).clamp(0.0, 1.0);
      final radius = 15.0 * (1.0 + t);
      canvas.drawCircle(
        Offset(ring.x, ring.y),
        radius,
        Paint()
          ..color = CatConfig.ringColor.withValues(alpha: 1.0 - t)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3.0,
      );
    }

    // 2. Bayangan kontak lembut di bawah kaki kucing saat berpijak di permukaan
    if (controller.isOnGround) {
      final shadowW = (controller.state == CatState.sleep ? 78.0 : 58.0) * s;
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(controller.x, controller.y + 1.5 * s),
          width: shadowW,
          height: 8.0 * s,
        ),
        Paint()
          ..color = const Color(0xFF05283F).withValues(alpha: 0.22)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2.5),
      );
    }

    // 3. Kucing prosedural
    canvas.save();
    canvas.translate(
      controller.x - CatPainter.canvasOriginX * s,
      controller.y - CatPainter.canvasOriginY * s,
    );
    CatPainter(state: controller.renderState).paint(
      canvas,
      Size(CatPainter.logicalWidth * s, CatPainter.logicalHeight * s),
    );
    canvas.restore();

    // 3. Hati melayang saat dielus (pat)
    for (final heart in controller.hearts) {
      final t = (heart.age / CatConfig.heartDurationSec).clamp(0.0, 1.0);
      final hy = heart.y - t * 70.0;
      final fontSize = 18.0 * (1.0 + t * 0.4);
      final tp = TextPainter(
        text: TextSpan(
          text: '♥',
          style: TextStyle(
            color: CatConfig.heartColor.withValues(alpha: 1.0 - t),
            fontSize: fontSize,
            fontWeight: FontWeight.w800,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      tp.paint(canvas, Offset(heart.x - tp.width * 0.5, hy - tp.height * 0.5));
    }

    // 4. Bubble ucapan kucing dengan fade-out
    final text = controller.bubbleText;
    final opacity = controller.bubbleOpacity;
    if (text != null && opacity > 0.01) {
      final tp = TextPainter(
        text: TextSpan(
          text: text,
          style: TextStyle(
            color: const Color(0xFF05283F).withValues(alpha: opacity),
            fontSize: 12.0,
            fontWeight: FontWeight.w700,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();

      final bw = tp.width + 20.0;
      final bh = tp.height + 10.0;
      final bx = (controller.x - bw * 0.5)
          .clamp(6.0, math.max(6.0, size.width - bw - 6.0))
          .toDouble();
      final by = (controller.bubbleAnchorY - bh)
          .clamp(6.0, math.max(6.0, size.height - bh))
          .toDouble();
      final rrect = RRect.fromRectAndRadius(
        Rect.fromLTWH(bx, by, bw, bh),
        const Radius.circular(12.0),
      );

      canvas.drawRRect(
        rrect.shift(const Offset(0, 3)),
        Paint()
          ..color = const Color(0xFF000000).withValues(alpha: 0.16 * opacity)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
      );
      canvas.drawRRect(
        rrect,
        Paint()..color = const Color(0xFFFFFFFF).withValues(alpha: opacity),
      );
      tp.paint(canvas, Offset(bx + 10.0, by + 5.0));
    }

    // 5. Tangan pat-pat kuning emas SOLID (mirip emoji ✋ asli, 4 jari + jempol
    // + gradasi hangat — tidak tembus pandang & konsisten di Web/Android/iOS).
    if (controller.showPatHand) {
      final bob = math.sin(controller.renderState.time * 10.0) * 6.0;
      _drawSolidYellowHand(
        canvas,
        Offset(controller.handX, controller.handY + bob),
      );
    }
  }

  void _drawSolidYellowHand(Canvas canvas, Offset center) {
    canvas.save();
    canvas.translate(center.dx, center.dy);

    const bounds = Rect.fromLTWH(-18, -22, 36, 40);
    final fillPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          Color(0xFFFFE066),
          Color(0xFFFFC133),
          Color(0xFFF5A31A),
        ],
      ).createShader(bounds);

    final outlinePaint = Paint()
      ..color = const Color(0xFFD97E0A)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.15
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final shadowPaint = Paint()
      ..color = const Color(0x44000000)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 3);

    void drawFinger(double x, double topY, double bottomY, double width) {
      final rr = RRect.fromRectAndRadius(
        Rect.fromLTRB(x - width / 2, topY, x + width / 2, bottomY),
        Radius.circular(width / 2),
      );
      canvas.drawRRect(rr.shift(const Offset(0, 1.5)), shadowPaint);
      canvas.drawRRect(rr, fillPaint);
      canvas.drawRRect(rr, outlinePaint);
    }

    // Telapak tangan bulat di bagian bawah (fill terlebih dahulu + shadow)
    final palm = RRect.fromRectAndCorners(
      const Rect.fromLTRB(-12.5, -3.5, 10.5, 17.5),
      topLeft: const Radius.circular(6),
      topRight: const Radius.circular(6),
      bottomLeft: const Radius.circular(12),
      bottomRight: const Radius.circular(12),
    );
    canvas.drawRRect(palm.shift(const Offset(0, 2)), shadowPaint);

    // 4 jari tegak proporsional seperti emoji ✋ (kelingking -> telunjuk)
    drawFinger(-10.2, -13.0, 2.0, 5.2); // kelingking
    drawFinger(-5.0, -18.5, 1.5, 5.6); // jari manis
    drawFinger(0.8, -20.5, 1.5, 5.8); // jari tengah
    drawFinger(6.6, -16.8, 2.5, 5.6); // telunjuk

    // Jempol miring ke kanan atas
    canvas.save();
    canvas.translate(9.6, 5.5);
    canvas.rotate(0.62);
    const thumb = Rect.fromLTRB(-2.8, -11.5, 2.8, 3.0);
    final thumbRR = RRect.fromRectAndRadius(thumb, const Radius.circular(2.9));
    canvas.drawRRect(thumbRR.shift(const Offset(0, 1.2)), shadowPaint);
    canvas.drawRRect(thumbRR, fillPaint);
    canvas.drawRRect(thumbRR, outlinePaint);
    canvas.restore();

    // Gambar ulang telapak di depan pangkal jari supaya menyatu mulus & solid!
    canvas.drawRRect(palm, fillPaint);
    // Outline lembut hanya di sisi bawah & samping telapak
    canvas.drawPath(
      Path()
        ..moveTo(-12.5, -1.0)
        ..lineTo(-12.5, 7.0)
        ..arcToPoint(
          const Offset(-1.5, 17.5),
          radius: const Radius.circular(11.5),
          clockwise: false,
        )
        ..lineTo(-0.5, 17.5)
        ..arcToPoint(
          const Offset(10.5, 7.0),
          radius: const Radius.circular(11.5),
          clockwise: false,
        )
        ..lineTo(10.5, 1.0),
      outlinePaint,
    );

    // Highlight kilau hangat di telapak
    canvas.drawOval(
      const Rect.fromLTWH(-7.5, 2.5, 10, 6),
      Paint()..color = const Color(0x55FFF6C2),
    );

    // Garis lipatan jari tipis yang halus
    final creasePaint = Paint()
      ..color = const Color(0x66C76D00)
      ..strokeWidth = 0.9
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(-7.6, -2.5), const Offset(-7.6, -9.5), creasePaint);
    canvas.drawLine(const Offset(-2.1, -2.5), const Offset(-2.1, -13.5), creasePaint);
    canvas.drawLine(const Offset(3.7, -2.5), const Offset(3.7, -12.5), creasePaint);

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _CatScenePainter oldDelegate) =>
      oldDelegate.controller != controller;
}
