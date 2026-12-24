export type ExamStatus = "Draf" | "Siap" | "Berlangsung" | "Selesai";

export type QuestionPackageStatus = "Belum" | "Siap";

export type AttendanceStatus =
  | "Belum masuk"
  | "Hadir"
  | "Mengerjakan"
  | "Terkunci"
  | "Terputus"
  | "Menunggu scan"
  | "Selesai";

export type VerificationStatus = "Normal" | "Tanpa verif" | "Verif admin";

export type UnlockStatus = "Menunggu" | "Dibuka" | "Ditolak";

export interface SchoolSettings {
  id: string;
  school_name: string;
  logo_url: string | null;
  address: string;
  academic_year: string;
  city?: string;
  principal_name?: string;
  principal_nip?: string;
  principal_signature_url?: string | null;
  updated_at: string;
}

export interface ClassItem {
  id: string;
  name: string;
  grade_level: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  short_name: string;
}

export interface RoomItem {
  id: string;
  code: string;
  name: string;
}

export interface TeacherItem {
  id: string;
  nip: string;
  full_name: string;
  subject_ids: string[];
}

export interface StudentItem {
  id: string;
  nis: string;
  full_name: string;
  class_id: string;
  photo_url?: string | null;
}

export interface QuestionPackageItem {
  id: string;
  exam_id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  status: QuestionPackageStatus;
  question_count: number;
}

export interface ExamSession {
  id: string;
  exam_id: string;
  name: string;
  session_date: string; // YYYY-MM-DD
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  sort_order: number;
  class_ids: string[];
  excluded_proctor_ids: string[];
}

export interface ExamTimeSlot {
  id: string;
  exam_id: string;
  session_id: string;
  slot_date: string; // YYYY-MM-DD
  period_number: number;
  start_time: string; // HH:MM
  end_time: string; // HH:MM
}

export interface ExamScheduleCell {
  id: string;
  exam_id: string;
  time_slot_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string | null;
  question_package_id: string | null;
}

export interface ExamRoomAssignment {
  id: string;
  exam_id: string;
  session_id: string;
  session_date?: string; // YYYY-MM-DD (memungkinkan pengawas diacak berbeda tiap hari)
  room_id: string;
  proctor_teacher_id: string | null;
}

export interface ExamStudentAssignment {
  id: string;
  exam_id: string;
  session_id: string;
  room_id: string;
  student_id: string;
}

export interface ExamCard {
  id: string;
  exam_id: string;
  student_id: string;
  qr_token: string;
  is_active: boolean;
  reprint_count: number;
  issued_at: string;
  revoked_at: string | null;
}

export interface ExamItem {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: ExamStatus;
  violation_limit: number;
  locked_at: string | null;
  created_at: string;
}

export interface ExamBundle {
  exam: ExamItem;
  sessions: ExamSession[];
  timeSlots: ExamTimeSlot[];
  scheduleCells: ExamScheduleCell[];
  roomAssignments: ExamRoomAssignment[];
  studentAssignments: ExamStudentAssignment[];
  questionPackages: QuestionPackageItem[];
  cards: ExamCard[];
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  session_id: string;
  schedule_cell_id: string | null;
  student_id: string;
  room_id: string | null;
  subject_id: string;
  teacher_id: string | null;
  attendance_status: AttendanceStatus;
  entered_at: string | null;
  submitted_at: string | null;
  verification_status: VerificationStatus;
  correct_count: number;
  total_questions: number;
  score: number;
  is_published: boolean;
  violation_count: number;
}

export interface ExamViolation {
  id: string;
  attempt_id: string;
  exam_id: string;
  student_id: string;
  subject_id: string;
  violation_type: string;
  occurred_at: string;
  duration_seconds: number;
}

export interface UnlockRequest {
  id: string;
  attempt_id: string | null;
  exam_id: string;
  student_id: string;
  proctor_teacher_id: string | null;
  reason_category: string;
  status: UnlockStatus;
  admin_note: string;
  requested_at: string;
  resolved_at: string | null;
}

export interface ActivityLog {
  id: string;
  occurred_at: string;
  actor_name: string;
  action_type: string;
  target_type: string;
  target_id: string;
  detail: string;
}

export interface AdminAccountProfile {
  id: string;
  sekolah_id?: string;
  full_name: string;
  email: string;
  role: "admin" | "guru" | "siswa";
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}
