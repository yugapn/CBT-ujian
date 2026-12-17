import 'package:cbt_app/core/utils/exam_timer.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('format durasi menit:detik dan jam:menit:detik', () {
    expect(ExamTimerController.format(const Duration(seconds: 75)), '01:15');
    expect(
      ExamTimerController.format(
        const Duration(hours: 1, minutes: 5, seconds: 9),
      ),
      '01:05:09',
    );
    expect(ExamTimerController.format(const Duration(seconds: -10)), '00:00');
  });

  test('resyncFromServer menyesuaikan sisa waktu secara akurat', () {
    final timer = ExamTimerController(
      initialRemaining: const Duration(minutes: 60),
    );
    final now = DateTime.utc(2026, 12, 17, 10, 0, 0);
    final deadline = DateTime.utc(2026, 12, 17, 10, 12, 30);

    timer.resyncFromServer(serverNow: now, serverDeadline: deadline);
    expect(timer.remaining.value.inSeconds, 12 * 60 + 30);

    timer.dispose();
  });
}
