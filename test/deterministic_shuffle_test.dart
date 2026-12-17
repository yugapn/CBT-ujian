import 'package:cbt_app/core/utils/deterministic_shuffle.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('urutan acak sama persis untuk seed yang sama', () {
    final items = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];
    final first = deterministicShuffle(items, seed: 12345);
    final second = deterministicShuffle(items, seed: 12345);

    expect(first, equals(second));
    expect(first.toSet(), equals(items.toSet()));
  });

  test('urutan acak berbeda antar siswa (seed berbeda)', () {
    final items = List.generate(12, (i) => 'q$i');
    final a = deterministicShuffle(items, seed: 111);
    final b = deterministicShuffle(items, seed: 222);

    expect(a, isNot(equals(b)));
  });

  test('salt stabil per questionId membedakan urutan opsi antar soal', () {
    final options = ['opt_a', 'opt_b', 'opt_c', 'opt_d', 'opt_e'];
    final q1Opts = deterministicShuffle(
      options,
      seed: 99,
      salt: stableStringHash('q1'),
    );
    final q2Opts = deterministicShuffle(
      options,
      seed: 99,
      salt: stableStringHash('q2'),
    );

    expect(q1Opts, isNot(equals(q2Opts)));
  });
}
