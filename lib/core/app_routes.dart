/// Daftar alamat halaman (route) terpusat.
/// Untuk pindah ke halaman milik anggota lain, selalu gunakan konstanta ini
/// agar tidak perlu saling mengedit file fitur lain.
class AppRoutes {
  const AppRoutes._();

  static const String login = '/';
  static const String examList = '/exams';
  static const String examRoom = '/exam-room';
  static const String adminMonitor = '/admin/monitor';
  static const String adminQuestions = '/admin/questions';
}
