"use client";

import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  LockKeyholeOpen,
  RotateCcw,
  Search,
  ShieldAlert,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  ACTIVE_EXAMS,
  KENDALA_OPTIONS,
  STATUS_MAP,
  STATUS_META,
  type PantauParticipant,
  type ParticipantStatus,
  type UnlockRequestItem,
} from "@/lib/pantau-data";
import { usePantau } from "./PantauContext";

type MainTab = "peserta" | "unlock" | "laporan";
type StudentActionKind = "add_time" | "reset_session" | "mark_finished" | "decide_verif";

export function PantauUjianView() {
  const {
    participants,
    unlockRequests,
    reports,
    activityLogs,
    decideUnlock,
    addTime,
    resetSession,
    markFinished,
    decideVerification,
    markReportHandled,
  } = usePantau();

  const [selectedExamId, setSelectedExamId] = useState<string>(ACTIVE_EXAMS[0].id);
  const [sessionFilter, setSessionFilter] = useState<string>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<ParticipantStatus | "all">("all");
  const [nameQuery, setNameQuery] = useState<string>("");
  const [activeTab, setActiveTab] = useState<MainTab>("peserta");

  const [detailParticipantId, setDetailParticipantId] = useState<string | null>(null);
  const [actionModal, setActionModal] = useState<{
    kind: StudentActionKind;
    participant: PantauParticipant;
  } | null>(null);
  const [actionMinutes, setActionMinutes] = useState<number>(10);
  const [actionReason, setActionReason] = useState<string>("");
  const [verifChoice, setVerifChoice] = useState<"verif_admin" | "tanpa_verif">("verif_admin");

  const [unlockModalReq, setUnlockModalReq] = useState<UnlockRequestItem | null>(null);
  const [unlockDecision, setUnlockDecision] = useState<"unlocked" | "rejected">("unlocked");
  const [unlockKendala, setUnlockKendala] = useState<string>(KENDALA_OPTIONS[0]);
  const [unlockNote, setUnlockNote] = useState<string>("");
  const [unlockMinutes, setUnlockMinutes] = useState<number>(0);
  const [modalError, setModalError] = useState<string>("");
  const [toastMsg, setToastMsg] = useState<string>("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? "" : prev));
    }, 3000);
  };

  const examParticipants = useMemo(
    () => participants.filter((p) => p.examId === selectedExamId),
    [participants, selectedExamId],
  );

  const filterOptions = useMemo(() => {
    const sessions = Array.from(new Set(examParticipants.map((p) => p.session)));
    const rooms = Array.from(new Set(examParticipants.map((p) => p.room))).sort();
    const classes = Array.from(new Set(examParticipants.map((p) => p.className))).sort();
    const subjects = Array.from(new Set(examParticipants.map((p) => p.subject))).sort();
    return { sessions, rooms, classes, subjects };
  }, [examParticipants]);

  const baseFilteredParticipants = useMemo(() => {
    return examParticipants.filter((p) => {
      if (sessionFilter !== "all" && p.session !== sessionFilter) return false;
      if (roomFilter !== "all" && p.room !== roomFilter) return false;
      if (classFilter !== "all" && p.className !== classFilter) return false;
      if (subjectFilter !== "all" && p.subject !== subjectFilter) return false;
      return true;
    });
  }, [examParticipants, sessionFilter, roomFilter, classFilter, subjectFilter]);

  // F-089: 7 angka ringkasan status
  const statusCounts = useMemo(() => {
    const counts: Record<ParticipantStatus, number> = {
      belum_masuk: 0,
      hadir: 0,
      mengerjakan: 0,
      terkunci: 0,
      terputus: 0,
      menunggu_scan: 0,
      selesai: 0,
    };
    for (const p of baseFilteredParticipants) {
      counts[p.status] += 1;
    }
    return counts;
  }, [baseFilteredParticipants]);

  // F-090: Terkunci & Terputus selalu naik ke atas
  const visibleParticipants = useMemo(() => {
    const q = nameQuery.trim().toLowerCase();
    return baseFilteredParticipants
      .filter((p) => {
        if (statusFilter !== "all" && p.status !== statusFilter) return false;
        if (q && !p.name.toLowerCase().includes(q) && !p.nis.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = STATUS_MAP[a.status].priority - STATUS_MAP[b.status].priority;
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      });
  }, [baseFilteredParticipants, statusFilter, nameQuery]);

  const examUnlockRequests = useMemo(
    () => unlockRequests.filter((r) => r.examId === selectedExamId),
    [unlockRequests, selectedExamId],
  );
  const pendingUnlockCount = examUnlockRequests.filter((r) => r.status === "pending").length;

  const examReports = useMemo(
    () => reports.filter((r) => r.examId === selectedExamId),
    [reports, selectedExamId],
  );
  const newReportCount = examReports.filter((r) => r.status === "baru").length;

  const detailParticipant = detailParticipantId
    ? participants.find((p) => p.id === detailParticipantId) ?? null
    : null;

  const openActionModal = (kind: StudentActionKind, participant: PantauParticipant) => {
    setActionModal({ kind, participant });
    setActionMinutes(10);
    setActionReason("");
    setVerifChoice("verif_admin");
    setModalError("");
  };

  const submitStudentAction = () => {
    if (!actionModal) return;
    const trimmedReason = actionReason.trim();
    if (
      (actionModal.kind === "decide_verif" ||
        actionModal.kind === "add_time" ||
        actionModal.kind === "reset_session") &&
      !trimmedReason
    ) {
      setModalError("Alasan/catatan wajib diisi agar tercatat di riwayat aktivitas.");
      return;
    }
    const reason = trimmedReason || "Keputusan admin saat pemantauan";
    if (actionModal.kind === "add_time") {
      addTime(actionModal.participant.id, actionMinutes, reason);
      showToast(`Waktu ${actionModal.participant.name} ditambah +${actionMinutes} menit.`);
    } else if (actionModal.kind === "reset_session") {
      resetSession(actionModal.participant.id, reason);
      showToast(`Sesi ${actionModal.participant.name} direset (kunci tidak dibuka).`);
    } else if (actionModal.kind === "mark_finished") {
      markFinished(actionModal.participant.id, reason);
      showToast(`${actionModal.participant.name} ditandai Selesai (Verif admin).`);
    } else if (actionModal.kind === "decide_verif") {
      decideVerification(actionModal.participant.id, verifChoice, reason);
      showToast(
        `Status ${actionModal.participant.name}: ${
          verifChoice === "verif_admin" ? "Verif admin" : "Tetap Tanpa verif"
        }.`,
      );
    }
    setModalError("");
    setActionModal(null);
  };

  const openUnlockModal = (req: UnlockRequestItem, defaultDecision: "unlocked" | "rejected") => {
    setUnlockModalReq(req);
    setUnlockDecision(defaultDecision);
    setUnlockKendala(req.kendala || KENDALA_OPTIONS[0]);
    setUnlockNote("");
    setUnlockMinutes(0);
    setModalError("");
  };

  const submitUnlockDecision = () => {
    if (!unlockModalReq) return;
    const note = unlockNote.trim();
    if (unlockDecision === "rejected" && !note) {
      setModalError("Catatan admin wajib diisi saat menolak permintaan buka kunci.");
      return;
    }
    decideUnlock(unlockModalReq.id, {
      decision: unlockDecision,
      kendala: unlockKendala,
      note,
      addedMinutes: unlockDecision === "unlocked" ? unlockMinutes : 0,
    });
    showToast(
      unlockDecision === "unlocked"
        ? `Kunci ${unlockModalReq.name} berhasil dibuka.`
        : `Permintaan buka kunci ${unlockModalReq.name} ditolak.`,
    );
    setModalError("");
    setUnlockModalReq(null);
  };

  const resetAllFilters = () => {
    setSessionFilter("all");
    setRoomFilter("all");
    setClassFilter("all");
    setSubjectFilter("all");
    setStatusFilter("all");
    setNameQuery("");
  };

  const hasFilter =
    sessionFilter !== "all" ||
    roomFilter !== "all" ||
    classFilter !== "all" ||
    subjectFilter !== "all" ||
    statusFilter !== "all" ||
    nameQuery.trim().length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar Atas: Tab Utama + Pilih Ujian (satu baris rapi, tanpa kotak filter besar) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap rounded-xl border p-1 gap-1"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab("peserta")}
            className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer transition whitespace-nowrap"
            style={{
              backgroundColor: activeTab === "peserta" ? "var(--btn-primary-bg)" : "transparent",
              color: activeTab === "peserta" ? "var(--btn-primary-text)" : "var(--text-secondary)",
            }}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Peserta</span>
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular"
              style={{
                backgroundColor:
                  activeTab === "peserta"
                    ? "color-mix(in srgb, currentColor 16%, transparent)"
                    : "var(--bg-soft)",
              }}
            >
              {visibleParticipants.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("unlock")}
            className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer transition whitespace-nowrap"
            style={{
              backgroundColor: activeTab === "unlock" ? "var(--btn-primary-bg)" : "transparent",
              color: activeTab === "unlock" ? "var(--btn-primary-text)" : "var(--text-secondary)",
            }}
          >
            <LockKeyholeOpen className="h-3.5 w-3.5" />
            <span>Buka Kunci</span>
            {pendingUnlockCount > 0 && (
              <span className="rounded-full bg-[#D05151] px-2 py-0.5 text-[10px] font-bold text-white tabular">
                {pendingUnlockCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("laporan")}
            className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer transition whitespace-nowrap"
            style={{
              backgroundColor: activeTab === "laporan" ? "var(--btn-primary-bg)" : "transparent",
              color: activeTab === "laporan" ? "var(--btn-primary-text)" : "var(--text-secondary)",
            }}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Laporan Pengawas</span>
            {newReportCount > 0 && (
              <span className="rounded-full bg-[#DDA458] px-2 py-0.5 text-[10px] font-bold text-[#112840] tabular">
                {newReportCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="tint-amber rounded-full px-2.5 py-1 text-[10px] font-bold whitespace-nowrap">
            Preview Lokal
          </span>
          <select
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              resetAllFilters();
            }}
            aria-label="Pilih ujian berlangsung"
            className="rounded-xl border px-3.5 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-[#81B4B5]"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {ACTIVE_EXAMS.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 7 Status Ringkas — satu baris penuh di laptop/desktop (tanpa lubang kosong) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {STATUS_META.map((meta) => {
          const active = statusFilter === meta.key;
          return (
            <button
              key={meta.key}
              type="button"
              onClick={() => {
                setStatusFilter(active ? "all" : meta.key);
                setActiveTab("peserta");
              }}
              className={`surface-card flex flex-col justify-between gap-2 px-3.5 py-3 text-left transition-all cursor-pointer ${
                active ? "ring-2 ring-[#D05151] -translate-y-0.5" : "hover:-translate-y-0.5"
              }`}
              style={{
                borderLeft: `3px solid ${meta.color}`,
                backgroundColor: active
                  ? `color-mix(in srgb, ${meta.color} 14%, var(--bg-card))`
                  : "var(--bg-card)",
              }}
            >
              <span
                className="text-[11px] font-bold leading-tight truncate"
                style={{ color: "var(--text-muted)" }}
              >
                {meta.label}
              </span>
              <span
                className="text-2xl font-extrabold tabular leading-none"
                style={{ color: meta.color }}
              >
                {statusCounts[meta.key]}
              </span>
            </button>
          );
        })}
      </section>

      {/* Filter & Pencarian Ringkas (sebaris di atas tabel Peserta) */}
      {activeTab === "peserta" && (
        <div className="surface-card flex flex-wrap items-center justify-between gap-2.5 p-3.5">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative flex min-w-[200px] flex-1 max-w-xs items-center">
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="text"
                value={nameQuery}
                onChange={(e) => setNameQuery(e.target.value)}
                placeholder="Cari nama atau NIS siswa..."
                className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <select
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              aria-label="Filter sesi"
              className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Semua Sesi</option>
              {filterOptions.sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              aria-label="Filter ruangan"
              className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Semua Ruangan</option>
              {filterOptions.rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              aria-label="Filter kelas"
              className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Semua Kelas</option>
              {filterOptions.classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter mapel"
              className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <option value="all">Semua Mapel</option>
              {filterOptions.subjects.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {hasFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer hover:opacity-80"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <span
            className="text-[11px] font-semibold tabular whitespace-nowrap"
            style={{ color: "var(--text-muted)" }}
          >
            {visibleParticipants.length} peserta
          </span>
        </div>
      )}

      {/* TAB 1: TABEL PESERTA */}
      {activeTab === "peserta" && (
        <section className="surface-card overflow-hidden">
          {/* Tampilan Kartu Mobile (F-088: nyaman dipakai admin sambil berkeliling) */}
          <div className="divide-y md:hidden" style={{ borderColor: "var(--divider)" }}>
            {visibleParticipants.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                Tidak ada peserta yang cocok dengan filter saat ini.
              </div>
            ) : (
              visibleParticipants.map((p) => {
                const meta = STATUS_MAP[p.status];
                const pct = Math.round((p.answeredCount / p.totalQuestions) * 100);
                const canAddTime =
                  p.status === "mengerjakan" ||
                  p.status === "terkunci" ||
                  p.status === "terputus";
                const canMarkDone =
                  p.status === "mengerjakan" ||
                  p.status === "menunggu_scan" ||
                  p.status === "terputus";
                const canDecideVerif =
                  p.status === "selesai" && p.verificationFlag === "tanpa_verif";

                return (
                  <div
                    key={p.id}
                    className="p-4 space-y-2.5"
                    style={{
                      backgroundColor:
                        p.status === "terkunci"
                          ? "rgba(208,81,81,0.06)"
                          : p.status === "terputus"
                            ? "rgba(221,164,88,0.06)"
                            : "transparent",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailParticipantId(p.id)}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <p className="text-sm font-extrabold truncate" style={{ color: "var(--text-primary)" }}>
                          {p.name}
                        </p>
                        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {p.className} • {p.room} • {p.subject}
                        </p>
                      </button>
                      <span
                        className="shrink-0 inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
                        style={{ backgroundColor: meta.bgLight, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 text-[11px]">
                      <span className="tabular font-semibold" style={{ color: "var(--text-secondary)" }}>
                        Progres: {p.answeredCount}/{p.totalQuestions} ({pct}%)
                      </span>
                      <span className="tabular font-semibold" style={{ color: "var(--text-secondary)" }}>
                        {p.status === "selesai" ? "Selesai" : `${p.remainingMinutes} mnt`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDetailParticipantId(p.id)}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular cursor-pointer ${
                          p.violations.length >= 3
                            ? "tint-coral"
                            : p.violations.length > 0
                              ? "tint-amber"
                              : ""
                        }`}
                        style={
                          p.violations.length === 0
                            ? { backgroundColor: "var(--bg-soft)", color: "var(--text-muted)" }
                            : undefined
                        }
                      >
                        {p.violations.length > 0 && <AlertTriangle className="h-3 w-3" />}
                        {p.violations.length}×
                      </button>
                    </div>

                    {(canAddTime ||
                      (p.status !== "selesai" && p.status !== "belum_masuk") ||
                      canMarkDone ||
                      canDecideVerif) && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {canAddTime && (
                          <button
                            type="button"
                            onClick={() => openActionModal("add_time", p)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                              backgroundColor: "var(--bg-panel)",
                            }}
                          >
                            <Clock className="h-3 w-3" /> +Waktu
                          </button>
                        )}
                        {p.status !== "selesai" && p.status !== "belum_masuk" && (
                          <button
                            type="button"
                            onClick={() => openActionModal("reset_session", p)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                              backgroundColor: "var(--bg-panel)",
                            }}
                          >
                            <RotateCcw className="h-3 w-3" /> Reset
                          </button>
                        )}
                        {canMarkDone && (
                          <button
                            type="button"
                            onClick={() => openActionModal("mark_finished", p)}
                            className="tint-teal inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Selesai
                          </button>
                        )}
                        {canDecideVerif && (
                          <button
                            type="button"
                            onClick={() => openActionModal("decide_verif", p)}
                            className="tint-coral inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                          >
                            <ShieldAlert className="h-3 w-3" /> Putuskan
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="thead-nilai text-[13px] font-bold uppercase tracking-wider">
                  <th className="px-4 py-3.5 whitespace-nowrap">Peserta</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Kelas &amp; Ruang</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Mapel</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Progres</th>
                  <th className="px-4 py-3.5 text-center whitespace-nowrap">Sisa Waktu</th>
                  <th className="px-4 py-3.5 text-center whitespace-nowrap">Pelanggaran</th>
                  <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleParticipants.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-12 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Tidak ada peserta yang cocok dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  visibleParticipants.map((p) => {
                    const meta = STATUS_MAP[p.status];
                    const pct = Math.round((p.answeredCount / p.totalQuestions) * 100);
                    const initials = p.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0] ?? "")
                      .join("")
                      .toUpperCase();
                    const canAddTime =
                      p.status === "mengerjakan" ||
                      p.status === "terkunci" ||
                      p.status === "terputus";
                    const canMarkDone =
                      p.status === "mengerjakan" ||
                      p.status === "menunggu_scan" ||
                      p.status === "terputus";
                    const canDecideVerif =
                      p.status === "selesai" && p.verificationFlag === "tanpa_verif";
                    const isUrgent = p.status === "terkunci" || p.status === "terputus";

                    return (
                      <tr
                        key={p.id}
                        className="border-t transition-colors hover:bg-white/[0.025]"
                        style={{
                          borderColor: "var(--divider)",
                          borderLeft: `3px solid ${meta.color}`,
                          backgroundColor:
                            p.status === "terkunci"
                              ? "color-mix(in srgb, #D05151 7%, transparent)"
                              : p.status === "terputus"
                                ? "color-mix(in srgb, #DDA458 7%, transparent)"
                                : "transparent",
                        }}
                      >
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setDetailParticipantId(p.id)}
                            className="flex items-center gap-3 text-left group cursor-pointer"
                          >
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                              style={{ backgroundColor: meta.color }}
                            >
                              {initials || "SW"}
                            </span>
                            <div className="min-w-0">
                              <p
                                className="truncate text-sm font-extrabold group-hover:underline"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {p.name}
                              </p>
                              <p className="truncate text-[13px] tabular" style={{ color: "var(--text-muted)" }}>
                                NIS {p.nis} • {p.proctor}
                              </p>
                            </div>
                          </button>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span className="tint-teal rounded-md px-2 py-0.5 text-[12px] font-bold">
                              {p.className}
                            </span>
                            <span className="text-[12px] font-medium" style={{ color: "var(--text-muted)" }}>
                              Ruang {p.room}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-sm font-semibold whitespace-nowrap" style={{ color: "var(--text-primary)" }}>
                          {p.subject}
                        </td>

                        <td className="px-4 py-3.5 w-40">
                          <div className="flex items-center justify-between text-[13px] font-bold mb-1.5">
                            <span className="tabular" style={{ color: "var(--text-primary)" }}>
                              {p.answeredCount}/{p.totalQuestions}
                            </span>
                            <span className="tabular" style={{ color: meta.color }}>
                              {pct}%
                            </span>
                          </div>
                          <div
                            className="h-2 w-full rounded-full overflow-hidden"
                            style={{ backgroundColor: "var(--bg-soft)" }}
                          >
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${pct}%`, backgroundColor: meta.color }}
                            />
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {p.status === "selesai" ? (
                            <span className="text-sm" style={{ color: "var(--text-muted)" }}>—</span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-extrabold tabular"
                              style={{
                                backgroundColor: "var(--bg-soft)",
                                color: p.remainingMinutes <= 15 ? "#D05151" : "var(--text-primary)",
                              }}
                            >
                              {p.remainingMinutes} mnt
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailParticipantId(p.id)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-bold tabular cursor-pointer transition hover:opacity-80 ${
                              p.violations.length >= 3
                                ? "tint-coral"
                                : p.violations.length > 0
                                  ? "tint-amber"
                                  : ""
                            }`}
                            style={
                              p.violations.length === 0
                                ? { backgroundColor: "var(--bg-soft)", color: "var(--text-muted)" }
                                : undefined
                            }
                          >
                            {p.violations.length > 0 && <AlertTriangle className="h-3.5 w-3.5" />}
                            {p.violations.length}×
                          </button>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-bold whitespace-nowrap"
                              style={{
                                backgroundColor: `color-mix(in srgb, ${meta.color} 16%, transparent)`,
                                color: meta.color,
                              }}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${isUrgent ? "animate-pulse" : ""}`}
                                style={{ backgroundColor: meta.color }}
                              />
                              {meta.label}
                            </span>
                            {p.status === "selesai" && p.verificationFlag === "tanpa_verif" && (
                              <span className="tint-amber rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap">
                                Tanpa verif
                              </span>
                            )}
                            {p.status === "selesai" && p.verificationFlag === "verif_admin" && (
                              <span className="tint-emerald rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap">
                                Verif admin
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {canAddTime && (
                              <button
                                type="button"
                                onClick={() => openActionModal("add_time", p)}
                                title="Tambah Waktu"
                                className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold cursor-pointer transition hover:opacity-80"
                                style={{
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                  backgroundColor: "var(--bg-panel)",
                                }}
                              >
                                <Clock className="h-3.5 w-3.5 text-[#81B4B5]" /> +Waktu
                              </button>
                            )}
                            {p.status !== "selesai" && p.status !== "belum_masuk" && (
                              <button
                                type="button"
                                onClick={() => openActionModal("reset_session", p)}
                                title="Reset Sesi"
                                className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold cursor-pointer transition hover:opacity-80"
                                style={{
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                  backgroundColor: "var(--bg-panel)",
                                }}
                              >
                                <RotateCcw className="h-3.5 w-3.5 text-[#DDA458]" /> Reset
                              </button>
                            )}
                            {canMarkDone && (
                              <button
                                type="button"
                                onClick={() => openActionModal("mark_finished", p)}
                                title="Tandai Selesai"
                                className="tint-teal inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-bold cursor-pointer transition hover:opacity-85"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Selesai
                              </button>
                            )}
                            {canDecideVerif && (
                              <button
                                type="button"
                                onClick={() => openActionModal("decide_verif", p)}
                                title="Putuskan Status"
                                className="tint-coral inline-flex whitespace-nowrap items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-bold cursor-pointer transition hover:opacity-85"
                              >
                                <ShieldAlert className="h-3.5 w-3.5" /> Putuskan
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div
            className="border-t px-4 py-2.5 text-[13px]"
            style={{ borderColor: "var(--divider)", color: "var(--text-muted)" }}
          >
            Klik nama siswa untuk melihat riwayat pelanggaran &amp; buka kunci. Jawaban siswa tidak ditampilkan di panel admin.
          </div>
        </section>
      )}

      {/* TAB 2: PANEL PERMINTAAN BUKA KUNCI (F-093) */}
      {activeTab === "unlock" && (
        <section className="space-y-3">
          {examUnlockRequests.length === 0 ? (
            <div className="surface-card p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              Belum ada permintaan buka kunci untuk ujian ini.
            </div>
          ) : (
            examUnlockRequests.map((req) => (
              <div
                key={req.id}
                className="surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
                      {req.name}
                    </h3>
                    <span className="tint-coral rounded-full px-2.5 py-0.5 text-xs font-bold">
                      {req.violationCount}× pelanggaran
                    </span>
                    <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
                      {req.requestedAt}
                    </span>
                  </div>
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                    {req.className} • Ruang {req.room} • Pengawas: <strong>{req.proctor}</strong>
                  </p>
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                    Kendala dari pengawas: <strong>{req.kendala}</strong>
                  </p>
                  {req.status !== "pending" && (
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-[13px]">
                      <span
                        className={`rounded-full px-3 py-0.5 font-bold ${
                          req.status === "unlocked" ? "tint-emerald" : "tint-coral"
                        }`}
                      >
                        {req.status === "unlocked" ? "Dibuka" : "Ditolak"} • {req.decidedAt}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {req.decisionKendala}
                        {req.addedMinutes ? ` (+${req.addedMinutes} mnt)` : ""}
                        {req.decisionNote ? ` — "${req.decisionNote}"` : ""}
                      </span>
                    </div>
                  )}
                </div>

                {req.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openUnlockModal(req, "unlocked")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#81B4B5] px-4 py-2 text-sm font-bold text-[#112840] cursor-pointer hover:opacity-90"
                    >
                      <Check className="h-4 w-4" /> Buka Kunci
                    </button>
                    <button
                      type="button"
                      onClick={() => openUnlockModal(req, "rejected")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#D05151]/15 px-4 py-2 text-sm font-bold text-[#D05151] cursor-pointer hover:bg-[#D05151] hover:text-white"
                    >
                      <XCircle className="h-4 w-4" /> Tolak
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 3: LAPORAN PENGAWAS (F-098) */}
      {activeTab === "laporan" && (
        <section className="space-y-3">
          {examReports.length === 0 ? (
            <div className="surface-card p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              Belum ada laporan masuk dari pengawas.
            </div>
          ) : (
            examReports.map((rep) => (
              <div
                key={rep.id}
                className="surface-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        rep.status === "baru" ? "tint-amber" : "tint-emerald"
                      }`}
                    >
                      {rep.status === "baru" ? "Baru" : `Ditangani • ${rep.handledAt}`}
                    </span>
                    <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                      Ruang {rep.room} • {rep.proctor}
                    </span>
                    <span className="text-[13px]" style={{ color: "var(--text-muted)" }}>
                      {rep.time}
                    </span>
                  </div>
                  {rep.studentName && (
                    <p className="text-sm font-semibold" style={{ color: "var(--text-secondary)" }}>
                      Siswa terkait: {rep.studentName}
                    </p>
                  )}
                  <p className="text-sm sm:text-base leading-relaxed" style={{ color: "var(--text-primary)" }}>
                    {rep.message}
                  </p>
                </div>

                {rep.status === "baru" && (
                  <button
                    type="button"
                    onClick={() => markReportHandled(rep.id)}
                    className="btn-primary shrink-0 px-4 py-2 text-sm"
                  >
                    Tandai Ditangani
                  </button>
                )}
              </div>
            ))
          )}
        </section>
      )}

      {/* Log aktivitas singkat sesi ini */}
      {activityLogs.length > 0 && (
        <section className="surface-card p-4 sm:p-5 space-y-2">
          <h3 className="text-sm font-extrabold uppercase tracking-wide" style={{ color: "var(--text-muted)" }}>
            Catatan Keputusan Sesi Ini
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {activityLogs.slice(0, 6).map((log) => (
              <p key={log.id} className="text-sm" style={{ color: "var(--text-secondary)" }}>
                <span className="tabular font-semibold" style={{ color: "var(--text-muted)" }}>
                  [{log.time}]
                </span>{" "}
                <strong>{log.action}</strong> — {log.target}: {log.detail}
              </p>
            ))}
          </div>
        </section>
      )}

      {/* MODAL DETAIL RIWAYAT SISWA (F-091) */}
      {detailParticipant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={() => setDetailParticipantId(null)}
          />
          <div
            className="relative z-10 w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold" style={{ color: "var(--text-primary)" }}>
                  {detailParticipant.name}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  NIS {detailParticipant.nis} • {detailParticipant.className} • {detailParticipant.room} • {detailParticipant.subject}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailParticipantId(null)}
                aria-label="Tutup detail"
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl p-2.5" style={{ backgroundColor: "var(--bg-soft)" }}>
                <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>Progres</p>
                <p className="text-sm font-extrabold tabular" style={{ color: "var(--text-primary)" }}>
                  {detailParticipant.answeredCount}/{detailParticipant.totalQuestions}
                </p>
              </div>
              <div className="rounded-xl p-2.5" style={{ backgroundColor: "var(--bg-soft)" }}>
                <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>Sisa Waktu</p>
                <p className="text-sm font-extrabold tabular" style={{ color: "var(--text-primary)" }}>
                  {detailParticipant.status === "selesai" ? "—" : `${detailParticipant.remainingMinutes} mnt`}
                </p>
              </div>
              <div className="rounded-xl p-2.5" style={{ backgroundColor: "var(--bg-soft)" }}>
                <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>Pelanggaran</p>
                <p className="text-sm font-extrabold tabular text-[#D05151]">
                  {detailParticipant.violations.length}×
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                Riwayat Pelanggaran
              </h4>
              {detailParticipant.violations.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Belum ada catatan pelanggaran.
                </p>
              ) : (
                detailParticipant.violations.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      {v.type}
                    </span>
                    <span className="tabular shrink-0" style={{ color: "var(--text-muted)" }}>
                      {v.time} • {v.durationSec} dtk
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                Riwayat Buka Kunci
              </h4>
              {detailParticipant.unlockHistory.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Belum ada keputusan buka kunci.
                </p>
              ) : (
                detailParticipant.unlockHistory.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border px-3 py-2 text-xs space-y-0.5"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          h.decision === "dibuka" ? "tint-emerald" : "tint-coral"
                        }`}
                      >
                        {h.decision === "dibuka" ? "Dibuka" : "Ditolak"} ({h.kendala})
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>{h.time}</span>
                    </div>
                    <p style={{ color: "var(--text-secondary)" }}>
                      {h.note}
                      {h.addedMinutes > 0 ? ` • +${h.addedMinutes} mnt` : ""}
                    </p>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setDetailParticipantId(null)}
              className="btn-primary w-full py-2.5 text-xs"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* MODAL KEPUTUSAN BUKA KUNCI (F-093) */}
      {unlockModalReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={() => setUnlockModalReq(null)}
          />
          <div
            className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
                  Keputusan Buka Kunci
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {unlockModalReq.name} • {unlockModalReq.className} ({unlockModalReq.room})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnlockModalReq(null)}
                aria-label="Tutup"
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setUnlockDecision("unlocked")}
                className={`flex-1 rounded-full py-2 text-xs font-bold cursor-pointer border ${
                  unlockDecision === "unlocked"
                    ? "bg-[#81B4B5] text-[#112840] border-[#81B4B5]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                Buka Kunci
              </button>
              <button
                type="button"
                onClick={() => setUnlockDecision("rejected")}
                className={`flex-1 rounded-full py-2 text-xs font-bold cursor-pointer border ${
                  unlockDecision === "rejected"
                    ? "bg-[#D05151] text-white border-[#D05151]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                Tolak
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Kendala
              </label>
              <select
                value={unlockKendala}
                onChange={(e) => setUnlockKendala(e.target.value)}
                className="control-input h-9 w-full px-3 text-xs"
              >
                {KENDALA_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            {unlockDecision === "unlocked" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Tambah Menit (opsional)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={unlockMinutes}
                  onChange={(e) => setUnlockMinutes(Number(e.target.value) || 0)}
                  className="control-input h-9 w-full px-3 text-xs tabular"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Catatan Admin
              </label>
              <textarea
                rows={3}
                value={unlockNote}
                onChange={(e) => setUnlockNote(e.target.value)}
                placeholder="Tuliskan alasan keputusan..."
                className="w-full rounded-2xl border p-3 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {modalError && (
              <p className="tint-coral rounded-xl px-3 py-2 text-xs font-semibold">
                {modalError}
              </p>
            )}

            <button
              type="button"
              onClick={submitUnlockDecision}
              className={unlockDecision === "unlocked" ? "btn-primary w-full py-2.5 text-xs" : "btn-coral w-full py-2.5 text-xs"}
            >
              Simpan Keputusan
            </button>
          </div>
        </div>
      )}

      {/* MODAL AKSI SISWA (F-094–F-097) */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={() => setActionModal(null)}
          />
          <div
            className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
                  {actionModal.kind === "add_time" && "Tambah Waktu"}
                  {actionModal.kind === "reset_session" && "Reset Sesi"}
                  {actionModal.kind === "mark_finished" && "Tandai Selesai"}
                  {actionModal.kind === "decide_verif" && "Putuskan Status"}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {actionModal.participant.name} • {actionModal.participant.room}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                aria-label="Tutup"
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionModal.kind === "add_time" && (
              <div className="space-y-1">
                <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Tambahan Menit
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={actionMinutes}
                  onChange={(e) => setActionMinutes(Number(e.target.value) || 1)}
                  className="control-input h-9 w-full px-3 text-xs tabular"
                />
              </div>
            )}

            {actionModal.kind === "reset_session" && (
              <p className="tint-amber rounded-xl px-3 py-2 text-xs">
                HP lama dipaksa keluar dan sisa waktu dipulihkan dari server. Reset sesi{" "}
                <strong>tidak membuka kunci</strong> jika siswa sedang Terkunci.
              </p>
            )}

            {actionModal.kind === "mark_finished" && (
              <p className="tint-teal rounded-xl px-3 py-2 text-xs">
                Jawaban tersimpan dijadikan final dan siswa diberi tanda <strong>Verif admin</strong>.
              </p>
            )}

            {actionModal.kind === "decide_verif" && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setVerifChoice("verif_admin")}
                  className={`flex-1 rounded-full py-2 text-xs font-bold cursor-pointer border ${
                    verifChoice === "verif_admin"
                      ? "bg-[#81B4B5] text-[#112840] border-[#81B4B5]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Verif admin
                </button>
                <button
                  type="button"
                  onClick={() => setVerifChoice("tanpa_verif")}
                  className={`flex-1 rounded-full py-2 text-xs font-bold cursor-pointer border ${
                    verifChoice === "tanpa_verif"
                      ? "bg-[#C2781F] text-white border-[#C2781F]"
                      : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  Tetap Tanpa verif
                </button>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Alasan / Catatan
              </label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Tuliskan alasan tindakan..."
                className="w-full rounded-2xl border p-3 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-input)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {modalError && (
              <p className="tint-coral rounded-xl px-3 py-2 text-xs font-semibold">
                {modalError}
              </p>
            )}

            <button
              type="button"
              onClick={submitStudentAction}
              className="btn-primary w-full py-2.5 text-xs"
            >
              Simpan Tindakan
            </button>
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xl"
          style={{
            backgroundColor: "#112840",
            borderColor: "#81B4B5",
            color: "#FFFFFF",
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
