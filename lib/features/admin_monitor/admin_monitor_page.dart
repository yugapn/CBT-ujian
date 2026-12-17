import 'package:flutter/material.dart';

import '../../core/app_routes.dart';
import '../../core/constants.dart';
import '../../core/theme.dart';

/// [Issue #7 — Paket Anggota 5]
/// Dashboard Admin: Monitoring Real-Time peserta ujian.
/// TODO(Issue #7):
/// 1. Ganti list preview dengan StreamBuilder koleksi `sessions`.
/// 2. Tampilkan riwayat `violations` saat tombol "Detail Log" ditekan.
/// 3. Hubungkan tombol Unlock, Force Submit & Reset Device ke Firestore.
class AdminMonitorPage extends StatelessWidget {
  const AdminMonitorPage({super.key});

  @override
  Widget build(BuildContext context) {
    const previewRows = [
      ('Budi Santoso', 'XI RPL 1', AppConstants.sessionLocked, 3),
      ('Siti Aminah', 'XI RPL 1', AppConstants.sessionWarning, 2),
      ('Andi Pratama', 'XI RPL 2', AppConstants.sessionInProgress, 0),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Monitoring Ujian (Admin)'),
        actions: [
          TextButton.icon(
            onPressed: () =>
                Navigator.of(context).pushNamed(AppRoutes.adminQuestions),
            icon: const Icon(Icons.quiz_outlined),
            label: const Text('Bank Soal'),
          ),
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
          for (final (name, classGroup, status, violations) in previewRows)
            Card(
              margin: const EdgeInsets.only(bottom: 12),
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Wrap(
                  spacing: 12,
                  runSpacing: 8,
                  alignment: WrapAlignment.spaceBetween,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                        Text(
                          '$classGroup • Pelanggaran: $violations/3',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppTheme.neutral,
                          ),
                        ),
                      ],
                    ),
                    _StatusBadge(status: status),
                    Wrap(
                      spacing: 8,
                      children: [
                        if (status == AppConstants.sessionLocked)
                          FilledButton.tonal(
                            onPressed: () => _showStubSnack(context, 'Unlock'),
                            child: const Text('Unlock'),
                          ),
                        OutlinedButton(
                          onPressed: () =>
                              _showStubSnack(context, 'Reset Device'),
                          child: const Text('Reset Device'),
                        ),
                        TextButton(
                          onPressed: () =>
                              _showStubSnack(context, 'Force Submit'),
                          child: const Text('Force Submit'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(height: 8),
          const Text(
            'Issue #7 • Folder kerja: lib/features/admin_monitor/',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: AppTheme.neutral),
          ),
        ],
      ),
    );
  }

  void _showStubSnack(BuildContext context, String action) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('$action (hubungkan ke Firestore di Issue #7)')),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (status) {
      AppConstants.sessionLocked => ('Terkunci', AppTheme.danger),
      AppConstants.sessionWarning => ('Waspada', AppTheme.warning),
      AppConstants.sessionSubmitted => ('Selesai', AppTheme.primary),
      AppConstants.sessionForceSubmitted => ('Dipaksa Selesai', AppTheme.orange),
      _ => ('Mengerjakan', AppTheme.success),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withAlpha(28),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontWeight: FontWeight.w600,
          fontSize: 12,
        ),
      ),
    );
  }
}
