import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:cbt_app/features/mascot/cat_config.dart';
import 'package:cbt_app/features/mascot/cat_controller.dart';
import 'package:cbt_app/features/mascot/cat_navigation.dart';
import 'package:cbt_app/features/mascot/cat_overlay.dart';
import 'package:cbt_app/features/mascot/surface_registry.dart';

List<CatPlatform> _buildSampleDashboard(double w, double h, double s) {
  final floorTop = h - 62.0;
  final floor = CatPlatform(
    id: 'floor',
    top: floorTop,
    bot: h,
    x0: 0,
    x1: w,
    lo: 0,
    hi: 0,
    isFloor: true,
  )..updateBounds(s);

  final rowLeft = CatPlatform(
    id: 'row_left',
    top: 112,
    bot: 174,
    x0: 14,
    x1: 126,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final rowMid = CatPlatform(
    id: 'row_mid',
    top: 112,
    bot: 174,
    x0: 136,
    x1: 254,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final rowRight = CatPlatform(
    id: 'row_right',
    top: 112,
    bot: 174,
    x0: 264,
    x1: w - 14,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final table = CatPlatform(
    id: 'table',
    top: 190,
    bot: 318,
    x0: 14,
    x1: w - 14,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final skyA = CatPlatform(
    id: 'sky_a',
    top: floorTop - 100,
    bot: floorTop,
    x0: 14,
    x1: 126,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final skyB = CatPlatform(
    id: 'sky_b',
    top: floorTop - 220,
    bot: floorTop,
    x0: 138,
    x1: 252,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  final skyC = CatPlatform(
    id: 'sky_c',
    top: floorTop - 150,
    bot: floorTop,
    x0: 264,
    x1: w - 14,
    lo: 0,
    hi: 0,
  )..updateBounds(s);

  return [floor, rowLeft, rowMid, rowRight, table, skyA, skyB, skyC];
}

void main() {
  group('CatConfig scale', () {
    test('clamps scale between 0.50 and 0.72', () {
      expect(CatConfig.computeScale(200), CatConfig.minScale);
      expect(CatConfig.computeScale(390), closeTo(0.62, 0.001));
      expect(CatConfig.computeScale(900), CatConfig.maxScale);
    });
  });

  group('CatNavigation Dijkstra reachability', () {
    test('every platform in dashboard is reachable from floor', () {
      const w = 390.0;
      const h = 760.0;
      final s = CatConfig.computeScale(w);
      final surfaces = _buildSampleDashboard(w, h, s);
      final floor = surfaces.first;

      for (final target in surfaces.skip(1)) {
        final next = CatNavigation.planNextEdge(
          start: floor,
          goal: target,
          surfaces: surfaces,
          scale: s,
          screenWidth: w,
        );
        expect(
          next,
          isNotNull,
          reason: 'Platform "${target.id}" must be reachable from floor',
        );
      }
    });
  });

  group('CatController state machine & physics', () {
    test('pat starts on hitbox, spawns heart, and releases to sit', () {
      final ctrl = CatController(random: math.Random(42));
      const w = 390.0;
      const h = 760.0;
      final s = CatConfig.computeScale(w);
      ctrl.updateSurfaces(
        newSurfaces: _buildSampleDashboard(w, h, s),
        width: w,
        height: h,
      );

      int heartsSpawned = 0;
      ctrl.onHeartSpawned = () => heartsSpawned++;

      final catBodyY = ctrl.y - 40 * ctrl.scale;
      ctrl.onPointerDown(ctrl.x, catBodyY);
      expect(ctrl.state, CatState.pat);

      for (int i = 0; i < 15; i++) {
        ctrl.tick(0.04);
      }
      expect(heartsSpawned, greaterThan(0));

      ctrl.onPointerUp();
      // Biarkan sisa durasi quick-tap pat-pat selesai (patQuickTapSec).
      for (int i = 0; i < 40; i++) {
        ctrl.tick(0.05);
      }
      expect(ctrl.state, CatState.sit);
      ctrl.dispose();
    });

    test('high fall triggers splat state and bubble', () {
      final ctrl = CatController(random: math.Random(7));
      const w = 390.0;
      const h = 840.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 62,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);
      final high = CatPlatform(
        id: 'high_ledge',
        top: 120,
        bot: 180,
        x0: 120,
        x1: 270,
        lo: 0,
        hi: 0,
      )..updateBounds(s);

      ctrl.updateSurfaces(newSurfaces: [floor, high], width: w, height: h);
      ctrl.placeOnSurface(high);
      // Drop dari tepi kiri ke lantai jauh di bawah (drop > 240 * s).
      ctrl.setGoal(floor, 40, run: true);

      bool sawSplat = false;
      String? splatBubble;
      for (int i = 0; i < 400; i++) {
        ctrl.tick(0.02);
        if (ctrl.state == CatState.splat) {
          sawSplat = true;
          splatBubble = ctrl.bubbleText;
          break;
        }
      }
      expect(sawSplat, isTrue);
      expect(splatBubble, isNotNull);
      expect(ctrl.x, inInclusiveRange(10.0, w - 10.0));
      expect(ctrl.y, lessThanOrEqualTo(floor.top + 1));
      ctrl.dispose();
    });

    test('resize keeps cat inside screen bounds', () {
      final ctrl = CatController(random: math.Random(3));
      const w = 600.0;
      const h = 900.0;
      ctrl.updateSurfaces(
        newSurfaces: _buildSampleDashboard(w, h, CatConfig.computeScale(w)),
        width: w,
        height: h,
      );
      ctrl.x = 560.0;
      ctrl.updateSurfaces(
        newSurfaces: _buildSampleDashboard(340, 700, CatConfig.computeScale(340)),
        width: 340,
        height: 700,
        forceClampToFloor: true,
      );
      expect(ctrl.x, inInclusiveRange(30.0, 310.0));
      ctrl.dispose();
    });

    test('freezeIdle locks cat into sitting pose without bubbles', () {
      final ctrl = CatController(random: math.Random(1));
      ctrl.freezeIdle();
      expect(ctrl.state, CatState.sit);
      expect(ctrl.bubbleText, isNull);
      ctrl.dispose();
    });

    test('scroll moves cat smoothly with its card and never teleports x', () {
      final ctrl = CatController(random: math.Random(5));
      const w = 390.0;
      const h = 800.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 86,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);
      final card = CatPlatform(
        id: 'card',
        top: 260,
        bot: 340,
        x0: 80,
        x1: 310,
        lo: 0,
        hi: 0,
      )..updateBounds(s);

      ctrl.updateSurfaces(
        newSurfaces: [floor, card],
        width: w,
        height: h,
        topVisibleY: 88,
      );
      ctrl.placeOnSurface(card, atX: 250);
      final startX = ctrl.x;

      // Scroll ke bawah 40px -> kartu naik 40px -> kucing ikut naik 40px.
      ctrl.onScrollDelta(40);
      expect(ctrl.y, closeTo(220, 0.01));
      expect(ctrl.x, closeTo(startX, 0.01));

      // Scroll terus sampai melewati AppBar (topVisibleY = 88) -> jatuh halus, bukan teleport.
      ctrl.onScrollDelta(140);
      expect(ctrl.state, CatState.fall);
      expect(ctrl.x, closeTo(startX, 0.01));
      ctrl.dispose();
    });

    test('switching tab removes perch and makes cat fall with surprise bubble', () {
      final ctrl = CatController(random: math.Random(9));
      const w = 390.0;
      const h = 800.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 86,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);
      final dashCard = CatPlatform(
        id: 'dash_card',
        top: 220,
        bot: 300,
        x0: 40,
        x1: 200,
        lo: 0,
        hi: 0,
      )..updateBounds(s);

      ctrl.updateSurfaces(newSurfaces: [floor, dashCard], width: w, height: h);
      ctrl.placeOnSurface(dashCard);

      // Pindah ke tab lain -> `dash_card` hilang, hanya tersisa `floor`.
      ctrl.updateSurfaces(newSurfaces: [floor], width: w, height: h);
      expect(ctrl.state, CatState.fall);
      expect(ctrl.bubbleText, isNotNull);

      // Simulasikan jatuh hingga mendarat (`splat` karena tinggi > 240*s).
      for (int i = 0; i < 120; i++) {
        ctrl.tick(0.02);
        if (ctrl.state == CatState.splat || ctrl.isOnGround) break;
      }
      expect(ctrl.y, closeTo(floor.top, 1.0));
      expect(ctrl.state, CatState.splat);
      ctrl.dispose();
    });

    test('rescanning surfaces mid-fall NEVER teleports cat to start position', () {
      final ctrl = CatController(random: math.Random(11));
      const w = 390.0;
      const h = 800.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 86,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);
      final dashCard = CatPlatform(
        id: 'dash_card',
        top: 220,
        bot: 300,
        x0: 200,
        x1: 350,
        lo: 0,
        hi: 0,
      )..updateBounds(s);

      ctrl.updateSurfaces(newSurfaces: [floor, dashCard], width: w, height: h);
      ctrl.placeOnSurface(dashCard, atX: 290);

      // Pindah tab -> mulai jatuh dari x = 290, y = 220.
      ctrl.updateSurfaces(newSurfaces: [floor], width: w, height: h);
      expect(ctrl.state, CatState.fall);
      final midFallX = ctrl.x;
      final midFallY = ctrl.y;

      // Simulasikan beberapa frame jatuh + rescan saat scroll / animasi.
      ctrl.tick(0.05);
      ctrl.tick(0.05);
      ctrl.tick(0.05);
      ctrl.updateSurfaces(newSurfaces: [floor], width: w, height: h);

      expect(ctrl.state, CatState.fall);
      expect(ctrl.x, closeTo(midFallX, 5.0)); // Tidak lompat ke 0.30 * w (117)!
      expect(ctrl.y, greaterThan(midFallY));
      expect(ctrl.y, lessThan(floor.top)); // Tidak teleport langsung ke lantai!
      ctrl.dispose();
    });

    test('pupils follow mouse hover coordinates smoothly', () {
      final ctrl = CatController(random: math.Random(1));
      const w = 390.0;
      const h = 800.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 86,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);

      ctrl.updateSurfaces(newSurfaces: [floor], width: w, height: h);
      ctrl.dir = 1;
      ctrl.onPointerMove(ctrl.x + 120, ctrl.y - 120);
      expect(ctrl.renderState.lookX, greaterThan(0));
      expect(ctrl.renderState.lookY, lessThan(0));
      ctrl.dispose();
    });

    test('clicking empty area does NOT command cat to move or spawn rings', () {
      final ctrl = CatController(random: math.Random(1));
      const w = 390.0;
      const h = 800.0;
      final s = CatConfig.computeScale(w);
      final floor = CatPlatform(
        id: 'floor',
        top: h - 86,
        bot: h,
        x0: 0,
        x1: w,
        lo: 0,
        hi: 0,
        isFloor: true,
      )..updateBounds(s);

      ctrl.updateSurfaces(newSurfaces: [floor], width: w, height: h);
      final startState = ctrl.state;
      final startX = ctrl.x;

      ctrl.onPointerDown(320, 200);
      expect(ctrl.state, startState);
      expect(ctrl.rings, isEmpty);
      expect(ctrl.x, startX);
      ctrl.dispose();
    });
  });

  group('CatOverlayHost pass-through', () {
    testWidgets('taps still reach buttons underneath overlay', (tester) async {
      bool tapped = false;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: CatOverlayHost(
              floorOffset: 62,
              child: Center(
                child: CatSurface(
                  id: 'btn',
                  child: ElevatedButton(
                    onPressed: () => tapped = true,
                    child: const Text('Buka Ujian'),
                  ),
                ),
              ),
            ),
          ),
        ),
      );

      await tester.tap(find.text('Buka Ujian'));
      await tester.pump();
      expect(tapped, isTrue);
    });
  });
}
