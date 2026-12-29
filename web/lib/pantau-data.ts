export const KENDALA_OPTIONS = [
  "Telepon masuk",
  "HP bermasalah",
  "Keluar aplikasi dengan sengaja",
  "Lainnya",
] as const;

export type KendalaOption = (typeof KENDALA_OPTIONS)[number];

export type ParticipantStatus =
  | "belum_masuk"
  | "hadir"
  | "mengerjakan"
  | "terkunci"
  | "terputus"
  | "menunggu_scan"
  | "selesai";

export type VerificationFlag = "normal" | "tanpa_verif" | "verif_admin" | null;

export interface ViolationEntry {
  id: string;
  type: string;
  time: string;
  durationSec: number;
}

export interface UnlockHistoryEntry {
  id: string;
  time: string;
  decision: "dibuka" | "ditolak";
  kendala: string;
  note: string;
  addedMinutes: number;
  adminName: string;
}

export interface PantauParticipant {
  id: string;
  examId: string;
  name: string;
  nis: string;
  className: string;
  room: string;
  session: string;
  subject: string;
  proctor: string;
  answeredCount: number;
  totalQuestions: number;
  remainingMinutes: number;
  status: ParticipantStatus;
  verificationFlag: VerificationFlag;
  verificationReason?: string;
  lastHeartbeatSec: number;
  violations: ViolationEntry[];
  unlockHistory: UnlockHistoryEntry[];
}

export interface UnlockRequestItem {
  id: string;
  participantId: string;
  examId: string;
  name: string;
  className: string;
  room: string;
  proctor: string;
  kendala: string;
  violationCount: number;
  requestedAt: string;
  status: "pending" | "unlocked" | "rejected";
  decisionKendala?: string;
  decisionNote?: string;
  addedMinutes?: number;
  decidedAt?: string;
}

export interface ProctorReportItem {
  id: string;
  examId: string;
  time: string;
  room: string;
  proctor: string;
  studentName?: string;
  message: string;
  status: "baru" | "ditangani";
  handledAt?: string;
}

export interface ActivityLogItem {
  id: string;
  time: string;
  action: string;
  target: string;
  detail: string;
}

export interface StatusMeta {
  key: ParticipantStatus;
  label: string;
  color: string;
  bgLight: string;
  priority: number;
}

export const STATUS_META: StatusMeta[] = [
  {
    key: "belum_masuk",
    label: "Belum masuk",
    color: "var(--status-belum-masuk)",
    bgLight: "rgba(100,116,139,0.16)",
    priority: 5,
  },
  {
    key: "hadir",
    label: "Hadir",
    color: "var(--status-hadir)",
    bgLight: "rgba(30,67,88,0.14)",
    priority: 4,
  },
  {
    key: "mengerjakan",
    label: "Mengerjakan",
    color: "var(--status-mengerjakan)",
    bgLight: "rgba(129,180,181,0.22)",
    priority: 3,
  },
  {
    key: "terkunci",
    label: "Terkunci",
    color: "var(--status-terkunci)",
    bgLight: "rgba(208,81,81,0.18)",
    priority: 0,
  },
  {
    key: "terputus",
    label: "Terputus",
    color: "var(--status-terputus)",
    bgLight: "rgba(221,164,88,0.22)",
    priority: 1,
  },
  {
    key: "menunggu_scan",
    label: "Menunggu scan",
    color: "var(--status-menunggu-scan)",
    bgLight: "rgba(94,194,180,0.2)",
    priority: 2,
  },
  {
    key: "selesai",
    label: "Selesai",
    color: "var(--status-selesai)",
    bgLight: "rgba(46,125,50,0.16)",
    priority: 6,
  },
];

export const STATUS_MAP: Record<ParticipantStatus, StatusMeta> =
  Object.fromEntries(STATUS_META.map((s) => [s.key, s])) as Record<
    ParticipantStatus,
    StatusMeta
  >;

export const ACTIVE_EXAMS = [
  { id: "asaj-2026", name: "ASAJ Genap 2026", dateRange: "18–24 Mei 2026" },
  { id: "asts-2026", name: "ASTS Ganjil 2026", dateRange: "12–16 Okt 2026" },
];

export const INITIAL_PARTICIPANTS: PantauParticipant[] = [
  {
    id: "p-1",
    examId: "asaj-2026",
    name: "Rizky Pratama",
    nis: "2410101",
    className: "XII TKJ 1",
    room: "R-04",
    session: "Sesi 1",
    subject: "PABP",
    proctor: "Ibu Siti Rahma",
    answeredCount: 24,
    totalQuestions: 40,
    remainingMinutes: 42,
    status: "terkunci",
    verificationFlag: null,
    lastHeartbeatSec: 8,
    violations: [
      { id: "v-1", type: "Keluar aplikasi", time: "08:11:24", durationSec: 9 },
      { id: "v-2", type: "Split screen terdeteksi", time: "08:23:05", durationSec: 6 },
      { id: "v-3", type: "Screen pinning dilepas", time: "08:31:40", durationSec: 12 },
    ],
    unlockHistory: [],
  },
  {
    id: "p-2",
    examId: "asaj-2026",
    name: "Nadia Safitri",
    nis: "2410102",
    className: "XI RPL 2",
    room: "R-07",
    session: "Sesi 1",
    subject: "DPK",
    proctor: "Pak Dedi Kurniawan",
    answeredCount: 19,
    totalQuestions: 40,
    remainingMinutes: 47,
    status: "terkunci",
    verificationFlag: null,
    lastHeartbeatSec: 12,
    violations: [
      { id: "v-4", type: "Split screen terdeteksi", time: "08:09:10", durationSec: 7 },
      { id: "v-5", type: "Jendela mengambang", time: "08:19:52", durationSec: 5 },
      { id: "v-6", type: "Keluar aplikasi", time: "08:29:15", durationSec: 14 },
    ],
    unlockHistory: [],
  },
  {
    id: "p-3",
    examId: "asaj-2026",
    name: "Fajar Hidayat",
    nis: "2410103",
    className: "X KA 3",
    room: "R-11",
    session: "Sesi 1",
    subject: "Bahasa Indonesia",
    proctor: "Ibu Rina Wulandari",
    answeredCount: 31,
    totalQuestions: 40,
    remainingMinutes: 35,
    status: "terputus",
    verificationFlag: null,
    lastHeartbeatSec: 94,
    violations: [
      { id: "v-7", type: "Keluar aplikasi", time: "08:14:02", durationSec: 4 },
    ],
    unlockHistory: [],
  },
  {
    id: "p-4",
    examId: "asaj-2026",
    name: "Aulia Rahmawati",
    nis: "2410104",
    className: "XII TKJ 1",
    room: "R-04",
    session: "Sesi 1",
    subject: "PABP",
    proctor: "Ibu Siti Rahma",
    answeredCount: 33,
    totalQuestions: 40,
    remainingMinutes: 39,
    status: "mengerjakan",
    verificationFlag: null,
    lastHeartbeatSec: 6,
    violations: [],
    unlockHistory: [],
  },
  {
    id: "p-5",
    examId: "asaj-2026",
    name: "Bagas Saputra",
    nis: "2410105",
    className: "XII TKJ 1",
    room: "R-04",
    session: "Sesi 1",
    subject: "PABP",
    proctor: "Ibu Siti Rahma",
    answeredCount: 40,
    totalQuestions: 40,
    remainingMinutes: 28,
    status: "menunggu_scan",
    verificationFlag: null,
    lastHeartbeatSec: 11,
    violations: [],
    unlockHistory: [],
  },
  {
    id: "p-6",
    examId: "asaj-2026",
    name: "Citra Dewi Lestari",
    nis: "2410106",
    className: "XI RPL 2",
    room: "R-07",
    session: "Sesi 1",
    subject: "DPK",
    proctor: "Pak Dedi Kurniawan",
    answeredCount: 0,
    totalQuestions: 40,
    remainingMinutes: 90,
    status: "hadir",
    verificationFlag: null,
    lastHeartbeatSec: 15,
    violations: [],
    unlockHistory: [],
  },
  {
    id: "p-7",
    examId: "asaj-2026",
    name: "Dimas Anggara",
    nis: "2410107",
    className: "X KA 3",
    room: "R-11",
    session: "Sesi 2",
    subject: "Bahasa Indonesia",
    proctor: "Ibu Rina Wulandari",
    answeredCount: 0,
    totalQuestions: 40,
    remainingMinutes: 90,
    status: "belum_masuk",
    verificationFlag: null,
    lastHeartbeatSec: 0,
    violations: [],
    unlockHistory: [],
  },
  {
    id: "p-8",
    examId: "asaj-2026",
    name: "Salsa Nurhaliza",
    nis: "2410108",
    className: "XII TKJ 1",
    room: "R-04",
    session: "Sesi 1",
    subject: "PABP",
    proctor: "Ibu Siti Rahma",
    answeredCount: 40,
    totalQuestions: 40,
    remainingMinutes: 0,
    status: "selesai",
    verificationFlag: "tanpa_verif",
    lastHeartbeatSec: 0,
    violations: [
      { id: "v-8", type: "Keluar aplikasi", time: "07:58:12", durationSec: 3 },
    ],
    unlockHistory: [],
  },
  {
    id: "p-9",
    examId: "asaj-2026",
    name: "Tegar Kurnia",
    nis: "2410109",
    className: "XI RPL 2",
    room: "R-07",
    session: "Sesi 1",
    subject: "DPK",
    proctor: "Pak Dedi Kurniawan",
    answeredCount: 40,
    totalQuestions: 40,
    remainingMinutes: 0,
    status: "selesai",
    verificationFlag: "normal",
    lastHeartbeatSec: 0,
    violations: [],
    unlockHistory: [],
  },
  {
    id: "p-10",
    examId: "asts-2026",
    name: "Farhan Maulana",
    nis: "2410201",
    className: "X RPL 1",
    room: "R-02",
    session: "Sesi 1",
    subject: "Matematika",
    proctor: "Pak Arif Setiawan",
    answeredCount: 15,
    totalQuestions: 35,
    remainingMinutes: 55,
    status: "mengerjakan",
    verificationFlag: null,
    lastHeartbeatSec: 9,
    violations: [],
    unlockHistory: [],
  },
];

export const INITIAL_UNLOCK_REQUESTS: UnlockRequestItem[] = [
  {
    id: "req-1",
    participantId: "p-1",
    examId: "asaj-2026",
    name: "Rizky Pratama",
    className: "XII TKJ 1",
    room: "R-04",
    proctor: "Ibu Siti Rahma",
    kendala: "Telepon masuk",
    violationCount: 3,
    requestedAt: "08:32 WIB",
    status: "pending",
  },
  {
    id: "req-2",
    participantId: "p-2",
    examId: "asaj-2026",
    name: "Nadia Safitri",
    className: "XI RPL 2",
    room: "R-07",
    proctor: "Pak Dedi Kurniawan",
    kendala: "HP bermasalah",
    violationCount: 3,
    requestedAt: "08:30 WIB",
    status: "pending",
  },
];

export const INITIAL_PROCTOR_REPORTS: ProctorReportItem[] = [
  {
    id: "rep-1",
    examId: "asaj-2026",
    time: "08:33 WIB",
    room: "R-04",
    proctor: "Ibu Siti Rahma",
    studentName: "Rizky Pratama",
    message:
      "Siswa mengaku menerima panggilan darurat dari orang tua sehingga aplikasi sempat tertutup otomatis.",
    status: "baru",
  },
  {
    id: "rep-2",
    examId: "asaj-2026",
    time: "08:21 WIB",
    room: "R-11",
    proctor: "Ibu Rina Wulandari",
    studentName: "Fajar Hidayat",
    message:
      "Sinyal Wi-Fi sudut belakang ruang R-11 sempat turun sekitar 1 menit; status siswa berubah Terputus.",
    status: "baru",
  },
  {
    id: "rep-3",
    examId: "asaj-2026",
    time: "07:55 WIB",
    room: "R-07",
    proctor: "Pak Dedi Kurniawan",
    message:
      "Meja nomor 14 sempat berpindah kursi karena stop kontak longgar. Ujian sudah berjalan normal.",
    status: "ditangani",
    handledAt: "08:02 WIB",
  },
];

export function formatTimeNow(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} WIB`;
}
