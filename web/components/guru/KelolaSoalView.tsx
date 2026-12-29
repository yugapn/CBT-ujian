"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useGuruContext } from "@/components/GuruShell";
import {
  deleteQuestionItem,
  importQuestionsBatch,
  saveQuestionItem,
  submitPackageAndGenerateKisi,
  submitQuestionPackage,
  updatePackageLinkedClasses,
  uploadQuestionImage,
  type SaveQuestionInput,
} from "@/lib/supabase/guru-service";
import type {
  GuruQuestionItem,
  GuruQuestionPackage,
  OptionLabel,
} from "@/lib/types/guru";

const OPTION_LABELS: OptionLabel[] = ["A", "B", "C", "D", "E"];

interface ExcelPreviewRow {
  rowNumber: number;
  teks: string;
  opsiA: string;
  opsiB: string;
  opsiC: string;
  opsiD: string;
  opsiE: string;
  kunci: string;
  materi: string;
  indikator: string;
  errors: string[];
}

function downloadQuestionTemplateExcel() {
  const sample = [
    {
      Soal: "Contoh: Apa arti dari fastabiqul khairat?",
      "Opsi A": "Berlomba-lomba dalam kebaikan",
      "Opsi B": "Berprasangka baik",
      "Opsi C": "Berserah diri kepada Allah",
      "Opsi D": "Merasa cukup atas nikmat",
      "Opsi E": "Rendah hati dalam pergaulan",
      Kunci: "A",
      Materi: "Kompetisi dalam Kebaikan",
      Indikator: "Menjelaskan makna fastabiqul khairat",
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Template Soal");
  XLSX.writeFile(wb, "Template-Import-Soal-SaksiUjian.xlsx");
}

function parseExcelRows(rows: Record<string, unknown>[]): ExcelPreviewRow[] {
  return rows.map((raw, idx) => {
    const getCol = (keys: string[]) => {
      for (const k of Object.keys(raw)) {
        if (keys.includes(k.trim().toLowerCase())) {
          return String(raw[k] ?? "").trim();
        }
      }
      return "";
    };

    const teks = getCol(["soal", "pertanyaan", "teks", "teks soal"]);
    const opsiA = getCol(["opsi a", "a", "pilihan a"]);
    const opsiB = getCol(["opsi b", "b", "pilihan b"]);
    const opsiC = getCol(["opsi c", "c", "pilihan c"]);
    const opsiD = getCol(["opsi d", "d", "pilihan d"]);
    const opsiE = getCol(["opsi e", "e", "pilihan e"]);
    const kunci = getCol(["kunci", "kunci jawaban", "jawaban"]).toUpperCase();
    const materi = getCol(["materi", "topik"]);
    const indikator = getCol(["indikator", "indikator soal"]);

    const errors: string[] = [];
    if (!teks) errors.push("Teks soal kosong");
    if (!opsiA || !opsiB) errors.push("Minimal Opsi A dan Opsi B wajib diisi");
    if (!OPTION_LABELS.includes(kunci as OptionLabel)) {
      errors.push("Kunci harus A, B, C, D, atau E");
    } else {
      const optMap: Record<OptionLabel, string> = {
        A: opsiA,
        B: opsiB,
        C: opsiC,
        D: opsiD,
        E: opsiE,
      };
      if (!optMap[kunci as OptionLabel]) {
        errors.push(`Opsi ${kunci} yang dipilih sebagai kunci masih kosong`);
      }
    }

    return {
      rowNumber: idx + 2,
      teks,
      opsiA,
      opsiB,
      opsiC,
      opsiD,
      opsiE,
      kunci,
      materi,
      indikator,
      errors,
    };
  });
}

export function KelolaSoalView() {
  const {
    workspace,
    setWorkspace,
    selectedSubject,
    selectedSubjectItem,
    searchQuery,
    demoAccountId,
    loadingWorkspace,
  } = useGuruContext();

  const [statusFilter, setStatusFilter] = useState<"all" | "Belum" | "Siap">("all");
  const [selectedPaketId, setSelectedPaketId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    showKisiLink?: boolean;
  } | null>(null);

  // Modal Tambah/Edit Soal (F-036)
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<GuruQuestionItem | null>(null);
  const [qTeks, setQTeks] = useState("");
  const [qGambar, setQGambar] = useState<string | null>(null);
  const [qMateri, setQMateri] = useState("");
  const [qIndikator, setQIndikator] = useState("");
  const [qCorrect, setQCorrect] = useState<OptionLabel>("A");
  const [qOptions, setQOptions] = useState<
    Record<OptionLabel, { teks: string; gambarUrl: string | null }>
  >({
    A: { teks: "", gambarUrl: null },
    B: { teks: "", gambarUrl: null },
    C: { teks: "", gambarUrl: null },
    D: { teks: "", gambarUrl: null },
    E: { teks: "", gambarUrl: null },
  });
  const [qModalError, setQModalError] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);

  // Modal Import Excel (F-037)
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ExcelPreviewRow[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const [importError, setImportError] = useState("");

  // Hapus soal konfirmasi
  const [deleteTarget, setDeleteTarget] = useState<GuruQuestionItem | null>(null);

  // Filter paket hanya untuk mapel aktif & milik guru login (F-033, F-034, F-040)
  const subjectPackages = useMemo(() => {
    if (!workspace || !selectedSubjectItem) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.packages.filter((pkg) => {
      if (pkg.subjectId !== selectedSubjectItem.id) return false;
      if (statusFilter !== "all" && pkg.status !== statusFilter) return false;
      if (q) {
        const clsNames = workspace.classes
          .filter((c) => pkg.linkedClassIds.includes(c.id))
          .map((c) => c.name.toLowerCase())
          .join(" ");
        if (
          !pkg.examName.toLowerCase().includes(q) &&
          !pkg.subjectShort.toLowerCase().includes(q) &&
          !clsNames.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [workspace, selectedSubjectItem, statusFilter, searchQuery]);

  const activePackage: GuruQuestionPackage | null = useMemo(() => {
    if (!workspace || !selectedPaketId) return null;
    return (
      workspace.packages.find(
        (p) =>
          p.id === selectedPaketId &&
          (!selectedSubjectItem || p.subjectId === selectedSubjectItem.id)
      ) ?? null
    );
  }, [workspace, selectedPaketId, selectedSubjectItem]);

  const activeQuestions = useMemo(() => {
    if (!workspace || !activePackage) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.questions
      .filter((item) => item.paketId === activePackage.id)
      .filter((item) => {
        if (!q) return true;
        return (
          item.teks.toLowerCase().includes(q) ||
          item.materi.toLowerCase().includes(q) ||
          item.indikator.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.nomor - b.nomor);
  }, [workspace, activePackage, searchQuery]);

  if (loadingWorkspace || !workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat daftar tugas soal...
      </div>
    );
  }

  const classMap = new Map(workspace.classes.map((c) => [c.id, c]));
  const kisiByPaket = new Map(workspace.kisiList.map((k) => [k.paketId, k]));

  const isFrozen = Boolean(
    activePackage &&
      (activePackage.examStatus === "Berlangsung" ||
        activePackage.examStatus === "Selesai")
  );

  const openAddModal = () => {
    setEditingQuestion(null);
    setQTeks("");
    setQGambar(null);
    setQMateri("");
    setQIndikator("");
    setQCorrect("A");
    setQOptions({
      A: { teks: "", gambarUrl: null },
      B: { teks: "", gambarUrl: null },
      C: { teks: "", gambarUrl: null },
      D: { teks: "", gambarUrl: null },
      E: { teks: "", gambarUrl: null },
    });
    setQModalError("");
    setQuestionModalOpen(true);
  };

  const openEditModal = (q: GuruQuestionItem) => {
    setEditingQuestion(q);
    setQTeks(q.teks);
    setQGambar(q.gambarUrl);
    setQMateri(q.materi);
    setQIndikator(q.indikator);
    setQCorrect(q.correctOptionLabel);
    const nextOpts: Record<OptionLabel, { teks: string; gambarUrl: string | null }> = {
      A: { teks: "", gambarUrl: null },
      B: { teks: "", gambarUrl: null },
      C: { teks: "", gambarUrl: null },
      D: { teks: "", gambarUrl: null },
      E: { teks: "", gambarUrl: null },
    };
    for (const o of q.options) {
      nextOpts[o.label] = { teks: o.teks, gambarUrl: o.gambarUrl };
    }
    setQOptions(nextOpts);
    setQModalError("");
    setQuestionModalOpen(true);
  };

  const handleUploadImage = async (
    file: File,
    target: "question" | OptionLabel
  ) => {
    setQModalError("");
    setUploadingImg(true);
    try {
      const url = await uploadQuestionImage(file, workspace.sekolahId);
      if (target === "question") {
        setQGambar(url);
      } else {
        setQOptions((prev) => ({
          ...prev,
          [target]: { ...prev[target], gambarUrl: url },
        }));
      }
    } catch (err) {
      setQModalError(err instanceof Error ? err.message : "Gagal mengunggah gambar.");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePackage) return;
    setQModalError("");

    if (!qTeks.trim() && !qGambar) {
      setQModalError("Teks soal atau gambar soal wajib diisi.");
      return;
    }

    const filledCount = OPTION_LABELS.filter(
      (lbl) => qOptions[lbl].teks.trim() || qOptions[lbl].gambarUrl
    ).length;
    if (filledCount < 2) {
      setQModalError("Isi minimal 2 opsi jawaban (misal A dan B).");
      return;
    }

    if (!qOptions[qCorrect].teks.trim() && !qOptions[qCorrect].gambarUrl) {
      setQModalError(`Opsi ${qCorrect} yang dipilih sebagai kunci jawaban masih kosong.`);
      return;
    }

    const payload: SaveQuestionInput = {
      id: editingQuestion?.id,
      paketId: activePackage.id,
      teks: qTeks.trim() || "(Soal bergambar)",
      gambarUrl: qGambar,
      materi: qMateri,
      indikator: qIndikator,
      options: OPTION_LABELS.map((lbl) => ({
        label: lbl,
        teks: qOptions[lbl].teks,
        gambarUrl: qOptions[lbl].gambarUrl,
      })),
      correctLabel: qCorrect,
    };

    setBusy(true);
    try {
      const next = await saveQuestionItem(workspace, payload, demoAccountId);
      setWorkspace(next);
      // Jika paket baru dibuat dari pending-*, arahkan selectedPaketId ke ID terbaru
      const resolvedPkg = next.packages.find(
        (p) =>
          p.examId === activePackage.examId &&
          p.subjectId === activePackage.subjectId
      );
      if (resolvedPkg) setSelectedPaketId(resolvedPkg.id);
      setQuestionModalOpen(false);
      setFeedback({
        type: "ok",
        text: editingQuestion
          ? `Soal nomor ${editingQuestion.nomor} berhasil diperbarui.`
          : "Soal baru berhasil ditambahkan.",
      });
    } catch (err) {
      setQModalError(err instanceof Error ? err.message : "Gagal menyimpan soal.");
    } finally {
      setBusy(false);
    }
  };

  const handleToggleClass = async (classId: string) => {
    if (!activePackage || isFrozen) return;
    const exists = activePackage.linkedClassIds.includes(classId);
    const nextClassIds = exists
      ? activePackage.linkedClassIds.filter((id) => id !== classId)
      : [...activePackage.linkedClassIds, classId];

    if (nextClassIds.length === 0) {
      setFeedback({
        type: "err",
        text: "Minimal satu kelas harus dicentang untuk paket soal ini.",
      });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const next = await updatePackageLinkedClasses(
        workspace,
        activePackage.id,
        nextClassIds,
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
        text: "Daftar kelas pemakai paket soal berhasil diperbarui.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal memperbarui kelas paket.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      const next = await deleteQuestionItem(workspace, deleteTarget.id, demoAccountId);
      setWorkspace(next);
      setDeleteTarget(null);
      setFeedback({
        type: "ok",
        text: `Soal nomor ${deleteTarget.nomor} berhasil dihapus.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal menghapus soal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExcelUpload = async (file: File) => {
    setImportError("");
    setImportFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) {
        setImportError("File Excel tidak memiliki sheet.");
        setImportRows([]);
        return;
      }
      const sheet = wb.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "",
      });
      if (json.length === 0) {
        setImportError("File Excel kosong atau tidak memiliki baris data.");
        setImportRows([]);
        return;
      }
      setImportRows(parseExcelRows(json));
    } catch {
      setImportError("Gagal membaca file Excel. Pastikan format .xlsx/.xls valid.");
      setImportRows([]);
    }
  };

  const handleConfirmImport = async () => {
    if (!activePackage || importRows.length === 0) return;
    const hasErr = importRows.some((r) => r.errors.length > 0);
    if (hasErr) {
      setImportError("Perbaiki atau hapus baris yang bertanda error terlebih dahulu.");
      return;
    }

    setBusy(true);
    try {
      const batch = importRows.map((r) => ({
        teks: r.teks,
        materi: r.materi,
        indikator: r.indikator,
        options: [
          { label: "A" as const, teks: r.opsiA, gambarUrl: null },
          { label: "B" as const, teks: r.opsiB, gambarUrl: null },
          { label: "C" as const, teks: r.opsiC, gambarUrl: null },
          { label: "D" as const, teks: r.opsiD, gambarUrl: null },
          { label: "E" as const, teks: r.opsiE, gambarUrl: null },
        ],
        correctLabel: r.kunci as OptionLabel,
      }));
      const next = await importQuestionsBatch(
        workspace,
        activePackage.id,
        batch,
        demoAccountId
      );
      setWorkspace(next);
      const resolvedPkg = next.packages.find(
        (p) =>
          p.examId === activePackage.examId &&
          p.subjectId === activePackage.subjectId
      );
      if (resolvedPkg) setSelectedPaketId(resolvedPkg.id);
      setImportOpen(false);
      setImportRows([]);
      setImportFileName("");
      setFeedback({
        type: "ok",
        text: `${batch.length} soal berhasil diimpor dari Excel ke paket soal.`,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Gagal mengimpor soal.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitPackage = async () => {
    if (!activePackage) return;
    setBusy(true);
    setFeedback(null);
    try {
      const next = await submitQuestionPackage(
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
        text: "Paket soal ditandai Siap. Sel jadwal pada wizard admin otomatis menjadi hijau.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Gagal submit paket soal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitWithKisi = async () => {
    if (!activePackage) return;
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
        text: "Paket soal ditandai Siap dan Kisi-kisi otomatis berhasil dibuat!",
        showKisiLink: true,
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

  // ============================================================================
  // TAMPILAN 1: DAFTAR TUGAS PAKET SOAL (F-034)
  // ============================================================================
  if (!activePackage) {
    const readyCount = subjectPackages.filter((p) => p.status === "Siap").length;
    const belumCount = subjectPackages.filter((p) => p.status === "Belum").length;

    return (
      <div className="flex flex-col gap-5">
        {/* Ringkasan Tugas Mapel */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="kpi-card kpi-navy p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#CFE8E9]/85">
              Tugas Mapel {selectedSubject}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular">
              {subjectPackages.length} Paket
            </p>
            <p className="mt-0.5 text-[11px] text-[#CFE8E9]/80">
              Otomatis dari sel jadwal admin
            </p>
          </div>
          <div className="kpi-card kpi-emerald p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
              Paket Soal Siap
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular">{readyCount} Paket</p>
            <p className="mt-0.5 text-[11px] text-white/80">
              Siap diaktifkan saat ujian dimulai
            </p>
          </div>
          <div className="kpi-card kpi-coral p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
              Belum Disubmit
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular">{belumCount} Paket</p>
            <p className="mt-0.5 text-[11px] text-white/80">
              Perlu dilengkapi &amp; disubmit guru
            </p>
          </div>
        </section>

        {/* Filter Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "Belum", "Siap"] as const).map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold border transition cursor-pointer ${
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
                  {st === "all" ? "Semua Status" : st}
                </button>
              );
            })}
          </div>

          <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            Menampilkan tugas soal khusus mapel{" "}
            <strong style={{ color: "var(--text-primary)" }}>{selectedSubject}</strong>{" "}
            (F-034, F-040)
          </span>
        </div>

        {/* Tabel Daftar Tugas Soal */}
        <section className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="thead-nilai text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold">Ujian</th>
                  <th className="py-3.5 px-4 font-bold">Mapel</th>
                  <th className="py-3.5 px-4 font-bold">Kelas Peserta</th>
                  <th className="py-3.5 px-4 font-bold text-center">Jumlah Soal</th>
                  <th className="py-3.5 px-4 font-bold text-center">Status Paket</th>
                  <th className="py-3.5 px-4 font-bold text-center">Kisi-kisi</th>
                  <th className="py-3.5 px-4 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {subjectPackages.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada tugas soal untuk mapel {selectedSubject} pada jadwal ujian.
                    </td>
                  </tr>
                ) : (
                  subjectPackages.map((pkg) => {
                    const qCount = workspace.questions.filter(
                      (q) => q.paketId === pkg.id
                    ).length;
                    const kisi = kisiByPaket.get(pkg.id);
                    const clsNames = pkg.linkedClassIds
                      .map((cid) => classMap.get(cid)?.name)
                      .filter(Boolean);
                    const frozen =
                      pkg.examStatus === "Berlangsung" ||
                      pkg.examStatus === "Selesai";

                    return (
                      <tr key={pkg.id} className="hover:bg-black/[0.02]">
                        <td className="py-3.5 px-4">
                          <p
                            className="font-bold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {pkg.examName}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                pkg.examStatus === "Draf"
                                  ? "tint-amber"
                                  : pkg.examStatus === "Siap"
                                    ? "tint-teal"
                                    : pkg.examStatus === "Berlangsung"
                                      ? "tint-coral"
                                      : "tint-emerald"
                              }`}
                            >
                              Ujian: {pkg.examStatus}
                            </span>
                            {frozen && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D05151]">
                                <Lock className="h-3 w-3" /> Beku
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="tint-teal inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold">
                            {pkg.subjectShort}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex flex-wrap gap-1">
                            {clsNames.length > 0 ? (
                              clsNames.map((cn) => (
                                <span
                                  key={cn}
                                  className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
                                  style={{
                                    backgroundColor: "var(--bg-soft)",
                                    borderColor: "var(--border-subtle)",
                                    color: "var(--text-secondary)",
                                  }}
                                >
                                  {cn}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                                Belum dipilih
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold tabular">
                          {qCount} soal
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                              pkg.status === "Siap" ? "tint-emerald" : "tint-coral"
                            }`}
                          >
                            {pkg.status === "Siap" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Clock className="h-3.5 w-3.5" />
                            )}
                            {pkg.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {kisi ? (
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                kisi.status === "Terbit"
                                  ? "tint-emerald"
                                  : "tint-amber"
                              }`}
                            >
                              {kisi.status} ({kisi.rows.length} ind.)
                            </span>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                              Belum ada
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPaketId(pkg.id);
                              setFeedback(null);
                            }}
                            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {frozen ? "Lihat Soal" : "Kelola Soal"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  // ============================================================================
  // TAMPILAN 2: EDITOR PAKET SOAL (F-035 s/d F-041)
  // ============================================================================
  const missingMetaCount = activeQuestions.filter(
    (q) => !q.materi.trim() || !q.indikator.trim()
  ).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Bar Atas Navigasi & Status Paket */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedPaketId(null);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Daftar Tugas
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                className="text-lg font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                {activePackage.examName} — {activePackage.subjectShort}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  activePackage.status === "Siap" ? "tint-emerald" : "tint-coral"
                }`}
              >
                Paket: {activePackage.status}
              </span>
              <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                Ujian: {activePackage.examStatus}
              </span>
            </div>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {activeQuestions.length} butir soal &bull;{" "}
              {missingMetaCount === 0
                ? "Semua materi & indikator lengkap"
                : `${missingMetaCount} soal belum memiliki materi/indikator`}
            </p>
          </div>
        </div>

        {/* Aksi Tambah / Import / Submit */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isFrozen || busy}
            onClick={() => {
              setImportRows([]);
              setImportFileName("");
              setImportError("");
              setImportOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <Upload className="h-4 w-4" />
            Import Excel
          </button>

          <button
            type="button"
            disabled={isFrozen || busy}
            onClick={openAddModal}
            className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs sm:text-sm disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="h-4 w-4" />
            Tambah Soal
          </button>

          <button
            type="button"
            disabled={isFrozen || busy || activeQuestions.length === 0}
            onClick={handleSubmitPackage}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1E4358] px-4 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
            Submit Paket
          </button>

          <button
            type="button"
            disabled={isFrozen || busy || activeQuestions.length === 0}
            onClick={handleSubmitWithKisi}
            className="btn-coral inline-flex h-10 items-center gap-1.5 px-4 text-xs sm:text-sm disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Sparkles className="h-4 w-4" />
            Submit + Kisi-kisi
          </button>
        </div>
      </div>

      {/* Banner Pembekuan Soal (F-039) */}
      {isFrozen && (
        <div className="tint-coral flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D05151]/35 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              <strong>Soal Dibekukan (F-039):</strong> Ujian berstatus{" "}
              <strong>{activePackage.examStatus}</strong>. Guru tidak dapat menambah,
              mengedit, atau menghapus soal. Jika terdapat kesalahan kunci jawaban
              sebelum nilai diumumkan, gunakan{" "}
              <strong>Kelola Nilai → Perbaiki Kunci</strong>.
            </span>
          </div>
          <Link
            href="/guru/kelola-nilai"
            className="rounded-full bg-[#D05151] px-3 py-1 text-[11px] font-bold text-white no-underline"
          >
            Ke Kelola Nilai
          </Link>
        </div>
      )}

      {/* Pesan Umpan Balik */}
      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "ok"
              ? "tint-emerald border-[#5EC2B4]/40"
              : "tint-coral border-[#D05151]/40"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          {feedback.showKisiLink && (
            <Link
              href="/guru/kisi-kisi"
              className="inline-flex items-center gap-1 rounded-full bg-[#112840] px-3 py-1 text-[11px] font-bold text-white no-underline"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Lihat Kisi-kisi
            </Link>
          )}
        </div>
      )}

      {/* Panel Multi-Kelas (F-035) */}
      <section className="surface-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#81B4B5]" />
            <h3
              className="text-xs sm:text-sm font-extrabold"
              style={{ color: "var(--text-primary)" }}
            >
              Kelas Pemakai Paket Soal Ini (F-035)
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Centang semua kelas pada ujian ini yang memakai soal &amp; kunci yang sama
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {activePackage.availableClassIds.length === 0 ? (
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              Belum ada kelas di jadwal ujian untuk mapel ini.
            </span>
          ) : (
            activePackage.availableClassIds.map((cid) => {
              const cls = classMap.get(cid);
              const checked = activePackage.linkedClassIds.includes(cid);
              return (
                <button
                  key={cid}
                  type="button"
                  disabled={isFrozen || busy}
                  onClick={() => handleToggleClass(cid)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    checked ? "tint-teal" : ""
                  }`}
                  style={
                    checked
                      ? { borderColor: "#81B4B5" }
                      : {
                          backgroundColor: "var(--bg-soft)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-muted)",
                        }
                  }
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded border ${
                      checked
                        ? "bg-[#1E4358] border-[#1E4358] text-white"
                        : "border-[#98A1A1]"
                    }`}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  {cls?.name ?? cid}
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Daftar Butir Soal */}
      <section className="space-y-3">
        {activeQuestions.length === 0 ? (
          <div className="surface-card p-10 text-center space-y-3">
            <BookOpen
              className="mx-auto h-10 w-10"
              style={{ color: "var(--text-muted)" }}
            />
            <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Belum ada soal pada paket ini
            </p>
            <p className="text-xs max-w-md mx-auto" style={{ color: "var(--text-muted)" }}>
              Tambahkan soal pilihan ganda satu per satu atau impor sekaligus dari
              template Excel.
            </p>
          </div>
        ) : (
          activeQuestions.map((q) => (
            <article key={q.id} className="surface-card p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#112840] text-xs font-extrabold text-white tabular">
                    {q.nomor}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p
                      className="text-sm font-semibold leading-relaxed whitespace-pre-wrap"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {q.teks}
                    </p>
                    {q.gambarUrl && (
                      <div className="mt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={q.gambarUrl}
                          alt={`Gambar soal ${q.nomor}`}
                          className="max-h-52 rounded-xl border object-contain"
                          style={{ borderColor: "var(--border-subtle)" }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                {!isFrozen && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer"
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
                      onClick={() => setDeleteTarget(q)}
                      className="tint-coral inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                )}
              </div>

              {/* Opsi Jawaban */}
              <div className="grid gap-2.5 sm:grid-cols-2 pl-0 sm:pl-11">
                {q.options.map((opt) => {
                  const isKey = opt.label === q.correctOptionLabel;
                  if (!opt.teks && !opt.gambarUrl) return null;
                  return (
                    <div
                      key={opt.id}
                      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
                        isKey ? "tint-emerald" : ""
                      }`}
                      style={
                        isKey
                          ? { borderColor: "rgba(94, 194, 180, 0.55)" }
                          : {
                              backgroundColor: "var(--bg-soft)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }
                      }
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-extrabold ${
                          isKey
                            ? "bg-[#1a6b5f] text-white"
                            : "bg-[#112840]/10 text-[#112840]"
                        }`}
                      >
                        {opt.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium break-words">{opt.teks}</p>
                        {opt.gambarUrl && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={opt.gambarUrl}
                            alt={`Gambar opsi ${opt.label}`}
                            className="mt-1.5 max-h-24 rounded-lg object-contain"
                          />
                        )}
                      </div>
                      {isKey && (
                        <span className="shrink-0 text-[11px] font-extrabold uppercase">
                          Kunci
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Metadata Materi & Indikator */}
              <div
                className="flex flex-wrap items-center gap-2 pt-1 pl-0 sm:pl-11 text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                <span
                  className={`rounded-full px-3 py-1 font-semibold ${
                    q.materi.trim() ? "tint-teal" : "tint-amber"
                  }`}
                >
                  Materi: {q.materi.trim() || "Belum diisi"}
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-semibold ${
                    q.indikator.trim() ? "tint-teal" : "tint-amber"
                  }`}
                >
                  Indikator: {q.indikator.trim() || "Belum diisi"}
                </span>
              </div>
            </article>
          ))
        )}
      </section>

      {/* MODAL TAMBAH / EDIT SOAL (F-036) */}
      {questionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setQuestionModalOpen(false)}
          />
          <form
            onSubmit={handleSaveQuestion}
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl space-y-4"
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
                  {editingQuestion
                    ? `Edit Soal Nomor ${editingQuestion.nomor}`
                    : "Tambah Soal Pilihan Ganda"}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Rumus matematika/kimia atau diagram dapat dimasukkan sebagai gambar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuestionModalOpen(false)}
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {qModalError && (
              <div className="tint-coral flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{qModalError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="q-teks"
                className="mb-1.5 block text-xs font-bold"
                style={{ color: "var(--text-secondary)" }}
              >
                Teks Pertanyaan
              </label>
              <textarea
                id="q-teks"
                rows={3}
                value={qTeks}
                onChange={(e) => setQTeks(e.target.value)}
                placeholder="Tulis pertanyaan soal di sini..."
                className="w-full rounded-2xl border p-3 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>

            {/* Gambar Soal Opsional */}
            <div
              className="rounded-2xl border p-3.5 space-y-2"
              style={{
                backgroundColor: "var(--bg-soft)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="text-xs font-bold inline-flex items-center gap-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <ImageIcon className="h-4 w-4 text-[#81B4B5]" />
                  Gambar Soal / Rumus (Opsional, maks. 2 MB)
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-full bg-[#1E4358] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImg ? "Mengunggah..." : "Pilih Gambar"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadImage(f, "question");
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {qGambar && (
                <div className="relative inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qGambar}
                    alt="Pratinjau gambar soal"
                    className="max-h-36 rounded-xl border object-contain"
                    style={{ borderColor: "var(--border-subtle)" }}
                  />
                  <button
                    type="button"
                    onClick={() => setQGambar(null)}
                    className="absolute -top-2 -right-2 rounded-full bg-[#D05151] p-1 text-white shadow cursor-pointer"
                    aria-label="Hapus gambar soal"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Opsi Jawaban A-E & Kunci Jawaban */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span
                  className="text-xs font-bold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Opsi Jawaban &amp; Kunci Jawaban (klik huruf untuk memilih kunci)
                </span>
                <span className="tint-emerald rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  Kunci Terpilih: {qCorrect}
                </span>
              </div>

              {OPTION_LABELS.map((lbl) => {
                const isKey = qCorrect === lbl;
                return (
                  <div key={lbl} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQCorrect(lbl)}
                      title={`Jadikan opsi ${lbl} sebagai kunci jawaban`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold border cursor-pointer transition ${
                        isKey ? "bg-[#1a6b5f] text-white border-[#1a6b5f]" : ""
                      }`}
                      style={
                        isKey
                          ? undefined
                          : {
                              backgroundColor: "var(--bg-soft)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }
                      }
                    >
                      {lbl}
                    </button>
                    <input
                      type="text"
                      value={qOptions[lbl].teks}
                      onChange={(e) =>
                        setQOptions((prev) => ({
                          ...prev,
                          [lbl]: { ...prev[lbl], teks: e.target.value },
                        }))
                      }
                      placeholder={`Teks opsi ${lbl}${lbl === "E" ? " (opsional)" : ""}`}
                      className="flex-1 rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                      style={{
                        backgroundColor: "var(--bg-panel)",
                        borderColor: isKey ? "#5EC2B4" : "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Materi & Indikator */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="q-materi"
                  className="mb-1.5 block text-xs font-bold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Materi (untuk Kisi-kisi)
                </label>
                <input
                  id="q-materi"
                  type="text"
                  value={qMateri}
                  onChange={(e) => setQMateri(e.target.value)}
                  placeholder="Misal: Kompetisi dalam Kebaikan"
                  className="w-full rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="q-indikator"
                  className="mb-1.5 block text-xs font-bold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Indikator Soal (untuk Kisi-kisi)
                </label>
                <input
                  id="q-indikator"
                  type="text"
                  value={qIndikator}
                  onChange={(e) => setQIndikator(e.target.value)}
                  placeholder="Misal: Menjelaskan makna fastabiqul khairat"
                  className="w-full rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setQuestionModalOpen(false)}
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
                disabled={busy || uploadingImg}
                className="btn-coral px-5 py-2 text-xs disabled:opacity-50"
              >
                {busy ? "Menyimpan..." : "Simpan Soal"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL IMPORT EXCEL (F-037) */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setImportOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3
                  className="text-lg font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Import Soal dari Excel (F-037)
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Kolom: Soal, Opsi A, Opsi B, Opsi C, Opsi D, Opsi E, Kunci, Materi,
                  Indikator. Pratinjau diperiksa sebelum disimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={downloadQuestionTemplateExcel}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-soft)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <Download className="h-3.5 w-3.5" />
                Unduh Template Excel
              </button>

              <label className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                Pilih File Excel (.xlsx)
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleExcelUpload(f);
                    e.target.value = "";
                  }}
                />
              </label>

              {importFileName && (
                <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  File: {importFileName} ({importRows.length} baris)
                </span>
              )}
            </div>

            {importError && (
              <div className="tint-coral flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importRows.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: "var(--border-subtle)" }}>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="thead-nilai">
                      <th className="py-2.5 px-3">Baris</th>
                      <th className="py-2.5 px-3">Soal</th>
                      <th className="py-2.5 px-3">Kunci</th>
                      <th className="py-2.5 px-3">Materi &amp; Indikator</th>
                      <th className="py-2.5 px-3">Validasi</th>
                      <th className="py-2.5 px-3 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                    {importRows.map((row) => {
                      const hasErr = row.errors.length > 0;
                      return (
                        <tr
                          key={row.rowNumber}
                          className={hasErr ? "bg-[#D05151]/10" : ""}
                        >
                          <td className="py-2.5 px-3 font-bold tabular">
                            {row.rowNumber}
                          </td>
                          <td className="py-2.5 px-3 max-w-xs">
                            <p className="font-semibold line-clamp-2">{row.teks || "-"}</p>
                            <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                              A: {row.opsiA || "-"} | B: {row.opsiB || "-"}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-extrabold">{row.kunci || "-"}</td>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold">{row.materi || "-"}</p>
                            <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                              {row.indikator || "-"}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            {hasErr ? (
                              <span className="tint-coral inline-block rounded-lg px-2 py-1 text-[10px] font-bold">
                                {row.errors.join("; ")}
                              </span>
                            ) : (
                              <span className="tint-emerald inline-block rounded-full px-2 py-0.5 text-[10px] font-bold">
                                Valid
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setImportRows((prev) =>
                                  prev.filter((r) => r.rowNumber !== row.rowNumber)
                                )
                              }
                              className="text-[#D05151] hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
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
                disabled={
                  busy ||
                  importRows.length === 0 ||
                  importRows.some((r) => r.errors.length > 0)
                }
                onClick={handleConfirmImport}
                className="btn-coral px-5 py-2 text-xs disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Mengimpor..." : `Simpan ${importRows.length} Soal`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI HAPUS SOAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={() => setDeleteTarget(null)}
          />
          <div
            className="relative z-10 w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <h3 className="text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
              Hapus Soal Nomor {deleteTarget.nomor}?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
              Soal ini beserta opsi dan kunci jawabannya akan dihapus permanen, dan
              nomor soal berikutnya akan diurutkan ulang.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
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
                onClick={handleDeleteQuestion}
                className="btn-coral px-4 py-2 text-xs"
              >
                {busy ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
