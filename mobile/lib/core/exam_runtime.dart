import 'dart:async';
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

/// Penghitung waktu berbasis selisih jam server (`F-063`) agar countdown kebal
/// terhadap manipulasi jam perangkat.
class ServerClock {
  ServerClock({DateTime? serverNow, DateTime? deviceNow})
      : _offset = (serverNow ?? DateTime.now())
            .difference(deviceNow ?? DateTime.now());

  Duration _offset;

  Duration get offset => _offset;

  void syncWithServer(DateTime serverNow, {DateTime? deviceNow}) {
    _offset = serverNow.difference(deviceNow ?? DateTime.now());
  }

  DateTime now() => DateTime.now().add(_offset);

  Duration remainingUntil(DateTime endTimeServer) {
    final diff = endTimeServer.difference(now());
    return diff.isNegative ? Duration.zero : diff;
  }
}

/// Antrean lokal jawaban & log pelanggaran (`F-064`, `F-077`, `F-079`) yang
/// bertahan saat aplikasi ditutup / offline.
class ExamLocalStore {
  ExamLocalStore._();

  static final ExamLocalStore instance = ExamLocalStore._();

  static const _answersPrefix = 'exam_answers_';
  static const _pendingAnswersPrefix = 'exam_pending_answers_';
  static const _pendingViolationsPrefix = 'exam_pending_violations_';
  static const _lockedKey = 'exam_locked_state_v1';
  static const _deviceIdKey = 'saksiujian_device_id_v1';

  /// Ambil atau buat ID perangkat persisten untuk `ikat_perangkat` (`F-005`).
  Future<String> getOrCreateDeviceId() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final existing = prefs.getString(_deviceIdKey);
      if (existing != null && existing.isNotEmpty) return existing;
      final generated = 'dev_${DateTime.now().microsecondsSinceEpoch}';
      await prefs.setString(_deviceIdKey, generated);
      return generated;
    } catch (_) {
      return 'dev_fallback';
    }
  }

  Future<void> saveAnswer({
    required String attemptId,
    required String questionId,
    required String? optionId,
    required bool doubtful,
    required bool synced,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final key = '$_answersPrefix$attemptId';
      final map = _decodeMap(prefs.getString(key));
      map[questionId] = {
        'option_id': optionId,
        'doubtful': doubtful,
        'updated_at': DateTime.now().toIso8601String(),
      };
      await prefs.setString(key, jsonEncode(map));

      final pendingKey = '$_pendingAnswersPrefix$attemptId';
      final pending = _decodeMap(prefs.getString(pendingKey));
      if (synced) {
        pending.remove(questionId);
      } else {
        pending[questionId] = map[questionId];
      }
      await prefs.setString(pendingKey, jsonEncode(pending));
    } catch (_) {
      // Abaikan kegagalan storage pada lingkungan test tanpa channel.
    }
  }

  Future<Map<String, dynamic>> loadPendingAnswers(String attemptId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return _decodeMap(prefs.getString('$_pendingAnswersPrefix$attemptId'));
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  Future<void> clearPendingAnswers(String attemptId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('$_pendingAnswersPrefix$attemptId');
    } catch (_) {}
  }

  Future<void> queueViolation({
    required String attemptId,
    required Map<String, dynamic> payload,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final key = '$_pendingViolationsPrefix$attemptId';
      final raw = prefs.getString(key);
      final list = raw == null
          ? <dynamic>[]
          : (jsonDecode(raw) as List<dynamic>);
      list.add(payload);
      await prefs.setString(key, jsonEncode(list));
    } catch (_) {}
  }

  Future<List<Map<String, dynamic>>> loadPendingViolations(
    String attemptId,
  ) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString('$_pendingViolationsPrefix$attemptId');
      if (raw == null) return <Map<String, dynamic>>[];
      return (jsonDecode(raw) as List<dynamic>)
          .cast<Map<String, dynamic>>();
    } catch (_) {
      return <Map<String, dynamic>>[];
    }
  }

  Future<void> clearPendingViolations(String attemptId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove('$_pendingViolationsPrefix$attemptId');
    } catch (_) {}
  }

  static const String _historyKey = 'exam_violation_history_v1';

  /// Simpan catatan pelanggaran permanen untuk ditampilkan di `Riwayat Pelanggaran`
  /// siswa dan layar `ExamLockedScreen` (terpisah dari antrean sync server).
  Future<void> recordViolationHistory(Map<String, dynamic> entry) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_historyKey);
      final list = raw == null
          ? <dynamic>[]
          : (jsonDecode(raw) as List<dynamic>);
      list.insert(0, entry); // Terbaru di paling atas
      await prefs.setString(_historyKey, jsonEncode(list));
    } catch (_) {}
  }

  Future<List<Map<String, dynamic>>> loadViolationHistory({
    String? subjectName,
  }) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_historyKey);
      if (raw == null) return <Map<String, dynamic>>[];
      final items = (jsonDecode(raw) as List<dynamic>)
          .map((e) => Map<String, dynamic>.from(e as Map))
          .toList();
      if (subjectName == null || subjectName.isEmpty) return items;
      return items
          .where((e) => e['subject_name'] == subjectName)
          .toList();
    } catch (_) {
      return <Map<String, dynamic>>[];
    }
  }

  /// Simpan status `Terkunci` secara lokal (`F-079`).
  Future<void> saveLockState(Map<String, dynamic>? lockData) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      if (lockData == null) {
        await prefs.remove(_lockedKey);
      } else {
        await prefs.setString(_lockedKey, jsonEncode(lockData));
      }
    } catch (_) {}
  }

  Future<Map<String, dynamic>?> loadLockState() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_lockedKey);
      if (raw == null) return null;
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return null;
    }
  }

  Map<String, dynamic> _decodeMap(String? raw) {
    if (raw == null || raw.isEmpty) return <String, dynamic>{};
    try {
      return Map<String, dynamic>.from(jsonDecode(raw) as Map);
    } catch (_) {
      return <String, dynamic>{};
    }
  }
}
