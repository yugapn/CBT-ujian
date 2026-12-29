import 'package:flutter/material.dart';
import '../core/auth_session_store.dart';
import '../features/mascot/cat_overlay.dart';
import '../features/mascot/mascot_settings.dart';
import '../features/mascot/surface_registry.dart';
import '../features/proctor/proctor_models.dart';
import '../features/proctor/proctor_widgets.dart';
import '../theme/app_colors.dart';
import '../widgets/force_change_password_dialog.dart';
import '../widgets/meniscus_tab_bar.dart';
import '../widgets/organic_backdrop.dart';
import '../widgets/saksi_avatar.dart';
import '../widgets/saksi_drawer.dart';
import 'login_screen.dart';

/// F-081: Halaman Awal / Dashboard Pengawas (Guru)
/// Tata letak terinspirasi Sekolahan.id + maskot black cat bebas berkeliaran
/// di atas kartu menu + Meniscus Liquid Bottom Tab Bar dengan tab Dashboard.
class ProctorHomeScreen extends StatefulWidget {
  const ProctorHomeScreen({super.key});

  @override
  State<ProctorHomeScreen> createState() => _ProctorHomeScreenState();
}

class _ProctorHomeScreenState extends State<ProctorHomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey _navBarKey = GlobalKey();
  final GlobalKey _dashAppBarKey = GlobalKey();
  final GlobalKey _subAppBarKey = GlobalKey();
  final GlobalKey _scheduleKey = GlobalKey();
  int _tabIndex = 0;
  bool _isWindowActive = true;
  late final List<ProctorParticipant> _participants =
      createInitialProctorParticipants();
  late final List<ProctorSentReport> _reports = createInitialProctorReports();

  static const String _assignedRoom = 'R-04';
  static const String _assignedSession = 'Sesi 1';

  static const List<MeniscusTabItem> _tabs = [
    MeniscusTabItem(
      label: 'Dashboard',
      icon: Icons.home_rounded,
      accent: AppColors.pastelTurquoise,
    ),
    MeniscusTabItem(
      label: 'QR Ruang',
      icon: Icons.qr_code_2_rounded,
      accent: AppColors.mutedTeal,
    ),
    MeniscusTabItem(
      label: 'Peserta',
      icon: Icons.groups_rounded,
      accent: AppColors.paleCyan,
    ),
    MeniscusTabItem(
      label: 'Laporan',
      icon: Icons.assignment_outlined,
      accent: AppColors.coralSoft,
    ),
    MeniscusTabItem(
      label: 'Profile',
      icon: Icons.person_outline_rounded,
      accent: AppColors.lightAqua,
    ),
  ];

  Future<void> _logoutToLogin() async {
    await AuthSessionStore.clear();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => const LoginScreen()),
    );
  }

  void _showSnack(String text) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(text),
        backgroundColor: AppColors.navyDark,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  void _showNotificationsSheet() {
    final locked = _participants
        .where((p) => p.status == ProctorParticipantStatus.terkunci)
        .toList(growable: false);
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Status Siswa Terkunci',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: AppColors.darkNavy,
                ),
              ),
              const SizedBox(height: 10),
              if (locked.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Center(
                    child: Text(
                      'Tidak ada siswa yang sedang terkunci.',
                      style: TextStyle(color: AppColors.textSecondary),
                    ),
                  ),
                )
              else
                ...locked.map(
                  (p) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: CircleAvatar(
                      backgroundColor:
                          AppColors.coralRed.withValues(alpha: 0.14),
                      child: const Icon(
                        Icons.lock_outline_rounded,
                        color: AppColors.coralRed,
                        size: 18,
                      ),
                    ),
                    title: Text(
                      p.name,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 13.5,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    subtitle: Text(
                      p.unlockStatus == UnlockRequestStatus.none
                          ? '${p.className} • Belum diminta buka kunci'
                          : '${p.className} • ${unlockStatusLabel(p.unlockStatus)}${p.unlockKendala != null ? " (${p.unlockKendala})" : ""}',
                      style: const TextStyle(
                        fontSize: 12,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    onTap: () {
                      Navigator.of(ctx).pop();
                      setState(() => _tabIndex = 2);
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  void _scrollToSchedule() {
    final target = _scheduleKey.currentContext;
    if (target != null) {
      Scrollable.ensureVisible(
        target,
        duration: const Duration(milliseconds: 350),
        curve: Curves.easeOutCubic,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.offWhite,
      extendBody: true,
      drawer: SaksiDrawer(
        name: 'Ibu Siti Rahma',
        subtitle1: 'NIP 19860512 201001 2 008',
        subtitle2: 'Pengawas Ruang',
        variant: SaksiAvatarVariant.proctor,
        onSelectProfile: () => setState(() => _tabIndex = 4),
        onLogout: _logoutToLogin,
      ),
      body: CatOverlayHost(
        floorOffset: 86.0,
        floorKey: _navBarKey,
        topVisibleKey: _tabIndex == 0 ? _dashAppBarKey : _subAppBarKey,
        activeTab: _tabIndex,
        showGlasses: true,
        child: Stack(
          children: [
            const Positioned.fill(child: DashboardSoftBackdrop()),
            Column(
              children: [
                if (_tabIndex != 0)
                  SizedBox(
                    width: double.infinity,
                    child: Stack(
                      children: [
                        const Positioned.fill(
                          child: HeroHeaderBackdrop(isProctor: true),
                        ),
                        SafeArea(
                          bottom: false,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Container(
                                key: _subAppBarKey,
                                child: CapsuleAppBar(
                                  onMenuPressed: () =>
                                      _scaffoldKey.currentState?.openDrawer(),
                                  onNotificationPressed:
                                      _showNotificationsSheet,
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.only(
                                  top: 8,
                                  bottom: 34,
                                ),
                                child: Text(
                                  _subPageTitle(),
                                  style: const TextStyle(
                                    fontSize: 18,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.pureWhite,
                                    letterSpacing: 0.4,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.only(bottom: 136),
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 240),
                      child: KeyedSubtree(
                        key: ValueKey(_tabIndex),
                        child: _buildBody(),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      bottomNavigationBar: MeniscusLiquidTabBar(
        key: _navBarKey,
        items: _tabs,
        currentIndex: _tabIndex,
        darkTheme: true,
        onChanged: (i) => setState(() => _tabIndex = i),
      ),
    );
  }

  String _subPageTitle() {
    switch (_tabIndex) {
      case 1:
        return 'QR PENGAWAS';
      case 2:
        return 'PESERTA RUANGAN';
      case 3:
        return 'LAPORAN PENGAWAS';
      case 4:
        return 'PROFILE GURU';
      default:
        return '';
    }
  }

  Widget _buildBody() {
    switch (_tabIndex) {
      case 0:
        return _buildHomeDashboard();
      case 1:
        return ProctorQrView(
          room: _assignedRoom,
          session: _assignedSession,
          isWindowActive: _isWindowActive,
          onToggleWindowPreview: (val) =>
              setState(() => _isWindowActive = val),
        );
      case 2:
        return ProctorParticipantsView(
          room: _assignedRoom,
          isWindowActive: _isWindowActive,
          participants: _participants,
          onRequestUnlock: (participant, kendala) {
            setState(() {
              participant.unlockStatus = UnlockRequestStatus.menunggu;
              participant.unlockKendala = kendala;
            });
            _showSnack(
              'Permintaan buka kunci ${participant.name} ($kendala) terkirim ke admin.',
            );
          },
        );
      case 3:
        return ProctorReportView(
          participants: _participants,
          reports: _reports,
          onSubmitReport: (note, studentName) {
            setState(() {
              _reports.insert(
                0,
                ProctorSentReport(
                  id: 'rep-${DateTime.now().millisecondsSinceEpoch}',
                  time: formatClockNow(),
                  studentName: studentName,
                  note: note,
                ),
              );
            });
            _showSnack('Laporan pengawas terkirim ke admin.');
          },
        );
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
                            onNotificationPressed: _showNotificationsSheet,
                          ),
                        ),
                        const SizedBox(height: 18),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 4.5,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.coralRed.withValues(alpha: 0.22),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(
                              color: AppColors.coralSoft
                                  .withValues(alpha: 0.45),
                            ),
                          ),
                          child: const Text(
                            'SELAMAT MENGAWAS',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.pureWhite,
                              letterSpacing: 1.6,
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),
                        const Text(
                          'IBU SITI RAHMA',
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
                                  color: AppColors.coralSoft
                                      .withValues(alpha: 0.30),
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
                              child: const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.schedule_rounded,
                                    size: 14,
                                    color: AppColors.pastelTurquoise,
                                  ),
                                  SizedBox(width: 6),
                                  Text(
                                    'Aktif H-30 Menit',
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

            Padding(
              padding: EdgeInsets.fromLTRB(16, topPad + 232, 16, 0),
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
                            iconColor: AppColors.pureWhite,
                            iconBg: AppColors.darkNavy,
                            highlight: true,
                            onTap: () => setState(() => _tabIndex = 1),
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
                            onTap: _scrollToSchedule,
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
                            iconColor: AppColors.darkNavy,
                            iconBg: AppColors.pastelTurquoise,
                            onTap: () => setState(() => _tabIndex = 2),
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
                            iconColor: AppColors.coralRed,
                            iconBg: AppColors.coralRed.withValues(alpha: 0.12),
                            onTap: () => setState(() => _tabIndex = 3),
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
                            iconBg: AppColors.softAqua.withValues(alpha: 0.7),
                            onTap: () => setState(() => _tabIndex = 4),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: CatSurface(
                          id: 'proctor_tile_password',
                          tabIndex: 0,
                          child: _GridMenuTile(
                            icon: Icons.lock_reset_rounded,
                            label: 'Password',
                            iconColor: AppColors.mutedTeal,
                            iconBg: AppColors.offWhite,
                            onTap: () => showForceChangePasswordDialog(context),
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
                    value: _isWindowActive
                        ? '${_participants.where((p) => p.status != ProctorParticipantStatus.belumMasuk).length}'
                        : '-',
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
                    value: _isWindowActive
                        ? '${_participants.where((p) => p.status == ProctorParticipantStatus.terkunci).length}'
                        : '-',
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
              onTap: () => setState(() => _tabIndex = 1),
              borderRadius: BorderRadius.circular(12),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(12),
                  border: Border(
                    left: BorderSide(
                      color: _isWindowActive
                          ? AppColors.mutedTeal
                          : AppColors.coralRed,
                      width: 4,
                    ),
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
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _isWindowActive
                                ? 'QR Pengawas aktif — Ruang $_assignedRoom'
                                : 'QR Pengawas belum aktif',
                            style: const TextStyle(
                              fontSize: 13,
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
                    const SizedBox(width: 10),
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: (_isWindowActive
                                ? AppColors.mutedTeal
                                : AppColors.coralRed)
                            .withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(
                        _isWindowActive
                            ? Icons.qr_code_2_rounded
                            : Icons.schedule_rounded,
                        color: _isWindowActive
                            ? AppColors.deepBlue
                            : AppColors.coralRed,
                        size: 20,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),

        const SizedBox(height: 16),

        Padding(
          key: _scheduleKey,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: const Text(
            'Jadwal Tugas Seminggu (F-082)',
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
          child: CatSurface(
            id: 'proctor_jadwal_card',
            tabIndex: 0,
            child: ProctorWeeklyScheduleCard(
              schedules: sampleProctorSchedule,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildProfilePage() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          children: [
            const SaksiAvatar(
              size: 80,
              variant: SaksiAvatarVariant.proctor,
              autoCycle: true,
              enableTapBubble: true,
            ),
            const SizedBox(height: 12),
            const Text(
              'Ibu Siti Rahma',
              style: TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'NIP 19860512 201001 2 008',
              style: TextStyle(fontSize: 13.5, color: AppColors.textSecondary),
            ),
            const SizedBox(height: 2),
            const Text(
              'siti.rahma21@guru.smk.id',
              style: TextStyle(fontSize: 12.5, color: AppColors.gray),
            ),
            const SizedBox(height: 16),
            ListenableBuilder(
              listenable: MascotSettings.instance,
              builder: (context, _) {
                return SwitchListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 4),
                  secondary: const Icon(
                    Icons.pets_rounded,
                    color: AppColors.deepBlue,
                  ),
                  title: const Text(
                    'Maskot Kucing',
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: AppColors.darkNavy,
                    ),
                  ),
                  subtitle: const Text(
                    'Tampilkan kucing hitam interaktif di beranda',
                    style: TextStyle(fontSize: 12),
                  ),
                  value: MascotSettings.instance.enabled,
                  activeThumbColor: AppColors.pureWhite,
                  activeTrackColor: AppColors.deepBlue,
                  onChanged: (val) => MascotSettings.instance.setEnabled(val),
                );
              },
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => showForceChangePasswordDialog(context),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(double.infinity, 48),
                foregroundColor: AppColors.deepBlue,
                side: const BorderSide(color: AppColors.borderLight),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
              ),
              icon: const Icon(Icons.lock_reset_rounded, size: 18),
              label: const Text('Ubah Password'),
            ),
            const SizedBox(height: 10),
            ElevatedButton.icon(
              onPressed: _logoutToLogin,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.coralRed,
                minimumSize: const Size(double.infinity, 48),
              ),
              icon: const Icon(Icons.logout_rounded, size: 18),
              label: const Text('Log Out'),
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
                  ? AppColors.coralSoft.withValues(alpha: 0.7)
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
