import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Bridge keamanan native Android (`F-071`–`F-075`):
/// - Screen pinning (`startLockTask` / `stopLockTask`)
/// - Blokir screenshot & rekam layar (`FLAG_SECURE`)
/// - Blokir jendela mengambang (`setHideOverlayWindows` pada Android 12+)
/// - Cek status lock task & split screen (`isInMultiWindowMode`)
///
/// Pada Web/iOS/desktop/test, seluruh metode aman menjadi no-op tanpa crash.
class ExamSecurityService {
  ExamSecurityService._();

  static final ExamSecurityService instance = ExamSecurityService._();

  static const MethodChannel _channel =
      MethodChannel('id.saksiujian/exam_security');

  bool get _isAndroid =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  Future<void> enableExamProtection() async {
    if (!_isAndroid) return;
    try {
      await _channel.invokeMethod<void>('enableSecureScreen');
    } catch (_) {}
  }

  Future<void> disableExamProtection() async {
    if (!_isAndroid) return;
    try {
      await _channel.invokeMethod<void>('disableSecureScreen');
    } catch (_) {}
  }

  Future<bool> startScreenPinning() async {
    if (!_isAndroid) return true;
    try {
      final result = await _channel.invokeMethod<bool>('startLockTask');
      return result ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<void> stopScreenPinning() async {
    if (!_isAndroid) return;
    try {
      await _channel.invokeMethod<void>('stopLockTask');
    } catch (_) {}
  }

  Future<bool> isInLockTaskMode() async {
    if (!_isAndroid) return true;
    try {
      final result = await _channel.invokeMethod<bool>('isInLockTaskMode');
      return result ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> isInMultiWindowMode() async {
    if (!_isAndroid) return false;
    try {
      final result = await _channel.invokeMethod<bool>('isInMultiWindowMode');
      return result ?? false;
    } catch (_) {
      return false;
    }
  }

  /// F-076: Bunyikan sirene keras di jalur `STREAM_ALARM` pada volume maksimal
  /// (tetap berbunyi walau HP mode senyap/getar).
  Future<void> startViolationAlarm() async {
    if (!_isAndroid) return;
    try {
      await _channel.invokeMethod<void>('startViolationAlarm');
    } catch (_) {}
  }

  /// Hentikan sirene pelanggaran saat siswa kembali ke layar ujian / sesi selesai.
  Future<void> stopViolationAlarm() async {
    if (!_isAndroid) return;
    try {
      await _channel.invokeMethod<void>('stopViolationAlarm');
    } catch (_) {}
  }
}
