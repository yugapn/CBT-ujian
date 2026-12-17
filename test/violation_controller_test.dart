import 'package:cbt_app/core/constants.dart';
import 'package:cbt_app/features/anti_cheat/violation_controller.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('pelanggaran bertingkat 1 -> in_progress, 2 -> warning, 3 -> locked', () {
    var now = DateTime.utc(2026, 12, 17, 10, 0, 0);
    final controller = ViolationController(clock: () => now);

    final v1 = controller.record(AppConstants.violationAppBackground);
    expect(v1.accepted, isTrue);
    expect(v1.count, 1);
    expect(v1.sessionStatus, AppConstants.sessionInProgress);

    // Event ganda dalam 200ms harus ditolak (debounce 400ms).
    now = now.add(const Duration(milliseconds: 200));
    final dup = controller.record(AppConstants.violationFloatingWindow);
    expect(dup.accepted, isFalse);
    expect(controller.count, 1);

    // Pelanggaran ke-2 setelah jeda -> status warning (kuning).
    now = now.add(const Duration(seconds: 2));
    final v2 = controller.record(AppConstants.violationSplitScreen);
    expect(v2.accepted, isTrue);
    expect(v2.count, 2);
    expect(v2.isWarning, isTrue);

    // Pelanggaran ke-3 -> otomatis terkunci.
    now = now.add(const Duration(seconds: 2));
    final v3 = controller.record(AppConstants.violationTabSwitch);
    expect(v3.accepted, isTrue);
    expect(v3.count, 3);
    expect(v3.isLocked, isTrue);

    // Setelah terkunci, pelanggaran tambahan diabaikan.
    now = now.add(const Duration(seconds: 5));
    final v4 = controller.record(AppConstants.violationAppBackground);
    expect(v4.accepted, isFalse);
    expect(controller.count, 3);

    controller.dispose();
  });

  test('syncFromServer dapat membuka kunci saat admin klik Unlock', () {
    final controller = ViolationController(
      initialCount: 3,
      initialStatus: AppConstants.sessionLocked,
    );
    expect(controller.isLocked, isTrue);

    controller.syncFromServer(
      count: 2,
      status: AppConstants.sessionWarning,
    );
    expect(controller.isLocked, isFalse);
    expect(controller.count, 2);
    expect(controller.status, AppConstants.sessionWarning);

    controller.dispose();
  });
}
