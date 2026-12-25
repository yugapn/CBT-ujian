import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:cbt_app/core/exam_runtime.dart';
import 'package:cbt_app/features/student_exam/data/mock_exam_repository.dart';
import 'package:cbt_app/features/student_exam/domain/exam_models.dart';
import 'package:cbt_app/features/student_exam/presentation/student_menu_views.dart';

void main() {
  group('ServerClock (F-063)', () {
    test('computes remaining time from server clock offset', () {
      final deviceNow = DateTime.now();
      final serverNow = deviceNow.add(const Duration(minutes: 10));
      final clock = ServerClock(serverNow: serverNow, deviceNow: deviceNow);
      final endServer = serverNow.add(const Duration(minutes: 15));

      final rem = clock.remainingUntil(endServer);
      // 15 menit (kebal terhadap jam HP yang dimundurkan 10 menit).
      expect(rem.inMinutes, inInclusiveRange(14, 15));
    });
  });

  group('MockStudentExamRepository QR & Violation contracts', () {
    test('returns exact backlog messages for invalid card and proctor QR', () async {
      final repo = MockStudentExamRepository();

      final otherCard = await repo.validateExamCard('CARD-OTHER');
      expect(otherCard.ok, isFalse);
      expect(otherCard.message, 'Kartu ini bukan milikmu');

      final wrongRoom = await repo.validateProctorQr(
        qrToken: 'QR-WRONG-ROOM',
        currentStatus: StudentExamStatus.idle,
      );
      expect(wrongRoom.ok, isFalse);
      expect(wrongRoom.message, 'Bukan ruanganmu');

      final expired = await repo.validateProctorQr(
        qrToken: 'QR-EXPIRED',
        currentStatus: StudentExamStatus.idle,
      );
      expect(expired.ok, isFalse);
      expect(expired.message, 'QR kedaluwarsa, scan ulang');
    });

    test('third violation locks exam session (F-079)', () async {
      final repo = MockStudentExamRepository();
      final v1 = await repo.reportViolation(
        attemptId: 'att-1',
        kind: 'background',
        durationOutsideMs: 1200,
      );
      final v2 = await repo.reportViolation(
        attemptId: 'att-1',
        kind: 'unpin',
        durationOutsideMs: 1800,
      );
      final v3 = await repo.reportViolation(
        attemptId: 'att-1',
        kind: 'split_screen',
        durationOutsideMs: 1500,
      );

      expect(v1.isLocked, isFalse);
      expect(v2.isLocked, isFalse);
      expect(v3.isLocked, isTrue);
      expect(v3.violationCount, 3);
    });
  });

  group('Student menu views (F-053 & F-055)', () {
    testWidgets('results view shows published score and held label',
        (tester) async {
      final repo = MockStudentExamRepository();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: StudentResultsView(futureResults: repo.getResults()),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Matematika'), findsOneWidget);
      expect(find.text('88'), findsOneWidget);
      expect(find.text('Belum diumumkan'), findsOneWidget);
      expect(find.text('Ditahan'), findsNWidgets(2));
    });

    testWidgets('schedule view renders weekly cards and empty days',
        (tester) async {
      final repo = MockStudentExamRepository();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: StudentScheduleView(futureSchedules: repo.getSchedules()),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Matematika'), findsOneWidget);
      expect(find.text('Tidak ada ujian'), findsWidgets);
    });
  });
}
