import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'core/supabase_config.dart';
import 'core/theme.dart' as auth_theme;
import 'core/theme_controller.dart';
import 'features/auth_login/app_user.dart';
import 'features/auth_login/auth_session_service.dart';
import 'features/auth_login/login_page.dart';
import 'features/auth_login/role_dashboard_page.dart';
import 'features/mascot/mascot_settings.dart';
import 'features/settings/app_settings.dart';
import 'screens/proctor_home_screen.dart';
import 'screens/student_home_screen.dart';
import 'theme/app_colors.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  MascotSettings.instance.load();
  AppSettings.instance.load();

  if (SupabaseConfig.isConfigured) {
    await Supabase.initialize(
      url: SupabaseConfig.url,
      publishableKey: SupabaseConfig.publishableKey,
    );
  }

  runApp(const SaksiUjianApp());
}

class SaksiUjianApp extends StatefulWidget {
  const SaksiUjianApp({super.key});

  @override
  State<SaksiUjianApp> createState() => _SaksiUjianAppState();
}

class _SaksiUjianAppState extends State<SaksiUjianApp> {
  final ThemeController _themeController = ThemeController();
  final SessionService _sessionService = SessionService();

  @override
  void initState() {
    super.initState();
    _themeController.load();
    _sessionService.init();
  }

  @override
  void dispose() {
    _themeController.dispose();
    _sessionService.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([_themeController, _sessionService]),
      builder: (context, _) {
        final user = _sessionService.currentUser;
        final loginTheme = _themeController.isDark
            ? auth_theme.AppTheme.buildTheme(Brightness.dark)
            : auth_theme.AppTheme.buildTheme(Brightness.light);

        return MaterialApp(
          title: 'SaksiUjian',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightTheme,
          // Saat dibuka di layar lebar (mis. Chrome desktop), tampilan otomatis
          // dibingkai seukuran layar HP agar proporsi mobile tetap terjaga.
          // Di HP / emulator asli (<= 500px), tampil 100% layar penuh tanpa bingkai.
          builder: (context, child) {
            if (child == null) return const SizedBox.shrink();
            return LayoutBuilder(
              builder: (context, constraints) {
                if (constraints.maxWidth <= 500) {
                  return child;
                }
                return ColoredBox(
                  color: AppColors.softAqua,
                  child: Center(
                    child: Container(
                      width: 412,
                      height: constraints.maxHeight,
                      decoration: BoxDecoration(
                        color: AppColors.offWhite,
                        boxShadow: [
                          BoxShadow(
                            color: AppColors.darkNavy.withValues(alpha: 0.14),
                            blurRadius: 32,
                            offset: const Offset(0, 8),
                          ),
                        ],
                      ),
                      child: ClipRect(child: child),
                    ),
                  ),
                );
              },
            );
          },
          home: user == null
              ? Theme(
                  data: loginTheme,
                  child: LoginPage(
                    themeController: _themeController,
                    sessionService: _sessionService,
                  ),
                )
              : switch (user.role) {
                  UserRole.siswa => const StudentHomeScreen(),
                  UserRole.guru => const ProctorHomeScreen(),
                  UserRole.admin => Theme(
                      data: loginTheme,
                      child: RoleDashboardPage(
                        themeController: _themeController,
                        sessionService: _sessionService,
                      ),
                    ),
                },
        );
      },
    );
  }
}
