import 'package:flutter/material.dart';
import '../../core/theme.dart';
import '../../core/theme_controller.dart';
import 'app_user.dart';
import 'auth_session_service.dart';
import 'force_change_password_dialog.dart';

class RoleDashboardPage extends StatefulWidget {
  final ThemeController themeController;
  final SessionService sessionService;

  const RoleDashboardPage({
    super.key,
    required this.themeController,
    required this.sessionService,
  });

  @override
  State<RoleDashboardPage> createState() => _RoleDashboardPageState();
}

class _RoleDashboardPageState extends State<RoleDashboardPage> {
  bool _dialogShown = false;
  String? _logoutError;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkForcePassword());
  }

  void _checkForcePassword() {
    final user = widget.sessionService.currentUser;
    if (user != null && user.mustChangePassword && !_dialogShown && mounted) {
      _dialogShown = true;
      showForceChangePasswordDialog(
        context,
        sessionService: widget.sessionService,
      ).whenComplete(() => _dialogShown = false);
    }
  }

  Future<void> _handleLogout() async {
    final res = await widget.sessionService.logout();
    if (!mounted) return;
    setState(() => _logoutError = res.ok ? null : res.error);
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.saksi;
    final isDark = context.isDarkMode;
    final user = widget.sessionService.currentUser;
    if (user == null) return const SizedBox.shrink();

    final blocked = widget.sessionService.isLogoutBlocked;

    return Scaffold(
      body: AnimatedContainer(
        duration: const Duration(milliseconds: 520),
        curve: Curves.easeInOutCubic,
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [palette.bgStart, palette.bgEnd],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 960),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Align(
                      alignment: Alignment.centerRight,
                      child: OutlinedButton.icon(
                        onPressed: widget.themeController.toggle,
                        icon: Icon(
                          isDark ? Icons.nightlight_round : Icons.wb_sunny_outlined,
                          size: 16,
                        ),
                        label: Text(isDark ? 'Mode Gelap' : 'Mode Terang'),
                      ),
                    ),
                    const SizedBox(height: 16),
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 520),
                      padding: const EdgeInsets.all(28),
                      decoration: BoxDecoration(
                        color: palette.surface,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: palette.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${user.roleTitle} · ${user.email}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: palette.accent,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Halo, ${user.name}',
                                    style: TextStyle(
                                      fontSize: 24,
                                      fontWeight: FontWeight.w800,
                                      color: palette.textMain,
                                    ),
                                  ),
                                ],
                              ),
                              ElevatedButton.icon(
                                onPressed: blocked ? null : _handleLogout,
                                icon: Icon(
                                  blocked ? Icons.lock : Icons.logout,
                                  size: 16,
                                ),
                                label: Text(
                                  blocked ? 'Keluar Dinonaktifkan' : 'Keluar',
                                ),
                              ),
                            ],
                          ),
                          if (blocked || _logoutError != null) ...[
                            const SizedBox(height: 16),
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: palette.warningBg,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: palette.warning),
                              ),
                              child: Text(
                                _logoutError ??
                                    'F-004: Logout diblokir saat status ujian "${user.examStatus.label}".',
                                style: TextStyle(
                                  fontSize: 12.5,
                                  color: palette.warning,
                                ),
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          Divider(color: palette.border),
                          const SizedBox(height: 16),
                          if (user.role == UserRole.siswa)
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: ExamStatus.values.map((st) {
                                return ChoiceChip(
                                  label: Text(st.label),
                                  selected: user.examStatus == st,
                                  onSelected: (_) => widget.sessionService
                                      .updateExamStatus(user.id, st),
                                );
                              }).toList(),
                            )
                          else if (user.role == UserRole.admin)
                            ...widget.sessionService.users.map(
                              (row) => ListTile(
                                contentPadding: EdgeInsets.zero,
                                title: Text(row.name),
                                subtitle: Text(
                                  '${row.roleTitle} · Perangkat: ${row.boundDeviceLabel ?? "Bebas"}',
                                ),
                                trailing: Wrap(
                                  spacing: 8,
                                  children: [
                                    TextButton(
                                      onPressed: row.boundDeviceId == null
                                          ? null
                                          : () => widget.sessionService
                                              .adminResetDevice(row.id),
                                      child: const Text('Reset Sesi'),
                                    ),
                                    TextButton(
                                      onPressed: () => widget.sessionService
                                          .adminResetPassword(row.id),
                                      child: const Text('Reset Pwd'),
                                    ),
                                  ],
                                ),
                              ),
                            )
                          else
                            Text(
                              'Mata pelajaran ampuan: ${user.subjects.join(", ")}',
                              style: TextStyle(
                                fontSize: 14,
                                color: palette.textMain,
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
        ),
      ),
    );
  }
}
