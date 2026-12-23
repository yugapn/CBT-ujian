import 'package:flutter_test/flutter_test.dart';

import 'package:cbt_pkl/main.dart';

void main() {
  testWidgets('Login screen renders SaksiUjian UI', (WidgetTester tester) async {
    await tester.pumpWidget(const SaksiUjianApp());

    expect(find.text('SaksiUjian'), findsOneWidget);
    expect(find.text('Masuk'), findsWidgets);
    expect(find.text('Email'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Siswa'), findsOneWidget);
    expect(find.text('Pengawas'), findsOneWidget);
  });

  testWidgets('Student home renders Sekolahan.id style + liquid tab bar',
      (WidgetTester tester) async {
    await tester.pumpWidget(const SaksiUjianApp());

    final siswaChip = find.text('Siswa');
    await tester.ensureVisible(siswaChip);
    await tester.pump();
    await tester.tap(siswaChip);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.text('SELAMAT DATANG'), findsOneWidget);
    expect(find.text('BUDI SANTOSO'), findsOneWidget);
    expect(find.text('Dashboard'), findsOneWidget);
    expect(find.text('Status Ujian Hari Ini'), findsOneWidget);
    expect(find.text('Jadwal Ujian Hari Ini'), findsOneWidget);
    expect(find.text('Ujian CBT'), findsOneWidget);
    expect(find.text('Jadwal'), findsWidgets);
    expect(find.text('Kisi-kisi'), findsOneWidget);
    expect(find.text('Profile'), findsWidgets);
  });

  testWidgets('Proctor home renders Sekolahan.id style + liquid tab bar',
      (WidgetTester tester) async {
    await tester.pumpWidget(const SaksiUjianApp());

    final pengawasChip = find.text('Pengawas');
    await tester.ensureVisible(pengawasChip);
    await tester.pump();
    await tester.tap(pengawasChip);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));

    expect(find.text('SELAMAT MENGAWAS'), findsOneWidget);
    expect(find.text('IBU SITI RAHMA'), findsOneWidget);
    expect(find.text('Dashboard'), findsOneWidget);
    expect(find.text('Status Ruangan Hari Ini'), findsOneWidget);
    expect(find.text('Jadwal Mengawas Hari Ini'), findsOneWidget);
    expect(find.text('QR Ruang'), findsWidgets);
    expect(find.text('Peserta'), findsWidgets);
    expect(find.text('Laporan'), findsWidgets);
    expect(find.text('Profile'), findsWidgets);
  });
}
