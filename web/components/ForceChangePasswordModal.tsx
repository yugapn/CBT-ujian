"use client";

import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock, ShieldAlert } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

interface ForceChangePasswordModalProps {
  open: boolean;
  email?: string;
  onSuccess: () => void;
}

/**
 * F-003: Pop Up Wajib Ganti Password.
 * Appears on first login and after admin password reset.
 * Cannot be closed, escaped, or dismissed until password is changed on the server.
 */
export function ForceChangePasswordModal({
  open,
  email,
  onSuccess,
}: ForceChangePasswordModalProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [doneMsg, setDoneMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEscape, true);
    return () => window.removeEventListener("keydown", blockEscape, true);
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");
    setDoneMsg("");

    if (newPassword.length < 6) {
      setErrorMsg("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Konfirmasi password baru tidak sama.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/complete-password-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok || !payload.ok) {
        setErrorMsg(payload.error || "Gagal memperbarui password. Silakan coba lagi.");
        return;
      }

      setDoneMsg("Password berhasil diperbarui.");
      setNewPassword("");
      setConfirmPassword("");
      onSuccess();
    } catch {
      setErrorMsg("Tidak dapat terhubung ke server. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-[#071522]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-password-title"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="h-1.5 w-full bg-[#D05151]" />

        <div className="p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#D05151]/15 text-[#D05151]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="force-password-title"
                className="text-base font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Wajib Ganti Password
              </h2>
              <p
                className="mt-1 text-xs leading-relaxed"
                style={{ color: "var(--text-muted)" }}
              >
                Untuk keamanan akun{email ? ` (${email})` : ""}, Anda wajib mengganti
                password bawaan sebelum dapat mengakses menu.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#D05151]/45 bg-[#D05151]/10 px-3.5 py-2.5 text-xs font-medium text-[#D05151]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {doneMsg && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#5EC2B4]/45 bg-[#5EC2B4]/10 px-3.5 py-2.5 text-xs font-medium text-[#1E6A6C]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{doneMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="force-new-password"
                className="block text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Password Baru
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  id="force-new-password"
                  type={showNew ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  autoComplete="new-password"
                  className="login-field pr-11"
                  disabled={submitting}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  aria-label={showNew ? "Sembunyikan password baru" : "Tampilkan password baru"}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="force-confirm-password"
                className="block text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  id="force-confirm-password"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  autoComplete="new-password"
                  className="login-field pr-11"
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={
                    showConfirm
                      ? "Sembunyikan konfirmasi password"
                      : "Tampilkan konfirmasi password"
                  }
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-65"
            >
              {submitting ? "Menyimpan Password..." : "Simpan Password Baru"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
