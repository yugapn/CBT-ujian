import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Preferensi aplikasi lokal SaksiUjian (disimpan via shared_preferences).
/// Toggle maskot kucing tetap menggunakan [MascotSettings.instance] agar
/// selalu sinkron antara Drawer dan halaman Pengaturan.
class AppSettings extends ChangeNotifier {
  AppSettings._();

  static final AppSettings instance = AppSettings._();

  static const String _keyLargeExamText = 'settings_large_exam_text';
  static const String _keyHapticEnabled = 'settings_haptic_enabled';

  bool _loaded = false;
  bool get loaded => _loaded;

  bool _largeExamText = false;
  bool get largeExamText => _largeExamText;

  bool _hapticEnabled = true;
  bool get hapticEnabled => _hapticEnabled;

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _largeExamText = prefs.getBool(_keyLargeExamText) ?? false;
      _hapticEnabled = prefs.getBool(_keyHapticEnabled) ?? true;
    } catch (_) {
      // Abaikan jika plugin belum tersedia (mis. di unit test).
    }
    _loaded = true;
    notifyListeners();
  }

  Future<void> setLargeExamText(bool value) async {
    if (_largeExamText == value) return;
    _largeExamText = value;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyLargeExamText, value);
    } catch (_) {}
  }

  Future<void> setHapticEnabled(bool value) async {
    if (_hapticEnabled == value) return;
    _hapticEnabled = value;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_keyHapticEnabled, value);
    } catch (_) {}
  }
}
