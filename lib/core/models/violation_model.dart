/// Model data koleksi `violations/{violationId}`.
class ViolationModel {
  const ViolationModel({
    required this.violationId,
    required this.sessionId,
    required this.type,
    required this.durationMs,
    required this.occurredAt,
    this.note = '',
  });

  final String violationId;
  final String sessionId;
  final String type;
  final int durationMs;
  final DateTime occurredAt;
  final String note;

  factory ViolationModel.fromMap(Map<String, dynamic> map, {String? docId}) {
    return ViolationModel(
      violationId: (docId ?? map['violationId'] ?? '') as String,
      sessionId: (map['sessionId'] ?? '') as String,
      type: (map['type'] ?? '') as String,
      durationMs: (map['durationMs'] as num?)?.toInt() ?? 0,
      occurredAt:
          DateTime.tryParse((map['occurredAt'] ?? '') as String) ??
          DateTime.now(),
      note: (map['note'] ?? '') as String,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'sessionId': sessionId,
      'type': type,
      'durationMs': durationMs,
      'occurredAt': occurredAt.toUtc().toIso8601String(),
      'note': note,
    };
  }
}
