import 'package:flutter/material.dart';
import '../features/mascot/mascot_settings.dart';
import '../theme/app_colors.dart';
import 'force_change_password_dialog.dart';
import 'saksi_avatar.dart';

/// Drawer samping bergaya Sekolahan.id dengan palet warna SaksiUjian
/// dan avatar kucing hitam (black cat).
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

    return Drawer(
      backgroundColor: AppColors.offWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.horizontal(right: Radius.circular(24)),
      ),
      child: Column(
        children: [
          // Header Dark Navy ala Sekolahan.id
          Container(
            width: double.infinity,
            padding: EdgeInsets.fromLTRB(
              20,
              MediaQuery.paddingOf(context).top + 20,
              20,
              22,
            ),
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: isProctor
                    ? const [AppColors.navyDark, AppColors.navyBlue]
                    : const [AppColors.darkNavy, AppColors.deepBlue],
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  name.toUpperCase(),
                  textAlign: TextAlign.right,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: AppColors.pureWhite,
                    letterSpacing: 0.3,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  subtitle1,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontSize: 12.5,
                    color: AppColors.pastelTurquoise.withValues(alpha: 0.92),
                  ),
                ),
                Text(
                  subtitle2,
                  textAlign: TextAlign.right,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.pastelTurquoise.withValues(alpha: 0.92),
                  ),
                ),
                const SizedBox(height: 14),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: AppColors.pureWhite.withValues(alpha: 0.2),
                    ),
                    child: ClipOval(
                      child: SaksiAvatar(
                        size: 62,
                        variant: variant,
                        showFrame: false,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Daftar Menu Drawer (Profil, Ubah Password, Kontak, Log Out)
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(vertical: 8),
              children: [
                _DrawerMenuItem(
                  icon: Icons.person_rounded,
                  label: 'Profil',
                  onTap: () {
                    Navigator.of(context).pop();
                    onSelectProfile();
                  },
                ),
                const Divider(
                  height: 1,
                  indent: 16,
                  endIndent: 16,
                  color: AppColors.borderLight,
                ),
                _DrawerMenuItem(
                  icon: Icons.lock_rounded,
                  label: 'Ubah Password',
                  onTap: () {
                    Navigator.of(context).pop();
                    showForceChangePasswordDialog(context);
                  },
                ),
                const Divider(
                  height: 1,
                  indent: 16,
                  endIndent: 16,
                  color: AppColors.borderLight,
                ),
                ListenableBuilder(
                  listenable: MascotSettings.instance,
                  builder: (context, _) {
                    return SwitchListTile(
                      secondary: const Icon(
                        Icons.pets_rounded,
                        color: AppColors.deepBlue,
                        size: 21,
                      ),
                      title: const Text(
                        'Maskot Kucing',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: AppColors.darkNavy,
                        ),
                      ),
                      value: MascotSettings.instance.enabled,
                      activeThumbColor: AppColors.pureWhite,
                      activeTrackColor: AppColors.deepBlue,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 0,
                      ),
                      onChanged: (val) =>
                          MascotSettings.instance.setEnabled(val),
                    );
                  },
                ),
                const Divider(
                  height: 1,
                  indent: 16,
                  endIndent: 16,
                  color: AppColors.borderLight,
                ),
                _DrawerMenuItem(
                  icon: Icons.support_agent_rounded,
                  label: 'Kontak Admin',
                  onTap: () {
                    Navigator.of(context).pop();
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: const Text(
                          'Kendala akun atau reset password? Hubungi admin sekolah.',
                        ),
                        backgroundColor: AppColors.deepBlue,
                        behavior: SnackBarBehavior.floating,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    );
                  },
                ),
                const Divider(
                  height: 1,
                  indent: 16,
                  endIndent: 16,
                  color: AppColors.borderLight,
                ),
                _DrawerMenuItem(
                  icon: Icons.logout_rounded,
                  label: 'Log Out',
                  iconColor: AppColors.coralRed,
                  textColor: AppColors.coralRed,
                  onTap: () {
                    Navigator.of(context).pop();
                    onLogout();
                  },
                ),
              ],
            ),
          ),

          // Footer versi aplikasi ala Sekolahan.id
          Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              12,
              16,
              MediaQuery.paddingOf(context).bottom + 18,
            ),
            child: const Text(
              'SaksiUjian • Versi 1.0.0',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.gray,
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
    this.iconColor = AppColors.deepBlue,
    this.textColor = AppColors.darkNavy,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color iconColor;
  final Color textColor;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: iconColor, size: 21),
      title: Text(
        label,
        style: TextStyle(
          fontSize: 14,
          fontWeight: FontWeight.w600,
          color: textColor,
        ),
      ),
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 2),
      onTap: onTap,
    );
  }
}
