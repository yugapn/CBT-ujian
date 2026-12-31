enum ProctorParticipantStatus {
  belumMasuk,
  hadir,
  mengerjakan,
  terkunci,
  terputus,
  menungguScan,
  selesai,
}

enum UnlockRequestStatus {
  none,
  menunggu,
  dibuka,
  ditolak,
}

const List<String> proctorKendalaOptions = [
  'Telepon masuk',
  'HP bermasalah',
  'Keluar aplikasi dengan sengaja',
  'Lainnya',
];

class ProctorScheduleItem {
  const ProctorScheduleItem({
    required this.dayIndex,
    required this.dayLabel,
    required this.dateLabel,
    required this.session,
    required this.timeRange,
    required this.room,
    required this.subjectSummary,
  });

  /// 0 = Senin ... 5 = Sabtu
  final int dayIndex;
  final String dayLabel;
  final String dateLabel;
  final String session;
  final String timeRange;
  final String room;
  final String subjectSummary;
}

class ProctorParticipant {
  ProctorParticipant({
    required this.id,
    required this.name,
    required this.className,
    required this.subject,
    required this.status,
    required this.violationCount,
    this.unlockStatus = UnlockRequestStatus.none,
    this.unlockKendala,
  });

  final String id;
  final String name;
  final String className;
  final String subject;
  final ProctorParticipantStatus status;
  final int violationCount;
  UnlockRequestStatus unlockStatus;
  String? unlockKendala;
}

class ProctorSentReport {
  const ProctorSentReport({
    required this.id,
    required this.time,
    required this.note,
    this.studentName,
  });

  final String id;
  final String time;
  final String note;
  final String? studentName;
}

int statusPriority(ProctorParticipantStatus status) {
  switch (status) {
    case ProctorParticipantStatus.terkunci:
      return 0;
    case ProctorParticipantStatus.terputus:
      return 1;
    case ProctorParticipantStatus.menungguScan:
      return 2;
    case ProctorParticipantStatus.mengerjakan:
      return 3;
    case ProctorParticipantStatus.hadir:
      return 4;
    case ProctorParticipantStatus.belumMasuk:
      return 5;
    case ProctorParticipantStatus.selesai:
      return 6;
  }
}

String statusLabel(ProctorParticipantStatus status) {
  switch (status) {
    case ProctorParticipantStatus.belumMasuk:
      return 'Belum masuk';
    case ProctorParticipantStatus.hadir:
      return 'Hadir';
    case ProctorParticipantStatus.mengerjakan:
      return 'Mengerjakan';
    case ProctorParticipantStatus.terkunci:
      return 'Terkunci';
    case ProctorParticipantStatus.terputus:
      return 'Terputus';
    case ProctorParticipantStatus.menungguScan:
      return 'Menunggu scan';
    case ProctorParticipantStatus.selesai:
      return 'Selesai';
  }
}

String unlockStatusLabel(UnlockRequestStatus status) {
  switch (status) {
    case UnlockRequestStatus.none:
      return '';
    case UnlockRequestStatus.menunggu:
      return 'Menunggu';
    case UnlockRequestStatus.dibuka:
      return 'Dibuka';
    case UnlockRequestStatus.ditolak:
      return 'Ditolak';
  }
}

/// Data preview lokal sementara (siap diganti stream Supabase Realtime).
const List<ProctorScheduleItem> sampleProctorSchedule = [
  ProctorScheduleItem(
    dayIndex: 0,
    dayLabel: 'Senin',
    dateLabel: '18 Mei',
    session: 'Sesi 1',
    timeRange: '07.30 – 09.30',
    room: 'R-04',
    subjectSummary: 'PABP • XII TKJ 1',
  ),
  ProctorScheduleItem(
    dayIndex: 2,
    dayLabel: 'Rabu',
    dateLabel: '20 Mei',
    session: 'Sesi 2',
    timeRange: '10.00 – 12.00',
    room: 'R-07',
    subjectSummary: 'DPK • XI RPL 2',
  ),
  ProctorScheduleItem(
    dayIndex: 4,
    dayLabel: 'Jumat',
    dateLabel: '22 Mei',
    session: 'Sesi 1',
    timeRange: '07.30 – 09.30',
    room: 'R-04',
    subjectSummary: 'Bahasa Indonesia • X KA 3',
  ),
];

List<ProctorParticipant> createInitialProctorParticipants() => [
      ProctorParticipant(
        id: 'p-1',
        name: 'Rizky Pratama',
        className: 'XII TKJ 1',
        subject: 'PABP',
        status: ProctorParticipantStatus.terkunci,
        violationCount: 3,
        unlockStatus: UnlockRequestStatus.menunggu,
        unlockKendala: 'Telepon masuk',
      ),
      ProctorParticipant(
        id: 'p-2',
        name: 'Nadia Safitri',
        className: 'XI RPL 2',
        subject: 'DPK',
        status: ProctorParticipantStatus.terkunci,
        violationCount: 3,
      ),
      ProctorParticipant(
        id: 'p-3',
        name: 'Fajar Hidayat',
        className: 'X KA 3',
        subject: 'Bahasa Indonesia',
        status: ProctorParticipantStatus.terputus,
        violationCount: 1,
      ),
      ProctorParticipant(
        id: 'p-4',
        name: 'Aulia Rahmawati',
        className: 'XII TKJ 1',
        subject: 'PABP',
        status: ProctorParticipantStatus.mengerjakan,
        violationCount: 0,
      ),
      ProctorParticipant(
        id: 'p-5',
        name: 'Bagas Saputra',
        className: 'XII TKJ 1',
        subject: 'PABP',
        status: ProctorParticipantStatus.menungguScan,
        violationCount: 0,
      ),
      ProctorParticipant(
        id: 'p-6',
        name: 'Citra Dewi Lestari',
        className: 'XI RPL 2',
        subject: 'DPK',
        status: ProctorParticipantStatus.hadir,
        violationCount: 0,
      ),
      ProctorParticipant(
        id: 'p-7',
        name: 'Tegar Kurnia',
        className: 'XI RPL 2',
        subject: 'DPK',
        status: ProctorParticipantStatus.selesai,
        violationCount: 0,
      ),
    ];

List<ProctorSentReport> createInitialProctorReports() => [
      const ProctorSentReport(
        id: 'rep-1',
        time: '08:33 WIB',
        studentName: 'Rizky Pratama',
        note:
            'Siswa menerima panggilan darurat dari orang tua sehingga aplikasi sempat tertutup.',
      ),
      const ProctorSentReport(
        id: 'rep-2',
        time: '08:21 WIB',
        note: 'Koneksi Wi-Fi sudut belakang ruang R-04 sempat melambat 1 menit.',
      ),
    ];

String formatClockNow() {
  final now = DateTime.now();
  final hh = now.hour.toString().padLeft(2, '0');
  final mm = now.minute.toString().padLeft(2, '0');
  return '$hh:$mm WIB';
}
