import { createClient } from "@/lib/supabase/client";
import { GURU_DEMO_ACCOUNTS } from "@/lib/guru-data";
import { computeAutomaticExamStatus, loadLocalWorkspace } from "@/lib/supabase/cbt-service";
import type {
  AttendanceStatus,
  ClassItem,
  ExamStatus,
  RoomItem,
  SchoolSettings,
  StudentItem,
  SubjectItem,
  VerificationStatus,
} from "@/lib/types/cbt";
import type {
  DifficultyLevel,
  GuruKeyChangeHistory,
  GuruKisiKisi,
  GuruKisiRow,
  GuruProctorAssignment,
  GuruProfileData,
  GuruQuestionItem,
  GuruQuestionOption,
  GuruQuestionPackage,
  GuruScheduleCellInfo,
  GuruStudentAnswer,
  GuruStudentScoreRow,
  GuruWorkspaceData,
  KeyFixImpactRow,
  OptionLabel,
  QuestionAnalysisRow,
} from "@/lib/types/guru";

const GURU_WORKSPACE_KEY = "saksiujian_guru_workspace_v1";
const OPTION_LABELS: OptionLabel[] = ["A", "B", "C", "D", "E"];

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function isUuid(value?: string | null): value is string {
  return Boolean(
    value &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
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

function buildQuestion(params: {
  id: string;
  paketId: string;
  nomor: number;
  teks: string;
  materi: string;
  indikator: string;
  options: [string, string, string, string, string];
  correct: OptionLabel;
  gambarUrl?: string | null;
}): GuruQuestionItem {
  const opts: GuruQuestionOption[] = OPTION_LABELS.map((label, idx) => ({
    id: `${params.id}-opt-${label}`,
    soalId: params.id,
    label,
    teks: params.options[idx] ?? "",
    gambarUrl: null,
  }));
  const correctOpt = opts.find((o) => o.label === params.correct) ?? opts[0];
  return {
    id: params.id,
    paketId: params.paketId,
    nomor: params.nomor,
    teks: params.teks,
    gambarUrl: params.gambarUrl ?? null,
    materi: params.materi,
    indikator: params.indikator,
    options: opts,
    correctOptionLabel: params.correct,
    correctOptionId: correctOpt.id,
    createdAt: "2026-10-05T08:00:00Z",
  };
}

export function groupQuestionsToKisiRows(
  kisiId: string,
  questions: GuruQuestionItem[]
): GuruKisiRow[] {
  const map = new Map<string, { materi: string; indikator: string; count: number }>();
  for (const q of questions) {
    const materi = q.materi.trim();
    const indikator = q.indikator.trim();
    if (!materi || !indikator) continue;
    const key = `${materi.toLowerCase()}|||${indikator.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(key, { materi, indikator, count: 1 });
    }
  }
  return Array.from(map.values()).map((item, idx) => ({
    id: `${kisiId}-row-${idx + 1}`,
    kisiId,
    nomor: idx + 1,
    materi: item.materi,
    indikator: item.indikator,
    jumlahSoal: item.count,
  }));
}

export function computePackageScoresLocal(
  paketId: string,
  questions: GuruQuestionItem[],
  scoreRows: GuruStudentScoreRow[],
  studentAnswers: GuruStudentAnswer[]
): GuruStudentScoreRow[] {
  const totalQuestions = questions.length;
  const keyMap = new Map(questions.map((q) => [q.id, q.correctOptionId]));
  const answerByAttempt = new Map<string, Map<string, string | null>>();

  for (const ans of studentAnswers) {
    if (!answerByAttempt.has(ans.pengerjaanId)) {
      answerByAttempt.set(ans.pengerjaanId, new Map());
    }
    answerByAttempt.get(ans.pengerjaanId)!.set(ans.soalId, ans.opsiId);
  }

  const nowIso = new Date().toISOString();

  return scoreRows.map((row) => {
    if (row.paketId !== paketId) return row;
    const ansMap = answerByAttempt.get(row.pengerjaanId) ?? new Map<string, string | null>();
    let correctCount = 0;
    for (const q of questions) {
      const chosen = ansMap.get(q.id);
      if (chosen && chosen === keyMap.get(q.id)) {
        correctCount += 1;
      }
    }
    const score =
      totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 10000) / 100
        : 0;
    return {
      ...row,
      correctCount,
      totalQuestions,
      score,
      calculatedAt: nowIso,
    };
  });
}

export function previewAnswerKeyChangeImpact(params: {
  paketId: string;
  soalId: string;
  newOptionLabel: OptionLabel;
  questions: GuruQuestionItem[];
  scoreRows: GuruStudentScoreRow[];
  studentAnswers: GuruStudentAnswer[];
}): KeyFixImpactRow[] {
  const { paketId, soalId, newOptionLabel, questions, scoreRows, studentAnswers } = params;
  const targetQ = questions.find((q) => q.id === soalId);
  if (!targetQ) return [];
  const newOpt = targetQ.options.find((o) => o.label === newOptionLabel);
  if (!newOpt) return [];

  const updatedQuestions = questions.map((q) =>
    q.id === soalId
      ? { ...q, correctOptionLabel: newOptionLabel, correctOptionId: newOpt.id }
      : q
  );
  const pkgQuestions = updatedQuestions.filter((q) => q.paketId === paketId);
  const recalculated = computePackageScoresLocal(
    paketId,
    pkgQuestions,
    scoreRows,
    studentAnswers
  );

  const oldMap = new Map(scoreRows.map((r) => [r.pengerjaanId, r]));
  const impacts: KeyFixImpactRow[] = [];

  for (const nextRow of recalculated) {
    if (nextRow.paketId !== paketId) continue;
    const prevRow = oldMap.get(nextRow.pengerjaanId);
    if (!prevRow) continue;
    if (prevRow.score !== nextRow.score || prevRow.correctCount !== nextRow.correctCount) {
      impacts.push({
        pengerjaanId: nextRow.pengerjaanId,
        studentName: nextRow.studentName,
        studentNis: nextRow.studentNis,
        className: nextRow.className,
        oldScore: prevRow.score,
        newScore: nextRow.score,
        oldCorrect: prevRow.correctCount,
        newCorrect: nextRow.correctCount,
        delta: Math.round((nextRow.score - prevRow.score) * 100) / 100,
      });
    }
  }
  return impacts;
}

export function computeQuestionAnalysis(params: {
  paketId: string;
  questions: GuruQuestionItem[];
  scoreRows: GuruStudentScoreRow[];
  studentAnswers: GuruStudentAnswer[];
}): QuestionAnalysisRow[] {
  const { paketId, questions, scoreRows, studentAnswers } = params;
  const pkgQuestions = questions
    .filter((q) => q.paketId === paketId)
    .sort((a, b) => a.nomor - b.nomor);
  const pkgAttempts = scoreRows.filter(
    (r) => r.paketId === paketId && r.attendanceStatus !== "Belum masuk"
  );
  const totalRespondents = pkgAttempts.length;
  const attemptIds = new Set(pkgAttempts.map((a) => a.pengerjaanId));

  return pkgQuestions.map((q) => {
    const counts: Record<OptionLabel, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    let answeredCount = 0;
    let correctCount = 0;
    const optLabelById = new Map(q.options.map((o) => [o.id, o.label]));

    for (const ans of studentAnswers) {
      if (ans.soalId !== q.id || !attemptIds.has(ans.pengerjaanId)) continue;
      if (!ans.opsiId) continue;
      const lbl = optLabelById.get(ans.opsiId);
      if (!lbl) continue;
      counts[lbl] += 1;
      answeredCount += 1;
      if (ans.opsiId === q.correctOptionId) {
        correctCount += 1;
      }
    }

    const unansweredCount = Math.max(0, totalRespondents - answeredCount);
    const pct = (n: number) =>
      totalRespondents > 0 ? Math.round((n / totalRespondents) * 1000) / 10 : 0;

    const correctPercent = pct(correctCount);
    const difficulty: DifficultyLevel =
      correctPercent >= 70 ? "Mudah" : correctPercent >= 30 ? "Sedang" : "Sukar";

    return {
      soalId: q.id,
      nomor: q.nomor,
      shortText: q.teks.length > 90 ? `${q.teks.slice(0, 87)}...` : q.teks,
      correctLabel: q.correctOptionLabel,
      totalRespondents,
      correctPercent,
      optionPercents: {
        A: pct(counts.A),
        B: pct(counts.B),
        C: pct(counts.C),
        D: pct(counts.D),
        E: pct(counts.E),
      },
      unansweredPercent: pct(unansweredCount),
      difficulty,
      isLowAccuracy: totalRespondents > 0 && correctPercent < 25,
    };
  });
}

function createInitialGuruDemoData(accountId: "guru-2" | "guru-1"): GuruWorkspaceData {
  const adminWorkspace = loadLocalWorkspace();
  const demoAcc =
    GURU_DEMO_ACCOUNTS.find((a) => a.id === accountId) ?? GURU_DEMO_ACCOUNTS[0];

  const classes: ClassItem[] = adminWorkspace.classes;
  const subjects: SubjectItem[] = adminWorkspace.subjects;
  const rooms: RoomItem[] = adminWorkspace.rooms;
  const students: StudentItem[] = adminWorkspace.students;

  const teacherSubjects = subjects.filter((s) =>
    demoAcc.subjects.includes(s.short_name)
  );
  const teacher: GuruProfileData = {
    id: demoAcc.id === "guru-2" ? "tch-1" : "tch-2",
    akunId: demoAcc.id,
    nip: demoAcc.id === "guru-2" ? "198501012010011001" : "198803152012012002",
    fullName: demoAcc.name,
    email: demoAcc.email,
    initials: demoAcc.initials,
    roleLabel: demoAcc.roleLabel,
    subjects: teacherSubjects.length > 0 ? teacherSubjects : [subjects[0]],
  };

  // Packages
  const packages: GuruQuestionPackage[] = [
    {
      id: "pkg-pabp-asaj",
      examId: "exm-1",
      examName: "ASAJ Genap 2026",
      examStatus: "Siap",
      examStartDate: "2026-12-28",
      examEndDate: "2026-12-30",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      status: "Siap",
      scoreStatus: "Ditahan",
      publishedAt: null,
      publishedBy: null,
      linkedClassIds: ["cls-1", "cls-2"],
      availableClassIds: ["cls-1", "cls-2"],
    },
    {
      id: "pkg-pabp-asts",
      examId: "exm-2",
      examName: "ASTS Ganjil 2026",
      examStatus: "Selesai",
      examStartDate: "2026-10-12",
      examEndDate: "2026-10-14",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      status: "Siap",
      scoreStatus: "Ditahan",
      publishedAt: null,
      publishedBy: null,
      linkedClassIds: ["cls-1"],
      availableClassIds: ["cls-1", "cls-2"],
    },
    ...(teacherSubjects.some((s) => s.id === "sub-2")
      ? [
          {
            id: "pkg-dpk-asaj",
            examId: "exm-1",
            examName: "ASAJ Genap 2026",
            examStatus: "Siap" as ExamStatus,
            examStartDate: "2026-12-28",
            examEndDate: "2026-12-30",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            status: "Belum" as const,
            scoreStatus: "Ditahan" as const,
            publishedAt: null,
            publishedBy: null,
            linkedClassIds: ["cls-1"],
            availableClassIds: ["cls-1", "cls-2"],
          },
          {
            id: "pkg-dpk-ukk",
            examId: "exm-3",
            examName: "Try Out UKK 2027",
            examStatus: "Draf" as ExamStatus,
            examStartDate: "2027-02-02",
            examEndDate: "2027-02-04",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            status: "Belum" as const,
            scoreStatus: "Ditahan" as const,
            publishedAt: null,
            publishedBy: null,
            linkedClassIds: ["cls-3"],
            availableClassIds: ["cls-3", "cls-4"],
          },
        ]
      : []),
  ];

  // Schedule cells (teaching assignments for F-034, F-035, F-050)
  const scheduleCells: GuruScheduleCellInfo[] = [
    {
      id: "gcel-1",
      examId: "exm-1",
      sessionId: "ses-1",
      sessionNumber: 1,
      date: "2026-12-28",
      periodNumber: 1,
      startTime: "07:30",
      endTime: "09:00",
      classId: "cls-1",
      className: "X RPL 1",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      paketSoalId: "pkg-pabp-asaj",
    },
    {
      id: "gcel-2",
      examId: "exm-1",
      sessionId: "ses-1",
      sessionNumber: 1,
      date: "2026-12-28",
      periodNumber: 1,
      startTime: "07:30",
      endTime: "09:00",
      classId: "cls-2",
      className: "X TKJ 1",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      paketSoalId: "pkg-pabp-asaj",
    },
    {
      id: "gcel-3",
      examId: "exm-2",
      sessionId: "ses-21",
      sessionNumber: 1,
      date: "2026-10-12",
      periodNumber: 1,
      startTime: "07:30",
      endTime: "09:00",
      classId: "cls-1",
      className: "X RPL 1",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      paketSoalId: "pkg-pabp-asts",
    },
    {
      id: "gcel-4",
      examId: "exm-2",
      sessionId: "ses-21",
      sessionNumber: 1,
      date: "2026-10-12",
      periodNumber: 1,
      startTime: "07:30",
      endTime: "09:00",
      classId: "cls-2",
      className: "X TKJ 1",
      subjectId: "sub-1",
      subjectName: "Pendidikan Agama & Budi Pekerti",
      subjectShort: "PABP",
      teacherId: teacher.id,
      paketSoalId: null,
    },
    ...(teacherSubjects.some((s) => s.id === "sub-2")
      ? [
          {
            id: "gcel-5",
            examId: "exm-1",
            sessionId: "ses-1",
            sessionNumber: 1,
            date: "2026-12-28",
            periodNumber: 2,
            startTime: "09:30",
            endTime: "11:00",
            classId: "cls-1",
            className: "X RPL 1",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            paketSoalId: "pkg-dpk-asaj",
          },
          {
            id: "gcel-6",
            examId: "exm-1",
            sessionId: "ses-1",
            sessionNumber: 1,
            date: "2026-12-28",
            periodNumber: 2,
            startTime: "09:30",
            endTime: "11:00",
            classId: "cls-2",
            className: "X TKJ 1",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            paketSoalId: null,
          },
          {
            id: "gcel-7",
            examId: "exm-3",
            sessionId: "ses-31",
            sessionNumber: 1,
            date: "2027-02-02",
            periodNumber: 1,
            startTime: "08:00",
            endTime: "10:00",
            classId: "cls-3",
            className: "XI RPL 1",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            paketSoalId: "pkg-dpk-ukk",
          },
          {
            id: "gcel-8",
            examId: "exm-3",
            sessionId: "ses-31",
            sessionNumber: 1,
            date: "2027-02-02",
            periodNumber: 1,
            startTime: "08:00",
            endTime: "10:00",
            classId: "cls-4",
            className: "XI TKJ 1",
            subjectId: "sub-2",
            subjectName: "Dasar Program Keahlian",
            subjectShort: "DPK",
            teacherId: teacher.id,
            paketSoalId: null,
          },
        ]
      : []),
  ];

  // Proctor assignments (F-050, F-040: includes room where other subjects run)
  const proctorAssignments: GuruProctorAssignment[] = [
    {
      id: "gp-1",
      examId: "exm-1",
      examName: "ASAJ Genap 2026",
      examStatus: "Siap",
      sessionId: "ses-2",
      sessionNumber: 2,
      date: "2026-12-28",
      startTime: "12:30",
      endTime: "16:00",
      roomId: "rm-1",
      roomCode: "R-01",
      roomName: "Lab Komputer 1",
    },
    {
      id: "gp-2",
      examId: "exm-1",
      examName: "ASAJ Genap 2026",
      examStatus: "Siap",
      sessionId: "ses-2",
      sessionNumber: 2,
      date: "2026-12-29",
      startTime: "12:30",
      endTime: "16:00",
      roomId: "rm-2",
      roomCode: "R-02",
      roomName: "Lab Komputer 2",
    },
    {
      id: "gp-3",
      examId: "exm-2",
      examName: "ASTS Ganjil 2026",
      examStatus: "Selesai",
      sessionId: "ses-21",
      sessionNumber: 1,
      date: "2026-10-12",
      startTime: "07:30",
      endTime: "11:00",
      roomId: "rm-1",
      roomCode: "R-01",
      roomName: "Lab Komputer 1",
    },
  ];

  // Questions
  const pabpAsajQuestions: GuruQuestionItem[] = [
    buildQuestion({
      id: "q-pa-1",
      paketId: "pkg-pabp-asaj",
      nomor: 1,
      teks: "Perilaku berkompetisi dalam kebaikan sesuai Q.S. Al-Maidah ayat 48 disebut juga dengan istilah...",
      materi: "Kompetisi dalam Kebaikan",
      indikator: "Menjelaskan makna fastabiqul khairat sesuai Q.S. Al-Maidah: 48",
      options: ["Fastabiqul khairat", "Husnuzan", "Tawakal", "Qanaah", "Tawadhu"],
      correct: "A",
    }),
    buildQuestion({
      id: "q-pa-2",
      paketId: "pkg-pabp-asaj",
      nomor: 2,
      teks: "Salah satu ciri pelajar yang menerapkan etos kerja Islami saat mengerjakan proyek kelompok adalah...",
      materi: "Kompetisi dalam Kebaikan",
      indikator: "Mengidentifikasi penerapan etos kerja Islami di sekolah",
      options: [
        "Menunggu teman menyelesaikan seluruh tugas",
        "Menyelesaikan bagian tugas tepat waktu dengan jujur",
        "Menyalin pekerjaan kelompok lain agar cepat selesai",
        "Mengutamakan kecepatan tanpa memperhatikan mutu",
        "Menghindari pembagian tugas yang sulit",
      ],
      correct: "B",
    }),
    buildQuestion({
      id: "q-pa-3",
      paketId: "pkg-pabp-asaj",
      nomor: 3,
      teks: "Cabang iman (Syu'abul Iman) yang berkaitan langsung dengan perbuatan anggota badan adalah...",
      materi: "Syu'abul Iman",
      indikator: "Mengklasifikasikan cabang-cabang iman berdasarkan dimensinya",
      options: [
        "Meyakini keesaan Allah dalam hati",
        "Mengucapkan kalimat thayyibah",
        "Menyingkirkan duri atau gangguan di jalan",
        "Membaca niat dalam hati",
        "Berzikir dalam batin",
      ],
      correct: "C",
    }),
    buildQuestion({
      id: "q-pa-4",
      paketId: "pkg-pabp-asaj",
      nomor: 4,
      teks: "Menghindari sifat riya dan sum'ah saat beramal termasuk pengamalan Syu'abul Iman pada dimensi...",
      materi: "Syu'abul Iman",
      indikator: "Mengklasifikasikan cabang-cabang iman berdasarkan dimensinya",
      options: ["Lisan", "Perbuatan fisik", "Hati / Niat", "Muamalah", "Sosial"],
      correct: "C",
    }),
    buildQuestion({
      id: "q-pa-5",
      paketId: "pkg-pabp-asaj",
      nomor: 5,
      teks: "Prinsip utama transaksi keuangan syariah yang membedakannya dari transaksi konvensional adalah bebas dari unsur...",
      materi: "Ekonomi Syariah",
      indikator: "Menganalisis prinsip larangan riba, gharar, dan maysir dalam muamalah",
      options: [
        "Bagi hasil dan musyawarah",
        "Riba, gharar, dan maysir",
        "Akad tertulis dan saksi",
        "Keuntungan usaha yang halal",
        "Jual beli secara tunai",
      ],
      correct: "B",
    }),
  ];

  const pabpAstsQuestions: GuruQuestionItem[] = [
    buildQuestion({
      id: "q-past-1",
      paketId: "pkg-pabp-asts",
      nomor: 1,
      teks: "Sikap menahan diri dari amarah dan mengendalikan hawa nafsu dalam Islam dikenal sebagai...",
      materi: "Pengendalian Diri",
      indikator: "Menjelaskan makna mujahadah an-nafs",
      options: ["Mujahadah an-nafs", "Ukhuwah", "Tasamuh", "Istiqamah", "Amanah"],
      correct: "A",
    }),
    buildQuestion({
      id: "q-past-2",
      paketId: "pkg-pabp-asts",
      nomor: 2,
      teks: "Persaudaraan sesama warga negara tanpa membedakan suku dan agama disebut...",
      materi: "Ukhuwah",
      indikator: "Membedakan jenis ukhuwah Islamiyah, Wathaniyah, dan Basyariyah",
      options: [
        "Ukhuwah Islamiyah",
        "Ukhuwah Wathaniyah",
        "Ukhuwah Insaniyah",
        "Ukhuwah Nasabiyah",
        "Ukhuwah Ilmiah",
      ],
      correct: "B",
    }),
    buildQuestion({
      id: "q-past-3",
      paketId: "pkg-pabp-asts",
      nomor: 3,
      teks: "Sumber hukum Islam pertama yang menjadi pedoman utama seluruh umat Islam adalah...",
      materi: "Sumber Hukum Islam",
      indikator: "Menentukan kedudukan Al-Qur'an sebagai sumber hukum utama",
      options: ["Ijma", "Qiyas", "Al-Qur'an", "Fatwa Ulama", "Urf"],
      correct: "C",
    }),
    buildQuestion({
      id: "q-past-4",
      paketId: "pkg-pabp-asts",
      nomor: 4,
      teks: "Contoh penerapan sikap amanah di lingkungan sekolah kejuruan saat ujian berbasis komputer adalah...",
      materi: "Akhlak Mulia",
      indikator: "Memberikan contoh perilaku jujur dan amanah saat ujian",
      options: [
        "Membuka aplikasi lain untuk mencari jawaban",
        "Mengerjakan soal secara mandiri tanpa menyontek",
        "Membagikan kode QR ke teman sekelas",
        "Mematikan jaringan agar waktu bertambah",
        "Menukar kartu ujian dengan teman",
      ],
      correct: "B",
    }),
    buildQuestion({
      id: "q-past-5",
      paketId: "pkg-pabp-asts",
      nomor: 5,
      teks: "Berikut ini yang merupakan tokoh penyebar Islam di Pulau Jawa yang dikenal dengan pendekatan budaya wayang adalah...",
      materi: "Sejarah Peradaban Islam",
      indikator: "Mengidentifikasi strategi dakwah Wali Songo",
      options: [
        "Sunan Kalijaga",
        "Sunan Gresik",
        "Sunan Ampel",
        "Sunan Kudus",
        "Sunan Gunung Jati",
      ],
      // Sengaja diset D untuk simulasi kasus Perbaiki Kunci (F-048) & Analisis Soal akurasi rendah (F-049)
      correct: "D",
    }),
  ];

  const dpkAsajQuestions: GuruQuestionItem[] = [
    buildQuestion({
      id: "q-dpk-1",
      paketId: "pkg-dpk-asaj",
      nomor: 1,
      teks: "Struktur kontrol yang digunakan untuk mengeksekusi blok kode secara berulang selama kondisi bernilai benar adalah...",
      materi: "Algoritma & Pemrograman",
      indikator: "Menentukan struktur perulangan yang tepat pada algoritma",
      options: ["Selection (if-else)", "Looping (while/for)", "Array", "Function", "Switch-case"],
      correct: "B",
    }),
    buildQuestion({
      id: "q-dpk-2",
      paketId: "pkg-dpk-asaj",
      nomor: 2,
      teks: "Protokol standar yang digunakan untuk mentransfer halaman web secara terenkripsi adalah...",
      materi: "Jaringan & Web",
      indikator: "Membedakan protokol jaringan aplikasi web",
      options: ["FTP", "SMTP", "HTTPS", "Telnet", "ICMP"],
      correct: "C",
    }),
    buildQuestion({
      id: "q-dpk-3",
      paketId: "pkg-dpk-asaj",
      nomor: 3,
      teks: "Dalam basis data relasional, kolom yang mengidentifikasi secara unik setiap baris pada tabel disebut...",
      materi: "",
      indikator: "",
      options: ["Foreign Key", "Primary Key", "Index", "View", "Constraint"],
      correct: "B",
    }),
  ];

  const questions: GuruQuestionItem[] = [
    ...pabpAsajQuestions,
    ...pabpAstsQuestions,
    ...(teacherSubjects.some((s) => s.id === "sub-2") ? dpkAsajQuestions : []),
  ];

  // Kisi-kisi
  const kisiList: GuruKisiKisi[] = [
    {
      id: "kisi-1",
      paketId: "pkg-pabp-asaj",
      status: "Terbit",
      dibuatAt: "2026-12-19T10:00:00Z",
      diterbitkanAt: "2026-12-20T08:00:00Z",
      rows: groupQuestionsToKisiRows("kisi-1", pabpAsajQuestions),
    },
    {
      id: "kisi-2",
      paketId: "pkg-pabp-asts",
      status: "Terbit",
      dibuatAt: "2026-10-08T10:00:00Z",
      diterbitkanAt: "2026-10-09T08:00:00Z",
      rows: groupQuestionsToKisiRows("kisi-2", pabpAstsQuestions),
    },
  ];

  // Student answers + attempts for pkg-pabp-asts (12 students in cls-1)
  const targetStudents = students.filter((s) => s.class_id === "cls-1").slice(0, 12);
  const clsMap = new Map(classes.map((c) => [c.id, c.name]));

  const studentAnswers: GuruStudentAnswer[] = [];
  const rawScoreRows: GuruStudentScoreRow[] = [];

  // Pola jawaban realistis:
  // Q1 (key A): 10 benar, 1 salah, 1 kosong (Mudah ~83%)
  // Q2 (key B): 8 benar, 3 salah, 1 kosong (Sedang ~67%)
  // Q3 (key C): 6 benar, 5 salah, 1 kosong (Sedang ~50%)
  // Q4 (key B): 9 benar, 2 salah, 1 kosong (Mudah ~75%)
  // Q5 (key saat ini D, padahal mayoritas siswa jawab A!): 1 jawab D (8.3% - terdeteksi low accuracy!), 10 jawab A, 1 kosong -> cocok untuk demo Perbaiki Kunci D -> A!
  const answerPatterns: OptionLabel[][] = [
    ["A", "B", "C", "B", "A"],
    ["A", "B", "C", "B", "A"],
    ["A", "B", "A", "B", "A"],
    ["A", "C", "C", "B", "A"],
    ["A", "B", "C", "B", "A"],
    ["A", "B", "D", "B", "D"],
    ["A", "A", "C", "B", "A"],
    ["A", "B", "B", "A", "A"],
    ["B", "B", "C", "B", "A"],
    ["A", "B", "E", "B", "A"],
    ["A", "D", "A", "C", "A"],
  ];

  targetStudents.forEach((st, idx) => {
    const pengId = `g-peng-${idx + 1}`;
    const isUnentered = idx === 11;
    const attendance: AttendanceStatus = isUnentered
      ? "Belum masuk"
      : idx === 7
        ? "Terkunci"
        : "Selesai";
    const verification: VerificationStatus =
      idx === 7 ? "Verif admin" : idx === 9 ? "Tanpa verif" : "Normal";

    if (!isUnentered) {
      const pattern = answerPatterns[idx] ?? ["A", "B", "C", "B", "A"];
      pabpAstsQuestions.forEach((q, qIdx) => {
        const chosenLabel = pattern[qIdx];
        if (idx === 10 && qIdx === 4) {
          // Simulasi 1 soal tidak dijawab
          return;
        }
        const opt = q.options.find((o) => o.label === chosenLabel);
        if (opt) {
          studentAnswers.push({
            pengerjaanId: pengId,
            soalId: q.id,
            opsiId: opt.id,
            ragu: false,
          });
        }
      });
    }

    rawScoreRows.push({
      pengerjaanId: pengId,
      examId: "exm-2",
      paketId: "pkg-pabp-asts",
      jadwalId: "gcel-3",
      studentId: st.id,
      studentName: st.full_name,
      studentNis: st.nis,
      classId: st.class_id,
      className: clsMap.get(st.class_id) ?? "-",
      subjectId: "sub-1",
      attendanceStatus: attendance,
      verificationStatus: verification,
      correctCount: 0,
      totalQuestions: pabpAstsQuestions.length,
      score: 0,
      calculatedAt: "2026-10-12T09:05:00Z",
    });
  });

  const scoreRows = computePackageScoresLocal(
    "pkg-pabp-asts",
    pabpAstsQuestions,
    rawScoreRows,
    studentAnswers
  );

  const keyHistory: GuruKeyChangeHistory[] = [];

  return {
    source: "demo",
    sekolahId: adminWorkspace.schoolSettings.id,
    schoolSettings: adminWorkspace.schoolSettings,
    teacher,
    classes,
    subjects,
    rooms,
    students,
    packages,
    scheduleCells,
    proctorAssignments,
    questions,
    kisiList,
    keyHistory,
    scoreRows,
    studentAnswers,
  };
}

export function loadLocalGuruWorkspace(accountId: "guru-2" | "guru-1"): GuruWorkspaceData {
  if (typeof window === "undefined") {
    return createInitialGuruDemoData(accountId);
  }
  try {
    const key = `${GURU_WORKSPACE_KEY}_${accountId}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const initial = createInitialGuruDemoData(accountId);
      window.localStorage.setItem(key, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as GuruWorkspaceData;
    return parsed;
  } catch {
    return createInitialGuruDemoData(accountId);
  }
}

export function saveLocalGuruWorkspace(
  accountId: "guru-2" | "guru-1",
  data: GuruWorkspaceData
): void {
  if (typeof window === "undefined") return;
  try {
    const key = `${GURU_WORKSPACE_KEY}_${accountId}`;
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Abaikan jika kuota localStorage penuh
  }
}

export async function fetchGuruWorkspace(
  demoAccountId: "guru-2" | "guru-1" = "guru-2"
): Promise<GuruWorkspaceData> {
  const local = loadLocalGuruWorkspace(demoAccountId);
  try {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) {
      return local;
    }

    // Cek akun & profil guru yang login
    const { data: akun } = await supabase
      .from("akun")
      .select("id, sekolah_id, email, peran, aktif, wajib_ganti_password")
      .eq("id", userRes.user.id)
      .maybeSingle();

    if (!akun || akun.peran !== "guru") {
      return local;
    }

    const { data: guruRow } = await supabase
      .from("guru")
      .select("id, sekolah_id, nip, nama, akun_id")
      .eq("akun_id", akun.id)
      .maybeSingle();

    if (!guruRow) {
      return local;
    }

    const [
      sekolahRes,
      kelasRes,
      mapelRes,
      ruanganRes,
      guruMapelRes,
      siswaRes,
      ujianRes,
      sesiRes,
      paketRes,
      jadwalRes,
      penugasanRes,
    ] = await Promise.all([
      supabase.from("sekolah").select("*").eq("id", guruRow.sekolah_id).maybeSingle(),
      supabase.from("kelas").select("*").eq("sekolah_id", guruRow.sekolah_id).order("nama"),
      supabase.from("mata_pelajaran").select("*").eq("sekolah_id", guruRow.sekolah_id).order("singkatan"),
      supabase.from("ruangan").select("*").eq("sekolah_id", guruRow.sekolah_id).order("kode"),
      supabase.from("guru_mapel").select("*").eq("guru_id", guruRow.id),
      supabase.from("siswa").select("*").eq("sekolah_id", guruRow.sekolah_id).order("nama"),
      supabase.from("ujian").select("*").eq("sekolah_id", guruRow.sekolah_id).order("created_at", { ascending: false }),
      supabase.from("sesi").select("*").eq("sekolah_id", guruRow.sekolah_id).order("nomor"),
      supabase.from("paket_soal").select("*").eq("guru_id", guruRow.id),
      supabase.from("jadwal").select("*").eq("guru_id", guruRow.id).order("jam_ke"),
      supabase.from("penugasan_pengawas").select("*").eq("guru_id", guruRow.id),
    ]);

    const subjects: SubjectItem[] = (mapelRes.data ?? []).map((m) => ({
      id: m.id,
      name: m.nama,
      short_name: m.singkatan,
    }));
    const subjectById = new Map(subjects.map((s) => [s.id, s]));

    // F-033: Ambil mapel guru dari guru_mapel
    const mySubjectIds = new Set((guruMapelRes.data ?? []).map((gm) => gm.mapel_id));
    const teacherSubjects = subjects.filter((s) => mySubjectIds.has(s.id));

    const teacher: GuruProfileData = {
      id: guruRow.id,
      akunId: guruRow.akun_id,
      nip: guruRow.nip ?? "",
      fullName: guruRow.nama,
      email: akun.email,
      initials: getInitials(guruRow.nama),
      roleLabel:
        teacherSubjects.length > 1
          ? `Guru • ${teacherSubjects.length} Mapel`
          : `Guru • ${teacherSubjects[0]?.short_name ?? "1 Mapel"}`,
      subjects: teacherSubjects,
      mustChangePassword: Boolean(akun.wajib_ganti_password),
    };

    const schoolSettings: SchoolSettings = sekolahRes.data
      ? {
          id: sekolahRes.data.id,
          school_name: sekolahRes.data.nama,
          logo_url: sekolahRes.data.logo_url ?? null,
          address: sekolahRes.data.alamat ?? "",
          academic_year: sekolahRes.data.tahun_pelajaran ?? "",
          city: sekolahRes.data.kota ?? "",
          principal_name: sekolahRes.data.nama_kepsek ?? "",
          principal_nip: sekolahRes.data.nip_kepsek ?? "",
          principal_signature_url: sekolahRes.data.ttd_kepsek_url ?? null,
          updated_at: sekolahRes.data.created_at,
        }
      : local.schoolSettings;

    const classes: ClassItem[] = (kelasRes.data ?? []).map((k) => ({
      id: k.id,
      name: k.nama,
      grade_level: String(k.nama ?? "").split(/\s+/)[0] ?? "",
    }));
    const classById = new Map(classes.map((c) => [c.id, c]));

    const rooms: RoomItem[] = (ruanganRes.data ?? []).map((r) => ({
      id: r.id,
      code: r.kode,
      name: r.nama,
    }));
    const roomById = new Map(rooms.map((r) => [r.id, r]));

    const students: StudentItem[] = (siswaRes.data ?? []).map((s) => ({
      id: s.id,
      nis: s.nis,
      full_name: s.nama,
      class_id: s.kelas_id,
      photo_url: s.foto_url ?? null,
    }));
    const studentById = new Map(students.map((s) => [s.id, s]));

    const sesiById = new Map((sesiRes.data ?? []).map((s) => [s.id, s]));
    const ujianMap = new Map(
      (ujianRes.data ?? []).map((u) => {
        const examSesis = (sesiRes.data ?? [])
          .filter((s) => s.ujian_id === u.id)
          .map((s) => ({
            id: s.id,
            exam_id: u.id,
            name: `Sesi ${s.nomor}`,
            session_date: s.tanggal,
            start_time: String(s.jam_mulai ?? "07:30").slice(0, 5),
            end_time: String(s.jam_selesai ?? "11:00").slice(0, 5),
            sort_order: s.nomor,
            class_ids: [],
            excluded_proctor_ids: [],
          }));
        const baseStatus = mapExamStatus(u.status);
        const computed = computeAutomaticExamStatus(
          {
            id: u.id,
            name: u.nama,
            start_date: u.tanggal_mulai,
            end_date: u.tanggal_selesai,
            status: baseStatus,
            violation_limit: u.batas_pelanggaran ?? 3,
            locked_at: null,
            created_at: u.created_at,
          },
          examSesis
        );
        return [u.id, { raw: u, status: computed }];
      })
    );

    // Filter jadwal hanya untuk mapel guru ini (F-040)
    const myJadwal = (jadwalRes.data ?? []).filter((j) => mySubjectIds.has(j.mapel_id));
    const scheduleCells: GuruScheduleCellInfo[] = myJadwal
      .map((j) => {
        const sesi = sesiById.get(j.sesi_id);
        if (!sesi) return null;
        const cls = classById.get(j.kelas_id);
        const subj = subjectById.get(j.mapel_id);
        return {
          id: j.id,
          examId: sesi.ujian_id,
          sessionId: j.sesi_id,
          sessionNumber: sesi.nomor,
          date: sesi.tanggal,
          periodNumber: j.jam_ke,
          startTime: String(j.jam_mulai ?? "07:30").slice(0, 5),
          endTime: String(j.jam_selesai ?? "09:00").slice(0, 5),
          classId: j.kelas_id,
          className: cls?.name ?? "-",
          subjectId: j.mapel_id,
          subjectName: subj?.name ?? "-",
          subjectShort: subj?.short_name ?? "-",
          teacherId: guruRow.id,
          paketSoalId: j.paket_soal_id ?? null,
        };
      })
      .filter((x): x is GuruScheduleCellInfo => Boolean(x));

    // Pastikan setiap kombinasi (ujian_id, mapel_id) dari jadwal memiliki representasi paket_soal (F-034)
    const paketRows = (paketRes.data ?? []).filter((p) => mySubjectIds.has(p.mapel_id));
    const packages: GuruQuestionPackage[] = [];
    const paketMap = new Map(paketRows.map((p) => [p.id, p]));

    // Paket yang sudah ada di DB
    for (const p of paketRows) {
      const exInfo = ujianMap.get(p.ujian_id);
      const subj = subjectById.get(p.mapel_id);
      const cellsForSubjectExam = scheduleCells.filter(
        (c) => c.examId === p.ujian_id && c.subjectId === p.mapel_id
      );
      const availableClassIds = Array.from(new Set(cellsForSubjectExam.map((c) => c.classId)));
      const linkedClassIds = Array.from(
        new Set(
          cellsForSubjectExam
            .filter((c) => c.paketSoalId === p.id)
            .map((c) => c.classId)
        )
      );
      packages.push({
        id: p.id,
        examId: p.ujian_id,
        examName: exInfo?.raw.nama ?? "Ujian",
        examStatus: exInfo?.status ?? "Draf",
        examStartDate: exInfo?.raw.tanggal_mulai ?? "",
        examEndDate: exInfo?.raw.tanggal_selesai ?? "",
        subjectId: p.mapel_id,
        subjectName: subj?.name ?? "-",
        subjectShort: subj?.short_name ?? "-",
        teacherId: guruRow.id,
        status: p.status === "siap" ? "Siap" : "Belum",
        scoreStatus: p.status_nilai === "diumumkan" ? "Diumumkan" : "Ditahan",
        publishedAt: p.diumumkan_at ?? null,
        publishedBy: p.diumumkan_oleh ?? null,
        linkedClassIds:
          linkedClassIds.length > 0 ? linkedClassIds : availableClassIds,
        availableClassIds,
      });
    }

    // Jika ada tugas jadwal yang belum punya baris paket_soal, tampilkan sebagai virtual package (akan dibuat saat guru buka)
    for (const cell of scheduleCells) {
      const exists = packages.some(
        (p) => p.examId === cell.examId && p.subjectId === cell.subjectId
      );
      if (!exists) {
        const exInfo = ujianMap.get(cell.examId);
        const subj = subjectById.get(cell.subjectId);
        const sameExamSubjCells = scheduleCells.filter(
          (c) => c.examId === cell.examId && c.subjectId === cell.subjectId
        );
        const availableClassIds = Array.from(new Set(sameExamSubjCells.map((c) => c.classId)));
        packages.push({
          id: `pending-${cell.examId}-${cell.subjectId}`,
          examId: cell.examId,
          examName: exInfo?.raw.nama ?? "Ujian",
          examStatus: exInfo?.status ?? "Draf",
          examStartDate: exInfo?.raw.tanggal_mulai ?? "",
          examEndDate: exInfo?.raw.tanggal_selesai ?? "",
          subjectId: cell.subjectId,
          subjectName: subj?.name ?? "-",
          subjectShort: subj?.short_name ?? "-",
          teacherId: guruRow.id,
          status: "Belum",
          scoreStatus: "Ditahan",
          publishedAt: null,
          publishedBy: null,
          linkedClassIds: availableClassIds,
          availableClassIds,
        });
      }
    }

    const paketIds = packages.map((p) => p.id).filter(isUuid);
    const jadwalIds = scheduleCells.map((c) => c.id).filter(isUuid);

    let questions: GuruQuestionItem[] = [];
    let kisiList: GuruKisiKisi[] = [];
    let keyHistory: GuruKeyChangeHistory[] = [];
    let scoreRows: GuruStudentScoreRow[] = [];
    let studentAnswers: GuruStudentAnswer[] = [];

    if (paketIds.length > 0) {
      const [soalRes, kisiRes] = await Promise.all([
        supabase.from("soal").select("*").in("paket_id", paketIds).order("nomor"),
        supabase.from("kisi_kisi").select("*").in("paket_id", paketIds),
      ]);

      const soalRows = soalRes.data ?? [];
      const soalIds = soalRows.map((s) => s.id);

      const [opsiRes, kunciRes, riwayatKunciRes] =
        soalIds.length > 0
          ? await Promise.all([
              supabase.from("opsi_soal").select("*").in("soal_id", soalIds),
              supabase.from("kunci_soal").select("*").in("soal_id", soalIds),
              supabase
                .from("riwayat_kunci")
                .select("*")
                .in("soal_id", soalIds)
                .order("diubah_at", { ascending: false }),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }];

      const opsiBySoal = new Map<string, GuruQuestionOption[]>();
      for (const o of opsiRes.data ?? []) {
        const list = opsiBySoal.get(o.soal_id) ?? [];
        list.push({
          id: o.id,
          soalId: o.soal_id,
          label: String(o.label).trim() as OptionLabel,
          teks: o.teks ?? "",
          gambarUrl: o.gambar_url ?? null,
        });
        opsiBySoal.set(o.soal_id, list);
      }

      const kunciBySoal = new Map((kunciRes.data ?? []).map((k) => [k.soal_id, k.opsi_id]));

      questions = soalRows.map((s) => {
        const opts = (opsiBySoal.get(s.id) ?? []).sort(
          (a, b) => OPTION_LABELS.indexOf(a.label) - OPTION_LABELS.indexOf(b.label)
        );
        const correctOptId = kunciBySoal.get(s.id) ?? opts[0]?.id ?? "";
        const correctOpt = opts.find((o) => o.id === correctOptId);
        return {
          id: s.id,
          paketId: s.paket_id,
          nomor: s.nomor,
          teks: s.teks,
          gambarUrl: s.gambar_url ?? null,
          materi: s.materi ?? "",
          indikator: s.indikator ?? "",
          options: opts,
          correctOptionLabel: correctOpt?.label ?? "A",
          correctOptionId: correctOptId,
          createdAt: s.created_at,
        };
      });

      const soalById = new Map(questions.map((q) => [q.id, q]));
      const opsiLabelById = new Map(
        (opsiRes.data ?? []).map((o) => [o.id, String(o.label).trim() as OptionLabel])
      );

      keyHistory = (riwayatKunciRes.data ?? []).map((rk) => {
        const q = soalById.get(rk.soal_id);
        return {
          id: rk.id,
          soalId: rk.soal_id,
          paketId: q?.paketId ?? "",
          questionNumber: q?.nomor ?? 0,
          questionExcerpt: q?.teks ? q.teks.slice(0, 80) : "-",
          oldOptionId: rk.opsi_lama ?? null,
          newOptionId: rk.opsi_baru ?? null,
          oldLabel: rk.opsi_lama ? (opsiLabelById.get(rk.opsi_lama) ?? "-") : "-",
          newLabel: rk.opsi_baru ? (opsiLabelById.get(rk.opsi_baru) ?? "-") : "-",
          changedByName: guruRow.nama,
          changedAt: rk.diubah_at,
        };
      });

      const kisiRowsRaw = kisiRes.data ?? [];
      const kisiIds = kisiRowsRaw.map((k) => k.id);
      const barisRes =
        kisiIds.length > 0
          ? await supabase
              .from("kisi_kisi_baris")
              .select("*")
              .in("kisi_id", kisiIds)
              .order("nomor")
          : { data: [] };

      const barisByKisi = new Map<string, GuruKisiRow[]>();
      for (const b of barisRes.data ?? []) {
        const list = barisByKisi.get(b.kisi_id) ?? [];
        list.push({
          id: b.id,
          kisiId: b.kisi_id,
          nomor: b.nomor,
          materi: b.materi,
          indikator: b.indikator,
          jumlahSoal: b.jumlah_soal,
        });
        barisByKisi.set(b.kisi_id, list);
      }

      kisiList = kisiRowsRaw.map((k) => ({
        id: k.id,
        paketId: k.paket_id,
        status: k.status === "terbit" ? "Terbit" : "Draf",
        dibuatAt: k.dibuat_at,
        diterbitkanAt: k.diterbitkan_at ?? null,
        rows: barisByKisi.get(k.id) ?? [],
      }));
    }

    if (jadwalIds.length > 0) {
      const { data: pengData } = await supabase
        .from("pengerjaan")
        .select("*")
        .in("jadwal_id", jadwalIds);

      const pengList = pengData ?? [];
      const pengIds = pengList.map((p) => p.id);

      const [nilaiRes, verifRes, jawabanRes] =
        pengIds.length > 0
          ? await Promise.all([
              supabase.from("nilai_pengerjaan").select("*").in("pengerjaan_id", pengIds),
              supabase.from("verifikasi_pengerjaan").select("*").in("pengerjaan_id", pengIds),
              supabase.from("jawaban").select("*").in("pengerjaan_id", pengIds),
            ])
          : [{ data: [] }, { data: [] }, { data: [] }];

      const nilaiByPeng = new Map((nilaiRes.data ?? []).map((n) => [n.pengerjaan_id, n]));
      const verifByPeng = new Map((verifRes.data ?? []).map((v) => [v.pengerjaan_id, v]));
      const cellById = new Map(scheduleCells.map((c) => [c.id, c]));

      scoreRows = pengList.map((pg) => {
        const cell = cellById.get(pg.jadwal_id);
        const st = studentById.get(pg.siswa_id);
        const cls = st ? classById.get(st.class_id) : undefined;
        const nilai = nilaiByPeng.get(pg.id);
        const verif = verifByPeng.get(pg.id);
        const fallbackPaket = cell
          ? packages.find(
              (p) => p.examId === cell.examId && p.subjectId === cell.subjectId
            )
          : undefined;
        const resolvedPaketId = cell?.paketSoalId ?? fallbackPaket?.id ?? "";

        return {
          pengerjaanId: pg.id,
          examId: cell?.examId ?? "",
          paketId: resolvedPaketId,
          jadwalId: pg.jadwal_id,
          studentId: pg.siswa_id,
          studentName: st?.full_name ?? "-",
          studentNis: st?.nis ?? "-",
          classId: st?.class_id ?? "",
          className: cls?.name ?? "-",
          subjectId: cell?.subjectId ?? "",
          attendanceStatus: mapAttendanceStatus(pg.status),
          verificationStatus: mapVerificationStatus(verif?.tanda),
          correctCount: nilai?.jumlah_benar ?? 0,
          totalQuestions: nilai?.jumlah_soal ?? 0,
          score: nilai ? Number(nilai.nilai) : 0,
          calculatedAt: nilai?.dihitung_at ?? null,
        };
      });

      studentAnswers = (jawabanRes.data ?? []).map((jw) => ({
        pengerjaanId: jw.pengerjaan_id,
        soalId: jw.soal_id,
        opsiId: jw.opsi_id ?? null,
        ragu: Boolean(jw.ragu),
      }));
    }

    // Jadwal Mengawas (F-050): hanya tanggal, sesi, jam, ruangan — tanpa soal/nilai mapel lain (F-040)
    const proctorAssignments: GuruProctorAssignment[] = (penugasanRes.data ?? [])
      .map((pp) => {
        const sesi = sesiById.get(pp.sesi_id);
        if (!sesi) return null;
        const exInfo = ujianMap.get(sesi.ujian_id);
        const rm = roomById.get(pp.ruangan_id);
        return {
          id: pp.id,
          examId: sesi.ujian_id,
          examName: exInfo?.raw.nama ?? "Ujian",
          examStatus: exInfo?.status ?? "Draf",
          sessionId: pp.sesi_id,
          sessionNumber: sesi.nomor,
          date: pp.tanggal ?? sesi.tanggal,
          startTime: String(sesi.jam_mulai ?? "07:30").slice(0, 5),
          endTime: String(sesi.jam_selesai ?? "11:00").slice(0, 5),
          roomId: pp.ruangan_id,
          roomCode: rm?.code ?? "-",
          roomName: rm?.name ?? "-",
        };
      })
      .filter((x): x is GuruProctorAssignment => Boolean(x));

    // Pastikan paket yang belum punya nilai di server terhitung otomatis jika sudah ada jawaban
    for (const pkg of packages) {
      const hasUncalculated = scoreRows.some(
        (r) => r.paketId === pkg.id && r.calculatedAt === null && r.attendanceStatus !== "Belum masuk"
      );
      if (hasUncalculated) {
        const pkgQs = questions.filter((q) => q.paketId === pkg.id);
        scoreRows = computePackageScoresLocal(pkg.id, pkgQs, scoreRows, studentAnswers);
      }
    }

    void paketByIdOrUnused(paketMap);

    return {
      source: "supabase",
      sekolahId: guruRow.sekolah_id,
      schoolSettings,
      teacher,
      classes,
      subjects,
      rooms,
      students,
      packages,
      scheduleCells,
      proctorAssignments,
      questions,
      kisiList,
      keyHistory,
      scoreRows,
      studentAnswers,
    };
  } catch {
    return local;
  }
}

function paketByIdOrUnused(_map: Map<string, unknown>) {
  void _map;
}

/**
 * Memastikan baris `paket_soal` ada di Supabase (mengubah pending-* menjadi UUID asli)
 */
export async function ensurePackageExists(
  workspace: GuruWorkspaceData,
  pkg: GuruQuestionPackage,
  demoAccountId: "guru-2" | "guru-1"
): Promise<{ workspace: GuruWorkspaceData; packageId: string }> {
  if (workspace.source !== "supabase" || isUuid(pkg.id)) {
    return { workspace, packageId: pkg.id };
  }

  const supabase = createClient();
  const { data: created, error } = await supabase
    .from("paket_soal")
    .insert({
      sekolah_id: workspace.sekolahId,
      ujian_id: pkg.examId,
      mapel_id: pkg.subjectId,
      guru_id: workspace.teacher.id,
      status: "belum",
      status_nilai: "ditahan",
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(error?.message ?? "Gagal membuat paket soal di database.");
  }

  const newId = created.id as string;
  // Sambungkan sel jadwal yang dicentang ke paket_soal baru
  const cellIds = workspace.scheduleCells
    .filter(
      (c) =>
        c.examId === pkg.examId &&
        c.subjectId === pkg.subjectId &&
        pkg.linkedClassIds.includes(c.classId)
    )
    .map((c) => c.id)
    .filter(isUuid);

  if (cellIds.length > 0) {
    await supabase.from("jadwal").update({ paket_soal_id: newId }).in("id", cellIds);
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    packages: workspace.packages.map((p) =>
      p.id === pkg.id ? { ...p, id: newId } : p
    ),
    scheduleCells: workspace.scheduleCells.map((c) =>
      cellIds.includes(c.id) ? { ...c, paketSoalId: newId } : c
    ),
    scoreRows: workspace.scoreRows.map((r) =>
      r.paketId === pkg.id ? { ...r, paketId: newId } : r
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return { workspace: next, packageId: newId };
}

/**
 * F-035: Simpan kelas mana saja yang memakai paket soal ini
 */
export async function updatePackageLinkedClasses(
  workspace: GuruWorkspaceData,
  paketId: string,
  classIds: string[],
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === paketId);
  if (!pkg) return workspace;

  const ensured = await ensurePackageExists(workspace, pkg, demoAccountId);
  const resolvedId = ensured.packageId;
  const ws = ensured.workspace;

  if (ws.source === "supabase" && isUuid(resolvedId)) {
    const supabase = createClient();
    const matchingCells = ws.scheduleCells.filter(
      (c) => c.examId === pkg.examId && c.subjectId === pkg.subjectId
    );
    const linkIds = matchingCells
      .filter((c) => classIds.includes(c.classId))
      .map((c) => c.id)
      .filter(isUuid);
    const unlinkIds = matchingCells
      .filter((c) => !classIds.includes(c.classId))
      .map((c) => c.id)
      .filter(isUuid);

    if (linkIds.length > 0) {
      await supabase.from("jadwal").update({ paket_soal_id: resolvedId }).in("id", linkIds);
    }
    if (unlinkIds.length > 0) {
      await supabase.from("jadwal").update({ paket_soal_id: null }).in("id", unlinkIds);
    }
  }

  const next: GuruWorkspaceData = {
    ...ws,
    packages: ws.packages.map((p) =>
      p.id === resolvedId ? { ...p, linkedClassIds: classIds } : p
    ),
    scheduleCells: ws.scheduleCells.map((c) => {
      if (c.examId !== pkg.examId || c.subjectId !== pkg.subjectId) return c;
      return {
        ...c,
        paketSoalId: classIds.includes(c.classId) ? resolvedId : null,
      };
    }),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

export async function uploadQuestionImage(
  file: File,
  sekolahId: string
): Promise<string> {
  if (file.size > 2 * 1024 * 1024) {
    throw new Error("Ukuran gambar maksimal 2 MB.");
  }
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) {
    throw new Error("Format gambar harus PNG, JPG, WEBP, atau GIF.");
  }

  try {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();
    if (userRes.user) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${sekolahId}/soal/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("soal-images")
        .upload(path, file, { upsert: false });
      if (!error) {
        const { data: pub } = supabase.storage.from("soal-images").getPublicUrl(path);
        if (pub?.publicUrl) return pub.publicUrl;
      }
    }
  } catch {
    // fallback ke data URL
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca file gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal memproses gambar."));
    reader.readAsDataURL(file);
  });
}

export interface SaveQuestionInput {
  id?: string;
  paketId: string;
  teks: string;
  gambarUrl: string | null;
  materi: string;
  indikator: string;
  options: { label: OptionLabel; teks: string; gambarUrl: string | null }[];
  correctLabel: OptionLabel;
}

export async function saveQuestionItem(
  workspace: GuruWorkspaceData,
  input: SaveQuestionInput,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === input.paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");
  if (pkg.examStatus === "Berlangsung" || pkg.examStatus === "Selesai") {
    throw new Error("Soal sudah dibekukan karena ujian telah dimulai.");
  }

  const ensured = await ensurePackageExists(workspace, pkg, demoAccountId);
  const ws = ensured.workspace;
  const resolvedPaketId = ensured.packageId;
  const existing = input.id
    ? ws.questions.find((q) => q.id === input.id)
    : undefined;
  const pkgQuestions = ws.questions.filter((q) => q.paketId === resolvedPaketId);
  const nomor = existing?.nomor ?? pkgQuestions.length + 1;

  if (ws.source === "supabase" && isUuid(resolvedPaketId)) {
    const supabase = createClient();
    let soalId = existing?.id;

    if (soalId && isUuid(soalId)) {
      const { error: uErr } = await supabase
        .from("soal")
        .update({
          teks: input.teks.trim(),
          gambar_url: input.gambarUrl,
          materi: input.materi.trim() || null,
          indikator: input.indikator.trim() || null,
        })
        .eq("id", soalId);
      if (uErr) throw new Error(uErr.message);

      // Update options
      for (const opt of input.options) {
        const prevOpt = existing?.options.find((o) => o.label === opt.label);
        if (prevOpt && isUuid(prevOpt.id)) {
          await supabase
            .from("opsi_soal")
            .update({ teks: opt.teks.trim(), gambar_url: opt.gambarUrl })
            .eq("id", prevOpt.id);
        } else {
          await supabase.from("opsi_soal").insert({
            sekolah_id: ws.sekolahId,
            soal_id: soalId,
            label: opt.label,
            teks: opt.teks.trim(),
            gambar_url: opt.gambarUrl,
          });
        }
      }

      const { data: freshOpts } = await supabase
        .from("opsi_soal")
        .select("*")
        .eq("soal_id", soalId);
      const savedOptions: GuruQuestionOption[] = (freshOpts ?? [])
        .map((o) => ({
          id: o.id as string,
          soalId: soalId!,
          label: String(o.label).trim() as OptionLabel,
          teks: (o.teks ?? "") as string,
          gambarUrl: (o.gambar_url ?? null) as string | null,
        }))
        .sort((a, b) => OPTION_LABELS.indexOf(a.label) - OPTION_LABELS.indexOf(b.label));

      const correctOpt =
        savedOptions.find((o) => o.label === input.correctLabel) ?? savedOptions[0];
      if (correctOpt) {
        await supabase.from("kunci_soal").upsert({
          soal_id: soalId,
          sekolah_id: ws.sekolahId,
          opsi_id: correctOpt.id,
        });
      }

      const updatedQ: GuruQuestionItem = {
        id: soalId,
        paketId: resolvedPaketId,
        nomor,
        teks: input.teks.trim(),
        gambarUrl: input.gambarUrl,
        materi: input.materi.trim(),
        indikator: input.indikator.trim(),
        options: savedOptions,
        correctOptionLabel: correctOpt?.label ?? input.correctLabel,
        correctOptionId: correctOpt?.id ?? "",
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      };

      const next: GuruWorkspaceData = {
        ...ws,
        questions: ws.questions.map((q) => (q.id === soalId ? updatedQ : q)),
      };
      saveLocalGuruWorkspace(demoAccountId, next);
      return next;
    }

    // Insert new question
    const { data: createdSoal, error: sErr } = await supabase
      .from("soal")
      .insert({
        sekolah_id: ws.sekolahId,
        paket_id: resolvedPaketId,
        nomor,
        teks: input.teks.trim(),
        gambar_url: input.gambarUrl,
        materi: input.materi.trim() || null,
        indikator: input.indikator.trim() || null,
      })
      .select("*")
      .single();

    if (sErr || !createdSoal) {
      throw new Error(sErr?.message ?? "Gagal menyimpan soal.");
    }
    soalId = createdSoal.id as string;

    const { data: insertedOpts, error: oErr } = await supabase
      .from("opsi_soal")
      .insert(
        input.options.map((o) => ({
          sekolah_id: ws.sekolahId,
          soal_id: soalId,
          label: o.label,
          teks: o.teks.trim(),
          gambar_url: o.gambarUrl,
        }))
      )
      .select("*");
    if (oErr) throw new Error(oErr.message);

    const savedOptions: GuruQuestionOption[] = (insertedOpts ?? [])
      .map((o) => ({
        id: o.id as string,
        soalId: soalId!,
        label: String(o.label).trim() as OptionLabel,
        teks: (o.teks ?? "") as string,
        gambarUrl: (o.gambar_url ?? null) as string | null,
      }))
      .sort((a, b) => OPTION_LABELS.indexOf(a.label) - OPTION_LABELS.indexOf(b.label));

    const correctOpt =
      savedOptions.find((o) => o.label === input.correctLabel) ?? savedOptions[0];
    if (correctOpt) {
      const { error: kErr } = await supabase.from("kunci_soal").insert({
        soal_id: soalId,
        sekolah_id: ws.sekolahId,
        opsi_id: correctOpt.id,
      });
      if (kErr) throw new Error(kErr.message);
    }

    const newQ: GuruQuestionItem = {
      id: soalId,
      paketId: resolvedPaketId,
      nomor,
      teks: input.teks.trim(),
      gambarUrl: input.gambarUrl,
      materi: input.materi.trim(),
      indikator: input.indikator.trim(),
      options: savedOptions,
      correctOptionLabel: correctOpt?.label ?? input.correctLabel,
      correctOptionId: correctOpt?.id ?? "",
      createdAt: createdSoal.created_at as string,
    };

    const next: GuruWorkspaceData = {
      ...ws,
      questions: [...ws.questions, newQ],
    };
    saveLocalGuruWorkspace(demoAccountId, next);
    return next;
  }

  // Demo mode save
  const soalId = existing?.id ?? uid("q");
  const savedOptions: GuruQuestionOption[] = input.options.map((o) => {
    const prevOpt = existing?.options.find((po) => po.label === o.label);
    return {
      id: prevOpt?.id ?? `${soalId}-opt-${o.label}`,
      soalId,
      label: o.label,
      teks: o.teks.trim(),
      gambarUrl: o.gambarUrl,
    };
  });
  const correctOpt =
    savedOptions.find((o) => o.label === input.correctLabel) ?? savedOptions[0];

  const savedQ: GuruQuestionItem = {
    id: soalId,
    paketId: resolvedPaketId,
    nomor,
    teks: input.teks.trim(),
    gambarUrl: input.gambarUrl,
    materi: input.materi.trim(),
    indikator: input.indikator.trim(),
    options: savedOptions,
    correctOptionLabel: correctOpt.label,
    correctOptionId: correctOpt.id,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };

  const next: GuruWorkspaceData = {
    ...ws,
    questions: existing
      ? ws.questions.map((q) => (q.id === soalId ? savedQ : q))
      : [...ws.questions, savedQ],
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

export async function deleteQuestionItem(
  workspace: GuruWorkspaceData,
  soalId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const target = workspace.questions.find((q) => q.id === soalId);
  if (!target) return workspace;
  const pkg = workspace.packages.find((p) => p.id === target.paketId);
  if (pkg && (pkg.examStatus === "Berlangsung" || pkg.examStatus === "Selesai")) {
    throw new Error("Soal sudah dibekukan karena ujian telah dimulai.");
  }

  if (workspace.source === "supabase" && isUuid(soalId)) {
    const supabase = createClient();
    await supabase.from("kunci_soal").delete().eq("soal_id", soalId);
    await supabase.from("opsi_soal").delete().eq("soal_id", soalId);
    const { error } = await supabase.from("soal").delete().eq("id", soalId);
    if (error) throw new Error(error.message);
  }

  const remainingForPkg = workspace.questions
    .filter((q) => q.paketId === target.paketId && q.id !== soalId)
    .sort((a, b) => a.nomor - b.nomor)
    .map((q, idx) => ({ ...q, nomor: idx + 1 }));

  if (workspace.source === "supabase") {
    const supabase = createClient();
    for (const q of remainingForPkg) {
      if (isUuid(q.id)) {
        await supabase.from("soal").update({ nomor: q.nomor }).eq("id", q.id);
      }
    }
  }

  const otherQuestions = workspace.questions.filter(
    (q) => q.paketId !== target.paketId
  );

  const next: GuruWorkspaceData = {
    ...workspace,
    questions: [...otherQuestions, ...remainingForPkg],
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

export async function importQuestionsBatch(
  workspace: GuruWorkspaceData,
  paketId: string,
  rows: Omit<SaveQuestionInput, "id" | "paketId" | "gambarUrl">[],
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  let current = workspace;
  for (const row of rows) {
    current = await saveQuestionItem(
      current,
      {
        paketId,
        teks: row.teks,
        gambarUrl: null,
        materi: row.materi,
        indikator: row.indikator,
        options: row.options,
        correctLabel: row.correctLabel,
      },
      demoAccountId
    );
  }
  return current;
}

/**
 * F-038: Submit Paket Soal -> status menjadi 'Siap'
 */
export async function submitQuestionPackage(
  workspace: GuruWorkspaceData,
  paketId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");

  const ensured = await ensurePackageExists(workspace, pkg, demoAccountId);
  const ws = ensured.workspace;
  const resolvedId = ensured.packageId;
  const pkgQs = ws.questions.filter((q) => q.paketId === resolvedId);

  if (pkgQs.length === 0) {
    throw new Error("Tambahkan minimal 1 soal sebelum submit paket.");
  }

  if (ws.source === "supabase" && isUuid(resolvedId)) {
    const supabase = createClient();
    const { error } = await supabase
      .from("paket_soal")
      .update({ status: "siap", updated_at: new Date().toISOString() })
      .eq("id", resolvedId);
    if (error) throw new Error(error.message);
  }

  const next: GuruWorkspaceData = {
    ...ws,
    packages: ws.packages.map((p) =>
      p.id === resolvedId ? { ...p, status: "Siap" } : p
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * F-041 & F-042: Submit + Buat Kisi-kisi Otomatis (wajib materi & indikator terisi)
 */
export async function submitPackageAndGenerateKisi(
  workspace: GuruWorkspaceData,
  paketId: string,
  demoAccountId: "guru-2" | "guru-1",
  options?: { requireAllFields?: boolean }
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");

  const ensured = await ensurePackageExists(workspace, pkg, demoAccountId);
  const ws = ensured.workspace;
  const resolvedId = ensured.packageId;
  const pkgQs = ws.questions
    .filter((q) => q.paketId === resolvedId)
    .sort((a, b) => a.nomor - b.nomor);

  if (pkgQs.length === 0) {
    throw new Error("Tambahkan minimal 1 soal sebelum membuat kisi-kisi.");
  }

  const missingNumbers = pkgQs
    .filter((q) => !q.materi.trim() || !q.indikator.trim())
    .map((q) => q.nomor);

  if (missingNumbers.length > 0 && options?.requireAllFields !== false) {
    throw new Error(
      `Materi dan Indikator wajib diisi pada semua soal. Lengkapi soal nomor: ${missingNumbers.join(", ")}.`
    );
  }

  const existingKisi = ws.kisiList.find((k) => k.paketId === resolvedId);

  if (ws.source === "supabase" && isUuid(resolvedId)) {
    const supabase = createClient();
    const { error: pkgErr } = await supabase
      .from("paket_soal")
      .update({ status: "siap", updated_at: new Date().toISOString() })
      .eq("id", resolvedId);
    if (pkgErr) throw new Error(pkgErr.message);

    let kisiId = existingKisi?.id;
    if (!kisiId || !isUuid(kisiId)) {
      const { data: createdKisi, error: kErr } = await supabase
        .from("kisi_kisi")
        .upsert(
          {
            sekolah_id: ws.sekolahId,
            paket_id: resolvedId,
            status: existingKisi?.status === "Terbit" ? "terbit" : "draf",
          },
          { onConflict: "paket_id" }
        )
        .select("*")
        .single();
      if (kErr || !createdKisi) {
        throw new Error(kErr?.message ?? "Gagal membuat kisi-kisi.");
      }
      kisiId = createdKisi.id as string;
    }

    const groupedRows = groupQuestionsToKisiRows(kisiId, pkgQs);
    await supabase.from("kisi_kisi_baris").delete().eq("kisi_id", kisiId);
    if (groupedRows.length > 0) {
      const { error: brErr } = await supabase.from("kisi_kisi_baris").insert(
        groupedRows.map((r) => ({
          sekolah_id: ws.sekolahId,
          kisi_id: kisiId,
          nomor: r.nomor,
          materi: r.materi,
          indikator: r.indikator,
          jumlah_soal: r.jumlahSoal,
        }))
      );
      if (brErr) throw new Error(brErr.message);
    }

    const newKisi: GuruKisiKisi = {
      id: kisiId,
      paketId: resolvedId,
      status: existingKisi?.status ?? "Draf",
      dibuatAt: existingKisi?.dibuatAt ?? new Date().toISOString(),
      diterbitkanAt: existingKisi?.diterbitkanAt ?? null,
      rows: groupedRows,
    };

    const next: GuruWorkspaceData = {
      ...ws,
      packages: ws.packages.map((p) =>
        p.id === resolvedId ? { ...p, status: "Siap" } : p
      ),
      kisiList: existingKisi
        ? ws.kisiList.map((k) => (k.paketId === resolvedId ? newKisi : k))
        : [...ws.kisiList, newKisi],
    };
    saveLocalGuruWorkspace(demoAccountId, next);
    return next;
  }

  const kisiId = existingKisi?.id ?? uid("kisi");
  const groupedRows = groupQuestionsToKisiRows(kisiId, pkgQs);
  const newKisi: GuruKisiKisi = {
    id: kisiId,
    paketId: resolvedId,
    status: existingKisi?.status ?? "Draf",
    dibuatAt: existingKisi?.dibuatAt ?? new Date().toISOString(),
    diterbitkanAt: existingKisi?.diterbitkanAt ?? null,
    rows: groupedRows,
  };

  const next: GuruWorkspaceData = {
    ...ws,
    packages: ws.packages.map((p) =>
      p.id === resolvedId ? { ...p, status: "Siap" } : p
    ),
    kisiList: existingKisi
      ? ws.kisiList.map((k) => (k.paketId === resolvedId ? newKisi : k))
      : [...ws.kisiList, newKisi],
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * F-043: Terbitkan / Tarik ke Draf Kisi-kisi
 */
export async function setKisiPublishStatus(
  workspace: GuruWorkspaceData,
  kisiId: string,
  status: "Draf" | "Terbit",
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const nowIso = new Date().toISOString();

  if (workspace.source === "supabase" && isUuid(kisiId)) {
    const supabase = createClient();
    const { error } = await supabase
      .from("kisi_kisi")
      .update({
        status: status === "Terbit" ? "terbit" : "draf",
        diterbitkan_at: status === "Terbit" ? nowIso : null,
      })
      .eq("id", kisiId);
    if (error) throw new Error(error.message);
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    kisiList: workspace.kisiList.map((k) =>
      k.id === kisiId
        ? {
            ...k,
            status,
            diterbitkanAt: status === "Terbit" ? nowIso : null,
          }
        : k
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * Buat draf Kisi-kisi kosong secara manual sebelum menambah baris (CRUD Kisi-kisi Draf)
 */
export async function createDraftKisi(
  workspace: GuruWorkspaceData,
  paketId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");

  const ensured = await ensurePackageExists(workspace, pkg, demoAccountId);
  const ws = ensured.workspace;
  const resolvedId = ensured.packageId;

  const existing = ws.kisiList.find((k) => k.paketId === resolvedId);
  if (existing) return ws;

  const nowIso = new Date().toISOString();
  let kisiId = uid("kisi");

  if (ws.source === "supabase" && isUuid(resolvedId)) {
    const supabase = createClient();
    const { data: created, error } = await supabase
      .from("kisi_kisi")
      .upsert(
        {
          sekolah_id: ws.sekolahId,
          paket_id: resolvedId,
          status: "draf",
        },
        { onConflict: "paket_id" }
      )
      .select("*")
      .single();
    if (error || !created) {
      throw new Error(error?.message ?? "Gagal membuat draf kisi-kisi.");
    }
    kisiId = created.id as string;
  }

  const newKisi: GuruKisiKisi = {
    id: kisiId,
    paketId: resolvedId,
    status: "Draf",
    dibuatAt: nowIso,
    diterbitkanAt: null,
    rows: [],
  };

  const next: GuruWorkspaceData = {
    ...ws,
    kisiList: [...ws.kisiList, newKisi],
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * Tambah atau ubah satu baris Kisi-kisi (hanya diizinkan selama status masih Draf)
 */
export async function saveKisiRow(
  workspace: GuruWorkspaceData,
  params: {
    kisiId: string;
    rowId?: string;
    materi: string;
    indikator: string;
    jumlahSoal: number;
  },
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const kisi = workspace.kisiList.find((k) => k.id === params.kisiId);
  if (!kisi) throw new Error("Data kisi-kisi tidak ditemukan.");
  if (kisi.status === "Terbit") {
    throw new Error("Kisi-kisi sudah diterbitkan ke siswa. Tarik ke Draf terlebih dahulu untuk mengubah.");
  }

  const materi = params.materi.trim();
  const indikator = params.indikator.trim();
  const jumlahSoal = Math.max(0, Math.floor(Number(params.jumlahSoal) || 0));

  if (!materi) throw new Error("Materi wajib diisi.");
  if (!indikator) throw new Error("Indikator wajib diisi.");

  const existingRow = params.rowId
    ? kisi.rows.find((r) => r.id === params.rowId)
    : undefined;
  const nomor = existingRow?.nomor ?? kisi.rows.length + 1;
  let savedRowId = existingRow?.id ?? uid("krow");

  if (workspace.source === "supabase" && isUuid(kisi.id)) {
    const supabase = createClient();
    if (existingRow && isUuid(existingRow.id)) {
      const { error } = await supabase
        .from("kisi_kisi_baris")
        .update({
          materi,
          indikator,
          jumlah_soal: jumlahSoal,
        })
        .eq("id", existingRow.id);
      if (error) throw new Error(error.message);
    } else {
      const { data: inserted, error } = await supabase
        .from("kisi_kisi_baris")
        .insert({
          sekolah_id: workspace.sekolahId,
          kisi_id: kisi.id,
          nomor,
          materi,
          indikator,
          jumlah_soal: jumlahSoal,
        })
        .select("*")
        .single();
      if (error || !inserted) {
        throw new Error(error?.message ?? "Gagal menyimpan baris kisi-kisi.");
      }
      savedRowId = inserted.id as string;
    }
  }

  const nextRow: GuruKisiRow = {
    id: savedRowId,
    kisiId: kisi.id,
    nomor,
    materi,
    indikator,
    jumlahSoal,
  };

  const nextRows = existingRow
    ? kisi.rows.map((r) => (r.id === savedRowId ? nextRow : r))
    : [...kisi.rows, nextRow];

  const next: GuruWorkspaceData = {
    ...workspace,
    kisiList: workspace.kisiList.map((k) =>
      k.id === kisi.id ? { ...k, rows: nextRows } : k
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * Hapus baris Kisi-kisi & rapikan nomor urut (hanya diizinkan selama Draf)
 */
export async function deleteKisiRow(
  workspace: GuruWorkspaceData,
  params: { kisiId: string; rowId: string },
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const kisi = workspace.kisiList.find((k) => k.id === params.kisiId);
  if (!kisi) throw new Error("Data kisi-kisi tidak ditemukan.");
  if (kisi.status === "Terbit") {
    throw new Error("Kisi-kisi sudah diterbitkan ke siswa. Tarik ke Draf terlebih dahulu untuk menghapus baris.");
  }

  if (workspace.source === "supabase" && isUuid(params.rowId)) {
    const supabase = createClient();
    const { error } = await supabase
      .from("kisi_kisi_baris")
      .delete()
      .eq("id", params.rowId);
    if (error) throw new Error(error.message);
  }

  const remaining = kisi.rows
    .filter((r) => r.id !== params.rowId)
    .sort((a, b) => a.nomor - b.nomor)
    .map((r, idx) => ({ ...r, nomor: idx + 1 }));

  if (workspace.source === "supabase") {
    const supabase = createClient();
    for (const r of remaining) {
      if (isUuid(r.id)) {
        await supabase
          .from("kisi_kisi_baris")
          .update({ nomor: r.nomor })
          .eq("id", r.id);
      }
    }
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    kisiList: workspace.kisiList.map((k) =>
      k.id === kisi.id ? { ...k, rows: remaining } : k
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * Ubah urutan baris Kisi-kisi naik/turun (hanya selama status Draf)
 */
export async function moveKisiRow(
  workspace: GuruWorkspaceData,
  params: { kisiId: string; rowId: string; direction: "up" | "down" },
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const kisi = workspace.kisiList.find((k) => k.id === params.kisiId);
  if (!kisi) throw new Error("Data kisi-kisi tidak ditemukan.");
  if (kisi.status === "Terbit") {
    throw new Error("Tarik ke Draf terlebih dahulu untuk mengubah urutan baris.");
  }

  const sorted = [...kisi.rows].sort((a, b) => a.nomor - b.nomor);
  const idx = sorted.findIndex((r) => r.id === params.rowId);
  if (idx === -1) return workspace;

  const swapIdx = params.direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return workspace;

  const swapped = [...sorted];
  const temp = swapped[idx];
  swapped[idx] = swapped[swapIdx];
  swapped[swapIdx] = temp;

  const renumbered = swapped.map((r, i) => ({ ...r, nomor: i + 1 }));

  if (workspace.source === "supabase") {
    const supabase = createClient();
    for (const r of renumbered) {
      if (isUuid(r.id)) {
        await supabase
          .from("kisi_kisi_baris")
          .update({ nomor: r.nomor })
          .eq("id", r.id);
      }
    }
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    kisiList: workspace.kisiList.map((k) =>
      k.id === kisi.id ? { ...k, rows: renumbered } : k
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * Hapus keseluruhan draf Kisi-kisi (reset sebelum terbit)
 */
export async function deleteDraftKisi(
  workspace: GuruWorkspaceData,
  kisiId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const kisi = workspace.kisiList.find((k) => k.id === kisiId);
  if (!kisi) return workspace;
  if (kisi.status === "Terbit") {
    throw new Error("Kisi-kisi berstatus Terbit tidak dapat dihapus. Tarik ke Draf terlebih dahulu.");
  }

  if (workspace.source === "supabase" && isUuid(kisi.id)) {
    const supabase = createClient();
    await supabase.from("kisi_kisi_baris").delete().eq("kisi_id", kisi.id);
    const { error } = await supabase.from("kisi_kisi").delete().eq("id", kisi.id);
    if (error) throw new Error(error.message);
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    kisiList: workspace.kisiList.filter((k) => k.id !== kisiId),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * F-046: Hitung Ulang Nilai Paket Soal dari Jawaban Tersimpan
 */
export async function recalculateAndSaveScores(
  workspace: GuruWorkspaceData,
  paketId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkgQs = workspace.questions.filter((q) => q.paketId === paketId);
  const updatedRows = computePackageScoresLocal(
    paketId,
    pkgQs,
    workspace.scoreRows,
    workspace.studentAnswers
  );

  if (workspace.source === "supabase" && isUuid(paketId)) {
    const supabase = createClient();
    const { error: rpcErr } = await supabase.rpc("hitung_nilai_paket", {
      p_paket_id: paketId,
    });
    if (rpcErr) {
      const targetRows = updatedRows.filter(
        (r) => r.paketId === paketId && isUuid(r.pengerjaanId)
      );
      if (targetRows.length > 0) {
        const { error } = await supabase.from("nilai_pengerjaan").upsert(
          targetRows.map((r) => ({
            pengerjaan_id: r.pengerjaanId,
            sekolah_id: workspace.sekolahId,
            jumlah_benar: r.correctCount,
            jumlah_soal: r.totalQuestions,
            nilai: r.score,
            dihitung_at: r.calculatedAt ?? new Date().toISOString(),
          }))
        );
        if (error) throw new Error(error.message);
      }
    }
  }

  const next: GuruWorkspaceData = {
    ...workspace,
    scoreRows: updatedRows,
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * F-047: Umumkan Nilai per Mapel/Paket
 */
export async function announcePackageScores(
  workspace: GuruWorkspaceData,
  paketId: string,
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");

  // Pastikan nilai sudah terhitung sebelum diumumkan
  const synced = await recalculateAndSaveScores(workspace, paketId, demoAccountId);
  const nowIso = new Date().toISOString();

  if (synced.source === "supabase" && isUuid(paketId)) {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("paket_soal")
      .update({
        status_nilai: "diumumkan",
        diumumkan_at: nowIso,
        diumumkan_oleh: userRes.user?.id ?? null,
        updated_at: nowIso,
      })
      .eq("id", paketId);
    if (error) throw new Error(error.message);

    await supabase.from("riwayat_aktivitas").insert({
      sekolah_id: synced.sekolahId,
      pelaku_id: userRes.user?.id ?? null,
      pelaku_peran: "guru",
      aksi: "Umumkan Nilai",
      detail: {
        actor_name: synced.teacher.fullName,
        target_type: "paket_soal",
        target_id: paketId,
        detail: `Mengumumkan nilai ${pkg.subjectShort} untuk ${pkg.examName}`,
      },
    });
  }

  const next: GuruWorkspaceData = {
    ...synced,
    packages: synced.packages.map((p) =>
      p.id === paketId
        ? {
            ...p,
            scoreStatus: "Diumumkan",
            publishedAt: nowIso,
            publishedBy: synced.teacher.fullName,
          }
        : p
    ),
  };
  saveLocalGuruWorkspace(demoAccountId, next);
  return next;
}

/**
 * F-048: Perbaiki Kunci Jawaban (hanya aktif saat status nilai Ditahan)
 */
export async function applyAnswerKeyFix(
  workspace: GuruWorkspaceData,
  params: { paketId: string; soalId: string; newOptionLabel: OptionLabel },
  demoAccountId: "guru-2" | "guru-1"
): Promise<GuruWorkspaceData> {
  const pkg = workspace.packages.find((p) => p.id === params.paketId);
  if (!pkg) throw new Error("Paket soal tidak ditemukan.");
  if (pkg.scoreStatus === "Diumumkan") {
    throw new Error("Nilai sudah diumumkan. Perbaikan kunci hanya aktif saat status nilai Ditahan.");
  }

  const targetQ = workspace.questions.find((q) => q.id === params.soalId);
  if (!targetQ) throw new Error("Soal tidak ditemukan.");
  const newOpt = targetQ.options.find((o) => o.label === params.newOptionLabel);
  if (!newOpt) throw new Error("Opsi kunci baru tidak ditemukan.");
  if (targetQ.correctOptionLabel === params.newOptionLabel) {
    throw new Error("Kunci jawaban baru sama dengan kunci saat ini.");
  }

  const nowIso = new Date().toISOString();
  const oldOptionId = targetQ.correctOptionId;
  const oldLabel = targetQ.correctOptionLabel;

  if (workspace.source === "supabase" && isUuid(targetQ.id) && isUuid(newOpt.id)) {
    const supabase = createClient();
    const { data: userRes } = await supabase.auth.getUser();

    const { error: kErr } = await supabase
      .from("kunci_soal")
      .upsert({
        soal_id: targetQ.id,
        sekolah_id: workspace.sekolahId,
        opsi_id: newOpt.id,
      });
    if (kErr) throw new Error(kErr.message);

    await supabase.from("riwayat_kunci").insert({
      sekolah_id: workspace.sekolahId,
      soal_id: targetQ.id,
      opsi_lama: isUuid(oldOptionId) ? oldOptionId : null,
      opsi_baru: newOpt.id,
      diubah_oleh: userRes.user?.id ?? null,
      diubah_at: nowIso,
    });

    await supabase.from("riwayat_aktivitas").insert({
      sekolah_id: workspace.sekolahId,
      pelaku_id: userRes.user?.id ?? null,
      pelaku_peran: "guru",
      aksi: "Perbaiki Kunci",
      detail: {
        actor_name: workspace.teacher.fullName,
        target_type: "soal",
        target_id: targetQ.id,
        detail: `Mengubah kunci soal no. ${targetQ.nomor} (${pkg.subjectShort} - ${pkg.examName}) dari ${oldLabel} menjadi ${params.newOptionLabel}`,
      },
    });
  }

  const updatedQuestions = workspace.questions.map((q) =>
    q.id === targetQ.id
      ? {
          ...q,
          correctOptionLabel: params.newOptionLabel,
          correctOptionId: newOpt.id,
        }
      : q
  );

  const historyEntry: GuruKeyChangeHistory = {
    id: uid("rk"),
    soalId: targetQ.id,
    paketId: params.paketId,
    questionNumber: targetQ.nomor,
    questionExcerpt: targetQ.teks.slice(0, 80),
    oldOptionId,
    newOptionId: newOpt.id,
    oldLabel,
    newLabel: params.newOptionLabel,
    changedByName: workspace.teacher.fullName,
    changedAt: nowIso,
  };

  const withUpdatedKey: GuruWorkspaceData = {
    ...workspace,
    questions: updatedQuestions,
    keyHistory: [historyEntry, ...workspace.keyHistory],
  };

  // Hitung ulang semua nilai pengerjaan pada paket ini
  return await recalculateAndSaveScores(withUpdatedKey, params.paketId, demoAccountId);
}
