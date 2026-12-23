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
  ShieldAlert,
  Shuffle,
  Trash2,
  Users,
} from "lucide-react";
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

function enumerateDates(start: string, end: string): string[] {
  if (!start || !end || end < start) return start ? [start] : [];
  const res: string[] = [];
  const cur = new Date(`${start}T00:00:00`);
  const last = new Date(`${end}T00:00:00`);
  let guard = 0;
  while (cur <= last && guard < 31) {
    res.push(cur.toISOString().slice(0, 10));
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

export function ExamWizard({ bundle, workspace, onUpdateBundle, onClose }: ExamWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const dates = useMemo(
    () => enumerateDates(bundle.exam.start_date, bundle.exam.end_date),
    [bundle.exam.start_date, bundle.exam.end_date]
  );
  const [activeDate, setActiveDate] = useState<string>(dates[0] ?? bundle.exam.start_date);
  const [activeSessionId, setActiveSessionId] = useState<string>(bundle.sessions[0]?.id ?? "");
  const [lockError, setLockError] = useState<string>("");

  const currentDate = dates.includes(activeDate) ? activeDate : dates[0] ?? bundle.exam.start_date;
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

  // Step 1 handlers
  const updateExamField = (patch: Partial<ExamBundle["exam"]>) => {
    onUpdateBundle({ ...bundle, exam: { ...bundle.exam, ...patch } });
  };

  const addSession = () => {
    const newSession: ExamSession = {
      id: uid("ses"),
      exam_id: bundle.exam.id,
      name: `Sesi ${bundle.sessions.length + 1}`,
      session_date: currentDate,
      start_time: "07:30",
      end_time: "11:30",
      sort_order: bundle.sessions.length + 1,
      class_ids: [],
      excluded_proctor_ids: [],
    };
    onUpdateBundle({ ...bundle, sessions: [...bundle.sessions, newSession] });
    setActiveSessionId(newSession.id);
  };

  const updateSession = (sessionId: string, patch: Partial<ExamSession>) => {
    onUpdateBundle({
      ...bundle,
      sessions: bundle.sessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
    });
  };

  const deleteSession = (sessionId: string) => {
    onUpdateBundle({
      ...bundle,
      sessions: bundle.sessions.filter((s) => s.id !== sessionId),
      timeSlots: bundle.timeSlots.filter((ts) => ts.session_id !== sessionId),
      roomAssignments: bundle.roomAssignments.filter((ra) => ra.session_id !== sessionId),
      studentAssignments: bundle.studentAssignments.filter((sa) => sa.session_id !== sessionId),
    });
  };

  const toggleSessionClass = (sessionId: string, classId: string) => {
    const ses = bundle.sessions.find((s) => s.id === sessionId);
    if (!ses) return;
    const exists = ses.class_ids.includes(classId);
    updateSession(sessionId, {
      class_ids: exists ? ses.class_ids.filter((id) => id !== classId) : [...ses.class_ids, classId],
    });
  };

  const addTimeSlotForDate = () => {
    const targetSession =
      bundle.sessions.find((s) => s.session_date === currentDate) ?? bundle.sessions[0];
    if (!targetSession) return;
    const slotsOnDate = bundle.timeSlots.filter((ts) => ts.slot_date === currentDate);
    const nextPeriod = slotsOnDate.length + 1;
    const newSlot: ExamTimeSlot = {
      id: uid("slt"),
      exam_id: bundle.exam.id,
      session_id: targetSession.id,
      slot_date: currentDate,
      period_number: nextPeriod,
      start_time: nextPeriod === 1 ? "07:30" : "09:30",
      end_time: nextPeriod === 1 ? "09:00" : "11:00",
    };
    onUpdateBundle({ ...bundle, timeSlots: [...bundle.timeSlots, newSlot] });
  };

  const updateTimeSlot = (slotId: string, patch: Partial<ExamTimeSlot>) => {
    onUpdateBundle({
      ...bundle,
      timeSlots: bundle.timeSlots.map((ts) => (ts.id === slotId ? { ...ts, ...patch } : ts)),
    });
  };

  const removeTimeSlot = (slotId: string) => {
    onUpdateBundle({
      ...bundle,
      timeSlots: bundle.timeSlots.filter((ts) => ts.id !== slotId),
      scheduleCells: bundle.scheduleCells.filter((c) => c.time_slot_id !== slotId),
    });
  };

  const setScheduleCell = (slotId: string, classId: string, subjectId: string) => {
    const existing = bundle.scheduleCells.find(
      (c) => c.time_slot_id === slotId && c.class_id === classId
    );
    if (!subjectId) {
      onUpdateBundle({
        ...bundle,
        scheduleCells: bundle.scheduleCells.filter(
          (c) => !(c.time_slot_id === slotId && c.class_id === classId)
        ),
      });
      return;
    }

    const matchingTeachers = workspace.teachers.filter((t) => t.subject_ids.includes(subjectId));
    const autoTeacherId = matchingTeachers.length === 1 ? matchingTeachers[0].id : null;

    if (existing) {
      onUpdateBundle({
        ...bundle,
        scheduleCells: bundle.scheduleCells.map((c) =>
          c.id === existing.id
            ? { ...c, subject_id: subjectId, teacher_id: autoTeacherId }
            : c
        ),
      });
    } else {
      const newCell: ExamScheduleCell = {
        id: uid("cel"),
        exam_id: bundle.exam.id,
        time_slot_id: slotId,
        class_id: classId,
        subject_id: subjectId,
        teacher_id: autoTeacherId,
        question_package_id: null,
      };
      onUpdateBundle({ ...bundle, scheduleCells: [...bundle.scheduleCells, newCell] });
    }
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
  const selectedRoomIds = sessionRooms.map((ra) => ra.room_id);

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
      onUpdateBundle({
        ...bundle,
        roomAssignments: [
          ...bundle.roomAssignments,
          {
            id: uid("ra"),
            exam_id: bundle.exam.id,
            session_id: currentSession.id,
            room_id: roomId,
            proctor_teacher_id: null,
          },
        ],
      });
    }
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

  const slotsForActiveDate = bundle.timeSlots
    .filter((ts) => ts.slot_date === currentDate)
    .sort((a, b) => a.period_number - b.period_number);

  const uniqueCellsWithStatus = bundle.scheduleCells.map((cell) => {
    const key = cell.teacher_id ? `${cell.subject_id}:${cell.teacher_id}` : "";
    const status = key ? packageStatusMap.get(key) ?? "Belum" : "Belum";
    return { cell, status };
  });
  const unreadyCount = uniqueCellsWithStatus.filter((x) => x.status === "Belum").length;
  const totalUniqueStudents = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;

  const stepsMeta = [
    { num: 1 as const, title: "Jadwal & Kisi Mapel", sub: "Info, sesi & jam ujian" },
    { num: 2 as const, title: "Ruangan & Pengawas", sub: "Acak & atur manual" },
    { num: 3 as const, title: "Cek & Kunci", sub: "Terbitkan kartu QR" },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Top Bar: Back + Draft Badge + Connected Stepper */}
      <div className="surface-card p-5">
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
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: "#FBF1E3", color: "#8C5A1B" }}
              >
                {bundle.exam.status}
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: "#E4F6F3", color: "#1A6B5F" }}
              >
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
                onClick={() => setStep(item.num)}
                className="flex items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer"
                style={{
                  backgroundColor: isActive
                    ? "#E1F5F5"
                    : isCompleted
                      ? "#E4F6F3"
                      : "var(--bg-panel)",
                  borderColor: isActive
                    ? "#112840"
                    : isCompleted
                      ? "#5EC2B4"
                      : "var(--border-subtle)",
                }}
              >
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold"
                  style={{
                    backgroundColor: isActive
                      ? "#112840"
                      : isCompleted
                        ? "#1A6B5F"
                        : "var(--bg-soft)",
                    color: isActive || isCompleted ? "#FFFFFF" : "var(--text-secondary)",
                  }}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : item.num}
                </div>
                <div className="min-w-0">
                  <div
                    className="truncate text-xs font-extrabold"
                    style={{ color: isActive ? "#112840" : "var(--text-primary)" }}
                  >
                    {item.title}
                  </div>
                  <div className="truncate text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: Jadwal & Kisi Mapel */}
      {step === 1 && (
        <div className="flex flex-col gap-5">
          {/* Informasi Ujian */}
          <div className="surface-card p-5">
            <div className="mb-4 flex items-center gap-3">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
              >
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
                  onChange={(e) => updateExamField({ start_date: e.target.value })}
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
                  value={bundle.exam.end_date}
                  onChange={(e) => updateExamField({ end_date: e.target.value })}
                  className={INPUT_CLASS}
                  style={INPUT_STYLE}
                />
              </div>
            </div>
          </div>

          {/* Sesi & Kelas Peserta */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: "#FBF1E3", color: "#8C5A1B" }}
                >
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Sesi &amp; Kelas Peserta
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Atur blok waktu sesi dan pilih kelas yang mengikuti tiap sesi.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addSession}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "#112840" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Sesi
              </button>
            </div>

            <div className="space-y-3">
              {bundle.sessions.map((ses) => {
                const allSelected =
                  workspace.classes.length > 0 &&
                  workspace.classes.every((c) => ses.class_ids.includes(c.id));
                return (
                  <div
                    key={ses.id}
                    className="rounded-xl border p-4"
                    style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                  >
                    <div className="grid gap-3 md:grid-cols-12 md:items-end">
                      <div className="md:col-span-4">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          Nama Sesi
                        </label>
                        <input
                          type="text"
                          value={ses.name}
                          onChange={(e) => updateSession(ses.id, { name: e.target.value })}
                          className={INPUT_CLASS}
                          style={INPUT_STYLE}
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          Tanggal
                        </label>
                        <input
                          type="date"
                          value={ses.session_date}
                          onChange={(e) => updateSession(ses.id, { session_date: e.target.value })}
                          className={INPUT_CLASS}
                          style={INPUT_STYLE}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          Mulai
                        </label>
                        <input
                          type="time"
                          value={ses.start_time}
                          onChange={(e) => updateSession(ses.id, { start_time: e.target.value })}
                          className={INPUT_CLASS}
                          style={INPUT_STYLE}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          Selesai
                        </label>
                        <input
                          type="time"
                          value={ses.end_time}
                          onChange={(e) => updateSession(ses.id, { end_time: e.target.value })}
                          className={INPUT_CLASS}
                          style={INPUT_STYLE}
                        />
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => deleteSession(ses.id)}
                          aria-label="Hapus sesi"
                          className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl transition hover:opacity-80 cursor-pointer"
                          style={{ backgroundColor: "#FAE8E8", color: "#D05151" }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: "var(--divider)" }}>
                      <span className="mr-1 text-[11px] font-bold" style={{ color: "var(--text-muted)" }}>
                        Kelas peserta:
                      </span>
                      {workspace.classes.map((cls) => {
                        const checked = ses.class_ids.includes(cls.id);
                        return (
                          <button
                            key={cls.id}
                            type="button"
                            onClick={() => toggleSessionClass(ses.id, cls.id)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer"
                            style={{
                              backgroundColor: checked ? "#112840" : "var(--bg-panel)",
                              color: checked ? "#FFFFFF" : "var(--text-secondary)",
                              borderColor: checked ? "#112840" : "var(--border-subtle)",
                            }}
                          >
                            {checked && <Check className="h-3 w-3" />}
                            {cls.name}
                          </button>
                        );
                      })}
                      {workspace.classes.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSession(ses.id, {
                              class_ids: allSelected ? [] : workspace.classes.map((c) => c.id),
                            })
                          }
                          className="ml-auto text-[11px] font-bold underline-offset-2 hover:underline cursor-pointer"
                          style={{ color: "#1E4358" }}
                        >
                          {allSelected ? "Kosongkan" : "Pilih semua"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Jam Ke- & Kisi Mapel per Hari */}
          <div className="surface-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: "#E4F6F3", color: "#1A6B5F" }}
                >
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Jam Ke- &amp; Kisi Mapel
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Sel hijau menandakan paket soal siap, merah belum siap.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={addTimeSlotForDate}
                disabled={participatingClasses.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-45 cursor-pointer"
                style={{ backgroundColor: "#1A6B5F" }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Baris Jam
              </button>
            </div>

            {/* Day Tabs */}
            <div className="mb-4 flex flex-wrap gap-2">
              {dates.map((d) => {
                const isActive = currentDate === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setActiveDate(d)}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer"
                    style={{
                      backgroundColor: isActive ? "#112840" : "var(--bg-soft)",
                      color: isActive ? "#FFFFFF" : "var(--text-secondary)",
                      borderColor: isActive ? "#112840" : "var(--border-subtle)",
                    }}
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {d}
                  </button>
                );
              })}
            </div>

            {participatingClasses.length === 0 ? (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-5 text-xs"
                style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-panel)", color: "var(--text-muted)" }}
              >
                <span>
                  Pilih minimal satu kelas pada bagian <strong>Sesi &amp; Kelas Peserta</strong> untuk mulai mengisi kisi jadwal.
                </span>
                {bundle.sessions[0] && workspace.classes.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateSession(bundle.sessions[0].id, {
                        class_ids: workspace.classes.map((c) => c.id),
                      })
                    }
                    className="rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                    style={{ backgroundColor: "#112840" }}
                  >
                    + Pilih Semua Kelas ({workspace.classes.length})
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border-subtle)" }}>
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-soft)", color: "var(--text-secondary)" }}>
                      <th className="border-b border-r px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)" }}>
                        Jam &amp; Pukul
                      </th>
                      {participatingClasses.map((cls) => (
                        <th
                          key={cls.id}
                          className="min-w-[185px] border-b border-r px-3 py-2.5 text-left text-[11px] font-bold uppercase tracking-wider"
                          style={{ borderColor: "var(--border-subtle)" }}
                        >
                          {cls.name}
                        </th>
                      ))}
                      <th className="border-b px-3 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider" style={{ borderColor: "var(--border-subtle)" }}>
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {slotsForActiveDate.length === 0 ? (
                      <tr>
                        <td
                          colSpan={participatingClasses.length + 2}
                          className="px-4 py-8 text-center text-xs"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Belum ada baris jam pada tanggal ini. Klik <strong>+ Tambah Baris Jam</strong> di atas.
                        </td>
                      </tr>
                    ) : (
                      slotsForActiveDate.map((slot) => (
                        <tr key={slot.id} className="border-t" style={{ borderColor: "var(--divider)" }}>
                          <td className="border-r p-3 align-top" style={{ borderColor: "var(--divider)" }}>
                            <div className="font-extrabold" style={{ color: "var(--text-primary)" }}>
                              Jam ke-{slot.period_number}
                            </div>
                            <div className="mt-2 flex items-center gap-1">
                              <input
                                type="time"
                                value={slot.start_time}
                                onChange={(e) => updateTimeSlot(slot.id, { start_time: e.target.value })}
                                className="rounded-lg border px-1.5 py-1 text-[11px]"
                                style={INPUT_STYLE}
                              />
                              <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>–</span>
                              <input
                                type="time"
                                value={slot.end_time}
                                onChange={(e) => updateTimeSlot(slot.id, { end_time: e.target.value })}
                                className="rounded-lg border px-1.5 py-1 text-[11px]"
                                style={INPUT_STYLE}
                              />
                            </div>
                          </td>
                          {participatingClasses.map((cls) => {
                            const cell = bundle.scheduleCells.find(
                              (c) => c.time_slot_id === slot.id && c.class_id === cls.id
                            );
                            const matchingTeachers = cell
                              ? workspace.teachers.filter((t) => t.subject_ids.includes(cell.subject_id))
                              : [];
                            const pkgStatus =
                              cell && cell.teacher_id
                                ? packageStatusMap.get(`${cell.subject_id}:${cell.teacher_id}`) ?? "Belum"
                                : "Belum";

                            const cellBg = !cell
                              ? "transparent"
                              : pkgStatus === "Siap"
                                ? "rgba(94, 194, 180, 0.14)"
                                : "rgba(208, 81, 81, 0.10)";

                            return (
                              <td
                                key={cls.id}
                                className="border-r p-2.5 align-top"
                                style={{ borderColor: "var(--divider)", backgroundColor: cellBg }}
                              >
                                <select
                                  value={cell?.subject_id ?? ""}
                                  onChange={(e) => setScheduleCell(slot.id, cls.id, e.target.value)}
                                  className="w-full rounded-lg border px-2 py-1.5 text-[11px] font-medium"
                                  style={INPUT_STYLE}
                                >
                                  <option value="">— Kosong —</option>
                                  {workspace.subjects.map((subj) => (
                                    <option key={subj.id} value={subj.id}>
                                      {subj.short_name} — {subj.name}
                                    </option>
                                  ))}
                                </select>
                                {cell && (
                                  <div className="mt-1.5 space-y-1.5">
                                    <select
                                      value={cell.teacher_id ?? ""}
                                      onChange={(e) => setCellTeacher(cell.id, e.target.value)}
                                      className="w-full rounded-lg border px-2 py-1.5 text-[11px]"
                                      style={INPUT_STYLE}
                                    >
                                      <option value="">Pilih guru pengampu</option>
                                      {matchingTeachers.map((t) => (
                                        <option key={t.id} value={t.id}>
                                          {t.full_name}
                                        </option>
                                      ))}
                                    </select>
                                    <span
                                      className="inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold"
                                      style={{
                                        backgroundColor: pkgStatus === "Siap" ? "#E4F6F3" : "#FAE8E8",
                                        color: pkgStatus === "Siap" ? "#1A6B5F" : "#9E2A2B",
                                      }}
                                    >
                                      Soal: {pkgStatus}
                                    </span>
                                  </div>
                                )}
                              </td>
                            );
                          })}
                          <td className="p-2.5 text-center align-top">
                            <button
                              type="button"
                              onClick={() => removeTimeSlot(slot.id)}
                              aria-label="Hapus baris jam"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg transition hover:opacity-80 cursor-pointer"
                              style={{ backgroundColor: "#FAE8E8", color: "#D05151" }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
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
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                >
                  <Building2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Pilih Sesi, Ruangan &amp; Guru Berhalangan
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Siswa dibagi rata ke ruangan dan pengawas dihindarkan dari kelas yang diajarnya.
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
                      backgroundColor: isActive ? "#112840" : "var(--bg-soft)",
                      color: isActive ? "#FFFFFF" : "var(--text-secondary)",
                      borderColor: isActive ? "#112840" : "var(--border-subtle)",
                    }}
                  >
                    {s.name} ({s.session_date})
                  </button>
                );
              })}
            </div>

            {currentSession && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border p-4" style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}>
                  <div className="mb-2.5 text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                    Ruangan Dipakai ({selectedRoomIds.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {workspace.rooms.map((rm) => {
                      const active = selectedRoomIds.includes(rm.id);
                      return (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => toggleRoomForSession(rm.id)}
                          className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer"
                          style={{
                            backgroundColor: active ? "#1E4358" : "var(--bg-panel)",
                            color: active ? "#FFFFFF" : "var(--text-secondary)",
                            borderColor: active ? "#1E4358" : "var(--border-subtle)",
                          }}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {rm.code} — {rm.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border p-4" style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}>
                  <div className="mb-2.5 text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                    Keluarkan Guru Berhalangan
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {workspace.teachers.map((t) => {
                      const excluded = currentSession.excluded_proctor_ids.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleExcludedProctor(t.id)}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                            excluded ? "line-through" : ""
                          }`}
                          style={
                            excluded
                              ? {
                                  backgroundColor: "#FAE8E8",
                                  borderColor: "#D05151",
                                  color: "#9E2A2B",
                                }
                              : {
                                  backgroundColor: "var(--bg-panel)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-secondary)",
                                }
                          }
                        >
                          {t.full_name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {issues.length > 0 && (
            <div
              className="rounded-2xl border p-4"
              style={{ backgroundColor: "#FAE8E8", borderColor: "#D05151", color: "#9E2A2B" }}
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
            <div className="grid gap-4 md:grid-cols-2">
              {sessionRooms.map((ra) => {
                const room = workspace.rooms.find((r) => r.id === ra.room_id);
                const studentsInRoom = bundle.studentAssignments.filter(
                  (sa) => sa.session_id === currentSession.id && sa.room_id === ra.room_id
                );
                return (
                  <div key={ra.id} className="surface-card overflow-hidden">
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border-b p-4"
                      style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                    >
                      <div>
                        <div className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                          {room?.code} — {room?.name}
                        </div>
                        <div className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
                          {studentsInRoom.length} siswa peserta
                        </div>
                      </div>
                      <select
                        value={ra.proctor_teacher_id ?? ""}
                        onChange={(e) => changeRoomProctor(ra.id, e.target.value)}
                        className="rounded-xl border px-3 py-1.5 text-xs font-semibold"
                        style={INPUT_STYLE}
                      >
                        <option value="">— Pilih Pengawas —</option>
                        {workspace.teachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.full_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="max-h-60 space-y-1.5 overflow-y-auto p-4">
                      {studentsInRoom.length === 0 ? (
                        <p className="py-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                          Belum ada siswa di ruangan ini.
                        </p>
                      ) : (
                        studentsInRoom.map((sa) => {
                          const st = workspace.students.find((s) => s.id === sa.student_id);
                          const cls = workspace.classes.find((c) => c.id === st?.class_id);
                          return (
                            <div
                              key={sa.id}
                              className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                              style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
                            >
                              <span className="truncate">
                                <strong style={{ color: "var(--text-primary)" }}>{st?.full_name}</strong>{" "}
                                <span style={{ color: "var(--text-muted)" }}>({cls?.name})</span>
                              </span>
                              <select
                                value={sa.room_id}
                                onChange={(e) => moveStudentToRoom(sa.id, e.target.value)}
                                className="rounded-lg border px-2 py-1 text-[11px]"
                                style={INPUT_STYLE}
                              >
                                {sessionRooms.map((targetRa) => {
                                  const targetRm = workspace.rooms.find((r) => r.id === targetRa.room_id);
                                  return (
                                    <option key={targetRa.room_id} value={targetRa.room_id}>
                                      Pindah: {targetRm?.code}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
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
                bg: "#E1F5F5",
                fg: "#1E4358",
              },
              {
                label: "Total Sesi",
                value: bundle.sessions.length,
                icon: <Calendar className="h-5 w-5" />,
                bg: "#FBF1E3",
                fg: "#8C5A1B",
              },
              {
                label: "Slot Ruangan",
                value: bundle.roomAssignments.length,
                icon: <CheckCircle2 className="h-5 w-5" />,
                bg: "#E4F6F3",
                fg: "#1A6B5F",
              },
              {
                label: "Paket Soal Belum Siap",
                value: unreadyCount,
                icon: <AlertTriangle className="h-5 w-5" />,
                bg: unreadyCount > 0 ? "#FAE8E8" : "#E4F6F3",
                fg: unreadyCount > 0 ? "#D05151" : "#1A6B5F",
              },
            ].map((stat) => (
              <div key={stat.label} className="surface-card flex items-start justify-between gap-3 p-5">
                <div>
                  <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                    {stat.label}
                  </div>
                  <div className="mt-1.5 text-2xl font-extrabold tabular-nums" style={{ color: "var(--text-primary)" }}>
                    {stat.value}
                  </div>
                </div>
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: stat.bg, color: stat.fg }}
                >
                  {stat.icon}
                </div>
              </div>
            ))}
          </div>

          <div className="surface-card space-y-4 p-6">
            {unreadyCount > 0 && (
              <div
                className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{ backgroundColor: "#FBF1E3", borderColor: "#DDA458", color: "#8C5A1B" }}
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
                className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{ backgroundColor: "#FAE8E8", borderColor: "#D05151", color: "#9E2A2B" }}
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Masih ada <strong>{issues.length}</strong> masalah pembagian di Langkah 2. Perbaiki terlebih dahulu sebelum mengunci.
                </span>
              </div>
            )}

            {lockError && (
              <div
                className="rounded-xl border p-3 text-xs font-bold"
                style={{ backgroundColor: "#FAE8E8", borderColor: "#D05151", color: "#9E2A2B" }}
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
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "#112840" }}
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
