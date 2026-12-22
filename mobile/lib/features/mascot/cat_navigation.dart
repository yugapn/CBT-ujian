import 'dart:math' as math;
import 'cat_config.dart';
import 'surface_registry.dart';

enum CatEdgeKind { drop, jump, climb }

/// Satu sisi graf navigasi antar permukaan [to].
class CatEdge {
  const CatEdge({
    required this.to,
    required this.kind,
    required this.ax,
    required this.cost,
    this.bx,
    this.wx,
    this.dir,
  });

  final CatPlatform to;
  final CatEdgeKind kind;

  /// Titik horizontal di permukaan asal untuk memulai aksi.
  final double ax;

  /// Titik pendaratan di permukaan tujuan (khusus `jump`).
  final double? bx;

  /// Posisi dinding (khusus `climb`).
  final double? wx;

  /// Arah hadap saat memanjat (khusus `climb`).
  final int? dir;

  final double cost;
}

/// Graf rute permukaan + Dijkstra shortest path.
/// Di-port langsung dari `edges()` dan `plan()` di `kucing-rintangan.html`.
class CatNavigation {
  CatNavigation._();

  static List<CatEdge> edges({
    required CatPlatform from,
    required List<CatPlatform> surfaces,
    required double scale,
    required double screenWidth,
  }) {
    final out = <CatEdge>[];
    for (final target in surfaces) {
      if (target.id == from.id) continue;

      final dy = from.top - target.top;
      final ov =
          math.min(from.x1, target.x1) - math.max(from.x0, target.x0);
      final gap = ov > 0 ? 0.0 : -ov;

      if (dy < -4) {
        // Target lebih rendah
        if (ov > CatConfig.dropOverlapMin) {
          final isLeftContained = from.x0 >= target.x0 - 4;
          final isRightContained = from.x1 <= target.x1 + 4;
          final targetMid = (target.x0 + target.x1) * 0.5;
          final chooseLeft = isLeftContained ||
              (!isRightContained &&
                  (from.x0 - targetMid).abs() < (from.x1 - targetMid).abs());
          out.add(
            CatEdge(
              to: target,
              kind: CatEdgeKind.drop,
              ax: chooseLeft ? from.x0 - 8 : from.x1 + 8,
              cost: CatConfig.dropCost,
            ),
          );
        } else if (gap <= CatConfig.jumpDownMaxGapBase * scale) {
          final right = target.x0 > from.x1;
          final ax = right ? from.hi : from.lo;
          out.add(
            CatEdge(
              to: target,
              kind: CatEdgeKind.jump,
              ax: ax,
              bx: ax.clamp(target.lo, target.hi),
              cost: CatConfig.jumpDownCost,
            ),
          );
        }
      } else {
        // Target lebih tinggi atau sejajar
        if (dy <= CatConfig.jumpUpMaxDyBase * scale &&
            gap <= CatConfig.jumpUpMaxGapBase * scale) {
          final center = (target.lo + target.hi) * 0.5;
          final ax = ov > 0
              ? center.clamp(from.lo, from.hi)
              : (target.x0 > from.x1 ? from.hi : from.lo);
          out.add(
            CatEdge(
              to: target,
              kind: CatEdgeKind.jump,
              ax: ax,
              bx: ax.clamp(target.lo, target.hi),
              cost: CatConfig.jumpUpCostBase +
                  dy / CatConfig.jumpUpCostDyDiv,
            ),
          );
        } else {
          // Panjat sisi kiri / kanan target
          for (final wall in [
            (wx: target.x0, dir: 1),
            (wx: target.x1, dir: -1),
          ]) {
            final ax = wall.wx - wall.dir * CatConfig.climbWallOffsetBase * scale;
            if (from.top <= target.bot + 4 &&
                from.top >= target.top + CatConfig.climbMinOverlapHeight &&
                ax >= from.x0 - CatConfig.climbMaxHorizontalReach &&
                ax <= from.x1 + CatConfig.climbMaxHorizontalReach) {
              out.add(
                CatEdge(
                  to: target,
                  kind: CatEdgeKind.climb,
                  ax: ax.clamp(from.x0, from.x1),
                  wx: wall.wx,
                  dir: wall.dir,
                  cost: CatConfig.climbCostBase +
                      dy / CatConfig.climbCostDyDiv,
                ),
              );
            }
          }

          // Panjat dinding tepi kiri layar
          if (target.x0 <= CatConfig.screenWallMargin &&
              from.x0 <= CatConfig.screenClimbNearLimit &&
              from.top > target.top + CatConfig.climbMinOverlapHeight) {
            out.add(
              CatEdge(
                to: target,
                kind: CatEdgeKind.climb,
                ax: CatConfig.screenClimbStandXBase * scale,
                wx: CatConfig.screenClimbXBase * scale,
                dir: -1,
                cost:
                    CatConfig.climbCostBase + dy / CatConfig.climbCostDyDiv,
              ),
            );
          }

          // Panjat dinding tepi kanan layar
          if (target.x1 >= screenWidth - CatConfig.screenWallMargin &&
              from.x1 >= screenWidth - CatConfig.screenClimbNearLimit &&
              from.top > target.top + CatConfig.climbMinOverlapHeight) {
            out.add(
              CatEdge(
                to: target,
                kind: CatEdgeKind.climb,
                ax: screenWidth - CatConfig.screenClimbStandXBase * scale,
                wx: screenWidth - CatConfig.screenClimbXBase * scale,
                dir: 1,
                cost:
                    CatConfig.climbCostBase + dy / CatConfig.climbCostDyDiv,
              ),
            );
          }
        }
      }
    }
    return out;
  }

  /// Mengembalikan sisi pertama dari rute Dijkstra terpendek [start] -> [goal],
  /// atau `null` jika tidak ada rute.
  static CatEdge? planNextEdge({
    required CatPlatform start,
    required CatPlatform goal,
    required List<CatPlatform> surfaces,
    required double scale,
    required double screenWidth,
  }) {
    if (start.id == goal.id) return null;

    final byId = <String, CatPlatform>{
      for (final s in surfaces) s.id: s,
    };
    final dist = <String, double>{start.id: 0.0};
    final prev = <String, ({CatEdge edge, String fromId})>{};
    final queue = <String>[start.id];
    final done = <String>{};

    while (queue.isNotEmpty) {
      queue.sort((a, b) => dist[a]!.compareTo(dist[b]!));
      final uId = queue.removeAt(0);
      if (!done.add(uId)) continue;
      if (uId == goal.id) break;

      final u = byId[uId];
      if (u == null) continue;

      for (final e in edges(
        from: u,
        surfaces: surfaces,
        scale: scale,
        screenWidth: screenWidth,
      )) {
        final nd = dist[uId]! + e.cost;
        if (nd < (dist[e.to.id] ?? double.infinity)) {
          dist[e.to.id] = nd;
          prev[e.to.id] = (edge: e, fromId: uId);
          queue.add(e.to.id);
        }
      }
    }

    if (!prev.containsKey(goal.id)) return null;

    var curId = goal.id;
    CatEdge? firstEdge;
    int guard = 0;
    while (curId != start.id && guard++ < 64) {
      final p = prev[curId];
      if (p == null) return null;
      firstEdge = p.edge;
      curId = p.fromId;
    }
    return firstEdge;
  }
}
