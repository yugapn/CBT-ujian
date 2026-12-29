import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../core/exam_runtime.dart';
import '../../../theme/app_colors.dart';
import '../../../widgets/organic_backdrop.dart';

/// Format label jenis pelanggaran sesuai enum `jenis_pelanggaran` Supabase.
String violationKindLabel(String kind) {
  switch (kind) {
    case 'background':
    case 'latar_belakang':
      return 'Keluar Aplikasi';
    case 'unpin':
    case 'pinning_dilepas':
      return 'Lepas Screen Pinning';
    case 'split_screen':
      return 'Split Screen';
    case 'no_face':
      return 'Wajah Tidak Terlihat';
    case 'multiple_faces':
      return 'Lebih Dari 1 Wajah';
    default:
      return 'Pelanggaran Keamanan';
  }
}

IconData violationKindIcon(String kind) {
  switch (kind) {
    case 'background':
    case 'latar_belakang':
      return Icons.exit_to_app_rounded;
    case 'unpin':
    case 'pinning_dilepas':
      return Icons.phonelink_erase_rounded;
    case 'split_screen':
      return Icons.splitscreen_rounded;
    case 'no_face':
      return Icons.face_retouching_off_rounded;
    case 'multiple_faces':
      return Icons.groups_rounded;
    default:
      return Icons.warning_amber_rounded;
  }
}

String formatViolationTimestamp(String? iso) {
  if (iso == null || iso.isEmpty) return '-';
  final dt = DateTime.tryParse(iso)?.toLocal();
  if (dt == null) return '-';
  const months = [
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
  final hh = dt.hour.toString().padLeft(2, '0');
  final mm = dt.minute.toString().padLeft(2, '0');
  final ss = dt.second.toString().padLeft(2, '0');
  return '${dt.day} ${months[(dt.month - 1).clamp(0, 11)]} ${dt.year} • $hh:$mm:$ss';
}

/// Halaman full-screen Riwayat Pelanggaran khusus siswa (read-only).
class ViolationHistoryScreen extends StatelessWidget {
  const ViolationHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;
    final headerHeight = topPad + 72.0;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardSoftBackdrop()),
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topPad + 148.0,
            child: const HeroHeaderBackdrop(),
          ),
          Positioned.fill(
            child: FutureBuilder<List<Map<String, dynamic>>>(
              future: ExamLocalStore.instance.loadViolationHistory(),
              builder: (context, snapshot) {
                if (!snapshot.hasData) {
                  return Padding(
                    padding: EdgeInsets.only(top: headerHeight + 48),
                    child: const Center(child: CircularProgressIndicator()),
                  );
                }

                final items = snapshot.data!;
                if (items.isEmpty) {
                  return Padding(
                    padding: EdgeInsets.fromLTRB(16, headerHeight + 18, 16, 24),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 24,
                        vertical: 40,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: AppColors.softAqua.withValues(alpha: 0.9),
                        ),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: const BoxDecoration(
                              color: AppColors.lightAqua,
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.verified_user_rounded,
                              size: 38,
                              color: AppColors.mutedTeal,
                            ),
                          ),
                          const SizedBox(height: 14),
                          const Text(
                            'Belum Ada Pelanggaran',
                            style: TextStyle(
                              fontSize: 16.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Catatan akan muncul otomatis di sini jika terdeteksi keluar aplikasi, lepas Screen Pinning, atau split screen saat ujian.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 12.5,
                              height: 1.45,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }

                return ListView.separated(
                  padding: EdgeInsets.fromLTRB(16, headerHeight + 14, 16, 36),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final entry = items[idx];
                    final kind = (entry['kind'] as String?) ?? '';
                    final subject =
                        (entry['subject_name'] as String?) ?? 'Ujian CBT';
                    final durationMs =
                        (entry['duration_outside_ms'] as num?)?.toInt() ?? 0;
                    final durSec = (durationMs / 1000).ceil();
                    final occurredAt = entry['occurred_at'] as String?;
                    final evidencePath = entry['evidence_path'] as String?;
                    final hasEvidence = !kIsWeb &&
                        evidencePath != null &&
                        evidencePath.isNotEmpty &&
                        File(evidencePath).existsSync();

                    return Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: AppColors.coralSoft.withValues(alpha: 0.45),
                        ),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: 38,
                            height: 38,
                            decoration: BoxDecoration(
                              color: AppColors.coralRed.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(11),
                            ),
                            child: Icon(
                              violationKindIcon(kind),
                              size: 20,
                              color: AppColors.coralRed,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  violationKindLabel(kind),
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  subject,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.deepBlue,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${formatViolationTimestamp(occurredAt)} • $durSec dtk di luar',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                                if (hasEvidence) ...[
                                  const SizedBox(height: 8),
                                  InkWell(
                                    borderRadius: BorderRadius.circular(8),
                                    onTap: () => showDialog<void>(
                                      context: context,
                                      builder: (ctx) => Dialog(
                                        backgroundColor: AppColors.pureWhite,
                                        shape: RoundedRectangleBorder(
                                          borderRadius:
                                              BorderRadius.circular(18),
                                        ),
                                        child: Padding(
                                          padding: const EdgeInsets.all(14),
                                          child: Column(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              const Text(
                                                'Bukti Foto Pelanggaran',
                                                style: TextStyle(
                                                  fontSize: 15,
                                                  fontWeight: FontWeight.w800,
                                                  color: AppColors.darkNavy,
                                                ),
                                              ),
                                              const SizedBox(height: 10),
                                              ClipRRect(
                                                borderRadius:
                                                    BorderRadius.circular(12),
                                                child: Image.file(
                                                  File(evidencePath),
                                                  fit: BoxFit.contain,
                                                  height: 280,
                                                ),
                                              ),
                                              const SizedBox(height: 10),
                                              TextButton(
                                                onPressed: () =>
                                                    Navigator.of(ctx).pop(),
                                                child: const Text('Tutup'),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppColors.lightAqua,
                                        borderRadius: BorderRadius.circular(8),
                                        border: Border.all(
                                          color: AppColors.mutedTeal
                                              .withValues(alpha: 0.5),
                                        ),
                                      ),
                                      child: const Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(
                                            Icons.photo_camera_rounded,
                                            size: 14,
                                            color: AppColors.deepBlue,
                                          ),
                                          SizedBox(width: 5),
                                          Text(
                                            'Lihat Bukti Foto',
                                            style: TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.deepBlue,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                );
              },
            ),
          ),

          // Header solid ter-clip
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: ClipRect(
              child: SizedBox(
                height: headerHeight,
                child: Stack(
                  children: [
                    Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: topPad + 148.0,
                      child: const HeroHeaderBackdrop(),
                    ),
                    SafeArea(
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 8, 16, 8),
                        child: Row(
                          children: [
                            IconButton(
                              onPressed: () => Navigator.of(context).pop(),
                              tooltip: 'Kembali',
                              style: IconButton.styleFrom(
                                backgroundColor:
                                    AppColors.pureWhite.withValues(alpha: 0.14),
                                minimumSize: const Size(38, 38),
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                padding: EdgeInsets.zero,
                                shape: const CircleBorder(),
                              ),
                              icon: const Icon(
                                Icons.arrow_back_rounded,
                                color: AppColors.pureWhite,
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 12),
                            const Expanded(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Riwayat Pelanggaran',
                                    style: TextStyle(
                                      fontSize: 17.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                  Text(
                                    'Catatan keamanan selama ujian',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: AppColors.pastelTurquoise,
                                      fontWeight: FontWeight.w600,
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
              ),
            ),
          ),
        ],
      ),
    );
  }
}
