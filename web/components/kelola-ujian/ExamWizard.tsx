"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  Shuffle,
  Trash2,
  Users,
} from "lucide-react";
import { buildScheduleMatrix, SCHEDULE_CLASS_PALETTE } from "@/lib/export-utils";
import {
  detectAllocationIssues,
  generateQrToken,
  randomizeSessionAllocation,
  uid,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import type {
  ExamBundle,
  ExamCard,
  ExamScheduleCell,
  ExamSession,
  ExamTimeSlot,
} from "@/lib/types/cbt";

interface ExamWizardProps {
  bundle: ExamBundle;
  workspace: CbtWorkspaceData;
  onUpdateBundle: (next: ExamBundle, logAction?: { action: string; detail: string }) => void;
  onClose: () => void;
}

function formatLocalDateIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function enumerateDates(start: string, end: string): string[] {
  if (!start || !end || end < start) return start ? [start] : [];
  const res: string[] = [];
  const cur = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  let guard = 0;
  while (cur <= last && guard < 31) {
    res.push(formatLocalDateIso(cur));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return res;
}

const INPUT_CLASS =
  "w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]";

const INPUT_STYLE = {
  backgroundColor: "var(--bg-panel)",
  borderColor: "var(--border-subtle)",
  color: "var(--text-primary)",
};

const ID_DAYS = ["MINGGU", "SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU"];
const ID_MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

function formatDateCol(iso: string): { iso: string; dayName: string; shortDate: string } {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { iso, dayName: iso, shortDate: "" };
  return {
    iso,
    dayName: ID_DAYS[d.getDay()] ?? iso,
    shortDate: `${String(d.getDate()).padStart(2, "0")}-${ID_MONTHS_SHORT[d.getMonth()] ?? ""}-${String(d.getFullYear()).slice(-2)}`,
  };
}

function formatTimeDot(t: string): string {
  return t.slice(0, 5).replace(":", ".");
}

export function ExamWizard({ bundle, workspace, onUpdateBundle, onClose }: ExamWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [allocView, setAllocView] = useState<"pengawas" | "ruangan" | "kelas">("pengawas");
  const [classSearch, setClassSearch] = useState("");
  const [classGradeFilter, setClassGradeFilter] = useState<string>("all");
  const [roomSearch, setRoomSearch] = useState("");
  const [proctorSearch, setProctorSearch] = useState("");
  const dates = useMemo(
    () => enumerateDates(bundle.exam.start_date, bundle.exam.end_date),
    [bundle.exam.start_date, bundle.exam.end_date]
  );
  const dateHeaders = useMemo(() => dates.map(formatDateCol), [dates]);
  const [activeSessionId, setActiveSessionId] = useState<string>(bundle.sessions[0]?.id ?? "");
  const [lockError, setLockError] = useState<string>("");

  const currentSession =
    bundle.sessions.find((s) => s.id === activeSessionId) ?? bundle.sessions[0] ?? null;

  const issues = useMemo(
    () => detectAllocationIssues(bundle, workspace.students, workspace.rooms, workspace.teachers),
    [bundle, workspace.students, workspace.rooms, workspace.teachers]
  );

  const participatingClassIds = useMemo(
    () => Array.from(new Set(bundle.sessions.flatMap((s) => s.class_ids))),
    [bundle.sessions]
  );
  const participatingClasses = useMemo(
    () => workspace.classes.filter((c) => participatingClassIds.includes(c.id)),
    [workspace.classes, participatingClassIds]
  );

  const packageStatusMap = useMemo(() => {
    const map = new Map<string, "Siap" | "Belum">();
    for (const pkg of bundle.questionPackages) {
      map.set(`${pkg.subject_id}:${pkg.teacher_id}`, pkg.status);
    }
    return map;
  }, [bundle.questionPackages]);

  // Step 1 handlers (Mode ASAJ / Serentak: matriks persis seperti jadwal cetak)
  const updateExamField = (patch: Partial<ExamBundle["exam"]>) => {
    onUpdateBundle({ ...bundle, exam: { ...bundle.exam, ...patch } });
  };

  // Distinct period rows (Jam ke-1, Jam ke-2, ...) derived from timeSlots
  const periodRows = useMemo(() => {
    const map = new Map<number, { period_number: number; start_time: string; end_time: string }>();
    for (const ts of bundle.timeSlots) {
      if (!map.has(ts.period_number)) {
        map.set(ts.period_number, {
          period_number: ts.period_number,
          start_time: ts.start_time.slice(0, 5),
          end_time: ts.end_time.slice(0, 5),
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.period_number - b.period_number);
  }, [bundle.timeSlots]);

  const ensureBaseSession = (): ExamSession => {
    return (
      bundle.sessions[0] ?? {
        id: uid("ses"),
        exam_id: bundle.exam.id,
        name: "Sesi 1",
        session_date: bundle.exam.start_date,
        start_time: "07:30",
        end_time: "11:00",
        sort_order: 1,
        class_ids: [],
        excluded_proctor_ids: [],
      }
    );
  };

  const toggleParticipatingClass = (classId: string) => {
    const base = ensureBaseSession();
    const exists = participatingClassIds.includes(classId);
    const nextClassIds = exists
      ? participatingClassIds.filter((id) => id !== classId)
      : [...participatingClassIds, classId];

    const updatedSessions =
      bundle.sessions.length === 0
        ? [{ ...base, class_ids: nextClassIds }]
        : bundle.sessions.map((s, idx) =>
            idx === 0
              ? { ...s, class_ids: exists ? s.class_ids.filter((id) => id !== classId) : Array.from(new Set([...s.class_ids, classId])) }
              : exists
                ? { ...s, class_ids: s.class_ids.filter((id) => id !== classId) }
                : s
          );

    onUpdateBundle({ ...bundle, sessions: updatedSessions });
  };

  const toggleClassesBatch = (classIds: string[], select: boolean) => {
    if (classIds.length === 0) return;
    const base = ensureBaseSession();
    const batchSet = new Set(classIds);
    const updatedSessions =
      bundle.sessions.length === 0
        ? [{ ...base, class_ids: select ? classIds : [] }]
        : bundle.sessions.map((s, idx) => {
            if (idx === 0) {
              const nextIds = select
                ? Array.from(new Set([...s.class_ids, ...classIds]))
                : s.class_ids.filter((id) => !batchSet.has(id));
              return { ...s, class_ids: nextIds };
            }
            return select ? s : { ...s, class_ids: s.class_ids.filter((id) => !batchSet.has(id)) };
          });
    onUpdateBundle({ ...bundle, sessions: updatedSessions });
  };

  const setAllParticipatingClasses = (selectAll: boolean) => {
    const base = ensureBaseSession();
    const targetIds = selectAll ? workspace.classes.map((c) => c.id) : [];
    const updatedSessions =
      bundle.sessions.length === 0
        ? [{ ...base, class_ids: targetIds }]
        : bundle.sessions.map((s, idx) => (idx === 0 ? { ...s, class_ids: targetIds } : selectAll ? s : { ...s, class_ids: [] }));
    onUpdateBundle({ ...bundle, sessions: updatedSessions });
  };

  const groupedClasses = useMemo(() => {
    const gradeOrder = ["X", "XI", "XII", "XIII"];
    const map = new Map<string, typeof workspace.classes>();
    for (const cls of workspace.classes) {
      const grade = (cls.grade_level || cls.name.split(/\s+/)[0] || "Lainnya").toUpperCase();
      if (!map.has(grade)) map.set(grade, []);
      map.get(grade)!.push(cls);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => {
        const ia = gradeOrder.indexOf(a);
        const ib = gradeOrder.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b);
      })
      .map(([grade, items]) => ({
        grade,
        items: [...items].sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, [workspace.classes]);

  const filteredGroupedClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return groupedClasses
      .filter((g) => classGradeFilter === "all" || g.grade === classGradeFilter)
      .map((g) => ({
        ...g,
        items: g.items.filter((cls) => !q || cls.name.toLowerCase().includes(q)),
      }))
      .filter((g) => g.items.length > 0);
  }, [groupedClasses, classGradeFilter, classSearch]);

  const addPeriodRow = () => {
    const base = ensureBaseSession();
    const nextPeriod = periodRows.length > 0 ? periodRows[periodRows.length - 1].period_number + 1 : 1;
    const prev = periodRows[periodRows.length - 1];
    const defaultStart = prev ? prev.end_time : "07:30";
    const [sh, sm] = defaultStart.split(":").map((n) => Number(n) || 0);
    const endTotalMin = sh * 60 + sm + 90;
    const defaultEnd = `${String(Math.min(23, Math.floor(endTotalMin / 60))).padStart(2, "0")}:${String(endTotalMin % 60).padStart(2, "0")}`;

    const targetDates = dates.length > 0 ? dates : [bundle.exam.start_date];
    const newSlots: ExamTimeSlot[] = targetDates.map((d) => ({
      id: uid("slt"),
      exam_id: bundle.exam.id,
      session_id: base.id,
      slot_date: d,
      period_number: nextPeriod,
      start_time: defaultStart,
      end_time: defaultEnd,
    }));

    onUpdateBundle({
      ...bundle,
      sessions: bundle.sessions.length === 0 ? [base] : bundle.sessions,
      timeSlots: [...bundle.timeSlots, ...newSlots],
    });
  };

  const updatePeriodTime = (periodNumber: number, patch: { start_time?: string; end_time?: string }) => {
    const nextSlots = bundle.timeSlots.map((ts) => {
      if (ts.period_number !== periodNumber) return ts;
      const start = patch.start_time ?? ts.start_time;
      let end = patch.end_time ?? ts.end_time;
      if (end && start && end <= start) {
        if (patch.start_time) {
          // Geser jam selesai +60 menit agar tetap setelah jam mulai
          const [sh, sm] = start.split(":").map((n) => Number(n) || 0);
          const total = Math.min(23 * 60 + 59, sh * 60 + sm + 60);
          end = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
        } else {
          // Jika user mengubah jam selesai ke sebelum jam mulai, tahan minimal +1 menit
          const [sh, sm] = start.split(":").map((n) => Number(n) || 0);
          const total = Math.min(23 * 60 + 59, sh * 60 + sm + 1);
          end = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
        }
      }
      return { ...ts, start_time: start, end_time: end };
    });
    onUpdateBundle({ ...bundle, timeSlots: nextSlots });
  };

  const removePeriodRow = (periodNumber: number) => {
    const removedSlotIds = new Set(
      bundle.timeSlots.filter((ts) => ts.period_number === periodNumber).map((ts) => ts.id)
    );
    onUpdateBundle({
      ...bundle,
      timeSlots: bundle.timeSlots.filter((ts) => ts.period_number !== periodNumber),
      scheduleCells: bundle.scheduleCells.filter((c) => !removedSlotIds.has(c.time_slot_id)),
    });
  };

  const setMatrixCell = (dateIso: string, periodNumber: number, classId: string, subjectId: string) => {
    const periodMeta = periodRows.find((p) => p.period_number === periodNumber);
    let slot = bundle.timeSlots.find(
      (ts) => ts.slot_date === dateIso && ts.period_number === periodNumber
    );
    let nextTimeSlots = bundle.timeSlots;
    let nextSessions = bundle.sessions;

    if (!slot) {
      if (!subjectId) return;
      const base = ensureBaseSession();
      if (bundle.sessions.length === 0) nextSessions = [base];
      slot = {
        id: uid("slt"),
        exam_id: bundle.exam.id,
        session_id: base.id,
        slot_date: dateIso,
        period_number: periodNumber,
        start_time: periodMeta?.start_time ?? "07:30",
        end_time: periodMeta?.end_time ?? "09:00",
      };
      nextTimeSlots = [...bundle.timeSlots, slot];
    }

    const existing = bundle.scheduleCells.find(
      (c) => c.time_slot_id === slot!.id && c.class_id === classId
    );
    if (!subjectId) {
      onUpdateBundle({
        ...bundle,
        sessions: nextSessions,
        timeSlots: nextTimeSlots,
        scheduleCells: bundle.scheduleCells.filter(
          (c) => !(c.time_slot_id === slot!.id && c.class_id === classId)
        ),
      });
      return;
    }

    const matchingTeachers = workspace.teachers.filter((t) => t.subject_ids.includes(subjectId));
    const autoTeacherId = matchingTeachers.length === 1 ? matchingTeachers[0].id : null;

    const nextCells = existing
      ? bundle.scheduleCells.map((c) =>
          c.id === existing.id ? { ...c, subject_id: subjectId, teacher_id: autoTeacherId } : c
        )
      : [
          ...bundle.scheduleCells,
          {
            id: uid("cel"),
            exam_id: bundle.exam.id,
            time_slot_id: slot.id,
            class_id: classId,
            subject_id: subjectId,
            teacher_id: autoTeacherId,
            question_package_id: null,
          } satisfies ExamScheduleCell,
        ];

    onUpdateBundle({
      ...bundle,
      sessions: nextSessions,
      timeSlots: nextTimeSlots,
      scheduleCells: nextCells,
    });
  };

  const setCellTeacher = (cellId: string, teacherId: string) => {
    onUpdateBundle({
      ...bundle,
      scheduleCells: bundle.scheduleCells.map((c) =>
        c.id === cellId ? { ...c, teacher_id: teacherId || null } : c
      ),
    });
  };

  // Step 2 handlers
  const sessionRooms = currentSession
    ? bundle.roomAssignments.filter((ra) => ra.session_id === currentSession.id)
    : [];
  const selectedRoomIds = Array.from(new Set(sessionRooms.map((ra) => ra.room_id)));
  const uniqueSessionRooms = selectedRoomIds.map((roomId) => ({
    room_id: roomId,
    assignments: sessionRooms
      .filter((ra) => ra.room_id === roomId)
      .sort((a, b) => (a.session_date ?? "").localeCompare(b.session_date ?? "")),
  }));

  const setAllRoomsForSession = (selectAll: boolean) => {
    if (!currentSession) return;
    if (!selectAll) {
      onUpdateBundle({
        ...bundle,
        roomAssignments: bundle.roomAssignments.filter((ra) => ra.session_id !== currentSession.id),
        studentAssignments: bundle.studentAssignments.filter((sa) => sa.session_id !== currentSession.id),
      });
      return;
    }
    const existingSet = new Set(selectedRoomIds);
    const targetDates = dates.length > 0 ? dates : [currentSession.session_date];
    const additions = workspace.rooms
      .filter((rm) => !existingSet.has(rm.id))
      .flatMap((rm) =>
        targetDates.map((d) => ({
          id: uid("ra"),
          exam_id: bundle.exam.id,
          session_id: currentSession.id,
          session_date: d,
          room_id: rm.id,
          proctor_teacher_id: null,
        }))
      );
    onUpdateBundle({
      ...bundle,
      roomAssignments: [...bundle.roomAssignments, ...additions],
    });
  };

  const toggleRoomForSession = (roomId: string) => {
    if (!currentSession) return;
    const exists = selectedRoomIds.includes(roomId);
    if (exists) {
      onUpdateBundle({
        ...bundle,
        roomAssignments: bundle.roomAssignments.filter(
          (ra) => !(ra.session_id === currentSession.id && ra.room_id === roomId)
        ),
        studentAssignments: bundle.studentAssignments.filter(
          (sa) => !(sa.session_id === currentSession.id && sa.room_id === roomId)
        ),
      });
    } else {
      const targetDates = dates.length > 0 ? dates : [currentSession.session_date];
      onUpdateBundle({
        ...bundle,
        roomAssignments: [
          ...bundle.roomAssignments,
          ...targetDates.map((d) => ({
            id: uid("ra"),
            exam_id: bundle.exam.id,
            session_id: currentSession.id,
            session_date: d,
            room_id: roomId,
            proctor_teacher_id: null,
          })),
        ],
      });
    }
  };

  const updateSession = (sessionId: string, patch: Partial<ExamSession>) => {
    onUpdateBundle({
      ...bundle,
      sessions: bundle.sessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
    });
  };

  const toggleExcludedProctor = (teacherId: string) => {
    if (!currentSession) return;
    const exists = currentSession.excluded_proctor_ids.includes(teacherId);
    updateSession(currentSession.id, {
      excluded_proctor_ids: exists
        ? currentSession.excluded_proctor_ids.filter((id) => id !== teacherId)
        : [...currentSession.excluded_proctor_ids, teacherId],
    });
  };

  const handleRandomize = () => {
    if (!currentSession || selectedRoomIds.length === 0) return;
    const { roomAssignments, studentAssignments } = randomizeSessionAllocation({
      examId: bundle.exam.id,
      session: currentSession,
      selectedRoomIds,
      dates,
      students: workspace.students,
      teachers: workspace.teachers,
      scheduleCells: bundle.scheduleCells,
      timeSlots: bundle.timeSlots,
    });
    onUpdateBundle({
      ...bundle,
      roomAssignments: [
        ...bundle.roomAssignments.filter((ra) => ra.session_id !== currentSession.id),
        ...roomAssignments,
      ],
      studentAssignments: [
        ...bundle.studentAssignments.filter((sa) => sa.session_id !== currentSession.id),
        ...studentAssignments,
      ],
    });
  };

  const changeRoomProctor = (roomAssignId: string, teacherId: string) => {
    onUpdateBundle({
      ...bundle,
      roomAssignments: bundle.roomAssignments.map((ra) =>
        ra.id === roomAssignId ? { ...ra, proctor_teacher_id: teacherId || null } : ra
      ),
    });
  };

  const moveStudentToRoom = (studentAssignId: string, targetRoomId: string) => {
    onUpdateBundle({
      ...bundle,
      studentAssignments: bundle.studentAssignments.map((sa) =>
        sa.id === studentAssignId ? { ...sa, room_id: targetRoomId } : sa
      ),
    });
  };

  const handleLockAndPublish = () => {
    if (issues.length > 0) {
      setLockError("Kunci Pembagian ditolak: selesaikan semua masalah pembagian terlebih dahulu.");
      return;
    }
    const participatingStudentIds = Array.from(
      new Set(bundle.studentAssignments.map((sa) => sa.student_id))
    );
    const existingActiveStudentIds = new Set(
      bundle.cards.filter((c) => c.is_active).map((c) => c.student_id)
    );
    const newCards: ExamCard[] = participatingStudentIds
      .filter((sid) => !existingActiveStudentIds.has(sid))
      .map((sid) => ({
        id: uid("crd"),
        exam_id: bundle.exam.id,
        student_id: sid,
        qr_token: generateQrToken(),
        is_active: true,
        reprint_count: 0,
        issued_at: new Date().toISOString(),
        revoked_at: null,
      }));

    onUpdateBundle(
      {
        ...bundle,
        exam: {
          ...bundle.exam,
          status: "Siap",
          locked_at: new Date().toISOString(),
        },
        cards: [...bundle.cards, ...newCards],
      },
      {
        action: "Kunci Pembagian",
        detail: `Mengunci pembagian ${bundle.exam.name} (${participatingStudentIds.length} peserta, ${newCards.length} kartu QR baru)`,
      }
    );
    onClose();
  };

  const missingTeacherCells = useMemo(() => {
    const classMap = new Map(workspace.classes.map((c) => [c.id, c]));
    const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
    const slotMap = new Map(bundle.timeSlots.map((s) => [s.id, s]));
    return bundle.scheduleCells
      .filter((c) => !c.teacher_id)
      .map((c) => {
        const cls = classMap.get(c.class_id);
        const subj = subjectMap.get(c.subject_id);
        const slot = slotMap.get(c.time_slot_id);
        const d = slot ? formatDateCol(slot.slot_date) : null;
        return {
          id: c.id,
          label: `${cls?.name ?? "Kelas"} • ${subj?.short_name ?? "Mapel"}${d ? ` (${d.dayName}, ${d.shortDate}` : ""}${slot ? ` Jam ke-${slot.period_number})` : d ? ")" : ""}`,
        };
      });
  }, [bundle.scheduleCells, bundle.timeSlots, workspace.classes, workspace.subjects]);

  const handleStepChange = (target: 1 | 2 | 3) => {
    if (target > 1 && missingTeacherCells.length > 0) {
      setStep(1);
      return;
    }
    setStep(target);
  };

  const uniqueCellsWithStatus = bundle.scheduleCells.map((cell) => {
    const key = cell.teacher_id ? `${cell.subject_id}:${cell.teacher_id}` : "";
    const status = key ? packageStatusMap.get(key) ?? "Belum" : "Belum";
    return { cell, status };
  });
  const unreadyCount = uniqueCellsWithStatus.filter((x) => x.status === "Belum").length;
  const totalUniqueStudents = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;
  const totalUniqueRooms = new Set(bundle.roomAssignments.map((r) => r.room_id)).size;
  const previewMatrix = useMemo(
    () => buildScheduleMatrix(bundle, workspace.classes, workspace.subjects),
    [bundle, workspace.classes, workspace.subjects]
  );

  const stepsMeta = [
    { num: 1 as const, title: "Jadwal & Kisi Mapel", sub: "Info, kelas & jam ujian" },
    { num: 2 as const, title: "Ruangan & Pengawas", sub: "Acak & atur manual" },
    { num: 3 as const, title: "Cek & Kunci", sub: "Terbitkan kartu QR" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Top Bar: Back + Draft Badge + Connected Stepper */}
      <div className="surface-card overflow-hidden">
        <div className="h-1.5 w-full" style={{ backgroundColor: "#DDA458" }} />
        <div className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4" style={{ borderColor: "var(--divider)" }}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Daftar Ujian
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                  {bundle.exam.name || "Ujian Baru"}
                </span>
                <span className="tint-amber rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  {bundle.exam.status}
                </span>
                <span className="tint-emerald inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                  <Check className="h-3 w-3" />
                  Tersimpan otomatis
                </span>
              </div>
            </div>
          </div>

          {/* Clickable Connected Stepper */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {stepsMeta.map((item) => {
              const isActive = step === item.num;
              const isCompleted = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => handleStepChange(item.num)}
                  disabled={item.num > 1 && missingTeacherCells.length > 0}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                    item.num > 1 && missingTeacherCells.length > 0
                      ? "cursor-not-allowed opacity-55"
                      : "cursor-pointer"
                  } ${isActive ? "tint-teal" : isCompleted ? "tint-emerald" : ""}`}
                  style={{
                    backgroundColor: isActive || isCompleted ? undefined : "var(--bg-panel)",
                    borderColor: isActive
                      ? "#81B4B5"
                      : isCompleted
                        ? "#5EC2B4"
                        : "var(--border-subtle)",
                  }}
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold"
                    style={{
                      backgroundColor: isActive
                        ? "var(--btn-primary-bg)"
                        : isCompleted
                          ? "#1A6B5F"
                          : "var(--bg-soft)",
                      color: isActive
                        ? "var(--btn-primary-text)"
                        : isCompleted
                          ? "#FFFFFF"
                          : "var(--text-secondary)",
                    }}
                  >
                    {isCompleted ? <Check className="h-4 w-4" /> : item.num}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] opacity-75">
                      {item.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* STEP 1: Jadwal & Kisi Mapel */}
      {step === 1 && (
        <div className="flex flex-col gap-5">
          {/* Informasi Ujian */}
          <div className="surface-card p-5">
            <div className="mb-4 flex items-center gap-3">
              <div className="tint-teal flex h-9 w-9 items-center justify-center rounded-xl">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Informasi Ujian
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Isi nama ujian dan rentang tanggal pelaksanaan.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Nama Ujian
                </label>
                <input
                  type="text"
                  value={bundle.exam.name}
                  onChange={(e) => updateExamField({ name: e.target.value })}
                  placeholder="Contoh: ASAJ Genap 2026"
                  className={INPUT_CLASS}
                  style={INPUT_STYLE}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={bundle.exam.start_date}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    if (!nextStart) return;
                    const nextEnd =
                      bundle.exam.end_date && bundle.exam.end_date < nextStart
                        ? nextStart
                        : bundle.exam.end_date || nextStart;
                    updateExamField({ start_date: nextStart, end_date: nextEnd });
                  }}
                  className={INPUT_CLASS}
                  style={INPUT_STYLE}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  min={bundle.exam.start_date || undefined}
                  value={bundle.exam.end_date}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    if (!nextEnd) return;
                    updateExamField({
                      end_date:
                        bundle.exam.start_date && nextEnd < bundle.exam.start_date
                          ? bundle.exam.start_date
                          : nextEnd,
                    });
                  }}
                  className={INPUT_CLASS}
                  style={INPUT_STYLE}
                />
              </div>
            </div>
          </div>

          {/* Kelas Peserta & Jam Ke- (Mode ASAJ / Serentak) */}
          <div className="surface-card p-5 space-y-5">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="tint-amber flex h-9 w-9 items-center justify-center rounded-xl">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      Kelas Peserta
                    </h3>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Cari, saring per tingkat, atau pilih satu tingkat sekaligus.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                    {participatingClasses.length} / {workspace.classes.length} dipilih
                  </span>
                  {workspace.classes.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAllParticipatingClasses(
                          participatingClasses.length < workspace.classes.length
                        )
                      }
                      className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:opacity-80 cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-panel)",
                        borderColor: "var(--border-subtle)",
                        color: "#81B4B5",
                      }}
                    >
                      {participatingClasses.length < workspace.classes.length
                        ? "Pilih semua"
                        : "Kosongkan"}
                    </button>
                  )}
                </div>
              </div>

              {/* Search & Filter Tingkat */}
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <div className="relative flex min-w-[200px] flex-1 max-w-xs items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                    style={{ color: "var(--text-muted)" }}
                  />
                  <input
                    type="text"
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    placeholder="Cari nama kelas..."
                    aria-label="Cari kelas peserta"
                    className="w-full rounded-xl border py-1.5 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                    style={INPUT_STYLE}
                  />
                </div>
                {groupedClasses.length > 1 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setClassGradeFilter("all")}
                      className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer"
                      style={{
                        backgroundColor:
                          classGradeFilter === "all" ? "var(--btn-primary-bg)" : "var(--bg-panel)",
                        color:
                          classGradeFilter === "all" ? "var(--btn-primary-text)" : "var(--text-secondary)",
                        borderColor:
                          classGradeFilter === "all" ? "var(--btn-primary-bg)" : "var(--border-subtle)",
                      }}
                    >
                      Semua
                    </button>
                    {groupedClasses.map((g) => {
                      const active = classGradeFilter === g.grade;
                      return (
                        <button
                          key={g.grade}
                          type="button"
                          onClick={() => setClassGradeFilter(g.grade)}
                          className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer"
                          style={{
                            backgroundColor: active ? "var(--btn-primary-bg)" : "var(--bg-panel)",
                            color: active ? "var(--btn-primary-text)" : "var(--text-secondary)",
                            borderColor: active ? "var(--btn-primary-bg)" : "var(--border-subtle)",
                          }}
                        >
                          Tingkat {g.grade}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Daftar Kelas Dikelompokkan per Tingkat (tanpa kotak pembungkus ganda) */}
              <div className="max-h-64 overflow-y-auto pr-1">
                {filteredGroupedClasses.length === 0 ? (
                  <div className="py-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                    Tidak ada kelas yang cocok dengan pencarian.
                  </div>
                ) : (
                  filteredGroupedClasses.map((group, groupIdx) => {
                    const groupIds = group.items.map((c) => c.id);
                    const selectedCount = groupIds.filter((id) =>
                      participatingClassIds.includes(id)
                    ).length;
                    const allGroupSelected = selectedCount === groupIds.length;
                    return (
                      <div
                        key={group.grade}
                        className={`space-y-2 py-3 first:pt-1 last:pb-0 ${groupIdx > 0 ? "border-t" : ""}`}
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <span
                            className="text-[11px] font-extrabold uppercase tracking-wider"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Kelas {group.grade}{" "}
                            <span className="font-semibold normal-case tabular-nums">
                              ({selectedCount}/{group.items.length})
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleClassesBatch(groupIds, !allGroupSelected)}
                            className="text-[11px] font-bold underline-offset-2 hover:underline cursor-pointer"
                            style={{ color: "#81B4B5" }}
                          >
                            {allGroupSelected ? `Hapus tingkat ${group.grade}` : `Pilih tingkat ${group.grade}`}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                          {group.items.map((cls) => {
                            const checked = participatingClassIds.includes(cls.id);
                            return (
                              <button
                                key={cls.id}
                                type="button"
                                onClick={() => toggleParticipatingClass(cls.id)}
                                className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer"
                                style={{
                                  backgroundColor: checked ? "var(--btn-primary-bg)" : "var(--bg-panel)",
                                  color: checked ? "var(--btn-primary-text)" : "var(--text-secondary)",
                                  borderColor: checked ? "var(--btn-primary-bg)" : "var(--border-subtle)",
                                }}
                              >
                                <span
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                  style={{
                                    backgroundColor: checked ? "rgba(255,255,255,0.22)" : "transparent",
                                    borderColor: checked ? "transparent" : "var(--border-subtle)",
                                  }}
                                >
                                  {checked && <Check className="h-3 w-3" />}
                                </span>
                                <span className="truncate">{cls.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="border-t pt-4" style={{ borderColor: "var(--divider)" }}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="tint-emerald flex h-9 w-9 items-center justify-center rounded-xl">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      Jam Ke- &amp; Pukul
                    </h3>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Berlaku otomatis untuk seluruh hari ujian.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addPeriodRow}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                  style={{ backgroundColor: "#1A6B5F" }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Jam Ke-
                </button>
              </div>

              {periodRows.length === 0 ? (
                <div
                  className="rounded-xl border border-dashed px-4 py-3 text-xs"
                  style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
                >
                  Belum ada jam ujian. Klik <strong>+ Tambah Jam Ke-</strong> (contoh: Jam ke-1 pukul 07.30 – 09.00).
                </div>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {periodRows.map((p) => (
                    <div
                      key={p.period_number}
                      className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                      style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                    >
                      <span className="font-extrabold whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
                        Jam ke-{p.period_number}
                      </span>
                      <input
                        type="time"
                        value={p.start_time}
                        onChange={(e) => updatePeriodTime(p.period_number, { start_time: e.target.value })}
                        className="rounded-lg border px-2 py-1 text-[11px]"
                        style={INPUT_STYLE}
                      />
                      <span style={{ color: "var(--text-muted)" }}>–</span>
                      <input
                        type="time"
                        min={p.start_time}
                        value={p.end_time}
                        onChange={(e) => updatePeriodTime(p.period_number, { end_time: e.target.value })}
                        className="rounded-lg border px-2 py-1 text-[11px]"
                        style={INPUT_STYLE}
                      />
                      <button
                        type="button"
                        onClick={() => removePeriodRow(p.period_number)}
                        aria-label={`Hapus Jam ke-${p.period_number}`}
                        className="tint-coral inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer hover:opacity-80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Matriks Jadwal Mapel (persis seperti jadwal cetak resmi ASAJ) */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Jadwal Pelaksanaan (Format Cetak Resmi)
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Isi mapel langsung di sel yang sesuai. Kosong (abu-abu) = kelas tidak ada ujian pada jam &amp; hari itu.
                </p>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-bold">
                <span className="tint-emerald rounded-full px-2 py-0.5">Soal Siap</span>
                <span className="tint-coral rounded-full px-2 py-0.5">Soal Belum</span>
              </div>
            </div>

            {participatingClasses.length === 0 || periodRows.length === 0 ? (
              <div
                className="rounded-xl border border-dashed p-6 text-center text-xs"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-panel)", color: "var(--text-muted)" }}
              >
                Pilih minimal <strong>1 kelas peserta</strong> dan tambahkan <strong>1 Jam Ke-</strong> di atas untuk mengisi tabel jadwal.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-700/60">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                      <th
                        rowSpan={2}
                        className="border border-slate-800 px-3 py-2.5 text-center text-[11px] font-extrabold whitespace-nowrap"
                      >
                        KELAS
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-800 px-2.5 py-2.5 text-center text-[11px] font-extrabold whitespace-nowrap"
                      >
                        JAM KE-
                      </th>
                      <th
                        rowSpan={2}
                        className="border border-slate-800 px-3 py-2.5 text-center text-[11px] font-extrabold whitespace-nowrap"
                      >
                        PUKUL
                      </th>
                      <th
                        colSpan={dateHeaders.length}
                        className="border border-slate-800 px-3 py-1.5 text-center text-[11px] font-extrabold"
                      >
                        HARI / TANGGAL
                      </th>
                    </tr>
                    <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                      {dateHeaders.map((d) => (
                        <th
                          key={d.iso}
                          className="min-w-[175px] border border-slate-800 px-2.5 py-1.5 text-center leading-tight"
                        >
                          <div className="text-[11px] font-extrabold">{d.dayName}</div>
                          <div className="text-[10px] font-semibold">{d.shortDate}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {participatingClasses.map((cls, classIdx) => {
                      const bg = `#${SCHEDULE_CLASS_PALETTE[classIdx % SCHEDULE_CLASS_PALETTE.length].bgHex}`;
                      return periodRows.map((p, pIdx) => (
                        <tr key={`${cls.id}-${p.period_number}`}>
                          {pIdx === 0 && (
                            <td
                              rowSpan={periodRows.length}
                              className="border border-slate-800 px-3 py-2 text-center text-xs font-extrabold whitespace-nowrap"
                              style={{ backgroundColor: bg, color: "#111827" }}
                            >
                              {cls.name}
                            </td>
                          )}
                          <td
                            className="border border-slate-800 px-2 py-2 text-center text-xs font-bold"
                            style={{ backgroundColor: bg, color: "#111827" }}
                          >
                            {p.period_number}
                          </td>
                          <td
                            className="border border-slate-800 px-2.5 py-2 text-center text-[11px] font-semibold whitespace-nowrap tabular-nums"
                            style={{ backgroundColor: bg, color: "#111827" }}
                          >
                            {formatTimeDot(p.start_time)} - {formatTimeDot(p.end_time)}
                          </td>
                          {dateHeaders.map((d) => {
                            const slot = bundle.timeSlots.find(
                              (ts) => ts.slot_date === d.iso && ts.period_number === p.period_number
                            );
                            const cell = slot
                              ? bundle.scheduleCells.find(
                                  (c) => c.time_slot_id === slot.id && c.class_id === cls.id
                                )
                              : undefined;
                            const matchingTeachers = cell
                              ? workspace.teachers.filter((t) => t.subject_ids.includes(cell.subject_id))
                              : [];
                            const pkgStatus =
                              cell && cell.teacher_id
                                ? packageStatusMap.get(`${cell.subject_id}:${cell.teacher_id}`) ?? "Belum"
                                : "Belum";

                            return (
                              <td
                                key={d.iso}
                                className="border border-slate-800 p-2 align-top"
                                style={{ backgroundColor: cell ? bg : "#A6A6A6" }}
                              >
                                <select
                                  value={cell?.subject_id ?? ""}
                                  onChange={(e) =>
                                    setMatrixCell(d.iso, p.period_number, cls.id, e.target.value)
                                  }
                                  className="w-full rounded-lg border border-slate-700/60 bg-white/90 px-2 py-1 text-[11px] font-bold text-slate-900 outline-none focus:ring-2 focus:ring-slate-900/30"
                                >
                                  <option value="">— Kosong —</option>
                                  {workspace.subjects.map((subj) => (
                                    <option key={subj.id} value={subj.id}>
                                      {subj.short_name} — {subj.name}
                                    </option>
                                  ))}
                                </select>
                                {cell && (
                                  <div className="mt-1.5 space-y-1">
                                    <select
                                      value={cell.teacher_id ?? ""}
                                      onChange={(e) => setCellTeacher(cell.id, e.target.value)}
                                      className={`w-full rounded-lg border bg-white/95 px-2 py-1 text-[10px] font-medium text-slate-900 outline-none ${
                                        !cell.teacher_id
                                          ? "border-red-600 ring-1 ring-red-500"
                                          : "border-slate-700/50"
                                      }`}
                                    >
                                      <option value="">Pilih guru pengampu (wajib)</option>
                                      {matchingTeachers.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.full_name}
                                        </option>
                                      ))}
                                    </select>
                                    {!cell.teacher_id && (
                                      <div className="text-[10px] font-bold text-red-700">
                                        Wajib pilih guru pengampu
                                      </div>
                                    )}
                                    <span
                                      className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white"
                                      style={{
                                        backgroundColor: pkgStatus === "Siap" ? "#1A6B5F" : "#C0392B",
                                      }}
                                    >
                                      Soal: {pkgStatus}
                                    </span>
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {missingTeacherCells.length > 0 && (
            <div
              className="tint-coral rounded-2xl border p-4"
              style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
            >
              <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Tidak bisa lanjut: {missingTeacherCells.length} jadwal belum memiliki guru pengampu
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-xs">
                {missingTeacherCells.map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={missingTeacherCells.length > 0}
              onClick={() => handleStepChange(2)}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              style={{ backgroundColor: "#D05151" }}
            >
              Lanjut: Ruangan &amp; Pengawas
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Ruangan & Pengawas */}
      {step === 2 && (
        <div className="flex flex-col gap-5">
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="tint-teal flex h-9 w-9 items-center justify-center rounded-xl">
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Ruangan &amp; Pengawas
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Pilih ruangan, kecualikan guru yang berhalangan, lalu klik Acak. Pengawas otomatis dihindarkan dari kelas yang diajarnya.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRandomize}
                disabled={!currentSession || selectedRoomIds.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-45 cursor-pointer"
                style={{ backgroundColor: "#D05151" }}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Acak Ruangan &amp; Pengawas
              </button>
            </div>

            {bundle.sessions.length > 1 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {bundle.sessions.map((s) => {
                  const isActive = currentSession?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setActiveSessionId(s.id)}
                      className="rounded-xl border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer"
                      style={{
                        backgroundColor: isActive ? "var(--btn-primary-bg)" : "var(--bg-soft)",
                        color: isActive ? "var(--btn-primary-text)" : "var(--text-secondary)",
                        borderColor: isActive ? "var(--btn-primary-bg)" : "var(--border-subtle)",
                      }}
                    >
                      {s.name} ({s.session_date})
                    </button>
                  );
                })}
              </div>
            )}

            {currentSession && (
              <div
                className="grid gap-5 border-t pt-5 md:grid-cols-2 md:gap-0"
                style={{ borderColor: "var(--divider)" }}
              >
                {/* Ruangan Dipakai */}
                <div className="space-y-3 md:pr-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                        Ruangan Dipakai
                      </span>
                      <span className="tint-teal rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                        {selectedRoomIds.length} / {workspace.rooms.length}
                      </span>
                    </div>
                    {workspace.rooms.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAllRoomsForSession(selectedRoomIds.length < workspace.rooms.length)
                        }
                        className="text-[11px] font-bold underline-offset-2 hover:underline cursor-pointer"
                        style={{ color: "#81B4B5" }}
                      >
                        {selectedRoomIds.length < workspace.rooms.length ? "Pilih semua" : "Kosongkan"}
                      </button>
                    )}
                  </div>

                  <div className="relative flex items-center">
                    <Search
                      className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                      style={{ color: "var(--text-muted)" }}
                    />
                    <input
                      type="text"
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      placeholder="Cari kode atau nama ruangan..."
                      aria-label="Cari ruangan"
                      className="w-full rounded-xl border py-1.5 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto pr-1">
                    {(() => {
                      const q = roomSearch.trim().toLowerCase();
                      const filtered = workspace.rooms.filter(
                        (rm) =>
                          !q ||
                          rm.code.toLowerCase().includes(q) ||
                          rm.name.toLowerCase().includes(q)
                      );
                      if (filtered.length === 0) {
                        return (
                          <div className="py-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                            Tidak ada ruangan yang cocok.
                          </div>
                        );
                      }
                      return (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {filtered.map((rm) => {
                            const active = selectedRoomIds.includes(rm.id);
                            return (
                              <button
                                key={rm.id}
                                type="button"
                                onClick={() => toggleRoomForSession(rm.id)}
                                className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer"
                                style={{
                                  backgroundColor: active ? "var(--btn-primary-bg)" : "var(--bg-panel)",
                                  color: active ? "var(--btn-primary-text)" : "var(--text-secondary)",
                                  borderColor: active ? "var(--btn-primary-bg)" : "var(--border-subtle)",
                                }}
                              >
                                <span
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                  style={{
                                    backgroundColor: active ? "rgba(255,255,255,0.22)" : "transparent",
                                    borderColor: active ? "transparent" : "var(--border-subtle)",
                                  }}
                                >
                                  {active && <Check className="h-3 w-3" />}
                                </span>
                                <span className="truncate">
                                  <strong>{rm.code}</strong> — {rm.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Keluarkan Guru Berhalangan */}
                <div
                  className="space-y-3 border-t pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0"
                  style={{ borderColor: "var(--divider)" }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                        Keluarkan Guru Berhalangan
                      </span>
                      {currentSession.excluded_proctor_ids.length > 0 && (
                        <span className="tint-coral rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                          {currentSession.excluded_proctor_ids.length} dikecualikan
                        </span>
                      )}
                    </div>
                    {currentSession.excluded_proctor_ids.length > 0 && (
                      <button
                        type="button"
                        onClick={() => updateSession(currentSession.id, { excluded_proctor_ids: [] })}
                        className="text-[11px] font-bold underline-offset-2 hover:underline cursor-pointer"
                        style={{ color: "#D05151" }}
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="relative flex items-center">
                    <Search
                      className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                      style={{ color: "var(--text-muted)" }}
                    />
                    <input
                      type="text"
                      value={proctorSearch}
                      onChange={(e) => setProctorSearch(e.target.value)}
                      placeholder="Cari nama guru..."
                      aria-label="Cari guru berhalangan"
                      className="w-full rounded-xl border py-1.5 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div className="max-h-56 overflow-y-auto pr-1">
                    {(() => {
                      const q = proctorSearch.trim().toLowerCase();
                      const filtered = workspace.teachers.filter(
                        (t) => !q || t.full_name.toLowerCase().includes(q)
                      );
                      if (filtered.length === 0) {
                        return (
                          <div className="py-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                            Tidak ada guru yang cocok.
                          </div>
                        );
                      }
                      return (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {filtered.map((t) => {
                            const excluded = currentSession.excluded_proctor_ids.includes(t.id);
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => toggleExcludedProctor(t.id)}
                                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                                  excluded ? "tint-coral line-through" : ""
                                }`}
                                style={
                                  excluded
                                    ? { borderColor: "rgba(208, 81, 81, 0.55)" }
                                    : {
                                        backgroundColor: "var(--bg-panel)",
                                        borderColor: "var(--border-subtle)",
                                        color: "var(--text-secondary)",
                                      }
                                }
                              >
                                <span
                                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                  style={{
                                    backgroundColor: excluded ? "rgba(208, 81, 81, 0.2)" : "transparent",
                                    borderColor: excluded ? "rgba(208, 81, 81, 0.6)" : "var(--border-subtle)",
                                  }}
                                >
                                  {excluded && <Check className="h-3 w-3" />}
                                </span>
                                <span className="truncate">{t.full_name}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>

          {issues.length > 0 && (
            <div
              className="tint-coral rounded-2xl border p-4"
              style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
            >
              <div className="mb-1.5 flex items-center gap-2 text-xs font-extrabold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Deteksi Masalah Pembagian — {issues.length} masalah ditemukan
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs">
                {issues.map((iss, i) => (
                  <li key={i}>{iss.message}</li>
                ))}
              </ul>
            </div>
          )}

          {currentSession && (
            <div className="space-y-4">
              {/* Toggle tampilan Jadwal Pengawas / Siswa per Ruangan / Per Kelas */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-xl border p-1"
                  style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
                  role="tablist"
                  aria-label="Tampilan hasil pembagian"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={allocView === "pengawas"}
                    onClick={() => setAllocView("pengawas")}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: allocView === "pengawas" ? "var(--btn-primary-bg)" : "transparent",
                      color: allocView === "pengawas" ? "var(--btn-primary-text)" : "var(--text-secondary)",
                    }}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Jadwal Pengawas
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={allocView === "ruangan"}
                    onClick={() => setAllocView("ruangan")}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: allocView === "ruangan" ? "var(--btn-primary-bg)" : "transparent",
                      color: allocView === "ruangan" ? "var(--btn-primary-text)" : "var(--text-secondary)",
                    }}
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    Siswa per Ruangan ({uniqueSessionRooms.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={allocView === "kelas"}
                    onClick={() => setAllocView("kelas")}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: allocView === "kelas" ? "var(--btn-primary-bg)" : "transparent",
                      color: allocView === "kelas" ? "var(--btn-primary-text)" : "var(--text-secondary)",
                    }}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Per Kelas / Lampiran ({participatingClasses.length})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="tint-teal rounded-full px-3 py-1 font-bold tabular-nums">
                    {bundle.studentAssignments.filter((sa) => sa.session_id === currentSession.id).length} /{" "}
                    {workspace.students.filter((s) => currentSession.class_ids.includes(s.class_id)).length} siswa sudah ditempatkan
                  </span>
                </div>
              </div>

              {allocView === "pengawas" ? (
                <div className="overflow-hidden rounded-xl border border-slate-700/60">
                  {uniqueSessionRooms.length === 0 ? (
                    <div
                      className="surface-card p-8 text-center text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Pilih minimal satu ruangan di atas, lalu klik <strong>Acak Ruangan &amp; Pengawas</strong>.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-center text-xs">
                        <thead>
                          <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                            <th
                              rowSpan={2}
                              className="whitespace-nowrap border border-slate-800 px-3 py-2.5 text-[11px] font-extrabold"
                            >
                              RUANGAN
                            </th>
                            <th
                              rowSpan={2}
                              className="whitespace-nowrap border border-slate-800 px-2.5 py-2.5 text-[11px] font-extrabold"
                            >
                              SISWA
                            </th>
                            <th
                              colSpan={Math.max(1, dates.length)}
                              className="border border-slate-800 px-3 py-1.5 text-[11px] font-extrabold"
                            >
                              HARI / TANGGAL
                            </th>
                          </tr>
                          <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                            {dates.map((d) => {
                              const info = formatDateCol(d);
                              return (
                                <th
                                  key={d}
                                  className="min-w-[175px] border border-slate-800 px-2.5 py-1.5 leading-tight"
                                >
                                  <div className="text-[11px] font-extrabold">{info.dayName}</div>
                                  <div className="text-[10px] font-semibold">{info.shortDate}</div>
                                </th>
                              );
                            })}
                          </tr>
                        </thead>
                        <tbody>
                          {uniqueSessionRooms.map(({ room_id, assignments }, roomIdx) => {
                            const bg = `#${SCHEDULE_CLASS_PALETTE[roomIdx % SCHEDULE_CLASS_PALETTE.length].bgHex}`;
                            const room = workspace.rooms.find((r) => r.id === room_id);
                            const count = bundle.studentAssignments.filter(
                              (sa) => sa.session_id === currentSession.id && sa.room_id === room_id
                            ).length;
                            return (
                              <tr key={room_id} style={{ color: "#111827" }}>
                                <td
                                  className="whitespace-nowrap border border-slate-800 px-3 py-2.5 text-center"
                                  style={{ backgroundColor: bg }}
                                >
                                  <div className="text-xs font-extrabold">{room?.code}</div>
                                  <div className="text-[10px] font-semibold opacity-80">{room?.name}</div>
                                </td>
                                <td
                                  className="whitespace-nowrap border border-slate-800 px-2.5 py-2.5 text-center text-xs font-extrabold tabular-nums"
                                  style={{ backgroundColor: bg }}
                                >
                                  {count}
                                </td>
                                {dates.map((d) => {
                                  const ra =
                                    assignments.find((a) => a.session_date === d) ??
                                    (assignments.length === 1 && !assignments[0].session_date
                                      ? assignments[0]
                                      : undefined);
                                  const empty = !ra;
                                  return (
                                    <td
                                      key={d}
                                      className="border border-slate-800 p-2 align-middle"
                                      style={{ backgroundColor: empty ? "#A6A6A6" : bg }}
                                    >
                                      {ra ? (
                                        <select
                                          value={ra.proctor_teacher_id ?? ""}
                                          onChange={(e) => changeRoomProctor(ra.id, e.target.value)}
                                          className={`w-full rounded-lg border bg-white/90 px-2 py-1.5 text-[11px] font-bold text-slate-900 outline-none focus:ring-2 focus:ring-slate-900/30 ${
                                            !ra.proctor_teacher_id
                                              ? "border-red-600 ring-1 ring-red-500"
                                              : "border-slate-700/60"
                                          }`}
                                        >
                                          <option value="">— Pilih pengawas —</option>
                                          {workspace.teachers.map((t) => (
                                            <option key={t.id} value={t.id}>
                                              {t.full_name}
                                            </option>
                                          ))}
                                        </select>
                                      ) : null}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : allocView === "ruangan" ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {uniqueSessionRooms.map(({ room_id }) => {
                    const room = workspace.rooms.find((r) => r.id === room_id);
                    const studentsInRoom = bundle.studentAssignments.filter(
                      (sa) => sa.session_id === currentSession.id && sa.room_id === room_id
                    );
                    return (
                      <div key={room_id} className="surface-card overflow-hidden">
                        <div
                          className="flex items-center justify-between gap-2 border-b px-4 py-3"
                          style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                        >
                          <div className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                            {room?.code} — {room?.name}
                          </div>
                          <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                            {studentsInRoom.length} siswa
                          </span>
                        </div>

                        <div className="max-h-64 overflow-y-auto">
                          {studentsInRoom.length === 0 ? (
                            <p className="p-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                              Belum ada siswa di ruangan ini. Klik <strong>Acak Ruangan &amp; Pengawas</strong>.
                            </p>
                          ) : (
                            <div className="divide-y" style={{ borderColor: "var(--divider)" }}>
                              {studentsInRoom.map((sa, idx) => {
                                const st = workspace.students.find((s) => s.id === sa.student_id);
                                const cls = workspace.classes.find((c) => c.id === st?.class_id);
                                return (
                                  <div
                                    key={sa.id}
                                    className="flex items-center justify-between gap-2 px-4 py-2 text-xs"
                                    style={{ borderColor: "var(--divider)" }}
                                  >
                                    <span className="truncate">
                                      <span className="mr-2 tabular-nums" style={{ color: "var(--text-muted)" }}>
                                        {idx + 1}.
                                      </span>
                                      <strong style={{ color: "var(--text-primary)" }}>{st?.full_name}</strong>{" "}
                                      <span style={{ color: "var(--text-muted)" }}>({cls?.name})</span>
                                    </span>
                                    <select
                                      value={sa.room_id}
                                      onChange={(e) => moveStudentToRoom(sa.id, e.target.value)}
                                      className="rounded-lg border px-2 py-1 text-[11px]"
                                      style={INPUT_STYLE}
                                    >
                                      {uniqueSessionRooms.map((target) => {
                                        const targetRm = workspace.rooms.find((r) => r.id === target.room_id);
                                        return (
                                          <option key={target.room_id} value={target.room_id}>
                                            Pindah: {targetRm?.code}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  {participatingClasses.length === 0 ? (
                    <div
                      className="surface-card p-6 text-center text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada kelas peserta yang dipilih di Langkah 1.
                    </div>
                  ) : (
                    participatingClasses.map((cls) => {
                      const classStudents = workspace.students
                        .filter((s) => s.class_id === cls.id)
                        .sort((a, b) => a.full_name.localeCompare(b.full_name));
                      return (
                        <div key={cls.id} className="surface-card overflow-hidden">
                          <div
                            className="flex items-center justify-between border-b px-4 py-3"
                            style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                          >
                            <div className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
                              KELAS {cls.name}
                            </div>
                            <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums">
                              {classStudents.length} siswa
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-left text-xs">
                              <thead>
                                <tr style={{ backgroundColor: "var(--bg-panel)", color: "var(--text-muted)" }}>
                                  <th className="w-10 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider">No</th>
                                  <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider">Nama Peserta</th>
                                  <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider">NIS</th>
                                  <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider">Ruang</th>
                                  <th className="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider">Ubah Ruang</th>
                                </tr>
                              </thead>
                              <tbody>
                                {classStudents.map((st, idx) => {
                                  const assign = bundle.studentAssignments.find(
                                    (sa) => sa.session_id === currentSession.id && sa.student_id === st.id
                                  );
                                  const room = assign
                                    ? workspace.rooms.find((r) => r.id === assign.room_id)
                                    : undefined;
                                  return (
                                    <tr
                                      key={st.id}
                                      className="border-t"
                                      style={{ borderColor: "var(--divider)" }}
                                    >
                                      <td className="px-4 py-2.5 tabular-nums" style={{ color: "var(--text-muted)" }}>
                                        {idx + 1}
                                      </td>
                                      <td className="px-4 py-2.5 font-semibold" style={{ color: "var(--text-primary)" }}>
                                        {st.full_name}
                                      </td>
                                      <td className="px-4 py-2.5 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                                        {st.nis}
                                      </td>
                                      <td className="px-4 py-2.5">
                                        {room ? (
                                          <span className="tint-emerald rounded-lg px-2 py-0.5 text-[11px] font-bold">
                                            {room.code}
                                          </span>
                                        ) : (
                                          <span className="tint-coral rounded-lg px-2 py-0.5 text-[11px] font-bold">
                                            Belum diatur
                                          </span>
                                        )}
                                      </td>
                                      <td className="px-4 py-2.5 text-right">
                                        {assign && sessionRooms.length > 0 ? (
                                          <select
                                            value={assign.room_id}
                                            onChange={(e) => moveStudentToRoom(assign.id, e.target.value)}
                                            className="rounded-lg border px-2 py-1 text-[11px]"
                                            style={INPUT_STYLE}
                                          >
                                            {uniqueSessionRooms.map((target) => {
                                              const targetRm = workspace.rooms.find((r) => r.id === target.room_id);
                                              return (
                                                <option key={target.room_id} value={target.room_id}>
                                                  {targetRm?.code} — {targetRm?.name}
                                                </option>
                                              );
                                            })}
                                          </select>
                                        ) : (
                                          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>—</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer"
              style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Langkah 1
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "#D05151" }}
            >
              Lanjut: Cek &amp; Kunci
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Cek & Kunci */}
      {step === 3 && (
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Total Siswa",
                value: totalUniqueStudents,
                icon: <Users className="h-5 w-5" />,
                bgClass: "kpi-navy",
              },
              {
                label: "Ruangan Dipakai",
                value: totalUniqueRooms,
                icon: <Building2 className="h-5 w-5" />,
                bgClass: "kpi-amber",
              },
              {
                label: "Mapel Terjadwal",
                value: bundle.scheduleCells.length,
                icon: <CheckCircle2 className="h-5 w-5" />,
                bgClass: "kpi-teal",
              },
              {
                label: "Paket Soal Belum Siap",
                value: unreadyCount,
                icon: <AlertTriangle className="h-5 w-5" />,
                bgClass: unreadyCount > 0 ? "kpi-coral" : "kpi-emerald",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`kpi-card ${stat.bgClass} flex items-center justify-between gap-3 p-5`}
              >
                <div>
                  <div className="text-xs font-semibold text-white/80">
                    {stat.label}
                  </div>
                  <div className="mt-1 text-3xl font-extrabold tabular-nums text-white">
                    {stat.value}
                  </div>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white">
                  {stat.icon}
                </div>
              </div>
            ))}
          </div>

          {/* Pratinjau Jadwal Pelaksanaan sebelum dikunci */}
          <div className="surface-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Pratinjau Jadwal Pelaksanaan
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Pastikan jadwal sudah sesuai sebelum mengunci pembagian &amp; menerbitkan kartu QR.
                </p>
              </div>
              <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                TP {workspace.schoolSettings.academic_year}
              </span>
            </div>

            {previewMatrix.rows.length === 0 ? (
              <div
                className="rounded-xl border border-dashed p-5 text-center text-xs"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
              >
                Belum ada jadwal mapel yang diisi di Langkah 1.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-700/60">
                <table className="w-full border-collapse text-center text-[11px]">
                  <thead>
                    <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                      <th rowSpan={2} className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap">
                        KELAS
                      </th>
                      <th rowSpan={2} className="border border-slate-800 px-2.5 py-2 font-extrabold whitespace-nowrap">
                        JAM KE-
                      </th>
                      <th rowSpan={2} className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap">
                        PUKUL
                      </th>
                      <th colSpan={Math.max(1, previewMatrix.dates.length)} className="border border-slate-800 px-3 py-1.5 font-extrabold">
                        HARI / TANGGAL
                      </th>
                    </tr>
                    <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                      {previewMatrix.dates.length === 0 ? (
                        <th className="border border-slate-800 px-3 py-1.5 font-bold">-</th>
                      ) : (
                        previewMatrix.dates.map((d) => (
                          <th key={d.iso} className="min-w-[110px] border border-slate-800 px-2.5 py-1.5 leading-tight">
                            <div className="font-extrabold">{d.dayName}</div>
                            <div className="text-[10px] font-semibold">{d.shortDate}</div>
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {previewMatrix.rows.map((row, rIdx) => {
                      const bg = `#${SCHEDULE_CLASS_PALETTE[row.colorIndex]?.bgHex ?? "FFFFFF"}`;
                      return (
                        <tr key={`${row.classId}-${row.periodNumber}-${rIdx}`} style={{ color: "#111827" }}>
                          {row.isFirstForClass && (
                            <td
                              rowSpan={row.classRowSpan}
                              className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap"
                              style={{ backgroundColor: bg }}
                            >
                              {row.className}
                            </td>
                          )}
                          <td className="border border-slate-800 px-2 py-2 font-bold" style={{ backgroundColor: bg }}>
                            {row.periodNumber}
                          </td>
                          <td
                            className="border border-slate-800 px-2.5 py-2 font-semibold whitespace-nowrap tabular-nums"
                            style={{ backgroundColor: bg }}
                          >
                            {row.timeRange}
                          </td>
                          {previewMatrix.dates.length === 0 ? (
                            <td className="border border-slate-800" style={{ backgroundColor: "#A6A6A6" }} />
                          ) : (
                            row.cells.map((val, cIdx) =>
                              val === null ? (
                                <td
                                  key={cIdx}
                                  className="border border-slate-800"
                                  style={{ backgroundColor: "#A6A6A6" }}
                                  aria-label="Tidak ada ujian"
                                />
                              ) : (
                                <td
                                  key={cIdx}
                                  className="border border-slate-800 px-2 py-2 font-extrabold leading-snug"
                                  style={{ backgroundColor: bg }}
                                >
                                  {val}
                                </td>
                              )
                            )
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="surface-card space-y-4 p-6">
            {unreadyCount > 0 && (
              <div
                className="tint-amber flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{ borderColor: "rgba(221, 164, 88, 0.55)" }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Terdapat <strong>{unreadyCount}</strong> sel jadwal yang paket soalnya masih berstatus{" "}
                  <strong>Belum</strong>. Mapel tanpa paket soal tidak dapat dimulai saat hari ujian.
                </span>
              </div>
            )}

            {issues.length > 0 && (
              <div
                className="tint-coral flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Masih ada <strong>{issues.length}</strong> masalah pembagian di Langkah 2. Perbaiki terlebih dahulu sebelum mengunci.
                </span>
              </div>
            )}

            {lockError && issues.length > 0 && (
              <div
                className="tint-coral rounded-xl border p-3 text-xs font-bold"
                style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
              >
                {lockError}
              </div>
            )}

            <div className="max-w-xs">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                <ShieldAlert className="h-3.5 w-3.5 text-[#D05151]" />
                Batas Pelanggaran per Ujian
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={bundle.exam.violation_limit}
                onChange={(e) =>
                  updateExamField({ violation_limit: Math.max(1, Number(e.target.value) || 3) })
                }
                className={INPUT_CLASS}
                style={INPUT_STYLE}
              />
              <p className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                Bawaan 3. Hitungan pelanggaran dimulai dari nol di tiap mapel.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer"
              style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Langkah 2
            </button>
            <button
              type="button"
              onClick={handleLockAndPublish}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              <Lock className="h-4 w-4" />
              Kunci Pembagian &amp; Terbitkan Kartu QR
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
