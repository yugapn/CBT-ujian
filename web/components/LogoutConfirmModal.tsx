"use client";

import { LogOut, X } from "lucide-react";
import { useEffect } from "react";

interface LogoutConfirmModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function LogoutConfirmModal({
  open,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-subtle)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full" style={{ backgroundColor: "#D05151" }} />

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="tint-coral flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
              <LogOut className="h-5 w-5" />
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Tutup dialog"
              className="flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-black/10 cursor-pointer"
              style={{ color: "var(--text-muted)" }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2
            id="logout-modal-title"
            className="mt-4 text-base font-extrabold"
            style={{ color: "var(--text-primary)" }}
          >
            Apakah Anda ingin keluar?
          </h2>
          <p
            className="mt-1.5 text-xs leading-relaxed"
            style={{ color: "var(--text-muted)" }}
          >
            Sesi Anda saat ini akan diakhiri dan Anda akan diarahkan kembali ke halaman masuk.
          </p>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border px-4 py-2 text-xs font-bold transition hover:opacity-80 cursor-pointer"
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
              onClick={onConfirm}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "#D05151" }}
            >
              <LogOut className="h-3.5 w-3.5" />
              Ya, Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
