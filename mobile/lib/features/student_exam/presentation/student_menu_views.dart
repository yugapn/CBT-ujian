import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../domain/exam_models.dart';

/// F-053: Jadwal Ujian Siswa (mingguan Senin–Jumat, Sabtu tampil jika ada ujian).
/// Hari ini disorot, tombol minggu sebelumnya/berikutnya, otomatis melompat ke
/// minggu ujian terdekat jika minggu ini kosong, hari kosong: "Tidak ada ujian".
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
  DateTime _weekMonday = _mondayOf(DateTime.now());
  bool _autoJumped = false;

  static DateTime _mondayOf(DateTime d) {
    final normalized = DateTime(d.year, d.month, d.day);
    return normalized.subtract(Duration(days: normalized.weekday - 1));
  }

  static bool _isSameDay(DateTime a, DateTime b) =>
      a.year == b.year && a.month == b.month && a.day == b.day;

  String _dayName(int weekday) {
    const names = [
      'Senin',
      'Selasa',
      'Rabu',
      'Kamis',
      'Jumat',
      'Sabtu',
      'Minggu',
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

        // Lompat ke minggu ujian terdekat jika minggu ini kosong.
        if (!_autoJumped) {
          final hasThisWeek = all.any((item) {
            final itemMon = _mondayOf(item.date);
            return _isSameDay(itemMon, _weekMonday);
          });
          if (!hasThisWeek) {
            final sorted = [...all]..sort((a, b) => a.date.compareTo(b.date));
            _weekMonday = _mondayOf(sorted.first.date);
          }
          _autoJumped = true;
        }

        final saturday = _weekMonday.add(const Duration(days: 5));
        final showSaturday = all.any((s) => _isSameDay(s.date, saturday));
        final dayCount = showSaturday ? 6 : 5;
        final days = List<DateTime>.generate(
          dayCount,
          (i) => _weekMonday.add(Duration(days: i)),
        );
        final today = DateTime.now();

        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Column(
            children: [
              // Navigasi minggu sebelumnya / berikutnya
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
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
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    IconButton(
                      onPressed: () => setState(() {
                        _weekMonday =
                            _weekMonday.subtract(const Duration(days: 7));
                      }),
                      style: IconButton.styleFrom(
                        backgroundColor: AppColors.lightAqua,
                        minimumSize: const Size(36, 36),
                        padding: EdgeInsets.zero,
                      ),
                      icon: const Icon(
                        Icons.chevron_left_rounded,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          '${days.first.day} ${_monthShort(days.first.month)} – '
                          '${days.last.day} ${_monthShort(days.last.month)} ${days.last.year}',
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkNavy,
                          ),
                        ),
                        const SizedBox(height: 1),
                        const Text(
                          'Jadwal Mingguan',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: AppColors.mutedTeal,
                          ),
                        ),
                      ],
                    ),
                    IconButton(
                      onPressed: () => setState(() {
                        _weekMonday = _weekMonday.add(const Duration(days: 7));
                      }),
                      style: IconButton.styleFrom(
                        backgroundColor: AppColors.lightAqua,
                        minimumSize: const Size(36, 36),
                        padding: EdgeInsets.zero,
                      ),
                      icon: const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.darkNavy,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              for (final day in days) ...[
                _DayScheduleCard(
                  label:
                      '${_dayName(day.weekday)}, ${day.day} ${_monthShort(day.month)}',
                  isToday: _isSameDay(day, today),
                  items: all.where((s) => _isSameDay(s.date, day)).toList()
                    ..sort((a, b) => a.period.compareTo(b.period)),
                ),
                const SizedBox(height: 10),
              ],
            ],
          ),
        );
      },
    );
  }
}

class _DayScheduleCard extends StatelessWidget {
  const _DayScheduleCard({
    required this.label,
    required this.isToday,
    required this.items,
  });

  final String label;
  final bool isToday;
  final List<ExamScheduleItem> items;

  @override
  Widget build(BuildContext context) {
    final hasExams = items.isNotEmpty;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.symmetric(
        horizontal: 14,
        vertical: hasExams ? 14 : 12,
      ),
      decoration: BoxDecoration(
        color: hasExams
            ? AppColors.pureWhite
            : AppColors.pureWhite.withValues(alpha: 0.78),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isToday
              ? AppColors.deepBlue
              : hasExams
                  ? AppColors.softAqua
                  : AppColors.borderLight,
          width: isToday ? 1.5 : 1,
        ),
        boxShadow: (isToday || hasExams)
            ? [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(
                    alpha: isToday ? 0.10 : 0.05,
                  ),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ]
            : null,
      ),
      child: hasExams
          ? Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: BoxDecoration(
                        color: isToday
                            ? AppColors.coralRed
                            : AppColors.mutedTeal,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      label,
                      style: const TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    if (isToday) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.coralRed,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Text(
                          'Hari Ini',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w700,
                            color: AppColors.pureWhite,
                          ),
                        ),
                      ),
                    ],
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.lightAqua,
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        '${items.length} Ujian',
                        style: const TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.deepBlue,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                for (final item in items)
                  Container(
                    margin: const EdgeInsets.only(bottom: 6),
                    padding: const EdgeInsets.all(11),
                    decoration: BoxDecoration(
                      color: AppColors.offWhite,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: AppColors.softAqua.withValues(alpha: 0.7),
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 58,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.darkNavy,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Column(
                            children: [
                              Text(
                                'Jam ${item.period}',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.pastelTurquoise,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                item.subjectShort,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.pureWhite,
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
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.darkNavy,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Row(
                                children: [
                                  const Icon(
                                    Icons.schedule_rounded,
                                    size: 13,
                                    color: AppColors.mutedTeal,
                                  ),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      '${item.timeRangeLabel} • ${item.roomName} (${item.roomCode})',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        color: AppColors.textSecondary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            )
          : Row(
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.darkNavy,
                  ),
                ),
                if (isToday) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.coralRed,
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Text(
                      'Hari Ini',
                      style: TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.pureWhite,
                      ),
                    ),
                  ),
                ],
                const Spacer(),
                const Text(
                  'Tidak ada ujian',
                  style: TextStyle(
                    fontSize: 12,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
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
