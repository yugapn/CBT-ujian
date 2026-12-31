"use client";

import { AlertCircle, Eye, EyeOff, GraduationCap, Lock, Mail, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "./ThemeToggle";

const IS_DEV = process.env.NODE_ENV === "development";

const QUICK_ACCOUNTS = [
  {
    key: "admin",
    label: "Admin",
    email: "admin@smk.sch.id",
    password: process.env.NEXT_PUBLIC_DEV_ADMIN_PASSWORD ?? "",
  },
  {
    key: "guru",
    label: "Guru",
    email: "guru.demo@guru.smk.id",
    password: process.env.NEXT_PUBLIC_DEV_GURU_PASSWORD ?? "",
  },
] as const;

const ERROR_MESSAGES: Record<string, string> = {
  inactive: "Akun Anda dinonaktifkan atau belum terdaftar di sistem. Hubungi admin sekolah.",
  forbidden: "Anda tidak memiliki akses ke halaman tersebut.",
  siswa: "Akun siswa hanya dapat digunakan di aplikasi Android SaksiUjian.",
  akun: "Gagal memverifikasi data akun di database. Pastikan skema dan RLS sudah sesuai.",
};

export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("error");
    if (code && ERROR_MESSAGES[code]) {
      const frame = window.requestAnimationFrame(() => {
        setErrorMsg(ERROR_MESSAGES[code]);
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg("");

    const trimmedEmail = email.trim().toLowerCase();
    const rawPassword = password;

    if (!trimmedEmail || !rawPassword) {
      setErrorMsg("Email dan password wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: rawPassword,
      });

      if (error || !data.user) {
        if (error?.message.toLowerCase().includes("banned")) {
          setErrorMsg("Akun Anda dinonaktifkan. Hubungi admin sekolah.");
        } else {
          setErrorMsg("Email atau password tidak sesuai.");
        }
        return;
      }

      const { data: akun, error: akunError } = await supabase
        .from("akun")
        .select("peran, aktif")
        .eq("id", data.user.id)
        .maybeSingle();

      if (akunError) {
        await supabase.auth.signOut();
        setErrorMsg(`Gagal memeriksa data akun: ${akunError.message}`);
        return;
      }

      if (!akun) {
        await supabase.auth.signOut();
        setErrorMsg("Data akun belum terdaftar di tabel akun. Hubungi admin sekolah.");
        return;
      }

      if (!akun.aktif) {
        await supabase.auth.signOut();
        setErrorMsg("Akun Anda dinonaktifkan. Hubungi admin sekolah.");
        return;
      }

      if (akun.peran === "siswa") {
        await supabase.auth.signOut();
        setErrorMsg(ERROR_MESSAGES.siswa);
        return;
      }

      if (akun.peran === "admin") {
        router.replace("/admin");
        router.refresh();
        return;
      }

      if (akun.peran === "guru") {
        router.replace("/guru");
        router.refresh();
        return;
      }

      await supabase.auth.signOut();
      setErrorMsg("Peran akun tidak dikenali. Hubungi admin sekolah.");
    } catch {
      setErrorMsg("Terjadi kesalahan saat mencoba masuk. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed top-5 right-5 z-20">
        <ThemeToggle />
      </div>

      <main className="login-shell">
        {/* Panel Kiri: Identitas SaksiUjian */}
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
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl border border-[#D05151]/50 bg-[#D05151]/10 px-3.5 py-2.5 text-xs font-medium text-[#D05151]"
              >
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
                    placeholder="nama@guru.smk.id"
                    autoComplete="username"
                    className="login-field"
                    disabled={submitting}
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
                    disabled={submitting}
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

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3 text-sm disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting ? "Memproses..." : "Masuk"}
              </button>
            </form>

            {IS_DEV && (
              <div className="space-y-2 pt-1">
                <p
                  className="text-center text-[11px] font-semibold"
                  style={{ color: "var(--text-muted)" }}
                >
                  Isi cepat akun (Mode Dev)
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {QUICK_ACCOUNTS.map((acc) => {
                    const isAdmin = acc.key === "admin";
                    return (
                      <button
                        key={acc.key}
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setErrorMsg("");
                          setEmail(acc.email);
                          setPassword(acc.password);
                          if (!acc.password) {
                            document.getElementById("login-password")?.focus();
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition hover:opacity-85 cursor-pointer disabled:opacity-50"
                        style={{
                          backgroundColor: "var(--bg-card)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        {isAdmin ? (
                          <ShieldCheck className="h-3.5 w-3.5 text-[#D05151]" />
                        ) : (
                          <GraduationCap className="h-3.5 w-3.5 text-[#81B4B5]" />
                        )}
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div
              className="border-t pt-4 text-center"
              style={{ borderColor: "var(--divider)" }}
            >
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                Lupa password atau kendala login? Hubungi admin sekolah.
                <br />
                Siswa silakan masuk melalui aplikasi Android SaksiUjian.
              </p>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
