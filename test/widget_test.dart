import 'package:cbt_app/main.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('halaman login tampil dan bisa masuk ke preview siswa', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const CbtApp());
    expect(find.text('CBT PKL'), findsOneWidget);
    expect(find.text('Masuk sebagai Siswa (Preview)'), findsOneWidget);

    await tester.tap(find.text('Masuk sebagai Siswa (Preview)'));
    await tester.pumpAndSettle();

    expect(find.text('Daftar Ujian'), findsOneWidget);
  });
}
