"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  appendActivityLog,
  fetchWorkspaceData,
  saveLocalWorkspace,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import { createClient } from "@/lib/supabase/client";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getRoleLabel(role: string): string {
  if (role === "admin") return "Administrator";
  if (role === "guru") return "Guru";
  if (role === "siswa") return "Siswa";
  return role;
}

function formatDateId(iso?: string, withTime = false): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export default function ProfilePage() {
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [fullName, setFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchWorkspaceData().then((data) => {
      setWorkspace(data);
      setFullName(data.adminProfile.full_name);
    });
  }, []);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat Profile Admin...
      </div>
    );
  }

  const profile = workspace.adminProfile;
  const initials = getInitials(fullName || profile.full_name);
  const isActive = profile.is_active !== false;

  const hasChanges =
    fullName.trim() !== profile.full_name ||
    newPassword.length > 0 ||
    confirmPassword.length > 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;
    setStatusMsg(null);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setStatusMsg({ type: "err", text: "Nama lengkap tidak boleh kosong." });
      return;
    }

    const wantsPasswordChange = newPassword.length > 0 || confirmPassword.length > 0;
    if (wantsPasswordChange) {
      if (newPassword.length < 6) {
        setStatusMsg({ type: "err", text: "Password baru minimal 6 karakter." });
        return;
      }
      if (newPassword !== confirmPassword) {
        setStatusMsg({ type: "err", text: "Konfirmasi password tidak sama." });
        return;
      }
    }

    setBusy(true);
    try {
      const supabase = createClient();
      const nowIso = new Date().toISOString();
      const nameChanged = trimmedName !== profile.full_name;

      if (workspace.source === "supabase" && nameChanged) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          const { error } = await supabase.auth.updateUser({
            data: { full_name: trimmedName },
          });
          if (error) {
            setStatusMsg({ type: "err", text: error.message });
            return;
          }
        }
      }

      if (wantsPasswordChange) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData.session) {
          const { error } = await supabase.auth.updateUser({ password: newPassword });
          if (error) {
            setStatusMsg({ type: "err", text: error.message });
            return;
          }
        }
      }

      let next: CbtWorkspaceData = {
        ...workspace,
        adminProfile: {
          ...profile,
          full_name: trimmedName,
          updated_at: nameChanged || wantsPasswordChange ? nowIso : profile.updated_at,
        },
      };

      if (nameChanged || wantsPasswordChange) {
        const detailParts: string[] = [];
        if (nameChanged) detailParts.push(`nama diubah menjadi ${trimmedName}`);
        if (wantsPasswordChange) detailParts.push("password diperbarui");
        next = await appendActivityLog(
          next,
          wantsPasswordChange && !nameChanged ? "Ganti Password" : "Perbarui Profil",
          `Admin memperbarui profil (${detailParts.join(", ")})`,
          "profile",
          profile.id
        );
      } else {
        saveLocalWorkspace(next);
      }

      setWorkspace(next);
      setNewPassword("");
      setConfirmPassword("");
      setStatusMsg({ type: "ok", text: "Perubahan profil berhasil disimpan." });
      setTimeout(() => setStatusMsg(null), 3500);
    } finally {
      setBusy(false);
    }
  };

  const infoItems = [
    {
      label: "ID Login Sistem",
      value: profile.email,
      icon: <Mail className="h-4 w-4" />,
      tint: "tint-teal",
    },
    {
      label: "Sekolah Terhubung",
      value: workspace.schoolSettings.school_name,
      icon: <Building2 className="h-4 w-4" />,
      tint: "tint-amber",
    },
    {
      label: "Bergabung sejak",
      value: formatDateId(profile.created_at),
      icon: <CalendarDays className="h-4 w-4" />,
      tint: "tint-emerald",
    },
    {
      label: "Terakhir diperbarui",
      value: formatDateId(profile.updated_at, true),
      icon: <Clock className="h-4 w-4" />,
      tint: "tint-coral",
    },
  ];

  return (
    <form onSubmit={handleSave} className="grid gap-5 lg:grid-cols-12 items-start">
      {/* Kolom Kiri: Kartu Profil Vertikal */}
      <aside className="surface-card overflow-hidden lg:col-span-4">
        <div
          className="relative h-28 w-full overflow-hidden"
          style={{
            backgroundImage: "linear-gradient(135deg, #112840 0%, #1E4358 55%, #81B4B5 100%)",
          }}
        >
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
            viewBox="0 0 320 120"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <circle cx="275" cy="18" r="56" fill="none" stroke="#CFE8E9" strokeWidth="2" />
            <circle cx="275" cy="18" r="34" fill="none" stroke="#DDA458" strokeWidth="2" />
            <circle cx="38" cy="105" r="44" fill="#D05151" opacity="0.4" />
          </svg>
        </div>

        <div className="px-6 pb-6">
          <div className="-mt-14 flex flex-col items-center text-center relative z-10">
            <div
              className="flex h-28 w-28 items-center justify-center rounded-full text-3xl font-extrabold text-white shadow-lg ring-4"
              style={{
                background: "linear-gradient(145deg, #D05151 0%, #9E2A2B 100%)",
                ["--tw-ring-color" as string]: "var(--bg-card)",
              }}
            >
              {initials}
            </div>

            <h2
              className="mt-3.5 text-lg font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {fullName || profile.full_name}
            </h2>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <span className="tint-emerald inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold">
                <ShieldCheck className="h-3.5 w-3.5" />
                {getRoleLabel(profile.role)}
              </span>
              <span
                className={`${isActive ? "tint-teal" : "tint-coral"} inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: isActive ? "#5EC2B4" : "#D05151" }}
                />
                {isActive ? "Aktif" : "Nonaktif"}
              </span>
            </div>
          </div>

          <div className="my-5 border-t" style={{ borderColor: "var(--divider)" }} />

          <div className="space-y-3.5">
            <h3
              className="text-[11px] font-extrabold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}
            >
              Informasi Akun
            </h3>

            {infoItems.map((item) => (
              <div key={item.label} className="flex items-center gap-3 text-xs">
                <div
                  className={`${item.tint} flex h-9 w-9 shrink-0 items-center justify-center rounded-xl`}
                >
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {item.label}
                  </div>
                  <div className="truncate font-bold" style={{ color: "var(--text-primary)" }}>
                    {item.value}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Kolom Kanan: Data Pribadi & Ganti Password + Simpan */}
      <div className="flex flex-col gap-5 lg:col-span-8">
        <section className="surface-card overflow-hidden">
          {/* Pita aksen satu warna (selaras aksen menu Profile: Teal) */}
          <div className="h-1.5 w-full" style={{ backgroundColor: "#81B4B5" }} />

          <div className="p-6">
            {/* Data Pribadi */}
            <div className="mb-5 flex items-center gap-3">
              <div className="tint-teal flex h-10 w-10 items-center justify-center rounded-2xl">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                  Data Pribadi
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Perbarui nama lengkap akun administrator Anda.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-full-name"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Nama Lengkap
                </label>
                <div className="relative flex items-center">
                  <span className="tint-teal pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <User className="h-3.5 w-3.5" />
                  </span>
                  <input
                    id="profile-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                    style={{
                      backgroundColor: "var(--bg-panel)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Email
                </label>
                <div className="relative flex items-center">
                  <span className="tint-amber pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <Mail className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="email"
                    value={profile.email}
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border py-2.5 pl-11 pr-3.5 text-sm"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Role
                </label>
                <div className="relative flex items-center">
                  <span className="tint-emerald pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="text"
                    value={getRoleLabel(profile.role)}
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-semibold"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Status Akun
                </label>
                <div className="relative flex items-center">
                  <span
                    className={`${isActive ? "tint-emerald" : "tint-coral"} pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="text"
                    value={isActive ? "Aktif" : "Nonaktif"}
                    readOnly
                    className={`${isActive ? "tint-emerald" : "tint-coral"} w-full cursor-not-allowed rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-bold`}
                    style={{
                      borderColor: isActive
                        ? "rgba(94, 194, 180, 0.5)"
                        : "rgba(208, 81, 81, 0.5)",
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="my-6 border-t" style={{ borderColor: "var(--divider)" }} />

            {/* Ganti Password */}
            <div className="mb-5 flex items-center gap-3">
              <div className="tint-coral flex h-10 w-10 items-center justify-center rounded-2xl">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                  Ganti Password
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Kosongkan jika tidak ingin mengubah kata sandi.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-new-password"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Password Baru
                </label>
                <div className="relative flex items-center">
                  <span className="tint-coral pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <input
                    id="profile-new-password"
                    type={showNew ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border py-2.5 pl-11 pr-10 text-sm outline-none transition focus:ring-2 focus:ring-[#D05151]/40"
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
                <label
                  htmlFor="profile-confirm-password"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Konfirmasi Password Baru
                </label>
                <div className="relative flex items-center">
                  <span className="tint-amber pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <input
                    id="profile-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full rounded-xl border py-2.5 pl-11 pr-10 text-sm outline-none transition focus:ring-2 focus:ring-[#DDA458]/50"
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
            </div>
          </div>
        </section>

        {/* Action Row: Pesan Status + Simpan Perubahan */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="min-h-[20px]">
            {statusMsg && (
              <div
                className={`${statusMsg.type === "ok" ? "tint-emerald" : "tint-coral"} inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold`}
              >
                {statusMsg.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                {statusMsg.text}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={!hasChanges || busy}
            className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold transition-colors duration-200 ${
              hasChanges && !busy
                ? "text-white shadow-sm hover:opacity-90 cursor-pointer"
                : "border cursor-not-allowed"
            }`}
            style={
              hasChanges && !busy
                ? { backgroundColor: "#D05151" }
                : {
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-muted)",
                  }
            }
          >
            <Save className="h-4 w-4" />
            {busy ? "Menyimpan..." : "Simpan Perubahan"}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </form>
  );
}
