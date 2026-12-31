import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/auth_session_store.dart';
import '../core/exam_runtime.dart';
import '../features/mascot/cat_controller.dart';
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
import '../features/student_exam/presentation/violation_history_screen.dart';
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
  final CatController _dashCatController = CatController();
  late StudentExamRepository _examRepo = MockStudentExamRepository();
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
            attemptId: lock['attempt_id'] as String?,
            repository: _examRepo,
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

    await AuthSessionStore.clear();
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

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.offWhite,
      drawer: SaksiDrawer(
        name: 'Budi Santoso',
        subtitle1: 'NIS 202401045',
        subtitle2: 'XII RPL 1',
        variant: SaksiAvatarVariant.student,
        onSelectProfile: () => _openSubPage(
          title: 'Profile Siswa',
          subtitle: 'Informasi akun & sekolah',
          hideHeader: true,
          child: _buildProfilePage(),
        ),
        onLogout: _logoutToLogin,
      ),
      body: CatOverlayHost(
        controller: _dashCatController,
        floorOffset: bottomPad + 14.0,
        topVisibleKey: _dashAppBarKey,
        activeTab: 0,
        child: Stack(
          children: [
            const Positioned.fill(child: DashboardSoftBackdrop()),
            Positioned.fill(
              child: SingleChildScrollView(
                padding: EdgeInsets.only(bottom: bottomPad + 48.0),
                child: _buildHomeDashboard(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _openSubPage({
    required String title,
    required String subtitle,
    required Widget child,
    bool hideHeader = false,
  }) async {
    final startX = _dashCatController.x;
    final startY = _dashCatController.y;
    final startDir = _dashCatController.dir;
    final startState = _dashCatController.state;
    await Navigator.of(context).push<void>(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 220),
        reverseTransitionDuration: const Duration(milliseconds: 200),
        pageBuilder: (context, animation, secondaryAnimation) =>
            _StudentSubPageShell(
          title: title,
          subtitle: subtitle,
          hideHeader: hideHeader,
          initialCatX: startX,
          initialCatY: startY,
          initialCatDir: startDir,
          initialCatState: startState,
          onCatExit: (x, y, dir, st) {
            if (!mounted) return;
            _dashCatController.syncFrom(
              startX: x,
              startY: y,
              facingDir: dir,
              prevState: st,
            );
          },
          child: child,
        ),
        transitionsBuilder: (context, animation, secondaryAnimation, page) =>
            FadeTransition(
          opacity: CurvedAnimation(
            parent: animation,
            curve: Curves.easeOutCubic,
          ),
          child: page,
        ),
      ),
    );
  }

  Widget _buildHomeDashboard() {
    final topPad = MediaQuery.paddingOf(context).top;
    final heroHeight = topPad + 306.0;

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
                        const SizedBox(height: 16),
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
                        const SizedBox(height: 14),
                        const Text(
                          'BUDI SANTOSO',
                          style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: AppColors.pureWhite,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const SizedBox(height: 16),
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
              padding: EdgeInsets.fromLTRB(16, topPad + 254, 16, 0),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: CatSurface(
                          id: 'student_tile_ujian',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.assignment_rounded,
                            label: 'Ujian CBT',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            highlight: true,
                            onTap: () => _openSubPage(
                              title: 'Ujian CBT',
                              subtitle: 'Scan kartu & mulai ujian',
                              child: _buildExamScanPage(),
                            ),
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
                            onTap: () => _openSubPage(
                              title: 'Jadwal Ujian',
                              subtitle: 'Agenda ujian mingguanmu',
                              child: StudentScheduleView(
                                futureSchedules: _schedulesFuture,
                              ),
                            ),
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
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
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
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: () => _openSubPage(
                              title: 'Hasil Ujian',
                              subtitle: 'Rekap nilai ujian yang diumumkan',
                              child: StudentResultsView(
                                futureResults: _resultsFuture,
                              ),
                            ),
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
                            iconBg: AppColors.lightAqua,
                            onTap: () => _openSubPage(
                              title: 'Profile Siswa',
                              subtitle: 'Informasi akun & sekolah',
                              hideHeader: true,
                              child: _buildProfilePage(),
                            ),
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
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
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
      child: Column(
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(22),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(22),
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
            child: Column(
              children: [
                Container(
                  width: 78,
                  height: 78,
                  decoration: BoxDecoration(
                    color: AppColors.pastelTurquoise.withValues(alpha: 0.75),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    _hasScannedCard
                        ? Icons.verified_rounded
                        : Icons.qr_code_scanner_rounded,
                    size: 38,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  _hasScannedCard ? 'Scan QR Pengawas' : 'Scan Kartu Ujian',
                  style: const TextStyle(
                    fontSize: 19,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  _hasScannedCard
                      ? 'Kartu sudah terverifikasi. Sekarang scan QR yang ditampilkan pengawas ruangan.'
                      : 'Arahkan kamera ke QR pada kartu ujianmu untuk masuk ke ruang ujian.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(
                    fontSize: 13,
                    height: 1.45,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton.icon(
                  onPressed: _startExamEntryFlow,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.darkNavy,
                    minimumSize: const Size(double.infinity, 48),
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
          const SizedBox(height: 16),

          // Alur langkah masuk ujian (jelas & informatif)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: AppColors.pureWhite,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(
                color: AppColors.softAqua.withValues(alpha: 0.85),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Alur Masuk Ujian',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 12),
                _EntryStepRow(
                  number: '1',
                  title: 'Scan Kartu Ujian',
                  subtitle: 'Verifikasi identitas peserta milikmu',
                  done: _hasScannedCard,
                  active: !_hasScannedCard,
                ),
                const SizedBox(height: 10),
                _EntryStepRow(
                  number: '2',
                  title: 'Scan QR Pengawas',
                  subtitle: 'Konfirmasi kehadiran di ruang ujian',
                  done: false,
                  active: _hasScannedCard,
                ),
                const SizedBox(height: 10),
                const _EntryStepRow(
                  number: '3',
                  title: 'Tata Tertib & Mulai',
                  subtitle: 'Baca ketentuan lalu mulai mengerjakan',
                  done: false,
                  active: false,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 6),
            child: Row(
              children: [
                Icon(
                  Icons.wb_sunny_outlined,
                  size: 16,
                  color: AppColors.mutedTeal,
                ),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Pastikan pencahayaan cukup dan kode QR terlihat jelas di layar.',
                    style: TextStyle(
                      fontSize: 12,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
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
      onBack: () => Navigator.of(context).maybePop(),
      onOpenViolationHistory: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => const ViolationHistoryScreen(),
        ),
      ),
      onChangePassword: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => const ChangePasswordScreen(),
        ),
      ),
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

/// Shell halaman penuh konsisten seperti `Kisi-kisi Ujian` & `Pengaturan Aplikasi`
/// agar semua menu memiliki efek transisi `MaterialPageRoute` yang sama halus.
/// Maskot kucing tetap menemani di halaman non-ujian (Jadwal, Hasil, Profile).
class _StudentSubPageShell extends StatefulWidget {
  const _StudentSubPageShell({
    required this.title,
    required this.subtitle,
    required this.child,
    this.hideHeader = false,
    this.initialCatX,
    this.initialCatY,
    this.initialCatDir = 1,
    this.initialCatState = CatState.sit,
    this.onCatExit,
  });

  final String title;
  final String subtitle;
  final Widget child;
  final bool hideHeader;
  final double? initialCatX;
  final double? initialCatY;
  final int initialCatDir;
  final CatState initialCatState;
  final void Function(double x, double y, int dir, CatState state)? onCatExit;

  @override
  State<_StudentSubPageShell> createState() => _StudentSubPageShellState();
}

class _StudentSubPageShellState extends State<_StudentSubPageShell> {
  late final CatController _subCatController = CatController();
  bool _reportedExit = false;

  void _reportCatExit() {
    if (_reportedExit || widget.title == 'Ujian CBT') return;
    _reportedExit = true;
    widget.onCatExit?.call(
      _subCatController.x,
      _subCatController.y,
      _subCatController.dir,
      _subCatController.state,
    );
  }

  @override
  void initState() {
    super.initState();
    final x = widget.initialCatX;
    final y = widget.initialCatY;
    if (x != null && y != null && widget.title != 'Ujian CBT') {
      _subCatController.syncFrom(
        startX: x,
        startY: y,
        facingDir: widget.initialCatDir,
        prevState: widget.initialCatState,
      );
    }
  }

  @override
  void dispose() {
    _reportCatExit();
    _subCatController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final headerHeight = topPad + 72.0;
    final showCat = widget.title != 'Ujian CBT';
    final isFullWhite = widget.hideHeader;

    return PopScope(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop) _reportCatExit();
      },
      child: Scaffold(
      backgroundColor: isFullWhite ? AppColors.pureWhite : AppColors.offWhite,
      body: CatOverlayHost(
        controller: _subCatController,
        floorOffset: bottomPad + 14.0,
        isActive: showCat,
        child: Stack(
          children: [
            if (!isFullWhite)
              const Positioned.fill(child: DashboardSoftBackdrop()),

            // Gelombang header lembut di belakang kartu pertama
            if (!isFullWhite)
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: topPad + 148.0,
                child: const HeroHeaderBackdrop(),
              ),

            Positioned.fill(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(
                  0,
                  isFullWhite ? 0 : headerHeight + 12.0,
                  0,
                  bottomPad + 48.0,
                ),
                child: widget.child,
              ),
            ),

            // Header solid ter-clip (hanya jika tidak memakai banner sendiri)
            if (!isFullWhite)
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
                                  onPressed: () {
                                    _reportCatExit();
                                    Navigator.of(context).pop();
                                  },
                                  tooltip: 'Kembali',
                                  style: IconButton.styleFrom(
                                    backgroundColor: AppColors.pureWhite
                                        .withValues(alpha: 0.14),
                                    minimumSize: const Size(38, 38),
                                    tapTargetSize:
                                        MaterialTapTargetSize.shrinkWrap,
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
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        widget.title,
                                        style: const TextStyle(
                                          fontSize: 17.5,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.pureWhite,
                                        ),
                                      ),
                                      Text(
                                        widget.subtitle,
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
          ],
        ),
      ),
      ),
    );
  }
}

class _EntryStepRow extends StatelessWidget {
  const _EntryStepRow({
    required this.number,
    required this.title,
    required this.subtitle,
    required this.done,
    required this.active,
  });

  final String number;
  final String title;
  final String subtitle;
  final bool done;
  final bool active;

  @override
  Widget build(BuildContext context) {
    final Color circleBg = done
        ? AppColors.mutedTeal
        : active
            ? AppColors.darkNavy
            : AppColors.lightAqua;
    final Color circleFg = (done || active)
        ? AppColors.pureWhite
        : AppColors.textSecondary;

    return Row(
      children: [
        Container(
          width: 28,
          height: 28,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: circleBg,
            shape: BoxShape.circle,
          ),
          child: done
              ? const Icon(Icons.check_rounded, size: 16, color: AppColors.pureWhite)
              : Text(
                  number,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w800,
                    color: circleFg,
                  ),
                ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: active || done
                      ? AppColors.darkNavy
                      : AppColors.textSecondary,
                ),
              ),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 12,
                  color: AppColors.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
