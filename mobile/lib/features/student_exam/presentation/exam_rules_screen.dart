import 'package:flutter/material.dart';
import '../../../theme/app_colors.dart';
import '../../../widgets/organic_backdrop.dart';

/// Halaman Tata Tertib & Persetujuan Ujian sebelum masuk ke Form Ujian.
/// Aturan dikelompokkan dalam 3 kartu rapi dengan kontras tinggi.
/// Tombol "Saya Mengerti & Lanjut" hanya aktif setelah siswa menggulir sampai
/// bawah dan mencentang persetujuan.
class ExamRulesScreen extends StatefulWidget {
  const ExamRulesScreen({
    super.key,
    required this.subjectName,
  });

  final String subjectName;

  @override
  State<ExamRulesScreen> createState() => _ExamRulesScreenState();
}

class _ExamRulesScreenState extends State<ExamRulesScreen> {
  final ScrollController _scrollCtrl = ScrollController();
  bool _reachedBottom = false;
  bool _agreed = false;
  double _progress = 0.0;

  static const List<_RuleGroup> _groups = [
    _RuleGroup(
      title: 'KEAMANAN PERANGKAT',
      items: [
        _RuleItem(
          icon: Icons.fullscreen_rounded,
          color: AppColors.deepBlue,
          title: 'Mode Layar Penuh & Terkunci',
          description:
              'Layar otomatis dikunci (Screen Pinning) selama sesi ujian berlangsung.',
        ),
        _RuleItem(
          icon: Icons.no_photography_rounded,
          color: AppColors.coralRed,
          title: 'Anti Screenshot & Rekam Layar',
          description:
              'Tangkapan layar dan perekaman layar diblokir otomatis demi keamanan soal.',
        ),
        _RuleItem(
          icon: Icons.content_copy_rounded,
          color: AppColors.coralRed,
          title: 'Tidak Bisa Salin (Copy) Teks',
          description:
              'Teks soal dan pilihan jawaban tidak dapat diseleksi atau disalin.',
        ),
      ],
    ),
    _RuleGroup(
      title: 'ATURAN & PELANGGARAN',
      items: [
        _RuleItem(
          icon: Icons.phonelink_lock_rounded,
          color: AppColors.darkNavy,
          title: 'Dilarang Keluar & Split Screen',
          description:
              'Pindah aplikasi, jendela mengambang, atau layar terbelah tercatat otomatis sebagai pelanggaran.',
        ),
        _RuleItem(
          icon: Icons.volume_up_rounded,
          color: AppColors.coralRed,
          title: 'Alarm Maksimal & Kunci Otomatis',
          description:
              'Alarm berbunyi maksimal saat melanggar. Batas 3× pelanggaran akan mengunci ujian hingga dibuka pengawas/admin.',
        ),
      ],
    ),
    _RuleGroup(
      title: 'WAKTU & PERSIAPAN',
      items: [
        _RuleItem(
          icon: Icons.schedule_rounded,
          color: AppColors.mutedTeal,
          title: 'Waktu Mengikuti Jam Server',
          description:
              'Mengubah jam HP tidak menambah waktu. Jawaban terkumpul otomatis saat waktu habis.',
        ),
        _RuleItem(
          icon: Icons.notifications_off_rounded,
          color: AppColors.deepBlue,
          title: 'Siapkan Perangkatmu',
          description:
              'Pastikan baterai cukup, internet stabil, dan aktifkan mode Jangan Ganggu (DND).',
        ),
      ],
    ),
  ];

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(_onScroll);
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkIfShortContent());
  }

  void _checkIfShortContent() {
    if (!mounted || !_scrollCtrl.hasClients) return;
    final max = _scrollCtrl.position.maxScrollExtent;
    if (max <= 12) {
      setState(() {
        _reachedBottom = true;
        _progress = 1.0;
      });
    }
  }

  void _onScroll() {
    if (!_scrollCtrl.hasClients) return;
    final pos = _scrollCtrl.position;
    final max = pos.maxScrollExtent;
    final pct = max <= 0 ? 1.0 : (pos.pixels / max).clamp(0.0, 1.0);
    final atBottom = max <= 12 || pos.pixels >= max - 18;

    if ((pct - _progress).abs() > 0.02 || (atBottom && !_reachedBottom)) {
      setState(() {
        _progress = _reachedBottom ? 1.0 : pct;
        if (atBottom) _reachedBottom = true;
      });
    }
  }

  @override
  void dispose() {
    _scrollCtrl.removeListener(_onScroll);
    _scrollCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final canProceed = _reachedBottom && _agreed;
    final headerHeight = topPad + 72.0;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardSoftBackdrop()),

          // Gelombang header lembut di belakang banner pertama
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topPad + 146.0,
            child: const HeroHeaderBackdrop(),
          ),

          // Daftar ketentuan scrollable
          Positioned.fill(
            child: SingleChildScrollView(
              controller: _scrollCtrl,
              padding: EdgeInsets.fromLTRB(16, headerHeight + 12.0, 16, 172),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Banner pemberitahuan solid (kontras tinggi, mudah dibaca)
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(14),
                    margin: const EdgeInsets.only(bottom: 16),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFF5F5),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: AppColors.coralSoft.withValues(alpha: 0.7),
                        width: 1.2,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.darkNavy.withValues(alpha: 0.10),
                          blurRadius: 12,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: const Row(
                      children: [
                        Icon(
                          Icons.shield_outlined,
                          color: AppColors.coralRed,
                          size: 22,
                        ),
                        SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Baca seluruh ketentuan sampai bawah sebelum lanjut. Timer ujian belum berjalan di halaman ini.',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                              height: 1.4,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  for (final group in _groups) ...[
                    Padding(
                      padding: const EdgeInsets.only(left: 4, bottom: 8),
                      child: Text(
                        group.title,
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                          color: AppColors.deepBlue,
                          letterSpacing: 0.8,
                        ),
                      ),
                    ),
                    Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 16),
                      decoration: BoxDecoration(
                        color: AppColors.pureWhite,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(
                          color: AppColors.softAqua.withValues(alpha: 0.9),
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.05),
                            blurRadius: 10,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Column(
                        children: [
                          for (int i = 0; i < group.items.length; i++) ...[
                            if (i > 0)
                              const Divider(
                                height: 1,
                                indent: 62,
                                endIndent: 14,
                                color: AppColors.borderLight,
                              ),
                            Padding(
                              padding: const EdgeInsets.all(14),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    width: 36,
                                    height: 36,
                                    decoration: BoxDecoration(
                                      color: group.items[i].color
                                          .withValues(alpha: 0.12),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: Icon(
                                      group.items[i].icon,
                                      size: 19,
                                      color: group.items[i].color,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          group.items[i].title,
                                          style: const TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.darkNavy,
                                          ),
                                        ),
                                        const SizedBox(height: 3),
                                        Text(
                                          group.items[i].description,
                                          style: const TextStyle(
                                            fontSize: 12.5,
                                            height: 1.42,
                                            color: AppColors.textSecondary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],

                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        _reachedBottom
                            ? Icons.check_circle_rounded
                            : Icons.keyboard_arrow_down_rounded,
                        size: 16,
                        color: _reachedBottom
                            ? AppColors.mutedTeal
                            : AppColors.textSecondary,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        _reachedBottom
                            ? 'Semua ketentuan sudah dibaca'
                            : 'Gulir sampai bawah',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: _reachedBottom
                              ? AppColors.mutedTeal
                              : AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),

          // Header solid ter-clip agar teks tidak tembus saat di-scroll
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
                      height: topPad + 146.0,
                      child: const HeroHeaderBackdrop(),
                    ),
                    SafeArea(
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 8, 16, 8),
                        child: Row(
                          children: [
                            IconButton(
                              onPressed: () => Navigator.of(context).pop(false),
                              tooltip: 'Batal',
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
                            Expanded(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'Tata Tertib Ujian',
                                    style: TextStyle(
                                      fontSize: 17.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                  Text(
                                    widget.subjectName,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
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

          // Panel persetujuan & tombol lanjut di bawah
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.fromLTRB(16, 12, 16, bottomPad + 14),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(22),
                ),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.darkNavy.withValues(alpha: 0.10),
                    blurRadius: 16,
                    offset: const Offset(0, -4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: _progress,
                      minHeight: 4,
                      backgroundColor: AppColors.lightAqua,
                      color: _reachedBottom
                          ? AppColors.mutedTeal
                          : AppColors.deepBlue,
                    ),
                  ),
                  const SizedBox(height: 6),
                  InkWell(
                    borderRadius: BorderRadius.circular(12),
                    onTap: _reachedBottom
                        ? () => setState(() => _agreed = !_agreed)
                        : null,
                    child: Row(
                      children: [
                        Checkbox(
                          value: _agreed,
                          activeColor: AppColors.darkNavy,
                          onChanged: _reachedBottom
                              ? (v) => setState(() => _agreed = v ?? false)
                              : null,
                        ),
                        Expanded(
                          child: Text(
                            _reachedBottom
                                ? 'Saya sudah membaca dan menyetujui seluruh ketentuan ujian.'
                                : 'Gulir sampai bawah untuk mengaktifkan persetujuan.',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w700,
                              color: _reachedBottom
                                  ? AppColors.darkNavy
                                  : AppColors.gray,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: canProceed
                          ? () => Navigator.of(context).pop(true)
                          : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.darkNavy,
                        disabledBackgroundColor: AppColors.softAqua,
                        disabledForegroundColor: AppColors.textSecondary,
                        minimumSize: const Size(double.infinity, 48),
                      ),
                      icon: Icon(
                        canProceed
                            ? Icons.check_circle_outline_rounded
                            : Icons.lock_outline_rounded,
                        size: 19,
                      ),
                      label: Text(
                        canProceed
                            ? 'Saya Mengerti & Lanjut'
                            : _reachedBottom
                                ? 'Centang Persetujuan Dulu'
                                : 'Baca Sampai Bawah Dulu',
                      ),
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

class _RuleGroup {
  const _RuleGroup({
    required this.title,
    required this.items,
  });

  final String title;
  final List<_RuleItem> items;
}

class _RuleItem {
  const _RuleItem({
    required this.icon,
    required this.color,
    required this.title,
    required this.description,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String description;
}
