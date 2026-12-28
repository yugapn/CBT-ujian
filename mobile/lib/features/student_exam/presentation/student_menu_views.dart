import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../domain/exam_models.dart';

/// F-053: Jadwal Ujian Siswa dalam tampilan tabel matriks (seperti tampilan web):
/// Kolom kiri tetap (`JAM KE-`, `PUKUL`), kolom tanggal dapat digeser ke kanan,
/// sel berisi mapel diberi warna kuning lembut, dan sel kosong berwarna abu-abu.
class StudentScheduleView extends StatefulWidget {
  const StudentScheduleView({
    super.key,
    required this.futureSchedules,
  });

  final Future<List<ExamScheduleItem>> futureSchedules;

  @override
  State<StudentScheduleView> createState() => _StudentScheduleViewState();
}

class _StudentScheduleViewState extends State<StudentScheduleView> {
  String? _selectedId;

  static bool _isSameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;

  String _dayNameUpper(int weekday) {
    const names = [
      'SENIN',
      'SELASA',
      'RABU',
      'KAMIS',
      'JUMAT',
      'SABTU',
      'MINGGU',
    ];
    return names[(weekday - 1).clamp(0, 6)];
  }

  String _monthShort(int month) {
    const names = [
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
    return names[(month - 1).clamp(0, 11)];
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<ExamScheduleItem>>(
      future: widget.futureSchedules,
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return const Padding(
            padding: EdgeInsets.all(40),
            child: Center(child: CircularProgressIndicator()),
          );
        }

        final all = snapshot.data!;
        if (all.isEmpty) {
          return const _EmptyInfoCard(
            icon: Icons.calendar_month_rounded,
            title: 'Jadwal Ujian',
            message: 'Belum ada jadwal ujian',
          );
        }

        // Bangun daftar tanggal berurutan dari ujian paling awal s.d. +5 hari
        final sorted = [...all]..sort((a, b) => a.date.compareTo(b.date));
        final firstDate = DateTime(
          sorted.first.date.year,
          sorted.first.date.month,
          sorted.first.date.day,
        );
        final lastDate = DateTime(
          sorted.last.date.year,
          sorted.last.date.month,
          sorted.last.date.day,
        );
        final spanDays = lastDate.difference(firstDate).inDays + 1;
        final totalCols = spanDays < 6 ? 6 : spanDays;
        final dates = List<DateTime>.generate(
          totalCols,
          (i) => firstDate.add(Duration(days: i)),
        );

        // Daftar jam-ke unik (minimal 1 & 2 agar rapi seperti matriks web)
        final periodSet = <int>{1, 2, ...all.map((e) => e.period)};
        final periods = periodSet.toList()..sort();

        String timeForPeriod(int p) {
          for (final item in all) {
            if (item.period == p) return item.timeRangeLabel;
          }
          if (p == 1) return '07.30 - 09.00';
          if (p == 2) return '09.00 - 10.30';
          return '-';
        }

        ExamScheduleItem? findCell(DateTime d, int p) {
          for (final item in all) {
            if (_isSameDay(item.date, d) && item.period == p) return item;
          }
          return null;
        }

        const headerBg = Color(0xFFE6F0FA);
        const filledCellBg = Color(0xFFFEF3C7);
        const filledAccent = Color(0xFFD97706);
        const emptyCellBg = Color(0xFFF1F5F9);
        const borderColor = Color(0xFFCBD5E1);
        const rowH = 62.0;
        const headerH = 52.0;
        const dateColW = 118.0;
        final today = DateTime.now();

        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Bar info kelas + petunjuk geser (putih solid, kontras tinggi!)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 10,
                ),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: AppColors.softAqua.withValues(alpha: 0.9),
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.darkNavy.withValues(alpha: 0.06),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: const Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.swipe_rounded,
                      size: 16,
                      color: AppColors.deepBlue,
                    ),
                    SizedBox(width: 8),
                    Text(
                      'Geser tabel ke kanan untuk tanggal lain →',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: AppColors.deepBlue,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // Tabel matriks rapi (kolom kiri fixed, kolom tanggal scroll horizontal)
              Container(
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: borderColor, width: 1),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.darkNavy.withValues(alpha: 0.07),
                      blurRadius: 14,
                      offset: const Offset(0, 5),
                    ),
                  ],
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(13),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Kolom kiri tetap: JAM KE- & PUKUL
                      Column(
                        children: [
                          Row(
                            children: [
                              _MatrixCell(
                                width: 46,
                                height: headerH,
                                color: headerBg,
                                borderColor: borderColor,
                                child: const Text(
                                  'JAM\nKE-',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                    height: 1.15,
                                  ),
                                ),
                              ),
                              _MatrixCell(
                                width: 84,
                                height: headerH,
                                color: headerBg,
                                borderColor: borderColor,
                                child: const Text(
                                  'PUKUL',
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          for (final p in periods)
                            Row(
                              children: [
                                _MatrixCell(
                                  width: 46,
                                  height: rowH,
                                  color: AppColors.offWhite,
                                  borderColor: borderColor,
                                  child: Text(
                                    '$p',
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkNavy,
                                    ),
                                  ),
                                ),
                                _MatrixCell(
                                  width: 84,
                                  height: rowH,
                                  color: AppColors.offWhite,
                                  borderColor: borderColor,
                                  child: Text(
                                    timeForPeriod(p),
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.deepBlue,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                        ],
                      ),

                      // Kolom tanggal scrollable horizontal
                      Expanded(
                        child: SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Column(
                            children: [
                              Row(
                                children: [
                                  for (final d in dates)
                                    _MatrixCell(
                                      width: dateColW,
                                      height: headerH,
                                      color: _isSameDay(d, today)
                                          ? AppColors.pastelTurquoise
                                          : headerBg,
                                      borderColor: borderColor,
                                      child: Column(
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
                                        children: [
                                          Text(
                                            _dayNameUpper(d.weekday),
                                            style: const TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w800,
                                              color: AppColors.darkNavy,
                                            ),
                                          ),
                                          const SizedBox(height: 1),
                                          Text(
                                            '${d.day.toString().padLeft(2, '0')}-${_monthShort(d.month)}-${(d.year % 100).toString().padLeft(2, '0')}',
                                            style: const TextStyle(
                                              fontSize: 10,
                                              fontWeight: FontWeight.w600,
                                              color: AppColors.deepBlue,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                ],
                              ),
                              for (final p in periods)
                                Row(
                                  children: [
                                    for (final d in dates)
                                      Builder(
                                        builder: (context) {
                                          final item = findCell(d, p);
                                          if (item == null) {
                                            return _MatrixCell(
                                              width: dateColW,
                                              height: rowH,
                                              color: emptyCellBg,
                                              borderColor: borderColor,
                                              child: const Text(
                                                '—',
                                                style: TextStyle(
                                                  fontSize: 13,
                                                  color: AppColors.gray,
                                                ),
                                              ),
                                            );
                                          }
                                          final isSelected = _selectedId == item.id ||
                                              (_selectedId == null &&
                                                  item.id == sorted.first.id);
                                          return _MatrixCell(
                                            width: dateColW,
                                            height: rowH,
                                            color: isSelected
                                                ? const Color(0xFFFDE68A)
                                                : filledCellBg,
                                            borderColor: borderColor,
                                            child: InkWell(
                                              onTap: () => setState(
                                                () => _selectedId = item.id,
                                              ),
                                              child: Container(
                                                width: double.infinity,
                                                height: double.infinity,
                                                padding:
                                                    const EdgeInsets.symmetric(
                                                  horizontal: 7,
                                                  vertical: 5,
                                                ),
                                                decoration: BoxDecoration(
                                                  border: Border(
                                                    left: BorderSide(
                                                      color: isSelected
                                                          ? AppColors.darkNavy
                                                          : filledAccent,
                                                      width: isSelected ? 4 : 3,
                                                    ),
                                                  ),
                                                ),
                                                child: Column(
                                                  mainAxisAlignment:
                                                      MainAxisAlignment.center,
                                                  children: [
                                                    Text(
                                                      item.subjectName
                                                          .toUpperCase(),
                                                      maxLines: 2,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      textAlign:
                                                          TextAlign.center,
                                                      style: const TextStyle(
                                                        fontSize: 10.5,
                                                        fontWeight:
                                                            FontWeight.w800,
                                                        color:
                                                            AppColors.darkNavy,
                                                        height: 1.15,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ),
                                          );
                                        },
                                      ),
                                  ],
                                ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Legenda warna rapi
              const Row(
                children: [
                  _ScheduleLegend(
                    color: filledCellBg,
                    label: 'Ada ujian',
                  ),
                  SizedBox(width: 16),
                  _ScheduleLegend(
                    color: emptyCellBg,
                    label: 'Tidak ada ujian',
                  ),
                  Spacer(),
                  Text(
                    'Ketuk sel untuk detail',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // 1 baris ringkas: Ujian aktif / berikutnya
              Builder(
                builder: (context) {
                  ExamScheduleItem? nextItem;
                  bool isOngoing = false;
                  for (final item in sorted) {
                    if (!today.isBefore(item.startTime) &&
                        today.isBefore(item.endTime)) {
                      nextItem = item;
                      isOngoing = true;
                      break;
                    }
                    if (today.isBefore(item.startTime)) {
                      nextItem = item;
                      break;
                    }
                  }
                  if (nextItem == null) return const SizedBox.shrink();
                  return Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: 14),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    decoration: BoxDecoration(
                      color: isOngoing
                          ? AppColors.pastelTurquoise.withValues(alpha: 0.7)
                          : AppColors.lightAqua,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: isOngoing
                            ? AppColors.mutedTeal
                            : AppColors.softAqua,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          isOngoing
                              ? Icons.play_circle_outline_rounded
                              : Icons.schedule_rounded,
                          size: 16,
                          color: AppColors.deepBlue,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            isOngoing
                                ? 'Berlangsung: ${nextItem.subjectName} • ${nextItem.timeRangeLabel}'
                                : 'Berikutnya: ${nextItem.subjectName} • ${nextItem.date.day} ${_monthShort(nextItem.date.month)} (${nextItem.timeRangeLabel})',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),

              // Daftar ringkas semua jadwal ujian (tanpa duplikasi kartu detail)
              Padding(
                padding: const EdgeInsets.only(left: 2, bottom: 8),
                child: Text(
                  'Daftar Jadwal (${sorted.length} Ujian)',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
              ),
              for (final item in sorted)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Material(
                    color: (_selectedId == item.id ||
                            (_selectedId == null && item.id == sorted.first.id))
                        ? AppColors.lightAqua
                        : AppColors.pureWhite,
                    borderRadius: BorderRadius.circular(14),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () => setState(() => _selectedId = item.id),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 11,
                        ),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: (_selectedId == item.id ||
                                    (_selectedId == null &&
                                        item.id == sorted.first.id))
                                ? AppColors.deepBlue
                                : AppColors.borderLight,
                          ),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 44,
                              padding: const EdgeInsets.symmetric(vertical: 6),
                              decoration: BoxDecoration(
                                color: AppColors.darkNavy,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Column(
                                children: [
                                  Text(
                                    '${item.date.day}',
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.pureWhite,
                                      height: 1.0,
                                    ),
                                  ),
                                  Text(
                                    _monthShort(item.date.month),
                                    style: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.pastelTurquoise,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item.subjectName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkNavy,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Jam ${item.period} • ${item.timeRangeLabel} • ${item.roomCode}',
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
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _MatrixCell extends StatelessWidget {
  const _MatrixCell({
    required this.width,
    required this.height,
    required this.color,
    required this.borderColor,
    required this.child,
  });

  final double width;
  final double height;
  final Color color;
  final Color borderColor;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: color,
        border: Border(
          right: BorderSide(color: borderColor, width: 0.7),
          bottom: BorderSide(color: borderColor, width: 0.7),
        ),
      ),
      child: child,
    );
  }
}

class _ScheduleLegend extends StatelessWidget {
  const _ScheduleLegend({required this.color, required this.label});

  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 14,
          height: 14,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(3),
            border: Border.all(
              color: const Color(0xFF334155).withValues(alpha: 0.5),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }
}

/// F-055: Hasil Ujian Siswa (tidak menampilkan jawaban per soal / tanda verif).
class StudentResultsView extends StatelessWidget {
  const StudentResultsView({
    super.key,
    required this.futureResults,
  });

  final Future<List<ExamResultItem>> futureResults;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<ExamResultItem>>(
      future: futureResults,
      builder: (context, snapshot) {
        if (!snapshot.hasData) {
          return const Padding(
            padding: EdgeInsets.all(40),
            child: Center(child: CircularProgressIndicator()),
          );
        }
        final items = snapshot.data!;
        if (items.isEmpty) {
          return const _EmptyInfoCard(
            icon: Icons.bar_chart_rounded,
            title: 'Hasil Ujian',
            message: 'Belum ada hasil ujian',
          );
        }

        final published = items.where((e) => e.published).toList();
        final heldCount = items.length - published.length;
        final avgScore = published.isEmpty
            ? null
            : published
                    .map((e) => e.score ?? 0)
                    .reduce((a, b) => a + b) /
                published.length;

        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Column(
            children: [
              // Ringkasan singkat hasil ujian yang menempel halus di atas wave
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 14),
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(
                    color: AppColors.softAqua.withValues(alpha: 0.9),
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.darkNavy.withValues(alpha: 0.08),
                      blurRadius: 16,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    _ResultStatTile(
                      label: 'Rata-rata',
                      value: avgScore == null
                          ? '—'
                          : avgScore.toStringAsFixed(0),
                      color: AppColors.darkNavy,
                      bg: AppColors.pastelTurquoise.withValues(alpha: 0.65),
                    ),
                    const SizedBox(width: 8),
                    _ResultStatTile(
                      label: 'Diumumkan',
                      value: '${published.length}',
                      color: AppColors.deepBlue,
                      bg: AppColors.lightAqua,
                    ),
                    const SizedBox(width: 8),
                    _ResultStatTile(
                      label: 'Ditahan',
                      value: '$heldCount',
                      color: AppColors.coralRed,
                      bg: AppColors.coralSoft.withValues(alpha: 0.16),
                    ),
                  ],
                ),
              ),
              for (final item in items)
                Container(
                  width: double.infinity,
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(15),
                  decoration: BoxDecoration(
                    color: AppColors.pureWhite,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: item.published
                          ? AppColors.softAqua
                          : AppColors.coralSoft.withValues(alpha: 0.45),
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.darkNavy.withValues(alpha: 0.05),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 4,
                        height: 52,
                        decoration: BoxDecoration(
                          color: item.published
                              ? AppColors.mutedTeal
                              : AppColors.coralRed,
                          borderRadius: BorderRadius.circular(999),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.examName,
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.mutedTeal,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              item.subjectName,
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkNavy,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              item.published
                                  ? 'Benar ${item.correctCount ?? 0} dari ${item.totalQuestions ?? 0} soal'
                                  : 'Belum diumumkan',
                              style: TextStyle(
                                fontSize: 12.5,
                                color: item.published
                                    ? AppColors.textSecondary
                                    : AppColors.coralRed,
                                fontWeight: item.published
                                    ? FontWeight.w500
                                    : FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (item.published)
                        Container(
                          width: 56,
                          height: 56,
                          decoration: BoxDecoration(
                            color: AppColors.pastelTurquoise,
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(
                              color: AppColors.mutedTeal.withValues(alpha: 0.35),
                            ),
                          ),
                          child: Center(
                            child: Text(
                              (item.score ?? 0).toStringAsFixed(0),
                              style: const TextStyle(
                                fontSize: 21,
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkNavy,
                              ),
                            ),
                          ),
                        )
                      else
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 11,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.coralSoft.withValues(alpha: 0.16),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Text(
                            'Ditahan',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.coralRed,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _ResultStatTile extends StatelessWidget {
  const _ResultStatTile({
    required this.label,
    required this.value,
    required this.color,
    required this.bg,
  });

  final String label;
  final String value;
  final Color color;
  final Color bg;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(13),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: color,
              ),
            ),
            const SizedBox(height: 1),
            Text(
              label,
              style: const TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// F-054 (P1): Bottom sheet / modal daftar Kisi-kisi berstatus Terbit + Unduh PDF.
Future<void> showBlueprintsSheet(
  BuildContext context, {
  required Future<List<ExamBlueprint>> futureBlueprints,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.pureWhite,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
    ),
    builder: (context) {
      return DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.72,
        maxChildSize: 0.92,
        minChildSize: 0.45,
        builder: (context, scrollController) {
          return FutureBuilder<List<ExamBlueprint>>(
            future: futureBlueprints,
            builder: (context, snapshot) {
              return Column(
                children: [
                  const SizedBox(height: 12),
                  Container(
                    width: 44,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.softAqua,
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(20, 16, 20, 8),
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        'Kisi-kisi Ujian (Terbit)',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w800,
                          color: AppColors.darkNavy,
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: !snapshot.hasData
                        ? const Center(child: CircularProgressIndicator())
                        : snapshot.data!.isEmpty
                            ? const Center(
                                child: Text('Belum ada kisi-kisi yang terbit'),
                              )
                            : ListView.builder(
                                controller: scrollController,
                                padding:
                                    const EdgeInsets.fromLTRB(20, 6, 20, 24),
                                itemCount: snapshot.data!.length,
                                itemBuilder: (context, idx) {
                                  final bp = snapshot.data![idx];
                                  return Container(
                                    margin: const EdgeInsets.only(bottom: 14),
                                    padding: const EdgeInsets.all(14),
                                    decoration: BoxDecoration(
                                      color: AppColors.offWhite,
                                      borderRadius: BorderRadius.circular(16),
                                      border: Border.all(
                                        color: AppColors.borderLight,
                                      ),
                                    ),
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Expanded(
                                              child: Column(
                                                crossAxisAlignment:
                                                    CrossAxisAlignment.start,
                                                children: [
                                                  Text(
                                                    bp.subjectName,
                                                    style: const TextStyle(
                                                      fontSize: 15,
                                                      fontWeight:
                                                          FontWeight.w800,
                                                      color: AppColors.darkNavy,
                                                    ),
                                                  ),
                                                  Text(
                                                    '${bp.examName} • ${bp.teacherName}',
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                      color: AppColors
                                                          .textSecondary,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
                                            TextButton.icon(
                                              onPressed: () {
                                                ScaffoldMessenger.of(context)
                                                    .showSnackBar(
                                                  SnackBar(
                                                    content: Text(
                                                      'Unduh PDF kisi-kisi ${bp.subjectName} aktif setelah backend siap.',
                                                    ),
                                                    backgroundColor:
                                                        AppColors.darkNavy,
                                                    behavior: SnackBarBehavior
                                                        .floating,
                                                  ),
                                                );
                                              },
                                              icon: const Icon(
                                                Icons.picture_as_pdf_rounded,
                                                size: 16,
                                              ),
                                              label: const Text('PDF'),
                                            ),
                                          ],
                                        ),
                                        const Divider(
                                          color: AppColors.borderLight,
                                        ),
                                        for (final row in bp.rows)
                                          Padding(
                                            padding: const EdgeInsets.symmetric(
                                              vertical: 4,
                                            ),
                                            child: Row(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              children: [
                                                Expanded(
                                                  flex: 3,
                                                  child: Text(
                                                    row.material,
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                      fontWeight:
                                                          FontWeight.w700,
                                                      color: AppColors.darkNavy,
                                                    ),
                                                  ),
                                                ),
                                                const SizedBox(width: 8),
                                                Expanded(
                                                  flex: 5,
                                                  child: Text(
                                                    row.indicator,
                                                    style: const TextStyle(
                                                      fontSize: 12,
                                                      color: AppColors
                                                          .textSecondary,
                                                    ),
                                                  ),
                                                ),
                                                const SizedBox(width: 6),
                                                Text(
                                                  '${row.questionCount}',
                                                  style: const TextStyle(
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w800,
                                                    color: AppColors.deepBlue,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        const SizedBox(height: 4),
                                        Align(
                                          alignment: Alignment.centerRight,
                                          child: Text(
                                            'Total: ${bp.totalQuestions} soal',
                                            style: const TextStyle(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w800,
                                              color: AppColors.deepBlue,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                  ),
                ],
              );
            },
          );
        },
      );
    },
  );
}

class _EmptyInfoCard extends StatelessWidget {
  const _EmptyInfoCard({
    required this.icon,
    required this.title,
    required this.message,
  });

  final IconData icon;
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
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
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AppColors.pastelTurquoise.withValues(alpha: 0.45),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 36, color: AppColors.darkNavy),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              style: const TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 14,
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
