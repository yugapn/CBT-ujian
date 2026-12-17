import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/constants.dart';
import '../../core/theme.dart';

/// [Issue #3 — Paket Anggota 2]
/// Dashboard Siswa: Daftar ujian aktif & dialog input token 6 karakter.
/// TODO(Issue #3):
/// 1. Ganti daftar dummy dengan StreamBuilder koleksi `exams` (status == 'active').
/// 2. Validasi token 6 karakter & jadwal ujian sebelum masuk.
/// 3. Buat/lanjutkan dokumen `sessions/{examId}_{userId}` dengan `questionSeed`.
class ExamListPage extends StatelessWidget {
  const ExamListPage({super.key});

  Future<void> _showTokenDialog(BuildContext context, String title) async {
    final tokenController = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Masukkan Token Ujian'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            TextField(
              controller: tokenController,
              maxLength: AppConstants.examTokenLength,
              textCapitalization: TextCapitalization.characters,
              decoration: const InputDecoration(
                labelText: 'Token (contoh: PKL26A)',
                counterText: '',
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Saat ujian dimulai, mode pengawasan aktif (maks. 3 pelanggaran).',
              style: TextStyle(fontSize: 12, color: AppTheme.neutral),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Mulai Ujian'),
          ),
        ],
      ),
    );
    tokenController.dispose();

    if (confirmed == true && context.mounted) {
      Navigator.of(context).pushNamed(AppRoutes.examRoom);
    }
  }

  @override
  Widget build(BuildContext context) {
    final previewExams = const [
      ('Ujian Pemrograman Dasar', '60 menit', 'Aktif'),
      ('Ujian Basis Data', '45 menit', 'Aktif'),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Daftar Ujian'),
        actions: [
          IconButton(
            tooltip: 'Keluar',
            onPressed: () =>
                Navigator.of(context).pushReplacementNamed(AppRoutes.login),
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          for (final (title, duration, status) in previewExams)
            Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: ListTile(
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 8,
                ),
                title: Text(
                  title,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                subtitle: Text('Durasi: $duration • Status: $status'),
                trailing: FilledButton(
                  onPressed: () => _showTokenDialog(context, title),
                  child: const Text('Kerjakan'),
                ),
              ),
            ),
          const SizedBox(height: 8),
          const Text(
            'Issue #3 • Folder kerja: lib/features/exam_list/',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: AppTheme.neutral),
          ),
        ],
      ),
    );
  }
}
