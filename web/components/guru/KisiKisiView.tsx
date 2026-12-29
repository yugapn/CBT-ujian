"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  EyeOff,
  FilePlus2,
  FileSpreadsheet,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { useGuruContext } from "@/components/GuruShell";
import { exportKisiKisiPdf } from "@/lib/export-utils";
import {
  createDraftKisi,
  deleteDraftKisi,
  deleteKisiRow,
  moveKisiRow,
  saveKisiRow,
  setKisiPublishStatus,
  submitPackageAndGenerateKisi,
} from "@/lib/supabase/guru-service";
import type { GuruKisiRow } from "@/lib/types/guru";

export function KisiKisiView() {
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
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Modal Tambah / Edit Baris Kisi-kisi (CRUD sebelum terbit)
  const [rowModalOpen, setRowModalOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<GuruKisiRow | null>(null);
  const [rowMateri, setRowMateri] = useState("");
  const [rowIndikator, setRowIndikator] = useState("");
  const [rowJumlahSoal, setRowJumlahSoal] = useState("1");
  const [rowModalError, setRowModalError] = useState("");

  // Modal Hapus Baris / Reset Draf
  const [deleteRowTarget, setDeleteRowTarget] = useState<GuruKisiRow | null>(null);
  const [resetKisiOpen, setResetKisiOpen] = useState(false);

  const subjectPackages = useMemo(() => {
    if (!workspace || !selectedSubjectItem) return [];
    return workspace.packages.filter((p) => p.subjectId === selectedSubjectItem.id);
  }, [workspace, selectedSubjectItem]);

  const activePackage = useMemo(() => {
    if (subjectPackages.length === 0) return null;
    return (
      subjectPackages.find((p) => p.id === selectedPaketId) ?? subjectPackages[0]
    );
  }, [subjectPackages, selectedPaketId]);

  const activeKisi = useMemo(() => {
    if (!workspace || !activePackage) return null;
    return workspace.kisiList.find((k) => k.paketId === activePackage.id) ?? null;
  }, [workspace, activePackage]);

  const filteredRows = useMemo(() => {
    if (!activeKisi) return [];
    const sorted = [...activeKisi.rows].sort((a, b) => a.nomor - b.nomor);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter(
      (r) =>
        r.materi.toLowerCase().includes(q) ||
        r.indikator.toLowerCase().includes(q)
    );
  }, [activeKisi, searchQuery]);

  if (loadingWorkspace || !workspace) {
    return (
      <div
        className="surface-card p-8 text-center text-sm"
        style={{ color: "var(--text-muted)" }}
      >
        Memuat data Kisi-kisi...
      </div>
    );
  }

  if (subjectPackages.length === 0 || !activePackage) {
    return (
      <div className="surface-card p-10 text-center space-y-3">
        <FileSpreadsheet
          className="mx-auto h-11 w-11"
          style={{ color: "var(--text-muted)" }}
        />
        <h2 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
          Belum ada paket soal untuk mapel {selectedSubject}
        </h2>
        <p className="text-sm max-w-md mx-auto" style={{ color: "var(--text-muted)" }}>
          Kisi-kisi dibuat untuk ujian yang sudah memiliki jadwal mata pelajaran Anda.
        </p>
      </div>
    );
  }

  const classMap = new Map(workspace.classes.map((c) => [c.id, c.name]));
  const classNames = activePackage.linkedClassIds
    .map((id) => classMap.get(id))
    .filter((v): v is string => Boolean(v));

  const pkgQuestions = workspace.questions.filter(
    (q) => q.paketId === activePackage.id
  );
  const totalKisiQuestions = filteredRows.reduce((s, r) => s + r.jumlahSoal, 0);
  const isPublished = activeKisi?.status === "Terbit";
  const isDraft = activeKisi?.status === "Draf";

  const handleGenerateOrRefresh = async () => {
    if (isPublished) {
      setFeedback({
        type: "err",
        text: "Kisi-kisi sudah diterbitkan. Tarik ke Draf terlebih dahulu sebelum menyinkronkan ulang.",
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const next = await submitPackageAndGenerateKisi(
        workspace,
        activePackage.id,
        demoAccountId,
        { requireAllFields: true }
      );
      setWorkspace(next);
      const resolvedPkg = next.packages.find(
        (p) =>
          p.examId === activePackage.examId &&
          p.subjectId === activePackage.subjectId
      );
      if (resolvedPkg) setSelectedPaketId(resolvedPkg.id);
      setFeedback({
        type: "ok",
        text: "Kisi-kisi berhasil disusun otomatis dari Materi dan Indikator butir soal (status Draf).",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal membuat kisi-kisi.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateManualDraft = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const next = await createDraftKisi(
        workspace,
        activePackage.id,
        demoAccountId
      );
      setWorkspace(next);
      const resolvedPkg = next.packages.find(
        (p) =>
          p.examId === activePackage.examId &&
          p.subjectId === activePackage.subjectId
      );
      if (resolvedPkg) setSelectedPaketId(resolvedPkg.id);
      setFeedback({
        type: "ok",
        text: "Draf kisi-kisi kosong dibuat. Silakan tambah baris materi dan indikator.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal membuat draf kisi-kisi.",
      });
    } finally {
      setBusy(false);
    }
  };

  const openAddRowModal = () => {
    setEditingRow(null);
    setRowMateri("");
    setRowIndikator("");
    setRowJumlahSoal("1");
    setRowModalError("");
    setRowModalOpen(true);
  };

  const openEditRowModal = (row: GuruKisiRow) => {
    setEditingRow(row);
    setRowMateri(row.materi);
    setRowIndikator(row.indikator);
    setRowJumlahSoal(String(row.jumlahSoal));
    setRowModalError("");
    setRowModalOpen(true);
  };

  const handleSaveRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKisi) return;
    setRowModalError("");

    const parsedCount = Number(rowJumlahSoal);
    if (!rowMateri.trim()) {
      setRowModalError("Materi wajib diisi.");
      return;
    }
    if (!rowIndikator.trim()) {
      setRowModalError("Indikator pencapaian wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedCount) || parsedCount < 0) {
      setRowModalError("Jumlah soal minimal 0.");
      return;
    }

    setBusy(true);
    try {
      const next = await saveKisiRow(
        workspace,
        {
          kisiId: activeKisi.id,
          rowId: editingRow?.id,
          materi: rowMateri,
          indikator: rowIndikator,
          jumlahSoal: parsedCount,
        },
        demoAccountId
      );
      setWorkspace(next);
      setRowModalOpen(false);
      setFeedback({
        type: "ok",
        text: editingRow
          ? `Baris kisi-kisi nomor ${editingRow.nomor} berhasil diperbarui.`
          : "Baris kisi-kisi baru berhasil ditambahkan.",
      });
    } catch (err) {
      setRowModalError(
        err instanceof Error ? err.message : "Gagal menyimpan baris kisi-kisi."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRow = async () => {
    if (!activeKisi || !deleteRowTarget) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await deleteKisiRow(
        workspace,
        { kisiId: activeKisi.id, rowId: deleteRowTarget.id },
        demoAccountId
      );
      setWorkspace(next);
      setDeleteRowTarget(null);
      setFeedback({
        type: "ok",
        text: `Baris nomor ${deleteRowTarget.nomor} berhasil dihapus.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menghapus baris kisi-kisi.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleMoveRow = async (rowId: string, direction: "up" | "down") => {
    if (!activeKisi || isPublished) return;
    setBusy(true);
    try {
      const next = await moveKisiRow(
        workspace,
        { kisiId: activeKisi.id, rowId, direction },
        demoAccountId
      );
      setWorkspace(next);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal mengubah urutan baris.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetDraft = async () => {
    if (!activeKisi) return;
    setBusy(true);
    try {
      const next = await deleteDraftKisi(workspace, activeKisi.id, demoAccountId);
      setWorkspace(next);
      setResetKisiOpen(false);
      setFeedback({
        type: "ok",
        text: "Draf kisi-kisi berhasil dihapus.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menghapus draf kisi-kisi.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!activeKisi) return;
    const nextStatus = isPublished ? "Draf" : "Terbit";
    if (nextStatus === "Terbit" && activeKisi.rows.length === 0) {
      setFeedback({
        type: "err",
        text: "Tambahkan minimal 1 baris kisi-kisi sebelum diterbitkan ke siswa.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const next = await setKisiPublishStatus(
        workspace,
        activeKisi.id,
        nextStatus,
        demoAccountId
      );
      setWorkspace(next);
      setFeedback({
        type: "ok",
        text:
          nextStatus === "Terbit"
            ? "Kisi-kisi diterbitkan dan sekarang tampil di aplikasi siswa kelas peserta (F-043)."
            : "Kisi-kisi dikembalikan ke status Draf. Anda dapat mengedit, menambah, atau menghapus baris kembali.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal mengubah status kisi-kisi.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!activeKisi || activeKisi.rows.length === 0) return;
    setBusy(true);
    try {
      await exportKisiKisiPdf({
        school: workspace.schoolSettings,
        examName: activePackage.examName,
        subjectName: `${activePackage.subjectShort} — ${activePackage.subjectName}`,
        classNames,
        teacherName: workspace.teacher.fullName,
        rows: [...activeKisi.rows].sort((a, b) => a.nomor - b.nomor),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Selector Paket Ujian & Aksi Utama */}
      <section className="surface-card p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3.5">
          <div>
            <label
              htmlFor="kisi-paket-select"
              className="mb-1.5 block text-xs font-bold"
              style={{ color: "var(--text-secondary)" }}
            >
              Pilih Ujian ({selectedSubject})
            </label>
            <select
              id="kisi-paket-select"
              value={activePackage.id}
              onChange={(e) => {
                setSelectedPaketId(e.target.value);
                setFeedback(null);
              }}
              className="control-input h-10 px-4 text-sm font-semibold cursor-pointer"
            >
              {subjectPackages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.examName} ({pkg.subjectShort})
                </option>
              ))}
            </select>
          </div>

          <div className="pb-0.5">
            {activeKisi ? (
              <span
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold ${
                  isPublished ? "tint-emerald" : "tint-amber"
                }`}
              >
                {isPublished ? (
                  <Globe className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
                Status: {activeKisi.status}
              </span>
            ) : (
              <span className="tint-coral inline-flex h-9 items-center rounded-full px-3.5 text-xs font-extrabold">
                Belum Dibuat
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!activeKisi && (
            <button
              type="button"
              disabled={busy}
              onClick={handleCreateManualDraft}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs sm:text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-soft)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <FilePlus2 className="h-4 w-4" />
              Buat Draf Manual
            </button>
          )}

          {(!activeKisi || isDraft) && (
            <button
              type="button"
              disabled={busy || pkgQuestions.length === 0}
              onClick={handleGenerateOrRefresh}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              style={{
                backgroundColor: "var(--bg-soft)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <RefreshCw className="h-4 w-4" />
              {activeKisi ? "Sinkronkan dari Soal" : "Buat Otomatis dari Soal"}
            </button>
          )}

          {activeKisi && (
            <>
              <button
                type="button"
                disabled={busy || activeKisi.rows.length === 0}
                onClick={handleDownloadPdf}
                className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs sm:text-sm disabled:opacity-45"
              >
                <Download className="h-4 w-4" />
                Unduh PDF
              </button>

              <button
                type="button"
                disabled={busy || (!isPublished && activeKisi.rows.length === 0)}
                onClick={handleTogglePublish}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs sm:text-sm font-extrabold text-white cursor-pointer disabled:opacity-45 ${
                  isPublished ? "bg-[#1E4358]" : "bg-[#D05151]"
                }`}
              >
                {isPublished ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    Tarik ke Draf
                  </>
                ) : (
                  <>
                    <Globe className="h-4 w-4" />
                    Terbitkan ke Siswa
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </section>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-semibold ${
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

      {/* Banner Informasi Kunci Edit Saat Status Terbit */}
      {isPublished && (
        <div className="tint-teal flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#81B4B5]/40 px-4 py-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Kisi-kisi berstatus <strong>Terbit</strong> dan sedang terlihat oleh siswa.
              Klik <strong>Tarik ke Draf</strong> jika ingin menambah, mengedit, atau
              menghapus baris kisi-kisi.
            </span>
          </div>
        </div>
      )}

      {/* Identitas Kisi-kisi (F-043) */}
      <section className="surface-card p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Ujian
          </span>
          <p className="mt-1 text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
            {activePackage.examName}
          </p>
        </div>
        <div>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Mata Pelajaran
          </span>
          <p className="mt-1 text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
            {activePackage.subjectShort} — {activePackage.subjectName}
          </p>
        </div>
        <div>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Kelas Peserta
          </span>
          <p className="mt-1 text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
            {classNames.length > 0 ? classNames.join(", ") : "-"}
          </p>
        </div>
        <div>
          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Guru Pengampu
          </span>
          <p className="mt-1 text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
            {workspace.teacher.fullName}
          </p>
        </div>
      </section>

      {/* Tabel Kisi-kisi + CRUD Draf */}
      {!activeKisi ? (
        <section className="surface-card p-10 text-center space-y-3">
          <FileSpreadsheet
            className="mx-auto h-11 w-11"
            style={{ color: "var(--text-muted)" }}
          />
          <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
            Kisi-kisi belum dibuat untuk paket ini
          </h3>
          <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--text-muted)" }}>
            Anda dapat membuat draf kisi-kisi secara <strong>manual</strong> atau
            menyusunnya <strong>otomatis</strong> dari Materi &amp; Indikator pada{" "}
            {pkgQuestions.length} butir soal yang tersedia.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCreateManualDraft}
              className="btn-coral inline-flex h-10 items-center gap-1.5 px-5 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Buat Kisi-kisi Manual (Draf)
            </button>
            <Link
              href="/guru/kelola-soal"
              className="btn-primary inline-flex h-10 items-center gap-1.5 px-5 text-xs sm:text-sm no-underline"
            >
              <BookOpen className="h-4 w-4" />
              Buka Kelola Soal
            </Link>
          </div>
        </section>
      ) : (
        <section className="surface-card overflow-hidden">
          <div
            className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: "var(--divider)" }}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="tint-teal rounded-full px-3 py-1 text-xs font-bold">
                {filteredRows.length} Baris &bull; {totalKisiQuestions} Soal
              </span>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                Tanpa teks soal, kunci jawaban, dan nomor soal (F-042).
              </span>
            </div>

            {isDraft && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setResetKisiOpen(true)}
                  className="tint-coral inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Draf
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={openAddRowModal}
                  className="btn-coral inline-flex h-9 items-center gap-1.5 px-4 text-xs"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Baris
                </button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="thead-nilai text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-16 text-center font-bold">No</th>
                  <th className="py-3.5 px-4 font-bold">Materi</th>
                  <th className="py-3.5 px-4 font-bold">Indikator</th>
                  <th className="py-3.5 px-4 w-32 text-center font-bold">
                    Jumlah Soal
                  </th>
                  {isDraft && (
                    <th className="py-3.5 px-4 w-44 text-right font-bold">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isDraft ? 5 : 4}
                      className="py-10 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {activeKisi.rows.length === 0
                        ? 'Belum ada baris kisi-kisi. Klik "Tambah Baris" atau "Sinkronkan dari Soal".'
                        : "Tidak ada baris kisi-kisi yang cocok dengan pencarian."}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-black/[0.02]">
                      <td className="py-3.5 px-4 text-center font-bold tabular">
                        {row.nomor}
                      </td>
                      <td
                        className="py-3.5 px-4 font-bold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {row.materi}
                      </td>
                      <td
                        className="py-3.5 px-4"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {row.indikator}
                      </td>
                      <td className="py-3.5 px-4 text-center font-extrabold tabular">
                        {row.jumlahSoal}
                      </td>
                      {isDraft && (
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busy || idx === 0 || Boolean(searchQuery)}
                              onClick={() => handleMoveRow(row.id, "up")}
                              title="Geser naik"
                              aria-label="Geser naik"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                              style={{
                                backgroundColor: "var(--bg-soft)",
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                busy ||
                                idx === filteredRows.length - 1 ||
                                Boolean(searchQuery)
                              }
                              onClick={() => handleMoveRow(row.id, "down")}
                              title="Geser turun"
                              aria-label="Geser turun"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                              style={{
                                backgroundColor: "var(--bg-soft)",
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditRowModal(row)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold cursor-pointer"
                              style={{
                                backgroundColor: "var(--bg-soft)",
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteRowTarget(row)}
                              className="tint-coral inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
              {filteredRows.length > 0 && (
                <tfoot>
                  <tr
                    className="border-t-2 font-extrabold"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <td colSpan={3} className="py-3.5 px-4 text-right">
                      Total Jumlah Soal
                    </td>
                    <td className="py-3.5 px-4 text-center tabular">
                      {totalKisiQuestions}
                    </td>
                    {isDraft && <td />}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      )}

      {/* MODAL TAMBAH / EDIT BARIS KISI-KISI */}
      {rowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setRowModalOpen(false)}
          />
          <form
            onSubmit={handleSaveRow}
            className="relative z-10 w-full max-w-lg rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  className="text-lg font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {editingRow
                    ? `Edit Baris Kisi-kisi No. ${editingRow.nomor}`
                    : "Tambah Baris Kisi-kisi"}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Perubahan hanya tersedia selama kisi-kisi berstatus Draf.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRowModalOpen(false)}
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {rowModalError && (
              <div className="tint-coral flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{rowModalError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="kisi-materi-input"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: "var(--text-secondary)" }}
              >
                Materi Pokok
              </label>
              <input
                id="kisi-materi-input"
                type="text"
                value={rowMateri}
                onChange={(e) => setRowMateri(e.target.value)}
                placeholder="Misal: Kompetisi dalam Kebaikan"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="kisi-indikator-input"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: "var(--text-secondary)" }}
              >
                Indikator Soal
              </label>
              <textarea
                id="kisi-indikator-input"
                rows={3}
                value={rowIndikator}
                onChange={(e) => setRowIndikator(e.target.value)}
                placeholder="Misal: Siswa mampu menjelaskan makna fastabiqul khairat"
                className="w-full rounded-xl border p-3.5 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div>
              <label
                htmlFor="kisi-jumlah-input"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: "var(--text-secondary)" }}
              >
                Jumlah Soal
              </label>
              <input
                id="kisi-jumlah-input"
                type="number"
                min={0}
                max={200}
                value={rowJumlahSoal}
                onChange={(e) => setRowJumlahSoal(e.target.value)}
                className="w-36 rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular outline-none"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRowModalOpen(false)}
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
                type="submit"
                disabled={busy}
                className="btn-coral px-5 py-2 text-xs"
              >
                {busy ? "Menyimpan..." : "Simpan Baris"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS BARIS */}
      {deleteRowTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setDeleteRowTarget(null)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
              Hapus Baris Kisi-kisi No. {deleteRowTarget.nomor}?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Baris materi <strong>{deleteRowTarget.materi}</strong> akan dihapus dari
              draf kisi-kisi ini.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteRowTarget(null)}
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
                onClick={handleDeleteRow}
                className="btn-coral px-4 py-2 text-xs"
              >
                {busy ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS SELURUH DRAF */}
      {resetKisiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setResetKisiOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
              Hapus Seluruh Draf Kisi-kisi?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Seluruh baris draf kisi-kisi untuk paket{" "}
              <strong>{activePackage.examName}</strong> akan dihapus. Anda bisa
              membuatnya ulang kapan saja.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetKisiOpen(false)}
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
                onClick={handleResetDraft}
                className="btn-coral px-4 py-2 text-xs"
              >
                {busy ? "Menghapus..." : "Ya, Hapus Draf"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
