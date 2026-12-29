"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Mail,
  Save,
  User,
} from "lucide-react";
import { useGuruContext } from "@/components/GuruShell";
import { createClient } from "@/lib/supabase/client";
import { saveLocalGuruWorkspace } from "@/lib/supabase/guru-service";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function GuruProfilePage() {
  const { account, workspace, setWorkspace, demoAccountId } = useGuruContext();
  const [editedName, setEditedName] = useState<string | null>(null);
  const fullName = editedName ?? account.name;
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const initials = getInitials(fullName || account.name);
  const hasChanges =
    fullName.trim() !== account.name ||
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
      const { data: sessionData } = await supabase.auth.getSession();

      if (sessionData.session) {
        if (trimmedName !== account.name) {
          const { error } = await supabase
            .from("guru")
            .update({ nama: trimmedName })
            .eq("akun_id", sessionData.session.user.id);
          if (error) {
            setStatusMsg({ type: "err", text: error.message });
            return;
          }
        }
        if (wantsPasswordChange) {
          const { error } = await supabase.auth.updateUser({ password: newPassword });
          if (error) {
            setStatusMsg({ type: "err", text: error.message });
            return;
          }
          await supabase
            .from("akun")
            .update({ wajib_ganti_password: false })
            .eq("id", sessionData.session.user.id);
        }
      }

      if (workspace) {
        const nextWs = {
          ...workspace,
          teacher: {
            ...workspace.teacher,
            fullName: trimmedName,
            initials: getInitials(trimmedName),
          },
        };
        setWorkspace(nextWs);
        saveLocalGuruWorkspace(demoAccountId, nextWs);
      }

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
      value: account.email,
      icon: <Mail className="h-4 w-4" />,
      tint: "tint-teal",
    },
    ...(workspace?.teacher.nip
      ? [
          {
            label: "NIP",
            value: workspace.teacher.nip,
            icon: <User className="h-4 w-4" />,
            tint: "tint-teal",
          },
        ]
      : []),
    {
      label: "Mata Pelajaran",
      value: account.subjects.join(", "),
      icon: <BookOpen className="h-4 w-4" />,
      tint: "tint-amber",
    },
    {
      label: "Status Akun",
      value: "Aktif",
      icon: <CheckCircle2 className="h-4 w-4" />,
      tint: "tint-emerald",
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
                background: "linear-gradient(145deg, #1E4358 0%, #112840 100%)",
                ["--tw-ring-color" as string]: "var(--bg-card)",
              }}
            >
              {initials}
            </div>

            <h2
              className="mt-3.5 text-lg font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              {fullName || account.name}
            </h2>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <span className="tint-emerald inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold">
                <GraduationCap className="h-3.5 w-3.5" />
                {account.roleLabel}
              </span>
              <span className="tint-teal inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: "#5EC2B4" }} />
                Aktif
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
                  Perbarui nama lengkap akun guru Anda.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="guru-profile-full-name"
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
                    id="guru-profile-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setEditedName(e.target.value)}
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
                    value={account.email}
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
                  Mata Pelajaran
                </label>
                <div className="relative flex items-center">
                  <span className="tint-emerald pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <BookOpen className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="text"
                    value={account.subjects.join(", ")}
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
                  <span className="tint-emerald pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  <input
                    type="text"
                    value="Aktif"
                    readOnly
                    className="tint-emerald w-full cursor-not-allowed rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-bold"
                    style={{ borderColor: "rgba(94, 194, 180, 0.5)" }}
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
                  htmlFor="guru-new-password"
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
                    id="guru-new-password"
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
                  htmlFor="guru-confirm-password"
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
                    id="guru-confirm-password"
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
