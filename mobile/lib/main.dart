import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'core/supabase_config.dart';
import 'features/mascot/mascot_settings.dart';
import 'features/settings/app_settings.dart';
import 'screens/login_screen.dart';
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

class SaksiUjianApp extends StatelessWidget {
  const SaksiUjianApp({super.key});

  @override
  Widget build(BuildContext context) {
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
      home: const LoginScreen(),
    );
  }
}
