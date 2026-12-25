import 'package:flutter/material.dart';
import '../core/supabase_config.dart';
import '../features/mascot/mascot_settings.dart';
import '../features/settings/app_settings.dart';
import '../theme/app_colors.dart';

/// Bottom sheet Pengaturan Aplikasi SaksiUjian:
/// - Maskot & Tampilan (toggle kucing + ukuran teks soal)
/// - Suara & Getar (haptic + volume alarm pelanggaran)
/// - Kesiapan Ujian (status server/Supabase, kamera, sinkronisasi jam server)
/// - Tentang Aplikasi
Future<void> showAppSettingsSheet(
  BuildContext context, {
  String schoolName = 'SMK Negeri SaksiUjian',
}) {
  if (!AppSettings.instance.loaded) {
    AppSettings.instance.load();
  }
  if (!MascotSettings.instance.loaded) {
    MascotSettings.instance.load();
  }

  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AppColors.offWhite,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
    ),
    builder: (context) {
      return DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.78,
        maxChildSize: 0.92,
        minChildSize: 0.50,
        builder: (context, scrollController) {
          return Column(
            children: [
              const SizedBox(height: 12),
              Container(
                width: 44,
                height: 4,
                decoration: BoxDecoration(
                  color: AppColors.softAqua,
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 14, 12, 6),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: AppColors.pastelTurquoise.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(
                        Icons.settings_rounded,
                        size: 20,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Pengaturan Aplikasi',
                            style: TextStyle(
                              fontSize: 17.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.darkNavy,
                            ),
                          ),
                          Text(
                            'Tampilan, suara, dan kesiapan ujian',
                            style: TextStyle(
                              fontSize: 12,
                              color: AppColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(
                        Icons.close_rounded,
                        color: AppColors.darkNavy,
                      ),
                    ),
                  ],
                ),
              ),
              const Divider(color: AppColors.borderLight, height: 1),
              Expanded(
                child: ListView(
                  controller: scrollController,
                  padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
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
                          badgeText: SupabaseConfig.isConfigured
                              ? 'Siap'
                              : 'Mock',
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
                          subtitle: schoolName,
                          badgeText: 'v1.0.0',
                          badgeColor: AppColors.darkNavy,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          );
        },
      );
    },
  );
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
