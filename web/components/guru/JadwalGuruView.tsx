"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BookOpen,
  Building2,
  CalendarDays,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { useGuruContext } from "@/components/GuruShell";

type JadwalTab = "semua" | "mengampu" | "mengawas";

function formatTanggalId(iso: string): string {
  if (!iso) return "-";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function JadwalGuruView() {
  const {
    workspace,
    selectedSubject,
    selectedSubjectItem,
    searchQuery,
    loadingWorkspace,
  } = useGuruContext();

  const [tab, setTab] = useState<JadwalTab>("semua");
  const [onlyActiveSubject, setOnlyActiveSubject] = useState(false);

  const teachingRows = useMemo(() => {
    if (!workspace) return [];
    const pkgById = new Map(workspace.packages.map((p) => [p.id, p]));
    const pkgByExamSubj = new Map(
      workspace.packages.map((p) => [`${p.examId}|${p.subjectId}`, p])
    );
    const q = searchQuery.trim().toLowerCase();

    return workspace.scheduleCells
      .filter((c) => {
        if (onlyActiveSubject && selectedSubjectItem) {
          if (c.subjectId !== selectedSubjectItem.id) return false;
        }
        if (!q) return true;
        const pkg =
          (c.paketSoalId ? pkgById.get(c.paketSoalId) : undefined) ??
          pkgByExamSubj.get(`${c.examId}|${c.subjectId}`);
        return (
          c.className.toLowerCase().includes(q) ||
          c.subjectShort.toLowerCase().includes(q) ||
          c.subjectName.toLowerCase().includes(q) ||
          (pkg?.examName.toLowerCase().includes(q) ?? false) ||
          c.date.includes(q)
        );
      })
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp;
        return a.periodNumber - b.periodNumber;
      })
      .map((c) => {
        const pkg =
          (c.paketSoalId ? pkgById.get(c.paketSoalId) : undefined) ??
          pkgByExamSubj.get(`${c.examId}|${c.subjectId}`);
        return { cell: c, pkg };
      });
  }, [workspace, onlyActiveSubject, selectedSubjectItem, searchQuery]);

  const proctorRows = useMemo(() => {
    if (!workspace) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.proctorAssignments
      .filter((p) => {
        if (!q) return true;
        return (
          p.examName.toLowerCase().includes(q) ||
          p.roomCode.toLowerCase().includes(q) ||
          p.roomName.toLowerCase().includes(q) ||
          p.date.includes(q)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [workspace, searchQuery]);

  if (loadingWorkspace || !workspace) {
    return (
      <div
        className="surface-card p-8 text-center text-sm"
        style={{ color: "var(--text-muted)" }}
      >
        Memuat jadwal ujian guru...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* KPI Ringkas */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="kpi-card kpi-navy p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#CFE8E9]/85">
              Jadwal Mengampu Mapel
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular">
              {teachingRows.length} Jadwal
            </p>
            <p className="mt-0.5 text-[11px] text-[#CFE8E9]/80">
              Otomatis dari penjadwalan mata pelajaran oleh admin
            </p>
          </div>
          <BookOpen className="h-9 w-9 text-[#81B4B5]/70" />
        </div>

        <div className="kpi-card kpi-teal p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/85">
              Jadwal Mengawas Ruangan
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular">
              {proctorRows.length} Penugasan
            </p>
            <p className="mt-0.5 text-[11px] text-white/80">
              Hasil acak penugasan pengawas ruangan per sesi
            </p>
          </div>
          <Building2 className="h-9 w-9 text-white/70" />
        </div>
      </section>

      {/* Filter Tab & Toggle Mapel Aktif */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "semua" as const, label: "Semua Jadwal" },
            { id: "mengampu" as const, label: "Jadwal Mengampu" },
            { id: "mengawas" as const, label: "Jadwal Mengawas" },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`h-10 rounded-full px-4 text-xs sm:text-sm font-bold border transition cursor-pointer ${
                  active ? "text-white" : ""
                }`}
                style={
                  active
                    ? { backgroundColor: "#112840", borderColor: "#112840" }
                    : {
                        backgroundColor: "var(--bg-card)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {tab !== "mengawas" && (
          <label
            className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
          >
            <input
              type="checkbox"
              checked={onlyActiveSubject}
              onChange={(e) => setOnlyActiveSubject(e.target.checked)}
              className="h-4 w-4 accent-[#1E4358]"
            />
            Hanya tampilkan mapel {selectedSubject}
          </label>
        )}
      </div>

      {/* Bagian 1: Jadwal Mengampu Mapel */}
      {(tab === "semua" || tab === "mengampu") && (
        <section className="surface-card overflow-hidden">
          <div
            className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: "var(--divider)" }}
          >
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#81B4B5]" />
              <h2
                className="text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Jadwal Mengampu Mata Pelajaran (F-050)
              </h2>
            </div>
            <Link
              href="/guru/kelola-soal"
              className="text-xs font-bold underline underline-offset-4"
              style={{ color: "var(--text-secondary)" }}
            >
              Kelola Paket Soal →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="thead-nilai text-xs uppercase tracking-wider">
                  <th className="py-3 px-4">Hari &amp; Tanggal</th>
                  <th className="py-3 px-4">Ujian</th>
                  <th className="py-3 px-4 text-center">Sesi / Jam Ke-</th>
                  <th className="py-3 px-4 text-center">Pukul</th>
                  <th className="py-3 px-4">Kelas</th>
                  <th className="py-3 px-4">Mapel</th>
                  <th className="py-3 px-4 text-center">Status Paket</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {teachingRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-8 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada jadwal mengampu mata pelajaran.
                    </td>
                  </tr>
                ) : (
                  teachingRows.map(({ cell, pkg }) => (
                    <tr key={cell.id} className="hover:bg-black/[0.02]">
                      <td className="py-3 px-4 font-semibold">
                        {formatTanggalId(cell.date)}
                      </td>
                      <td className="py-3 px-4 font-bold" style={{ color: "var(--text-primary)" }}>
                        {pkg?.examName ?? "-"}
                      </td>
                      <td className="py-3 px-4 text-center tabular">
                        Sesi {cell.sessionNumber} • Jam {cell.periodNumber}
                      </td>
                      <td className="py-3 px-4 text-center tabular">
                        {cell.startTime} – {cell.endTime}
                      </td>
                      <td className="py-3 px-4 font-bold">{cell.className}</td>
                      <td className="py-3 px-4">
                        <span className="tint-teal rounded-full px-2.5 py-0.5 text-xs font-bold">
                          {cell.subjectShort}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            pkg?.status === "Siap" ? "tint-emerald" : "tint-coral"
                          }`}
                        >
                          {pkg?.status ?? "Belum"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Bagian 2: Jadwal Mengawas Ruangan */}
      {(tab === "semua" || tab === "mengawas") && (
        <section className="surface-card overflow-hidden">
          <div
            className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: "var(--divider)" }}
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#D05151]" />
              <h2
                className="text-sm font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                Jadwal Mengawas Ruangan (F-050)
              </h2>
            </div>
            <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Tanpa akses soal/jawaban mapel lain (F-040)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="thead-kehadiran text-xs uppercase tracking-wider">
                  <th className="py-3 px-4">Hari &amp; Tanggal</th>
                  <th className="py-3 px-4">Ujian</th>
                  <th className="py-3 px-4 text-center">Sesi</th>
                  <th className="py-3 px-4 text-center">Waktu Sesi</th>
                  <th className="py-3 px-4">Ruangan</th>
                  <th className="py-3 px-4 text-center">Status Ujian</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                {proctorRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 px-4 text-center text-sm"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Belum ada tugas mengawas ruangan.
                    </td>
                  </tr>
                ) : (
                  proctorRows.map((row) => (
                    <tr key={row.id} className="hover:bg-black/[0.02]">
                      <td className="py-3 px-4 font-semibold">
                        {formatTanggalId(row.date)}
                      </td>
                      <td className="py-3 px-4 font-bold" style={{ color: "var(--text-primary)" }}>
                        {row.examName}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold tabular">
                        Sesi {row.sessionNumber}
                      </td>
                      <td className="py-3 px-4 text-center tabular">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[#81B4B5]" />
                          {row.startTime} – {row.endTime} WIB
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="tint-teal rounded-lg px-2.5 py-1 text-xs font-extrabold">
                          {row.roomCode}
                        </span>{" "}
                        <span className="ml-1.5 font-semibold">{row.roomName}</span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            row.examStatus === "Selesai"
                              ? "tint-emerald"
                              : row.examStatus === "Berlangsung"
                                ? "tint-coral"
                                : "tint-teal"
                          }`}
                        >
                          {row.examStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
