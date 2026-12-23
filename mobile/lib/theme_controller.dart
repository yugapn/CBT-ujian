import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

class ThemeController {
  static const _prefKey = 'saksiujian_theme_mode';
  static final ValueNotifier<ThemeMode> modeNotifier = ValueNotifier(ThemeMode.light);

  static Future<void> loadSavedMode() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_prefKey);
    if (saved == 'night') {
      modeNotifier.value = ThemeMode.dark;
    } else if (saved == 'light') {
      modeNotifier.value = ThemeMode.light;
    }
  }

  static Future<void> setNightMode(bool isNight) async {
    final nextMode = isNight ? ThemeMode.dark : ThemeMode.light;
    modeNotifier.value = nextMode;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefKey, isNight ? 'night' : 'light');
  }

  static Future<void> toggle() async {
    final currentlyNight = modeNotifier.value == ThemeMode.dark;
    await setNightMode(!currentlyNight);
  }
}