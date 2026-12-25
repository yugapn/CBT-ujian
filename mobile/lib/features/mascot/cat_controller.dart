import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'cat_config.dart';
import 'cat_navigation.dart';
import 'cat_painter.dart';
import 'cat_pose.dart';
import 'surface_registry.dart';

enum CatState {
  // Ground states
  walk,
  sit,
  groom,
  stretch,
  sleep,
  pat,
  // Air / wall states
  jump,
  fall,
  climb,
  hang,
  pull,
  splat,
}

class CatGoal {
  const CatGoal({required this.surfaceId, required this.x});

  final String surfaceId;
  final double x;
}

class CatHeartParticle {
  CatHeartParticle({
    required this.x,
    required this.y,
    required this.age,
  });

  final double x;
  final double y;
  double age;
}

class CatTapRing {
  CatTapRing({
    required this.x,
    required this.y,
    required this.age,
  });

  final double x;
  final double y;
  double age;
}

/// Controller murni (tanpa dependensi widget UI) yang menjalankan state machine,
/// fisika lompat/jatuh/panjat, navigasi Dijkstra, pose lerp, interaksi tap & pat,
/// serta efek partikel (hati, ring, bubble).
class CatController extends ChangeNotifier {
  CatController({
    math.Random? random,
    this.showGlasses = false,
  }) : _rng = random ?? math.Random();

  final math.Random _rng;
  final bool showGlasses;

  /// Callback ringan untuk memicu haptic saat hati muncul.
  VoidCallback? onHeartSpawned;

  // Geometri layar
  double screenWidth = 390.0;
  double screenHeight = 800.0;
  double scale = CatConfig.computeScale(390.0);

  List<CatPlatform> _surfaces = <CatPlatform>[];
  List<CatPlatform> get surfaces => _surfaces;

  CatPlatform? _currentSurface;
  CatPlatform? get currentSurface => _currentSurface;

  CatPlatform get _floor => _surfaces.isNotEmpty
      ? _surfaces.first
      : CatPlatform(
          id: '__floor__',
          top: screenHeight - CatConfig.minFloorHeight,
          bot: screenHeight,
          x0: 0,
          x1: screenWidth,
          lo: 24 * scale,
          hi: screenWidth - 24 * scale,
          isFloor: true,
        );

  // Posisi & fisika
  double x = 120.0;
  double y = 700.0;
  double vx = 0.0;
  double vy = 0.0;
  int dir = 1;

  CatState _state = CatState.sit;
  CatState get state => _state;

  String _poseName = 'sit';
  CatPose _curPose = CatPoses.sit;
  double _stateTimer = 1.2;
  double _time = 0.0;
  double _phase = 0.0;
  double _amp = 0.0;
  double _squash = 0.0;
  double? _bodyRotOverride;

  // Navigasi
  CatGoal? _goal;
  CatEdge? _pendingAction;
  double _targetX = 120.0;
  bool _running = false;
  int _steps = 0;

  // Air / climb / pull state
  double _fallStartY = 0.0;
  double _climbWallX = 0.0;
  double _climbElapsed = 0.0;
  CatPlatform? _climbTarget;
  double _pullProgress = 0.0;
  double _pullStartX = 0.0;
  double _pullStartY = 0.0;
  double _pullEndX = 0.0;

  // Interaksi user
  double _ptrX = 195.0;
  double _ptrY = 400.0;
  bool _patting = false;
  double _patHoldRemaining = 0.0; // Menjaga tangan pat-pat tampil sebentar saat quick tap
  double _handX = 0.0;
  double _handY = 0.0;
  bool get showPatHand =>
      _state == CatState.pat && (_patHoldRemaining > 0 || _isPointOnCat(_ptrX, _ptrY));
  double get handX => _handX;
  double get handY => _handY;

  // Blink
  double _blinkAt = 3.0;
  double _blinkStart = -10.0;
  double _lastHeartTime = -10.0;

  // Bubble ucapan
  String? _bubbleText;
  double _bubbleRemaining = 0.0;
  double _bubbleDuration = 1.8;
  String? get bubbleText => _bubbleText;
  double get bubbleOpacity {
    if (_bubbleText == null || _bubbleRemaining <= 0) return 0.0;
    if (_bubbleRemaining < 0.25) {
      return (_bubbleRemaining / 0.25).clamp(0.0, 1.0);
    }
    return 1.0;
  }

  // Efek visual ringan
  final List<CatHeartParticle> hearts = <CatHeartParticle>[];
  final List<CatTapRing> rings = <CatTapRing>[];

  // Notifier khusus frame repaint agar halaman tidak rebuild.
  final ValueNotifier<int> repaintTick = ValueNotifier<int>(0);

  bool get isOnGround =>
      _state == CatState.walk ||
      _state == CatState.sit ||
      _state == CatState.groom ||
      _state == CatState.sleep ||
      _state == CatState.stretch ||
      _state == CatState.pat;

  bool get isMoving =>
      _state == CatState.walk || _state == CatState.climb;

  CatRenderState get renderState {
    final isBlinking = (_time - _blinkStart) < CatConfig.blinkDurationSec;
    final lookX =
        ((_ptrX - x) / 90.0).clamp(-1.6, 1.6) * dir;
    final lookY = ((_ptrY - y + 60.0 * scale) / 110.0).clamp(-1.5, 1.5);

    return CatRenderState(
      pose: _curPose,
      scale: scale,
      dir: dir,
      squash: _squash,
      amp: _amp,
      phase: _phase,
      time: _time,
      moving: isMoving,
      climbing: _state == CatState.climb,
      grooming: _state == CatState.groom,
      patting: _state == CatState.pat,
      blinking: isBlinking,
      lookX: lookX,
      lookY: lookY,
      bodyRotOverride: _bodyRotOverride,
      showGlasses: showGlasses,
    );
  }

  double get bubbleAnchorY {
    final isAirWall = _state == CatState.climb || _state == CatState.hang;
    final offset = isAirWall ? 100.0 : math.max(70.0, -_curPose.hy + 34.0);
    return y - offset * scale;
  }

  // Penanda inisialisasi awal agar resize/scroll tidak pernah me-reset x ke titik awal.
  bool _initialized = false;
  double _topVisibleY = 0.0;

  /// Salin posisi, arah & perilaku kucing dari halaman sebelumnya agar saat
  /// pindah halaman kucing TIDAK otomatis duduk siap / teleport:
  /// - Jika sedang tinggi di atas kartu/manjat -> jatuh mulus ke bawah.
  /// - Jika sudah di lantai -> lanjutkan perilaku alaminya (jalan/tidur/groom/dst).
  void syncFrom({
    required double startX,
    required double startY,
    required int facingDir,
    required CatState prevState,
  }) {
    _initialized = true;
    x = startX;
    y = startY;
    dir = facingDir == 0 ? 1 : facingDir;
    _goal = null;
    _pendingAction = null;

    final isHighUp = prevState == CatState.climb ||
        prevState == CatState.hang ||
        prevState == CatState.pull ||
        prevState == CatState.fall ||
        prevState == CatState.jump ||
        startY < _floor.top - 18.0;

    if (isHighUp) {
      _currentSurface = null;
      _startFall(dir * 20.0);
    } else {
      _currentSurface = _floor;
      y = _floor.top;
      if (prevState == CatState.sleep ||
          prevState == CatState.groom ||
          prevState == CatState.stretch) {
        _setState(prevState, 2.5 + _rng.nextDouble() * 2.0);
      } else {
        think();
      }
    }
  }

  /// Helper lama untuk kompatibilitas mundur.
  void seedFallingFrom({
    required double startX,
    required double startY,
    required int facingDir,
  }) {
    syncFrom(
      startX: startX,
      startY: startY,
      facingDir: facingDir,
      prevState: CatState.fall,
    );
  }

  /// Sinkronkan daftar permukaan & ukuran layar (mis. saat scroll / rotasi).
  void updateSurfaces({
    required List<CatPlatform> newSurfaces,
    required double width,
    required double height,
    double topVisibleY = 0.0,
    bool forceClampToFloor = false,
  }) {
    final widthChanged = (width - screenWidth).abs() > 40.0;
    screenWidth = math.max(100.0, width);
    screenHeight = math.max(200.0, height);
    _topVisibleY = topVisibleY;
    scale = CatConfig.computeScale(screenWidth);

    _surfaces = newSurfaces;
    for (final s in _surfaces) {
      s.updateBounds(scale);
    }

    if (!_initialized) {
      final f = _floor;
      _currentSurface = f;
      x = (screenWidth * 0.30).clamp(30.0, math.max(30.0, screenWidth - 30.0));
      y = f.top;
      _initialized = true;
      return;
    }

    if (forceClampToFloor && widthChanged) {
      final f = _floor;
      _currentSurface = f;
      x = x.clamp(30.0, math.max(30.0, screenWidth - 30.0));
      y = f.top;
      _goal = null;
      _pendingAction = null;
      _setState(CatState.sit, 1.0);
      return;
    }

    // Bersihkan goal yang merujuk ke permukaan yang sudah hilang (ganti tab).
    if (_goal != null && _findSurfaceById(_goal!.surfaceId) == null) {
      _goal = null;
      _pendingAction = null;
    }

    // Perbarui referensi permukaan aktif berdasarkan id (setelah scroll/tab berubah).
    // Penting: saat di udara/manjat (`_currentSurface == null`), JANGAN pernah
    // me-reset posisi kucing ke titik awal!
    final cur = _currentSurface;
    if (isOnGround) {
      final match = cur != null ? _findSurfaceById(cur.id) : null;
      if (match != null) {
        _currentSurface = match;
        y = match.top;
        x = x.clamp(match.x0 + 4, math.max(match.x0 + 4, match.x1 - 4));
      } else {
        // Kartu hilang karena ganti tab atau masuk balik AppBar -> jatuh halus!
        if (y >= _floor.top - 12) {
          _currentSurface = _floor;
          y = _floor.top;
          _goal = null;
          _pendingAction = null;
        } else {
          _pendingAction = null;
          _goal = null;
          _startFall(0);
        }
      }
    } else if (_state == CatState.climb ||
        _state == CatState.hang ||
        _state == CatState.pull) {
      // Perbarui target permukaan agar mengikuti posisi scroll terbaru;
      // jika tab diganti dan dinding hilang -> langsung jatuh mulus!
      final updatedTarget =
          _climbTarget != null ? _findSurfaceById(_climbTarget!.id) : null;
      if (updatedTarget != null) {
        _climbTarget = updatedTarget;
      } else {
        _climbTarget = null;
        _goal = null;
        _pendingAction = null;
        _startFall(-dir * 20.0);
      }
    }

    // Pastikan kucing tidak pernah keluar layar secara horizontal atau menembus lantai.
    x = x.clamp(10.0, math.max(10.0, screenWidth - 10.0));
    if (y > _floor.top + 1) {
      if (_state == CatState.jump || _state == CatState.fall) {
        _land(_floor);
      } else {
        _currentSurface = _floor;
        y = _floor.top;
      }
    }
  }

  /// Ikut menggeser kucing secara halus saat halaman di-scroll (zero teleport).
  void onScrollDelta(double scrollDelta) {
    if (scrollDelta == 0) return;

    // scrollDelta > 0 berarti layar di-scroll ke bawah -> konten bergerak naik (-dy).
    final dy = -scrollDelta;

    if (isOnGround) {
      final cur = _currentSurface;
      if (cur == null || cur.isFloor) return;
      y += dy;
      if (y < _topVisibleY + 6) {
        // Kartu masuk ke balik AppBar -> kucing lepas & jatuh mulus.
        _goal = null;
        _pendingAction = null;
        _startFall(dir * 20.0);
        _fallStartY = y;
      } else if (y >= _floor.top) {
        // Kartu masuk ke bawah nav bar -> pindah mulus ke lantai.
        _currentSurface = _floor;
        y = _floor.top;
        _goal = null;
        _pendingAction = null;
      }
    } else if (_state == CatState.climb ||
        _state == CatState.hang ||
        _state == CatState.pull) {
      // Ikut geser saat manjat / bergantung / pull di dinding kartu!
      y += dy;
      _pullStartY += dy;
      _fallStartY += dy;
      if (y < _topVisibleY + 12) {
        _climbTarget = null;
        _goal = null;
        _pendingAction = null;
        _startFall(-dir * 20.0);
        _fallStartY = y;
      }
    }
  }

  CatPlatform? _findSurfaceById(String id) {
    for (final s in _surfaces) {
      if (s.id == id) return s;
    }
    return null;
  }

  void _say(String text, {double sec = CatConfig.defaultBubbleSec}) {
    _bubbleText = text;
    _bubbleDuration = sec;
    _bubbleRemaining = sec;
  }

  String _pick(List<String> list) => list[_rng.nextInt(list.length)];

  void _setState(CatState st, double sec) {
    _state = st;
    _stateTimer = sec;
    _poseName = st == CatState.walk ? 'stand' : st.name;
    _pendingAction = null;
    _bodyRotOverride = null;
  }

  /// Arahkan kucing menuju permukaan [target] pada posisi horizontal [targetX].
  void setGoal(CatPlatform target, double targetX, {bool run = false}) {
    final clampedX = targetX.clamp(target.lo, target.hi);
    _goal = CatGoal(surfaceId: target.id, x: clampedX);
    _steps = 0;
    _running = run;
    _replan();
  }

  void _replan() {
    final g = _goal;
    if (g == null) {
      think();
      return;
    }
    final cur = _currentSurface;
    if (cur == null) return;

    if (cur.id == g.surfaceId) {
      _pendingAction = null;
      _targetX = g.x.clamp(cur.lo, cur.hi);
      _state = CatState.walk;
      _poseName = 'stand';
      _goal = null;
      return;
    }

    final goalSurf = _findSurfaceById(g.surfaceId);
    if (goalSurf == null) {
      _goal = null;
      think();
      return;
    }

    final nextEdge = CatNavigation.planNextEdge(
      start: cur,
      goal: goalSurf,
      surfaces: _surfaces,
      scale: scale,
      screenWidth: screenWidth,
    );
    if (nextEdge == null || ++_steps > CatConfig.maxRouteSteps) {
      _goal = null;
      think();
      return;
    }

    _pendingAction = nextEdge;
    _targetX = nextEdge.ax;
    _state = CatState.walk;
    _poseName = 'stand';
  }

  /// Pengambilan keputusan perilaku acak saat idle sesuai spesifikasi.
  void think() {
    if (_surfaces.isEmpty) return;
    final r = _rng.nextDouble();
    final cur = _currentSurface ?? _floor;

    if (r < 0.50) {
      final others = _surfaces.where((f) => f.id != cur.id).toList();
      final sf = (_rng.nextDouble() < 0.85 && others.isNotEmpty)
          ? others[_rng.nextInt(others.length)]
          : cur;
      final destX = sf.lo + _rng.nextDouble() * (sf.hi - sf.lo);
      setGoal(sf, destX);
      if (_rng.nextDouble() < 0.30) {
        _say(
          _pick(CatConfig.wanderBubbles),
          sec: 1.2 + _rng.nextDouble() * 1.3,
        );
      }
    } else if (r < 0.62) {
      _setState(CatState.sit, 3.0 + _rng.nextDouble() * 3.0);
    } else if (r < 0.74) {
      _setState(CatState.groom, 3.5);
      _say('mlem~');
    } else if (r < 0.82) {
      _setState(CatState.stretch, 2.2);
      _say('nyaaa~');
    } else if (r < 0.91) {
      _setState(
        CatState.sleep,
        CatConfig.sleepMinSec +
            _rng.nextDouble() * (CatConfig.sleepMaxSec - CatConfig.sleepMinSec),
      );
      _say('zzz…', sec: 2.5);
    } else if (!cur.isFloor) {
      // ~4% "goofy fall": jalan melewati tepi permukaan lalu jatuh
      final goLeft = _rng.nextBool();
      _pendingAction = CatEdge(
        to: _floor,
        kind: CatEdgeKind.drop,
        ax: goLeft ? cur.x0 - 8 : cur.x1 + 8,
        cost: 1.5,
      );
      _targetX = _pendingAction!.ax;
      _state = CatState.walk;
      _poseName = 'stand';
      _say('mrrp?', sec: 1.2);
    } else {
      _setState(CatState.sit, 2.0);
    }
  }

  void _startAir(CatState kind) {
    _state = kind;
    _poseName = kind.name;
    _fallStartY = y;
    _currentSurface = null;
  }

  void _startFall(double fallVx) {
    _startAir(CatState.fall);
    vx = fallVx;
    vy = 0;
    _say(_pick(CatConfig.fallBubbles), sec: 1.4);
  }

  void _startJump(double bx, CatPlatform target) {
    final g = CatConfig.gravityBase * scale;
    final apex = math.min(y, target.top) - CatConfig.jumpApexPaddingBase * scale;
    final upDist = math.max(1.0, y - apex);
    final downDist = math.max(1.0, target.top - apex);
    final jumpVy = -math.sqrt(2.0 * g * upDist);
    final totalTime = -jumpVy / g + math.sqrt(2.0 * downDist / g);

    _startAir(CatState.jump);
    vy = jumpVy;
    vx = (bx - x) / totalTime;
    final dx = bx - x;
    if (dx.abs() > 0.5) dir = dx.sign.toInt();
  }

  void _perform(CatEdge edge) {
    if (edge.kind == CatEdgeKind.jump) {
      _startJump(edge.bx ?? edge.to.centerX, edge.to);
    } else if (edge.kind == CatEdgeKind.drop) {
      final cur = _currentSurface;
      final isLeft = cur != null && edge.ax < cur.x0 + 50;
      _startFall((isLeft ? -1 : 1) * CatConfig.dropVx);
    } else {
      _state = CatState.climb;
      _poseName = 'climb';
      dir = edge.dir ?? 1;
      _climbWallX = edge.wx ?? edge.to.x0;
      x = _climbWallX - dir * CatConfig.climbWallOffsetBase * scale;
      _climbTarget = edge.to;
      _climbElapsed = 0;
      _currentSurface = null;
    }
  }

  void _startPull() {
    final tgt = _climbTarget ?? _floor;
    _state = CatState.pull;
    _poseName = 'stand';
    _pullProgress = 0;
    _pullStartX = x;
    _pullStartY = y;
    _pullEndX = (_climbWallX + dir * 34.0 * scale).clamp(tgt.lo, tgt.hi);
    _bodyRotOverride = null;
  }

  void _land(CatPlatform sf) {
    _currentSurface = sf;
    y = sf.top;
    vx = 0;
    vy = 0;
    _bodyRotOverride = null;

    final drop = y - _fallStartY;
    if (drop > CatConfig.splatFallThresholdBase * scale) {
      _state = CatState.splat;
      _poseName = 'splat';
      _stateTimer = CatConfig.splatDuration;
      _squash = 1.6;
      _goal = null;
      _say(_pick(CatConfig.splatBubbles), sec: 1.6);
    } else {
      _squash = drop > CatConfig.lightSquashThreshold ? 0.8 : 0.4;
      if (_goal != null) {
        _replan();
      } else {
        _setState(CatState.sit, 1.4);
      }
    }
  }

  CatPlatform? _surfaceAt(double px, double py, double prevY) {
    CatPlatform? best;
    for (final f in _surfaces) {
      if (f.top >= prevY - 2 &&
          f.top <= py + 1 &&
          px >= f.x0 + 4 &&
          px <= f.x1 - 4 &&
          (best == null || f.top < best.top)) {
        best = f;
      }
    }
    return best;
  }

  bool _isPointOnCat(double px, double py) {
    final hw = CatConfig.patHitHalfWBase * scale;
    final hh = CatConfig.patHitHalfHBase * scale;
    final cy = y - CatConfig.patHitCenterYBase * scale;
    final dx = (px - x) / hw;
    final dy = (py - cy) / hh;
    return (dx * dx + dy * dy) <= 1.05;
  }

  /// Apakah titik pointer [px, py] mengenai hitbox elips badan kucing.
  bool hitTestCat(double px, double py) => isOnGround && _isPointOnCat(px, py);

  void onPointerDown(double px, double py) {
    _ptrX = px;
    _ptrY = py;
    if (!isOnGround) return;

    if (_isPointOnCat(px, py)) {
      _patting = true;
      _patHoldRemaining = CatConfig.patQuickTapSec;
      _handX = px;
      _handY = py;
      _state = CatState.pat;
      _poseName = 'pat';
      _pendingAction = null;
      _goal = null;
      _spawnHeart();
      _say(_pick(CatConfig.patBubbles), sec: 1.6);
    }
  }

  void onPointerMove(double px, double py) {
    _ptrX = px;
    _ptrY = py;
    if (_patting) {
      _handX = px;
      _handY = py;
    }
  }

  void onPointerUp() {
    if (_patting) {
      _patting = false;
      // Jika jari dilepas cepat (quick tap), biarkan animasi tangan pat-pat
      // selesai dulu selama `_patHoldRemaining` detik sebelum kembali duduk.
      if (_patHoldRemaining <= 0) {
        _setState(CatState.sit, CatConfig.patReleaseSitSec);
        _say('purr purr~', sec: 1.5);
      }
    }
  }

  void _spawnHeart() {
    final hx = x + (dir * 12 + (_rng.nextDouble() * 30 - 15)) * scale;
    final hy = y - 110 * scale;
    hearts.add(CatHeartParticle(x: hx, y: hy, age: 0));
    onHeartSpawned?.call();
  }

  /// Satu langkah simulasi fisika & animasi. [rawDt] selalu di-clamp <= 0.05 dtk.
  void tick(double rawDt) {
    final dt = rawDt.clamp(0.0, CatConfig.maxDt);
    _time += dt;
    final s = scale;
    final g = CatConfig.gravityBase * s;
    bool moving = false;

    // Update timer bubble
    if (_bubbleText != null) {
      _bubbleRemaining -= dt;
      if (_bubbleRemaining <= 0) {
        _bubbleText = null;
        _bubbleRemaining = 0;
      }
    }

    // Update partikel hati & tap ring
    for (int i = hearts.length - 1; i >= 0; i--) {
      hearts[i].age += dt;
      if (hearts[i].age >= CatConfig.heartDurationSec) hearts.removeAt(i);
    }
    for (int i = rings.length - 1; i >= 0; i--) {
      rings[i].age += dt;
      if (rings[i].age >= CatConfig.ringDurationSec) rings.removeAt(i);
    }

    // Update blink
    if (_time > _blinkAt) {
      _blinkAt =
          _time + CatConfig.blinkMinSec + _rng.nextDouble() * CatConfig.blinkRangeSec;
      _blinkStart = _time;
    }

    switch (_state) {
      case CatState.walk:
        final sf = _currentSurface ?? _floor;
        final dx = _targetX - x;
        if (dx.abs() < 4.0) {
          if (_pendingAction != null) {
            final act = _pendingAction!;
            _pendingAction = null;
            _perform(act);
          } else {
            _setState(CatState.sit, 2.0 + _rng.nextDouble() * 2.0);
          }
        } else {
          moving = true;
          dir = dx >= 0 ? 1 : -1;
          final speed =
              (_running ? CatConfig.runSpeedBase : CatConfig.walkSpeedBase) * s;
          x += dir * math.min(speed * dt, dx.abs());
          y = sf.top;
          if (!sf.isFloor && (x < sf.x0 - 2 || x > sf.x1 + 2)) {
            _pendingAction = null;
            _startFall(dir * CatConfig.walkOffVx);
          }
        }

      case CatState.jump:
      case CatState.fall:
        final prevY = y;
        y += vy * dt;
        x += vx * dt;
        vy += g * dt;
        x = x.clamp(10.0, math.max(10.0, screenWidth - 10.0));
        _bodyRotOverride = _state == CatState.jump
            ? (vy < 0 ? -20.0 : 16.0)
            : math.sin(_time * 14.0) * 8.0;
        if (vy > 0) {
          final landed = _surfaceAt(x, y, prevY);
          if (landed != null) {
            _land(landed);
          } else if (y > _floor.top + 8) {
            // Fallback selalu mendarat di lantai.
            _land(_floor);
          }
        }

      case CatState.climb:
        moving = true;
        _phase += dt * CatConfig.climbPhaseRate;
        y -= CatConfig.climbSpeedBase * s * dt;
        _climbElapsed += dt;
        final slipChance = dt *
            CatConfig.slipBaseRatePerSec *
            (1.0 + _climbElapsed / CatConfig.slipRampDivisor);
        final tgt = _climbTarget ?? _floor;
        if (_rng.nextDouble() < slipChance) {
          _startFall(-dir * 30.0);
        } else if (y - CatConfig.climbTopOffsetBase * s <= tgt.top) {
          y = tgt.top + CatConfig.climbTopOffsetBase * s;
          if (_rng.nextDouble() < CatConfig.hangChance) {
            _state = CatState.hang;
            _poseName = 'hang';
            _stateTimer = CatConfig.hangMinSec +
                _rng.nextDouble() *
                    (CatConfig.hangMaxSec - CatConfig.hangMinSec);
            _say(_pick(CatConfig.hangBubbles), sec: 1.8);
          } else {
            _startPull();
          }
        }

      case CatState.hang:
        _stateTimer -= dt;
        _bodyRotOverride = -84.0 + math.sin(_time * 3.0) * 3.0;
        if (_stateTimer <= 0) {
          _bodyRotOverride = null;
          if (_rng.nextDouble() < CatConfig.hangFallChance) {
            _startFall(-dir * 20.0);
          } else {
            _startPull();
          }
        }

      case CatState.pull:
        _pullProgress += dt / CatConfig.pullDuration;
        final u = _pullProgress.clamp(0.0, 1.0);
        final tgt = _climbTarget ?? _floor;
        x = _pullStartX + (_pullEndX - _pullStartX) * u;
        y = _pullStartY +
            (tgt.top - _pullStartY) * u -
            math.sin(math.pi * u) * CatConfig.pullArcHeightBase * s;
        if (u >= 1.0) {
          _currentSurface = tgt;
          y = tgt.top;
          _squash = 0.5;
          if (_goal != null) {
            _replan();
          } else {
            _setState(CatState.sit, 1.5);
          }
        }

      case CatState.splat:
        _stateTimer -= dt;
        if (_stateTimer <= 0) {
          _setState(CatState.sit, 1.8);
          _say('☆ ☆', sec: 1.2);
        }

      case CatState.pat:
        final handActive = _patting && _isPointOnCat(_ptrX, _ptrY);
        if (_patHoldRemaining > 0) {
          _patHoldRemaining -= dt;
        }
        if (!_patting && _patHoldRemaining <= 0) {
          _setState(CatState.sit, CatConfig.patReleaseSitSec);
          _say('purr purr~', sec: 1.5);
        } else {
          final showActive = handActive || _patHoldRemaining > 0;
          _poseName = showActive ? 'pat' : 'sit';
          if (showActive && (_time - _lastHeartTime) > CatConfig.patHeartInterval) {
            _lastHeartTime = _time;
            _spawnHeart();
          }
          if (_rng.nextDouble() < dt * CatConfig.patBubbleChancePerSec) {
            _say(_pick(CatConfig.patBubbles), sec: 1.4);
          }
        }

      case CatState.sit:
      case CatState.groom:
      case CatState.stretch:
      case CatState.sleep:
        _stateTimer -= dt;
        if (_stateTimer <= 0) {
          think();
        }
    }

    // Lerp pose halus menuju target pose
    final targetPose = CatPoses.byName(_poseName);
    final isAir = _state == CatState.fall || _state == CatState.jump;
    final k = (dt * (isAir ? CatConfig.airPoseLerpRate : CatConfig.poseLerpRate))
        .clamp(0.0, 1.0);
    _curPose = CatPose.lerp(_curPose, targetPose, k);

    // Siklus kaki & squash decay
    final isClimbing = _state == CatState.climb;
    final targetAmp = isClimbing
        ? CatConfig.climbAmpDeg
        : (moving
            ? (_running ? CatConfig.runAmpDeg : CatConfig.walkAmpDeg)
            : 0.0);
    _amp += (targetAmp - _amp) * (dt * CatConfig.ampLerpRate).clamp(0.0, 1.0);
    if (!isClimbing && moving) {
      _phase += dt * (_running ? CatConfig.runPhaseRate : CatConfig.walkPhaseRate);
    }
    _squash *= math.pow(CatConfig.squashDecayBase, dt).toDouble();

    // Beri tahu painter saja tanpa rebuild widget tree halaman.
    repaintTick.value++;
  }

  /// Tempatkan kucing langsung di atas [surface] (untuk reset/testing).
  void placeOnSurface(CatPlatform surface, {double? atX}) {
    _currentSurface = surface;
    y = surface.top;
    x = (atX ?? surface.centerX).clamp(surface.lo, surface.hi);
    vx = 0;
    vy = 0;
    _setState(CatState.sit, 1.0);
  }

  /// Reset ke posisi duduk diam (digunakan saat `disableAnimations` aktif).
  void freezeIdle() {
    _state = CatState.sit;
    _poseName = 'sit';
    _curPose = CatPoses.sit;
    _amp = 0;
    _squash = 0;
    _bubbleText = null;
    hearts.clear();
    rings.clear();
    repaintTick.value++;
  }

  /// Ambil bubble duration untuk keperluan tampilan/testing.
  double get bubbleDuration => _bubbleDuration;

  @override
  void dispose() {
    repaintTick.dispose();
    super.dispose();
  }
}
