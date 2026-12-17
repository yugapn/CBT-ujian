import '../constants.dart';

/// Model data koleksi `exams/{examId}`.
class ExamModel {
  const ExamModel({
    required this.examId,
    required this.title,
    required this.durationMinutes,
    required this.startsAt,
    required this.endsAt,
    required this.tokenCode,
    this.maxViolations = AppConstants.defaultMaxViolations,
    this.shuffleQuestions = true,
    this.shuffleOptions = true,
    this.status = AppConstants.examDraft,
  });

  final String examId;
  final String title;
  final int durationMinutes;
  final DateTime startsAt;
  final DateTime endsAt;
  final String tokenCode;
  final int maxViolations;
  final bool shuffleQuestions;
  final bool shuffleOptions;
  final String status;

  bool get isActive => status == AppConstants.examActive;

  factory ExamModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    return ExamModel(
      examId: (docId ?? map['examId'] ?? '') as String,
      title: (map['title'] ?? '') as String,
      durationMinutes: (map['durationMinutes'] as num?)?.toInt() ?? 60,
      startsAt: _parseDate(map['startsAt']),
      endsAt: _parseDate(map['endsAt']),
      tokenCode: (map['tokenCode'] ?? '') as String,
      maxViolations:
          (map['maxViolations'] as num?)?.toInt() ??
          AppConstants.defaultMaxViolations,
      shuffleQuestions: (map['shuffleQuestions'] ?? true) as bool,
      shuffleOptions: (map['shuffleOptions'] ?? true) as bool,
      status: (map['status'] ?? AppConstants.examDraft) as String,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'title': title,
      'durationMinutes': durationMinutes,
      'startsAt': startsAt.toUtc().toIso8601String(),
      'endsAt': endsAt.toUtc().toIso8601String(),
      'tokenCode': tokenCode,
      'maxViolations': maxViolations,
      'shuffleQuestions': shuffleQuestions,
      'shuffleOptions': shuffleOptions,
      'status': status,
    };
  }

  static DateTime _parseDate(dynamic value) {
    if (value is DateTime) return value;
    if (value is String) return DateTime.tryParse(value) ?? DateTime.now();
    // Saat dihubungkan ke Cloud Firestore, tambahkan handling Timestamp.toDate().
    return DateTime.now();
  }
}
