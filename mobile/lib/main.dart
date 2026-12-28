import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'core/auth_session_store.dart';
import 'core/supabase_config.dart';
import 'features/mascot/mascot_settings.dart';
import 'features/settings/app_settings.dart';
import 'features/student_exam/data/supabase_exam_repository.dart';
import 'screens/login_screen.dart';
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
      home: const _StartupGate(),
    );
  }
}

/// Menjaga sesi tetap masuk saat aplikasi ditutup & dibuka kembali
/// (hanya kembali ke halaman Masuk setelah pengguna menekan Log Out).
class _StartupGate extends StatefulWidget {
  const _StartupGate();

  @override
  State<_StartupGate> createState() => _StartupGateState();
}

class _StartupGateState extends State<_StartupGate> {
  Widget? _target;

  @override
  void initState() {
    super.initState();
    _resolveSession();
  }

  Future<void> _resolveSession() async {
    // 1. Cek sesi Supabase asli terlebih dahulu
    if (SupabaseConfig.isConfigured &&
        Supabase.instance.client.auth.currentSession != null) {
      try {
        final flags =
            await SupabaseStudentExamRepository.fetchCurrentAccountFlags();
        final role = flags.peran == 'guru' ? 'guru' : 'siswa';
        await AuthSessionStore.saveRole(role);
        if (!mounted) return;
        setState(() {
          _target = role == 'guru'
              ? const ProctorHomeScreen()
              : const StudentHomeScreen();
        });
        return;
      } catch (_) {
        // Fallback ke peran tersimpan lokal jika jaringan sedang lambat
      }
    }

    // 2. Cek sesi tersimpan lokal (mode pratinjau / offline)
    final savedRole = await AuthSessionStore.loadRole();
    if (!mounted) return;
    if (savedRole == 'guru') {
      setState(() => _target = const ProctorHomeScreen());
    } else if (savedRole == 'siswa') {
      setState(() => _target = const StudentHomeScreen());
    } else {
      setState(() => _target = const LoginScreen());
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_target != null) return _target!;
    return const Scaffold(
      backgroundColor: AppColors.pastelTurquoise,
      body: Center(
        child: CircularProgressIndicator(color: AppColors.darkNavy),
      ),
    );
  }
}
