import 'package:flutter/widgets.dart';
import 'cat_config.dart';

/// Data geometri satu permukaan pijakan (kartu menu, tabel, lantai) dalam
/// koordinat lokal overlay kucing.
class CatPlatform {
  CatPlatform({
    required this.id,
    required this.top,
    required this.bot,
    required this.x0,
    required this.x1,
    required this.lo,
    required this.hi,
    this.isFloor = false,
  });

  final String id;
  final double top;
  final double bot;
  final double x0;
  final double x1;
  double lo;
  double hi;
  final bool isFloor;

  double get width => x1 - x0;
  double get height => bot - top;
  double get area => width * height;
  double get centerX => (lo + hi) * 0.5;

  /// Salin dengan batas berdiri `[lo, hi]` dihitung ulang untuk skala [s].
  void updateBounds(double s) {
    final rawLo = x0 + CatConfig.surfaceEdgePaddingBase * s;
    final rawHi = x1 - CatConfig.surfaceEdgePaddingBase * s;
    if (rawHi < rawLo) {
      lo = hi = (x0 + x1) * 0.5;
    } else {
      lo = rawLo;
      hi = rawHi;
    }
  }
}

/// Registry terpusat seluruh widget yang boleh menjadi pijakan kucing.
class SurfaceRegistry {
  final Map<String, ({GlobalKey key, int? tabIndex})> _entries =
      <String, ({GlobalKey key, int? tabIndex})>{};
  int _counter = 0;

  String register(GlobalKey key, {String? id, int? tabIndex}) {
    final surfaceId = id ?? 'surf_${_counter++}';
    _entries[surfaceId] = (key: key, tabIndex: tabIndex);
    return surfaceId;
  }

  void unregister(String id) {
    _entries.remove(id);
  }

  /// Menghitung seluruh permukaan yang terlihat di dalam area [overlayBox].
  /// Mengembalikan daftar yang selalu diawali [floor].
  /// Jika [activeTab] diisi, permukaan dengan `tabIndex` berbeda langsung
  /// diabaikan meskipun widget lama masih dalam transisi fade-out.
  List<CatPlatform> scan({
    required RenderBox? overlayBox,
    required double screenWidth,
    required double screenHeight,
    required double floorTop,
    required double scale,
    double topVisibleY = 0.0,
    int? activeTab,
  }) {
    final floor = CatPlatform(
      id: '__floor__',
      top: floorTop,
      bot: screenHeight,
      x0: 0,
      x1: screenWidth,
      lo: CatConfig.surfaceEdgePaddingBase * scale,
      hi: (screenWidth - CatConfig.surfaceEdgePaddingBase * scale)
          .clamp(0.0, screenWidth),
      isFloor: true,
    );
    floor.updateBounds(scale);

    final result = <CatPlatform>[floor];
    if (overlayBox == null || !overlayBox.attached || !overlayBox.hasSize) {
      return result;
    }

    final overlayOrigin = overlayBox.localToGlobal(Offset.zero);

    for (final entry in _entries.entries) {
      final meta = entry.value;
      // Langsung abaikan kartu dari tab lama yang sedang fade-out!
      if (activeTab != null &&
          meta.tabIndex != null &&
          meta.tabIndex != activeTab) {
        continue;
      }

      final ctx = meta.key.currentContext;
      if (ctx == null || !ctx.mounted) continue;

      final renderObj = ctx.findRenderObject();
      if (renderObj is! RenderBox ||
          !renderObj.attached ||
          !renderObj.hasSize) {
        continue;
      }

      // Abaikan widget di route/tab lain yang sedang tidak aktif/tersembunyi.
      final route = ModalRoute.of(ctx);
      if (route != null && !route.isCurrent) continue;

      final topLeftGlobal = renderObj.localToGlobal(Offset.zero);
      final localLeft = topLeftGlobal.dx - overlayOrigin.dx;
      final localTop = topLeftGlobal.dy - overlayOrigin.dy;
      final localRight = localLeft + renderObj.size.width;
      final localBottom = localTop + renderObj.size.height;

      // Abaikan permukaan terlalu sempit atau di luar area terlihat.
      if (renderObj.size.width <= CatConfig.minSurfaceWidth) continue;
      if (localRight <= 0 || localLeft >= screenWidth) continue;
      if (localBottom <= topVisibleY || localTop >= floorTop - 6) continue;
      if (localTop < topVisibleY) continue; // Sisi atas di balik AppBar.

      final platform = CatPlatform(
        id: entry.key,
        top: localTop,
        bot: localBottom.clamp(localTop + 1, floorTop),
        x0: localLeft.clamp(0.0, screenWidth),
        x1: localRight.clamp(0.0, screenWidth),
        lo: 0,
        hi: 0,
      );
      if (platform.width <= CatConfig.minSurfaceWidth) continue;
      platform.updateBounds(scale);
      result.add(platform);
    }

    return result;
  }
}

/// Scope agar widget `CatSurface` di bawah halaman dapat mendaftarkan dirinya
/// ke [SurfaceRegistry] tanpa coupling ke layout halaman.
class CatSurfaceScope extends InheritedWidget {
  const CatSurfaceScope({
    super.key,
    required this.registry,
    required this.onLayoutChanged,
    required super.child,
  });

  final SurfaceRegistry registry;
  final VoidCallback onLayoutChanged;

  static CatSurfaceScope? maybeOf(BuildContext context) {
    return context.dependOnInheritedWidgetOfExactType<CatSurfaceScope>();
  }

  @override
  bool updateShouldNotify(CatSurfaceScope oldWidget) =>
      oldWidget.registry != registry;
}

/// Bungkus kartu/tile/tabel yang boleh dipijak atau dipanjat kucing.
class CatSurface extends StatefulWidget {
  const CatSurface({
    super.key,
    required this.child,
    this.id,
    this.tabIndex,
  });

  final Widget child;
  final String? id;

  /// Indeks tab tempat permukaan ini berada (opsional). Dipakai agar kartu tab
  /// lama langsung diabaikan pada saat pindah tab meski masih fade-out.
  final int? tabIndex;

  @override
  State<CatSurface> createState() => _CatSurfaceState();
}

class _CatSurfaceState extends State<CatSurface> {
  final GlobalKey _key = GlobalKey();
  SurfaceRegistry? _registry;
  VoidCallback? _onLayoutChanged;
  String? _registeredId;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scope = CatSurfaceScope.maybeOf(context);
    final newRegistry = scope?.registry;
    _onLayoutChanged = scope?.onLayoutChanged;
    if (newRegistry != _registry) {
      if (_registry != null && _registeredId != null) {
        _registry!.unregister(_registeredId!);
      }
      _registry = newRegistry;
      if (_registry != null) {
        _registeredId = _registry!.register(
          _key,
          id: widget.id,
          tabIndex: widget.tabIndex,
        );
        WidgetsBinding.instance.addPostFrameCallback((_) {
          _onLayoutChanged?.call();
        });
      }
    }
  }

  @override
  void dispose() {
    if (_registry != null && _registeredId != null) {
      _registry!.unregister(_registeredId!);
      _onLayoutChanged?.call();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return KeyedSubtree(
      key: _key,
      child: widget.child,
    );
  }
}
