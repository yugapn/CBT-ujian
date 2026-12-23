"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Calendar,
  Copy,
  Download,
  Edit3,
  Eye,
  MonitorCheck,
  Play,
  Plus,
  Printer,
  Trash2,
  Users,
} from "lucide-react";
import { useAdminSearch } from "@/components/AdminShell";
import {
  cloneExamAsDraft,
  createBlankExamBundle,
  EditAllocationModal,
  ExamDetailModal,
  ExamDocumentsModal,
  ReprintCardModal,
} from "@/components/kelola-ujian/ExamModals";
import { exportExamCardsPdf } from "@/lib/export-utils";
import {
  appendActivityLog,
  fetchWorkspaceData,
  generateQrToken,
  saveLocalWorkspace,
  uid,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import type { ExamBundle, ExamCard, ExamStatus } from "@/lib/types/cbt";

type StatusFilter = "all" | ExamStatus;

const STATUS_STYLE: Record<
  ExamStatus,
  {
    bg: string;
    text: string;
    dot: string;
    borderLeft: string;
  }
> = {
  Draf: {
    bg: "#FBF1E3",
    text: "#8C5A1B",
    dot: "#DDA458",
    borderLeft: "#DDA458",
  },
  Siap: {
    bg: "#E1F5F5",
    text: "#1E4358",
    dot: "#81B4B5",
    borderLeft: "#81B4B5",
  },
  Berlangsung: {
    bg: "#FAE8E8",
    text: "#9E2A2B",
    dot: "#D05151",
    borderLeft: "#D05151",
  },
  Selesai: {
    bg: "#E4F6F3",
    text: "#1A6B5F",
    dot: "#5EC2B4",
    borderLeft: "#5EC2B4",
  },
};

export default function KelolaUjianPage() {
  const router = useRouter();
  const { searchQuery } = useAdminSearch();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [detailExam, setDetailExam] = useState<ExamBundle | null>(null);
  const [docsExam, setDocsExam] = useState<ExamBundle | null>(null);
  const [reprintExam, setReprintExam] = useState<ExamBundle | null>(null);
  const [editAllocExam, setEditAllocExam] = useState<ExamBundle | null>(null);
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExamBundle | null>(null);

  useEffect(() => {
    fetchWorkspaceData().then(setWorkspace);
  }, []);

  const statusCounts = useMemo(() => {
    const exams = workspace?.exams ?? [];
    return {
      all: exams.length,
      Draf: exams.filter((e) => e.exam.status === "Draf").length,
      Siap: exams.filter((e) => e.exam.status === "Siap").length,
      Berlangsung: exams.filter((e) => e.exam.status === "Berlangsung").length,
      Selesai: exams.filter((e) => e.exam.status === "Selesai").length,
    };
  }, [workspace]);

  const filteredExams = useMemo(() => {
    if (!workspace) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.exams.filter((b) => {
      if (statusFilter !== "all" && b.exam.status !== statusFilter) return false;
      if (
        q &&
        !b.exam.name.toLowerCase().includes(q) &&
        !b.exam.status.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace, searchQuery, statusFilter]);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat data Kelola Ujian...
      </div>
    );
  }

  const persistWorkspace = (next: CbtWorkspaceData) => {
    setWorkspace(next);
    saveLocalWorkspace(next);
  };

  const handleUpdateBundle = async (
    updated: ExamBundle,
    logAction?: { action: string; detail: string }
  ) => {
    let next: CbtWorkspaceData = {
      ...workspace,
      exams: workspace.exams.map((b) => (b.exam.id === updated.exam.id ? updated : b)),
    };
    if (logAction) {
      next = await appendActivityLog(
        next,
        logAction.action,
        logAction.detail,
        "exam",
        updated.exam.id
      );
    } else {
      saveLocalWorkspace(next);
    }
    setWorkspace(next);
  };

  const handleCreateExam = () => {
    const blank = createBlankExamBundle();
    const next: CbtWorkspaceData = {
      ...workspace,
      exams: [blank, ...workspace.exams],
    };
    persistWorkspace(next);
    router.push(`/admin/kelola-ujian/${blank.exam.id}`);
  };

  const handleCloneExam = async (source: ExamBundle) => {
    const cloned = cloneExamAsDraft(source);
    let next: CbtWorkspaceData = {
      ...workspace,
      exams: [cloned, ...workspace.exams],
    };
    next = await appendActivityLog(
      next,
      "Salin Ujian",
      `Menyalin ujian ${source.exam.name} menjadi draf baru: ${cloned.exam.name}`,
      "exam",
      cloned.exam.id
    );
    setWorkspace(next);
    setCopyModalOpen(false);
    router.push(`/admin/kelola-ujian/${cloned.exam.id}`);
  };

  const handleDeleteExam = async (target: ExamBundle) => {
    let next: CbtWorkspaceData = {
      ...workspace,
      exams: workspace.exams.filter((b) => b.exam.id !== target.exam.id),
    };
    next = await appendActivityLog(
      next,
      "Hapus Ujian",
      `Menghapus ujian ${target.exam.name} (status sebelumnya: ${target.exam.status})`,
      "exam",
      target.exam.id
    );
    setWorkspace(next);
    setDeleteTarget(null);
  };

  const handleReprintStudentCard = async (bundle: ExamBundle, studentId: string) => {
    const now = new Date().toISOString();
    const prevActive = bundle.cards.find((c) => c.student_id === studentId && c.is_active);
    const newCard: ExamCard = {
      id: uid("crd"),
      exam_id: bundle.exam.id,
      student_id: studentId,
      qr_token: generateQrToken(),
      is_active: true,
      reprint_count: (prevActive?.reprint_count ?? 0) + 1,
      issued_at: now,
      revoked_at: null,
    };

    const updatedCards = [
      ...bundle.cards.map((c) =>
        c.student_id === studentId && c.is_active
          ? { ...c, is_active: false, revoked_at: now }
          : c
      ),
      newCard,
    ];

    const updatedBundle: ExamBundle = { ...bundle, cards: updatedCards };
    const student = workspace.students.find((s) => s.id === studentId);
    await handleUpdateBundle(updatedBundle, {
      action: "Cetak Ulang Kartu",
      detail: `Mencetak ulang kartu ${student?.full_name ?? studentId} pada ${bundle.exam.name} (QR lama dinonaktifkan)`,
    });
    setReprintExam(updatedBundle);

    await exportExamCardsPdf(
      updatedBundle,
      workspace.schoolSettings,
      [newCard],
      workspace.students,
      workspace.classes,
      student?.nis ?? "Siswa"
    );
  };

  const filterTabs: {
    id: StatusFilter;
    label: string;
    count: number;
    dot: string;
    activeBg: string;
    activeText: string;
  }[] = [
    {
      id: "all",
      label: "Semua",
      count: statusCounts.all,
      dot: "#112840",
      activeBg: "#112840",
      activeText: "#FFFFFF",
    },
    {
      id: "Draf",
      label: "Draf",
      count: statusCounts.Draf,
      dot: "#DDA458",
      activeBg: "#FBF1E3",
      activeText: "#8C5A1B",
    },
    {
      id: "Siap",
      label: "Siap",
      count: statusCounts.Siap,
      dot: "#81B4B5",
      activeBg: "#E1F5F5",
      activeText: "#1E4358",
    },
    {
      id: "Berlangsung",
      label: "Berlangsung",
      count: statusCounts.Berlangsung,
      dot: "#D05151",
      activeBg: "#FAE8E8",
      activeText: "#9E2A2B",
    },
    {
      id: "Selesai",
      label: "Selesai",
      count: statusCounts.Selesai,
      dot: "#5EC2B4",
      activeBg: "#E4F6F3",
      activeText: "#1A6B5F",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Status Filter Bar & Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter status ujian">
          {filterTabs.map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStatusFilter(tab.id)}
                className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer"
                style={{
                  backgroundColor: isActive ? tab.activeBg : "var(--bg-card)",
                  color: isActive ? tab.activeText : "var(--text-secondary)",
                  borderColor: isActive ? tab.dot : "var(--border-subtle)",
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tab.dot }}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: isActive ? "rgba(17, 40, 64, 0.1)" : "var(--bg-soft)",
                  }}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-bold"
            style={{
              backgroundColor: workspace.source === "supabase" ? "#E4F6F3" : "#FBF1E3",
              color: workspace.source === "supabase" ? "#1A6B5F" : "#8C5A1B",
            }}
          >
            {workspace.source === "supabase" ? "Supabase Live" : "Mode Lokal"}
          </span>
          <button
            type="button"
            onClick={() => setCopyModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-85 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            <Copy className="h-3.5 w-3.5 text-[#1E4358]" />
            Salin Ujian
          </button>
          <button
            type="button"
            onClick={handleCreateExam}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: "#D05151" }}
          >
            <Plus className="h-4 w-4" />
            Buat Ujian
          </button>
        </div>
      </div>

      {/* Data Table (F-015 .. F-017) */}
      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr
                style={{
                  backgroundColor: "var(--bg-soft)",
                  borderBottom: "1px solid var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Nama Ujian
                </th>
                <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Rentang Tanggal
                </th>
                <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Siswa &amp; Ruangan
                </th>
                <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredExams.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-sm"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Tidak ada ujian yang cocok dengan filter atau pencarian saat ini.
                  </td>
                </tr>
              ) : (
                filteredExams.map((bundle) => {
                  const uniqueStudents = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;
                  const uniqueRooms = new Set(bundle.roomAssignments.map((r) => r.room_id)).size;
                  const readyPkg = bundle.questionPackages.filter((p) => p.status === "Siap").length;
                  const totalPkg = bundle.questionPackages.length;
                  const st = bundle.exam.status;
                  const stStyle = STATUS_STYLE[st];

                  return (
                    <tr
                      key={bundle.exam.id}
                      className="border-t transition-colors hover:bg-black/[0.02]"
                      style={{ borderColor: "var(--divider)" }}
                    >
                      <td
                        className="px-4 py-3.5"
                        style={{ borderLeft: `3px solid ${stStyle.borderLeft}` }}
                      >
                        <div className="text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>
                          {bundle.exam.name}
                        </div>
                        <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                          {bundle.sessions.length} sesi • Batas pelanggaran {bundle.exam.violation_limit}x
                          {totalPkg > 0 && (
                            <span className="ml-2 font-semibold" style={{ color: "var(--text-secondary)" }}>
                              • Soal siap {readyPkg}/{totalPkg}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                        <div className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-[#81B4B5]" aria-hidden="true" />
                          <span>
                            {bundle.exam.start_date} s.d. {bundle.exam.end_date}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold"
                            style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                          >
                            <Users className="h-3 w-3" aria-hidden="true" />
                            {uniqueStudents} Siswa
                          </span>
                          <span
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold"
                            style={{ backgroundColor: "#FBF1E3", color: "#8C5A1B" }}
                          >
                            <Building2 className="h-3 w-3" aria-hidden="true" />
                            {uniqueRooms} Ruangan
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold"
                          style={{ backgroundColor: stStyle.bg, color: stStyle.text }}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${st === "Berlangsung" ? "animate-pulse" : ""}`}
                            style={{ backgroundColor: stStyle.dot }}
                            aria-hidden="true"
                          />
                          {st}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailExam(bundle)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-80 cursor-pointer"
                            style={{
                              backgroundColor: "var(--bg-panel)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <Eye className="h-3 w-3" />
                            Detail
                          </button>

                          {st === "Draf" && (
                            <Link
                              href={`/admin/kelola-ujian/${bundle.exam.id}`}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90 cursor-pointer"
                              style={{ backgroundColor: "#DDA458" }}
                            >
                              <Play className="h-3 w-3" />
                              Lanjutkan Wizard
                            </Link>
                          )}

                          {st === "Siap" && (
                            <button
                              type="button"
                              onClick={() => setEditAllocExam(bundle)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-90 cursor-pointer"
                              style={{ backgroundColor: "#CFE8E9", color: "#112840" }}
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit Pembagian
                            </button>
                          )}

                          {(st === "Siap" || st === "Berlangsung" || st === "Selesai") && (
                            <button
                              type="button"
                              onClick={() => setDocsExam(bundle)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90 cursor-pointer"
                              style={{ backgroundColor: "#112840" }}
                            >
                              <Download className="h-3 w-3" />
                              Unduh Dokumen
                            </button>
                          )}

                          {(st === "Siap" || st === "Berlangsung") && (
                            <button
                              type="button"
                              onClick={() => setReprintExam(bundle)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-90 cursor-pointer"
                              style={{ backgroundColor: "#E4F6F3", color: "#1A6B5F" }}
                            >
                              <Printer className="h-3 w-3" />
                              Cetak Ulang Kartu
                            </button>
                          )}

                          {st === "Berlangsung" && (
                            <Link
                              href="/admin/pantau-ujian"
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90"
                              style={{ backgroundColor: "#D05151" }}
                            >
                              <MonitorCheck className="h-3 w-3" />
                              Pantau
                            </Link>
                          )}

                          <button
                            type="button"
                            onClick={() => handleCloneExam(bundle)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-80 cursor-pointer"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }}
                          >
                            <Copy className="h-3 w-3" />
                            Salin
                          </button>

                          {(st === "Draf" || st === "Siap") && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(bundle)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition hover:opacity-85 cursor-pointer"
                              style={{ backgroundColor: "#FAE8E8", color: "#D05151" }}
                            >
                              <Trash2 className="h-3 w-3" />
                              Hapus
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
      </div>

      {/* Modals */}
      {detailExam && (
        <ExamDetailModal
          bundle={detailExam}
          workspace={workspace}
          onClose={() => setDetailExam(null)}
        />
      )}

      {docsExam && (
        <ExamDocumentsModal
          bundle={docsExam}
          workspace={workspace}
          onClose={() => setDocsExam(null)}
        />
      )}

      {reprintExam && (
        <ReprintCardModal
          bundle={reprintExam}
          workspace={workspace}
          onReprint={(studentId) => handleReprintStudentCard(reprintExam, studentId)}
          onClose={() => setReprintExam(null)}
        />
      )}

      {editAllocExam && (
        <EditAllocationModal
          bundle={editAllocExam}
          workspace={workspace}
          onSave={async (nextBundle) => {
            await handleUpdateBundle(nextBundle, {
              action: "Perubahan Pembagian",
              detail: `Memperbarui pembagian ruangan/pengawas pada ujian ${nextBundle.exam.name}`,
            });
            setEditAllocExam(null);
          }}
          onClose={() => setEditAllocExam(null)}
        />
      )}

      {copyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl"
            style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          >
            <h3 className="mb-2 text-sm font-bold">Salin dari Ujian Sebelumnya</h3>
            <p className="mb-4 text-xs" style={{ color: "var(--text-muted)" }}>
              Pilih ujian sumber untuk diduplikasi menjadi Draf baru.
            </p>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {workspace.exams.map((b) => (
                <button
                  key={b.exam.id}
                  type="button"
                  onClick={() => handleCloneExam(b)}
                  className="flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs hover:opacity-80 cursor-pointer"
                  style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
                >
                  <div>
                    <div className="font-bold">{b.exam.name}</div>
                    <div style={{ color: "var(--text-muted)" }}>
                      {b.exam.start_date} s.d. {b.exam.end_date}
                    </div>
                  </div>
                  <span className="font-bold text-[#D05151]">Salin →</span>
                </button>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setCopyModalOpen(false)}
                className="rounded-xl border px-4 py-1.5 text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl"
            style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          >
            <h3 className="mb-2 text-sm font-bold text-[#D05151]">
              Konfirmasi Hapus Ujian
            </h3>
            <p className="mb-4 text-xs" style={{ color: "var(--text-secondary)" }}>
              Anda yakin ingin menghapus ujian <strong>{deleteTarget.exam.name}</strong>?
              {deleteTarget.exam.status === "Siap" && (
                <span className="mt-2 block font-semibold text-[#D05151]">
                  Perhatian: Ujian ini sudah berstatus Siap. Semua Kartu QR yang sudah diterbitkan akan ikut mati!
                </span>
              )}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleDeleteExam(deleteTarget)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: "#D05151" }}
              >
                Ya, Hapus Ujian
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
