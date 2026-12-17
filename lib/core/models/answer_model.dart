import '../constants.dart';

/// Model data koleksi `answers/{sessionId}_{questionId}`.
class AnswerModel {
  const AnswerModel({
    required this.answerId,
    required this.sessionId,
    required this.questionId,
    required this.selectedOptionId,
    required this.updatedAt,
  });

  final String answerId;
  final String sessionId;
  final String questionId;
  final String selectedOptionId;
  final DateTime updatedAt;

  factory AnswerModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    final sessionId = (map['sessionId'] ?? '') as String;
    final questionId = (map['questionId'] ?? '') as String;
    return AnswerModel(
      answerId: docId ?? AppConstants.answerIdFor(sessionId, questionId),
      sessionId: sessionId,
      questionId: questionId,
      selectedOptionId: (map['selectedOptionId'] ?? '') as String,
      updatedAt:
          DateTime.tryParse((map['updatedAt'] ?? '') as String) ??
          DateTime.now(),
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'sessionId': sessionId,
      'questionId': questionId,
      'selectedOptionId': selectedOptionId,
      'updatedAt': updatedAt.toUtc().toIso8601String(),
    };
  }
}
