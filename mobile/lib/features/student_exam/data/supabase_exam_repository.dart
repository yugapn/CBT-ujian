import 'dart:async';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/supabase_config.dart';
import '../domain/exam_models.dart';
import 'exam_repository.dart';

/// Implementasi asli `StudentExamRepository` yang terhubung ke Supabase
/// project `bybeafbuempioqjhwlig` sesuai skema tabel, enum, dan RPC tim:
/// - `verifikasi_kartu(p_kode)` (F-057)
/// - `scan_qr_pengawas(p_kode)` (F-058, F-068, F-070, F-080)
/// - `mulai_mapel(p_pengerjaan)` & `ambil_soal(p_pengerjaan)` (F-060..F-063)
/// - upsert tabel `jawaban` (F-064)
/// - `tanda_hidup(p_pengerjaan)` (F-065)
/// - `kumpulkan(p_pengerjaan)` (F-066, F-067)
/// - `catat_pelanggaran(p_pengerjaan, p_jenis, p_lama_detik)` (F-077, F-079)
class SupabaseStudentExamRepository implements StudentExamRepository {
  SupabaseStudentExamRepository({
    required StudentProfile initialProfile,
    SupabaseClient? client,
  })  : _profile = initialProfile,
        _client = client ?? Supabase.instance.client;

  final SupabaseClient _client;
  StudentProfile _profile;

  /// Cek apakah aplikasi sedang memiliki sesi login Supabase aktif.
  static bool get hasActiveSession {
    if (!SupabaseConfig.isConfigured) return false;
    try {
      return Supabase.instance.client.auth.currentSession != null;
    } catch (_) {
      return false;
    }
  }

  /// Muat profil siswa dari tabel `siswa` + `kelas` + `akun`.
  static Future<StudentProfile?> fetchCurrentStudentProfile() async {
    if (!hasActiveSession) return null;
    final client = Supabase.instance.client;
    final user = client.auth.currentUser;
    if (user == null) return null;

    final row = await client
        .from('siswa')
        .select('id, nis, nama, kelas:kelas_id(nama)')
        .eq('akun_id', user.id)
        .maybeSingle();

    if (row == null) return null;
    final kelas = row['kelas'] as Map<String, dynamic>?;
    return StudentProfile(
      id: row['id'].toString(),
      nis: (row['nis'] ?? '').toString(),
      name: (row['nama'] ?? '').toString(),
      className: (kelas?['nama'] ?? '').toString(),
      email: user.email ?? '',
    );
  }

  /// Muat peran akun (`admin`/`guru`/`siswa`) & flag `wajib_ganti_password`.
  static Future<({String? peran, bool wajibGantiPassword})>
      fetchCurrentAccountFlags() async {
    if (!hasActiveSession) {
      return (peran: null, wajibGantiPassword: false);
    }
    final client = Supabase.instance.client;
    final user = client.auth.currentUser;
    if (user == null) {
      return (peran: null, wajibGantiPassword: false);
    }

    final row = await client
        .from('akun')
        .select('peran, wajib_ganti_password')
        .eq('id', user.id)
        .maybeSingle();

    return (
      peran: row?['peran']?.toString(),
      wajibGantiPassword: (row?['wajib_ganti_password'] as bool?) ?? false,
    );
  }

  /// Bind perangkat saat login (`F-005`).
  static Future<void> bindDevice(String deviceId) async {
    if (!hasActiveSession) return;
    await Supabase.instance.client.rpc(
      'ikat_perangkat',
      params: {'p_perangkat': deviceId},
    );
  }

  /// Lepas perangkat saat logout (`F-004`).
  static Future<void> releaseDevice() async {
    if (!hasActiveSession) return;
    await Supabase.instance.client.rpc('lepas_perangkat');
  }

  /// Tandai password sudah diganti (`F-003`).
  static Future<void> markPasswordChanged() async {
    if (!hasActiveSession) return;
    await Supabase.instance.client.rpc('tandai_password_diganti');
  }

  @override
  StudentProfile get currentStudent => _profile;

  Future<void> refreshProfile() async {
    final loaded = await fetchCurrentStudentProfile();
    if (loaded != null) {
      _profile = loaded;
    }
  }

  /// Parse string waktu Postgres `time without time zone` (`HH:mm:ss`) ke DateTime.
  DateTime _parseTimeOnDate(DateTime date, dynamic rawTime) {
    final parts = (rawTime ?? '07:00:00').toString().split(':');
    final h = int.tryParse(parts.isNotEmpty ? parts[0] : '7') ?? 7;
    final m = int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0;
    return DateTime(date.year, date.month, date.day, h, m);
  }

  String _mapViolationEnum(String kind) {
    switch (kind) {
      case 'unpin':
      case 'pinning_dilepas':
        return 'pinning_dilepas';
      case 'split_screen':
        return 'split_screen';
      case 'background':
      case 'latar_belakang':
      default:
        return 'latar_belakang';
    }
  }

  /// Subscribe perubahan realtime pada baris `pengerjaan` (mis. dibuka/tambah waktu oleh admin).
  RealtimeChannel subscribeAttempt({
    required String attemptId,
    required void Function(Map<String, dynamic> row) onChanged,
  }) {
    final channel = _client
        .channel('pengerjaan:$attemptId')
        .onPostgresChanges(
          event: PostgresChangeEvent.update,
          schema: 'public',
          table: 'pengerjaan',
          filter: PostgresChangeFilter(
            type: PostgresChangeFilterType.eq,
            column: 'id',
            value: attemptId,
          ),
          callback: (payload) => onChanged(payload.newRecord),
        )
        .subscribe();
    return channel;
  }

  @override
  Future<List<ExamScheduleItem>> getSchedules() async {
    final rows = await _client.from('jadwal').select('''
      id,
      jam_ke,
      jam_mulai,
      jam_selesai,
      sesi:sesi_id(
        id,
        tanggal,
        ujian:ujian_id(id, nama, status)
      ),
      mapel:mapel_id(nama, singkatan)
    ''').order('jam_ke');

    final items = <ExamScheduleItem>[];
    for (final raw in rows as List<dynamic>) {
      final row = raw as Map<String, dynamic>;
      final sesi = row['sesi'] as Map<String, dynamic>?;
      final ujian = sesi?['ujian'] as Map<String, dynamic>?;
      final mapel = row['mapel'] as Map<String, dynamic>?;

      final dateStr = sesi?['tanggal']?.toString();
      if (dateStr == null) continue;
      final date = DateTime.tryParse(dateStr) ?? DateTime.now();

      items.add(
        ExamScheduleItem(
          id: row['id'].toString(),
          examName: (ujian?['nama'] ?? 'Ujian').toString(),
          date: date,
          period: (row['jam_ke'] as num?)?.toInt() ?? 1,
          startTime: _parseTimeOnDate(date, row['jam_mulai']),
          endTime: _parseTimeOnDate(date, row['jam_selesai']),
          subjectName: (mapel?['nama'] ?? '-').toString(),
          subjectShort: (mapel?['singkatan'] ?? '-').toString(),
          roomCode: '-',
          roomName: 'Ruang Ujian',
        ),
      );
    }

    items.sort((a, b) {
      final cmp = a.date.compareTo(b.date);
      return cmp != 0 ? cmp : a.period.compareTo(b.period);
    });
    return items;
  }

  @override
  Future<List<ExamBlueprint>> getPublishedBlueprints() async {
    final rows = await _client
        .from('kisi_kisi')
        .select('''
          id,
          status,
          paket:paket_id(
            ujian:ujian_id(nama),
            mapel:mapel_id(nama)
          ),
          baris:kisi_kisi_baris(nomor, materi, indikator, jumlah_soal)
        ''')
        .eq('status', 'terbit');

    final list = <ExamBlueprint>[];
    for (final raw in rows as List<dynamic>) {
      final row = raw as Map<String, dynamic>;
      final paket = row['paket'] as Map<String, dynamic>?;
      final ujian = paket?['ujian'] as Map<String, dynamic>?;
      final mapel = paket?['mapel'] as Map<String, dynamic>?;
      final rawBaris = (row['baris'] as List<dynamic>? ?? [])
        ..sort((a, b) => ((a['nomor'] as num?) ?? 0)
            .compareTo((b['nomor'] as num?) ?? 0));

      list.add(
        ExamBlueprint(
          id: row['id'].toString(),
          examName: (ujian?['nama'] ?? 'Ujian').toString(),
          subjectName: (mapel?['nama'] ?? '-').toString(),
          className: _profile.className,
          teacherName: '-',
          rows: rawBaris
              .map((b) => b as Map<String, dynamic>)
              .map(
                (b) => BlueprintRow(
                  material: (b['materi'] ?? '-').toString(),
                  indicator: (b['indikator'] ?? '-').toString(),
                  questionCount: (b['jumlah_soal'] as num?)?.toInt() ?? 0,
                ),
              )
              .toList(),
        ),
      );
    }
    return list;
  }

  @override
  Future<List<ExamResultItem>> getResults() async {
    final rows = await _client.from('pengerjaan').select('''
      id,
      status,
      jadwal:jadwal_id(
        sesi:sesi_id(
          ujian:ujian_id(nama)
        ),
        mapel:mapel_id(nama),
        paket:paket_soal_id(status_nilai)
      ),
      nilai:nilai_pengerjaan(jumlah_benar, jumlah_soal, nilai)
    ''');

    final results = <ExamResultItem>[];
    for (final raw in rows as List<dynamic>) {
      final row = raw as Map<String, dynamic>;
      final jadwal = row['jadwal'] as Map<String, dynamic>?;
      final sesi = jadwal?['sesi'] as Map<String, dynamic>?;
      final ujian = sesi?['ujian'] as Map<String, dynamic>?;
      final mapel = jadwal?['mapel'] as Map<String, dynamic>?;
      final paket = jadwal?['paket'] as Map<String, dynamic>?;
      final nilaiRaw = row['nilai'];
      final Map<String, dynamic>? nilai = nilaiRaw is List
          ? (nilaiRaw.isNotEmpty
              ? nilaiRaw.first as Map<String, dynamic>
              : null)
          : nilaiRaw as Map<String, dynamic>?;

      final published =
          paket?['status_nilai']?.toString() == 'diumumkan' && nilai != null;

      results.add(
        ExamResultItem(
          id: row['id'].toString(),
          examName: (ujian?['nama'] ?? 'Ujian').toString(),
          subjectName: (mapel?['nama'] ?? '-').toString(),
          published: published,
          score: published ? (nilai['nilai'] as num?)?.toDouble() : null,
          correctCount:
              published ? (nilai['jumlah_benar'] as num?)?.toInt() : null,
          totalQuestions:
              published ? (nilai['jumlah_soal'] as num?)?.toInt() : null,
        ),
      );
    }
    return results;
  }

  @override
  Future<QrValidationResult> validateExamCard(String qrToken) async {
    try {
      final res = await _client.rpc(
        'verifikasi_kartu',
        params: {'p_kode': qrToken.trim()},
      );
      if (res is Map<String, dynamic>) {
        final ok = (res['ok'] as bool?) ?? (res['valid'] as bool?) ?? true;
        return QrValidationResult(
          ok: ok,
          message: (res['pesan'] ??
                  res['message'] ??
                  (ok ? 'Kartu valid' : 'Kartu tidak valid'))
              .toString(),
          examName: res['ujian_nama']?.toString(),
        );
      }
      return const QrValidationResult(ok: true, message: 'Kartu valid');
    } on PostgrestException catch (e) {
      return QrValidationResult(ok: false, message: e.message);
    }
  }

  @override
  Future<QrValidationResult> validateProctorQr({
    required String qrToken,
    required StudentExamStatus currentStatus,
  }) async {
    try {
      final res = await _client.rpc(
        'scan_qr_pengawas',
        params: {'p_kode': qrToken.trim()},
      );
      if (res is Map<String, dynamic>) {
        final ok = (res['ok'] as bool?) ?? true;
        final rawAction = (res['aksi'] ?? res['action'] ?? '').toString();
        ProctorQrAction? action;
        if (rawAction.contains('serah') || rawAction == 'submit') {
          action = ProctorQrAction.submit;
        } else if (rawAction.contains('izin') || rawAction == 'allow_start') {
          action = ProctorQrAction.allowStart;
        } else {
          action = ProctorQrAction.checkIn;
        }
        return QrValidationResult(
          ok: ok,
          action: action,
          message: (res['pesan'] ?? res['message'] ?? 'QR valid').toString(),
          roomCode: res['ruangan_kode']?.toString(),
          roomName: res['ruangan_nama']?.toString(),
          examName: res['ujian_nama']?.toString(),
        );
      }
      return const QrValidationResult(
        ok: true,
        action: ProctorQrAction.checkIn,
        message: 'Kehadiran tercatat',
      );
    } on PostgrestException catch (e) {
      return QrValidationResult(ok: false, message: e.message);
    }
  }

  @override
  Future<({ExamScheduleItem? schedule, DateTime serverNow})>
      getActiveScheduleForForm() async {
    final schedules = await getSchedules();
    final now = DateTime.now();
    ExamScheduleItem? active;
    for (final s in schedules) {
      if (s.date.year == now.year &&
          s.date.month == now.month &&
          s.date.day == now.day &&
          now.isBefore(s.endTime)) {
        active = s;
        break;
      }
    }
    return (schedule: active ?? (schedules.isNotEmpty ? schedules.first : null), serverNow: now);
  }

  @override
  Future<ExamAttemptSession> startAttempt(ExamScheduleItem schedule) async {
    // Cari baris pengerjaan milik siswa untuk jadwal ini.
    final pengerjaan = await _client
        .from('pengerjaan')
        .select('id, jumlah_pelanggaran, tambahan_menit')
        .eq('jadwal_id', schedule.id)
        .eq('siswa_id', _profile.id)
        .single();

    final attemptId = pengerjaan['id'].toString();
    final extraMinutes = (pengerjaan['tambahan_menit'] as num?)?.toInt() ?? 0;
    final initialViolations =
        (pengerjaan['jumlah_pelanggaran'] as num?)?.toInt() ?? 0;

    await _client.rpc('mulai_mapel', params: {'p_pengerjaan': attemptId});
    final rawSoal = await _client.rpc(
      'ambil_soal',
      params: {'p_pengerjaan': attemptId},
    );

    final questions = <ExamQuestion>[];
    final list = rawSoal is List ? rawSoal : const [];
    for (int i = 0; i < list.length; i++) {
      final q = list[i] as Map<String, dynamic>;
      final rawOpts = (q['opsi'] as List<dynamic>? ?? []);
      questions.add(
        ExamQuestion(
          id: q['id'].toString(),
          number: i + 1,
          text: (q['teks'] ?? '').toString(),
          imageUrl: q['gambar_url']?.toString(),
          options: rawOpts
              .map((o) => o as Map<String, dynamic>)
              .map(
                (o) => ExamOption(
                  id: o['id'].toString(),
                  label: (o['label'] ?? '').toString().trim(),
                  text: (o['teks'] ?? '').toString(),
                ),
              )
              .toList(),
        ),
      );
    }

    return ExamAttemptSession(
      attemptId: attemptId,
      schedule: schedule,
      serverNow: DateTime.now(),
      endTimeServer: schedule.endTime.add(Duration(minutes: extraMinutes)),
      violationLimit: 3,
      questions: questions,
      initialViolationCount: initialViolations,
    );
  }

  @override
  Future<bool> upsertAnswer({
    required String attemptId,
    required String questionId,
    required String? optionId,
    required bool doubtful,
  }) async {
    try {
      await _client.from('jawaban').upsert(
        {
          'pengerjaan_id': attemptId,
          'soal_id': questionId,
          'opsi_id': optionId,
          'ragu': doubtful,
          'disimpan_at': DateTime.now().toUtc().toIso8601String(),
        },
        onConflict: 'pengerjaan_id,soal_id',
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> sendHeartbeat(String attemptId) async {
    try {
      await _client.rpc('tanda_hidup', params: {'p_pengerjaan': attemptId});
    } catch (_) {}
  }

  @override
  Future<ViolationReportResult> reportViolation({
    required String attemptId,
    required String kind,
    required int durationOutsideMs,
  }) async {
    final seconds = (durationOutsideMs / 1000).ceil().clamp(1, 36000);
    final res = await _client.rpc(
      'catat_pelanggaran',
      params: {
        'p_pengerjaan': attemptId,
        'p_jenis': _mapViolationEnum(kind),
        'p_lama_detik': seconds,
      },
    );

    if (res is Map<String, dynamic>) {
      final count = (res['jumlah_pelanggaran'] as num?)?.toInt() ?? 1;
      final limit = (res['batas_pelanggaran'] as num?)?.toInt() ?? 3;
      final locked = (res['terkunci'] as bool?) ?? (count >= limit);
      return ViolationReportResult(
        violationCount: count,
        violationLimit: limit,
        isLocked: locked,
      );
    }

    return const ViolationReportResult(
      violationCount: 1,
      violationLimit: 3,
      isLocked: false,
    );
  }

  @override
  Future<void> requestFinish(String attemptId) async {
    await _client.rpc('kumpulkan', params: {'p_pengerjaan': attemptId});
  }

  @override
  Future<void> autoFinalizeTimeout(String attemptId) async {
    await _client.rpc('finalisasi_waktu_habis');
  }
}
