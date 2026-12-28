import 'package:shared_preferences/shared_preferences.dart';

/// Menyimpan peran sesi lokal (mode pratinjau/mock) agar saat aplikasi ditutup
/// lalu dibuka lagi, pengguna tidak perlu masuk ulang kecuali sudah Log Out.
/// Untuk akun Supabase asli, `Supabase.instance.client.auth.currentSession`
/// sudah tersimpan otomatis oleh SDK.
class AuthSessionStore {
  AuthSessionStore._();

  static const String _keyRole = 'saksiujian_saved_role';

  static Future<void> saveRole(String role) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_keyRole, role);
    } catch (_) {}
  }

  static Future<String?> loadRole() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return prefs.getString(_keyRole);
    } catch (_) {
      return null;
    }
  }

  static Future<void> clear() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_keyRole);
    } catch (_) {}
  }
}
