import '../constants.dart';

/// Model data koleksi `sessions/{examId}_{userId}`.
class SessionModel {
  const SessionModel({
    required this.sessionId,
    required this.examId,
    required this.userId,
    required this.deviceId,
    required this.startedAt,
    required this.deadlineAt,
    required this.questionSeed,
    this.status = AppConstants.sessionInProgress,
    this.finishedAt,
    this.violationCount = 0,
    this.score,
  });

  final String sessionId;
  final String examId;
  final String userId;
  final String deviceId;
  final String status;
  final DateTime startedAt;
  final DateTime deadlineAt;
  final DateTime? finishedAt;
  final int violationCount;
  final int questionSeed;
  final num? score;

  bool get isLocked => status == AppConstants.sessionLocked;
  bool get isWarning => status == AppConstants.sessionWarning;
  bool get isFinished =>
      status == AppConstants.sessionSubmitted ||
      status == AppConstants.sessionForceSubmitted;

  factory SessionModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    final examId = (map['examId'] ?? '') as String;
    final userId = (map['userId'] ?? '') as String;
    return SessionModel(
      sessionId: docId ?? AppConstants.sessionIdFor(examId, userId),
      examId: examId,
      userId: userId,
      deviceId: (map['deviceId'] ?? '') as String,
      status: (map['status'] ?? AppConstants.sessionInProgress) as String,
      startedAt: _parseDate(map['startedAt']) ?? DateTime.now(),
      deadlineAt: _parseDate(map['deadlineAt']) ?? DateTime.now(),
      finishedAt: _parseDate(map['finishedAt']),
      violationCount: (map['violationCount'] as num?)?.toInt() ?? 0,
      questionSeed: (map['questionSeed'] as num?)?.toInt() ?? 0,
      score: map['score'] as num?,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'examId': examId,
      'userId': userId,
      'deviceId': deviceId,
      'status': status,
      'startedAt': startedAt.toUtc().toIso8601String(),
      'deadlineAt': deadlineAt.toUtc().toIso8601String(),
      'finishedAt': finishedAt?.toUtc().toIso8601String(),
      'violationCount': violationCount,
      'questionSeed': questionSeed,
      'score': score,
    };
  }

  SessionModel copyWith({
    String? deviceId,
    String? status,
    DateTime? finishedAt,
    int? violationCount,
    num? score,
  }) {
    return SessionModel(
      sessionId: sessionId,
      examId: examId,
      userId: userId,
      deviceId: deviceId ?? this.deviceId,
      status: status ?? this.status,
      startedAt: startedAt,
      deadlineAt: deadlineAt,
      finishedAt: finishedAt ?? this.finishedAt,
      violationCount: violationCount ?? this.violationCount,
      questionSeed: questionSeed,
      score: score ?? this.score,
    );
  }

  static DateTime? _parseDate(dynamic value) {
    if (value == null) return null;
    if (value is DateTime) return value;
    if (value is String) return DateTime.tryParse(value);
    return null;
  }
}
