import 'package:flutter/material.dart';

import 'core/app_routes.dart';
import 'core/constants.dart';
import 'core/theme.dart';
import 'features/admin_monitor/admin_monitor_page.dart';
import 'features/admin_questions/admin_questions_page.dart';
import 'features/auth_login/login_page.dart';
import 'features/exam_list/exam_list_page.dart';
import 'features/exam_room/exam_room_page.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  // TODO(Issue #1): Setelah menjalankan `flutterfire configure`,
  // aktifkan Firebase.initializeApp() dan Firestore offline persistence di sini.
  runApp(const CbtApp());
}

class CbtApp extends StatelessWidget {
  const CbtApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: AppConstants.appName,
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      initialRoute: AppRoutes.login,
      routes: {
        AppRoutes.login: (_) => const LoginPage(),
        AppRoutes.examList: (_) => const ExamListPage(),
        AppRoutes.examRoom: (_) => const ExamRoomPage(),
        AppRoutes.adminMonitor: (_) => const AdminMonitorPage(),
        AppRoutes.adminQuestions: (_) => const AdminQuestionsPage(),
      },
    );
  }
}
