"use client";

import Link from "next/link";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  Layers,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  GURU_CATEGORIES,
  type GuruCategoryId,
  type GuruCoverCardItem,
} from "@/lib/guru-data";
import { ExamCoverCard } from "./ExamCoverCard";
import { useGuruContext } from "./GuruShell";

function CategoryIcon({ id }: { id: GuruCategoryId }) {
  switch (id) {
    case "all":
      return <Layers className="h-5 w-5" />;
    case "soal":
      return <BookOpen className="h-5 w-5" />;
    case "kisi-kisi":
      return <FileSpreadsheet className="h-5 w-5" />;
    case "nilai":
      return <Award className="h-5 w-5" />;
    case "jadwal":
      return <CalendarDays className="h-5 w-5" />;
    case "siap":
      return <CheckCircle2 className="h-5 w-5" />;
    case "belum":
      return <Clock className="h-5 w-5" />;
    case "analisis":
      return <BarChart3 className="h-5 w-5" />;
  }
}

interface CoverCardWithHref extends GuruCoverCardItem {
  href: string;
}

export function GuruDashboardView() {
  const {
    searchQuery,
    setSearchQuery,
    selectedSubject,
    selectedSubjectItem,
    workspace,
  } = useGuruContext();
  const [activeCategory, setActiveCategory] = useState<GuruCategoryId>("all");
  const [selectedCard, setSelectedCard] = useState<CoverCardWithHref | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const subjectPackages = useMemo(() => {
    if (!workspace || !selectedSubjectItem) return [];
    return workspace.packages.filter((p) => p.subjectId === selectedSubjectItem.id);
  }, [workspace, selectedSubjectItem]);

  const sourceCards: CoverCardWithHref[] = useMemo(() => {
    if (!workspace || !selectedSubjectItem) return [];

    const cards: CoverCardWithHref[] = [];

    // Kartu Paket Soal
    subjectPackages.forEach((pkg, idx) => {
      const qCount = workspace.questions.filter((q) => q.paketId === pkg.id).length;
      const isSiap = pkg.status === "Siap";
      const clsNames = workspace.classes
        .filter((c) => pkg.linkedClassIds.includes(c.id))
        .map((c) => c.name)
        .join(", ");

      cards.push({
        id: `pkg-${pkg.id}`,
        title: `${pkg.examName}`,
        subtitle: `${qCount} Soal • ${pkg.status}`,
        status: pkg.status,
        progress: isSiap ? 100 : qCount > 0 ? 60 : 15,
        tags: ["soal", isSiap ? "siap" : "belum"],
        coverBg: isSiap
          ? "linear-gradient(155deg, #1E4358 0%, #112840 100%)"
          : "linear-gradient(155deg, #D05151 0%, #8C2D2D 100%)",
        ribbon: isSiap ? "#81B4B5" : "#CFE8E9",
        accent: isSiap ? "#CFE8E9" : "#FFFFFF",
        motif: idx % 2 === 0 ? "rings" : "diagonal",
        meta: [
          { label: "Mata Pelajaran", value: `${pkg.subjectShort} — ${pkg.subjectName}` },
          { label: "Kelas Pemakai", value: clsNames || "Belum dipilih" },
          { label: "Jumlah Soal", value: `${qCount} Butir` },
          { label: "Status Ujian", value: pkg.examStatus },
        ],
        description: isSiap
          ? `Paket soal ${pkg.subjectShort} untuk ${pkg.examName} telah ditandai Siap dan terbaca di jadwal admin.`
          : `Paket soal ${pkg.subjectShort} untuk ${pkg.examName} masih berstatus Belum. Lengkapi soal dan tekan Submit.`,
        href: "/guru/kelola-soal",
      });
    });

    // Kartu Kisi-kisi
    const pkgIds = new Set(subjectPackages.map((p) => p.id));
    const subjectKisi = workspace.kisiList.filter((k) => pkgIds.has(k.paketId));
    if (subjectKisi.length > 0) {
      const latest = subjectKisi[0];
      const pkg = subjectPackages.find((p) => p.id === latest.paketId);
      const totalIndikator = latest.rows.length;
      cards.push({
        id: `kisi-${latest.id}`,
        title: `Kisi-kisi ${pkg?.examName ?? selectedSubject}`,
        subtitle: `${totalIndikator} Indikator • ${latest.status}`,
        status: latest.status === "Terbit" ? "Terbit" : "Belum",
        progress: latest.status === "Terbit" ? 100 : 75,
        tags: ["kisi-kisi", latest.status === "Terbit" ? "siap" : "belum"],
        coverBg: "linear-gradient(155deg, #81B4B5 0%, #1E4358 100%)",
        ribbon: "#112840",
        accent: "#FFFFFF",
        motif: "waves",
        meta: [
          { label: "Mata Pelajaran", value: selectedSubject },
          { label: "Total Indikator", value: `${totalIndikator} Baris Indikator` },
          { label: "Status Publikasi", value: latest.status },
        ],
        description:
          latest.status === "Terbit"
            ? `Kisi-kisi ${selectedSubject} telah diterbitkan dan dapat diunduh siswa peserta ujian.`
            : `Kisi-kisi ${selectedSubject} berstatus Draf. Terbitkan agar tampil di aplikasi siswa.`,
        href: "/guru/kisi-kisi",
      });
    }

    // Kartu Rekap Nilai
    const subjectScores = workspace.scoreRows.filter(
      (r) => r.subjectId === selectedSubjectItem.id && r.attendanceStatus !== "Belum masuk"
    );
    const avgScore =
      subjectScores.length > 0
        ? (
            subjectScores.reduce((acc, r) => acc + r.score, 0) / subjectScores.length
          ).toFixed(1)
        : "0.0";
    const latestScoredPkg =
      subjectPackages.find((p) =>
        workspace.scoreRows.some((r) => r.paketId === p.id)
      ) ?? subjectPackages[0];
    if (latestScoredPkg) {
      cards.push({
        id: `nilai-${latestScoredPkg.id}`,
        title: `Nilai ${selectedSubject}`,
        subtitle:
          subjectScores.length > 0
            ? `Rata-rata ${avgScore} • ${latestScoredPkg.scoreStatus}`
            : `Belum ada nilai • ${latestScoredPkg.scoreStatus}`,
        status: latestScoredPkg.scoreStatus === "Diumumkan" ? "Siap" : "Ditahan",
        progress: latestScoredPkg.scoreStatus === "Diumumkan" ? 100 : 85,
        tags: ["nilai", "analisis"],
        coverBg: "linear-gradient(155deg, #112840 0%, #0E293D 100%)",
        ribbon: "#D68583",
        accent: "#81B4B5",
        motif: "grid",
        meta: [
          { label: "Peserta Dinilai", value: `${subjectScores.length} Siswa` },
          { label: "Rata-rata Nilai", value: avgScore },
          { label: "Status Nilai", value: latestScoredPkg.scoreStatus },
        ],
        description:
          latestScoredPkg.scoreStatus === "Diumumkan"
            ? `Nilai mapel ${selectedSubject} sudah diumumkan dan tampil di hasil ujian siswa.`
            : `Nilai mapel ${selectedSubject} masih Ditahan. Anda dapat memeriksa analisis soal atau memperbaiki kunci sebelum mengumumkan.`,
        href: "/guru/kelola-nilai",
      });
    }

    // Kartu Jadwal Mengawas
    const proctorCount = workspace.proctorAssignments.length;
    const nextProctor = workspace.proctorAssignments[0];
    cards.push({
      id: "jadwal-mengawas",
      title: "Jadwal Mengawas",
      subtitle: nextProctor
        ? `${nextProctor.roomCode} • Sesi ${nextProctor.sessionNumber}`
        : `${proctorCount} Tugas Mengawas`,
      status: "Terjadwal",
      progress: 100,
      tags: ["jadwal", "siap"],
      coverBg: "linear-gradient(155deg, #D68583 0%, #B85A58 100%)",
      ribbon: "#112840",
      accent: "#FFFFFF",
      motif: "rings",
      meta: [
        { label: "Total Tugas Mengawas", value: `${proctorCount} Jadwal` },
        {
          label: "Ruang Berikutnya",
          value: nextProctor ? `${nextProctor.roomCode} (${nextProctor.roomName})` : "-",
        },
        {
          label: "Jadwal Mengampu",
          value: `${
            workspace.scheduleCells.filter(
              (c) => c.subjectId === selectedSubjectItem.id
            ).length
          } Sel Jadwal`,
        },
      ],
      description:
        "Lihat daftar jadwal mengampu mata pelajaran dan jadwal mengawas ruangan Anda.",
      href: "/guru/jadwal-ujian",
    });

    return cards.slice(0, 5);
  }, [workspace, selectedSubjectItem, subjectPackages, selectedSubject]);

  const summaryStats = useMemo(() => {
    if (!workspace || !selectedSubjectItem) {
      return [
        { key: "soal" as const, value: "0 Soal", desc: "Memuat data...", color: "#81B4B5" },
        { key: "nilai" as const, value: "0.0 Rata-rata", desc: "Memuat data...", color: "#1E4358" },
        { key: "jadwal" as const, value: "0 Jadwal", desc: "Memuat data...", color: "#D05151" },
      ];
    }
    const pkgIds = new Set(subjectPackages.map((p) => p.id));
    const totalQuestions = workspace.questions.filter((q) => pkgIds.has(q.paketId)).length;
    const readyCount = subjectPackages.filter((p) => p.status === "Siap").length;
    const scores = workspace.scoreRows.filter(
      (r) => r.subjectId === selectedSubjectItem.id && r.attendanceStatus !== "Belum masuk"
    );
    const avg =
      scores.length > 0
        ? (scores.reduce((a, b) => a + b.score, 0) / scores.length).toFixed(1)
        : "0.0";

    return [
      {
        key: "soal" as const,
        value: `${totalQuestions} Butir Soal (${readyCount}/${subjectPackages.length} Paket Siap)`,
        desc: `Tugas paket soal mapel ${selectedSubject}`,
        color: "#81B4B5",
      },
      {
        key: "nilai" as const,
        value: `${avg} Rata-rata Nilai (${scores.length} Siswa)`,
        desc: `Rekap pengerjaan mapel ${selectedSubject}`,
        color: "#1E4358",
      },
      {
        key: "jadwal" as const,
        value: `${workspace.proctorAssignments.length} Jadwal Mengawas`,
        desc: `${
          workspace.scheduleCells.filter(
            (c) => c.subjectId === selectedSubjectItem.id
          ).length
        } sel jadwal mengampu ${selectedSubject}`,
        color: "#D05151",
      },
    ];
  }, [workspace, selectedSubjectItem, subjectPackages, selectedSubject]);

  const filteredCards = useMemo(() => {
    let list = sourceCards;
    if (activeCategory !== "all") {
      list = list.filter((c) => c.tags.includes(activeCategory));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q)
      );
    }
    return list;
  }, [sourceCards, activeCategory, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Strip Kategori */}
      <section className="flex items-center gap-3 overflow-x-auto no-scrollbar pt-1 pb-2">
        {GURU_CATEGORIES.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className="group relative flex shrink-0 flex-col items-center gap-1.5 px-2 pt-1 pb-2 cursor-pointer"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-150 group-hover:-translate-y-0.5 ${
                  isActive ? "ring-2 ring-[#D05151] ring-offset-2" : ""
                }`}
                style={{ backgroundColor: cat.bg, color: cat.fg }}
              >
                <CategoryIcon id={cat.id} />
              </div>
              <span
                className={`text-xs whitespace-nowrap ${
                  isActive ? "font-bold" : "font-medium"
                }`}
                style={{
                  color: isActive ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {cat.label}
              </span>
              {isActive && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#D05151]" />
              )}
            </button>
          );
        })}
      </section>

      {/* 2. Modul & Tugas Mapel */}
      <section className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              className="text-lg font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Modul &amp; Tugas Mapel ({selectedSubject})
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {workspace?.source === "supabase"
                ? "Terhubung langsung dengan database sekolah"
                : "Mode pratinjau interaktif — seluruh perubahan tersimpan lokal"}
            </p>
          </div>
          {(activeCategory !== "all" || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setActiveCategory("all");
                setSearchQuery("");
              }}
              className="rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              Tampilkan Semua
            </button>
          )}
        </div>

        {filteredCards.length === 0 ? (
          <div
            className="surface-card p-10 text-center text-sm"
            style={{ color: "var(--text-muted)" }}
          >
            Tidak ada kartu yang cocok dengan filter atau pencarian saat ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {filteredCards.map((card) => (
              <ExamCoverCard
                key={card.id}
                card={card}
                compact
                onClick={() => setSelectedCard(card)}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. Ringkasan Semester */}
      <section className="summary-banner p-5 sm:p-6 grid gap-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-6 space-y-2.5">
          <span className="inline-flex rounded-full bg-[#112840] px-3 py-0.5 text-[11px] font-bold text-[#CFE8E9]">
            Mapel {selectedSubject} • {workspace?.schoolSettings.academic_year ?? "2026/2027"}
          </span>
          <h3
            className="text-xl font-extrabold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Ringkasan Tugas &amp; Kinerja Guru
          </h3>
          <p
            className="text-xs sm:text-sm max-w-lg leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Pantau status paket soal, kisi-kisi, nilai rata-rata mapel{" "}
            {selectedSubject}, dan jadwal mengawas Anda secara langsung.
          </p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSummaryOpen(true)}
              className="btn-coral inline-flex h-10 items-center gap-2 px-5 text-xs sm:text-sm"
            >
              <Eye className="h-4 w-4" />
              Lihat Ringkasan
            </button>
            <Link
              href="/guru/kelola-soal"
              className="btn-primary inline-flex h-10 items-center gap-2 px-5 text-xs sm:text-sm no-underline"
            >
              <BookOpen className="h-4 w-4" />
              Buka Kelola Soal
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col gap-3">
          {summaryStats.map((stat) => {
            const Icon =
              stat.key === "soal"
                ? BookOpen
                : stat.key === "nilai"
                  ? Award
                  : CalendarDays;
            return (
              <div
                key={stat.key}
                className="surface-card flex items-center gap-3.5 p-3.5"
              >
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `${stat.color}20`,
                    color: stat.color,
                  }}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p
                    className="text-sm font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {stat.value}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {stat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal Detail Kartu */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={() => setSelectedCard(null)}
          />
          <div
            className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-[#81B4B5]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#1E6A6C]">
                  {selectedCard.status}
                </span>
                <h3
                  className="mt-2 text-lg font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {selectedCard.title}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {selectedCard.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                aria-label="Tutup detail"
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              className="mt-4 text-xs sm:text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {selectedCard.description}
            </p>

            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
                <span style={{ color: "var(--text-muted)" }}>
                  Progres Kesiapan
                </span>
                <span className="tabular" style={{ color: "var(--text-secondary)" }}>
                  {selectedCard.progress}%
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--bg-soft)" }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${selectedCard.progress}%`,
                    backgroundColor:
                      selectedCard.status === "Belum" ? "#D05151" : "#81B4B5",
                  }}
                />
              </div>
            </div>

            <div
              className="mt-4 space-y-2 rounded-2xl border p-3.5 text-xs"
              style={{
                backgroundColor: "var(--bg-soft)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {selectedCard.meta.map((m) => (
                <div key={m.label} className="flex items-center justify-between gap-2">
                  <span style={{ color: "var(--text-muted)" }}>{m.label}</span>
                  <strong className="text-right">{m.value}</strong>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="flex-1 rounded-full border py-2.5 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-soft)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                Tutup
              </button>
              <Link
                href={selectedCard.href}
                onClick={() => setSelectedCard(null)}
                className="btn-coral flex-1 py-2.5 text-center text-xs no-underline"
              >
                Buka Menu
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ringkasan Mapel */}
      {summaryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={() => setSummaryOpen(false)}
          />
          <div
            className="relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex items-center justify-between">
              <h3
                className="text-lg font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Ringkasan Mapel {selectedSubject}
              </h3>
              <button
                type="button"
                onClick={() => setSummaryOpen(false)}
                aria-label="Tutup ringkasan"
                className="icon-circle !w-8 !h-8"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2 text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
              {summaryStats.map((s) => (
                <div
                  key={s.key}
                  className="rounded-xl border p-3"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <p className="font-bold" style={{ color: "var(--text-primary)" }}>
                    {s.value}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSummaryOpen(false)}
              className="btn-primary mt-5 w-full py-2.5 text-xs"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
