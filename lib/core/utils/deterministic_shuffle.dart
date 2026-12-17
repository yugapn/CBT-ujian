import 'dart:math';

/// Mengacak list secara deterministik menggunakan `seed` unik per sesi siswa.
/// Hasilnya:
/// - Siswa A dan B mendapat urutan soal/opsi yang berbeda.
/// - Jika aplikasi ditutup lalu dibuka kembali (atau pindah HP resmi via Reset Device),
///   urutan soal/opsi siswa tersebut tetap sama persis.
List<T> deterministicShuffle<T>(
  List<T> items, {
  required int seed,
  int salt = 0,
}) {
  final copy = List<T>.from(items);
  final random = Random(seed ^ (salt * 0x9E3779B9));
  for (var i = copy.length - 1; i > 0; i--) {
    final j = random.nextInt(i + 1);
    final temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

/// Menghasilkan salt stabil per ID soal agar setiap soal punya pola acak opsi berbeda.
int stableStringHash(String input) {
  var hash = 0x811C9DC5;
  for (final codeUnit in input.codeUnits) {
    hash ^= codeUnit;
    hash = (hash * 0x01000193) & 0x7FFFFFFF;
  }
  return hash;
}
