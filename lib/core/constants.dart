/// Konstanta bersama untuk seluruh fitur CBT.
/// File ini dikunci bersama sejak Hari 1 agar nama koleksi Firestore
/// dan aturan sistem selalu seragam antar anggota tim.
class AppConstants {
  const AppConstants._();

  static const String appName = 'CBT PKL';

  // Nama koleksi Cloud Firestore
  static const String colUsers = 'users';
  static const String colExams = 'exams';
  static const String colQuestions = 'questions';
  static const String colAnswerKeys = 'answer_keys';
  static const String colSessions = 'sessions';
  static const String colAnswers = 'answers';
  static const String colViolations = 'violations';

  // Aturan anti-cheat & ujian
  static const int defaultMaxViolations = 3;
  static const int warningViolationThreshold = 2;
  static const int violationDebounceMs = 400;
  static const int serverDeadlineGraceSeconds = 30;
  static const int examTokenLength = 6;

  // Alfabet token tanpa karakter ambigu (O, 0, I, 1)
  static const String tokenAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  // Nama channel komunikasi native Kotlin/Swift <-> Flutter
  static const String antiCheatMethodChannel = 'id.pkl.cbt/anti_cheat';
  static const String antiCheatEventChannel = 'id.pkl.cbt/anti_cheat_events';

  // Role pengguna
  static const String roleStudent = 'student';
  static const String roleAdmin = 'admin';

  // Status ujian
  static const String examDraft = 'draft';
  static const String examActive = 'active';
  static const String examClosed = 'closed';

  // Status sesi peserta
  static const String sessionInProgress = 'in_progress';
  static const String sessionWarning = 'warning';
  static const String sessionLocked = 'locked';
  static const String sessionSubmitted = 'submitted';
  static const String sessionForceSubmitted = 'force_submitted';

  // Jenis pelanggaran anti-cheat
  static const String violationAppBackground = 'app_background';
  static const String violationSplitScreen = 'split_screen';
  static const String violationFloatingWindow = 'floating_window';
  static const String violationTabSwitch = 'tab_switch';
  static const String violationFullscreenExit = 'fullscreen_exit';
  static const String violationScreenCapture = 'screen_capture';
  static const String violationSessionConflict = 'session_conflict';

  static String sessionIdFor(String examId, String userId) =>
      '${examId}_$userId';

  static String answerIdFor(String sessionId, String questionId) =>
      '${sessionId}_$questionId';
}
