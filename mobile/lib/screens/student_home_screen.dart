import 'package:flutter/material.dart';
import '../features/mascot/cat_overlay.dart';
import '../features/mascot/mascot_settings.dart';
import '../features/mascot/surface_registry.dart';
import '../theme/app_colors.dart';
import '../widgets/force_change_password_dialog.dart';
import '../widgets/meniscus_tab_bar.dart';
import '../widgets/organic_backdrop.dart';
import '../widgets/saksi_avatar.dart';
import '../widgets/saksi_drawer.dart';
import 'login_screen.dart';

/// F-052: Halaman Awal / Dashboard Siswa
/// Tata letak terinspirasi Sekolahan.id + maskot black cat bebas berkeliaran
/// di atas kartu menu + Meniscus Liquid Bottom Tab Bar dengan tab Dashboard.
class StudentHomeScreen extends StatefulWidget {
  const StudentHomeScreen({super.key});

  @override
  State<StudentHomeScreen> createState() => _StudentHomeScreenState();
}

class _StudentHomeScreenState extends State<StudentHomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final GlobalKey _navBarKey = GlobalKey();
  final GlobalKey _dashAppBarKey = GlobalKey();
  final GlobalKey _subAppBarKey = GlobalKey();
  int _tabIndex = 0;

  static const List<MeniscusTabItem> _tabs = [
    MeniscusTabItem(
      label: 'Dashboard',
      icon: Icons.home_rounded,
      accent: AppColors.pastelTurquoise,
    ),
    MeniscusTabItem(
      label: 'Ujian',
      icon: Icons.qr_code_scanner_rounded,
      accent: AppColors.mutedTeal,
    ),
    MeniscusTabItem(
      label: 'Jadwal',
      icon: Icons.calendar_month_rounded,
      accent: AppColors.paleCyan,
    ),
    MeniscusTabItem(
      label: 'Hasil',
      icon: Icons.bar_chart_rounded,
      accent: AppColors.coralSoft,
    ),
    MeniscusTabItem(
      label: 'Profile',
      icon: Icons.person_outline_rounded,
      accent: AppColors.lightAqua,
    ),
  ];

  void _logoutToLogin() {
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
    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.offWhite,
      extendBody: true,
      drawer: SaksiDrawer(
        name: 'Budi Santoso',
        subtitle1: 'NIS 202401045',
        subtitle2: 'XII RPL 1',
        variant: SaksiAvatarVariant.student,
        onSelectProfile: () => setState(() => _tabIndex = 4),
        onLogout: _logoutToLogin,
      ),
      body: CatOverlayHost(
        floorOffset: 86.0,
        floorKey: _navBarKey,
        topVisibleKey: _tabIndex == 0 ? _dashAppBarKey : _subAppBarKey,
        activeTab: _tabIndex,
        isActive: _tabIndex != 1, // Sembunyikan/jeda saat tab ujian CBT (scan)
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
                        const Positioned.fill(child: HeroHeaderBackdrop()),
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
                                  onNotificationPressed: () =>
                                      _showSnack('Belum ada notifikasi baru.'),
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
        onChanged: (i) => setState(() => _tabIndex = i),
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
        return _buildSectionPage(
          icon: Icons.calendar_month_rounded,
          title: 'Jadwal Ujian',
          message: 'Belum ada jadwal ujian untuk kelas XII RPL 1.',
          accent: AppColors.deepBlue,
        );
      case 3:
        return _buildSectionPage(
          icon: Icons.bar_chart_rounded,
          title: 'Hasil Ujian',
          message: 'Belum ada hasil ujian yang diumumkan.',
          accent: AppColors.coralRed,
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
                            onTap: () => _showSnack(
                              'Belum ada kisi-kisi yang diterbitkan.',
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
                          id: 'student_tile_password',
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
              onPressed: () => _showSnack(
                'Kamera scan QR akan aktif saat modul F-057 terhubung.',
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.darkNavy,
              ),
              icon: const Icon(Icons.camera_alt_outlined, size: 19),
              label: const Text('Buka Kamera Scan'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionPage({
    required IconData icon,
    required String title,
    required String message,
    required Color accent,
  }) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 38),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 36, color: accent),
            ),
            const SizedBox(height: 16),
            Text(
              title,
              style: const TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 14,
                height: 1.45,
                color: AppColors.textSecondary,
              ),
            ),
          ],
        ),
      ),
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
              variant: SaksiAvatarVariant.student,
              autoCycle: true,
              enableTapBubble: true,
            ),
            const SizedBox(height: 12),
            const Text(
              'Budi Santoso',
              style: TextStyle(
                fontSize: 19,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
            const SizedBox(height: 4),
            const Text(
              'NIS 202401045 • XII RPL 1',
              style: TextStyle(fontSize: 13.5, color: AppColors.textSecondary),
            ),
            const SizedBox(height: 2),
            const Text(
              'budi.santoso12@smk.belajar.id',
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
