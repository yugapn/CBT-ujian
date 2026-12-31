import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../core/auth_session_store.dart';
import '../features/mascot/cat_controller.dart';
import '../features/mascot/cat_overlay.dart';
import '../features/mascot/surface_registry.dart';
import '../features/proctor/proctor_models.dart';
import '../features/proctor/proctor_supabase_service.dart';
import '../features/proctor/proctor_widgets.dart';
import '../features/student_exam/data/supabase_exam_repository.dart';
import '../theme/app_colors.dart';
import '../widgets/organic_backdrop.dart';
import '../widgets/saksi_avatar.dart';
import '../widgets/saksi_drawer.dart';
import '../widgets/saksi_profile_view.dart';
import '../widgets/settings_sheet.dart';
import 'change_password_screen.dart';
import 'login_screen.dart';

/// Halaman Awal / Dashboard Pengawas (Guru) — selaras dengan desain Siswa:
/// tanpa bottom navbar, grid menu seragam 3×2, sub-halaman full-screen dengan
/// header solid ter-clip & transisi fade, serta maskot black cat bebas.
class ProctorHomeScreen extends StatefulWidget {
  const ProctorHomeScreen({super.key});

  @override
  State<ProctorHomeScreen> createState() => _ProctorHomeScreenState();
}

class _ProctorHomeScreenState extends State<ProctorHomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey _dashAppBarKey = GlobalKey();
  final CatController _dashCatController = CatController();

  bool _isWindowActive = true;
  ProctorSessionContext? _proctorCtx;
  List<ProctorScheduleItem> _schedules =
      List<ProctorScheduleItem>.of(sampleProctorSchedule);
  List<ProctorParticipant> _participants =
      List<ProctorParticipant>.of(createInitialProctorParticipants());
  late List<ProctorSentReport> _reports =
      List<ProctorSentReport>.of(createInitialProctorReports());

  String get _assignedRoom => _proctorCtx?.roomCode ?? 'R-04';
  String get _assignedSession => _proctorCtx?.sessionLabel ?? 'Sesi 1';
  String get _guruName => _proctorCtx?.guruName ?? 'Ibu Siti Rahma';
  String get _guruNip => _proctorCtx?.guruNip ?? '19860512 201001 2 008';
  String get _guruEmail => _proctorCtx?.email ?? 'siti.rahma@smk.belajar.id';

  @override
  void initState() {
    super.initState();
    _initSupabaseProctor();
  }

  Future<void> _initSupabaseProctor() async {
    if (!ProctorSupabaseService.hasActiveSession) return;
    try {
      final ctx = await ProctorSupabaseService.instance.fetchActiveContext();
      if (!mounted || ctx == null) return;
      final serverReports =
          await ProctorSupabaseService.instance.fetchReports(ctx);
      final serverSchedules =
          await ProctorSupabaseService.instance.fetchSchedules(ctx);
      final serverParticipants =
          await ProctorSupabaseService.instance.fetchParticipants(ctx);
      if (!mounted) return;
      setState(() {
        _proctorCtx = ctx;
        if (serverReports.isNotEmpty) {
          _reports = List<ProctorSentReport>.of(serverReports);
        }
        if (serverSchedules.isNotEmpty) {
          _schedules = List<ProctorScheduleItem>.of(serverSchedules);
        }
        if (serverParticipants.isNotEmpty) {
          _participants = List<ProctorParticipant>.of(serverParticipants);
        }
      });
    } catch (_) {
      // Tetap gunakan data preview jika gagal memuat konteks Supabase
    }
  }

  Future<void> _logoutToLogin() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.pureWhite,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text(
          'Keluar dari Akun?',
          style: TextStyle(
            fontSize: 18,
            fontWeight: FontWeight.w800,
            color: AppColors.darkNavy,
          ),
        ),
        content: const Text(
          'Kamu perlu masuk kembali dengan email dan password untuk melanjutkan tugas mengawas.',
          style: TextStyle(
            fontSize: 13.5,
            height: 1.45,
            color: AppColors.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Batal',
              style: TextStyle(
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.coralRed,
              foregroundColor: AppColors.pureWhite,
              minimumSize: const Size(0, 42),
              padding: const EdgeInsets.symmetric(horizontal: 20),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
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
            _ProctorSubPageShell(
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

  void _openQrPage() {
    _openSubPage(
      title: 'QR Pengawas',
      subtitle: 'Ruang $_assignedRoom • $_assignedSession',
      child: StatefulBuilder(
        builder: (ctx, setLocal) => ProctorQrView(
          room: _assignedRoom,
          session: _assignedSession,
          isWindowActive: _isWindowActive,
          onGenerateToken: (_proctorCtx != null &&
                  _proctorCtx!.hasAssignedRoom)
              ? () => ProctorSupabaseService.instance.createProctorQr(
                    sesiId: _proctorCtx!.sesiId!,
                    ruanganId: _proctorCtx!.ruanganId!,
                    detik: 30,
                  )
              : null,
          onToggleWindowPreview: (val) {
            setState(() => _isWindowActive = val);
            setLocal(() {});
          },
        ),
      ),
    );
  }

  void _openSchedulePage() {
    _openSubPage(
      title: 'Jadwal Mengawas',
      subtitle: 'Agenda tugas pengawas minggu ini',
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
        child: ProctorWeeklyScheduleCard(
          schedules: _schedules,
        ),
      ),
    );
  }

  void _openParticipantsPage() {
    _openSubPage(
      title: 'Peserta Ruangan',
      subtitle: 'Pantau status & buka kunci siswa',
      child: StatefulBuilder(
        builder: (localCtx, setLocal) => ProctorParticipantsView(
          room: _assignedRoom,
          isWindowActive: _isWindowActive,
          participants: _participants,
          onRequestUnlock: (participant, kendala) async {
            setState(() {
              participant.unlockStatus = UnlockRequestStatus.menunggu;
              participant.unlockKendala = kendala;
            });
            if (localCtx.mounted) setLocal(() {});

            var sent = false;
            if (ProctorSupabaseService.hasActiveSession &&
                _proctorCtx != null) {
              try {
                sent = await ProctorSupabaseService.instance.requestUnlock(
                  pengerjaanId: participant.id,
                  kendalaLabel: kendala,
                );
              } catch (_) {}
            }
            if (!mounted) return;
            _showSnack(
              sent
                  ? 'Permintaan buka kunci ${participant.name} ($kendala) terkirim ke server.'
                  : 'Permintaan buka kunci ${participant.name} ($kendala) tersimpan (mode preview).',
            );
          },
        ),
      ),
    );
  }

  void _openReportsPage() {
    _openSubPage(
      title: 'Laporan Pengawas',
      subtitle: 'Catat kejadian penting selama ujian',
      child: StatefulBuilder(
        builder: (localCtx, setLocal) => ProctorReportView(
          participants: _participants,
          reports: _reports,
          onSubmitReport: (note, studentName) async {
            final newReport = ProctorSentReport(
              id: 'rep-${DateTime.now().millisecondsSinceEpoch}',
              time: formatClockNow(),
              studentName: studentName,
              note: note,
            );
            // Tampilkan langsung di Riwayat Laporan (aman walau hot reload)
            setState(() => _reports = [newReport, ..._reports]);
            if (localCtx.mounted) setLocal(() {});

            final proctorCtx = _proctorCtx;
            var sentToServer = false;
            if (proctorCtx != null && proctorCtx.hasAssignedRoom) {
              try {
                sentToServer =
                    await ProctorSupabaseService.instance.submitReport(
                  ctx: proctorCtx,
                  isi: studentName != null ? '[$studentName] $note' : note,
                );
              } catch (_) {}
            }
            if (!mounted) return;
            _showSnack(
              sentToServer
                  ? 'Laporan tersimpan di server & terkirim ke admin.'
                  : 'Laporan tersimpan di mode preview.',
            );
          },
        ),
      ),
    );
  }

  void _openProfilePage() {
    _openSubPage(
      title: 'Profile Pengawas',
      subtitle: 'Informasi akun & penugasan',
      hideHeader: true,
      child: _buildProfilePage(),
    );
  }

  void _openSettingsPage() {
    _openSubPage(
      title: 'Pengaturan',
      subtitle: 'Preferensi tampilan & perangkat',
      hideHeader: true,
      child: const AppSettingsScreen(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomPad = MediaQuery.paddingOf(context).bottom;

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.offWhite,
      drawer: SaksiDrawer(
        name: _guruName,
        subtitle1: 'NIP $_guruNip',
        subtitle2: 'Pengawas Ruang',
        variant: SaksiAvatarVariant.proctor,
        onSelectProfile: _openProfilePage,
        onLogout: _logoutToLogin,
      ),
      body: CatOverlayHost(
        controller: _dashCatController,
        floorOffset: bottomPad + 14.0,
        topVisibleKey: _dashAppBarKey,
        activeTab: 0,
        showGlasses: true,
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

  Widget _buildHomeDashboard() {
    final topPad = MediaQuery.paddingOf(context).top;
    final heroHeight = topPad + 306.0;
    final activeCount = _participants
        .where((p) => p.status != ProctorParticipantStatus.belumMasuk)
        .length;
    final lockedCount = _participants
        .where((p) => p.status == ProctorParticipantStatus.terkunci)
        .length;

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
                  const Positioned.fill(
                    child: HeroHeaderBackdrop(isProctor: true),
                  ),
                  Padding(
                    padding: EdgeInsets.only(top: topPad),
                    child: Column(
                      children: [
                        Container(
                          key: _dashAppBarKey,
                          child: CapsuleAppBar(
                            onMenuPressed: () =>
                                _scaffoldKey.currentState?.openDrawer(),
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
                            'SELAMAT MENGAWAS',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.pastelTurquoise,
                              letterSpacing: 1.6,
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Text(
                          _guruName.toUpperCase(),
                          style: const TextStyle(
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
                                    'Pengawas Ruang',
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
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(
                                    Icons.schedule_rounded,
                                    size: 14,
                                    color: AppColors.pastelTurquoise,
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    'Ruang $_assignedRoom • $_assignedSession',
                                    style: const TextStyle(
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

            // Grid Menu 3×2 dengan warna ikon seragam seperti Siswa
            Padding(
              padding: EdgeInsets.fromLTRB(16, topPad + 254, 16, 0),
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_qr',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.qr_code_2_rounded,
                            label: 'QR Ruang',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openQrPage,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_jadwal',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.calendar_today_rounded,
                            label: 'Jadwal',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openSchedulePage,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_peserta',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.groups_rounded,
                            label: 'Peserta',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openParticipantsPage,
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
                          id: 'proctor_tile_laporan',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.assignment_outlined,
                            label: 'Laporan',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openReportsPage,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_profile',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.person_rounded,
                            label: 'Profile',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openProfilePage,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_settings',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.settings_rounded,
                            label: 'Pengaturan',
                            iconColor: AppColors.deepBlue,
                            iconBg: AppColors.lightAqua,
                            onTap: _openSettingsPage,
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

        const SizedBox(height: 18),

        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Status Ruangan Hari Ini',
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
          child: Row(
            children: [
              Expanded(
                child: CatSurface(
                  id: 'proctor_status_hadir',
                  tabIndex: 0,
                  child: _StatusBox(
                    icon: Icons.check_circle_outline_rounded,
                    label: 'Aktif / Hadir',
                    value: _isWindowActive ? '$activeCount' : '-',
                    color: AppColors.mutedTeal,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: CatSurface(
                  id: 'proctor_status_terkunci',
                  tabIndex: 0,
                  child: _StatusBox(
                    icon: Icons.lock_outline_rounded,
                    label: 'Terkunci',
                    value: _isWindowActive ? '$lockedCount' : '-',
                    color: AppColors.coralRed,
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
            id: 'proctor_alert_card',
            tabIndex: 0,
            child: InkWell(
              onTap: _openQrPage,
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 13,
                ),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: AppColors.borderLight,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.darkNavy.withValues(alpha: 0.04),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.lightAqua,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(
                        _isWindowActive
                            ? Icons.qr_code_2_rounded
                            : Icons.schedule_rounded,
                        color: _isWindowActive
                            ? AppColors.deepBlue
                            : AppColors.coralRed,
                        size: 22,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _isWindowActive
                                ? 'QR Pengawas aktif — Ruang $_assignedRoom'
                                : 'QR Pengawas belum aktif',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            _isWindowActive
                                ? 'Tap untuk membuka QR rotasi $_assignedSession & daftar peserta'
                                : 'QR & daftar peserta aktif 30 menit sebelum sesi dimulai',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.chevron_right_rounded,
                      color: AppColors.textSecondary,
                      size: 20,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),

        const SizedBox(height: 18),

        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              const Expanded(
                child: Text(
                  'Tugas Berikutnya',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
              ),
              InkWell(
                borderRadius: BorderRadius.circular(8),
                onTap: _openSchedulePage,
                child: const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                  child: Text(
                    'Lihat semua',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.deepBlue,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        if (_schedules.isNotEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: CatSurface(
              id: 'proctor_jadwal_card',
              tabIndex: 0,
              child: InkWell(
                borderRadius: BorderRadius.circular(16),
                onTap: _openSchedulePage,
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.pureWhite,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: const Color(0xFFF5B851).withValues(alpha: 0.7),
                      width: 1.2,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.darkNavy.withValues(alpha: 0.04),
                        blurRadius: 10,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: AppColors.darkNavy,
                          borderRadius: BorderRadius.circular(13),
                        ),
                        alignment: Alignment.center,
                        child: Text(
                          _schedules.first.room,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.pureWhite,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 2,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFFFF3CD),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    _schedules.first.session,
                                    style: const TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkNavy,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  '${_schedules.first.dayLabel}, ${_schedules.first.dateLabel}',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.deepBlue,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 5),
                            Text(
                              _schedules.first.subjectSummary,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                                color: AppColors.darkNavy,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${_schedules.first.timeRange} WIB • ${_schedules.length} tugas minggu ini',
                              style: const TextStyle(
                                fontSize: 11.5,
                                color: AppColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.textSecondary,
                        size: 20,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _buildProfilePage() {
    final activeCount = _participants
        .where((p) => p.status != ProctorParticipantStatus.belumMasuk)
        .length;
    final lockedCount = _participants
        .where((p) => p.status == ProctorParticipantStatus.terkunci)
        .length;

    return SaksiProfileView(
      name: _guruName,
      badgePrimary: 'Pengawas Ruang',
      badgeSecondary: 'NIP $_guruNip',
      email: _guruEmail,
      roleLabel: 'Pengawas',
      schoolName: 'SMK Negeri SaksiUjian',
      academicYear: '2026 / 2027',
      deviceStatus: ProctorSupabaseService.hasActiveSession
          ? 'Terikat di HP ini'
          : 'Mode Preview',
      variant: SaksiAvatarVariant.proctor,
      canLogout: true,
      onBack: () => Navigator.of(context).pop(),
      stats: [
        ProfileStatItem(
          label: 'Hadir',
          value: '$activeCount',
          color: AppColors.deepBlue,
          bg: AppColors.lightAqua,
        ),
        ProfileStatItem(
          label: 'Terkunci',
          value: '$lockedCount',
          color: AppColors.coralRed,
          bg: AppColors.coralRed.withValues(alpha: 0.12),
        ),
        ProfileStatItem(
          label: 'Laporan',
          value: '${_reports.length}',
          color: AppColors.darkNavy,
          bg: AppColors.softAqua.withValues(alpha: 0.6),
        ),
      ],
      onChangePassword: () {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => const ChangePasswordScreen(),
          ),
        );
      },
      onLogout: _logoutToLogin,
    );
  }
}

/// Shell sub-halaman full-screen Pengawas dengan header solid ter-clip dan
/// maskot kucing tersinkronisasi (identik dengan `_StudentSubPageShell`).
class _ProctorSubPageShell extends StatefulWidget {
  const _ProctorSubPageShell({
    required this.title,
    required this.subtitle,
    required this.child,
    required this.hideHeader,
    required this.initialCatX,
    required this.initialCatY,
    required this.initialCatDir,
    required this.initialCatState,
    required this.onCatExit,
  });

  final String title;
  final String subtitle;
  final Widget child;
  final bool hideHeader;
  final double initialCatX;
  final double initialCatY;
  final int initialCatDir;
  final CatState initialCatState;
  final void Function(double x, double y, int dir, CatState state) onCatExit;

  @override
  State<_ProctorSubPageShell> createState() => _ProctorSubPageShellState();
}

class _ProctorSubPageShellState extends State<_ProctorSubPageShell> {
  final CatController _catController = CatController();
  bool _synced = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_synced) {
      _synced = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _catController.syncFrom(
          startX: widget.initialCatX,
          startY: widget.initialCatY,
          facingDir: widget.initialCatDir,
          prevState: widget.initialCatState,
        );
      });
    }
  }

  @override
  void dispose() {
    widget.onCatExit(
      _catController.x,
      _catController.y,
      _catController.dir,
      _catController.state,
    );
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final headerHeight = topPad + 72.0;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: CatOverlayHost(
        controller: _catController,
        floorOffset: bottomPad + 14.0,
        activeTab: 0,
        showGlasses: true,
        child: widget.hideHeader
            ? widget.child
            : Stack(
                children: [
                  const Positioned.fill(child: DashboardSoftBackdrop()),
                  Positioned(
                    top: 0,
                    left: 0,
                    right: 0,
                    height: topPad + 148.0,
                    child: const HeroHeaderBackdrop(isProctor: true),
                  ),
                  Positioned.fill(
                    child: SingleChildScrollView(
                      padding: EdgeInsets.fromLTRB(
                        0,
                        headerHeight + 12,
                        0,
                        bottomPad + 48.0,
                      ),
                      child: widget.child,
                    ),
                  ),
                  // Header solid ter-clip agar konten tidak tembus saat di-scroll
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
                              child:
                                  const HeroHeaderBackdrop(isProctor: true),
                            ),
                            SafeArea(
                              bottom: false,
                              child: Padding(
                                padding:
                                    const EdgeInsets.fromLTRB(12, 8, 16, 8),
                                child: Row(
                                  children: [
                                    IconButton(
                                      onPressed: () =>
                                          Navigator.of(context).pop(),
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
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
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
  });

  final IconData icon;
  final String label;
  final Color iconColor;
  final Color iconBg;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.pureWhite,
      borderRadius: BorderRadius.circular(18),
      elevation: 0,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
          decoration: BoxDecoration(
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
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(icon, color: iconColor, size: 22),
              ),
              const SizedBox(height: 8),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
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
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
        boxShadow: [
          BoxShadow(
            color: AppColors.darkNavy.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 18, color: color),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                    fontFeatures: [FontFeature.tabularFigures()],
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
