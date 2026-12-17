import 'package:flutter/material.dart';

import '../../core/theme.dart';

/// [Issue #4 — Paket Anggota 5 / 2]
/// Halaman Admin: Kelola ujian, token 6 karakter, bank soal & export CSV.
/// TODO(Issue #4):
/// 1. Form tambah/edit ujian & generate token dari AppConstants.tokenAlphabet.
/// 2. CRUD dokumen `questions` (kunci jawaban disimpan terpisah di `answer_keys`).
/// 3. Tombol export rekap nilai & pelanggaran ke CSV.
class AdminQuestionsPage extends StatelessWidget {
  const AdminQuestionsPage({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Kelola Ujian & Bank Soal')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Form tambah soal akan dibuat pada Issue #4'),
            ),
          );
        },
        icon: const Icon(Icons.add),
        label: const Text('Tambah Soal'),
      ),
      body: const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.quiz_outlined, size: 48, color: AppTheme.primary),
              SizedBox(height: 12),
              Text(
                'Halaman CRUD Ujian, Token & Bank Soal',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
              ),
              SizedBox(height: 6),
              Text(
                'Issue #4 • Folder kerja: lib/features/admin_questions/',
                style: TextStyle(fontSize: 12, color: AppTheme.neutral),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
