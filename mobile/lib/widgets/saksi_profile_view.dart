import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import 'organic_backdrop.dart';
import 'saksi_avatar.dart';

class ProfileStatItem {
  const ProfileStatItem({
    required this.label,
    required this.value,
    required this.color,
    required this.bg,
  });

  final String label;
  final String value;
  final Color color;
  final Color bg;
}

/// Tampilan halaman Profile full-screen dengan 1 cover banner navy menyatu
/// (tanpa header double), avatar kiri menumpuk di tepi banner, ringkasan 3 kotak
/// hasil ujian yang rapi (bukan gaya follower), dan latar putih penuh ke bawah.
class SaksiProfileView extends StatelessWidget {
  const SaksiProfileView({
    super.key,
    required this.name,
    required this.badgePrimary,
    required this.badgeSecondary,
    required this.email,
    required this.roleLabel,
    required this.schoolName,
    required this.academicYear,
    required this.deviceStatus,
    required this.variant,
    required this.stats,
    required this.canLogout,
    required this.onChangePassword,
    required this.onLogout,
    this.onOpenViolationHistory,
    this.onBack,
  });

  final String name;
  final String badgePrimary;
  final String badgeSecondary;
  final String email;
  final String roleLabel;
  final String schoolName;
  final String academicYear;
  final String deviceStatus;
  final SaksiAvatarVariant variant;
  final List<ProfileStatItem> stats;
  final bool canLogout;
  final VoidCallback onChangePassword;
  final VoidCallback onLogout;
  final VoidCallback? onOpenViolationHistory;
  final VoidCallback? onBack;

  @override
  Widget build(BuildContext context) {
    final isProctor = variant == SaksiAvatarVariant.proctor;
    final topPad = MediaQuery.paddingOf(context).top;

    return Container(
      width: double.infinity,
      color: AppColors.pureWhite,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. SATU cover banner navy menyatu dari status bar + tombol kembali
          Stack(
            clipBehavior: Clip.none,
            children: [
              SizedBox(
                width: double.infinity,
                height: topPad + 116.0,
                child: HeroHeaderBackdrop(isProctor: isProctor),
              ),
              if (onBack != null)
                Positioned(
                  left: 12,
                  top: topPad + 8,
                  child: IconButton(
                    onPressed: onBack,
                    tooltip: 'Kembali',
                    style: IconButton.styleFrom(
                      backgroundColor:
                          AppColors.pureWhite.withValues(alpha: 0.16),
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
                ),
              Positioned(
                left: 20,
                bottom: -42,
                child: Container(
                  padding: const EdgeInsets.all(4),
                  decoration: const BoxDecoration(
                    color: AppColors.pureWhite,
                    shape: BoxShape.circle,
                  ),
                  child: Container(
                    width: 82,
                    height: 82,
                    decoration: const BoxDecoration(
                      color: AppColors.pastelTurquoise,
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.person_rounded,
                      size: 48,
                      color: AppColors.deepBlue,
                    ),
                  ),
                ),
              ),
            ],
          ),

          // Badge peran di kanan sejajar bagian bawah avatar
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.lightAqua,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: AppColors.softAqua),
                  ),
                  child: Text(
                    roleLabel,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.deepBlue,
                    ),
                  ),
                ),
              ],
            ),
          ),

          // 2. Identitas utama
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                    letterSpacing: -0.3,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '$badgePrimary • $badgeSecondary',
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 14,
                  runSpacing: 6,
                  children: [
                    _MetaItem(
                      icon: Icons.apartment_rounded,
                      text: schoolName,
                    ),
                    _MetaItem(
                      icon: Icons.calendar_today_outlined,
                      text: 'TA $academicYear',
                    ),
                  ],
                ),

                // 3. Ringkasan 3 kotak hasil ujian (bukan gaya follower)
                if (stats.isNotEmpty) ...[
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      for (int i = 0; i < stats.length; i++) ...[
                        if (i > 0) const SizedBox(width: 10),
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              vertical: 12,
                              horizontal: 8,
                            ),
                            decoration: BoxDecoration(
                              color: stats[i].bg,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: stats[i].color.withValues(alpha: 0.14),
                              ),
                            ),
                            child: Column(
                              children: [
                                Text(
                                  stats[i].value,
                                  style: TextStyle(
                                    fontSize: 20,
                                    fontWeight: FontWeight.w800,
                                    color: stats[i].color,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  stats[i].label,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ],
            ),
          ),

          const Divider(height: 1, thickness: 1, color: AppColors.borderLight),

          // 4. Data Akun & Perangkat
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Informasi Akun',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
                const SizedBox(height: 6),
                _InfoRow(
                  icon: Icons.mail_outline_rounded,
                  label: 'Email',
                  value: email,
                ),
                const Divider(height: 1, color: AppColors.borderLight),
                _InfoRow(
                  icon: Icons.smartphone_rounded,
                  label: 'Perangkat',
                  value: deviceStatus,
                  highlightValue: true,
                ),
              ],
            ),
          ),

          const Divider(height: 1, thickness: 1, color: AppColors.borderLight),

          // 5. Aksi Utama
          if (onOpenViolationHistory != null) ...[
            _ActionTile(
              icon: Icons.history_rounded,
              iconColor: AppColors.coralRed,
              title: 'Riwayat Pelanggaran',
              onTap: onOpenViolationHistory,
            ),
            const Divider(
              height: 1,
              indent: 58,
              endIndent: 20,
              color: AppColors.borderLight,
            ),
          ],
          _ActionTile(
            icon: Icons.lock_outline_rounded,
            iconColor: AppColors.deepBlue,
            title: 'Ganti Password',
            onTap: onChangePassword,
          ),
          const Divider(
            height: 1,
            indent: 58,
            endIndent: 20,
            color: AppColors.borderLight,
          ),
          _ActionTile(
            icon: Icons.logout_rounded,
            iconColor: AppColors.coralRed,
            title: canLogout
                ? 'Keluar dari Akun'
                : 'Log Out Nonaktif (Sedang Ujian)',
            titleColor: canLogout ? AppColors.coralRed : AppColors.gray,
            onTap: canLogout ? onLogout : null,
          ),
          const Divider(height: 1, thickness: 1, color: AppColors.borderLight),
        ],
      ),
    );
  }
}

class _MetaItem extends StatelessWidget {
  const _MetaItem({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 15, color: AppColors.mutedTeal),
        const SizedBox(width: 5),
        Text(
          text,
          style: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
    this.highlightValue = false,
  });

  final IconData icon;
  final String label;
  final String value;
  final bool highlightValue;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppColors.mutedTeal),
          const SizedBox(width: 12),
          Text(
            label,
            style: const TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w500,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: highlightValue ? AppColors.deepBlue : AppColors.darkNavy,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.onTap,
    this.titleColor,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final VoidCallback? onTap;
  final Color? titleColor;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 2),
      enabled: onTap != null,
      onTap: onTap,
      leading: Icon(icon, size: 22, color: iconColor),
      title: Text(
        title,
        style: TextStyle(
          fontSize: 14.5,
          fontWeight: FontWeight.w700,
          color: titleColor ?? AppColors.darkNavy,
        ),
      ),
      trailing: onTap != null
          ? const Icon(Icons.chevron_right_rounded, color: AppColors.gray)
          : null,
    );
  }
}
