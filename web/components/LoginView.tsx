"use client";

import {
  AlertCircle,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Lock,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ADMIN_PROFILE } from "@/lib/admin-data";
import {
  GURU_DEMO_ACCOUNTS,
  GURU_STORAGE_KEY,
  type GuruAccount,
} from "@/lib/guru-data";
import { ThemeToggle } from "./ThemeToggle";

export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPass = password.trim();

    if (!trimmedEmail || !trimmedPass) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }

    if (
      trimmedEmail === ADMIN_PROFILE.email &&
      trimmedPass === ADMIN_PROFILE.passwordDemo
    ) {
      router.push("/admin");
      return;
    }

    const foundGuru = GURU_DEMO_ACCOUNTS.find(
      (acc) =>
        acc.email.toLowerCase() === trimmedEmail &&
        acc.passwordDemo === trimmedPass,
    );

    if (foundGuru) {
      saveGuruSession(foundGuru);
      router.push("/guru");
      return;
    }

    setErrorMsg(
      "Email atau password tidak sesuai. Silakan gunakan salah satu akun demo di bawah.",
    );
  };

  const saveGuruSession = (acc: GuruAccount) => {
    try {
      window.sessionStorage.setItem(GURU_STORAGE_KEY, acc.id);
    } catch {
      // sessionStorage tidak tersedia
    }
  };

  const quickLoginAdmin = () => {
    setEmail(ADMIN_PROFILE.email);
    setPassword(ADMIN_PROFILE.passwordDemo);
    setErrorMsg("");
    router.push("/admin");
  };

  const quickLoginGuru = (acc: GuruAccount) => {
    setEmail(acc.email);
    setPassword(acc.passwordDemo);
    setErrorMsg("");
    saveGuruSession(acc);
    router.push("/guru");
  };

  return (
    <>
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <main className="login-shell">
        {/* Panel Kiri: Identitas SaksiUjian (tanpa doodle berlebihan) */}
        <section className="login-left" aria-hidden="true">
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 640 800"
            fill="none"
            preserveAspectRatio="xMidYMid slice"
          >
            <circle cx="110" cy="145" r="76" fill="#D05151" fillOpacity="0.72" />
            <circle cx="490" cy="240" r="46" fill="#81B4B5" fillOpacity="0.58" />
            <path
              d="M0 590 C150 530, 310 640, 640 560 L640 800 L0 800 Z"
              fill="#D05151"
              fillOpacity="0.62"
            />
            <path
              d="M0 660 C180 610, 390 710, 640 630 L640 800 L0 800 Z"
              fill="#12253C"
              fillOpacity="0.6"
            />
          </svg>

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#CFE8E9] text-[#112840]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <span className="block font-extrabold text-lg leading-tight">
                SaksiUjian
              </span>
              <span className="text-xs text-[#CFE8E9]/85">
                Sistem CBT Sekolah
              </span>
            </div>
          </div>

          <div className="relative z-10 max-w-md space-y-3 pb-10">
            <span className="inline-flex rounded-full bg-[#1E4358] px-3 py-1 text-xs font-semibold text-[#CFE8E9]">
              Portal Web Admin &amp; Guru
            </span>
            <h2 className="text-3xl font-extrabold leading-tight">
              Masuk ke Sistem Ujian
            </h2>
            <p className="text-sm text-[#CFE8E9]/90 leading-relaxed">
              Satu halaman masuk untuk Admin dan Guru. Seluruh akun dibuat oleh
              Administrator sekolah — tidak ada registrasi mandiri.
            </p>
          </div>
        </section>

        {/* Panel Kanan: Form Login */}
        <section className="login-right">
          <div className="w-full max-w-sm space-y-5">
            <div className="flex md:hidden items-center justify-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#112840] text-[#CFE8E9]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span
                className="font-extrabold text-lg"
                style={{ color: "var(--text-primary)" }}
              >
                SaksiUjian
              </span>
            </div>

            <div className="space-y-1">
              <h1
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Masuk ke SaksiUjian
              </h1>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                Gunakan Email dan Password akun sekolah Anda
              </p>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#D05151]/50 bg-[#D05151]/10 px-3.5 py-2.5 text-xs font-medium text-[#D05151]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block px-1 text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                  />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@smk.sch.id"
                    autoComplete="username"
                    className="login-field"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block px-1 text-xs font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
                    style={{ color: "var(--text-muted)" }}
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    autoComplete="current-password"
                    className="login-field pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-primary w-full py-3 text-sm">
                Masuk
              </button>
            </form>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setInfoOpen(true)}
                className="text-xs font-semibold underline-offset-4 hover:underline cursor-pointer"
                style={{ color: "var(--text-secondary)" }}
              >
                Info Pembuatan Akun (F-006 / F-008)
              </button>
            </div>

            <div
              className="border-t pt-4 space-y-2.5"
              style={{ borderColor: "var(--divider)" }}
            >
              <p
                className="text-[11px] font-bold uppercase tracking-wider text-center"
                style={{ color: "var(--text-muted)" }}
              >
                Akun Demo
              </p>
              <button
                type="button"
                onClick={quickLoginAdmin}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left cursor-pointer transition-colors"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D05151]/15 text-[#D05151]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span
                      className="block text-xs font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {ADMIN_PROFILE.roleLabel}
                    </span>
                    <span
                      className="block text-[11px] truncate"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {ADMIN_PROFILE.email} • {ADMIN_PROFILE.passwordDemo}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#112840] px-2.5 py-1 text-[10px] font-bold text-white">
                  Masuk
                </span>
              </button>

              {GURU_DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => quickLoginGuru(acc)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#81B4B5]/20 text-[#1E4358]">
                      <GraduationCap className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="block text-xs font-bold truncate"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {acc.subjects.length === 2
                          ? "Guru 2 Mapel (PABP & DPK)"
                          : "Guru 1 Mapel (PABP)"}
                      </span>
                      <span
                        className="block text-[11px] truncate"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {acc.email} • {acc.passwordDemo}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#1E4358] px-2.5 py-1 text-[10px] font-bold text-white">
                    Masuk
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      {infoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#0E293D]/70"
            onClick={() => setInfoOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl border border-[#81B4B5]/30 bg-[#112840] p-6 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D05151]">
                  <Info className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    Info Pembuatan Akun
                  </h3>
                  <p className="text-[11px] text-[#81B4B5]">
                    Kebijakan Akses SaksiUjian (F-006 / F-008)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Tutup modal"
                className="rounded-full p-1.5 text-[#CFE8E9] hover:bg-[#1E4358] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-[#CFE8E9]">
              Pendaftaran mandiri dinonaktifkan demi keamanan ujian sekolah.
              Seluruh akun <strong>Admin, Guru, dan Siswa</strong> dibuat serta
              dikelola oleh <strong>Admin Sekolah</strong> melalui menu Master
              Data.
            </p>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="btn-coral mt-5 w-full py-2.5 text-xs"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
