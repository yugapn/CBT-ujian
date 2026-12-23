"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Mail, ShieldCheck, User } from "lucide-react";
import {
  appendActivityLog,
  fetchWorkspaceData,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import { createClient } from "@/lib/supabase/client";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function ProfilePage() {
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchWorkspaceData().then(setWorkspace);
  }, []);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat Profile Admin...
      </div>
    );
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);

    if (newPassword.length < 6) {
      setStatusMsg({ type: "err", text: "Password baru minimal 6 karakter." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: "err", text: "Konfirmasi password tidak sama." });
      return;
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          setStatusMsg({ type: "err", text: error.message });
          return;
        }
      }

      const next = await appendActivityLog(
        workspace,
        "Ganti Password",
        `Admin ${workspace.adminProfile.full_name} memperbarui password akun`,
        "profile",
        workspace.adminProfile.id
      );
      setWorkspace(next);
      setNewPassword("");
      setConfirmPassword("");
      setStatusMsg({ type: "ok", text: "Password akun berhasil diperbarui." });
    } finally {
      setBusy(false);
    }
  };

  const initials = getInitials(workspace.adminProfile.full_name);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid max-w-5xl gap-5 lg:grid-cols-5">
        {/* Info Akun (F-106) */}
        <div className="surface-card flex flex-col justify-between p-6 lg:col-span-2">
          <div>
            <div className="flex items-center gap-4 border-b pb-5" style={{ borderColor: "var(--divider)" }}>
              <div
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold text-white shadow-sm ring-2 ring-[#81B4B5]"
                style={{ backgroundColor: "#112840" }}
              >
                {initials}
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-extrabold" style={{ color: "var(--text-primary)" }}>
                  {workspace.adminProfile.full_name}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                  >
                    {workspace.adminProfile.role}
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                    style={{ backgroundColor: "#E4F6F3", color: "#1A6B5F" }}
                  >
                    Aktif
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div
                className="flex items-center gap-3 rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
              >
                <User className="h-4 w-4 shrink-0 text-[#81B4B5]" />
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Nama Lengkap
                  </div>
                  <div className="truncate font-bold" style={{ color: "var(--text-primary)" }}>
                    {workspace.adminProfile.full_name}
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-3 rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
              >
                <Mail className="h-4 w-4 shrink-0 text-[#DDA458]" />
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Email Login
                  </div>
                  <div className="truncate font-bold" style={{ color: "var(--text-primary)" }}>
                    {workspace.adminProfile.email}
                  </div>
                </div>
              </div>

              <div
                className="flex items-center gap-3 rounded-xl border p-3.5"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#D05151]" />
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Sekolah Terhubung
                  </div>
                  <div className="truncate font-bold" style={{ color: "var(--text-primary)" }}>
                    {workspace.schoolSettings.school_name}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-5 text-[11px]" style={{ color: "var(--text-muted)" }}>
            Email digunakan sebagai ID login sistem dan tidak menerima email reset password.
          </p>
        </div>

        {/* Ganti Password (F-106) */}
        <form onSubmit={handleChangePassword} className="surface-card flex flex-col justify-between p-6 lg:col-span-3">
          <div className="space-y-4">
            <div className="flex items-center gap-3 border-b pb-4" style={{ borderColor: "var(--divider)" }}>
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "#FAE8E8", color: "#D05151" }}
              >
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Ganti Password
                </h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Gunakan minimal 6 karakter yang mudah diingat namun aman.
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Password Baru
              </label>
              <div className="relative">
                <input
                  type={showNew ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? "Sembunyikan password" : "Lihat password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Konfirmasi Password Baru
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? "Sembunyikan konfirmasi password" : "Lihat konfirmasi password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {statusMsg && (
              <div
                className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: statusMsg.type === "ok" ? "#E4F6F3" : "#FAE8E8",
                  color: statusMsg.type === "ok" ? "#1A6B5F" : "#9E2A2B",
                }}
              >
                {statusMsg.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                {statusMsg.text}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end border-t pt-4" style={{ borderColor: "var(--divider)" }}>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-50 cursor-pointer"
              style={{ backgroundColor: "#112840" }}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {busy ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
