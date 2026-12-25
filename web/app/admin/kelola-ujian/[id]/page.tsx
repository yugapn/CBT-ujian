"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ExamWizard } from "@/components/kelola-ujian/ExamWizard";
import {
  appendActivityLog,
  fetchWorkspaceData,
  saveLocalWorkspace,
  syncExamBundleToSupabase,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import type { ExamBundle } from "@/lib/types/cbt";

export default function ExamWizardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [syncError, setSyncError] = useState<string>("");

  useEffect(() => {
    fetchWorkspaceData().then(setWorkspace);
  }, []);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat wizard ujian...
      </div>
    );
  }

  const bundle = workspace.exams.find((b) => b.exam.id === id) ?? null;

  if (!bundle) {
    return (
      <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
          Ujian tidak ditemukan
        </p>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          ID ujian <code>{id}</code> tidak tersedia atau sudah dihapus.
        </p>
        <button
          type="button"
          onClick={() => router.push("/admin/kelola-ujian")}
          className="rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
          style={{ backgroundColor: "#112840" }}
        >
          Kembali ke Daftar Ujian
        </button>
      </div>
    );
  }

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
    const res = await syncExamBundleToSupabase(next, updated);
    if (!res.ok) {
      setSyncError(`Gagal menyimpan perubahan ke database: ${res.error ?? "Terjadi kesalahan."}`);
    } else {
      setSyncError("");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {syncError && (
        <div
          className="tint-coral flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError("")}
            className="underline cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}
      <ExamWizard
        bundle={bundle}
        workspace={workspace}
        onUpdateBundle={handleUpdateBundle}
        onClose={() => router.push("/admin/kelola-ujian")}
      />
    </div>
  );
}
