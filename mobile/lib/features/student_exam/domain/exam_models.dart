/// Status siswa selama siklus ujian (F-004, F-058..F-079).
enum StudentExamStatus {
  idle,
  present, // Hadir (setelah scan QR pengawas masuk ruangan)
  working, // Mengerjakan
  locked, // Terkunci (pelanggaran mencapai batas)
  disconnected, // Terputus (> 60 detik tanpa heartbeat)
  waitingScan, // Menunggu scan serah jawaban
  finished, // Selesai (final)
}

/// Jenis warna indikator simpan jawaban (F-061).
enum AnswerSaveStatus {
  synced, // Hijau: tersimpan di server
  localOnly, // Kuning: tersimpan di HP (antrean offline)
  failed, // Merah: gagal simpan
}

/// Aksi hasil validasi QR pengawas dari server (F-080).
enum ProctorQrAction {
  checkIn, // Masuk ruangan (F-058)
  allowStart, // Izin mulai mapel berikutnya (F-070)
  submit, // Serah jawaban akhir (F-068)
}

class StudentProfile {
  const StudentProfile({
    required this.id,
    required this.nis,
    required this.name,
    required this.className,
    required this.email,
  });

  final String id;
  final String nis;
  final String name;
  final String className;
  final String email;
}

class ExamScheduleItem {
  const ExamScheduleItem({
    required this.id,
    required this.examName,
    required this.date,
    required this.period,
    required this.startTime,
    required this.endTime,
    required this.subjectName,
    required this.subjectShort,
    required this.roomCode,
    required this.roomName,
  });

  final String id;
  final String examName;
  final DateTime date;
  final int period;
  final DateTime startTime;
  final DateTime endTime;
  final String subjectName;
  final String subjectShort;
  final String roomCode;
  final String roomName;

  String get timeRangeLabel {
    String fmt(DateTime t) =>
        '${t.hour.toString().padLeft(2, '0')}.${t.minute.toString().padLeft(2, '0')}';
    return '${fmt(startTime)} – ${fmt(endTime)}';
  }
}

class BlueprintRow {
  const BlueprintRow({
    required this.material,
    required this.indicator,
    required this.questionCount,
  });

  final String material;
  final String indicator;
  final int questionCount;
}

class ExamBlueprint {
  const ExamBlueprint({
    required this.id,
    required this.examName,
    required this.subjectName,
    required this.className,
    required this.teacherName,
    required this.rows,
  });

  final String id;
  final String examName;
  final String subjectName;
  final String className;
  final String teacherName;
  final List<BlueprintRow> rows;

  int get totalQuestions =>
      rows.fold<int>(0, (sum, row) => sum + row.questionCount);
}

class ExamResultItem {
  const ExamResultItem({
    required this.id,
    required this.examName,
    required this.subjectName,
    required this.published,
    this.score,
    this.correctCount,
    this.totalQuestions,
  });

  final String id;
  final String examName;
  final String subjectName;
  final bool published;
  final double? score;
  final int? correctCount;
  final int? totalQuestions;
}

class ExamOption {
  const ExamOption({
    required this.id,
    required this.label,
    required this.text,
    this.imageUrl,
  });

  final String id;
  final String label;
  final String text;
  final String? imageUrl;
}

/// Soal yang dikirim ke HP siswa — TIDAK pernah mengandung kunci jawaban (F-036).
class ExamQuestion {
  const ExamQuestion({
    required this.id,
    required this.number,
    required this.text,
    required this.options,
    this.imageUrl,
  });

  final String id;
  final int number;
  final String text;
  final String? imageUrl;
  final List<ExamOption> options;
}

class ExamAttemptSession {
  const ExamAttemptSession({
    required this.attemptId,
    required this.schedule,
    required this.serverNow,
    required this.endTimeServer,
    required this.violationLimit,
    required this.questions,
    this.initialViolationCount = 0,
    this.hasNextSubjectToday = false,
    this.nextSubjectName,
  });

  final String attemptId;
  final ExamScheduleItem schedule;
  final DateTime serverNow;
  final DateTime endTimeServer;
  final int violationLimit;
  final List<ExamQuestion> questions;
  final int initialViolationCount;
  final bool hasNextSubjectToday;
  final String? nextSubjectName;
}

class QrValidationResult {
  const QrValidationResult({
    required this.ok,
    required this.message,
    this.action,
    this.roomCode,
    this.roomName,
    this.examName,
    this.schedule,
  });

  final bool ok;
  final String message;
  final ProctorQrAction? action;
  final String? roomCode;
  final String? roomName;
  final String? examName;
  final ExamScheduleItem? schedule;
}

class ViolationReportResult {
  const ViolationReportResult({
    required this.violationCount,
    required this.violationLimit,
    required this.isLocked,
  });

  final int violationCount;
  final int violationLimit;
  final bool isLocked;
}
