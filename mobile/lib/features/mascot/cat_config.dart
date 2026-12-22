import 'package:flutter/material.dart';

/// Seluruh konstanta angka, fisika, navigasi, dan warna maskot kucing hitam
/// SaksiUjian yang di-port dari prototipe `kucing-rintangan.html`.
class CatConfig {
  CatConfig._();

  // --- Skala ---
  static const double baseWidth = 390.0;
  static const double scaleFactor = 0.62;
  static const double minScale = 0.50;
  static const double maxScale = 0.72;

  static double computeScale(double screenWidth) {
    return (screenWidth / baseWidth * scaleFactor).clamp(minScale, maxScale);
  }

  // --- Palet warna prosedural (sesuai referensi) ---
  static const Color bodyColor = Color(0xFF101B2E);
  static const Color farLegColor = Color(0xFF0A1322);
  static const Color rimColor = Color(0xFF3B5A86);
  static const Color eyeColor = Color(0xFFD4FF5C);
  static const Color noseColor = Color(0xFFE58AA0);
  static const Color earInnerColor = Color(0xFF5A2C42);
  static const Color mouthColor = Color(0xFF7C8FAB);
  static const Color whiskerColor = Color(0xFF9FB3CF);
  static const Color heartColor = Color(0xFFFF5D7A);
  static const Color ringColor = Color(0xFF81B4B5);

  static const double rimWidth = 1.5;

  // --- Loop & fisika ---
  static const double maxDt = 0.05;
  static const double gravityBase = 1500.0; // dikali skala s
  static const double walkSpeedBase = 90.0; // px/dtk * s
  static const double runSpeedBase = 190.0; // px/dtk * s (tujuan > 200px)
  static const double runDistanceThreshold = 200.0;
  static const double climbSpeedBase = 70.0; // px/dtk * s
  static const double jumpApexPaddingBase = 34.0; // min(y, T.top) - 34*s
  static const double pullDuration = 0.5;
  static const double pullArcHeightBase = 18.0;
  static const double splatFallThresholdBase = 240.0;
  static const double splatDuration = 1.3;
  static const double lightSquashThreshold = 40.0;
  static const double climbTopOffsetBase = 92.0;
  static const double climbWallOffsetBase = 17.0;
  static const double screenWallMargin = 30.0;
  static const double screenClimbXBase = 26.0;
  static const double screenClimbStandXBase = 43.0;
  static const double screenClimbNearLimit = 60.0;
  static const double dropVx = 45.0;
  static const double walkOffVx = 40.0;
  static const double slipBaseRatePerSec = 0.025;
  static const double slipRampDivisor = 8.0;
  static const double hangChance = 0.40;
  static const double hangMinSec = 1.6;
  static const double hangMaxSec = 3.0;
  static const double hangFallChance = 0.20;

  // --- Permukaan & navigasi ---
  static const double minSurfaceWidth = 50.0;
  static const double surfaceEdgePaddingBase = 24.0;
  static const double dropOverlapMin = 10.0;
  static const double dropCost = 1.5;
  static const double jumpDownMaxGapBase = 260.0;
  static const double jumpDownCost = 2.0;
  static const double jumpUpMaxDyBase = 165.0;
  static const double jumpUpMaxGapBase = 230.0;
  static const double jumpUpCostBase = 2.0;
  static const double jumpUpCostDyDiv = 100.0;
  static const double climbMinOverlapHeight = 36.0;
  static const double climbMaxHorizontalReach = 30.0;
  static const double climbCostBase = 3.0;
  static const double climbCostDyDiv = 80.0;
  static const int maxRouteSteps = 12;

  // --- Squash & stretch / pose lerp / siklus gerak ---
  static const double poseLerpRate = 7.0;
  static const double airPoseLerpRate = 14.0;
  static const double walkAmpDeg = 26.0;
  static const double runAmpDeg = 34.0;
  static const double climbAmpDeg = 15.0;
  static const double ampLerpRate = 8.0;
  static const double walkPhaseRate = 9.0;
  static const double runPhaseRate = 14.0;
  static const double climbPhaseRate = 4.0;
  static const double squashDecayBase = 0.02; // pow(0.02, dt)
  static const double squashScaleXFactor = 0.16;
  static const double squashScaleYFactor = 0.22;
  static const double minFloorHeight = 62.0;

  // --- Hitbox elus (pat) ---
  static const double patHitHalfWBase = 58.0;
  static const double patHitCenterYBase = 48.0;
  static const double patHitHalfHBase = 56.0;
  static const double patHeartInterval = 0.35;
  static const double patReleaseSitSec = 1.8;
  static const double patQuickTapSec = 1.4;
  static const double patBubbleChancePerSec = 0.5;
  static const double sleepMinSec = 3.5;
  static const double sleepMaxSec = 5.5;

  // --- Durasi blink / bubble / efek ---
  static const double blinkMinSec = 3.0;
  static const double blinkRangeSec = 3.0;
  static const double blinkDurationSec = 0.13;
  static const double heartDurationSec = 1.3;
  static const double ringDurationSec = 0.6;
  static const double defaultBubbleSec = 1.8;

  // --- Tail ---
  static const int tailSegments = 7;

  // --- Daftar ucapan bahasa kucing (tanpa bahasa manusia) ---
  static const List<String> wanderBubbles = ['meow~', 'mrrp?', 'mew'];
  static const List<String> fallBubbles = ['waaa!', 'nyaw!!', 'mreow!!'];
  static const List<String> splatBubbles = ['mew…', 'x_x', 'nyaw…'];
  static const List<String> hangBubbles = ['meeeow~', 'mrrp…', 'hnnng'];
  static const List<String> patBubbles = ['prrrr~ ♥', 'purr purr~', 'prrr...'];

  // --- Preference key ---
  static const String prefEnabledKey = 'mascot_cat_enabled';
}
