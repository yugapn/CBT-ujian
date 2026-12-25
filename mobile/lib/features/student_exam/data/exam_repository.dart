import '../domain/exam_models.dart';

/// Kontrak repository untuk Aplikasi Siswa (`F-052`–`F-080`).
/// Implementasi mock dipakai sebelum skema/RPC Supabase diterima;
/// nanti cukup ganti ke `SupabaseExamRepository` tanpa mengubah UI.
abstract class StudentExamRepository {
  StudentProfile get currentStudent;

  Future<List<ExamScheduleItem>> getSchedules();
  Future<List<ExamBlueprint>> getPublishedBlueprints();
  Future<List<ExamResultItem>> getResults();

  /// F-057: Validasi QR kartu ujian siswa di server.
  Future<QrValidationResult> validateExamCard(String qrToken);

  /// F-058, F-068, F-070, F-080: Validasi QR pengawas di server.
  Future<QrValidationResult> validateProctorQr({
    required String qrToken,
    required StudentExamStatus currentStatus,
  });

  /// F-059, F-060: Ambil mapel aktif & jam server untuk Form Ujian.
  Future<({ExamScheduleItem? schedule, DateTime serverNow})>
      getActiveScheduleForForm();

  /// F-062, F-063: Mulai ujian & terima soal teracak (tanpa kunci).
  Future<ExamAttemptSession> startAttempt(ExamScheduleItem schedule);

  /// F-064: Simpan jawaban otomatis (idempoten).
  Future<bool> upsertAnswer({
    required String attemptId,
    required String questionId,
    required String? optionId,
    required bool doubtful,
  });

  /// F-065: Ping tanda hidup (~60 detik).
  Future<void> sendHeartbeat(String attemptId);

  /// F-077, F-079: Laporkan pelanggaran ke server.
  Future<ViolationReportResult> reportViolation({
    required String attemptId,
    required String kind,
    required int durationOutsideMs,
  });

  /// F-066, F-067: Bekukan jawaban & masuk status Menunggu Scan.
  Future<void> requestFinish(String attemptId);

  /// F-069: Finalisasi otomatis saat waktu habis sebelum scan serah jawaban.
  Future<void> autoFinalizeTimeout(String attemptId);
}
