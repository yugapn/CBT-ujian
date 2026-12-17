import 'dart:async';

import 'package:flutter/foundation.dart';

/// Timer hitung mundur berbasis `Stopwatch` monotonic.
/// Tahan terhadap manipulasi jam perangkat karena hanya menghitung selisih
/// waktu yang benar-benar berjalan sejak sinkronisasi terakhir dari server.
class ExamTimerController {
  ExamTimerController({
    required Duration initialRemaining,
    this.onExpired,
    Stopwatch? stopwatch,
  }) : _stopwatch = stopwatch ?? Stopwatch(),
       _baseRemaining = initialRemaining.isNegative
           ? Duration.zero
           : initialRemaining,
       remaining = ValueNotifier<Duration>(
         initialRemaining.isNegative ? Duration.zero : initialRemaining,
       );

  final Stopwatch _stopwatch;
  final VoidCallback? onExpired;

  /// Dengarkan lewat `ValueListenableBuilder` agar hanya teks timer yang rebuild.
  final ValueNotifier<Duration> remaining;

  Duration _baseRemaining;
  Timer? _ticker;
  bool _expiredFired = false;

  void start() {
    if (_stopwatch.isRunning) return;
    _stopwatch.start();
    _syncValue();
    _ticker?.cancel();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) => _syncValue());
  }

  /// Selaraskan ulang sisa waktu ketika mendapat `serverNow` terbaru.
  void resyncFromServer({
    required DateTime serverNow,
    required DateTime serverDeadline,
  }) {
    final diff = serverDeadline.difference(serverNow);
    _baseRemaining = diff.isNegative ? Duration.zero : diff;
    _stopwatch.reset();
    if (_ticker != null) {
      _stopwatch.start();
    }
    _expiredFired = false;
    _syncValue();
  }

  void _syncValue() {
    final next = _baseRemaining - _stopwatch.elapsed;
    if (next <= Duration.zero) {
      remaining.value = Duration.zero;
      _ticker?.cancel();
      _stopwatch.stop();
      if (!_expiredFired) {
        _expiredFired = true;
        onExpired?.call();
      }
      return;
    }
    remaining.value = next;
  }

  static String format(Duration d) {
    final clamped = d.isNegative ? Duration.zero : d;
    final hours = clamped.inHours;
    final minutes = clamped.inMinutes.remainder(60).toString().padLeft(2, '0');
    final seconds = clamped.inSeconds.remainder(60).toString().padLeft(2, '0');
    if (hours > 0) {
      return '${hours.toString().padLeft(2, '0')}:$minutes:$seconds';
    }
    return '$minutes:$seconds';
  }

  void dispose() {
    _ticker?.cancel();
    _stopwatch.stop();
    remaining.dispose();
  }
}
