import 'package:flutter/material.dart';
import '../features/mascot/mascot_settings.dart';
import '../screens/change_password_screen.dart';
import '../theme/app_colors.dart';
import 'organic_backdrop.dart';
import 'saksi_avatar.dart';

/// Drawer samping SaksiUjian yang bersih dan natural (tanpa tumpukan kotak).
class SaksiDrawer extends StatelessWidget {
  const SaksiDrawer({
    super.key,
    required this.name,
    required this.subtitle1,
    required this.subtitle2,
    required this.variant,
    required this.onSelectProfile,
    required this.onLogout,
  });

  final String name;
  final String subtitle1;
  final String subtitle2;
  final SaksiAvatarVariant variant;
  final VoidCallback onSelectProfile;
  final VoidCallback onLogout;

  @override
  Widget build(BuildContext context) {
    final isProctor = variant == SaksiAvatarVariant.proctor;
    final topPad = MediaQuery.paddingOf(context).top;

    return Drawer(
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.horizontal(right: Radius.circular(24)),
      ),
      child: Column(
        children: [
          // Header ilustratif menyatu dengan HeroHeaderBackdrop
          ClipRRect(
            borderRadius: const BorderRadius.only(
              topRight: Radius.circular(24),
            ),
            child: SizedBox(
              width: double.infinity,
              child: Stack(
                children: [
                  Positioned.fill(
                    child: HeroHeaderBackdrop(isProctor: isProctor),
                  ),
                  Padding(
                    padding: EdgeInsets.fromLTRB(
                      20,
                      topPad + 22,
                      20,
                      30,
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        // Foto profil placeholder dengan ring putih lembut
                        Container(
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: AppColors.pureWhite.withValues(alpha: 0.9),
                          ),
                          child: Container(
                            width: 56,
                            height: 56,
                            decoration: const BoxDecoration(
                              shape: BoxShape.circle,
                              color: AppColors.pastelTurquoise,
                            ),
                            child: const Icon(
                              Icons.person_rounded,
                              size: 34,
                              color: AppColors.deepBlue,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.pureWhite,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                '$subtitle2 • $subtitle1',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12,
                                  color: AppColors.pastelTurquoise.withValues(
                                    alpha: 0.92,
                                  ),
                                ),
                              ),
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

          // Daftar menu datar, lapang, dan natural
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: 10),
              children: [
                _DrawerMenuItem(
                  icon: Icons.person_outline_rounded,
                  label: 'Profil',
                  onTap: () {
                    Navigator.of(context).pop();
                    onSelectProfile();
                  },
                ),
                _DrawerMenuItem(
                  icon: Icons.lock_outline_rounded,
                  label: 'Ubah Password',
                  onTap: () {
                    Navigator.of(context).pop();
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const ChangePasswordScreen(),
                      ),
                    );
                  },
                ),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                  child: Divider(height: 1, color: AppColors.borderLight),
                ),
                ListenableBuilder(
                  listenable: MascotSettings.instance,
                  builder: (context, _) {
                    return SwitchListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 2,
                      ),
                      secondary: const Icon(
                        Icons.pets_outlined,
                        color: AppColors.deepBlue,
                        size: 22,
                      ),
                      title: const Text(
                        'Maskot Kucing',
                        style: TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.darkNavy,
                        ),
                      ),
                      value: MascotSettings.instance.enabled,
                      activeThumbColor: AppColors.pureWhite,
                      activeTrackColor: AppColors.deepBlue,
                      onChanged: (val) =>
                          MascotSettings.instance.setEnabled(val),
                    );
                  },
                ),
                _DrawerMenuItem(
                  icon: Icons.headset_mic_outlined,
                  label: 'Kontak Admin',
                  onTap: () {
                    Navigator.of(context).pop();
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: const Text(
                          'Silakan hubungi pengawas atau admin ruang ujian.',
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
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 20, vertical: 8),
                  child: Divider(height: 1, color: AppColors.borderLight),
                ),
                ListTile(
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 20,
                    vertical: 2,
                  ),
                  leading: const Icon(
                    Icons.logout_rounded,
                    color: AppColors.coralRed,
                    size: 22,
                  ),
                  title: const Text(
                    'Keluar',
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.coralRed,
                    ),
                  ),
                  onTap: () {
                    Navigator.of(context).pop();
                    onLogout();
                  },
                ),
              ],
            ),
          ),

          // Footer versi minimal
          Padding(
            padding: EdgeInsets.fromLTRB(
              20,
              8,
              20,
              MediaQuery.paddingOf(context).bottom + 14,
            ),
            child: const Text(
              'SaksiUjian · Versi 1.0.0',
              style: TextStyle(
                fontSize: 11.5,
                color: AppColors.gray,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DrawerMenuItem extends StatelessWidget {
  const _DrawerMenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 2),
      leading: Icon(icon, size: 22, color: AppColors.deepBlue),
      title: Text(
        label,
        style: const TextStyle(
          fontSize: 14.5,
          fontWeight: FontWeight.w600,
          color: AppColors.darkNavy,
        ),
      ),
      onTap: onTap,
    );
  }
}
