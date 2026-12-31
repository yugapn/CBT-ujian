import 'dart:async';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../theme/app_colors.dart';
import 'proctor_models.dart';

/// F-082: Tampilan Jadwal Tugas Mengawas (selaras dengan Jadwal Ujian Siswa:
/// strip tugas berikutnya + tabel matriks mingguan + daftar lengkap interaktif).
class ProctorWeeklyScheduleCard extends StatefulWidget {
  const ProctorWeeklyScheduleCard({
    super.key,
    required this.schedules,
  });

  final List<ProctorScheduleItem> schedules;

  @override
  State<ProctorWeeklyScheduleCard> createState() =>
      _ProctorWeeklyScheduleCardState();
}

class _ProctorWeeklyScheduleCardState extends State<ProctorWeeklyScheduleCard> {
  static const List<String> _dayShorts = [
    'SENIN',
    'SELASA',
    'RABU',
    'KAMIS',
    'JUMAT',
    'SABTU',
  ];

  int _selectedIdx = 0;

  @override
  Widget build(BuildContext context) {
    if (widget.schedules.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: const Column(
          children: [
            Icon(
              Icons.event_available_rounded,
              size: 38,
              color: AppColors.mutedTeal,
            ),
            SizedBox(height: 10),
            Text(
              'Belum ada tugas mengawas',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: AppColors.darkNavy,
              ),
            ),
          ],
        ),
      );
    }

    final safeIdx = _selectedIdx.clamp(0, widget.schedules.length - 1);
    final active = widget.schedules[safeIdx];

    // Kumpulkan sesi unik (mis. Sesi 1, Sesi 2) & hari yang ada jadwal
    final sessions = <String>{
      for (final s in widget.schedules) s.session,
    }.toList()
      ..sort();

    final daysWithTask = <int>{
      for (final s in widget.schedules) s.dayIndex,
    }.toList()
      ..sort();

    ProctorScheduleItem? findCell(String session, int dayIndex) {
      for (final s in widget.schedules) {
        if (s.session == session && s.dayIndex == dayIndex) return s;
      }
      return null;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 1. Strip sorotan tugas terpilih / berikutnya
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: AppColors.pureWhite,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: const Color(0xFFF5B851).withValues(alpha: 0.7),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: AppColors.darkNavy.withValues(alpha: 0.04),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: AppColors.darkNavy,
                  borderRadius: BorderRadius.circular(13),
                ),
                alignment: Alignment.center,
                child: Text(
                  active.room,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.pureWhite,
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF3CD),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            active.session,
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkNavy,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          '${active.dayLabel}, ${active.dateLabel}',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.deepBlue,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 5),
                    Text(
                      active.subjectSummary,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${active.timeRange} WIB • Ruang ${active.room}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 2. Tabel Matriks Mingguan (konsisten dengan Jadwal Siswa)
        Container(
          width: double.infinity,
          decoration: BoxDecoration(
            color: AppColors.pureWhite,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppColors.borderLight),
            boxShadow: [
              BoxShadow(
                color: AppColors.darkNavy.withValues(alpha: 0.04),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          clipBehavior: Clip.antiAlias,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Table(
              defaultVerticalAlignment: TableCellVerticalAlignment.middle,
              columnWidths: {
                0: const FixedColumnWidth(76),
                for (var i = 0; i < daysWithTask.length; i++)
                  i + 1: const FixedColumnWidth(116),
              },
              border: const TableBorder(
                horizontalInside: BorderSide(color: AppColors.borderLight),
                verticalInside: BorderSide(color: AppColors.borderLight),
              ),
              children: [
                TableRow(
                  decoration: const BoxDecoration(color: Color(0xFFF3F8F8)),
                  children: [
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 10, horizontal: 8),
                      child: Text(
                        'SESI',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.deepBlue,
                          letterSpacing: 0.5,
                        ),
                      ),
                    ),
                    ...daysWithTask.map((d) {
                      final sample = widget.schedules
                          .firstWhere((s) => s.dayIndex == d);
                      return Padding(
                        padding: const EdgeInsets.symmetric(
                          vertical: 8,
                          horizontal: 6,
                        ),
                        child: Column(
                          children: [
                            Text(
                              _dayShorts[d.clamp(0, 5)],
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkNavy,
                              ),
                            ),
                            const SizedBox(height: 1),
                            Text(
                              sample.dateLabel,
                              style: const TextStyle(
                                fontSize: 10,
                                color: AppColors.textSecondary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
                ...sessions.map((session) {
                  return TableRow(
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(
                          vertical: 14,
                          horizontal: 6,
                        ),
                        child: Text(
                          session,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkNavy,
                          ),
                        ),
                      ),
                      ...daysWithTask.map((d) {
                        final cell = findCell(session, d);
                        if (cell == null) {
                          return const SizedBox(
                            height: 64,
                            child: Center(
                              child: Text(
                                '–',
                                style: TextStyle(
                                  color: AppColors.gray,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          );
                        }
                        final idx = widget.schedules.indexOf(cell);
                        final isSelected = idx == safeIdx;
                        return InkWell(
                          onTap: () => setState(() => _selectedIdx = idx),
                          child: Container(
                            height: 64,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 6,
                            ),
                            color: isSelected
                                ? const Color(0xFFFFF3CD)
                                : const Color(0xFFFFFBEB),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(
                                  cell.room,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  cell.subjectSummary,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 9.5,
                                    height: 1.2,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.deepBlue,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                    ],
                  );
                }),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 3. Daftar Lengkap Tugas Mengawas
        Text(
          'Daftar Lengkap (${widget.schedules.length} Tugas)',
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w800,
            color: AppColors.darkNavy,
          ),
        ),
        const SizedBox(height: 10),
        ...List.generate(widget.schedules.length, (i) {
          final item = widget.schedules[i];
          final isSelected = i == safeIdx;
          final dateParts = item.dateLabel.split(' ');
          final dayNum = dateParts.isNotEmpty ? dateParts.first : item.dateLabel;
          final monthShort = dateParts.length > 1 ? dateParts[1] : '';

          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () => setState(() => _selectedIdx = i),
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: isSelected
                      ? AppColors.lightAqua.withValues(alpha: 0.55)
                      : AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: isSelected
                        ? AppColors.deepBlue
                        : AppColors.borderLight,
                    width: isSelected ? 1.4 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: AppColors.darkNavy,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Text(
                            dayNum,
                            style: const TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.pureWhite,
                              height: 1.0,
                            ),
                          ),
                          if (monthShort.isNotEmpty) ...[
                            const SizedBox(height: 2),
                            Text(
                              monthShort,
                              style: const TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w600,
                                color: AppColors.pastelTurquoise,
                                height: 1.0,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.subjectSummary,
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            '${item.session} • ${item.timeRange} • ${item.room}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: AppColors.textSecondary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.borderLight),
                      ),
                      child: Text(
                        item.dayLabel.substring(0, 3),
                        style: const TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.deepBlue,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }
}

/// F-083 & F-084: QR Pengawas berlabel ruangan/sesi + rotasi berkala + jendela H-30 menit
class ProctorQrView extends StatefulWidget {
  const ProctorQrView({
    super.key,
    required this.room,
    required this.session,
    required this.isWindowActive,
    required this.onToggleWindowPreview,
    this.onGenerateToken,
  });

  final String room;
  final String session;
  final bool isWindowActive;
  final ValueChanged<bool> onToggleWindowPreview;
  final Future<String?> Function()? onGenerateToken;

  @override
  State<ProctorQrView> createState() => _ProctorQrViewState();
}

class _ProctorQrViewState extends State<ProctorQrView> {
  static const int _rotationSeconds = 30;
  static const int _manualCooldownSeconds = 5;
  Timer? _timer;
  int _secondsLeft = _rotationSeconds;
  int _refreshCooldown = 0;
  int _tokenCycle = 1;
  String? _serverToken;
  bool _refreshing = false;

  @override
  void initState() {
    super.initState();
    _refreshToken();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      if (_refreshCooldown > 0) {
        setState(() => _refreshCooldown -= 1);
      }
      if (!widget.isWindowActive) return;
      if (_secondsLeft <= 1) {
        _refreshToken();
      } else {
        setState(() => _secondsLeft -= 1);
      }
    });
  }

  Future<void> _refreshToken({bool manual = false}) async {
    if (_refreshing || (manual && _refreshCooldown > 0)) return;
    _refreshing = true;
    if (manual) {
      setState(() => _refreshCooldown = _manualCooldownSeconds);
    }
    String? remoteToken;
    if (widget.onGenerateToken != null) {
      try {
        remoteToken = await widget.onGenerateToken!();
      } catch (_) {}
    }
    if (!mounted) return;
    setState(() {
      _secondsLeft = _rotationSeconds;
      _tokenCycle += 1;
      if (remoteToken != null && remoteToken.isNotEmpty) {
        _serverToken = remoteToken;
      }
      _refreshing = false;
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String get _token =>
      _serverToken ??
      '${widget.room}-${widget.session.replaceAll(' ', '')}-T${_tokenCycle.toString().padLeft(3, '0')}';

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Column(
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Column(
              children: [
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  alignment: WrapAlignment.center,
                  children: [
                    _ChipBadge(
                      label: 'Ruang ${widget.room}',
                      bg: AppColors.darkNavy,
                      fg: AppColors.pureWhite,
                    ),
                    _ChipBadge(
                      label: widget.session,
                      bg: AppColors.lightAqua,
                      fg: AppColors.deepBlue,
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                if (!widget.isWindowActive) ...[
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.offWhite,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.schedule_rounded,
                      size: 46,
                      color: AppColors.coralRed,
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Belum ada QR aktif',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: AppColors.darkNavy,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'QR Pengawas aktif otomatis mulai 30 menit sebelum sesi dimulai.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.5,
                      color: AppColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                ] else ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.pureWhite,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: AppColors.darkNavy,
                        width: 2,
                      ),
                    ),
                    child: QrImageView(
                      data: _token,
                      version: QrVersions.auto,
                      size: 210,
                      gapless: true,
                      eyeStyle: const QrEyeStyle(
                        eyeShape: QrEyeShape.square,
                        color: AppColors.darkNavy,
                      ),
                      dataModuleStyle: const QrDataModuleStyle(
                        dataModuleShape: QrDataModuleShape.square,
                        color: AppColors.darkNavy,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    'Kode: $_token',
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.deepBlue,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(
                        Icons.refresh_rounded,
                        size: 15,
                        color: AppColors.mutedTeal,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        'Berganti otomatis dalam $_secondsLeft detik',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(999),
                    child: LinearProgressIndicator(
                      value: _secondsLeft / _rotationSeconds,
                      minHeight: 6,
                      backgroundColor: AppColors.lightAqua,
                      color: AppColors.darkNavy,
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'Dipakai untuk scan masuk ruangan, izin mulai mapel, dan serah jawaban.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 11.5,
                      color: AppColors.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: (_refreshing || _refreshCooldown > 0)
                        ? null
                        : () => _refreshToken(manual: true),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.deepBlue,
                      side: const BorderSide(color: AppColors.borderLight),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 8,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                    icon: const Icon(Icons.refresh_rounded, size: 16),
                    label: Text(
                      _refreshCooldown > 0
                          ? 'Tunggu $_refreshCooldown dtk'
                          : 'Perbarui QR',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Mode Pratinjau Waktu Aktif (H-30)',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.darkNavy,
                        ),
                      ),
                      Text(
                        'Simulasi sebelum server waktu aktif',
                        style: TextStyle(
                          fontSize: 11,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: widget.isWindowActive,
                  activeThumbColor: AppColors.darkNavy,
                  onChanged: widget.onToggleWindowPreview,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// F-085 & F-086: Daftar Peserta Ruangan + Filter cepat + Cari + Minta Buka Kunci
class ProctorParticipantsView extends StatefulWidget {
  const ProctorParticipantsView({
    super.key,
    required this.room,
    required this.isWindowActive,
    required this.participants,
    required this.onRequestUnlock,
  });

  final String room;
  final bool isWindowActive;
  final List<ProctorParticipant> participants;
  final void Function(ProctorParticipant participant, String kendala)
      onRequestUnlock;

  @override
  State<ProctorParticipantsView> createState() =>
      _ProctorParticipantsViewState();
}

class _ProctorParticipantsViewState extends State<ProctorParticipantsView> {
  final _searchCtrl = TextEditingController();
  ProctorParticipantStatus? _filterStatus;

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  void _toggleFilter(ProctorParticipantStatus status) {
    setState(() {
      _filterStatus = _filterStatus == status ? null : status;
    });
  }

  Color _statusColor(ProctorParticipantStatus status) {
    switch (status) {
      case ProctorParticipantStatus.terkunci:
        return AppColors.coralRed;
      case ProctorParticipantStatus.terputus:
        return const Color(0xFFC2781F);
      case ProctorParticipantStatus.menungguScan:
        return AppColors.deepBlue;
      case ProctorParticipantStatus.mengerjakan:
        return AppColors.mutedTeal;
      case ProctorParticipantStatus.hadir:
        return AppColors.darkNavy;
      case ProctorParticipantStatus.belumMasuk:
        return AppColors.gray;
      case ProctorParticipantStatus.selesai:
        return const Color(0xFF2E7D32);
    }
  }

  void _openUnlockSheet(BuildContext context, ProctorParticipant participant) {
    String selectedKendala = proctorKendalaOptions.first;
    final noteCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final isOther = selectedKendala == 'Lainnya';
          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                10,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 20,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        margin: const EdgeInsets.only(bottom: 14),
                        decoration: BoxDecoration(
                          color: AppColors.borderLight,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    const Text(
                      'Minta Buka Kunci',
                      style: TextStyle(
                        fontSize: 16.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${participant.name} • ${participant.className}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 12),
                    RadioGroup<String>(
                      groupValue: selectedKendala,
                      onChanged: (v) {
                        if (v != null) {
                          setModalState(() => selectedKendala = v);
                        }
                      },
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: proctorKendalaOptions
                            .map(
                              (opt) => RadioListTile<String>(
                                value: opt,
                                activeColor: AppColors.darkNavy,
                                contentPadding: EdgeInsets.zero,
                                dense: true,
                                title: Text(
                                  opt,
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                              ),
                            )
                            .toList(),
                      ),
                    ),
                    if (isOther) ...[
                      const SizedBox(height: 6),
                      TextField(
                        controller: noteCtrl,
                        maxLines: 2,
                        decoration: InputDecoration(
                          hintText: 'Tuliskan kendala singkat untuk admin...',
                          filled: true,
                          fillColor: AppColors.offWhite,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () {
                          final note = noteCtrl.text.trim();
                          final finalKendala = isOther && note.isNotEmpty
                              ? 'Lainnya: $note'
                              : selectedKendala;
                          Navigator.of(ctx).pop();
                          widget.onRequestUnlock(participant, finalKendala);
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.coralRed,
                          foregroundColor: AppColors.pureWhite,
                          padding: const EdgeInsets.symmetric(vertical: 13),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(999),
                          ),
                        ),
                        child: const Text(
                          'Kirim Permintaan ke Admin',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.isWindowActive) {
      return Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 38),
          decoration: BoxDecoration(
            color: AppColors.pureWhite,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppColors.borderLight),
          ),
          child: const Column(
            children: [
              Icon(
                Icons.groups_rounded,
                size: 40,
                color: AppColors.mutedTeal,
              ),
              SizedBox(height: 12),
              Text(
                'Belum ada daftar peserta aktif',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkNavy,
                ),
              ),
              SizedBox(height: 6),
              Text(
                'Daftar peserta ruangan aktif sejak 30 menit sebelum sesi dimulai.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12.5,
                  color: AppColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final sorted = List<ProctorParticipant>.from(widget.participants)
      ..sort((a, b) {
        final diff = statusPriority(a.status) - statusPriority(b.status);
        if (diff != 0) return diff;
        return a.name.compareTo(b.name);
      });

    final lockedCount = sorted
        .where((p) => p.status == ProctorParticipantStatus.terkunci)
        .length;
    final disconnectedCount = sorted
        .where((p) => p.status == ProctorParticipantStatus.terputus)
        .length;
    final workingCount = sorted
        .where((p) => p.status == ProctorParticipantStatus.mengerjakan)
        .length;
    final doneCount = sorted
        .where((p) => p.status == ProctorParticipantStatus.selesai)
        .length;

    final query = _searchCtrl.text.trim().toLowerCase();
    final filtered = sorted.where((p) {
      if (_filterStatus != null && p.status != _filterStatus) return false;
      if (query.isEmpty) return true;
      return p.name.toLowerCase().contains(query) ||
          p.className.toLowerCase().contains(query) ||
          p.subject.toLowerCase().contains(query);
    }).toList(growable: false);

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 4 kotak ringkasan yang sekaligus bisa di-tap untuk filter cepat
          Row(
            children: [
              Expanded(
                child: _FilterStatTap(
                  label: 'Terkunci',
                  value: '$lockedCount',
                  color: AppColors.coralRed,
                  selected: _filterStatus == ProctorParticipantStatus.terkunci,
                  onTap: () => _toggleFilter(ProctorParticipantStatus.terkunci),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _FilterStatTap(
                  label: 'Terputus',
                  value: '$disconnectedCount',
                  color: const Color(0xFFC2781F),
                  selected: _filterStatus == ProctorParticipantStatus.terputus,
                  onTap: () => _toggleFilter(ProctorParticipantStatus.terputus),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _FilterStatTap(
                  label: 'Aktif',
                  value: '$workingCount',
                  color: AppColors.mutedTeal,
                  selected:
                      _filterStatus == ProctorParticipantStatus.mengerjakan,
                  onTap: () =>
                      _toggleFilter(ProctorParticipantStatus.mengerjakan),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _FilterStatTap(
                  label: 'Selesai',
                  value: '$doneCount',
                  color: const Color(0xFF2E7D32),
                  selected: _filterStatus == ProctorParticipantStatus.selesai,
                  onTap: () => _toggleFilter(ProctorParticipantStatus.selesai),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Kolom cari siswa
          TextField(
            controller: _searchCtrl,
            onChanged: (_) => setState(() {}),
            decoration: InputDecoration(
              hintText: 'Cari nama atau kelas...',
              prefixIcon: const Icon(
                Icons.search_rounded,
                size: 20,
                color: AppColors.textSecondary,
              ),
              suffixIcon: _searchCtrl.text.isNotEmpty
                  ? IconButton(
                      onPressed: () {
                        _searchCtrl.clear();
                        setState(() {});
                      },
                      icon: const Icon(
                        Icons.close_rounded,
                        size: 18,
                        color: AppColors.textSecondary,
                      ),
                    )
                  : null,
              filled: true,
              fillColor: AppColors.pureWhite,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14,
                vertical: 11,
              ),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.borderLight),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(14),
                borderSide: const BorderSide(color: AppColors.borderLight),
              ),
            ),
          ),
          const SizedBox(height: 10),

          Row(
            children: [
              Expanded(
                child: Text(
                  _filterStatus == null
                      ? 'Ruang ${widget.room} • ${filtered.length} Peserta'
                      : 'Filter: ${statusLabel(_filterStatus!)} (${filtered.length})',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
              if (_filterStatus != null)
                InkWell(
                  onTap: () => setState(() => _filterStatus = null),
                  child: const Text(
                    'Tampilkan semua',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.deepBlue,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          if (filtered.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 28, horizontal: 16),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'Tidak ada peserta yang cocok dengan filter atau pencarian.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12.5,
                  color: AppColors.textSecondary,
                ),
              ),
            )
          else
            ...filtered.map((p) {
              final color = _statusColor(p.status);
              final isLocked = p.status == ProctorParticipantStatus.terkunci;
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: isLocked
                        ? AppColors.coralRed.withValues(alpha: 0.45)
                        : AppColors.borderLight,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                p.name,
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.darkNavy,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '${p.className} • ${p.subject}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        _ChipBadge(
                          label: statusLabel(p.status),
                          bg: color.withValues(alpha: 0.14),
                          fg: color,
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      alignment: WrapAlignment.spaceBetween,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        Text(
                          'Pelanggaran: ${p.violationCount}×',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: p.violationCount > 0
                                ? AppColors.coralRed
                                : AppColors.textSecondary,
                          ),
                        ),
                        if (isLocked &&
                            p.unlockStatus == UnlockRequestStatus.none)
                          SizedBox(
                            height: 32,
                            child: ElevatedButton.icon(
                              onPressed: () => _openUnlockSheet(context, p),
                              icon: const Icon(
                                Icons.lock_open_rounded,
                                size: 14,
                              ),
                              label: const Text(
                                'Minta Buka Kunci',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppColors.coralRed,
                                foregroundColor: AppColors.pureWhite,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(999),
                                ),
                              ),
                            ),
                          ),
                        if (p.unlockStatus != UnlockRequestStatus.none)
                          _ChipBadge(
                            label:
                                'Buka kunci: ${unlockStatusLabel(p.unlockStatus)}',
                            bg: p.unlockStatus == UnlockRequestStatus.dibuka
                                ? AppColors.mutedTeal.withValues(alpha: 0.2)
                                : AppColors.coralRed.withValues(alpha: 0.14),
                            fg: p.unlockStatus == UnlockRequestStatus.dibuka
                                ? AppColors.deepBlue
                                : AppColors.coralRed,
                          ),
                      ],
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _FilterStatTap extends StatelessWidget {
  const _FilterStatTap({
    required this.label,
    required this.value,
    required this.color,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String value;
  final Color color;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        decoration: BoxDecoration(
          color: selected ? color.withValues(alpha: 0.12) : AppColors.pureWhite,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? color : AppColors.borderLight,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                color: selected ? color : AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// F-087: Form & Riwayat Laporan Pengawas (picker siswa searchable + chip cepat)
class ProctorReportView extends StatefulWidget {
  const ProctorReportView({
    super.key,
    required this.participants,
    required this.reports,
    required this.onSubmitReport,
  });

  final List<ProctorParticipant> participants;
  final List<ProctorSentReport> reports;
  final void Function(String note, String? studentName) onSubmitReport;

  @override
  State<ProctorReportView> createState() => _ProctorReportViewState();
}

class _ProctorReportViewState extends State<ProctorReportView> {
  static const List<String> _categories = [
    'Jaringan / Wi-Fi',
    'Perangkat / HP',
    'Izin / UKS',
    'Listrik',
    'Lainnya',
  ];

  final TextEditingController _noteController = TextEditingController();
  String? _selectedStudent;
  String? _selectedCategory;

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  void _openStudentPicker() {
    final searchCtrl = TextEditingController();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final q = searchCtrl.text.trim().toLowerCase();
          final matches = widget.participants.where((p) {
            if (q.isEmpty) return true;
            return p.name.toLowerCase().contains(q) ||
                p.className.toLowerCase().contains(q);
          }).toList(growable: false);

          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                20,
                10,
                20,
                MediaQuery.of(ctx).viewInsets.bottom + 16,
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(ctx).height * 0.65,
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        margin: const EdgeInsets.only(bottom: 14),
                        decoration: BoxDecoration(
                          color: AppColors.borderLight,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                    ),
                    const Text(
                      'Pilih Siswa Terkait',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      controller: searchCtrl,
                      onChanged: (_) => setModalState(() {}),
                      decoration: InputDecoration(
                        hintText: 'Cari nama atau kelas...',
                        prefixIcon: const Icon(
                          Icons.search_rounded,
                          size: 20,
                          color: AppColors.textSecondary,
                        ),
                        filled: true,
                        fillColor: AppColors.offWhite,
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 11,
                        ),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide:
                              const BorderSide(color: AppColors.borderLight),
                        ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide:
                              const BorderSide(color: AppColors.borderLight),
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Flexible(
                      child: ListView(
                        shrinkWrap: true,
                        children: [
                          ListTile(
                            contentPadding:
                                const EdgeInsets.symmetric(horizontal: 6),
                            leading: Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: AppColors.lightAqua,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: const Icon(
                                Icons.meeting_room_rounded,
                                size: 18,
                                color: AppColors.deepBlue,
                              ),
                            ),
                            title: const Text(
                              'Umum / tanpa siswa tertentu',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.darkNavy,
                              ),
                            ),
                            trailing: _selectedStudent == null
                                ? const Icon(
                                    Icons.check_circle_rounded,
                                    color: AppColors.deepBlue,
                                    size: 20,
                                  )
                                : null,
                            onTap: () {
                              setState(() => _selectedStudent = null);
                              Navigator.of(ctx).pop();
                            },
                          ),
                          const Divider(height: 1, color: AppColors.borderLight),
                          ...matches.map((p) {
                            final selected = _selectedStudent == p.name;
                            return ListTile(
                              contentPadding:
                                  const EdgeInsets.symmetric(horizontal: 6),
                              leading: Container(
                                width: 36,
                                height: 36,
                                decoration: BoxDecoration(
                                  color: selected
                                      ? AppColors.darkNavy
                                      : AppColors.offWhite,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Icon(
                                  Icons.person_rounded,
                                  size: 18,
                                  color: selected
                                      ? AppColors.pureWhite
                                      : AppColors.deepBlue,
                                ),
                              ),
                              title: Text(
                                p.name,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.darkNavy,
                                ),
                              ),
                              subtitle: Text(
                                p.className,
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                              trailing: selected
                                  ? const Icon(
                                      Icons.check_circle_rounded,
                                      color: AppColors.deepBlue,
                                      size: 20,
                                    )
                                  : null,
                              onTap: () {
                                setState(() => _selectedStudent = p.name);
                                Navigator.of(ctx).pop();
                              },
                            );
                          }),
                          if (matches.isEmpty)
                            const Padding(
                              padding: EdgeInsets.symmetric(vertical: 20),
                              child: Center(
                                child: Text(
                                  'Siswa tidak ditemukan.',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  void _toggleCategory(String category) {
    setState(() {
      _selectedCategory = _selectedCategory == category ? null : category;
    });
  }

  DateTime? _lastSubmitAt;

  void _submit() {
    final now = DateTime.now();
    if (_lastSubmitAt != null &&
        now.difference(_lastSubmitAt!).inMilliseconds < 600) {
      return;
    }
    final text = _noteController.text.trim();
    if (text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Isi catatan laporan terlebih dahulu.'),
        ),
      );
      return;
    }
    _lastSubmitAt = now;
    final finalNote =
        _selectedCategory != null ? '[$_selectedCategory] $text' : text;
    widget.onSubmitReport(finalNote, _selectedStudent);
    _noteController.clear();
    setState(() {
      _selectedStudent = null;
      _selectedCategory = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.borderLight),
              boxShadow: [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(alpha: 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Kirim Laporan Baru',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Siswa terkait (opsional)',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 6),
                InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: _openStudentPicker,
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.offWhite,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.borderLight),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _selectedStudent == null
                              ? Icons.meeting_room_rounded
                              : Icons.person_rounded,
                          size: 18,
                          color: AppColors.deepBlue,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            _selectedStudent ?? 'Umum / tanpa siswa tertentu',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.darkNavy,
                            ),
                          ),
                        ),
                        const Icon(
                          Icons.keyboard_arrow_down_rounded,
                          size: 20,
                          color: AppColors.textSecondary,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                const Text(
                  'Kategori kejadian (opsional)',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: _categories.map((cat) {
                    final selected = _selectedCategory == cat;
                    return InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () => _toggleCategory(cat),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 11,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: selected
                              ? AppColors.darkNavy
                              : AppColors.lightAqua,
                          borderRadius: BorderRadius.circular(999),
                          border: Border.all(
                            color: selected
                                ? AppColors.darkNavy
                                : AppColors.mutedTeal.withValues(alpha: 0.4),
                          ),
                        ),
                        child: Text(
                          cat,
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: selected
                                ? AppColors.pureWhite
                                : AppColors.deepBlue,
                          ),
                        ),
                      ),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _noteController,
                  minLines: 3,
                  maxLines: 5,
                  decoration: InputDecoration(
                    hintText: 'Ceritakan kejadian singkat di ruangan...',
                    hintStyle: const TextStyle(
                      fontSize: 13,
                      color: AppColors.gray,
                    ),
                    filled: true,
                    fillColor: AppColors.offWhite,
                    contentPadding: const EdgeInsets.all(14),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide:
                          const BorderSide(color: AppColors.borderLight),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide:
                          const BorderSide(color: AppColors.borderLight),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(
                        color: AppColors.deepBlue,
                        width: 1.4,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    onPressed: _submit,
                    icon: const Icon(Icons.send_rounded, size: 16),
                    label: const Text(
                      'Kirim Laporan',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.darkNavy,
                      foregroundColor: AppColors.pureWhite,
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Text(
            'Riwayat Laporan (${widget.reports.length})',
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
          const SizedBox(height: 8),
          if (widget.reports.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'Belum ada laporan yang terkirim.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textSecondary),
              ),
            )
          else
            ...widget.reports.map((rep) {
              final isGeneral = rep.studentName == null;
              return Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 34,
                          height: 34,
                          decoration: BoxDecoration(
                            color: AppColors.lightAqua,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Icon(
                            isGeneral
                                ? Icons.meeting_room_rounded
                                : Icons.person_rounded,
                            size: 18,
                            color: AppColors.deepBlue,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                rep.studentName ?? 'Umum Ruangan',
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.darkNavy,
                                ),
                              ),
                              Text(
                                rep.time,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: AppColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const _ChipBadge(
                          label: 'Terkirim',
                          bg: Color(0xFFE6F7F0),
                          fg: Color(0xFF1A7F5A),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Text(
                      rep.note,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.deepBlue,
                        height: 1.45,
                      ),
                    ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _ChipBadge extends StatelessWidget {
  const _ChipBadge({
    required this.label,
    required this.bg,
    required this.fg,
  });

  final String label;
  final Color bg;
  final Color fg;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: fg,
        ),
      ),
    );
  }
}
