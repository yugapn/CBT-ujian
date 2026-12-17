import 'package:flutter/foundation.dart';

import '../../core/constants.dart';

/// Hasil pemrosesan 1 kejadian pelanggaran oleh [ViolationController].
class ViolationDecision {
  const ViolationDecision({
    required this.accepted,
    required this.count,
    required this.sessionStatus,
    this.type,
    this.note = '',
  });

  final bool accepted;
  final int count;
  final String sessionStatus;
  final String? type;
  final String note;

  bool get isWarning => sessionStatus == AppConstants.sessionWarning;
  bool get isLocked => sessionStatus == AppConstants.sessionLocked;
}

/// Mesin status pelanggaran bertingkat (1 -> peringatan, 2 -> warning/kuning,
/// 3 -> locked/auto-lock) dengan debounce agar 1x keluar aplikasi tidak
/// tercatat ganda oleh event OS yang berdekatan (`onPause` + `onFocusChanged`).
class ViolationController {
  ViolationController({
    this.maxViolations = AppConstants.defaultMaxViolations,
    this.warningThreshold = AppConstants.warningViolationThreshold,
    this.debounceMs = AppConstants.violationDebounceMs,
    int initialCount = 0,
    String initialStatus = AppConstants.sessionInProgress,
    DateTime Function()? clock,
  }) : _count = initialCount,
       _status = initialStatus,
       _clock = clock ?? DateTime.now;

  final int maxViolations;
  final int warningThreshold;
  final int debounceMs;
  final DateTime Function() _clock;

  int _count;
  String _status;
  DateTime? _lastEventAt;

  int get count => _count;
  String get status => _status;
  bool get isLocked => _status == AppConstants.sessionLocked;

  final ValueNotifier<int> countNotifier = ValueNotifier<int>(0);
  final ValueNotifier<String> statusNotifier = ValueNotifier<String>(
    AppConstants.sessionInProgress,
  );

  /// Mencatat 1 kejadian pelanggaran. Mengembalikan `accepted: false` jika
  /// masih di dalam jendela debounce atau sesi sudah terkunci/selesai.
  ViolationDecision record(String type, {String note = ''}) {
    if (_status == AppConstants.sessionLocked ||
        _status == AppConstants.sessionSubmitted ||
        _status == AppConstants.sessionForceSubmitted) {
      return ViolationDecision(
        accepted: false,
        count: _count,
        sessionStatus: _status,
      );
    }

    final now = _clock();
    if (_lastEventAt != null &&
        now.difference(_lastEventAt!).inMilliseconds < debounceMs) {
      return ViolationDecision(
        accepted: false,
        count: _count,
        sessionStatus: _status,
      );
    }

    _lastEventAt = now;
    _count += 1;

    if (_count >= maxViolations) {
      _status = AppConstants.sessionLocked;
    } else if (_count >= warningThreshold) {
      _status = AppConstants.sessionWarning;
    } else {
      _status = AppConstants.sessionInProgress;
    }

    countNotifier.value = _count;
    statusNotifier.value = _status;

    return ViolationDecision(
      accepted: true,
      count: _count,
      sessionStatus: _status,
      type: type,
      note: note,
    );
  }

  /// Sinkronisasi ulang dari admin (`Unlock` / `Force Submit` lewat Firestore stream).
  void syncFromServer({required int count, required String status}) {
    _count = count;
    _status = status;
    countNotifier.value = _count;
    statusNotifier.value = _status;
  }

  void dispose() {
    countNotifier.dispose();
    statusNotifier.dispose();
  }
}
