"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  History,
  KeyRound,
  Lock,
  Megaphone,
  RefreshCw,
} from "lucide-react";
import { useGuruContext } from "@/components/GuruShell";
import {
  announcePackageScores,
  applyAnswerKeyFix,
  computeQuestionAnalysis,
  previewAnswerKeyChangeImpact,
  recalculateAndSaveScores,
} from "@/lib/supabase/guru-service";
import type { OptionLabel } from "@/lib/types/guru";

type NilaiTab = "nilai" | "kunci" | "analisis";

function getVerificationBadgeClass(tanda: string): string {
  if (tanda === "Verif admin") return "tint-amber";
  if (tanda === "Tanpa verif") return "tint-coral";
  return "tint-teal";
}

function getDifficultyBadgeClass(level: "Mudah" | "Sedang" | "Sukar"): string {
  if (level === "Mudah") return "tint-emerald";
  if (level === "Sedang") return "tint-amber";
  return "tint-coral";
}

export function KelolaNilaiView() {
  const {
    workspace,
    setWorkspace,
    selectedSubject,
    selectedSubjectItem,
    searchQuery,
    demoAccountId,
    loadingWorkspace,
  } = useGuruContext();

  const [selectedPaketId, setSelectedPaketId] = useState<string>("");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<NilaiTab>("nilai");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [announceConfirmOpen, setAnnounceConfirmOpen] = useState(false);

  // State Perbaiki Kunci (F-048)
  const [selectedSoalId, setSelectedSoalId] = useState<string>("");
  const [newKeyLabel, setNewKeyLabel] = useState<OptionLabel>("A");

  const subjectPackages = useMemo(() => {
    if (!workspace || !selectedSubjectItem) return [];
    return workspace.packages.filter((p) => p.subjectId === selectedSubjectItem.id);
  }, [workspace, selectedSubjectItem]);

  const activePackage = useMemo(() => {
    if (subjectPackages.length === 0) return null;
    const found = subjectPackages.find((p) => p.id === selectedPaketId);
    if (found) return found;
    // Prioritaskan paket yang sudah memiliki data pengerjaan nilai
    const withScores = subjectPackages.find((p) =>
      workspace?.scoreRows.some((r) => r.paketId === p.id)
    );
    return withScores ?? subjectPackages[0];
  }, [subjectPackages, selectedPaketId, workspace]);

  const packageScores = useMemo(() => {
    if (!workspace || !activePackage) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.scoreRows
      .filter((r) => r.paketId === activePackage.id)
      .filter((r) => classFilter === "all" || r.classId === classFilter)
      .filter((r) => {
        if (!q) return true;
        return (
          r.studentName.toLowerCase().includes(q) ||
          r.studentNis.toLowerCase().includes(q) ||
          r.className.toLowerCase().includes(q)
        );
      });
  }, [workspace, activePackage, classFilter, searchQuery]);

  const packageQuestions = useMemo(() => {
    if (!workspace || !activePackage) return [];
    return workspace.questions
      .filter((q) => q.paketId === activePackage.id)
      .sort((a, b) => a.nomor - b.nomor);
  }, [workspace, activePackage]);

  const activeQuestionForFix = useMemo(() => {
    if (packageQuestions.length === 0) return null;
    return (
      packageQuestions.find((q) => q.id === selectedSoalId) ?? packageQuestions[0]
    );
  }, [packageQuestions, selectedSoalId]);

  const keyFixImpact = useMemo(() => {
    if (
      !workspace ||
      !activePackage ||
      !activeQuestionForFix ||
      newKeyLabel === activeQuestionForFix.correctOptionLabel
    ) {
      return [];
    }
    return previewAnswerKeyChangeImpact({
      paketId: activePackage.id,
      soalId: activeQuestionForFix.id,
      newOptionLabel: newKeyLabel,
      questions: workspace.questions,
      scoreRows: workspace.scoreRows,
      studentAnswers: workspace.studentAnswers,
    });
  }, [workspace, activePackage, activeQuestionForFix, newKeyLabel]);

  const analysisRows = useMemo(() => {
    if (!workspace || !activePackage) return [];
    return computeQuestionAnalysis({
      paketId: activePackage.id,
      questions: workspace.questions,
      scoreRows: workspace.scoreRows,
      studentAnswers: workspace.studentAnswers,
    });
  }, [workspace, activePackage]);

  if (loadingWorkspace || !workspace) {
    return (
      <div
        className="surface-card p-8 text-center text-sm"
        style={{ color: "var(--text-muted)" }}
      >
        Memuat data Kelola Nilai...
      </div>
    );
  }

  if (!activePackage) {
    return (
      <div className="surface-card p-10 text-center space-y-2">
        <Award
          className="mx-auto h-10 w-10"
          style={{ color: "var(--text-muted)" }}
        />
        <h2 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
          Belum ada paket ujian untuk mapel {selectedSubject}
        </h2>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Nilai ujian akan muncul di sini setelah paket soal mapel Anda diujikan.
        </p>
      </div>
    );
  }

  const classMap = new Map(workspace.classes.map((c) => [c.id, c]));
  const availableClasses = Array.from(
    new Set([
      ...activePackage.linkedClassIds,
      ...workspace.scoreRows
        .filter((r) => r.paketId === activePackage.id)
        .map((r) => r.classId),
    ])
  )
    .map((id) => classMap.get(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const isPublished = activePackage.scoreStatus === "Diumumkan";
  const isExamFinished = activePackage.examStatus === "Selesai";

  const scoredParticipants = packageScores.filter(
    (r) => r.attendanceStatus !== "Belum masuk"
  );
  const avgScore =
    scoredParticipants.length > 0
      ? (
          scoredParticipants.reduce((a, b) => a + b.score, 0) /
          scoredParticipants.length
        ).toFixed(1)
      : "0.0";
  const maxScore =
    scoredParticipants.length > 0
      ? Math.max(...scoredParticipants.map((r) => r.score)).toFixed(1)
      : "0.0";
  const minScore =
    scoredParticipants.length > 0
      ? Math.min(...scoredParticipants.map((r) => r.score)).toFixed(1)
      : "0.0";

  const packageKeyHistory = workspace.keyHistory.filter(
    (h) => h.paketId === activePackage.id
  );

  const handleRecalculate = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await recalculateAndSaveScores(
        workspace,
        activePackage.id,
        demoAccountId
      );
      setWorkspace(next);
      setFeedback({
        type: "ok",
        text: "Seluruh nilai siswa berhasil dihitung ulang otomatis dari jawaban tersimpan (F-046).",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menghitung ulang nilai.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAnnounceScores = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await announcePackageScores(
        workspace,
        activePackage.id,
        demoAccountId
      );
      setWorkspace(next);
      setAnnounceConfirmOpen(false);
      setFeedback({
        type: "ok",
        text: `Nilai ${activePackage.subjectShort} (${activePackage.examName}) resmi diumumkan ke aplikasi siswa (F-047).`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal mengumumkan nilai.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyKeyFix = async () => {
    if (!activeQuestionForFix) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await applyAnswerKeyFix(
        workspace,
        {
          paketId: activePackage.id,
          soalId: activeQuestionForFix.id,
          newOptionLabel: newKeyLabel,
        },
        demoAccountId
      );
      setWorkspace(next);
      setFeedback({
        type: "ok",
        text: `Kunci soal no. ${activeQuestionForFix.nomor} diubah dari ${activeQuestionForFix.correctOptionLabel} → ${newKeyLabel}. Kunci di Kelola Soal & nilai ${keyFixImpact.length} siswa ikut diperbarui (F-048).`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal memperbaiki kunci jawaban.",
      });
    } finally {
      setBusy(false);
    }
  };

  const jumpToKeyFix = (soalId: string, currentLabel: OptionLabel) => {
    setSelectedSoalId(soalId);
    const alt = (["A", "B", "C", "D", "E"] as OptionLabel[]).find(
      (l) => l !== currentLabel
    );
    if (alt) setNewKeyLabel(alt);
    setActiveTab("kunci");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Bar Saringan Ujian, Kelas, Status Nilai, & Tombol Umumkan */}
      <section className="surface-card p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="nilai-ujian-select"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Ujian ({selectedSubject})
            </label>
            <select
              id="nilai-ujian-select"
              value={activePackage.id}
              onChange={(e) => {
                setSelectedPaketId(e.target.value);
                setClassFilter("all");
                setFeedback(null);
              }}
              className="control-input h-10 px-4 text-xs font-bold cursor-pointer"
            >
              {subjectPackages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.examName} ({pkg.examStatus})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="nilai-kelas-select"
              className="mb-1 block text-[11px] font-bold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Filter Kelas
            </label>
            <select
              id="nilai-kelas-select"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="control-input h-10 px-4 text-xs font-bold cursor-pointer"
            >
              <option value="all">Semua Kelas</option>
              {availableClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pb-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold ${
                isPublished ? "tint-emerald" : "tint-amber"
              }`}
            >
              {isPublished ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              Status Nilai: {activePackage.scoreStatus}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleRecalculate}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs sm:text-sm font-bold cursor-pointer"
            style={{
              backgroundColor: "var(--bg-soft)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Hitung Nilai
          </button>

          <button
            type="button"
            disabled={busy || isPublished}
            onClick={() => setAnnounceConfirmOpen(true)}
            className="btn-coral inline-flex h-10 items-center gap-1.5 px-4 text-xs sm:text-sm disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Megaphone className="h-4 w-4" />
            {isPublished ? "Nilai Sudah Diumumkan" : "Umumkan Nilai"}
          </button>
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "tint-emerald border-[#5EC2B4]/40"
              : "tint-coral border-[#D05151]/40"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* KPI Ringkas */}
      <section className="grid gap-4 sm:grid-cols-4">
        <div className="kpi-card kpi-navy p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#CFE8E9]/85">
            Siswa Dinilai
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular">
            {scoredParticipants.length} / {packageScores.length}
          </p>
        </div>
        <div className="kpi-card kpi-teal p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
            Rata-rata Nilai
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular">{avgScore}</p>
        </div>
        <div className="kpi-card kpi-emerald p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
            Nilai Tertinggi
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular">{maxScore}</p>
        </div>
        <div className="kpi-card kpi-amber p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
            Nilai Terendah
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular">{minScore}</p>
        </div>
      </section>

      {/* Sub-Tabs Kelola Nilai */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "nilai" as const, label: "Tabel Nilai Siswa", icon: Award },
          { id: "kunci" as const, label: "Perbaiki Kunci", icon: KeyRound },
          { id: "analisis" as const, label: "Analisis Soal", icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs sm:text-sm font-bold border transition cursor-pointer ${
                active ? "text-white" : ""
              }`}
              style={
                active
                  ? { backgroundColor: "#112840", borderColor: "#112840" }
                  : {
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }
              }
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TABEL NILAI SISWA (F-045, F-046) */}
      {activeTab === "nilai" && (
        <section className="surface-card overflow-hidden">
          <div
            className="px-5 py-3 border-b flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: "var(--divider)", color: "var(--text-muted)" }}
          >
            <span>
              Rumus: <strong>(Jumlah Benar / Jumlah Soal) × 100</strong>. Soal kosong
              dihitung salah, siswa Terkunci &amp; Tanpa verif tetap dihitung.
            </span>
            <span>Kolom Tanda hanya terlihat oleh Guru &amp; Admin</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="thead-nilai text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-14 text-center font-bold">No</th>
                  <th className="py-3.5 px-4 font-bold">Nama Siswa</th>
                  <th className="py-3.5 px-4 font-bold">Kelas</th>
                  <th className="py-3.5 px-4 text-center font-bold">Status</th>
                  <th className="py-3.5 px-4 text-center font-bold">Jumlah Benar</th>
                  <th className="py-3.5 px-4 text-center font-bold">Nilai</th>
                  <th className="py-3.5 px-4 text-center font-bold">Tanda</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {packageScores.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada data pengerjaan siswa untuk ujian &amp; mapel ini.
                    </td>
                  </tr>
                ) : (
                  packageScores.map((row, idx) => (
                    <tr key={row.pengerjaanId} className="hover:bg-black/[0.02]">
                      <td className="py-3 px-4 text-center font-bold tabular">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold" style={{ color: "var(--text-primary)" }}>
                          {row.studentName}
                        </p>
                        <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                          NIS: {row.studentNis}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-semibold">{row.className}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            row.attendanceStatus === "Selesai"
                              ? "tint-emerald"
                              : row.attendanceStatus === "Terkunci"
                                ? "tint-coral"
                                : "tint-amber"
                          }`}
                        >
                          {row.attendanceStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-bold tabular">
                        {row.correctCount} / {row.totalQuestions}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="text-sm font-extrabold tabular">
                          {row.score.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${getVerificationBadgeClass(
                            row.verificationStatus
                          )}`}
                        >
                          {row.verificationStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: PERBAIKI KUNCI (F-048) */}
      {activeTab === "kunci" && (
        <div className="space-y-5">
          {isPublished && (
            <div className="tint-coral flex items-center gap-2.5 rounded-2xl border border-[#D05151]/40 px-4 py-3 text-xs font-semibold">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                Perbaikan kunci dinonaktifkan karena nilai mapel ini sudah{" "}
                <strong>Diumumkan</strong>. Perbaiki kunci hanya aktif saat status
                nilai masih <strong>Ditahan</strong>.
              </span>
            </div>
          )}

          <section className="surface-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#D05151]" />
              <h3
                className="text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Perbaikan Kunci Jawaban (F-048)
              </h3>
            </div>

            {packageQuestions.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                Belum ada soal dalam paket ini.
              </p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Kiri: Pilih Soal & Kunci Baru */}
                <div className="lg:col-span-6 space-y-3.5">
                  <div>
                    <label
                      htmlFor="fix-soal-select"
                      className="mb-1.5 block text-xs font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Pilih Soal
                    </label>
                    <select
                      id="fix-soal-select"
                      disabled={isPublished}
                      value={activeQuestionForFix?.id ?? ""}
                      onChange={(e) => {
                        const nextQ = packageQuestions.find(
                          (q) => q.id === e.target.value
                        );
                        setSelectedSoalId(e.target.value);
                        if (nextQ) {
                          const alt = (["A", "B", "C", "D", "E"] as OptionLabel[]).find(
                            (l) => l !== nextQ.correctOptionLabel
                          );
                          if (alt) setNewKeyLabel(alt);
                        }
                      }}
                      className="w-full rounded-xl border px-3 py-2.5 text-xs font-semibold outline-none disabled:opacity-50"
                      style={{
                        backgroundColor: "var(--bg-panel)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {packageQuestions.map((q) => (
                        <option key={q.id} value={q.id}>
                          No. {q.nomor} (Kunci: {q.correctOptionLabel}) —{" "}
                          {q.teks.slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeQuestionForFix && (
                    <div
                      className="rounded-2xl border p-4 space-y-2.5 text-xs"
                      style={{
                        backgroundColor: "var(--bg-soft)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <p
                        className="font-bold leading-relaxed"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {activeQuestionForFix.nomor}. {activeQuestionForFix.teks}
                      </p>
                      <div className="space-y-1">
                        {activeQuestionForFix.options.map((o) => {
                          if (!o.teks && !o.gambarUrl) return null;
                          const isCurrent =
                            o.label === activeQuestionForFix.correctOptionLabel;
                          const isNew = o.label === newKeyLabel;
                          return (
                            <div
                              key={o.id}
                              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 ${
                                isNew
                                  ? "tint-emerald font-bold"
                                  : isCurrent
                                    ? "tint-amber font-bold"
                                    : ""
                              }`}
                            >
                              <span>
                                <strong>{o.label}.</strong> {o.teks}
                              </span>
                              <span className="text-[10px] uppercase">
                                {isNew
                                  ? "Kunci Baru"
                                  : isCurrent
                                    ? "Kunci Lama"
                                    : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <span
                      className="mb-1.5 block text-xs font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Pilih Kunci Jawaban Baru
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {(["A", "B", "C", "D", "E"] as OptionLabel[]).map((lbl) => {
                        const selected = newKeyLabel === lbl;
                        const isSameAsCurrent =
                          activeQuestionForFix?.correctOptionLabel === lbl;
                        return (
                          <button
                            key={lbl}
                            type="button"
                            disabled={isPublished || isSameAsCurrent}
                            onClick={() => setNewKeyLabel(lbl)}
                            className={`h-10 w-12 rounded-xl border text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              selected ? "bg-[#1a6b5f] text-white border-[#1a6b5f]" : ""
                            }`}
                            style={
                              selected
                                ? undefined
                                : {
                                    backgroundColor: "var(--bg-panel)",
                                    borderColor: "var(--border-subtle)",
                                    color: "var(--text-primary)",
                                  }
                            }
                          >
                            {lbl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Kanan: Simulasi Dampak ke Nilai Siswa */}
                <div
                  className="lg:col-span-6 rounded-2xl border p-4 flex flex-col justify-between gap-4"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4
                        className="text-xs font-extrabold uppercase tracking-wider"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Simulasi Dampak Perubahan Kunci
                      </h4>
                      <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                        {keyFixImpact.length} Siswa Berubah
                      </span>
                    </div>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                      Jawaban siswa tidak akan diubah; seluruh nilai akan dihitung ulang
                      berdasarkan kunci baru.
                    </p>

                    {keyFixImpact.length === 0 ? (
                      <div
                        className="rounded-xl border p-4 text-xs text-center"
                        style={{
                          backgroundColor: "var(--bg-card)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-muted)",
                        }}
                      >
                        {activeQuestionForFix &&
                        newKeyLabel === activeQuestionForFix.correctOptionLabel
                          ? "Pilih opsi kunci baru yang berbeda dari kunci saat ini."
                          : "Tidak ada siswa yang nilainya berubah untuk pilihan kunci ini."}
                      </div>
                    ) : (
                      <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                        {keyFixImpact.map((imp) => (
                          <div
                            key={imp.pengerjaanId}
                            className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                            style={{
                              backgroundColor: "var(--bg-card)",
                              borderColor: "var(--border-subtle)",
                            }}
                          >
                            <div>
                              <p
                                className="font-bold"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {imp.studentName}
                              </p>
                              <p
                                className="text-[10px]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                {imp.className}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 font-bold tabular">
                              <span>{imp.oldScore.toFixed(1)}</span>
                              <ArrowRight className="h-3 w-3" />
                              <span
                                className={
                                  imp.delta > 0 ? "text-[#1a6b5f]" : "text-[#D05151]"
                                }
                              >
                                {imp.newScore.toFixed(1)}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] ${
                                  imp.delta > 0 ? "tint-emerald" : "tint-coral"
                                }`}
                              >
                                {imp.delta > 0 ? `+${imp.delta}` : imp.delta}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={
                      busy ||
                      isPublished ||
                      !activeQuestionForFix ||
                      newKeyLabel === activeQuestionForFix.correctOptionLabel
                    }
                    onClick={handleApplyKeyFix}
                    className="btn-coral w-full py-2.5 text-xs disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {busy
                      ? "Menyimpan & Menghitung Ulang..."
                      : `Simpan Perbaikan Kunci (${activeQuestionForFix?.correctOptionLabel ?? "-"} → ${newKeyLabel})`}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Riwayat Perbaikan Kunci */}
          <section className="surface-card overflow-hidden">
            <div
              className="px-5 py-3.5 border-b flex items-center gap-2"
              style={{ borderColor: "var(--divider)" }}
            >
              <History className="h-4 w-4 text-[#81B4B5]" />
              <h3
                className="text-xs sm:text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Riwayat Perbaikan Kunci (Tercatat Otomatis)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="thead-kehadiran">
                    <th className="py-3 px-4">Waktu</th>
                    <th className="py-3 px-4">Diubah Oleh</th>
                    <th className="py-3 px-4">Soal</th>
                    <th className="py-3 px-4 text-center">Perubahan Kunci</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                  {packageKeyHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 px-4 text-center"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Belum ada perubahan kunci untuk paket soal ini.
                      </td>
                    </tr>
                  ) : (
                    packageKeyHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2.5 px-4 tabular">
                          {new Date(h.changedAt).toLocaleString("id-ID", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-4 font-bold">{h.changedByName}</td>
                        <td className="py-2.5 px-4">
                          No. {h.questionNumber} — {h.questionExcerpt}
                        </td>
                        <td className="py-2.5 px-4 text-center font-extrabold">
                          <span className="tint-coral rounded px-2 py-0.5">
                            {h.oldLabel}
                          </span>{" "}
                          →{" "}
                          <span className="tint-emerald rounded px-2 py-0.5">
                            {h.newLabel}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: ANALISIS SOAL (F-049) */}
      {activeTab === "analisis" && (
        <section className="surface-card overflow-hidden">
          {!isExamFinished && (
            <div className="tint-amber px-5 py-3 text-xs font-semibold">
              Catatan: Analisis soal paling akurat setelah ujian berstatus{" "}
              <strong>Selesai</strong>. Data di bawah dihitung dari jawaban yang telah
              tersimpan saat ini.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="thead-nilai uppercase tracking-wider text-xs">
                  <th className="py-3.5 px-3 text-center">No</th>
                  <th className="py-3.5 px-3">Soal Singkat</th>
                  <th className="py-3.5 px-3 text-center">Kunci</th>
                  <th className="py-3.5 px-3 text-center">% Benar</th>
                  <th className="py-3.5 px-3 text-center">% A</th>
                  <th className="py-3.5 px-3 text-center">% B</th>
                  <th className="py-3.5 px-3 text-center">% C</th>
                  <th className="py-3.5 px-3 text-center">% D</th>
                  <th className="py-3.5 px-3 text-center">% E</th>
                  <th className="py-3.5 px-3 text-center">Kosong</th>
                  <th className="py-3.5 px-3 text-center">Tingkat</th>
                  <th className="py-3.5 px-3 text-right">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {analysisRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="py-8 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada butir soal untuk dianalisis.
                    </td>
                  </tr>
                ) : (
                  analysisRows.map((row) => (
                    <tr
                      key={row.soalId}
                      className={row.isLowAccuracy ? "bg-[#D05151]/8" : ""}
                    >
                      <td className="py-3 px-3 text-center font-bold tabular">
                        {row.nomor}
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                          {row.shortText}
                        </p>
                        {row.isLowAccuracy && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#D05151]">
                            <AlertTriangle className="h-3 w-3" />% Benar sangat rendah
                            — periksa kemungkinan salah kunci
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold">
                        <span className="tint-emerald rounded-md px-2 py-0.5">
                          {row.correctLabel}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold tabular">
                        {row.correctPercent}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.optionPercents.A}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.optionPercents.B}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.optionPercents.C}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.optionPercents.D}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.optionPercents.E}%
                      </td>
                      <td className="py-3 px-3 text-center tabular">
                        {row.unansweredPercent}%
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${getDifficultyBadgeClass(
                            row.difficulty
                          )}`}
                        >
                          {row.difficulty}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        {row.isLowAccuracy && !isPublished ? (
                          <button
                            type="button"
                            onClick={() =>
                              jumpToKeyFix(row.soalId, row.correctLabel)
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#D05151] px-3 py-1 text-[10px] font-bold text-white cursor-pointer"
                          >
                            Perbaiki Kunci
                          </button>
                        ) : (
                          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            -
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* MODAL KONFIRMASI UMUMKAN NILAI (F-047) */}
      {announceConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setAnnounceConfirmOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
              Umumkan Nilai {activePackage.subjectShort}?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Setelah diumumkan, nilai ujian <strong>{activePackage.examName}</strong>{" "}
              untuk mata pelajaran <strong>{activePackage.subjectName}</strong> akan
              langsung tampil di menu Hasil Ujian aplikasi siswa, dan fitur{" "}
              <strong>Perbaiki Kunci</strong> akan terkunci.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnnounceConfirmOpen(false)}
                className="rounded-full border px-4 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-soft)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleAnnounceScores}
                className="btn-coral px-5 py-2 text-xs"
              >
                {busy ? "Mengumumkan..." : "Ya, Umumkan Nilai"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
