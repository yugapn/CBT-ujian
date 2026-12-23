"use client";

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
  getGuruCoverCards,
  getGuruSummaryStats,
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

export function GuruDashboardView() {
  const { searchQuery, setSearchQuery, selectedSubject } = useGuruContext();
  const [activeCategory, setActiveCategory] = useState<GuruCategoryId>("all");
  const [selectedCard, setSelectedCard] = useState<GuruCoverCardItem | null>(
    null,
  );
  const [summaryOpen, setSummaryOpen] = useState(false);

  const sourceCards = useMemo(
    () => getGuruCoverCards(selectedSubject),
    [selectedSubject],
  );

  const summaryStats = useMemo(
    () => getGuruSummaryStats(selectedSubject),
    [selectedSubject],
  );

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
          c.status.toLowerCase().includes(q),
      );
    }
    return list;
  }, [sourceCards, activeCategory, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Strip Kategori */}
      <section className="flex items-center gap-3 overflow-x-auto no-scrollbar pt-2 pb-2">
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
                className={`flex h-11 w-11 items-center justify-center rounded-2xl transition-transform duration-150 group-hover:-translate-y-0.5 ${
                  isActive ? "ring-2 ring-[#D05151] ring-offset-2" : ""
                }`}
                style={{ backgroundColor: cat.bg, color: cat.fg }}
              >
                <CategoryIcon id={cat.id} />
              </div>
              <span
                className={`text-[11px] whitespace-nowrap ${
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
              Data preview sementara — siap disambungkan ke backend/Supabase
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
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {filteredCards.map((card) => (
              <ExamCoverCard
                key={card.id}
                card={card}
                onClick={() => setSelectedCard(card)}
              />
            ))}
          </div>
        )}
      </section>

      {/* 3. Ringkasan Semester Genap 2026 */}
      <section className="summary-banner p-5 sm:p-6 grid gap-6 lg:grid-cols-12 items-center">
        <div className="lg:col-span-6 space-y-2.5">
          <span className="inline-flex rounded-full bg-[#112840] px-3 py-0.5 text-[11px] font-bold text-[#CFE8E9]">
            Mapel {selectedSubject} • 2026
          </span>
          <h3
            className="text-xl font-extrabold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            Target Semester Genap 2026
          </h3>
          <p
            className="text-xs sm:text-sm max-w-lg leading-relaxed"
            style={{ color: "var(--text-secondary)" }}
          >
            Ringkasan progres soal, nilai rata-rata mapel {selectedSubject}, dan
            jadwal mengawas Anda semester ini.
          </p>
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className="btn-coral mt-1 inline-flex items-center gap-2 px-5 py-2.5 text-xs"
          >
            <Eye className="h-4 w-4" />
            Lihat Ringkasan
          </button>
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
                <span
                  className="tabular"
                  style={{ color: "var(--text-secondary)" }}
                >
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
                <div
                  key={m.label}
                  className="flex items-center justify-between gap-2"
                >
                  <span style={{ color: "var(--text-muted)" }}>{m.label}</span>
                  <strong>{m.value}</strong>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSelectedCard(null)}
              className="btn-coral mt-5 w-full py-2.5 text-xs"
            >
              Tutup Detail
            </button>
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
            <p
              className="mt-3 text-xs sm:text-sm leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Progres input soal untuk mata pelajaran {selectedSubject} telah
              mencapai 100% pada bank soal utama kelas X, dengan rata-rata nilai
              kelas XII sebesar {selectedSubject === "DPK" ? "87.2" : "84.5"}{" "}
              (data preview).
            </p>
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
