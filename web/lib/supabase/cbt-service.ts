import { createClient } from "@/lib/supabase/client";
import type {
  ActivityLog,
  AdminAccountProfile,
  AttendanceStatus,
  ClassItem,
  ExamAttempt,
  ExamBundle,
  ExamCard,
  ExamItem,
  ExamRoomAssignment,
  ExamScheduleCell,
  ExamSession,
  ExamStatus,
  ExamStudentAssignment,
  ExamTimeSlot,
  ExamViolation,
  QuestionPackageItem,
  RoomItem,
  SchoolSettings,
  StudentItem,
  SubjectItem,
  TeacherItem,
  UnlockRequest,
  UnlockStatus,
  VerificationStatus,
} from "@/lib/types/cbt";

export interface CbtWorkspaceData {
  source: "supabase" | "demo";
  schoolSettings: SchoolSettings;
  classes: ClassItem[];
  subjects: SubjectItem[];
  rooms: RoomItem[];
  teachers: TeacherItem[];
  students: StudentItem[];
  exams: ExamBundle[];
  attempts: ExamAttempt[];
  violations: ExamViolation[];
  unlockRequests: UnlockRequest[];
  activityLogs: ActivityLog[];
  adminProfile: AdminAccountProfile;
}

const STORAGE_KEY = "saksiujian_cbt_workspace_v2";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function generateQrToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  throw new Error("Web Crypto API tidak tersedia untuk membuat token QR yang aman.");
}

export function computeAutomaticExamStatus(
  exam: ExamItem,
  sessions: ExamSession[],
  now = new Date()
): ExamStatus {
  if (exam.status === "Draf") return "Draf";

  const nowMs = now.getTime();
  const rangeStart = exam.start_date
    ? new Date(`${exam.start_date}T00:00:00`).getTime()
    : NaN;
  const rangeEnd = exam.end_date
    ? new Date(`${exam.end_date}T23:59:59`).getTime()
    : NaN;

  if (sessions.length === 0) {
    if (!Number.isNaN(rangeEnd) && nowMs > rangeEnd) return "Selesai";
    if (!Number.isNaN(rangeStart) && nowMs >= rangeStart) return "Berlangsung";
    return exam.status;
  }

  const starts = sessions.map((s) => new Date(`${s.session_date}T${s.start_time}:00`).getTime());
  const ends = sessions.map((s) => new Date(`${s.session_date}T${s.end_time}:00`).getTime());
  const firstStart = Number.isNaN(rangeStart)
    ? Math.min(...starts)
    : Math.min(...starts, rangeStart);
  const lastEnd = Number.isNaN(rangeEnd)
    ? Math.max(...ends)
    : Math.max(...ends, rangeEnd);

  if (nowMs > lastEnd) return "Selesai";
  if (nowMs >= firstStart) return "Berlangsung";
  return "Siap";
}

export function createInitialDemoData(): CbtWorkspaceData {
  const classes: ClassItem[] = [
    { id: "cls-1", name: "X RPL 1", grade_level: "X" },
    { id: "cls-2", name: "X TKJ 1", grade_level: "X" },
    { id: "cls-3", name: "XI RPL 1", grade_level: "XI" },
    { id: "cls-4", name: "XI TKJ 1", grade_level: "XI" },
  ];

  const subjects: SubjectItem[] = [
    { id: "sub-1", name: "Pendidikan Agama & Budi Pekerti", short_name: "PABP" },
    { id: "sub-2", name: "Dasar Program Keahlian", short_name: "DPK" },
    { id: "sub-3", name: "Matematika", short_name: "MTK" },
    { id: "sub-4", name: "Bahasa Indonesia", short_name: "BIND" },
    { id: "sub-5", name: "Bahasa Inggris", short_name: "BING" },
  ];

  const rooms: RoomItem[] = [
    { id: "rm-1", code: "R-01", name: "Lab Komputer 1" },
    { id: "rm-2", code: "R-02", name: "Lab Komputer 2" },
    { id: "rm-3", code: "R-03", name: "Ruang Teori 1" },
  ];

  const teachers: TeacherItem[] = [
    { id: "tch-1", nip: "198501012010011001", full_name: "Budi Santoso, S.Pd", subject_ids: ["sub-1"] },
    { id: "tch-2", nip: "198803152012012002", full_name: "Siti Aminah, S.Kom", subject_ids: ["sub-2"] },
    { id: "tch-3", nip: "199007202015011003", full_name: "Ahmad Fauzi, M.Pd", subject_ids: ["sub-3"] },
    { id: "tch-4", nip: "199211052018012004", full_name: "Dewi Lestari, S.Pd", subject_ids: ["sub-4", "sub-5"] },
    { id: "tch-5", nip: "199404122020011005", full_name: "Rizky Pratama, S.Kom", subject_ids: ["sub-2", "sub-3"] },
  ];

  const students: StudentItem[] = [
    { id: "std-1", nis: "2025001", full_name: "Alya Putri Ramadhani", class_id: "cls-1" },
    { id: "std-2", nis: "2025002", full_name: "Bagas Prakoso", class_id: "cls-1" },
    { id: "std-3", nis: "2025003", full_name: "Citra Kirana", class_id: "cls-1" },
    { id: "std-4", nis: "2025004", full_name: "Dimas Arya", class_id: "cls-2" },
    { id: "std-5", nis: "2025005", full_name: "Eka Saputra", class_id: "cls-2" },
    { id: "std-6", nis: "2025006", full_name: "Fajar Nugroho", class_id: "cls-2" },
    { id: "std-7", nis: "2024001", full_name: "Gita Savitri", class_id: "cls-3" },
    { id: "std-8", nis: "2024002", full_name: "Hafiz Maulana", class_id: "cls-3" },
    { id: "std-9", nis: "2024003", full_name: "Intan Permata", class_id: "cls-4" },
    { id: "std-10", nis: "2024004", full_name: "Joko Widodo Putra", class_id: "cls-4" },
    // Tambahan siswa X RPL 1 untuk simulasi daftar nilai & scroll
    { id: "std-11", nis: "2025007", full_name: "Kiki Amelia", class_id: "cls-1" },
    { id: "std-12", nis: "2025008", full_name: "Lukman Hakim", class_id: "cls-1" },
    { id: "std-13", nis: "2025009", full_name: "Maya Sari Dewi", class_id: "cls-1" },
    { id: "std-14", nis: "2025010", full_name: "Naufal Dzaky", class_id: "cls-1" },
    { id: "std-15", nis: "2025011", full_name: "Olivia Rahma", class_id: "cls-1" },
    { id: "std-16", nis: "2025012", full_name: "Pratama Yudha", class_id: "cls-1" },
    { id: "std-17", nis: "2025013", full_name: "Qori Annisa", class_id: "cls-1" },
    { id: "std-18", nis: "2025014", full_name: "Raka Mahendra", class_id: "cls-1" },
    { id: "std-19", nis: "2025015", full_name: "Salma Nuraini", class_id: "cls-1" },
    { id: "std-20", nis: "2025016", full_name: "Teguh Santoso", class_id: "cls-1" },
    { id: "std-21", nis: "2025017", full_name: "Umar Al-Farizi", class_id: "cls-1" },
    { id: "std-22", nis: "2025018", full_name: "Vina Agustina", class_id: "cls-1" },
    { id: "std-23", nis: "2025019", full_name: "Wahyu Hidayat", class_id: "cls-1" },
    { id: "std-24", nis: "2025020", full_name: "Xena Maharani", class_id: "cls-1" },
    { id: "std-25", nis: "2025021", full_name: "Yoga Pratama", class_id: "cls-1" },
    { id: "std-26", nis: "2025022", full_name: "Zahra Aulia", class_id: "cls-1" },
    { id: "std-27", nis: "2025023", full_name: "Arif Budiman", class_id: "cls-1" },
  ];

  // Exam 1: Siap
  const exam1Id = "exm-1";
  const exam1: ExamBundle = {
    exam: {
      id: exam1Id,
      name: "ASAJ Genap 2026",
      start_date: "2026-12-28",
      end_date: "2026-12-30",
      status: "Siap",
      violation_limit: 3,
      locked_at: "2026-12-20T09:00:00Z",
      created_at: "2026-12-18T08:00:00Z",
    },
    sessions: [
      {
        id: "ses-1",
        exam_id: exam1Id,
        name: "Sesi 1 (Kelas X)",
        session_date: "2026-12-28",
        start_time: "07:30",
        end_time: "11:30",
        sort_order: 1,
        class_ids: ["cls-1", "cls-2"],
        excluded_proctor_ids: [],
      },
      {
        id: "ses-2",
        exam_id: exam1Id,
        name: "Sesi 2 (Kelas XI)",
        session_date: "2026-12-28",
        start_time: "12:30",
        end_time: "16:00",
        sort_order: 2,
        class_ids: ["cls-3", "cls-4"],
        excluded_proctor_ids: [],
      },
    ],
    timeSlots: [
      { id: "slt-1", exam_id: exam1Id, session_id: "ses-1", slot_date: "2026-12-28", period_number: 1, start_time: "07:30", end_time: "09:00" },
      { id: "slt-2", exam_id: exam1Id, session_id: "ses-1", slot_date: "2026-12-28", period_number: 2, start_time: "09:30", end_time: "11:00" },
      { id: "slt-3", exam_id: exam1Id, session_id: "ses-2", slot_date: "2026-12-28", period_number: 1, start_time: "12:30", end_time: "14:00" },
    ],
    questionPackages: [
      { id: "pkg-1", exam_id: exam1Id, subject_id: "sub-1", teacher_id: "tch-1", title: "Paket PABP X", status: "Siap", question_count: 40 },
      { id: "pkg-2", exam_id: exam1Id, subject_id: "sub-2", teacher_id: "tch-2", title: "Paket DPK X", status: "Siap", question_count: 40 },
      { id: "pkg-3", exam_id: exam1Id, subject_id: "sub-3", teacher_id: "tch-3", title: "Paket MTK X/XI", status: "Siap", question_count: 30 },
      { id: "pkg-4", exam_id: exam1Id, subject_id: "sub-4", teacher_id: "tch-4", title: "Paket BIND XI", status: "Belum", question_count: 0 },
    ],
    scheduleCells: [
      { id: "cel-1", exam_id: exam1Id, time_slot_id: "slt-1", class_id: "cls-1", subject_id: "sub-1", teacher_id: "tch-1", question_package_id: "pkg-1" },
      { id: "cel-2", exam_id: exam1Id, time_slot_id: "slt-1", class_id: "cls-2", subject_id: "sub-2", teacher_id: "tch-2", question_package_id: "pkg-2" },
      { id: "cel-3", exam_id: exam1Id, time_slot_id: "slt-2", class_id: "cls-1", subject_id: "sub-3", teacher_id: "tch-3", question_package_id: "pkg-3" },
      { id: "cel-4", exam_id: exam1Id, time_slot_id: "slt-3", class_id: "cls-3", subject_id: "sub-4", teacher_id: "tch-4", question_package_id: "pkg-4" },
    ],
    roomAssignments: [
      { id: "ra-1", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-1", proctor_teacher_id: "tch-4" },
      { id: "ra-2", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-2", proctor_teacher_id: "tch-5" },
      { id: "ra-3", exam_id: exam1Id, session_id: "ses-2", room_id: "rm-1", proctor_teacher_id: "tch-1" },
    ],
    studentAssignments: [
      { id: "sa-1", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-1", student_id: "std-1" },
      { id: "sa-2", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-1", student_id: "std-2" },
      { id: "sa-3", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-1", student_id: "std-3" },
      { id: "sa-4", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-2", student_id: "std-4" },
      { id: "sa-5", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-2", student_id: "std-5" },
      { id: "sa-6", exam_id: exam1Id, session_id: "ses-1", room_id: "rm-2", student_id: "std-6" },
      { id: "sa-7", exam_id: exam1Id, session_id: "ses-2", room_id: "rm-1", student_id: "std-7" },
      { id: "sa-8", exam_id: exam1Id, session_id: "ses-2", room_id: "rm-1", student_id: "std-8" },
      { id: "sa-9", exam_id: exam1Id, session_id: "ses-2", room_id: "rm-1", student_id: "std-9" },
      { id: "sa-10", exam_id: exam1Id, session_id: "ses-2", room_id: "rm-1", student_id: "std-10" },
    ],
    cards: students.map((s) => ({
      id: `crd-${s.id}`,
      exam_id: exam1Id,
      student_id: s.id,
      qr_token: generateQrToken(),
      is_active: true,
      reprint_count: 0,
      issued_at: "2026-12-20T09:05:00Z",
      revoked_at: null,
    })),
  };

  // Exam 2: Selesai (for Laporan & Hasil F-099..F-103)
  const exam2Id = "exm-2";
  const exam2: ExamBundle = {
    exam: {
      id: exam2Id,
      name: "ASTS Ganjil 2026",
      start_date: "2026-10-12",
      end_date: "2026-10-14",
      status: "Selesai",
      violation_limit: 3,
      locked_at: "2026-10-10T10:00:00Z",
      created_at: "2026-10-05T08:00:00Z",
    },
    sessions: [
      {
        id: "ses-21",
        exam_id: exam2Id,
        name: "Sesi 1 (Pagi)",
        session_date: "2026-10-12",
        start_time: "07:30",
        end_time: "11:00",
        sort_order: 1,
        class_ids: ["cls-1", "cls-2"],
        excluded_proctor_ids: [],
      },
    ],
    timeSlots: [
      { id: "slt-21", exam_id: exam2Id, session_id: "ses-21", slot_date: "2026-10-12", period_number: 1, start_time: "07:30", end_time: "09:00" },
    ],
    questionPackages: [
      { id: "pkg-21", exam_id: exam2Id, subject_id: "sub-3", teacher_id: "tch-3", title: "Paket ASTS MTK", status: "Siap", question_count: 30 },
      { id: "pkg-22", exam_id: exam2Id, subject_id: "sub-2", teacher_id: "tch-2", title: "Paket ASTS DPK", status: "Siap", question_count: 40 },
    ],
    scheduleCells: [
      { id: "cel-21", exam_id: exam2Id, time_slot_id: "slt-21", class_id: "cls-1", subject_id: "sub-3", teacher_id: "tch-3", question_package_id: "pkg-21" },
      { id: "cel-22", exam_id: exam2Id, time_slot_id: "slt-21", class_id: "cls-2", subject_id: "sub-2", teacher_id: "tch-2", question_package_id: "pkg-22" },
    ],
    roomAssignments: [
      { id: "ra-21", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-1", proctor_teacher_id: "tch-1" },
      { id: "ra-22", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-2", proctor_teacher_id: "tch-4" },
    ],
    studentAssignments: [
      { id: "sa-21", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-1", student_id: "std-1" },
      { id: "sa-22", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-1", student_id: "std-2" },
      { id: "sa-23", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-1", student_id: "std-3" },
      { id: "sa-24", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-2", student_id: "std-4" },
      { id: "sa-25", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-2", student_id: "std-5" },
      { id: "sa-26", exam_id: exam2Id, session_id: "ses-21", room_id: "rm-2", student_id: "std-6" },
    ],
    cards: students.slice(0, 6).map((s) => ({
      id: `crd2-${s.id}`,
      exam_id: exam2Id,
      student_id: s.id,
      qr_token: generateQrToken(),
      is_active: true,
      reprint_count: 0,
      issued_at: "2026-10-10T10:05:00Z",
      revoked_at: null,
    })),
  };

  // Exam 3: Draf
  const exam3Id = "exm-3";
  const exam3: ExamBundle = {
    exam: {
      id: exam3Id,
      name: "Try Out UKK 2027",
      start_date: "2027-02-02",
      end_date: "2027-02-04",
      status: "Draf",
      violation_limit: 3,
      locked_at: null,
      created_at: "2026-12-22T10:00:00Z",
    },
    sessions: [
      {
        id: "ses-31",
        exam_id: exam3Id,
        name: "Sesi 1",
        session_date: "2027-02-02",
        start_time: "08:00",
        end_time: "10:00",
        sort_order: 1,
        class_ids: ["cls-3"],
        excluded_proctor_ids: [],
      },
    ],
    timeSlots: [
      { id: "slt-31", exam_id: exam3Id, session_id: "ses-31", slot_date: "2027-02-02", period_number: 1, start_time: "08:00", end_time: "10:00" },
    ],
    questionPackages: [],
    scheduleCells: [
      { id: "cel-31", exam_id: exam3Id, time_slot_id: "slt-31", class_id: "cls-3", subject_id: "sub-2", teacher_id: "tch-2", question_package_id: null },
    ],
    roomAssignments: [],
    studentAssignments: [],
    cards: [],
  };

  const extraXrpl1Correct = [30, 28, 25, 22, 19, 26, 29, 16, 23, 27, 20, 14, 24, 28, 18, 25, 21];
  const extraXrpl1Ids = students.slice(10).map((s) => s.id);
  const extraXrpl1Assignments: ExamStudentAssignment[] = extraXrpl1Ids.map((sid, i) => ({
    id: `sa-xrpl-${i + 1}`,
    exam_id: exam2Id,
    session_id: "ses-21",
    room_id: i % 2 === 0 ? "rm-1" : "rm-2",
    student_id: sid,
  }));
  exam2.studentAssignments.push(...extraXrpl1Assignments);

  const extraXrpl1Attempts: ExamAttempt[] = extraXrpl1Ids.map((sid, i) => {
    const correct = extraXrpl1Correct[i] ?? 24;
    const score = Math.round((correct / 30) * 100);
    return {
      id: `att-xrpl-${i + 1}`,
      exam_id: exam2Id,
      session_id: "ses-21",
      schedule_cell_id: "cel-21",
      student_id: sid,
      room_id: i % 2 === 0 ? "rm-1" : "rm-2",
      subject_id: "sub-3",
      teacher_id: "tch-3",
      attendance_status: "Selesai",
      entered_at: `2026-10-12T07:${String(20 + (i % 20)).padStart(2, "0")}:00Z`,
      submitted_at: `2026-10-12T08:${String(35 + (i % 25)).padStart(2, "0")}:00Z`,
      verification_status: i === 7 ? "Verif admin" : i === 11 ? "Tanpa verif" : "Normal",
      correct_count: correct,
      total_questions: 30,
      score,
      is_published: true,
      violation_count: i === 7 ? 3 : i === 11 ? 1 : 0,
    };
  });

  const attempts: ExamAttempt[] = [
    { id: "att-1", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-21", student_id: "std-1", room_id: "rm-1", subject_id: "sub-3", teacher_id: "tch-3", attendance_status: "Selesai", entered_at: "2026-10-12T07:25:00Z", submitted_at: "2026-10-12T08:52:00Z", verification_status: "Normal", correct_count: 27, total_questions: 30, score: 90, is_published: true, violation_count: 0 },
    { id: "att-2", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-21", student_id: "std-2", room_id: "rm-1", subject_id: "sub-3", teacher_id: "tch-3", attendance_status: "Selesai", entered_at: "2026-10-12T07:27:00Z", submitted_at: "2026-10-12T08:59:00Z", verification_status: "Verif admin", correct_count: 24, total_questions: 30, score: 80, is_published: true, violation_count: 3 },
    { id: "att-3", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-21", student_id: "std-3", room_id: "rm-1", subject_id: "sub-3", teacher_id: "tch-3", attendance_status: "Selesai", entered_at: "2026-10-12T07:29:00Z", submitted_at: "2026-10-12T09:00:00Z", verification_status: "Tanpa verif", correct_count: 21, total_questions: 30, score: 70, is_published: true, violation_count: 1 },
    ...extraXrpl1Attempts,
    { id: "att-4", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-22", student_id: "std-4", room_id: "rm-2", subject_id: "sub-2", teacher_id: "tch-2", attendance_status: "Selesai", entered_at: "2026-10-12T07:26:00Z", submitted_at: "2026-10-12T08:48:00Z", verification_status: "Normal", correct_count: 36, total_questions: 40, score: 90, is_published: false, violation_count: 0 },
    { id: "att-5", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-22", student_id: "std-5", room_id: "rm-2", subject_id: "sub-2", teacher_id: "tch-2", attendance_status: "Selesai", entered_at: "2026-10-12T07:28:00Z", submitted_at: "2026-10-12T08:55:00Z", verification_status: "Normal", correct_count: 32, total_questions: 40, score: 80, is_published: false, violation_count: 2 },
    { id: "att-6", exam_id: exam2Id, session_id: "ses-21", schedule_cell_id: "cel-22", student_id: "std-6", room_id: "rm-2", subject_id: "sub-2", teacher_id: "tch-2", attendance_status: "Belum masuk", entered_at: null, submitted_at: null, verification_status: "Normal", correct_count: 0, total_questions: 40, score: 0, is_published: false, violation_count: 0 },
  ];

  const violations: ExamViolation[] = [
    { id: "vio-1", attempt_id: "att-2", exam_id: exam2Id, student_id: "std-2", subject_id: "sub-3", violation_type: "Keluar aplikasi", occurred_at: "2026-10-12T08:10:00Z", duration_seconds: 12 },
    { id: "vio-2", attempt_id: "att-2", exam_id: exam2Id, student_id: "std-2", subject_id: "sub-3", violation_type: "Screen pinning dilepas", occurred_at: "2026-10-12T08:22:00Z", duration_seconds: 8 },
    { id: "vio-3", attempt_id: "att-2", exam_id: exam2Id, student_id: "std-2", subject_id: "sub-3", violation_type: "Keluar aplikasi", occurred_at: "2026-10-12T08:30:00Z", duration_seconds: 15 },
    { id: "vio-4", attempt_id: "att-3", exam_id: exam2Id, student_id: "std-3", subject_id: "sub-3", violation_type: "Kehilangan fokus", occurred_at: "2026-10-12T08:14:00Z", duration_seconds: 4 },
    { id: "vio-5", attempt_id: "att-5", exam_id: exam2Id, student_id: "std-5", subject_id: "sub-2", violation_type: "Split screen", occurred_at: "2026-10-12T08:05:00Z", duration_seconds: 6 },
    { id: "vio-6", attempt_id: "att-5", exam_id: exam2Id, student_id: "std-5", subject_id: "sub-2", violation_type: "Kehilangan fokus", occurred_at: "2026-10-12T08:40:00Z", duration_seconds: 5 },
  ];

  const unlockRequests: UnlockRequest[] = [
    { id: "un-1", attempt_id: "att-2", exam_id: exam2Id, student_id: "std-2", proctor_teacher_id: "tch-1", reason_category: "HP bermasalah", status: "Dibuka", admin_note: "Baterai drop, sudah dikonfirmasi pengawas", requested_at: "2026-10-12T08:31:00Z", resolved_at: "2026-10-12T08:33:00Z" },
  ];

  const activityLogs: ActivityLog[] = [
    { id: "log-1", occurred_at: "2026-12-20T09:00:00Z", actor_name: "Hendra Wijaya", action_type: "Kunci Pembagian", target_type: "exam", target_id: exam1Id, detail: "Mengunci pembagian ruangan & pengawas untuk ASAJ Genap 2026 (10 kartu QR diterbitkan)" },
    { id: "log-2", occurred_at: "2026-10-12T08:33:00Z", actor_name: "Hendra Wijaya", action_type: "Buka Kunci", target_type: "attempt", target_id: "att-2", detail: "Membuka kunci Bagas Prakoso (X RPL 1) — HP bermasalah" },
    { id: "log-3", occurred_at: "2026-10-12T09:05:00Z", actor_name: "Ahmad Fauzi, M.Pd", action_type: "Umumkan Nilai", target_type: "exam", target_id: exam2Id, detail: "Mengumumkan nilai Matematika untuk ASTS Ganjil 2026" },
    { id: "log-4", occurred_at: "2026-12-18T08:05:00Z", actor_name: "Hendra Wijaya", action_type: "Perubahan Setting", target_type: "school_settings", target_id: "default", detail: "Memperbarui tahun pelajaran aktif menjadi 2026/2027" },
  ];

  return {
    source: "demo",
    schoolSettings: {
      id: "default-school",
      school_name: "SMK Negeri 1 Nusantara",
      logo_url: null,
      address: "Jl. Pendidikan No. 1, Kota Nusantara",
      academic_year: "2026/2027",
      updated_at: "2026-12-18T08:05:00Z",
    },
    classes,
    subjects,
    rooms,
    teachers,
    students,
    exams: [exam1, exam2, exam3],
    attempts,
    violations,
    unlockRequests,
    activityLogs,
    adminProfile: {
      id: "admin-1",
      full_name: "Hendra Wijaya",
      email: "admin@smk.sch.id",
      role: "admin",
      is_active: true,
      created_at: "2026-07-15T08:00:00Z",
      updated_at: "2026-12-18T08:05:00Z",
    },
  };
}

export function loadLocalWorkspace(): CbtWorkspaceData {
  if (typeof window === "undefined") return createInitialDemoData();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as CbtWorkspaceData;
    parsed.exams = parsed.exams.map((b) => ({
      ...b,
      exam: {
        ...b.exam,
        status: computeAutomaticExamStatus(b.exam, b.sessions),
      },
    }));
    return parsed;
  } catch {
    return createInitialDemoData();
  }
}

export function saveLocalWorkspace(data: CbtWorkspaceData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function mapExamStatus(status: string): ExamStatus {
  switch (status) {
    case "siap":
      return "Siap";
    case "berlangsung":
      return "Berlangsung";
    case "selesai":
      return "Selesai";
    default:
      return "Draf";
  }
}

function mapAttendanceStatus(status: string): AttendanceStatus {
  switch (status) {
    case "hadir":
      return "Hadir";
    case "mengerjakan":
      return "Mengerjakan";
    case "terkunci":
      return "Terkunci";
    case "terputus":
      return "Terputus";
    case "menunggu_scan":
      return "Menunggu scan";
    case "selesai":
      return "Selesai";
    default:
      return "Belum masuk";
  }
}

function mapVerificationStatus(tanda?: string | null): VerificationStatus {
  if (tanda === "tanpa_verif") return "Tanpa verif";
  if (tanda === "verif_admin") return "Verif admin";
  return "Normal";
}

function mapViolationType(jenis: string): string {
  switch (jenis) {
    case "latar_belakang":
      return "Keluar aplikasi";
    case "pinning_dilepas":
      return "Screen pinning dilepas";
    case "split_screen":
      return "Split screen";
    default:
      return jenis;
  }
}

function mapUnlockReason(kendala: string): string {
  switch (kendala) {
    case "telepon_masuk":
      return "Telepon masuk";
    case "hp_bermasalah":
      return "HP bermasalah";
    case "keluar_sengaja":
      return "Keluar sengaja";
    default:
      return "Lainnya";
  }
}

function mapUnlockStatus(status: string): UnlockStatus {
  if (status === "dibuka") return "Dibuka";
  if (status === "ditolak") return "Ditolak";
  return "Menunggu";
}

function extractActivityDetail(detail: unknown): {
  actor_name?: string;
  target_type: string;
  target_id: string;
  detail: string;
} {
  if (detail && typeof detail === "object" && !Array.isArray(detail)) {
    const obj = detail as Record<string, unknown>;
    const text =
      (typeof obj.detail === "string" && obj.detail) ||
      (typeof obj.keterangan === "string" && obj.keterangan) ||
      (typeof obj.message === "string" && obj.message) ||
      JSON.stringify(obj);
    return {
      actor_name: typeof obj.actor_name === "string" ? obj.actor_name : undefined,
      target_type: typeof obj.target_type === "string" ? obj.target_type : "",
      target_id: typeof obj.target_id === "string" ? obj.target_id : "",
      detail: text,
    };
  }
  return {
    target_type: "",
    target_id: "",
    detail: typeof detail === "string" ? detail : "",
  };
}

/**
 * Loads workspace data from the active Indonesian Supabase schema when tables
 * contain data & are accessible, falling back gracefully to local demo state.
 */
export async function fetchWorkspaceData(): Promise<CbtWorkspaceData> {
  const local = loadLocalWorkspace();
  try {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();
    const [
      sekolahRes,
      kelasRes,
      mapelRes,
      ruanganRes,
      guruRes,
      guruMapelRes,
      siswaRes,
      ujianRes,
    ] = await Promise.all([
      supabase.from("sekolah").select("*").limit(1).maybeSingle(),
      supabase.from("kelas").select("*").order("nama"),
      supabase.from("mata_pelajaran").select("*").order("singkatan"),
      supabase.from("ruangan").select("*").order("kode"),
      supabase.from("guru").select("*").order("nama"),
      supabase.from("guru_mapel").select("*"),
      supabase.from("siswa").select("*").order("nama"),
      supabase.from("ujian").select("*").order("created_at", { ascending: false }),
    ]);

    if (ujianRes.error || kelasRes.error) {
      return local;
    }

    const ujianList = ujianRes.data ?? [];
    const kelasList = kelasRes.data ?? [];
    if (ujianList.length === 0 && kelasList.length === 0 && !sekolahRes.data) {
      return local;
    }

    const [
      sesiRes,
      sesiKelasRes,
      paketRes,
      jadwalRes,
      penugasanRes,
      penempatanRes,
      kartuRes,
      pengerjaanRes,
      kehadiranRes,
      nilaiRes,
      verifikasiRes,
      pelanggaranRes,
      bukaKunciRes,
      riwayatRes,
      akunRes,
    ] = await Promise.all([
      supabase.from("sesi").select("*").order("nomor"),
      supabase.from("sesi_kelas").select("*"),
      supabase.from("paket_soal").select("*"),
      supabase.from("jadwal").select("*").order("jam_ke"),
      supabase.from("penugasan_pengawas").select("*"),
      supabase.from("penempatan").select("*"),
      supabase.from("kartu_ujian").select("*"),
      supabase.from("pengerjaan").select("*"),
      supabase.from("kehadiran").select("*"),
      supabase.from("nilai_pengerjaan").select("*"),
      supabase.from("verifikasi_pengerjaan").select("*"),
      supabase.from("pelanggaran").select("*").order("terjadi_at"),
      supabase.from("permintaan_buka_kunci").select("*").order("diminta_at", { ascending: false }),
      supabase.from("riwayat_aktivitas").select("*").order("waktu", { ascending: false }).limit(200),
      supabase.from("akun").select("id, sekolah_id, peran, email, aktif, created_at"),
    ]);

    const schoolSettings: SchoolSettings = sekolahRes.data
      ? {
          id: sekolahRes.data.id,
          school_name: sekolahRes.data.nama,
          logo_url: sekolahRes.data.logo_url ?? null,
          address: sekolahRes.data.alamat ?? "",
          academic_year: sekolahRes.data.tahun_pelajaran ?? "",
          city: sekolahRes.data.kota ?? local.schoolSettings.city ?? "",
          principal_name: sekolahRes.data.nama_kepsek ?? local.schoolSettings.principal_name ?? "",
          principal_nip: sekolahRes.data.nip_kepsek ?? local.schoolSettings.principal_nip ?? "",
          principal_signature_url:
            sekolahRes.data.ttd_kepsek_url ?? local.schoolSettings.principal_signature_url ?? null,
          updated_at: sekolahRes.data.created_at,
        }
      : local.schoolSettings;

    const classes: ClassItem[] = kelasList.map((k) => ({
      id: k.id,
      name: k.nama,
      grade_level: String(k.nama ?? "").split(/\s+/)[0] ?? "",
    }));

    const subjects: SubjectItem[] = (mapelRes.data ?? []).map((m) => ({
      id: m.id,
      name: m.nama,
      short_name: m.singkatan,
    }));
    const subjectById = new Map(subjects.map((s) => [s.id, s]));

    const rooms: RoomItem[] = (ruanganRes.data ?? []).map((r) => ({
      id: r.id,
      code: r.kode,
      name: r.nama,
    }));

    const teachers: TeacherItem[] = (guruRes.data ?? []).map((g) => ({
      id: g.id,
      nip: g.nip ?? "",
      full_name: g.nama,
      subject_ids: (guruMapelRes.data ?? [])
        .filter((gm) => gm.guru_id === g.id)
        .map((gm) => gm.mapel_id),
    }));
    const guruByAkunId = new Map(
      (guruRes.data ?? [])
        .filter((g) => g.akun_id)
        .map((g) => [g.akun_id as string, g])
    );

    const students: StudentItem[] = (siswaRes.data ?? []).map((s) => ({
      id: s.id,
      nis: s.nis,
      full_name: s.nama,
      class_id: s.kelas_id,
      photo_url: s.foto_url ?? null,
    }));

    const sesiRows = sesiRes.data ?? [];
    const sesiById = new Map(sesiRows.map((s) => [s.id, s]));
    const jadwalRows = jadwalRes.data ?? [];
    const jadwalById = new Map(jadwalRows.map((j) => [j.id, j]));
    const paketRows = paketRes.data ?? [];
    const paketById = new Map(paketRows.map((p) => [p.id, p]));

    // Build deduplicated time slots per (sesi_id, jam_ke, jam_mulai, jam_selesai)
    const slotKeyToId = new Map<string, string>();
    const allTimeSlots: ExamTimeSlot[] = [];
    for (const j of jadwalRows) {
      const sesi = sesiById.get(j.sesi_id);
      if (!sesi) continue;
      const startTime = String(j.jam_mulai ?? "07:30").slice(0, 5);
      const endTime = String(j.jam_selesai ?? "09:00").slice(0, 5);
      const key = `${j.sesi_id}|${j.jam_ke}|${startTime}|${endTime}`;
      if (!slotKeyToId.has(key)) {
        const slotId = `slot-${j.sesi_id}-${j.jam_ke}`;
        slotKeyToId.set(key, slotId);
        allTimeSlots.push({
          id: slotId,
          exam_id: sesi.ujian_id,
          session_id: j.sesi_id,
          slot_date: sesi.tanggal,
          period_number: j.jam_ke,
          start_time: startTime,
          end_time: endTime,
        });
      }
    }

    const exams: ExamBundle[] = ujianList.map((ex) => {
      const sessions: ExamSession[] = sesiRows
        .filter((s) => s.ujian_id === ex.id)
        .map((s) => ({
          id: s.id,
          exam_id: s.ujian_id,
          name: `Sesi ${s.nomor}`,
          session_date: s.tanggal,
          start_time: s.jam_mulai ? String(s.jam_mulai).slice(0, 5) : "07:30",
          end_time: s.jam_selesai ? String(s.jam_selesai).slice(0, 5) : "11:00",
          sort_order: s.nomor,
          class_ids: (sesiKelasRes.data ?? [])
            .filter((sc) => sc.sesi_id === s.id)
            .map((sc) => sc.kelas_id),
          excluded_proctor_ids: [],
        }));

      const examSessionIds = new Set(sessions.map((s) => s.id));
      const examTimeSlots = allTimeSlots.filter((ts) => ts.exam_id === ex.id);
      const scheduleCells: ExamScheduleCell[] = jadwalRows
        .filter((j) => examSessionIds.has(j.sesi_id))
        .map((j) => {
          const startTime = String(j.jam_mulai ?? "07:30").slice(0, 5);
          const endTime = String(j.jam_selesai ?? "09:00").slice(0, 5);
          const key = `${j.sesi_id}|${j.jam_ke}|${startTime}|${endTime}`;
          return {
            id: j.id,
            exam_id: ex.id,
            time_slot_id: slotKeyToId.get(key) ?? "",
            class_id: j.kelas_id,
            subject_id: j.mapel_id,
            teacher_id: j.guru_id ?? null,
            question_package_id: j.paket_soal_id ?? null,
          };
        });

      const questionPackages: QuestionPackageItem[] = paketRows
        .filter((p) => p.ujian_id === ex.id)
        .map((p) => {
          const subj = subjectById.get(p.mapel_id);
          return {
            id: p.id,
            exam_id: p.ujian_id,
            subject_id: p.mapel_id,
            teacher_id: p.guru_id,
            title: subj ? `Paket ${subj.short_name}` : "Paket Soal",
            status: p.status === "siap" ? "Siap" : "Belum",
            question_count: 0,
          };
        });

      const roomAssignments: ExamRoomAssignment[] = (penugasanRes.data ?? [])
        .filter((ra) => examSessionIds.has(ra.sesi_id))
        .map((ra) => ({
          id: ra.id,
          exam_id: ex.id,
          session_id: ra.sesi_id,
          session_date: ra.tanggal ?? sesiById.get(ra.sesi_id)?.tanggal,
          room_id: ra.ruangan_id,
          proctor_teacher_id: ra.guru_id ?? null,
        }));

      const studentAssignments: ExamStudentAssignment[] = (penempatanRes.data ?? [])
        .filter((sa) => examSessionIds.has(sa.sesi_id))
        .map((sa) => ({
          id: sa.id,
          exam_id: ex.id,
          session_id: sa.sesi_id,
          room_id: sa.ruangan_id,
          student_id: sa.siswa_id,
        }));

      const cards: ExamCard[] = (kartuRes.data ?? [])
        .filter((c) => c.ujian_id === ex.id)
        .map((c) => ({
          id: c.id,
          exam_id: c.ujian_id,
          student_id: c.siswa_id,
          qr_token: c.kode,
          is_active: c.aktif,
          reprint_count: 0,
          issued_at: c.dibuat_at,
          revoked_at: c.dimatikan_at ?? null,
        }));

      const examItem: ExamItem = {
        id: ex.id,
        name: ex.nama,
        start_date: ex.tanggal_mulai,
        end_date: ex.tanggal_selesai,
        status: mapExamStatus(ex.status),
        violation_limit: ex.batas_pelanggaran ?? 3,
        locked_at: null,
        created_at: ex.created_at,
      };

      return {
        exam: {
          ...examItem,
          status: computeAutomaticExamStatus(examItem, sessions),
        },
        sessions,
        timeSlots: examTimeSlots,
        scheduleCells,
        roomAssignments,
        studentAssignments,
        questionPackages,
        cards,
      };
    });

    const nilaiByPengerjaan = new Map(
      (nilaiRes.data ?? []).map((n) => [n.pengerjaan_id, n])
    );
    const verifByPengerjaan = new Map(
      (verifikasiRes.data ?? []).map((v) => [v.pengerjaan_id, v])
    );
    const kehadiranByKey = new Map(
      (kehadiranRes.data ?? []).map((k) => [`${k.sesi_id}|${k.siswa_id}`, k])
    );
    const penempatanByKey = new Map(
      (penempatanRes.data ?? []).map((p) => [`${p.sesi_id}|${p.siswa_id}`, p])
    );

    const attempts: ExamAttempt[] = (pengerjaanRes.data ?? []).map((pg) => {
      const jadwal = jadwalById.get(pg.jadwal_id);
      const sesi = jadwal ? sesiById.get(jadwal.sesi_id) : undefined;
      const paket = jadwal?.paket_soal_id ? paketById.get(jadwal.paket_soal_id) : undefined;
      const key = jadwal ? `${jadwal.sesi_id}|${pg.siswa_id}` : "";
      const hadir = key ? kehadiranByKey.get(key) : undefined;
      const tempat = key ? penempatanByKey.get(key) : undefined;
      const nilai = nilaiByPengerjaan.get(pg.id);
      const verif = verifByPengerjaan.get(pg.id);
      return {
        id: pg.id,
        exam_id: sesi?.ujian_id ?? "",
        session_id: jadwal?.sesi_id ?? "",
        schedule_cell_id: pg.jadwal_id ?? null,
        student_id: pg.siswa_id,
        room_id: hadir?.ruangan_id ?? tempat?.ruangan_id ?? null,
        subject_id: jadwal?.mapel_id ?? "",
        teacher_id: jadwal?.guru_id ?? null,
        attendance_status: mapAttendanceStatus(pg.status),
        entered_at: hadir?.waktu_scan ?? pg.waktu_mulai ?? null,
        submitted_at: pg.waktu_kumpul ?? null,
        verification_status: mapVerificationStatus(verif?.tanda),
        correct_count: nilai?.jumlah_benar ?? 0,
        total_questions: nilai?.jumlah_soal ?? 0,
        score: nilai ? Number(nilai.nilai) : 0,
        is_published: paket?.status_nilai === "diumumkan",
        violation_count: pg.jumlah_pelanggaran ?? 0,
      };
    });

    const attemptById = new Map(attempts.map((a) => [a.id, a]));
    const violations: ExamViolation[] = (pelanggaranRes.data ?? []).map((v) => {
      const att = attemptById.get(v.pengerjaan_id);
      return {
        id: v.id,
        attempt_id: v.pengerjaan_id,
        exam_id: att?.exam_id ?? "",
        student_id: att?.student_id ?? "",
        subject_id: att?.subject_id ?? "",
        violation_type: mapViolationType(v.jenis),
        occurred_at: v.terjadi_at,
        duration_seconds: v.lama_detik ?? 0,
      };
    });

    const unlockRequests: UnlockRequest[] = (bukaKunciRes.data ?? []).map((u) => {
      const att = attemptById.get(u.pengerjaan_id);
      const guru = u.diminta_oleh ? guruByAkunId.get(u.diminta_oleh) : undefined;
      return {
        id: u.id,
        attempt_id: u.pengerjaan_id ?? null,
        exam_id: att?.exam_id ?? "",
        student_id: att?.student_id ?? "",
        proctor_teacher_id: guru?.id ?? null,
        reason_category: mapUnlockReason(u.kendala),
        status: mapUnlockStatus(u.status),
        admin_note: u.catatan ?? "",
        requested_at: u.diminta_at,
        resolved_at: u.diputuskan_at ?? null,
      };
    });

    const akunById = new Map((akunRes.data ?? []).map((a) => [a.id, a]));
    const activityLogs: ActivityLog[] = (riwayatRes.data ?? []).map((row) => {
      const parsed = extractActivityDetail(row.detail);
      const actorAkun = row.pelaku_id ? akunById.get(row.pelaku_id) : undefined;
      const actorGuru = row.pelaku_id ? guruByAkunId.get(row.pelaku_id) : undefined;
      return {
        id: String(row.id),
        occurred_at: row.waktu,
        actor_name:
          parsed.actor_name ??
          actorGuru?.nama ??
          actorAkun?.email ??
          (row.pelaku_peran ? String(row.pelaku_peran) : "Sistem"),
        action_type: row.aksi,
        target_type: parsed.target_type,
        target_id: parsed.target_id,
        detail: parsed.detail,
      };
    });

    let adminProfile: AdminAccountProfile = local.adminProfile;
    if (userRes.user) {
      const { data: akun } = await supabase
        .from("akun")
        .select("id, sekolah_id, email, peran, aktif, created_at")
        .eq("id", userRes.user.id)
        .maybeSingle();
      const linkedGuru = guruByAkunId.get(userRes.user.id);
      const metaName =
        typeof userRes.user.user_metadata?.full_name === "string"
          ? userRes.user.user_metadata.full_name
          : "";
      if (akun) {
        adminProfile = {
          id: akun.id,
          sekolah_id: akun.sekolah_id,
          full_name: metaName || linkedGuru?.nama || akun.email || "Admin Ujian",
          email: akun.email,
          role: akun.peran,
          is_active: akun.aktif,
          created_at: akun.created_at,
          updated_at: userRes.user.updated_at ?? akun.created_at,
        };
      } else {
        adminProfile = {
          id: userRes.user.id,
          sekolah_id: sekolahRes.data?.id,
          full_name: metaName || linkedGuru?.nama || "Admin Ujian",
          email: userRes.user.email || "admin@smk.sch.id",
          role: "admin",
        };
      }
    }

    return {
      source: "supabase",
      schoolSettings,
      classes,
      subjects,
      rooms,
      teachers,
      students,
      exams,
      attempts,
      violations,
      unlockRequests,
      activityLogs,
      adminProfile,
    };
  } catch {
    return local;
  }
}

export async function appendActivityLog(
  workspace: CbtWorkspaceData,
  actionType: string,
  detail: string,
  targetType = "",
  targetId = ""
): Promise<CbtWorkspaceData> {
  const newLog: ActivityLog = {
    id: uid("log"),
    occurred_at: new Date().toISOString(),
    actor_name: workspace.adminProfile.full_name,
    action_type: actionType,
    target_type: targetType,
    target_id: targetId,
    detail,
  };

  if (workspace.source === "supabase") {
    try {
      const supabase = createClient();
      const { data: userRes } = await supabase.auth.getUser();
      const sekolahId = workspace.adminProfile.sekolah_id ?? workspace.schoolSettings.id;
      await supabase.from("riwayat_aktivitas").insert({
        sekolah_id: sekolahId,
        pelaku_id: userRes.user?.id ?? null,
        pelaku_peran: workspace.adminProfile.role,
        aksi: actionType,
        detail: {
          actor_name: newLog.actor_name,
          target_type: targetType,
          target_id: targetId,
          detail,
        },
      });
    } catch {
      // ignore if unauthenticated in demo mode
    }
  }

  const next: CbtWorkspaceData = {
    ...workspace,
    activityLogs: [newLog, ...workspace.activityLogs],
  };
  saveLocalWorkspace(next);
  return next;
}

/**
 * F-023: Randomize student & proctor allocation for a session.
 * - Distributes participating students evenly across selected rooms (fixed across all exam days).
 * - Randomizes proctors separately for each exam date (`dates`), avoiding teachers who teach
 *   classes in that room on that day and avoiding repeating the same room as the previous day.
 */
export function randomizeSessionAllocation(params: {
  examId: string;
  session: ExamSession;
  selectedRoomIds: string[];
  dates?: string[];
  students: StudentItem[];
  teachers: TeacherItem[];
  scheduleCells: ExamScheduleCell[];
  timeSlots: ExamTimeSlot[];
}): {
  roomAssignments: ExamRoomAssignment[];
  studentAssignments: ExamStudentAssignment[];
} {
  const { examId, session, selectedRoomIds, students, teachers, scheduleCells, timeSlots } = params;
  if (selectedRoomIds.length === 0) {
    return { roomAssignments: [], studentAssignments: [] };
  }

  const targetDates =
    params.dates && params.dates.length > 0 ? params.dates : [session.session_date];

  // Filter students belonging to classes in this session and shuffle
  const sessionStudents = students
    .filter((s) => session.class_ids.includes(s.class_id))
    .sort(() => Math.random() - 0.5);

  const studentAssignments: ExamStudentAssignment[] = sessionStudents.map((student, idx) => ({
    id: uid("sa"),
    exam_id: examId,
    session_id: session.id,
    room_id: selectedRoomIds[idx % selectedRoomIds.length],
    student_id: student.id,
  }));

  const eligibleBase = teachers.filter((t) => !session.excluded_proctor_ids.includes(t.id));
  const roomAssignments: ExamRoomAssignment[] = [];
  const roomHistory = new Map<string, Set<string>>();
  const prevDayProctorByRoom = new Map<string, string>();
  const totalAssignedCount = new Map<string, number>();

  for (const dateIso of targetDates) {
    // Teachers teaching classes in this room on THIS specific day
    const daySlotIds = new Set(
      timeSlots
        .filter((ts) => ts.session_id === session.id && ts.slot_date === dateIso)
        .map((ts) => ts.id)
    );
    const classTeacherMap = new Map<string, Set<string>>();
    for (const cell of scheduleCells) {
      if (daySlotIds.has(cell.time_slot_id) && cell.teacher_id) {
        if (!classTeacherMap.has(cell.class_id)) {
          classTeacherMap.set(cell.class_id, new Set());
        }
        classTeacherMap.get(cell.class_id)!.add(cell.teacher_id);
      }
    }

    // Shuffle first for randomness, then sort by fewest total assignments so workload stays balanced
    const orderedTeachers = [...eligibleBase]
      .sort(() => Math.random() - 0.5)
      .sort((a, b) => (totalAssignedCount.get(a.id) ?? 0) - (totalAssignedCount.get(b.id) ?? 0));
    const usedToday = new Set<string>();

    for (const roomId of selectedRoomIds) {
      const classesInRoom = new Set(
        studentAssignments
          .filter((sa) => sa.room_id === roomId)
          .map((sa) => students.find((st) => st.id === sa.student_id)?.class_id)
          .filter((cid): cid is string => Boolean(cid))
      );

      const teachingInRoomToday = new Set<string>();
      classesInRoom.forEach((cid) => {
        classTeacherMap.get(cid)?.forEach((tid) => teachingInRoomToday.add(tid));
      });

      const seenInRoom = roomHistory.get(roomId) ?? new Set<string>();
      const prevProctor = prevDayProctorByRoom.get(roomId);

      // Priority 1: not used today, not teaching in this room today, never assigned to this room before
      const best = orderedTeachers.find(
        (t) =>
          !usedToday.has(t.id) &&
          !teachingInRoomToday.has(t.id) &&
          !seenInRoom.has(t.id)
      );
      // Priority 2: not used today, not teaching in this room today, not yesterday's proctor
      const second = orderedTeachers.find(
        (t) =>
          !usedToday.has(t.id) &&
          !teachingInRoomToday.has(t.id) &&
          t.id !== prevProctor
      );
      // Priority 3: not used today, not teaching in this room today
      const third = orderedTeachers.find(
        (t) => !usedToday.has(t.id) && !teachingInRoomToday.has(t.id)
      );
      // Priority 4: not used today, not yesterday's proctor
      const fourth = orderedTeachers.find(
        (t) => !usedToday.has(t.id) && t.id !== prevProctor
      );
      // Priority 5: any unused teacher today (only if teacher pool is smaller than room count -> null)
      const fallback = orderedTeachers.find((t) => !usedToday.has(t.id));

      const chosen = best ?? second ?? third ?? fourth ?? fallback ?? null;
      if (chosen) {
        usedToday.add(chosen.id);
        prevDayProctorByRoom.set(roomId, chosen.id);
        seenInRoom.add(chosen.id);
        roomHistory.set(roomId, seenInRoom);
        totalAssignedCount.set(chosen.id, (totalAssignedCount.get(chosen.id) ?? 0) + 1);
      }

      roomAssignments.push({
        id: uid("ra"),
        exam_id: examId,
        session_id: session.id,
        session_date: dateIso,
        room_id: roomId,
        proctor_teacher_id: chosen?.id ?? null,
      });
    }
  }

  return { roomAssignments, studentAssignments };
}

export interface AllocationIssue {
  severity: "error" | "warning";
  sessionId: string;
  message: string;
}

/**
 * F-025: Detect double-booked proctors on the same date & overlapping session times,
 * rooms without a proctor, and participating students without a room.
 */
export function detectAllocationIssues(
  bundle: ExamBundle,
  students: StudentItem[],
  rooms: RoomItem[],
  teachers: TeacherItem[]
): AllocationIssue[] {
  const issues: AllocationIssue[] = [];
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  for (const session of bundle.sessions) {
    const sessionRooms = bundle.roomAssignments.filter((ra) => ra.session_id === session.id);
    const sessionStudents = bundle.studentAssignments.filter((sa) => sa.session_id === session.id);

    // 1. Rooms without proctor (per day when session_date is present)
    for (const ra of sessionRooms) {
      if (!ra.proctor_teacher_id) {
        const room = roomMap.get(ra.room_id);
        const daySuffix = ra.session_date ? ` (${ra.session_date})` : "";
        issues.push({
          severity: "error",
          sessionId: session.id,
          message: `Ruangan ${room ? `${room.code} (${room.name})` : ra.room_id}${daySuffix} belum memiliki pengawas.`,
        });
      }
    }

    // 2. Participating students without a room
    const expectedStudents = students.filter((s) => session.class_ids.includes(s.class_id));
    const assignedStudentIds = new Set(sessionStudents.map((sa) => sa.student_id));
    const unassignedCount = expectedStudents.filter((s) => !assignedStudentIds.has(s.id)).length;
    if (unassignedCount > 0) {
      issues.push({
        severity: "error",
        sessionId: session.id,
        message: `${session.name}: ${unassignedCount} siswa peserta belum mendapatkan ruangan.`,
      });
    }

    // 3. Double-booked proctors on the SAME date (different days are allowed & expected!)
    const proctorByDate = new Map<string, Map<string, string[]>>();
    for (const ra of sessionRooms) {
      if (!ra.proctor_teacher_id) continue;
      const dateKey = ra.session_date ?? session.session_date;
      if (!proctorByDate.has(dateKey)) proctorByDate.set(dateKey, new Map());
      const map = proctorByDate.get(dateKey)!;
      const list = map.get(ra.proctor_teacher_id) ?? [];
      list.push(ra.room_id);
      map.set(ra.proctor_teacher_id, list);
    }

    proctorByDate.forEach((teacherRooms, dateKey) => {
      teacherRooms.forEach((assignedRooms, teacherId) => {
        if (assignedRooms.length > 1) {
          const teacher = teacherMap.get(teacherId);
          issues.push({
            severity: "error",
            sessionId: session.id,
            message: `Tanggal ${dateKey}: Pengawas ${teacher?.full_name ?? teacherId} bertugas ganda di ${assignedRooms.length} ruangan.`,
          });
        }
      });
    });
  }

  return issues;
}

function isUuid(value?: string | null): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function mapExamStatusToDb(status: ExamStatus): "draf" | "siap" | "berlangsung" | "selesai" {
  switch (status) {
    case "Siap":
      return "siap";
    case "Berlangsung":
      return "berlangsung";
    case "Selesai":
      return "selesai";
    default:
      return "draf";
  }
}

/**
 * Syncs an ExamBundle to the active Indonesian Supabase tables when running
 * in `supabase` mode with a valid `sekolah_id`. Safely skips non-UUID demo rows.
 */
export async function syncExamBundleToSupabase(
  workspace: CbtWorkspaceData,
  bundle: ExamBundle
): Promise<{ ok: boolean; error?: string }> {
  if (workspace.source !== "supabase") return { ok: true };
  const sekolahId = workspace.adminProfile.sekolah_id ?? workspace.schoolSettings.id;
  if (!isUuid(sekolahId) || !isUuid(bundle.exam.id)) return { ok: true };

  try {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();

    // 1. Upsert ujian
    const { error: exErr } = await supabase.from("ujian").upsert({
      id: bundle.exam.id,
      sekolah_id: sekolahId,
      nama: bundle.exam.name,
      tanggal_mulai: bundle.exam.start_date,
      tanggal_selesai: bundle.exam.end_date,
      status: mapExamStatusToDb(bundle.exam.status),
      batas_pelanggaran: bundle.exam.violation_limit,
      dibuat_oleh: userRes.user?.id ?? null,
    });
    if (exErr) return { ok: false, error: exErr.message };

    // 2. Upsert sesi & replace sesi_kelas
    const validSessions = bundle.sessions.filter((s) => isUuid(s.id));
    if (validSessions.length > 0) {
      const { error: sesErr } = await supabase.from("sesi").upsert(
        validSessions.map((s) => ({
          id: s.id,
          sekolah_id: sekolahId,
          ujian_id: bundle.exam.id,
          tanggal: s.session_date,
          nomor: s.sort_order,
          jam_mulai: s.start_time,
          jam_selesai: s.end_time,
        }))
      );
      if (sesErr) return { ok: false, error: sesErr.message };

      for (const s of validSessions) {
        await supabase.from("sesi_kelas").delete().eq("sesi_id", s.id);
        const classRows = s.class_ids
          .filter(isUuid)
          .map((kelasId) => ({ sesi_id: s.id, kelas_id: kelasId, sekolah_id: sekolahId }));
        if (classRows.length > 0) {
          const { error: scErr } = await supabase.from("sesi_kelas").insert(classRows);
          if (scErr) return { ok: false, error: scErr.message };
        }
      }
    }

    // 3. Replace jadwal per sesi
    const slotById = new Map(bundle.timeSlots.map((ts) => [ts.id, ts]));
    for (const s of validSessions) {
      await supabase.from("jadwal").delete().eq("sesi_id", s.id);
      const cellRows = bundle.scheduleCells
        .filter((c) => {
          const slot = slotById.get(c.time_slot_id);
          return slot && slot.session_id === s.id && isUuid(c.id) && isUuid(c.class_id) && isUuid(c.subject_id);
        })
        .map((c) => {
          const slot = slotById.get(c.time_slot_id)!;
          return {
            id: c.id,
            sekolah_id: sekolahId,
            sesi_id: s.id,
            jam_ke: slot.period_number,
            jam_mulai: slot.start_time,
            jam_selesai: slot.end_time,
            kelas_id: c.class_id,
            mapel_id: c.subject_id,
            guru_id: isUuid(c.teacher_id) ? c.teacher_id : null,
            paket_soal_id: isUuid(c.question_package_id) ? c.question_package_id : null,
          };
        });
      if (cellRows.length > 0) {
        const { error: jdErr } = await supabase.from("jadwal").insert(cellRows);
        if (jdErr) return { ok: false, error: jdErr.message };
      }

      // 4. Replace penempatan siswa per sesi
      await supabase.from("penempatan").delete().eq("sesi_id", s.id);
      const assignRows = bundle.studentAssignments
        .filter((sa) => sa.session_id === s.id && isUuid(sa.id) && isUuid(sa.student_id) && isUuid(sa.room_id))
        .map((sa) => ({
          id: sa.id,
          sekolah_id: sekolahId,
          sesi_id: s.id,
          siswa_id: sa.student_id,
          ruangan_id: sa.room_id,
        }));
      if (assignRows.length > 0) {
        const { error: pnErr } = await supabase.from("penempatan").insert(assignRows);
        if (pnErr) return { ok: false, error: pnErr.message };
      }

      // 5. Replace penugasan_pengawas per sesi (supports different proctor per tanggal)
      await supabase.from("penugasan_pengawas").delete().eq("sesi_id", s.id);
      const proctorRows = bundle.roomAssignments
        .filter(
          (ra) =>
            ra.session_id === s.id &&
            isUuid(ra.id) &&
            isUuid(ra.room_id) &&
            isUuid(ra.proctor_teacher_id)
        )
        .map((ra) => ({
          id: ra.id,
          sekolah_id: sekolahId,
          sesi_id: s.id,
          tanggal: ra.session_date ?? s.session_date,
          ruangan_id: ra.room_id,
          guru_id: ra.proctor_teacher_id!,
        }));
      if (proctorRows.length > 0) {
        const { error: pgErr } = await supabase.from("penugasan_pengawas").insert(proctorRows);
        if (pgErr) return { ok: false, error: pgErr.message };
      }
    }

    // 6. Upsert kartu_ujian
    const cardRows = bundle.cards
      .filter((c) => isUuid(c.id) && isUuid(c.student_id))
      .map((c) => ({
        id: c.id,
        sekolah_id: sekolahId,
        ujian_id: bundle.exam.id,
        siswa_id: c.student_id,
        kode: c.qr_token,
        aktif: c.is_active,
        dibuat_at: c.issued_at,
        dimatikan_at: c.revoked_at,
      }));
    if (cardRows.length > 0) {
      const { error: kErr } = await supabase.from("kartu_ujian").upsert(cardRows);
      if (kErr) return { ok: false, error: kErr.message };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Gagal menyimpan ke Supabase." };
  }
}

export async function deleteExamFromSupabase(
  workspace: CbtWorkspaceData,
  examId: string
): Promise<{ ok: boolean; error?: string }> {
  if (workspace.source !== "supabase" || !isUuid(examId)) return { ok: true };
  try {
    const supabase = createClient();
    const { error } = await supabase.from("ujian").delete().eq("id", examId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Gagal menghapus dari Supabase." };
  }
}

export { uid };
