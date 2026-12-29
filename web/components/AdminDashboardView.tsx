"use client";

import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  GraduationCap,
  MonitorCheck,
  Plus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { usePantau } from "./PantauContext";

interface SchoolSummary {
  nama: string;
  tahun_pelajaran: string | null;
  logo_url: string | null;
  nama_kepsek: string | null;
  ttd_kepsek_url: string | null;
}

interface ExamSummary {
  id: string;
  nama: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: string;
  readyPackages: number;
  totalPackages: number;
}

interface ActivitySummary {
  id: number;
  waktu: string;
  pelaku_peran: string | null;
  aksi: string;
  detail: Record<string, unknown> | null;
}

interface DashboardStats {
  siswa: number;
  guru: number;
  kelas: number;
  ruangan: number;
  mapel: number;
  school: SchoolSummary | null;
  featuredExam: ExamSummary | null;
  totalExams: number;
  pendingPackages: number;
  activities: ActivitySummary[];
}

const INITIAL_STATS: DashboardStats = {
  siswa: 0,
  guru: 0,
  kelas: 0,
  ruangan: 0,
  mapel: 0,
  school: null,
  featuredExam: null,
  totalExams: 0,
  pendingPackages: 0,
  activities: [],
};

function formatDateRangeId(start: string, end: string): string {
  const fmt = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}

function formatActivityTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  });
}

function formatActionLabel(aksi: string): string {
  return aksi
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatExamStatus(status: string): {
  label: string;
  tint: string;
} {
  switch (status) {
    case "berlangsung":
      return { label: "Berlangsung", tint: "tint-coral" };
    case "siap":
      return { label: "Siap", tint: "tint-emerald" };
    case "selesai":
      return { label: "Selesai", tint: "tint-teal" };
    default:
      return { label: "Draf", tint: "tint-amber" };
  }
}

export function AdminDashboardView() {
  const { pendingUnlockCount, unlockSource } = usePantau();
  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const [
        siswaRes,
        guruRes,
        kelasRes,
        ruanganRes,
        mapelRes,
        sekolahRes,
        ujianRes,
        paketRes,
        aktivitasRes,
      ] = await Promise.all([
        supabase.from("siswa").select("id", { count: "exact", head: true }),
        supabase.from("guru").select("id", { count: "exact", head: true }),
        supabase.from("kelas").select("id", { count: "exact", head: true }),
        supabase.from("ruangan").select("id", { count: "exact", head: true }),
        supabase.from("mata_pelajaran").select("id", { count: "exact", head: true }),
        supabase
          .from("sekolah")
          .select("nama, tahun_pelajaran, logo_url, nama_kepsek, ttd_kepsek_url")
          .limit(1)
          .maybeSingle(),
        supabase
          .from("ujian")
          .select("id, nama, tanggal_mulai, tanggal_selesai, status")
          .order("tanggal_mulai", { ascending: false })
          .limit(20),
        supabase.from("paket_soal").select("ujian_id, status"),
        supabase
          .from("riwayat_aktivitas")
          .select("id, waktu, pelaku_peran, aksi, detail")
          .order("waktu", { ascending: false })
          .limit(6),
      ]);

      const firstErr =
        siswaRes.error ||
        guruRes.error ||
        kelasRes.error ||
        ruanganRes.error ||
        mapelRes.error ||
        sekolahRes.error ||
        ujianRes.error ||
        paketRes.error ||
        aktivitasRes.error;
      if (firstErr) {
        setError(firstErr.message);
      }

      const exams = ujianRes.data ?? [];
      const packages = paketRes.data ?? [];

      const priority: Record<string, number> = {
        berlangsung: 0,
        siap: 1,
        draf: 2,
        selesai: 3,
      };
      const sortedExams = [...exams].sort(
        (a, b) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9),
      );
      const topExam = sortedExams[0];

      let featuredExam: ExamSummary | null = null;
      if (topExam) {
        const examPackages = packages.filter((p) => p.ujian_id === topExam.id);
        const readyPackages = examPackages.filter(
          (p) => p.status === "siap",
        ).length;
        featuredExam = {
          id: topExam.id,
          nama: topExam.nama,
          tanggal_mulai: topExam.tanggal_mulai,
          tanggal_selesai: topExam.tanggal_selesai,
          status: topExam.status,
          readyPackages,
          totalPackages: examPackages.length,
        };
      }

      const pendingPackages = packages.filter((p) => p.status !== "siap").length;

      setStats({
        siswa: siswaRes.count ?? 0,
        guru: guruRes.count ?? 0,
        kelas: kelasRes.count ?? 0,
        ruangan: ruanganRes.count ?? 0,
        mapel: mapelRes.count ?? 0,
        school: sekolahRes.data ?? null,
        featuredExam,
        totalExams: exams.length,
        pendingPackages,
        activities: (aktivitasRes.data ?? []) as ActivitySummary[],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat ringkasan dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const kpiCards = [
    {
      label: "Siswa",
      value: stats.siswa,
      href: "/admin/master-data",
      icon: Users,
      tint: "tint-teal",
    },
    {
      label: "Guru",
      value: stats.guru,
      href: "/admin/master-data",
      icon: GraduationCap,
      tint: "tint-emerald",
    },
    {
      label: "Kelas",
      value: stats.kelas,
      href: "/admin/master-data",
      icon: FolderKanban,
      tint: "tint-amber",
    },
    {
      label: "Ruangan",
      value: stats.ruangan,
      href: "/admin/master-data",
      icon: Building2,
      tint: "tint-teal",
    },
    {
      label: "Buka Kunci",
      value: unlockSource === "supabase" ? pendingUnlockCount : 0,
      href: "/admin/pantau-ujian",
      icon: Bell,
      tint: pendingUnlockCount > 0 ? "tint-coral" : "tint-emerald",
    },
  ];

  const schoolReady = Boolean(
    stats.school?.nama &&
      stats.school?.nama_kepsek &&
      stats.school?.ttd_kepsek_url,
  );
  const masterReady =
    stats.kelas > 0 &&
    stats.mapel > 0 &&
    stats.ruangan > 0 &&
    stats.guru > 0 &&
    stats.siswa > 0;

  const checklist = [
    {
      label: "Identitas sekolah & TTD Kepsek",
      done: schoolReady,
      hint: schoolReady ? "Sudah lengkap" : "Lengkapi di Setting",
      href: "/admin/setting",
    },
    {
      label: "Data master (kelas, mapel, ruang, guru, siswa)",
      done: masterReady,
      hint: masterReady
        ? `${stats.kelas} kelas • ${stats.mapel} mapel • ${stats.siswa} siswa`
        : "Ada data master yang masih kosong",
      href: "/admin/master-data",
    },
    {
      label: "Paket soal ujian",
      done: stats.totalExams > 0 && stats.pendingPackages === 0,
      hint:
        stats.totalExams === 0
          ? "Belum ada ujian"
          : stats.pendingPackages > 0
            ? `${stats.pendingPackages} paket belum siap`
            : "Semua paket sudah siap",
      href: "/admin/kelola-ujian",
    },
    {
      label: "Permintaan buka kunci",
      done: pendingUnlockCount === 0,
      hint:
        pendingUnlockCount > 0
          ? `${pendingUnlockCount} menunggu keputusan`
          : "Tidak ada antrean",
      href: "/admin/pantau-ujian",
    },
  ];

  const featuredProgress =
    stats.featuredExam && stats.featuredExam.totalPackages > 0
      ? Math.round(
          (stats.featuredExam.readyPackages /
            stats.featuredExam.totalPackages) *
            100,
        )
      : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Header Sambutan & Aksi Cepat */}
      <section className="summary-banner p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tint-teal inline-flex rounded-full px-3 py-0.5 text-[11px] font-bold">
              {stats.school?.tahun_pelajaran
                ? `TP ${stats.school.tahun_pelajaran}`
                : "Tahun Pelajaran Aktif"}
            </span>
          </div>
          <h2
            className="text-xl sm:text-2xl font-extrabold tracking-tight truncate"
            style={{ color: "var(--text-primary)" }}
          >
            {stats.school?.nama || "Dashboard SaksiUjian"}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
            Ringkasan kesiapan ujian, data master, dan aktivitas terbaru sekolah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/kelola-ujian"
            className="btn-coral inline-flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            Buat Ujian
          </Link>
          <Link
            href="/admin/pantau-ujian"
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <MonitorCheck className="h-4 w-4" />
            Pantau Ujian
          </Link>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="tint-coral flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(208, 81, 81, 0.35)" }}
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. 5 Kartu Angka Utama */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="surface-card group flex items-center gap-3.5 p-4 transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div
                className={`${item.tint} flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p
                  className="text-2xl font-extrabold leading-none tabular"
                  style={{ color: "var(--text-primary)" }}
                >
                  {loading ? "–" : item.value}
                </p>
                <p
                  className="mt-1 text-xs font-medium truncate"
                  style={{ color: "var(--text-muted)" }}
                >
                  {item.label}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* 3. Ujian Aktif/Terdekat + Checklist Kesiapan */}
      <section className="grid gap-5 lg:grid-cols-12 items-stretch">
        <div className="surface-card lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="tint-amber flex h-9 w-9 items-center justify-center rounded-xl">
                <ClipboardList className="h-4 w-4" />
              </div>
              <div>
                <h3
                  className="text-sm font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Ujian Aktif / Terdekat
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Total {stats.totalExams} ujian terdaftar
                </p>
              </div>
            </div>
            <Link
              href="/admin/kelola-ujian"
              className="inline-flex items-center gap-1 text-xs font-bold hover:opacity-80"
              style={{ color: "var(--text-secondary)" }}
            >
              Kelola Ujian
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div
              className="py-10 text-center text-xs"
              style={{ color: "var(--text-muted)" }}
            >
              Memuat data ujian...
            </div>
          ) : !stats.featuredExam ? (
            <div
              className="rounded-2xl border border-dashed p-8 text-center space-y-3"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <CalendarDays
                className="mx-auto h-8 w-8"
                style={{ color: "var(--text-muted)" }}
              />
              <div className="space-y-1">
                <p
                  className="text-sm font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Belum ada ujian yang dibuat
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Buat ujian pertama untuk mengatur jadwal, ruangan, pengawas, dan kartu ujian.
                </p>
              </div>
              <Link
                href="/admin/kelola-ujian"
                className="btn-coral inline-flex items-center gap-2 px-4 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                Buat Ujian Pertama
              </Link>
            </div>
          ) : (
            <div
              className="rounded-2xl border p-4 sm:p-5 space-y-4"
              style={{
                backgroundColor: "var(--bg-panel)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className={`${formatExamStatus(stats.featuredExam.status).tint} inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold`}
                  >
                    {formatExamStatus(stats.featuredExam.status).label}
                  </span>
                  <h4
                    className="mt-2 text-lg font-extrabold tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {stats.featuredExam.nama}
                  </h4>
                  <p
                    className="mt-0.5 inline-flex items-center gap-1.5 text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatDateRangeId(
                      stats.featuredExam.tanggal_mulai,
                      stats.featuredExam.tanggal_selesai,
                    )}
                  </p>
                </div>

                <Link
                  href={
                    stats.featuredExam.status === "berlangsung"
                      ? "/admin/pantau-ujian"
                      : `/admin/kelola-ujian/${stats.featuredExam.id}`
                  }
                  className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                >
                  {stats.featuredExam.status === "berlangsung"
                    ? "Pantau Sekarang"
                    : "Lihat Detail"}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: "var(--text-muted)" }}>
                    Kesiapan Paket Soal
                  </span>
                  <span
                    className="tabular"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {stats.featuredExam.readyPackages}/
                    {stats.featuredExam.totalPackages} siap ({featuredProgress}%)
                  </span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-soft)" }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${featuredProgress}%`,
                      backgroundColor:
                        featuredProgress === 100 ? "#5EC2B4" : "#81B4B5",
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Checklist Kesiapan */}
        <div className="surface-card lg:col-span-5 p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <div className="tint-emerald flex h-9 w-9 items-center justify-center rounded-xl">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <h3
                className="text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Checklist Kesiapan
              </h3>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Hal penting sebelum pelaksanaan ujian
              </p>
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: "var(--divider)" }}>
            {checklist.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 transition hover:opacity-80"
                style={{ borderColor: "var(--divider)" }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`${item.done ? "tint-emerald" : "tint-amber"} mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full`}
                  >
                    {item.done ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p
                      className="text-xs font-bold leading-snug"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {item.label}
                    </p>
                    <p
                      className="text-[11px] truncate"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {item.hint}
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0"
                  style={{ color: "var(--text-muted)" }}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Aktivitas Terbaru */}
      <section className="surface-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="tint-teal flex h-9 w-9 items-center justify-center rounded-xl">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h3
                className="text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Aktivitas Terbaru
              </h3>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Riwayat terbaru dari database sekolah
              </p>
            </div>
          </div>
          <Link
            href="/admin/setting"
            className="inline-flex items-center gap-1 text-xs font-bold hover:opacity-80"
            style={{ color: "var(--text-secondary)" }}
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <p
            className="py-6 text-center text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            Memuat aktivitas...
          </p>
        ) : stats.activities.length === 0 ? (
          <p
            className="py-6 text-center text-xs"
            style={{ color: "var(--text-muted)" }}
          >
            Belum ada aktivitas tercatat.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--divider)" }}>
            {stats.activities.map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-xs"
                style={{ borderColor: "var(--divider)" }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="tint-teal rounded-full px-2.5 py-0.5 text-[10px] font-bold shrink-0">
                    {formatActionLabel(act.aksi)}
                  </span>
                  <span
                    className="truncate font-medium"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {act.pelaku_peran ? `Oleh ${act.pelaku_peran}` : "Sistem"}
                  </span>
                </div>
                <span
                  className="inline-flex items-center gap-1 text-[11px] tabular shrink-0"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Clock className="h-3 w-3" />
                  {formatActivityTime(act.waktu)} WIB
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
