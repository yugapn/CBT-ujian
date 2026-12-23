"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, History, RotateCcw, Save } from "lucide-react";
import { useAdminSearch } from "@/components/AdminShell";
import {
  appendActivityLog,
  fetchWorkspaceData,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import { createClient } from "@/lib/supabase/client";

type SettingTab = "identitas" | "riwayat";

function getActionBadgeStyle(actionType: string): { bg: string; text: string } {
  const lower = actionType.toLowerCase();
  if (lower.includes("hapus") || lower.includes("buka kunci") || lower.includes("reset")) {
    return { bg: "#FAE8E8", text: "#9E2A2B" };
  }
  if (lower.includes("kunci") || lower.includes("umumkan") || lower.includes("selesai")) {
    return { bg: "#E4F6F3", text: "#1A6B5F" };
  }
  if (lower.includes("setting") || lower.includes("pembagian")) {
    return { bg: "#FBF1E3", text: "#8C5A1B" };
  }
  return { bg: "#E1F5F5", text: "#1E4358" };
}

export default function SettingPage() {
  const { searchQuery } = useAdminSearch();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [tab, setTab] = useState<SettingTab>("identitas");

  // Form state for F-104
  const [schoolName, setSchoolName] = useState("");
  const [address, setAddress] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState("");

  // Filters for F-105
  const [dateFilter, setDateFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");

  useEffect(() => {
    fetchWorkspaceData().then((data) => {
      setWorkspace(data);
      setSchoolName(data.schoolSettings.school_name);
      setAddress(data.schoolSettings.address);
      setAcademicYear(data.schoolSettings.academic_year);
      setLogoUrl(data.schoolSettings.logo_url);
    });
  }, []);

  const actors = useMemo(
    () => Array.from(new Set((workspace?.activityLogs ?? []).map((l) => l.actor_name))),
    [workspace]
  );
  const actionTypes = useMemo(
    () => Array.from(new Set((workspace?.activityLogs ?? []).map((l) => l.action_type))),
    [workspace]
  );

  const filteredLogs = useMemo(() => {
    if (!workspace) return [];
    const q = searchQuery.trim().toLowerCase();
    return workspace.activityLogs.filter((log) => {
      if (dateFilter && !log.occurred_at.startsWith(dateFilter)) return false;
      if (actorFilter !== "all" && log.actor_name !== actorFilter) return false;
      if (actionFilter !== "all" && log.action_type !== actionFilter) return false;
      if (
        q &&
        !log.detail.toLowerCase().includes(q) &&
        !log.actor_name.toLowerCase().includes(q) &&
        !log.action_type.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace, dateFilter, actorFilter, actionFilter, searchQuery]);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat Setting &amp; Riwayat Aktivitas...
      </div>
    );
  }

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedSettings = {
      ...workspace.schoolSettings,
      school_name: schoolName.trim() || workspace.schoolSettings.school_name,
      address: address.trim(),
      academic_year: academicYear.trim() || "2026/2027",
      logo_url: logoUrl,
      updated_at: new Date().toISOString(),
    };

    if (workspace.source === "supabase") {
      try {
        const supabase = createClient();
        await supabase
          .from("school_settings")
          .update({
            school_name: updatedSettings.school_name,
            address: updatedSettings.address,
            academic_year: updatedSettings.academic_year,
            logo_url: updatedSettings.logo_url,
            updated_at: updatedSettings.updated_at,
          })
          .eq("id", updatedSettings.id);
      } catch {
        // fallback to local persistence
      }
    }

    const next = await appendActivityLog(
      { ...workspace, schoolSettings: updatedSettings },
      "Perubahan Setting",
      `Memperbarui Identitas Sekolah (${updatedSettings.school_name}, TP ${updatedSettings.academic_year})`,
      "school_settings",
      updatedSettings.id
    );
    setWorkspace(next);
    setSavedMsg("Identitas sekolah berhasil disimpan.");
    setTimeout(() => setSavedMsg(""), 3000);
  };

  const hasLogFilters = Boolean(dateFilter || actorFilter !== "all" || actionFilter !== "all");

  return (
    <div className="flex flex-col gap-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "identitas"}
            onClick={() => setTab("identitas")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer"
            style={{
              backgroundColor: tab === "identitas" ? "#112840" : "transparent",
              color: tab === "identitas" ? "#FFFFFF" : "var(--text-secondary)",
            }}
          >
            <Building2 className="h-3.5 w-3.5" />
            Identitas Sekolah
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "riwayat"}
            onClick={() => setTab("riwayat")}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer"
            style={{
              backgroundColor: tab === "riwayat" ? "#112840" : "transparent",
              color: tab === "riwayat" ? "#FFFFFF" : "var(--text-secondary)",
            }}
          >
            <History className="h-3.5 w-3.5" />
            Riwayat Aktivitas
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: tab === "riwayat" ? "rgba(255,255,255,0.2)" : "var(--bg-soft)",
              }}
            >
              {workspace.activityLogs.length}
            </span>
          </button>
        </div>
      </div>

      {/* F-104 IDENTITAS SEKOLAH */}
      {tab === "identitas" && (
        <div className="grid gap-5 lg:grid-cols-5">
          <form onSubmit={handleSaveSchool} className="surface-card space-y-4 p-6 lg:col-span-3">
            <div className="flex items-center gap-3 border-b pb-4" style={{ borderColor: "var(--divider)" }}>
              <div
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ backgroundColor: "#FBF1E3", color: "#8C5A1B" }}
              >
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Identitas Sekolah
                </h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Informasi ini otomatis dipakai di kepala dokumen jadwal, kartu QR, kisi-kisi, dan laporan.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Nama Sekolah
                </label>
                <input
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Tahun Pelajaran Aktif
                </label>
                <input
                  type="text"
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="2026/2027"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  URL Logo Sekolah (Opsional)
                </label>
                <input
                  type="text"
                  value={logoUrl ?? ""}
                  onChange={(e) => setLogoUrl(e.target.value || null)}
                  placeholder="https://.../logo.png"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Alamat Sekolah (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            {savedMsg && (
              <div
                className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                style={{ backgroundColor: "#E4F6F3", color: "#1A6B5F" }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {savedMsg}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                style={{ backgroundColor: "#D05151" }}
              >
                <Save className="h-3.5 w-3.5" />
                Simpan Identitas Sekolah
              </button>
            </div>
          </form>

          {/* Live Print Kop Preview */}
          <div className="surface-card flex flex-col justify-between p-6 lg:col-span-2">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Pratinjau Kop Dokumen Cetak
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                >
                  PDF / DOCX / Kartu QR
                </span>
              </div>

              <div
                className="rounded-xl border p-5"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
              >
                <div className="flex items-center gap-3.5 border-b-2 pb-3.5" style={{ borderColor: "#112840" }}>
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border text-xs font-extrabold"
                    style={{
                      backgroundColor: "#E1F5F5",
                      borderColor: "var(--border-subtle)",
                      color: "#112840",
                    }}
                  >
                    {logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logoUrl} alt="Logo Sekolah" className="h-full w-full object-cover" />
                    ) : (
                      "LOGO"
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
                      {schoolName || "Nama Sekolah"}
                    </div>
                    <div className="mt-0.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      {address || "Alamat sekolah belum diisi"}
                    </div>
                    <div className="mt-1 inline-block rounded bg-[#112840] px-2 py-0.5 text-[10px] font-bold text-white">
                      Tahun Pelajaran {academicYear || "2026/2027"}
                    </div>
                  </div>
                </div>
                <div className="mt-3 text-[11px]" style={{ color: "var(--text-muted)" }}>
                  Kop ini akan tampil di bagian atas Jadwal Ujian, Jadwal Mengawas, Kartu Peserta QR, dan Laporan PDF.
                </div>
              </div>
            </div>

            <div
              className="mt-4 rounded-xl p-3.5 text-xs"
              style={{ backgroundColor: "var(--bg-soft)", color: "var(--text-secondary)" }}
            >
              Terakhir diperbarui:{" "}
              <strong>{new Date(workspace.schoolSettings.updated_at).toLocaleString("id-ID")}</strong>
            </div>
          </div>
        </div>
      )}

      {/* F-105 RIWAYAT AKTIVITAS (READ-ONLY) */}
      {tab === "riwayat" && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter tanggal"
                className="rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <select
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
                aria-label="Filter pelaku"
                className="rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Pelaku</option>
                {actors.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                aria-label="Filter jenis aksi"
                className="rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Jenis Aksi</option>
                {actionTypes.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
              {hasLogFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("");
                    setActorFilter("all");
                    setActionFilter("all");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Filter
                </button>
              )}
            </div>

            <span className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
              {filteredLogs.length} aktivitas
            </span>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderBottom: "1px solid var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Waktu
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Pelaku
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Aksi
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                        Tidak ada riwayat aktivitas yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => {
                      const badge = getActionBadgeStyle(log.action_type);
                      return (
                        <tr
                          key={log.id}
                          className="border-t transition-colors hover:bg-black/[0.02]"
                          style={{ borderColor: "var(--divider)" }}
                        >
                          <td className="whitespace-nowrap px-4 py-3.5" style={{ color: "var(--text-muted)" }}>
                            {new Date(log.occurred_at).toLocaleString("id-ID")}
                          </td>
                          <td className="px-4 py-3.5 font-bold" style={{ color: "var(--text-primary)" }}>
                            {log.actor_name}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                              style={{ backgroundColor: badge.bg, color: badge.text }}
                            >
                              {log.action_type}
                            </span>
                          </td>
                          <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                            {log.detail}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
