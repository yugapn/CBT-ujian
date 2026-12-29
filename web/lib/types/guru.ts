import type {
  AttendanceStatus,
  ClassItem,
  ExamStatus,
  QuestionPackageStatus,
  RoomItem,
  SchoolSettings,
  StudentItem,
  SubjectItem,
  VerificationStatus,
} from "@/lib/types/cbt";

export type OptionLabel = "A" | "B" | "C" | "D" | "E";
export type ScorePublishStatus = "Ditahan" | "Diumumkan";
export type KisiStatus = "Draf" | "Terbit";
export type DifficultyLevel = "Mudah" | "Sedang" | "Sukar";

export interface GuruProfileData {
  id: string; // guru.id
  akunId: string | null;
  nip: string;
  fullName: string;
  email: string;
  initials: string;
  roleLabel: string;
  subjects: SubjectItem[];
  mustChangePassword?: boolean;
}

export interface GuruQuestionOption {
  id: string;
  soalId: string;
  label: OptionLabel;
  teks: string;
  gambarUrl: string | null;
}

export interface GuruQuestionItem {
  id: string;
  paketId: string;
  nomor: number;
  teks: string;
  gambarUrl: string | null;
  materi: string;
  indikator: string;
  options: GuruQuestionOption[];
  correctOptionLabel: OptionLabel;
  correctOptionId: string;
  createdAt: string;
}

export interface GuruKeyChangeHistory {
  id: string;
  soalId: string;
  paketId: string;
  questionNumber: number;
  questionExcerpt: string;
  oldOptionId: string | null;
  newOptionId: string | null;
  oldLabel: OptionLabel | "-";
  newLabel: OptionLabel | "-";
  changedByName: string;
  changedAt: string;
}

export interface GuruScheduleCellInfo {
  id: string; // jadwal.id
  examId: string;
  sessionId: string;
  sessionNumber: number;
  date: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectShort: string;
  teacherId: string;
  paketSoalId: string | null;
}

export interface GuruProctorAssignment {
  id: string;
  examId: string;
  examName: string;
  examStatus: ExamStatus;
  sessionId: string;
  sessionNumber: number;
  date: string;
  startTime: string;
  endTime: string;
  roomId: string;
  roomCode: string;
  roomName: string;
}

export interface GuruQuestionPackage {
  id: string;
  examId: string;
  examName: string;
  examStatus: ExamStatus;
  examStartDate: string;
  examEndDate: string;
  subjectId: string;
  subjectName: string;
  subjectShort: string;
  teacherId: string;
  status: QuestionPackageStatus;
  scoreStatus: ScorePublishStatus;
  publishedAt: string | null;
  publishedBy: string | null;
  linkedClassIds: string[];
  availableClassIds: string[];
}

export interface GuruKisiRow {
  id: string;
  kisiId: string;
  nomor: number;
  materi: string;
  indikator: string;
  jumlahSoal: number;
}

export interface GuruKisiKisi {
  id: string;
  paketId: string;
  status: KisiStatus;
  dibuatAt: string;
  diterbitkanAt: string | null;
  rows: GuruKisiRow[];
}

export interface GuruStudentAnswer {
  pengerjaanId: string;
  soalId: string;
  opsiId: string | null;
  ragu: boolean;
}

export interface GuruStudentScoreRow {
  pengerjaanId: string;
  examId: string;
  paketId: string;
  jadwalId: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  classId: string;
  className: string;
  subjectId: string;
  attendanceStatus: AttendanceStatus;
  verificationStatus: VerificationStatus;
  correctCount: number;
  totalQuestions: number;
  score: number;
  calculatedAt: string | null;
}

export interface KeyFixImpactRow {
  pengerjaanId: string;
  studentName: string;
  studentNis: string;
  className: string;
  oldScore: number;
  newScore: number;
  oldCorrect: number;
  newCorrect: number;
  delta: number;
}

export interface QuestionAnalysisRow {
  soalId: string;
  nomor: number;
  shortText: string;
  correctLabel: OptionLabel;
  totalRespondents: number;
  correctPercent: number;
  optionPercents: Record<OptionLabel, number>;
  unansweredPercent: number;
  difficulty: DifficultyLevel;
  isLowAccuracy: boolean;
}

export interface GuruWorkspaceData {
  source: "supabase" | "demo";
  sekolahId: string;
  schoolSettings: SchoolSettings;
  teacher: GuruProfileData;
  classes: ClassItem[];
  subjects: SubjectItem[];
  rooms: RoomItem[];
  students: StudentItem[];
  packages: GuruQuestionPackage[];
  scheduleCells: GuruScheduleCellInfo[];
  proctorAssignments: GuruProctorAssignment[];
  questions: GuruQuestionItem[];
  kisiList: GuruKisiKisi[];
  keyHistory: GuruKeyChangeHistory[];
  scoreRows: GuruStudentScoreRow[];
  studentAnswers: GuruStudentAnswer[];
}
