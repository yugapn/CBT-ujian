import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'cat_config.dart';

/// Pengaturan global nyala/mati maskot kucing hitam yang disimpan di
/// `shared_preferences`.
class MascotSettings extends ChangeNotifier {
  MascotSettings._();

  static final MascotSettings instance = MascotSettings._();

  bool _enabled = true;
  bool _loaded = false;

  bool get enabled => _enabled;
  bool get loaded => _loaded;

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getBool(CatConfig.prefEnabledKey);
      if (saved != null) {
        _enabled = saved;
      }
    } catch (_) {
      // Abaikan jika platform storage tidak tersedia (mis. sebagian unit test).
    }
    _loaded = true;
    notifyListeners();
  }

  Future<void> setEnabled(bool value) async {
    if (_enabled == value) return;
    _enabled = value;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(CatConfig.prefEnabledKey, value);
    } catch (_) {
      // Abaikan error penyimpanan pada lingkungan test.
    }
  }
}
