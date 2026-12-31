import 'package:supabase_flutter/supabase_flutter.dart';
import 'proctor_models.dart';

/// Konteks sesi & ruangan aktif milik pengawas yang sedang login.
class ProctorSessionContext {
  const ProctorSessionContext({
    required this.guruId,
    required this.sekolahId,
    required this.guruName,
    required this.guruNip,
    required this.email,
    required this.sesiId,
    required this.ruanganId,
    required this.roomCode,
    required this.roomName,
    required this.sessionNumber,
  });

  final String guruId;
  final String sekolahId;
  final String guruName;
  final String guruNip;
  final String email;
  final String? sesiId;
  final String? ruanganId;
  final String roomCode;
  final String roomName;
  final int sessionNumber;

  String get sessionLabel => 'Sesi $sessionNumber';
  bool get hasAssignedRoom =>
      sesiId != null &&
      sesiId!.isNotEmpty &&
      ruanganId != null &&
      ruanganId!.isNotEmpty;
}

/// Service Supabase untuk modul Pengawas (`buat_qr_pengawas`, `laporan_pengawas`).
/// Aman dipanggil pada mode preview: akan mengembalikan `null` / list kosong
/// bila tidak ada sesi Supabase aktif.
class ProctorSupabaseService {
  ProctorSupabaseService._();

  static final ProctorSupabaseService instance = ProctorSupabaseService._();

  static bool get hasActiveSession {
    try {
      return Supabase.instance.client.auth.currentSession != null;
    } catch (_) {
      return false;
    }
  }

  SupabaseClient get _client => Supabase.instance.client;

  Future<ProctorSessionContext?> fetchActiveContext() async {
    if (!hasActiveSession) return null;
    final user = _client.auth.currentUser;
    if (user == null) return null;

    final guruRow = await _client
        .from('guru')
        .select('id, sekolah_id, nip, nama')
        .eq('akun_id', user.id)
        .maybeSingle();

    if (guruRow == null) return null;

    final guruId = guruRow['id'] as String;
    final sekolahId = guruRow['sekolah_id'] as String;
    final guruName = (guruRow['nama'] as String?) ?? 'Pengawas';
    final guruNip = (guruRow['nip'] as String?) ?? '-';

    // Cari penugasan pengawas terbaru
    final assignment = await _client
        .from('penugasan_pengawas')
        .select('sesi_id, ruangan_id')
        .eq('guru_id', guruId)
        .limit(1)
        .maybeSingle();

    String? sesiId;
    String? ruanganId;
    String roomCode = 'R-04';
    String roomName = 'Ruang Ujian';
    int sessionNumber = 1;

    if (assignment != null) {
      sesiId = assignment['sesi_id'] as String?;
      ruanganId = assignment['ruangan_id'] as String?;

      if (ruanganId != null) {
        final roomRow = await _client
            .from('ruangan')
            .select('kode, nama')
            .eq('id', ruanganId)
            .maybeSingle();
        if (roomRow != null) {
          roomCode = (roomRow['kode'] as String?) ?? roomCode;
          roomName = (roomRow['nama'] as String?) ?? roomName;
        }
      }
      if (sesiId != null) {
        final sesiRow = await _client
            .from('sesi')
            .select('nomor')
            .eq('id', sesiId)
            .maybeSingle();
        if (sesiRow != null) {
          sessionNumber = (sesiRow['nomor'] as num?)?.toInt() ?? 1;
        }
      }
    }

    return ProctorSessionContext(
      guruId: guruId,
      sekolahId: sekolahId,
      guruName: guruName,
      guruNip: guruNip,
      email: user.email ?? '-',
      sesiId: sesiId,
      ruanganId: ruanganId,
      roomCode: roomCode,
      roomName: roomName,
      sessionNumber: sessionNumber,
    );
  }

  /// Panggil RPC `buat_qr_pengawas(p_sesi, p_ruangan, p_detik)` di Supabase.
  Future<String?> createProctorQr({
    required String sesiId,
    required String ruanganId,
    int detik = 30,
  }) async {
    if (!hasActiveSession) return null;
    final res = await _client.rpc(
      'buat_qr_pengawas',
      params: {
        'p_sesi': sesiId,
        'p_ruangan': ruanganId,
        'p_detik': detik,
      },
    );
    if (res is String && res.trim().isNotEmpty) {
      return res.trim();
    }
    if (res is Map) {
      final code = (res['kode'] ?? res['token'] ?? res['code'])?.toString();
      if (code != null && code.trim().isNotEmpty) return code.trim();
    }
    return null;
  }

  /// Ambil riwayat laporan pengawas dari tabel `laporan_pengawas`.
  Future<List<ProctorSentReport>> fetchReports(
    ProctorSessionContext ctx,
  ) async {
    if (!hasActiveSession) return const [];
    final rows = await _client
        .from('laporan_pengawas')
        .select('id, isi, dibuat_at, siswa_id')
        .eq('guru_id', ctx.guruId)
        .order('dibuat_at', ascending: false)
        .limit(30);

    final list = <ProctorSentReport>[];
    for (final r in rows) {
      final rawTime = r['dibuat_at'] as String?;
      final dt = rawTime != null ? DateTime.tryParse(rawTime)?.toLocal() : null;
      final hh = dt != null ? dt.hour.toString().padLeft(2, '0') : '--';
      final mm = dt != null ? dt.minute.toString().padLeft(2, '0') : '--';
      list.add(
        ProctorSentReport(
          id: (r['id'] ?? '').toString(),
          time: '$hh:$mm WIB',
          note: (r['isi'] as String?) ?? '-',
          studentName: r['siswa_id'] != null ? 'Siswa Terkait' : null,
        ),
      );
    }
    return list;
  }

  /// Simpan laporan pengawas baru ke tabel `laporan_pengawas`.
  Future<bool> submitReport({
    required ProctorSessionContext ctx,
    required String isi,
    String? siswaId,
  }) async {
    if (!hasActiveSession || !ctx.hasAssignedRoom) return false;
    await _client.from('laporan_pengawas').insert({
      'sekolah_id': ctx.sekolahId,
      'sesi_id': ctx.sesiId,
      'ruangan_id': ctx.ruanganId,
      'guru_id': ctx.guruId,
      if (siswaId != null && siswaId.isNotEmpty) 'siswa_id': siswaId,
      'isi': isi,
      'status': 'baru',
    });
    return true;
  }

  /// Ambil jadwal tugas mengawas mingguan milik guru dari `penugasan_pengawas`.
  Future<List<ProctorScheduleItem>> fetchSchedules(
    ProctorSessionContext ctx,
  ) async {
    if (!hasActiveSession) return const [];
    final assignments = await _client
        .from('penugasan_pengawas')
        .select('sesi_id, ruangan_id')
        .eq('guru_id', ctx.guruId);

    if (assignments.isEmpty) return const [];

    const dayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const monthShorts = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];

    final items = <ProctorScheduleItem>[];
    for (final a in assignments) {
      final sId = a['sesi_id'] as String?;
      final rId = a['ruangan_id'] as String?;
      if (sId == null || rId == null) continue;

      final sesiRow = await _client
          .from('sesi')
          .select('tanggal, nomor')
          .eq('id', sId)
          .maybeSingle();
      final roomRow = await _client
          .from('ruangan')
          .select('kode')
          .eq('id', rId)
          .maybeSingle();

      final rawDate = sesiRow?['tanggal'] as String?;
      final dt = rawDate != null ? DateTime.tryParse(rawDate) : null;
      final dayIdx = dt != null ? (dt.weekday - 1).clamp(0, 5) : 0;
      final nomor = (sesiRow?['nomor'] as num?)?.toInt() ?? 1;
      final roomCode = (roomRow?['kode'] as String?) ?? ctx.roomCode;

      String timeRange = '07.30 – 09.30';
      String summary = 'Ujian CBT • Ruang $roomCode';
      final jadwalRow = await _client
          .from('jadwal')
          .select('jam_mulai, jam_selesai, mapel_id, kelas_id')
          .eq('sesi_id', sId)
          .limit(1)
          .maybeSingle();
      if (jadwalRow != null) {
        final jm = (jadwalRow['jam_mulai'] as String?) ?? '';
        final js = (jadwalRow['jam_selesai'] as String?) ?? '';
        if (jm.length >= 5 && js.length >= 5) {
          timeRange =
              '${jm.substring(0, 5).replaceAll(':', '.')} – ${js.substring(0, 5).replaceAll(':', '.')}';
        }
        final mapelId = jadwalRow['mapel_id'] as String?;
        final kelasId = jadwalRow['kelas_id'] as String?;
        String mapelName = 'Ujian CBT';
        String kelasName = '';
        if (mapelId != null) {
          final m = await _client
              .from('mata_pelajaran')
              .select('singkatan, nama')
              .eq('id', mapelId)
              .maybeSingle();
          if (m != null) {
            mapelName = (m['singkatan'] as String?) ??
                (m['nama'] as String?) ??
                mapelName;
          }
        }
        if (kelasId != null) {
          final k = await _client
              .from('kelas')
              .select('nama')
              .eq('id', kelasId)
              .maybeSingle();
          if (k != null) {
            kelasName = (k['nama'] as String?) ?? '';
          }
        }
        summary = kelasName.isNotEmpty ? '$mapelName • $kelasName' : mapelName;
      }

      items.add(
        ProctorScheduleItem(
          dayIndex: dayIdx,
          dayLabel: dayNames[dayIdx],
          dateLabel: dt != null
              ? '${dt.day} ${monthShorts[(dt.month - 1).clamp(0, 11)]}'
              : '-',
          session: 'Sesi $nomor',
          timeRange: timeRange,
          room: roomCode,
          subjectSummary: summary,
        ),
      );
    }

    items.sort((a, b) {
      final d = a.dayIndex.compareTo(b.dayIndex);
      return d != 0 ? d : a.session.compareTo(b.session);
    });
    return items;
  }

  ProctorParticipantStatus _parseParticipantStatus(String raw) {
    switch (raw) {
      case 'belum_masuk':
        return ProctorParticipantStatus.belumMasuk;
      case 'hadir':
        return ProctorParticipantStatus.hadir;
      case 'mengerjakan':
        return ProctorParticipantStatus.mengerjakan;
      case 'terkunci':
        return ProctorParticipantStatus.terkunci;
      case 'terputus':
        return ProctorParticipantStatus.terputus;
      case 'menunggu_scan':
        return ProctorParticipantStatus.menungguScan;
      case 'selesai':
        return ProctorParticipantStatus.selesai;
      default:
        return ProctorParticipantStatus.belumMasuk;
    }
  }

  UnlockRequestStatus _parseUnlockStatus(String? raw) {
    switch (raw) {
      case 'menunggu':
        return UnlockRequestStatus.menunggu;
      case 'dibuka':
        return UnlockRequestStatus.dibuka;
      case 'ditolak':
        return UnlockRequestStatus.ditolak;
      default:
        return UnlockRequestStatus.none;
    }
  }

  String _mapKendalaToEnum(String label) {
    final lower = label.toLowerCase();
    if (lower.contains('telepon')) return 'telepon_masuk';
    if (lower.contains('hp') || lower.contains('perangkat')) {
      return 'hp_bermasalah';
    }
    if (lower.contains('sengaja') || lower.contains('keluar')) {
      return 'keluar_sengaja';
    }
    return 'lainnya';
  }

  /// Ambil daftar peserta ruangan (tanpa soal & jawaban) dari `pengerjaan`.
  Future<List<ProctorParticipant>> fetchParticipants(
    ProctorSessionContext ctx,
  ) async {
    if (!hasActiveSession || !ctx.hasAssignedRoom) return const [];
    final rows = await _client
        .from('pengerjaan')
        .select('id, status, jumlah_pelanggaran, siswa_id, jadwal_id')
        .eq('sekolah_id', ctx.sekolahId)
        .limit(80);

    final list = <ProctorParticipant>[];
    for (final r in rows) {
      final attemptId = (r['id'] ?? '').toString();
      final siswaId = r['siswa_id'] as String?;
      final jadwalId = r['jadwal_id'] as String?;

      String name = 'Siswa';
      String className = '-';
      if (siswaId != null) {
        final s = await _client
            .from('siswa')
            .select('nama, kelas_id')
            .eq('id', siswaId)
            .maybeSingle();
        if (s != null) {
          name = (s['nama'] as String?) ?? name;
          final kId = s['kelas_id'] as String?;
          if (kId != null) {
            final k = await _client
                .from('kelas')
                .select('nama')
                .eq('id', kId)
                .maybeSingle();
            if (k != null) className = (k['nama'] as String?) ?? className;
          }
        }
      }

      String subject = 'Ujian CBT';
      if (jadwalId != null) {
        final j = await _client
            .from('jadwal')
            .select('mapel_id')
            .eq('id', jadwalId)
            .maybeSingle();
        final mId = j?['mapel_id'] as String?;
        if (mId != null) {
          final m = await _client
              .from('mata_pelajaran')
              .select('singkatan, nama')
              .eq('id', mId)
              .maybeSingle();
          if (m != null) {
            subject = (m['singkatan'] as String?) ??
                (m['nama'] as String?) ??
                subject;
          }
        }
      }

      final unlockRow = await _client
          .from('permintaan_buka_kunci')
          .select('status, kendala')
          .eq('pengerjaan_id', attemptId)
          .order('diminta_at', ascending: false)
          .limit(1)
          .maybeSingle();

      list.add(
        ProctorParticipant(
          id: attemptId,
          name: name,
          className: className,
          subject: subject,
          status: _parseParticipantStatus((r['status'] as String?) ?? ''),
          violationCount: (r['jumlah_pelanggaran'] as num?)?.toInt() ?? 0,
          unlockStatus: _parseUnlockStatus(unlockRow?['status'] as String?),
          unlockKendala: unlockRow?['kendala'] as String?,
        ),
      );
    }
    return list;
  }

  /// Panggil RPC `minta_buka_kunci(p_pengerjaan, p_kendala)` di Supabase.
  Future<bool> requestUnlock({
    required String pengerjaanId,
    required String kendalaLabel,
  }) async {
    if (!hasActiveSession) return false;
    await _client.rpc(
      'minta_buka_kunci',
      params: {
        'p_pengerjaan': pengerjaanId,
        'p_kendala': _mapKendalaToEnum(kendalaLabel),
      },
    );
    return true;
  }
}
