import { createClient } from "@/lib/supabase/client";
import type {
  ActivityLog,
  AdminAccountProfile,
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
  return `qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function computeAutomaticExamStatus(
  exam: ExamItem,
  sessions: ExamSession[],
  now = new Date()
): ExamStatus {
  if (exam.status === "Draf") return "Draf";
  if (sessions.length === 0) return exam.status;

  const starts = sessions.map((s) => new Date(`${s.session_date}T${s.start_time}:00`).getTime());
  const ends = sessions.map((s) => new Date(`${s.session_date}T${s.end_time}:00`).getTime());
  const firstStart = Math.min(...starts);
  const lastEnd = Math.max(...ends);
  const nowMs = now.getTime();

  if (nowMs >= lastEnd) return "Selesai";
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

/**
 * Loads workspace data from Supabase when tables & auth session are available,
 * falling back gracefully to local demo state if the migration hasn't been pushed yet.
 */
export async function fetchWorkspaceData(): Promise<CbtWorkspaceData> {
  const local = loadLocalWorkspace();
  try {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();
    const [
      settingsRes,
      classesRes,
      subjectsRes,
      roomsRes,
      teachersRes,
      teacherSubjectsRes,
      studentsRes,
      examsRes,
    ] = await Promise.all([
      supabase.from("school_settings").select("*").limit(1).maybeSingle(),
      supabase.from("classes").select("*").order("name"),
      supabase.from("subjects").select("*").order("short_name"),
      supabase.from("rooms").select("*").order("code"),
      supabase.from("teachers").select("*").order("full_name"),
      supabase.from("teacher_subjects").select("*"),
      supabase.from("students").select("*").order("full_name"),
      supabase.from("exams").select("*").order("created_at", { ascending: false }),
    ]);

    if (examsRes.error || classesRes.error) {
      return local;
    }

    const [
      sessionsRes,
      sessionClassesRes,
      excludedProctorsRes,
      timeSlotsRes,
      packagesRes,
      cellsRes,
      roomAssignRes,
      studentAssignRes,
      cardsRes,
      attemptsRes,
      violationsRes,
      unlocksRes,
      logsRes,
    ] = await Promise.all([
      supabase.from("exam_sessions").select("*").order("sort_order"),
      supabase.from("exam_session_classes").select("*"),
      supabase.from("exam_excluded_proctors").select("*"),
      supabase.from("exam_time_slots").select("*").order("slot_date").order("period_number"),
      supabase.from("question_packages").select("*"),
      supabase.from("exam_schedule_cells").select("*"),
      supabase.from("exam_room_assignments").select("*"),
      supabase.from("exam_student_assignments").select("*"),
      supabase.from("exam_cards").select("*"),
      supabase.from("exam_student_attempts").select("*"),
      supabase.from("exam_violations").select("*"),
      supabase.from("unlock_requests").select("*"),
      supabase.from("activity_logs").select("*").order("occurred_at", { ascending: false }).limit(200),
    ]);

    const teachers: TeacherItem[] = (teachersRes.data ?? []).map((t) => ({
      id: t.id,
      nip: t.nip ?? "",
      full_name: t.full_name,
      subject_ids: (teacherSubjectsRes.data ?? [])
        .filter((ts) => ts.teacher_id === t.id)
        .map((ts) => ts.subject_id),
    }));

    const examList = examsRes.data ?? [];
    if (examList.length === 0 && (classesRes.data ?? []).length === 0) {
      return local;
    }

    const exams: ExamBundle[] = examList.map((ex) => {
      const sessions: ExamSession[] = (sessionsRes.data ?? [])
        .filter((s) => s.exam_id === ex.id)
        .map((s) => ({
          id: s.id,
          exam_id: s.exam_id,
          name: s.name,
          session_date: s.session_date,
          start_time: String(s.start_time).slice(0, 5),
          end_time: String(s.end_time).slice(0, 5),
          sort_order: s.sort_order,
          class_ids: (sessionClassesRes.data ?? [])
            .filter((sc) => sc.session_id === s.id)
            .map((sc) => sc.class_id),
          excluded_proctor_ids: (excludedProctorsRes.data ?? [])
            .filter((ep) => ep.session_id === s.id)
            .map((ep) => ep.teacher_id),
        }));

      return {
        exam: {
          ...ex,
          status: computeAutomaticExamStatus(ex, sessions),
        },
        sessions,
        timeSlots: (timeSlotsRes.data ?? [])
          .filter((ts) => ts.exam_id === ex.id)
          .map((ts) => ({
            ...ts,
            start_time: String(ts.start_time).slice(0, 5),
            end_time: String(ts.end_time).slice(0, 5),
          })),
        questionPackages: (packagesRes.data ?? []).filter((p) => p.exam_id === ex.id),
        scheduleCells: (cellsRes.data ?? []).filter((c) => c.exam_id === ex.id),
        roomAssignments: (roomAssignRes.data ?? []).filter((r) => r.exam_id === ex.id),
        studentAssignments: (studentAssignRes.data ?? []).filter((s) => s.exam_id === ex.id),
        cards: (cardsRes.data ?? []).filter((c) => c.exam_id === ex.id),
      };
    });

    const cellById = new Map((cellsRes.data ?? []).map((c) => [c.id, c]));
    const attempts: ExamAttempt[] = (attemptsRes.data ?? []).map((a) => {
      const cell = a.schedule_cell_id ? cellById.get(a.schedule_cell_id) : undefined;
      return {
        ...a,
        subject_id: cell?.subject_id ?? "",
        teacher_id: cell?.teacher_id ?? null,
      };
    });

    const attemptById = new Map(attempts.map((a) => [a.id, a]));
    const violations: ExamViolation[] = (violationsRes.data ?? []).map((v) => ({
      ...v,
      subject_id: attemptById.get(v.attempt_id)?.subject_id ?? "",
    }));

    let adminProfile: AdminAccountProfile = local.adminProfile;
    if (userRes.user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userRes.user.id)
        .maybeSingle();
      if (prof) {
        adminProfile = {
          id: prof.id,
          full_name: prof.full_name,
          email: prof.email,
          role: prof.role,
          is_active: prof.is_active,
          created_at: prof.created_at,
          updated_at: prof.updated_at,
        };
      } else {
        adminProfile = {
          id: userRes.user.id,
          full_name: (userRes.user.user_metadata?.full_name as string) || "Admin Ujian",
          email: userRes.user.email || "admin@smk.sch.id",
          role: "admin",
        };
      }
    }

    return {
      source: "supabase",
      schoolSettings: settingsRes.data ?? local.schoolSettings,
      classes: classesRes.data ?? [],
      subjects: subjectsRes.data ?? [],
      rooms: roomsRes.data ?? [],
      teachers,
      students: studentsRes.data ?? [],
      exams,
      attempts,
      violations,
      unlockRequests: unlocksRes.data ?? [],
      activityLogs: logsRes.data ?? [],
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
      await supabase.from("activity_logs").insert({
        actor_id: userRes.user?.id ?? null,
        actor_name: newLog.actor_name,
        action_type: actionType,
        target_type: targetType,
        target_id: targetId,
        detail,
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
 * - Distributes participating students evenly across selected rooms.
 * - Picks proctors from teachers excluding `excluded_proctor_ids`,
 *   preferring teachers who do NOT teach any scheduled subject for classes in that room.
 */
export function randomizeSessionAllocation(params: {
  examId: string;
  session: ExamSession;
  selectedRoomIds: string[];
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

  // Determine which teachers teach classes in this session's time slots
  const sessionSlotIds = new Set(timeSlots.filter((ts) => ts.session_id === session.id).map((ts) => ts.id));
  const classTeacherMap = new Map<string, Set<string>>();
  for (const cell of scheduleCells) {
    if (sessionSlotIds.has(cell.time_slot_id) && cell.teacher_id) {
      if (!classTeacherMap.has(cell.class_id)) {
        classTeacherMap.set(cell.class_id, new Set());
      }
      classTeacherMap.get(cell.class_id)!.add(cell.teacher_id);
    }
  }

  const eligibleTeachers = teachers
    .filter((t) => !session.excluded_proctor_ids.includes(t.id))
    .sort(() => Math.random() - 0.5);

  const usedProctors = new Set<string>();
  const roomAssignments: ExamRoomAssignment[] = selectedRoomIds.map((roomId) => {
    const classesInRoom = new Set(
      studentAssignments
        .filter((sa) => sa.room_id === roomId)
        .map((sa) => students.find((st) => st.id === sa.student_id)?.class_id)
        .filter((cid): cid is string => Boolean(cid))
    );

    const teachingTeachersInRoom = new Set<string>();
    classesInRoom.forEach((cid) => {
      classTeacherMap.get(cid)?.forEach((tid) => teachingTeachersInRoom.add(tid));
    });

    // Prefer unused teacher who does not teach any class in this room
    const preferred = eligibleTeachers.find(
      (t) => !usedProctors.has(t.id) && !teachingTeachersInRoom.has(t.id)
    );
    const fallback = eligibleTeachers.find((t) => !usedProctors.has(t.id));
    const chosen = preferred ?? fallback ?? null;
    if (chosen) usedProctors.add(chosen.id);

    return {
      id: uid("ra"),
      exam_id: examId,
      session_id: session.id,
      room_id: roomId,
      proctor_teacher_id: chosen?.id ?? null,
    };
  });

  return { roomAssignments, studentAssignments };
}

export interface AllocationIssue {
  severity: "error" | "warning";
  sessionId: string;
  message: string;
}

/**
 * F-025: Detect double-booked proctors on overlapping session times,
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

    // 1. Rooms without proctor
    for (const ra of sessionRooms) {
      if (!ra.proctor_teacher_id) {
        const room = roomMap.get(ra.room_id);
        issues.push({
          severity: "error",
          sessionId: session.id,
          message: `${session.name}: Ruangan ${room ? `${room.code} (${room.name})` : ra.room_id} belum memiliki pengawas.`,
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

    // 3. Double-booked proctors within the same session or overlapping sessions on the same date
    const overlappingSessions = bundle.sessions.filter(
      (other) =>
        other.session_date === session.session_date &&
        other.start_time < session.end_time &&
        session.start_time < other.end_time
    );

    const proctorRooms = new Map<string, string[]>();
    for (const ov of overlappingSessions) {
      for (const ra of bundle.roomAssignments.filter((r) => r.session_id === ov.id)) {
        if (ra.proctor_teacher_id) {
          const list = proctorRooms.get(ra.proctor_teacher_id) ?? [];
          list.push(ra.room_id);
          proctorRooms.set(ra.proctor_teacher_id, list);
        }
      }
    }

    proctorRooms.forEach((assignedRooms, teacherId) => {
      if (assignedRooms.length > 1) {
        const teacher = teacherMap.get(teacherId);
        issues.push({
          severity: "error",
          sessionId: session.id,
          message: `${session.name}: Pengawas ${teacher?.full_name ?? teacherId} bertugas ganda di ${assignedRooms.length} ruangan pada jam bentrok.`,
        });
      }
    });
  }

  return issues;
}

export { uid };
