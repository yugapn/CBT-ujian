/// Satu opsi jawaban. Selalu simpan `optionId`, bukan huruf A/B/C/D,
/// agar jawaban tetap valid saat urutan opsi diacak per siswa.
class QuestionOption {
  const QuestionOption({required this.optionId, required this.text});

  final String optionId;
  final String text;

  factory QuestionOption.fromMap(Map<String, dynamic> map) {
    return QuestionOption(
      optionId: (map['optionId'] ?? '') as String,
      text: (map['text'] ?? '') as String,
    );
  }

  Map<String, dynamic> toMap() => {'optionId': optionId, 'text': text};
}

/// Model data koleksi `questions/{questionId}`.
/// Kunci jawaban disimpan terpisah di `answer_keys/{questionId}` (admin-only).
class QuestionModel {
  const QuestionModel({
    required this.questionId,
    required this.examId,
    required this.text,
    required this.options,
    this.imageUrl = '',
    this.points = 10,
  });

  final String questionId;
  final String examId;
  final String text;
  final String imageUrl;
  final int points;
  final List<QuestionOption> options;

  factory QuestionModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    final rawOptions = (map['options'] as List<dynamic>? ?? const []);
    return QuestionModel(
      questionId: (docId ?? map['questionId'] ?? '') as String,
      examId: (map['examId'] ?? '') as String,
      text: (map['text'] ?? '') as String,
      imageUrl: (map['imageUrl'] ?? '') as String,
      points: (map['points'] as num?)?.toInt() ?? 10,
      options: rawOptions
          .whereType<Map<String, dynamic>>()
          .map(QuestionOption.fromMap)
          .toList(growable: false),
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'examId': examId,
      'text': text,
      'imageUrl': imageUrl,
      'points': points,
      'options': options.map((e) => e.toMap()).toList(growable: false),
    };
  }
}
