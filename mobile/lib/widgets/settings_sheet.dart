import 'package:flutter/material.dart';
import '../core/supabase_config.dart';
import '../features/mascot/mascot_settings.dart';
import '../features/settings/app_settings.dart';
import '../theme/app_colors.dart';
import 'organic_backdrop.dart';

/// Membuka halaman Pengaturan Aplikasi dalam mode full screen.
Future<void> showAppSettingsSheet(
  BuildContext context, {
  String schoolName = 'SMK Negeri SaksiUjian',
}) {
  return Navigator.of(context).push<void>(
    MaterialPageRoute<void>(
      builder: (_) => AppSettingsScreen(schoolName: schoolName),
    ),
  );
}

/// Halaman Pengaturan Aplikasi SaksiUjian (full screen):
/// - Maskot & Tampilan (toggle kucing + ukuran teks soal)
/// - Suara & Getar (haptic + status alarm pelanggaran terkunci)
/// - Kesiapan Ujian (status server/Supabase, kamera, sinkronisasi jam server)
/// - Tentang Aplikasi
class AppSettingsScreen extends StatefulWidget {
  const AppSettingsScreen({
    super.key,
    this.schoolName = 'SMK Negeri SaksiUjian',
  });

  final String schoolName;

  @override
  State<AppSettingsScreen> createState() => _AppSettingsScreenState();
}

class _AppSettingsScreenState extends State<AppSettingsScreen> {
  @override
  void initState() {
    super.initState();
    if (!AppSettings.instance.loaded) {
      AppSettings.instance.load();
    }
    if (!MascotSettings.instance.loaded) {
      MascotSettings.instance.load();
    }
  }

  @override
  Widget build(BuildContext context) {
    final topPad = MediaQuery.paddingOf(context).top;
    final headerHeight = topPad + 72.0;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardSoftBackdrop()),

          // Gelombang header lembut di belakang kartu pertama
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topPad + 146.0,
            child: const HeroHeaderBackdrop(),
          ),

          Positioned.fill(
            child: ListView(
              padding: EdgeInsets.fromLTRB(16, headerHeight + 12, 16, 36),
              children: [
                const _SectionHeader(title: 'Maskot & Tampilan'),
                _SettingsCard(
                  children: [
                    ListenableBuilder(
                      listenable: MascotSettings.instance,
                      builder: (context, _) {
                        return SwitchListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 2,
                          ),
                          secondary: const _SettingIcon(
                            icon: Icons.pets_rounded,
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
                          onChanged: (v) =>
                              MascotSettings.instance.setEnabled(v),
                        );
                      },
                    ),
                    const _CardDivider(),
                    ListenableBuilder(
                      listenable: AppSettings.instance,
                      builder: (context, _) {
                        return SwitchListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 2,
                          ),
                          secondary: const _SettingIcon(
                            icon: Icons.text_fields_rounded,
                            color: AppColors.mutedTeal,
                          ),
                          title: const Text(
                            'Teks Soal Besar',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          subtitle: Text(
                            AppSettings.instance.largeExamText
                                ? 'Ukuran baca: Besar'
                                : 'Ukuran baca: Normal',
                            style: const TextStyle(fontSize: 12),
                          ),
                          value: AppSettings.instance.largeExamText,
                          activeThumbColor: AppColors.pureWhite,
                          activeTrackColor: AppColors.deepBlue,
                          onChanged: (v) =>
                              AppSettings.instance.setLargeExamText(v),
                        );
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                const _SectionHeader(title: 'Suara & Getar'),
                _SettingsCard(
                  children: [
                    ListenableBuilder(
                      listenable: AppSettings.instance,
                      builder: (context, _) {
                        return SwitchListTile(
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 2,
                          ),
                          secondary: const _SettingIcon(
                            icon: Icons.vibration_rounded,
                            color: AppColors.deepBlue,
                          ),
                          title: const Text(
                            'Getar (Haptic)',
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          subtitle: const Text(
                            'Umpan balik getar ringan saat interaksi',
                            style: TextStyle(fontSize: 12),
                          ),
                          value: AppSettings.instance.hapticEnabled,
                          activeThumbColor: AppColors.pureWhite,
                          activeTrackColor: AppColors.deepBlue,
                          onChanged: (v) =>
                              AppSettings.instance.setHapticEnabled(v),
                        );
                      },
                    ),
                    const _CardDivider(),
                    const _CheckRow(
                      icon: Icons.volume_up_rounded,
                      iconColor: AppColors.coralRed,
                      title: 'Alarm Pelanggaran',
                      subtitle:
                          'Otomatis terkunci maksimal saat ujian berlangsung',
                      badgeText: 'Terkunci',
                      badgeColor: AppColors.coralRed,
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                const _SectionHeader(title: 'Kesiapan Ujian'),
                _SettingsCard(
                  children: [
                    _CheckRow(
                      icon: Icons.cloud_done_rounded,
                      iconColor: SupabaseConfig.isConfigured
                          ? AppColors.mutedTeal
                          : AppColors.coralSoft,
                      title: 'Koneksi Server',
                      subtitle: SupabaseConfig.isConfigured
                          ? 'Supabase terkonfigurasi'
                          : 'Mode preview lokal',
                      badgeText:
                          SupabaseConfig.isConfigured ? 'Siap' : 'Mock',
                      badgeColor: SupabaseConfig.isConfigured
                          ? AppColors.deepBlue
                          : AppColors.coralRed,
                    ),
                    const _CardDivider(),
                    const _CheckRow(
                      icon: Icons.qr_code_scanner_rounded,
                      iconColor: AppColors.deepBlue,
                      title: 'Izin Kamera QR',
                      subtitle: 'Dibutuhkan untuk scan kartu & QR pengawas',
                      badgeText: 'HP',
                      badgeColor: AppColors.deepBlue,
                    ),
                    const _CardDivider(),
                    ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 2,
                      ),
                      leading: const _SettingIcon(
                        icon: Icons.sync_rounded,
                        color: AppColors.mutedTeal,
                      ),
                      title: const Text(
                        'Sinkronisasi Jam Server',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: AppColors.darkNavy,
                        ),
                      ),
                      subtitle: const Text(
                        'Menjaga sisa waktu ujian tetap akurat',
                        style: TextStyle(fontSize: 12),
                      ),
                      trailing: const Icon(
                        Icons.chevron_right_rounded,
                        color: AppColors.gray,
                      ),
                      onTap: () {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: const Text(
                              'Jam perangkat tersinkronisasi untuk sesi preview.',
                            ),
                            backgroundColor: AppColors.darkNavy,
                            behavior: SnackBarBehavior.floating,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                const _SectionHeader(title: 'Tentang Aplikasi'),
                _SettingsCard(
                  children: [
                    _CheckRow(
                      icon: Icons.school_rounded,
                      iconColor: AppColors.darkNavy,
                      title: 'SaksiUjian',
                      subtitle: widget.schoolName,
                      badgeText: 'v1.0.0',
                      badgeColor: AppColors.darkNavy,
                    ),
                  ],
                ),
              ],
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
                                    'Pengaturan Aplikasi',
                                    style: TextStyle(
                                      fontSize: 17.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                  Text(
                                    'Tampilan, suara & kesiapan ujian',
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

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 8),
      child: Text(
        title.toUpperCase(),
        style: const TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w800,
          color: AppColors.deepBlue,
          letterSpacing: 0.7,
        ),
      ),
    );
  }
}

class _SettingsCard extends StatelessWidget {
  const _SettingsCard({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.softAqua.withValues(alpha: 0.8)),
        boxShadow: [
          BoxShadow(
            color: AppColors.darkNavy.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(children: children),
    );
  }
}

class _CardDivider extends StatelessWidget {
  const _CardDivider();

  @override
  Widget build(BuildContext context) {
    return const Divider(
      height: 1,
      indent: 62,
      endIndent: 14,
      color: AppColors.borderLight,
    );
  }
}

class _SettingIcon extends StatelessWidget {
  const _SettingIcon({required this.icon, required this.color});

  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 34,
      height: 34,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(icon, size: 19, color: color),
    );
  }
}

class _CheckRow extends StatelessWidget {
  const _CheckRow({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    required this.badgeText,
    required this.badgeColor,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String subtitle;
  final String badgeText;
  final Color badgeColor;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
      leading: _SettingIcon(icon: icon, color: iconColor),
      title: Text(
        title,
        style: const TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w700,
          color: AppColors.darkNavy,
        ),
      ),
      subtitle: Text(subtitle, style: const TextStyle(fontSize: 12)),
      trailing: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: badgeColor.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          badgeText,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w800,
            color: badgeColor,
          ),
        ),
      ),
    );
  }
}
