import 'package:flutter/material.dart';
import 'core/theme.dart';
import 'core/theme_controller.dart';
import 'features/auth_login/auth_session_service.dart';
import 'features/auth_login/login_page.dart';
import 'features/auth_login/role_dashboard_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  final themeController = ThemeController();
  final sessionService = SessionService();

  await Future.wait([
    themeController.load(),
    sessionService.init(),
  ]);

  runApp(
    SaksiUjianApp(
      themeController: themeController,
      sessionService: sessionService,
    ),
  );
}

class SaksiUjianApp extends StatelessWidget {
  final ThemeController themeController;
  final SessionService sessionService;

  const SaksiUjianApp({
    super.key,
    required this.themeController,
    required this.sessionService,
  });

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([themeController, sessionService]),
      builder: (context, _) {
        final isLoggedIn = sessionService.currentUser != null;

        return MaterialApp(
          title: 'SaksiUjian — Sistem CBT Sekolah',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.buildTheme(Brightness.light),
          darkTheme: AppTheme.buildTheme(Brightness.dark),
          themeMode: themeController.mode,
          themeAnimationDuration: const Duration(milliseconds: 520),
          themeAnimationCurve: Curves.easeInOutCubic,
          home: AnimatedSwitcher(
            duration: const Duration(milliseconds: 360),
            switchInCurve: Curves.easeOutCubic,
            switchOutCurve: Curves.easeInCubic,
            child: isLoggedIn
                ? RoleDashboardPage(
                    key: const ValueKey('dashboard'),
                    themeController: themeController,
                    sessionService: sessionService,
                  )
                : LoginPage(
                    key: const ValueKey('login'),
                    themeController: themeController,
                    sessionService: sessionService,
                  ),
          ),
        );
      },
    );
  }
}
