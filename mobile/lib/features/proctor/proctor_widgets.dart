import 'dart:async';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import '../../theme/app_colors.dart';
import 'proctor_models.dart';

/// F-082: Tampilan Jadwal Tugas Mengawas (Seminggu)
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
  static const List<String> _days = [
    'Sen',
    'Sel',
    'Rab',
    'Kam',
    'Jum',
    'Sab',
  ];
  int _selectedDay = 0;

  @override
  Widget build(BuildContext context) {
    if (widget.schedules.isEmpty) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 16),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: const Text(
          'Belum ada tugas mengawas',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary,
          ),
        ),
      );
    }

    final dayItems = widget.schedules
        .where((s) => s.dayIndex == _selectedDay)
        .toList(growable: false);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(16),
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
          Row(
            children: List.generate(_days.length, (i) {
              final hasTask = widget.schedules.any((s) => s.dayIndex == i);
              final selected = _selectedDay == i;
              return Expanded(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 2.5),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(10),
                    onTap: () => setState(() => _selectedDay = i),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: BoxDecoration(
                        color: selected
                            ? AppColors.darkNavy
                            : AppColors.offWhite,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: selected
                              ? AppColors.darkNavy
                              : AppColors.borderLight,
                        ),
                      ),
                      child: Column(
                        children: [
                          Text(
                            _days[i],
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: selected
                                  ? AppColors.pureWhite
                                  : AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Container(
                            width: 5,
                            height: 5,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: hasTask
                                  ? (selected
                                      ? AppColors.pastelTurquoise
                                      : AppColors.coralRed)
                                  : Colors.transparent,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }),
          ),
          const SizedBox(height: 12),
          if (dayItems.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 10),
              child: Center(
                child: Text(
                  'Tidak ada tugas',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textSecondary,
                  ),
                ),
              ),
            )
          else
            ...dayItems.map(
              (item) => Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.offWhite,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.darkNavy,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        item.room,
                        style: const TextStyle(
                          fontSize: 13,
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
                          Text(
                            '${item.session} • ${item.dateLabel}',
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${item.timeRange} WIB • ${item.subjectSummary}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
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
  });

  final String room;
  final String session;
  final bool isWindowActive;
  final ValueChanged<bool> onToggleWindowPreview;

  @override
  State<ProctorQrView> createState() => _ProctorQrViewState();
}

class _ProctorQrViewState extends State<ProctorQrView> {
  static const int _rotationSeconds = 30;
  Timer? _timer;
  int _secondsLeft = _rotationSeconds;
  int _tokenCycle = 1;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted || !widget.isWindowActive) return;
      setState(() {
        if (_secondsLeft <= 1) {
          _secondsLeft = _rotationSeconds;
          _tokenCycle += 1;
        } else {
          _secondsLeft -= 1;
        }
      });
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String get _token =>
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
                    'QR Pengawas aktif otomatis mulai 30 menit sebelum sesi dimulai (F-084).',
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

/// F-085 & F-086: Daftar Peserta Ruangan + Minta Buka Kunci
class ProctorParticipantsView extends StatelessWidget {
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
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Minta Buka Kunci (F-086)',
                  style: const TextStyle(
                    fontSize: 16,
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
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: () {
                      Navigator.of(ctx).pop();
                      onRequestUnlock(participant, selectedKendala);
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
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!isWindowActive) {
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
                'Daftar peserta ruangan aktif sejak 30 menit sebelum sesi dimulai (F-084).',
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

    final sorted = List<ProctorParticipant>.from(participants)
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

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: _MiniStatCard(
                  label: 'Terkunci',
                  value: '$lockedCount',
                  color: AppColors.coralRed,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _MiniStatCard(
                  label: 'Terputus',
                  value: '$disconnectedCount',
                  color: const Color(0xFFC2781F),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _MiniStatCard(
                  label: 'Aktif',
                  value: '$workingCount',
                  color: AppColors.mutedTeal,
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _MiniStatCard(
                  label: 'Selesai',
                  value: '$doneCount',
                  color: const Color(0xFF2E7D32),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            'Ruang $room • ${sorted.length} Peserta (tanpa soal & jawaban)',
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 8),
          ...sorted.map((p) {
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

/// F-087: Form & Riwayat Laporan Pengawas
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
  final TextEditingController _noteController = TextEditingController();
  String? _selectedStudent;

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  void _submit() {
    final text = _noteController.text.trim();
    if (text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Isi catatan laporan terlebih dahulu.'),
        ),
      );
      return;
    }
    widget.onSubmitReport(text, _selectedStudent);
    _noteController.clear();
    setState(() => _selectedStudent = null);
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
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Kirim Laporan Baru (F-087)',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String?>(
                  initialValue: _selectedStudent,
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: 'Siswa terkait (opsional)',
                    filled: true,
                    fillColor: AppColors.offWhite,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(
                        color: AppColors.deepBlue,
                      ),
                    ),
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 10,
                    ),
                  ),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('Umum / tanpa siswa tertentu'),
                    ),
                    ...widget.participants.map(
                      (p) => DropdownMenuItem<String?>(
                        value: p.name,
                        child: Text('${p.name} (${p.className})'),
                      ),
                    ),
                  ],
                  onChanged: (v) => setState(() => _selectedStudent = v),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _noteController,
                  minLines: 3,
                  maxLines: 5,
                  decoration: InputDecoration(
                    hintText: 'Tuliskan kejadian di ruangan selain terkunci...',
                    filled: true,
                    fillColor: AppColors.offWhite,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                      borderSide: const BorderSide(
                        color: AppColors.deepBlue,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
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
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Riwayat Laporan Terkirim',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
          const SizedBox(height: 8),
          if (widget.reports.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'Belum ada laporan yang terkirim.',
                textAlign: TextAlign.center,
                style: TextStyle(color: AppColors.textSecondary),
              ),
            )
          else
            ...widget.reports.map(
              (rep) => Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          rep.studentName ?? 'Umum Ruangan',
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkNavy,
                          ),
                        ),
                        const Spacer(),
                        Text(
                          rep.time,
                          style: const TextStyle(
                            fontSize: 11,
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      rep.note,
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.deepBlue,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ),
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

class _MiniStatCard extends StatelessWidget {
  const _MiniStatCard({
    required this.label,
    required this.value,
    required this.color,
  });

  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              color: AppColors.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}
