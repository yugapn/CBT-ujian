import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/exam_runtime.dart';
import '../features/mascot/cat_overlay.dart';
import '../features/mascot/surface_registry.dart';
import '../features/student_exam/data/exam_repository.dart';
import '../features/student_exam/data/mock_exam_repository.dart';
import '../features/student_exam/data/supabase_exam_repository.dart';
import '../features/student_exam/domain/exam_models.dart';
import '../features/student_exam/presentation/exam_flow_screens.dart';
import '../features/student_exam/presentation/exam_rules_screen.dart';
import '../features/student_exam/presentation/student_blueprints_screen.dart';
import '../features/student_exam/presentation/student_menu_views.dart';
import '../theme/app_colors.dart';
import '../widgets/force_change_password_dialog.dart';
import '../widgets/organic_backdrop.dart';
import '../widgets/saksi_avatar.dart';
import '../widgets/saksi_drawer.dart';
import '../widgets/saksi_profile_view.dart';
import '../widgets/settings_sheet.dart';
import 'change_password_screen.dart';
import 'login_screen.dart';

/// F-052: Halaman Awal / Dashboard Siswa
/// Tata letak terinspirasi Sekolahan.id + maskot black cat bebas berkeliaran
/// di atas kartu menu (navigasi melalui grid menu & tombol kembali).
class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen({super.key});

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey _dashAppBarKey = GlobalKey();
  final GlobalKey _subAppBarKey = GlobalKey();
  late StudentExamRepository _examRepo = MockStudentExamRepository();
  int _tabIndex = 0;
  StudentExamStatus _examStatus = StudentExamStatus.idle;
  bool _hasScannedCard = false;

  late Future<List<ExamScheduleItem>> _schedulesFuture =
      _examRepo.getSchedules();
  late Future<List<ExamResultItem>> _resultsFuture =
      _examRepo.getResults();

  bool get _canLogout =>
      _examStatus != StudentExamStatus.working &&
      _examStatus != StudentExamStatus.locked &&
      _examStatus != StudentExamStatus.waitingScan;

  @override
  void initState() {
    super.initState();
    _initRepositoryAndSession();
    _checkPersistedLock();
  }

  Future<void> _initRepositoryAndSession() async {
    if (!SupabaseStudentExamRepository.hasActiveSession) return;
    try {
      final profile =
          await SupabaseStudentExamRepository.fetchCurrentStudentProfile();
      final flags =
          await SupabaseStudentExamRepository.fetchCurrentAccountFlags();
      if (!mounted) return;
      if (profile != null) {
        final supaRepo = SupabaseStudentExamRepository(initialProfile: profile);
        setState(() {
          _examRepo = supaRepo;
          _schedulesFuture = supaRepo.getSchedules();
          _resultsFuture = supaRepo.getResults();
        });
      }
      if (flags.wajibGantiPassword && mounted) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) showForceChangePasswordDialog(context);
        });
      }
    } catch (_) {
      // Tetap gunakan mock jika sesi/profil gagal dimuat saat offline awal.
    }
  }

  Future<void> _checkPersistedLock() async {
    final lock = await ExamLocalStore.instance.loadLockState();
    if (lock == null || !mounted) return;
    setState(() => _examStatus = StudentExamStatus.locked);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ExamLockedScreen(
            subjectName: (lock['subject_name'] as String?) ?? 'Ujian',
            violationCount: (lock['violation_count'] as int?) ?? 3,
            violationLimit: (lock['violation_limit'] as int?) ?? 3,
            onUnlocked: () {
              setState(() => _examStatus = StudentExamStatus.idle);
              Navigator.of(context).pop();
            },
          ),
        ),
      );
    });
  }

  Future<void> _startExamEntryFlow() async {
    // F-057: Scan kartu ujian dulu (kecuali sudah pernah scan untuk mapel berikutnya F-070).
    if (!_hasScannedCard) {
      final cardResult = await Navigator.of(context).push<QrValidationResult>(
        MaterialPageRoute<QrValidationResult>(
          builder: (_) => ExamQrScanScreen(
            mode: QrScanMode.examCard,
            repository: _examRepo,
            currentStatus: _examStatus,
          ),
        ),
      );
      if (cardResult == null || !cardResult.ok || !mounted) return;
      _hasScannedCard = true;
    }

    // F-058 / F-070 / F-080: Scan QR Pengawas (masuk ruangan / izin mulai).
    final proctorResult = await Navigator.of(context).push<QrValidationResult>(
      MaterialPageRoute<QrValidationResult>(
        builder: (_) => ExamQrScanScreen(
          mode: QrScanMode.proctorCheckIn,
          repository: _examRepo,
          currentStatus: _examStatus,
        ),
      ),
    );
    if (proctorResult == null || !proctorResult.ok || !mounted) return;

    setState(() => _examStatus = StudentExamStatus.present);
    final active = await _examRepo.getActiveScheduleForForm();
    if (!mounted) return;
    final targetSchedule = proctorResult.schedule ?? active.schedule;

    // Halaman Tata Tertib & Persetujuan Ujian (wajib baca sampai bawah + centang).
    final agreed = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) => ExamRulesScreen(
          subjectName: targetSchedule?.subjectName ?? 'Ujian CBT',
        ),
      ),
    );
    if (agreed != true || !mounted) return;

    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ExamFormScreen(
          repository: _examRepo,
          schedule: targetSchedule,
          serverNow: active.serverNow,
          onStatusChanged: (st) {
            if (mounted) setState(() => _examStatus = st);
          },
        ),
      ),
    );
  }

  Future<void> _logoutToLogin() async {
    if (!_canLogout) {
      _showSnack(
        'Tidak bisa keluar saat status ujian Mengerjakan, Terkunci, atau Menunggu scan.',
      );
      return;
    }

    final confirm = await showDialog<bool>(
      context: context,
      builder: (dialogCtx) => AlertDialog(
        backgroundColor: AppColors.pureWhite,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Row(
          children: [
            Icon(Icons.logout_rounded, color: AppColors.coralRed, size: 22),
            SizedBox(width: 10),
            Text(
              'Keluar dari Akun?',
              style: TextStyle(
                fontSize: 17.5,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
          ],
        ),
        content: const Text(
          'Kamu perlu masuk kembali dengan email dan password untuk mengakses SaksiUjian.',
          style: TextStyle(
            fontSize: 13.5,
            height: 1.45,
            color: AppColors.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text(
              'Batal',
              style: TextStyle(
                fontWeight: FontWeight.w700,
                color: AppColors.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.coralRed,
              minimumSize: const Size(96, 40),
              padding: const EdgeInsets.symmetric(horizontal: 18),
            ),
            child: const Text('Keluar'),
          ),
        ],
      ),
    );
    if (confirm != true) return;

    if (SupabaseStudentExamRepository.hasActiveSession) {
      try {
        await SupabaseStudentExamRepository.releaseDevice();
        await Supabase.instance.client.auth.signOut();
      } catch (_) {}
    }
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
    );
  }

  void _showSnack(String text) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(text),
        backgroundColor: AppColors.darkNavy,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomPad = MediaQuery.paddingOf(context).bottom;

    return PopScope(
      canPop: _tabIndex == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _tabIndex != 0) {
          setState(() => _tabIndex = 0);
        }
      },
      child: Scaffold(
        key: _scaffoldKey,
        backgroundColor: AppColors.offWhite,
        drawer: SaksiDrawer(
          name: 'Budi Santoso',
          subtitle1: 'NIS 202401045',
          subtitle2: 'XII RPL 1',
          variant: SaksiAvatarVariant.student,
          onSelectProfile: () => setState(() => _tabIndex = 4),
          onLogout: _logoutToLogin,
        ),
        body: CatOverlayHost(
          floorOffset: bottomPad + 14.0,
          topVisibleKey: _tabIndex == 0 ? _dashAppBarKey : _subAppBarKey,
          activeTab: _tabIndex,
          isActive: _tabIndex != 1, // Sembunyikan/jeda saat tab ujian CBT (scan)
          child: Stack(
            children: [
              const Positioned.fill(child: DashboardSoftBackdrop()),
              Stack(
                children: [
                  if (_tabIndex != 0)
                    Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: MediaQuery.paddingOf(context).top + 186.0,
                      child: const HeroHeaderBackdrop(),
                    ),
                  Positioned.fill(
                    child: SingleChildScrollView(
                      padding: EdgeInsets.only(
                        top: _tabIndex == 0
                            ? 0
                            : MediaQuery.paddingOf(context).top + 140.0,
                        bottom: bottomPad + 48.0,
                      ),
                      child: AnimatedSwitcher(
                        duration: const Duration(milliseconds: 240),
                        child: KeyedSubtree(
                          key: ValueKey(_tabIndex),
                          child: _buildBody(),
                        ),
                      ),
                    ),
                  ),
                  if (_tabIndex != 0)
                    Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      child: ClipRect(
                        child: SizedBox(
                          height: MediaQuery.paddingOf(context).top + 132.0,
                          child: Stack(
                            children: [
                              Positioned(
                                top: 0,
                                left: 0,
                                right: 0,
                                height:
                                    MediaQuery.paddingOf(context).top + 186.0,
                                child: const HeroHeaderBackdrop(),
                              ),
                              SafeArea(
                                bottom: false,
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Container(
                                      key: _subAppBarKey,
                                      child: CapsuleAppBar(
                                        onMenuPressed: () => _scaffoldKey
                                            .currentState
                                            ?.openDrawer(),
                                        onNotificationPressed: () => _showSnack(
                                          'Belum ada notifikasi baru.',
                                        ),
                                      ),
                                    ),
                                    Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                        12,
                                        2,
                                        12,
                                        6,
                                      ),
                                      child: Row(
                                        children: [
                                          IconButton(
                                            onPressed: () =>
                                                setState(() => _tabIndex = 0),
                                            tooltip: 'Kembali ke Beranda',
                                            style: IconButton.styleFrom(
                                              backgroundColor: AppColors
                                                  .pureWhite
                                                  .withValues(alpha: 0.14),
                                              minimumSize: const Size(34, 34),
                                              tapTargetSize: MaterialTapTargetSize
                                                  .shrinkWrap,
                                              padding: EdgeInsets.zero,
                                              shape: const CircleBorder(),
                                            ),
                                            icon: const Icon(
                                              Icons.arrow_back_rounded,
                                              color: AppColors.pureWhite,
                                              size: 19,
                                            ),
                                          ),
                                          Expanded(
                                            child: Text(
                                              _subPageTitle(),
                                              textAlign: TextAlign.center,
                                              style: const TextStyle(
                                                fontSize: 17.5,
                                                fontWeight: FontWeight.w800,
                                                color: AppColors.pureWhite,
                                                letterSpacing: 0.6,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 34),
                                        ],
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
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _subPageTitle() {
    switch (_tabIndex) {
      case 1:
        return 'UJIAN CBT';
      case 2:
        return 'JADWAL UJIAN';
      case 3:
        return 'HASIL UJIAN';
      case 4:
        return 'PROFILE SISWA';
      default:
        return '';
    }
  }

  Widget _buildBody() {
    switch (_tabIndex) {
      case 0:
        return _buildHomeDashboard();
      case 1:
        return _buildExamScanPage();
      case 2:
        return StudentScheduleView(futureSchedules: _schedulesFuture);
      case 3:
        return StudentResultsView(futureResults: _resultsFuture);
      default:
        return _buildProfilePage();
    }
  }

  Widget _buildHomeDashboard() {
    final topPad = MediaQuery.paddingOf(context).top;
    final heroHeight = topPad + 286.0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            SizedBox(
              width: double.infinity,
              height: heroHeight,
              child: Stack(
                children: [
                  const Positioned.fill(child: HeroHeaderBackdrop()),
                  Padding(
                    padding: EdgeInsets.only(top: topPad),
                    child: Column(
                      children: [
                        Container(
                          key: _dashAppBarKey,
                          child: CapsuleAppBar(
                            onMenuPressed: () =>
                                _scaffoldKey.currentState?.openDrawer(),
                            onNotificationPressed: () =>
                                _showSnack('Belum ada notifikasi baru.'),
                          ),
                        ),
                        const SizedBox(height: 18),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 4.5,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.pureWhite.withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(
                              color: AppColors.pastelTurquoise
                                  .withValues(alpha: 0.28),
                            ),
                          ),
                          child: const Text(
                            'SELAMAT DATANG',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.pastelTurquoise,
                              letterSpacing: 1.6,
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'BUDI SANTOSO',
                          style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: AppColors.pureWhite,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          alignment: WrapAlignment.center,
                          spacing: 10,
                          runSpacing: 6,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.pureWhite
                                    .withValues(alpha: 0.09),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: AppColors.pastelTurquoise
                                      .withValues(alpha: 0.24),
                                ),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.school_rounded,
                                    size: 14,
                                    color: AppColors.pastelTurquoise,
                                  ),
                                  SizedBox(width: 6),
                                  Text(
                                    'XII RPL 1',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: AppColors.pureWhite
                                    .withValues(alpha: 0.09),
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(
                                  color: AppColors.pastelTurquoise
                                      .withValues(alpha: 0.24),
                                ),
                              ),
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.badge_outlined,
                                    size: 14,
                                    color: AppColors.pastelTurquoise,
                                  ),
                                  SizedBox(width: 6),
                                  Text(
                                    'NIS 202401045',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                ],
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

            // Grid Menu 3×2 menumpuk di bawah gelombang pastel
            Padding(
              padding: EdgeInsets.fromLTRB(16, topPad + 232, 16, 0),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_ujian',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.qr_code_scanner_rounded,
                            label: 'Ujian CBT',
                            iconColor: AppColors.darkNavy,
                            iconBg: AppColors.pastelTurquoise,
                            highlight: true,
                            onTap: () => setState(() => _tabIndex = 1),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_jadwal',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.calendar_month_rounded,
                            label: 'Jadwal',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: () => setState(() => _tabIndex = 2),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_kisi',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.menu_book_rounded,
                            label: 'Kisi-kisi',
                            iconColor: AppColors.darkNavy,
                            iconBg: AppColors.paleCyan,
                            onTap: () => Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                builder: (_) => StudentBlueprintsScreen(
                                  futureBlueprints:
                                      _examRepo.getPublishedBlueprints(),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_hasil',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.bar_chart_rounded,
                            label: 'Hasil Ujian',
                            iconColor: AppColors.coralRed,
                            iconBg: AppColors.coralRed.withValues(alpha: 0.12),
                            onTap: () => setState(() => _tabIndex = 3),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_profile',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.person_rounded,
                            label: 'Profile',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.softAqua.withValues(alpha: 0.7),
                            onTap: () => setState(() => _tabIndex = 4),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_settings',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.settings_rounded,
                            label: 'Pengaturan',
                            iconColor: AppColors.mutedTeal,
                            iconBg: AppColors.offWhite,
                            onTap: () => showAppSettingsSheet(context),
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

        const SizedBox(height: 16),

        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Status Ujian Hari Ini',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
        ),
        const SizedBox(height: 10),
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              Expanded(
                child: CatSurface(
                  id: 'student_status_masuk',
                  tabIndex: 0,
                  child: _StatusBox(
                    icon: Icons.login_rounded,
                    label: 'Masuk Ruang',
                    value: '-',
                    color: AppColors.mutedTeal,
                  ),
                ),
              ),
              SizedBox(width: 10),
              Expanded(
                child: CatSurface(
                  id: 'student_status_selesai',
                  tabIndex: 0,
                  child: _StatusBox(
                    icon: Icons.task_alt_rounded,
                    label: 'Selesai',
                    value: '-',
                    color: AppColors.deepBlue,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CatSurface(
            id: 'student_alert_card',
            tabIndex: 0,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(12),
              border: const Border(
                left: BorderSide(color: AppColors.coralRed, width: 4),
              ),
              boxShadow: [
                BoxShadow(
                  color: AppColors.darkNavy.withValues(alpha: 0.05),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Row(
              children: [
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Belum ada sesi ujian aktif saat ini',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppColors.darkNavy,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Siapkan kartu ujian untuk scan QR saat jadwal dimulai',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: AppColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: AppColors.coralRed.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.qr_code_2_rounded,
                    color: AppColors.coralRed,
                    size: 20,
                  ),
                ),
              ],
            ),
          ),
          ),
        ),

        const SizedBox(height: 16),

        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Jadwal Ujian Hari Ini',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
        ),
        const SizedBox(height: 10),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: CatSurface(
            id: 'student_jadwal_card',
            tabIndex: 0,
            child: Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 16),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: const Text(
                'Tidak ada ujian hari ini',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  color: AppColors.textSecondary,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildExamScanPage() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          children: [
            Container(
              width: 82,
              height: 82,
              decoration: BoxDecoration(
                color: AppColors.pastelTurquoise,
                borderRadius: BorderRadius.circular(24),
              ),
              child: const Icon(
                Icons.qr_code_scanner_rounded,
                size: 42,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Scan Kartu Ujian',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 8),
            const Text(
              'Arahkan kamera ke QR kartu ujianmu untuk masuk ke ruang ujian (F-057).',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13.5,
                height: 1.45,
                color: AppColors.textSecondary,
              ),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _startExamEntryFlow,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.darkNavy,
              ),
              icon: const Icon(Icons.camera_alt_outlined, size: 19),
              label: Text(
                _hasScannedCard
                    ? 'Scan QR Pengawas'
                    : 'Buka Kamera Scan Kartu',
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildProfilePage() {
    return SaksiProfileView(
      name: 'Budi Santoso',
      badgePrimary: 'XII RPL 1',
      badgeSecondary: 'NIS 202401045',
      email: 'budi.santoso12@smk.belajar.id',
      roleLabel: 'Siswa',
      schoolName: 'SMK Negeri SaksiUjian',
      academicYear: '2026 / 2027',
      deviceStatus: SupabaseStudentExamRepository.hasActiveSession
          ? 'Terikat di HP ini'
          : 'Mode Preview',
      variant: SaksiAvatarVariant.student,
      stats: [
        ProfileStatItem(
          label: 'Selesai',
          value: '2',
          color: AppColors.deepBlue,
          bg: AppColors.lightAqua,
        ),
        ProfileStatItem(
          label: 'Rata-rata',
          value: '90',
          color: AppColors.darkNavy,
          bg: AppColors.pastelTurquoise.withValues(alpha: 0.65),
        ),
        ProfileStatItem(
          label: 'Ditahan',
          value: '1',
          color: AppColors.coralRed,
          bg: AppColors.coralSoft.withValues(alpha: 0.16),
        ),
      ],
      canLogout: _canLogout,
      onChangePassword: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => const ChangePasswordScreen(),
        ),
      ),
      onOpenSettings: () => showAppSettingsSheet(context),
      onLogout: _logoutToLogin,
    );
  }
}

class _GridMenuTile extends StatelessWidget {
  const _GridMenuTile({
    required this.icon,
    required this.label,
    required this.iconColor,
    required this.iconBg,
    required this.onTap,
    this.highlight = false,
  });

  final IconData icon;
  final String label;
  final Color iconColor;
  final Color iconBg;
  final VoidCallback onTap;
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.pureWhite,
      borderRadius: BorderRadius.circular(14),
      elevation: 0,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: highlight
                  ? AppColors.mutedTeal.withValues(alpha: 0.7)
                  : AppColors.borderLight,
              width: highlight ? 1.4 : 1,
            ),
            boxShadow: [
              BoxShadow(
                color: AppColors.darkNavy.withValues(alpha: 0.06),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(icon, size: 22, color: iconColor),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: AppColors.darkNavy,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusBox extends StatelessWidget {
  const _StatusBox({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ),
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
