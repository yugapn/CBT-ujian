import 'dart:math';
import '../domain/exam_models.dart';
import 'exam_repository.dart';

/// Implementasi mock untuk pengembangan & pengujian penuh seluruh alur
/// `F-052`–`F-080` sambil menunggu skema & RPC Supabase dari tim backend.
class MockStudentExamRepository implements StudentExamRepository {
  MockStudentExamRepository({
    this.simulateOffline = false,
    this.simulateUpcomingExam = false,
  });

  /// Ubah ke true untuk mencoba indikator kuning (offline queue) / merah.
  bool simulateOffline;

  /// Ubah ke true untuk mencoba pesan "Mapel X mulai pukul HH.MM".
  bool simulateUpcomingExam;

  int _violationCount = 0;
  static const int _violationLimit = 3;

  @override
  StudentProfile get currentStudent => const StudentProfile(
        id: 'stu-001',
        nis: '202401045',
        name: 'Budi Santoso',
        className: 'XII RPL 1',
        email: 'budi.santoso12@smk.belajar.id',
      );

  DateTime _mondayOf(DateTime d) {
    final normalized = DateTime(d.year, d.month, d.day);
    return normalized.subtract(Duration(days: normalized.weekday - 1));
  }

  @override
  Future<List<ExamScheduleItem>> getSchedules() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final mon = _mondayOf(today);

    DateTime at(DateTime day, int h, int m) =>
        DateTime(day.year, day.month, day.day, h, m);

    final startActive = simulateUpcomingExam
        ? now.add(const Duration(minutes: 25))
        : now.subtract(const Duration(minutes: 10));
    final endActive = startActive.add(const Duration(minutes: 90));

    return [
      ExamScheduleItem(
        id: 'sch-1',
        examName: 'ASAJ Ganjil 2026',
        date: today,
        period: 1,
        startTime: startActive,
        endTime: endActive,
        subjectName: 'Matematika',
        subjectShort: 'MTK',
        roomCode: 'R-04',
        roomName: 'Lab RPL 1',
      ),
      ExamScheduleItem(
        id: 'sch-2',
        examName: 'ASAJ Ganjil 2026',
        date: today,
        period: 2,
        startTime: endActive.add(const Duration(minutes: 10)),
        endTime: endActive.add(const Duration(minutes: 85)),
        subjectName: 'Bahasa Indonesia',
        subjectShort: 'BIND',
        roomCode: 'R-04',
        roomName: 'Lab RPL 1',
      ),
      ExamScheduleItem(
        id: 'sch-3',
        examName: 'ASAJ Ganjil 2026',
        date: mon.add(const Duration(days: 1)),
        period: 1,
        startTime: at(mon.add(const Duration(days: 1)), 7, 30),
        endTime: at(mon.add(const Duration(days: 1)), 9, 0),
        subjectName: 'Pemrograman Web & Perangkat Bergerak',
        subjectShort: 'PWPB',
        roomCode: 'R-04',
        roomName: 'Lab RPL 1',
      ),
      ExamScheduleItem(
        id: 'sch-4',
        examName: 'ASAJ Ganjil 2026',
        date: mon.add(const Duration(days: 3)),
        period: 1,
        startTime: at(mon.add(const Duration(days: 3)), 8, 0),
        endTime: at(mon.add(const Duration(days: 3)), 9, 30),
        subjectName: 'Basis Data',
        subjectShort: 'BD',
        roomCode: 'R-04',
        roomName: 'Lab RPL 1',
      ),
    ];
  }

  @override
  Future<List<ExamBlueprint>> getPublishedBlueprints() async {
    return const [
      ExamBlueprint(
        id: 'bp-1',
        examName: 'ASAJ Ganjil 2026',
        subjectName: 'Matematika',
        className: 'XII RPL 1',
        teacherName: 'Ibu Siti Rahma',
        rows: [
          BlueprintRow(
            material: 'Aljabar & Matriks',
            indicator: 'Menentukan determinan dan invers matriks ordo 2×2.',
            questionCount: 3,
          ),
          BlueprintRow(
            material: 'Trigonometri',
            indicator: 'Menyelesaikan perbandingan sudut istimewa.',
            questionCount: 2,
          ),
        ],
      ),
      ExamBlueprint(
        id: 'bp-2',
        examName: 'ASAJ Ganjil 2026',
        subjectName: 'Bahasa Indonesia',
        className: 'XII RPL 1',
        teacherName: 'Pak Hendra Wijaya',
        rows: [
          BlueprintRow(
            material: 'Teks Eksposisi',
            indicator: 'Mengidentifikasi ide pokok dan kalimat utama paragraf.',
            questionCount: 5,
          ),
        ],
      ),
    ];
  }

  @override
  Future<List<ExamResultItem>> getResults() async {
    return const [
      ExamResultItem(
        id: 'res-1',
        examName: 'ASAJ Ganjil 2026',
        subjectName: 'Matematika',
        published: true,
        score: 88,
        correctCount: 22,
        totalQuestions: 25,
      ),
      ExamResultItem(
        id: 'res-2',
        examName: 'ASAJ Ganjil 2026',
        subjectName: 'Bahasa Indonesia',
        published: false,
      ),
      ExamResultItem(
        id: 'res-3',
        examName: 'ASAJ Ganjil 2026',
        subjectName: 'Basis Data',
        published: true,
        score: 92,
        correctCount: 23,
        totalQuestions: 25,
      ),
    ];
  }

  @override
  Future<QrValidationResult> validateExamCard(String qrToken) async {
    final token = qrToken.trim().toUpperCase();
    if (token == 'CARD-OTHER') {
      return const QrValidationResult(
        ok: false,
        message: 'Kartu ini bukan milikmu',
      );
    }
    if (token == 'CARD-REVOKED' || token.isEmpty) {
      return const QrValidationResult(
        ok: false,
        message: 'Kartu tidak valid atau sudah diganti admin',
      );
    }
    return const QrValidationResult(
      ok: true,
      message: 'Kartu valid. Lanjut scan QR Pengawas untuk masuk ruangan.',
      examName: 'ASAJ Ganjil 2026',
    );
  }

  @override
  Future<QrValidationResult> validateProctorQr({
    required String qrToken,
    required StudentExamStatus currentStatus,
  }) async {
    final token = qrToken.trim().toUpperCase();
    if (token == 'QR-WRONG-ROOM') {
      return const QrValidationResult(
        ok: false,
        message: 'Bukan ruanganmu',
      );
    }
    if (token == 'QR-EXPIRED' || token.isEmpty) {
      return const QrValidationResult(
        ok: false,
        message: 'QR kedaluwarsa, scan ulang',
      );
    }

    final schedules = await getSchedules();
    final active = schedules.first;
    final action = currentStatus == StudentExamStatus.waitingScan
        ? ProctorQrAction.submit
        : (currentStatus == StudentExamStatus.finished
            ? ProctorQrAction.allowStart
            : ProctorQrAction.checkIn);

    return QrValidationResult(
      ok: true,
      action: action,
      roomCode: active.roomCode,
      roomName: active.roomName,
      examName: active.examName,
      schedule: active,
      message: action == ProctorQrAction.submit
          ? 'Jawaban berhasil diserahkan.'
          : 'Kehadiran tercatat. Kamu masuk ${active.roomName}.',
    );
  }

  @override
  Future<({ExamScheduleItem? schedule, DateTime serverNow})>
      getActiveScheduleForForm() async {
    final schedules = await getSchedules();
    return (
      schedule: schedules.isNotEmpty ? schedules.first : null,
      serverNow: DateTime.now(),
    );
  }

  @override
  Future<ExamAttemptSession> startAttempt(ExamScheduleItem schedule) async {
    _violationCount = 0;
    final serverNow = DateTime.now();
    // Urutan soal & opsi diacak per siswa (F-062), TANPA kunci jawaban (F-036).
    final rawQuestions = <({String id, String text, List<String> opts})>[
      (
        id: 'q-1',
        text: 'Jika matriks A = [[2, 1], [3, 4]], nilai determinan A adalah...',
        opts: ['5', '8', '11', '3', '-5'],
      ),
      (
        id: 'q-2',
        text: 'Nilai dari sin 30° + cos 60° sama dengan...',
        opts: ['1', '1/2', '√3', '0', '2'],
      ),
      (
        id: 'q-3',
        text: 'Akar-akar persamaan kuadrat x² - 5x + 6 = 0 adalah...',
        opts: ['2 dan 3', '-2 dan -3', '1 dan 6', '-1 dan 6', '2 dan -3'],
      ),
      (
        id: 'q-4',
        text: 'Turunan pertama dari fungsi f(x) = 3x² + 4x - 7 adalah...',
        opts: ['6x + 4', '3x + 4', '6x - 7', 'x² + 4', '6x'],
      ),
      (
        id: 'q-5',
        text: 'Suku ke-5 dari barisan aritmetika 4, 7, 10, ... adalah...',
        opts: ['16', '13', '19', '15', '18'],
      ),
    ];

    final rng = Random();
    final shuffledQuestions = List.of(rawQuestions)..shuffle(rng);
    const labels = ['A', 'B', 'C', 'D', 'E'];

    final questions = List<ExamQuestion>.generate(
      shuffledQuestions.length,
      (idx) {
        final q = shuffledQuestions[idx];
        final opts = List<String>.of(q.opts)..shuffle(rng);
        return ExamQuestion(
          id: q.id,
          number: idx + 1,
          text: q.text,
          options: List<ExamOption>.generate(
            opts.length,
            (oi) => ExamOption(
              id: '${q.id}_opt_$oi',
              label: labels[oi],
              text: opts[oi],
            ),
          ),
        );
      },
    );

    return ExamAttemptSession(
      attemptId: 'att-${schedule.id}',
      schedule: schedule,
      serverNow: serverNow,
      endTimeServer: schedule.endTime.isAfter(serverNow)
          ? schedule.endTime
          : serverNow.add(const Duration(minutes: 45)),
      violationLimit: _violationLimit,
      questions: questions,
      hasNextSubjectToday: true,
      nextSubjectName: 'Bahasa Indonesia',
    );
  }

  @override
  Future<bool> upsertAnswer({
    required String attemptId,
    required String questionId,
    required String? optionId,
    required bool doubtful,
  }) async {
    await Future<void>.delayed(const Duration(milliseconds: 180));
    if (simulateOffline) return false;
    return true;
  }

  @override
  Future<void> sendHeartbeat(String attemptId) async {}

  @override
  Future<ViolationReportResult> reportViolation({
    required String attemptId,
    required String kind,
    required int durationOutsideMs,
  }) async {
    _violationCount++;
    return ViolationReportResult(
      violationCount: _violationCount,
      violationLimit: _violationLimit,
      isLocked: _violationCount >= _violationLimit,
    );
  }

  @override
  Future<void> requestFinish(String attemptId) async {}

  @override
  Future<void> autoFinalizeTimeout(String attemptId) async {}

  void resetDemoViolations() {
    _violationCount = 0;
  }
}
