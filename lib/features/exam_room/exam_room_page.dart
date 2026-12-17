import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/constants.dart';
import '../../core/models/question_model.dart';
import '../../core/theme.dart';
import '../../core/utils/deterministic_shuffle.dart';
import '../../core/utils/exam_timer.dart';
import '../anti_cheat/anti_cheat.dart';
import '../anti_cheat/violation_controller.dart';

/// [Issue #5 — Paket Anggota 3] + integrasi [Issue #6 — Anti-Cheat]
/// Halaman Ruang Ujian ringan:
/// - Soal & opsi diacak deterministik memakai `questionSeed` unik per siswa.
/// - Timer pakai `ExamTimerController` (`Stopwatch` monotonic + ValueListenableBuilder)
///   sehingga seluruh daftar soal tidak rebuild setiap detik.
/// - Auto-save jawaban lokal (placeholder Map; TODO: hubungkan Firestore Offline Persistence).
class ExamRoomPage extends StatefulWidget {
  const ExamRoomPage({super.key, this.questionSeed = 20261217});

  final int questionSeed;

  @override
  State<ExamRoomPage> createState() => _ExamRoomPageState();
}

class _ExamRoomPageState extends State<ExamRoomPage>
    with WidgetsBindingObserver {
  late final ExamTimerController _timer;
  late final ViolationController _violationController;
  late final PlatformAntiCheatBridge _antiCheatBridge;
  StreamSubscription<String>? _violationSub;

  late final List<QuestionModel> _questions;
  final Map<String, String> _selectedAnswers = {};
  final DateTime _enteredAt = DateTime.now();
  bool _violationDialogOpen = false;
  int _currentIndex = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _timer = ExamTimerController(
      initialRemaining: const Duration(minutes: 45),
      onExpired: _onTimeExpired,
    )..start();

    _violationController = ViolationController();
    _antiCheatBridge = PlatformAntiCheatBridge();
    _antiCheatBridge.enableExamProtection();
    _violationSub = _antiCheatBridge.violationEvents.listen(
      (eventType) => _handleViolation(eventType),
    );

    _questions = _buildShuffledPreviewQuestions(widget.questionSeed);
  }

  List<QuestionModel> _buildShuffledPreviewQuestions(int seed) {
    // TODO(Issue #5): Ganti soal dummy dengan query Firestore `questions`.
    const raw = [
      QuestionModel(
        questionId: 'q1',
        examId: 'demo',
        text: 'Mengapa timer CBT sebaiknya memakai selisih waktu server?',
        options: [
          QuestionOption(
            optionId: 'opt_a',
            text: 'Agar tidak bisa dicurangi dengan mengubah jam HP',
          ),
          QuestionOption(
            optionId: 'opt_b',
            text: 'Supaya warna tombol menjadi biru',
          ),
          QuestionOption(
            optionId: 'opt_c',
            text: 'Agar ukuran layar HP mengecil',
          ),
          QuestionOption(
            optionId: 'opt_d',
            text: 'Supaya baterai langsung penuh',
          ),
        ],
      ),
      QuestionModel(
        questionId: 'q2',
        examId: 'demo',
        text: 'Data apa yang disimpan ketika opsi jawaban diacak per siswa?',
        options: [
          QuestionOption(
            optionId: 'opt_a',
            text: 'optionId dan questionId yang stabil',
          ),
          QuestionOption(optionId: 'opt_b', text: 'Huruf tampilan A/B/C/D saja'),
          QuestionOption(optionId: 'opt_c', text: 'Posisi piksel tombol'),
          QuestionOption(optionId: 'opt_d', text: 'Nama merk layar'),
        ],
      ),
    ];

    final shuffledQuestions = deterministicShuffle(raw, seed: seed);
    return shuffledQuestions
        .map(
          (q) => QuestionModel(
            questionId: q.questionId,
            examId: q.examId,
            text: q.text,
            imageUrl: q.imageUrl,
            points: q.points,
            options: deterministicShuffle(
              q.options,
              seed: seed,
              salt: stableStringHash(q.questionId),
            ),
          ),
        )
        .toList(growable: false);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive) {
      _handleViolation(AppConstants.violationAppBackground);
    }
  }

  void _handleViolation(String type) {
    // Beri jeda awal 2,5 detik saat baru masuk agar dialog sistem Screen Pinning
    // di Android tidak ikut tercatat sebagai pelanggaran pertama.
    if (DateTime.now().difference(_enteredAt).inMilliseconds < 2500) return;

    final decision = _violationController.record(type);
    if (!decision.accepted || !mounted) return;

    // TODO(Issue #6): Kirim log ke koleksi `violations` & update `sessions`.
    if (decision.isLocked) {
      setState(() {});
      return;
    }

    if (_violationDialogOpen) return;
    _violationDialogOpen = true;

    final isWarning = decision.isWarning;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => AlertDialog(
        title: Text(
          isWarning
              ? 'Peringatan Keras (${decision.count}/${AppConstants.defaultMaxViolations})'
              : 'Peringatan (${decision.count}/${AppConstants.defaultMaxViolations})',
        ),
        content: Text(
          isWarning
              ? 'Status kamu kini KUNING (Waspada) di dashboard admin. '
                    'Satu pelanggaran lagi akan mengunci ujian otomatis.'
              : 'Terdeteksi meninggalkan layar ujian ($type). '
                    'Kejadian ini tercatat ke log admin.',
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Saya Mengerti'),
          ),
        ],
      ),
    ).whenComplete(() => _violationDialogOpen = false);
  }

  void _onTimeExpired() {
    if (!mounted) return;
    _submitExam(autoSubmit: true);
  }

  Future<void> _submitExam({bool autoSubmit = false}) async {
    await _antiCheatBridge.disableExamProtection();
    if (!mounted) return;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(autoSubmit ? 'Waktu Habis' : 'Ujian Dikumpulkan'),
        content: Text(
          'Total terjawab: ${_selectedAnswers.length}/${_questions.length} soal.\n'
          'TODO(Issue #5): Simpan final & hitung skor di server.',
        ),
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Kembali ke Daftar Ujian'),
          ),
        ],
      ),
    );
    if (mounted) {
      Navigator.of(context).pushReplacementNamed(AppRoutes.examList);
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _violationSub?.cancel();
    _antiCheatBridge.disableExamProtection();
    _timer.dispose();
    _violationController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final question = _questions[_currentIndex];
    final selected = _selectedAnswers[question.questionId];

    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: false,
        title: Text('Soal ${_currentIndex + 1}/${_questions.length}'),
        actions: [
          // Rebuild timer terisolasi di widget kecil ini saja.
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Center(
              child: ValueListenableBuilder<Duration>(
                valueListenable: _timer.remaining,
                builder: (context, duration, _) {
                  final urgent = duration.inMinutes < 5;
                  return Chip(
                    label: Text(
                      ExamTimerController.format(duration),
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        color: urgent ? AppTheme.danger : AppTheme.primary,
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
      body: Stack(
        children: [
          Column(
            children: [
              // Indikator pelanggaran & status sinkronisasi offline
              ValueListenableBuilder<String>(
                valueListenable: _violationController.statusNotifier,
                builder: (context, status, _) {
                  final isWarning = status == AppConstants.sessionWarning;
                  return Container(
                    width: double.infinity,
                    color: isWarning
                        ? const Color(0xFFFEF3C7)
                        : const Color(0xFFE0F2FE),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    child: Text(
                      isWarning
                          ? 'Status: WASPADA (${_violationController.count}/3 pelanggaran) • Jawaban tersimpan lokal'
                          : 'Tersimpan lokal (mode preview) • Pelanggaran: ${_violationController.count}/3',
                      style: const TextStyle(fontSize: 12),
                    ),
                  );
                },
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Text(
                          question.text,
                          style: Theme.of(context).textTheme.titleMedium,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    for (var i = 0; i < question.options.length; i++)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: _OptionTile(
                          displayLabel: String.fromCharCode(65 + i),
                          text: question.options[i].text,
                          selected: selected == question.options[i].optionId,
                          onTap: () {
                            setState(() {
                              _selectedAnswers[question.questionId] =
                                  question.options[i].optionId;
                            });
                            // TODO(Issue #5): Tulis ke Firestore `answers` (offline persistence aktif).
                          },
                        ),
                      ),
                  ],
                ),
              ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      OutlinedButton(
                        onPressed: _currentIndex > 0
                            ? () => setState(() => _currentIndex -= 1)
                            : null,
                        child: const Text('Sebelumnya'),
                      ),
                      const Spacer(),
                      if (_currentIndex < _questions.length - 1)
                        FilledButton(
                          onPressed: () => setState(() => _currentIndex += 1),
                          child: const Text('Berikutnya'),
                        )
                      else
                        FilledButton(
                          onPressed: _submitExam,
                          child: const Text('Kumpulkan'),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          // Overlay kunci otomatis saat pelanggaran mencapai 3x
          if (_violationController.isLocked)
            Positioned.fill(
              child: ColoredBox(
                color: const Color(0xF00F172A),
                child: Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Card(
                      child: Padding(
                        padding: const EdgeInsets.all(24),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.lock,
                              size: 48,
                              color: AppTheme.danger,
                            ),
                            const SizedBox(height: 12),
                            const Text(
                              'Ujian Terkunci Otomatis',
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 8),
                            const Text(
                              'Kamu telah mencapai batas 3 pelanggaran. '
                              'Hubungi admin/pengawas untuk membuka kunci.',
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 16),
                            // TODO(Issue #6): Hapus tombol keluar preview setelah listener Unlock terhubung.
                            OutlinedButton(
                              onPressed: () => Navigator.of(
                                context,
                              ).pushReplacementNamed(AppRoutes.examList),
                              child: const Text('Keluar (Preview)'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    required this.displayLabel,
    required this.text,
    required this.selected,
    required this.onTap,
  });

  final String displayLabel;
  final String text;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected ? const Color(0xFFDBEAFE) : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: selected ? AppTheme.primary : const Color(0xFFCBD5E1),
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            CircleAvatar(
              radius: 14,
              backgroundColor: selected
                  ? AppTheme.primary
                  : const Color(0xFFE2E8F0),
              child: Text(
                displayLabel,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: selected ? Colors.white : const Color(0xFF0F172A),
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(text)),
          ],
        ),
      ),
    );
  }
}
