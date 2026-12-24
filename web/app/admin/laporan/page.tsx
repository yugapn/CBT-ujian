"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAdminSearch } from "@/components/AdminShell";
import { exportReportExcel, exportSummaryAndViolationsPdf } from "@/lib/export-utils";
import { fetchWorkspaceData, type CbtWorkspaceData } from "@/lib/supabase/cbt-service";

type LaporanTab = "ringkasan" | "nilai" | "kehadiran" | "pelanggaran";

function getUnlockTint(status?: string): string {
  if (status === "Dibuka") return "tint-emerald";
  if (status === "Ditolak") return "tint-coral";
  if (status === "Menunggu") return "tint-amber";
  return "";
}

export default function LaporanPage() {
  const { searchQuery } = useAdminSearch();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [tab, setTab] = useState<LaporanTab>("ringkasan");
  const [sessionFilter, setSessionFilter] = useState<string>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [attendanceFilter, setAttendanceFilter] = useState<"all" | "hadir" | "tidak_hadir">("all");
  const [attendanceSearch, setAttendanceSearch] = useState<string>("");
  const [detailGroupKey, setDetailGroupKey] = useState<string | null>(null);
  const [detailSearch, setDetailSearch] = useState<string>("");

  useEffect(() => {
    fetchWorkspaceData().then((data) => {
      setWorkspace(data);
      const completedOrFirst =
        data.exams.find((e) => e.exam.status === "Selesai") ?? data.exams[0];
      if (completedOrFirst) setSelectedExamId(completedOrFirst.exam.id);
    });
  }, []);

  const bundle = useMemo(
    () => workspace?.exams.find((e) => e.exam.id === selectedExamId) ?? null,
    [workspace, selectedExamId]
  );

  const examAttempts = useMemo(
    () => (workspace ? workspace.attempts.filter((a) => a.exam_id === selectedExamId) : []),
    [workspace, selectedExamId]
  );

  const examViolations = useMemo(
    () => (workspace ? workspace.violations.filter((v) => v.exam_id === selectedExamId) : []),
    [workspace, selectedExamId]
  );

  const examUnlocks = useMemo(
    () => (workspace ? workspace.unlockRequests.filter((u) => u.exam_id === selectedExamId) : []),
    [workspace, selectedExamId]
  );

  // Group attempts by class + subject
  const nilaiGroups = useMemo(() => {
    if (!workspace) return [];
    const studentMap = new Map(workspace.students.map((s) => [s.id, s]));
    const classMap = new Map(workspace.classes.map((c) => [c.id, c]));
    const subjectMap = new Map(workspace.subjects.map((s) => [s.id, s]));
    const teacherMap = new Map(workspace.teachers.map((t) => [t.id, t]));

    const map = new Map<
      string,
      {
        key: string;
        className: string;
        subjectName: string;
        teacherName: string;
        isPublished: boolean;
        items: typeof examAttempts;
      }
    >();

    for (const att of examAttempts) {
      const st = studentMap.get(att.student_id);
      const cls = st ? classMap.get(st.class_id) : undefined;
      const subj = subjectMap.get(att.subject_id);
      const tch = att.teacher_id ? teacherMap.get(att.teacher_id) : undefined;
      const key = `${cls?.id ?? "none"}:${att.subject_id}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          className: cls?.name ?? "-",
          subjectName: subj ? `${subj.short_name} — ${subj.name}` : "-",
          teacherName: tch?.full_name ?? "-",
          isPublished: att.is_published,
          items: [],
        });
      }
      map.get(key)!.items.push(att);
    }

    const q = searchQuery.trim().toLowerCase();
    return Array.from(map.values()).filter(
      (g) =>
        !q ||
        g.className.toLowerCase().includes(q) ||
        g.subjectName.toLowerCase().includes(q) ||
        g.teacherName.toLowerCase().includes(q)
    );
  }, [workspace, examAttempts, searchQuery]);

  if (!workspace || !bundle) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat data laporan ujian...
      </div>
    );
  }

  const totalPeserta = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;
  const hadirCount = examAttempts.filter((a) => a.attendance_status !== "Belum masuk").length;
  const tidakHadirCount = Math.max(0, totalPeserta - hadirCount);
  const hadirPct = totalPeserta > 0 ? Math.round((hadirCount / totalPeserta) * 100) : 0;

  const selesaiNormal = examAttempts.filter(
    (a) => a.attendance_status === "Selesai" && a.verification_status === "Normal"
  ).length;
  const selesaiTanpaVerif = examAttempts.filter(
    (a) => a.attendance_status === "Selesai" && a.verification_status === "Tanpa verif"
  ).length;
  const selesaiVerifAdmin = examAttempts.filter(
    (a) => a.attendance_status === "Selesai" && a.verification_status === "Verif admin"
  ).length;
  const totalSelesai = selesaiNormal + selesaiTanpaVerif + selesaiVerifAdmin;

  const pernahTerkunci = new Set(
    examAttempts
      .filter((a) => a.violation_count >= bundle.exam.violation_limit)
      .map((a) => a.student_id)
  ).size;
  const dibukaCount = examUnlocks.filter((u) => u.status === "Dibuka").length;
  const ditolakCount = examUnlocks.filter((u) => u.status === "Ditolak").length;

  const filteredAttendance = examAttempts.filter((a) => {
    if (sessionFilter !== "all" && a.session_id !== sessionFilter) return false;
    if (roomFilter !== "all" && a.room_id !== roomFilter) return false;
    const isHadir = a.attendance_status !== "Belum masuk";
    if (attendanceFilter === "hadir" && !isHadir) return false;
    if (attendanceFilter === "tidak_hadir" && isHadir) return false;
    const st = workspace.students.find((s) => s.id === a.student_id);
    const q = (attendanceSearch || searchQuery).trim().toLowerCase();
    return (
      !q ||
      (st?.full_name.toLowerCase().includes(q) ?? false) ||
      (st?.nis.toLowerCase().includes(q) ?? false)
    );
  });

  // Group violations per student + subject
  const violationSummary = Array.from(
    examViolations.reduce((acc, v) => {
      const key = `${v.student_id}:${v.subject_id}`;
      if (!acc.has(key)) {
        acc.set(key, {
          key,
          studentId: v.student_id,
          subjectId: v.subject_id,
          types: new Set<string>(),
          count: 0,
        });
      }
      const entry = acc.get(key)!;
      entry.count += 1;
      entry.types.add(v.violation_type);
      return acc;
    }, new Map<string, { key: string; studentId: string; subjectId: string; types: Set<string>; count: number }>())
  ).map(([, v]) => v);

  const activeNilaiGroup = detailGroupKey
    ? nilaiGroups.find((g) => g.key === detailGroupKey) ?? null
    : null;

  const tabs: { id: LaporanTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: "ringkasan", label: "Ringkasan", icon: <BarChart3 className="h-3.5 w-3.5" /> },
    { id: "nilai", label: "Nilai", icon: <Award className="h-3.5 w-3.5" />, count: nilaiGroups.length },
    { id: "kehadiran", label: "Kehadiran", icon: <UserCheck className="h-3.5 w-3.5" />, count: examAttempts.length },
    { id: "pelanggaran", label: "Pelanggaran", icon: <ShieldAlert className="h-3.5 w-3.5" />, count: violationSummary.length },
  ];

  const hasAttendanceFilters =
    sessionFilter !== "all" ||
    roomFilter !== "all" ||
    attendanceFilter !== "all" ||
    attendanceSearch.trim().length > 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar: Segmented Tabs + Exam Selector + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex flex-wrap items-center gap-1 rounded-xl border p-1"
          style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          role="tablist"
          aria-label="Tab laporan ujian"
        >
          {tabs.map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTab(item.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition cursor-pointer"
                style={{
                  backgroundColor: isActive ? "var(--btn-primary-bg)" : "transparent",
                  color: isActive ? "var(--btn-primary-text)" : "var(--text-secondary)",
                }}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
                    style={{
                      backgroundColor: isActive
                        ? "color-mix(in srgb, currentColor 16%, transparent)"
                        : "var(--bg-soft)",
                    }}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedExamId}
            onChange={(e) => {
              setSelectedExamId(e.target.value);
              setSessionFilter("all");
              setRoomFilter("all");
              setAttendanceFilter("all");
              setAttendanceSearch("");
              setDetailGroupKey(null);
            }}
            aria-label="Pilih ujian"
            className="rounded-xl border px-3.5 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#81B4B5]"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          >
            {workspace.exams.map((b) => (
              <option key={b.exam.id} value={b.exam.id}>
                {b.exam.name} ({b.exam.status})
              </option>
            ))}
          </select>

          {(tab === "ringkasan" || tab === "pelanggaran") && (
            <button
              type="button"
              onClick={() =>
                exportSummaryAndViolationsPdf({
                  mode: tab,
                  bundle,
                  school: workspace.schoolSettings,
                  attempts: examAttempts,
                  violations: examViolations,
                  unlockRequests: examUnlocks,
                  students: workspace.students,
                  classes: workspace.classes,
                  subjects: workspace.subjects,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "#D05151" }}
            >
              <Download className="h-3.5 w-3.5" />
              Unduh PDF
            </button>
          )}

          {(tab === "nilai" || tab === "kehadiran") && (
            <button
              type="button"
              onClick={() =>
                exportReportExcel({
                  mode: tab,
                  bundle,
                  school: workspace.schoolSettings,
                  attempts: examAttempts,
                  students: workspace.students,
                  classes: workspace.classes,
                  subjects: workspace.subjects,
                  rooms: workspace.rooms,
                  teachers: workspace.teachers,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
              style={{ backgroundColor: "#1A6B5F" }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Unduh Excel
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: RINGKASAN */}
      {tab === "ringkasan" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: "Total Peserta Terdaftar",
                value: `${totalPeserta}`,
                sub: `${new Set(bundle.roomAssignments.map((r) => r.room_id)).size} ruangan aktif`,
                icon: <Users className="h-5 w-5" />,
                bgClass: "kpi-navy",
              },
              {
                label: "Hadir / Tidak Hadir",
                value: `${hadirCount} / ${tidakHadirCount}`,
                sub: `${hadirPct}% tingkat kehadiran`,
                icon: <UserCheck className="h-5 w-5" />,
                bgClass: "kpi-emerald",
              },
              {
                label: "Selesai Normal",
                value: `${selesaiNormal}`,
                sub: `Dari ${totalSelesai} pengerjaan selesai`,
                icon: <CheckCircle2 className="h-5 w-5" />,
                bgClass: "kpi-teal",
              },
              {
                label: "Tanpa Verif / Verif Admin",
                value: `${selesaiTanpaVerif} / ${selesaiVerifAdmin}`,
                sub: "Pengerjaan selesai non-reguler",
                icon: <ClipboardCheck className="h-5 w-5" />,
                bgClass: "kpi-amber",
              },
              {
                label: "Pernah Terkunci",
                value: `${pernahTerkunci} siswa`,
                sub: `${examViolations.length} total pelanggaran tercatat`,
                icon: <AlertTriangle className="h-5 w-5" />,
                bgClass: "kpi-coral",
              },
              {
                label: "Buka Kunci (Dibuka / Ditolak)",
                value: `${dibukaCount} / ${ditolakCount}`,
                sub: `${examUnlocks.length} total permintaan`,
                icon: <Lock className="h-5 w-5" />,
                bgClass: "kpi-slate",
              },
            ].map((card) => (
              <div
                key={card.label}
                className={`kpi-card ${card.bgClass} flex items-start justify-between gap-3 p-5 transition-transform duration-150 hover:-translate-y-0.5`}
              >
                <svg
                  className="pointer-events-none absolute -right-4 -bottom-6 h-28 w-28 opacity-15"
                  viewBox="0 0 120 120"
                  aria-hidden="true"
                >
                  <circle cx="80" cy="80" r="46" fill="none" stroke="#FFFFFF" strokeWidth="10" />
                  <circle cx="80" cy="80" r="24" fill="none" stroke="#FFFFFF" strokeWidth="4" />
                </svg>

                <div className="relative z-10 min-w-0">
                  <div className="text-xs font-semibold text-white/85">
                    {card.label}
                  </div>
                  <div className="mt-1.5 text-3xl font-extrabold tabular-nums tracking-tight text-white">
                    {card.value}
                  </div>
                  <div className="mt-1.5 inline-flex rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white/95">
                    {card.sub}
                  </div>
                </div>
                <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white backdrop-blur-xs">
                  {card.icon}
                </div>
              </div>
            ))}
          </div>

          {/* Visual Distribution Summary */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="surface-card overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: "#5EC2B4" }} />
              <div className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Proporsi Kehadiran Peserta
                  </h3>
                  <span className="tint-emerald rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums">
                    {hadirPct}% Hadir
                  </span>
                </div>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-soft)" }}
                >
                  <div
                    className="h-full transition-all"
                    style={{ width: `${hadirPct}%`, backgroundColor: "#5EC2B4" }}
                  />
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${totalPeserta > 0 ? 100 - hadirPct : 0}%`,
                      backgroundColor: "#D05151",
                    }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#5EC2B4" }} />
                    Hadir: <strong className="tabular-nums">{hadirCount}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#D05151" }} />
                    Tidak hadir: <strong className="tabular-nums">{tidakHadirCount}</strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="h-1 w-full" style={{ backgroundColor: "#81B4B5" }} />
              <div className="p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    Verifikasi Penyelesaian Ujian
                  </h3>
                  <span className="tint-teal rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums">
                    {totalSelesai} selesai
                  </span>
                </div>
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--bg-soft)" }}
                >
                  <div
                    className="h-full"
                    style={{
                      width: `${totalSelesai > 0 ? (selesaiNormal / totalSelesai) * 100 : 0}%`,
                      backgroundColor: "#5EC2B4",
                    }}
                  />
                  <div
                    className="h-full"
                    style={{
                      width: `${totalSelesai > 0 ? (selesaiVerifAdmin / totalSelesai) * 100 : 0}%`,
                      backgroundColor: "#81B4B5",
                    }}
                  />
                  <div
                    className="h-full"
                    style={{
                      width: `${totalSelesai > 0 ? (selesaiTanpaVerif / totalSelesai) * 100 : 0}%`,
                      backgroundColor: "#DDA458",
                    }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#5EC2B4" }} />
                    Normal: <strong className="tabular-nums">{selesaiNormal}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#81B4B5" }} />
                    Verif admin: <strong className="tabular-nums">{selesaiVerifAdmin}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#DDA458" }} />
                    Tanpa verif: <strong className="tabular-nums">{selesaiTanpaVerif}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NILAI */}
      {tab === "nilai" && (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="thead-nilai">
                  <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider">
                    Kelas
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Mata Pelajaran
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Guru Pengampu
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Siswa
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Rata-rata
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Tertinggi / Terendah
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Status Nilai
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                {nilaiGroups.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                      Belum ada data nilai untuk ujian ini.
                    </td>
                  </tr>
                ) : (
                  nilaiGroups.map((g) => {
                    const scores = g.items.map((i) => i.score);
                    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
                    const max = Math.max(...scores);
                    const min = Math.min(...scores);
                    return (
                      <tr
                        key={g.key}
                        className="border-t transition-colors hover:bg-black/[0.02]"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="tint-teal inline-flex whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold">
                            {g.className}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-semibold" style={{ color: "var(--text-primary)" }}>
                          {g.subjectName}
                        </td>
                        <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                          {g.teacherName}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">{g.items.length}</td>
                        <td className="px-4 py-3.5 font-extrabold tabular-nums" style={{ color: "var(--text-primary)" }}>
                          {avg.toFixed(1)}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="tint-emerald rounded-md px-2 py-0.5 text-[11px] font-bold">
                              {max}
                            </span>
                            <span style={{ color: "var(--text-muted)" }}>/</span>
                            <span className="tint-coral rounded-md px-2 py-0.5 text-[11px] font-bold">
                              {min}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`${g.isPublished ? "tint-emerald" : "tint-amber"} inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold`}
                          >
                            {g.isPublished ? "Diumumkan" : "Ditahan"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailGroupKey(g.key)}
                            className="inline-flex whitespace-nowrap items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-80 cursor-pointer"
                            style={{
                              backgroundColor: "var(--bg-panel)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <Eye className="h-3 w-3" />
                            Lihat Siswa
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: KEHADIRAN */}
      {tab === "kehadiran" && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative flex min-w-[200px] flex-1 max-w-xs items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  value={attendanceSearch}
                  onChange={(e) => setAttendanceSearch(e.target.value)}
                  placeholder="Cari nama siswa..."
                  aria-label="Cari kehadiran siswa"
                  className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                aria-label="Filter ruangan"
                className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Ruangan</option>
                {workspace.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.code} — {r.name}
                  </option>
                ))}
              </select>
              <select
                value={attendanceFilter}
                onChange={(e) =>
                  setAttendanceFilter(e.target.value as "all" | "hadir" | "tidak_hadir")
                }
                aria-label="Filter status kehadiran"
                className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Kehadiran</option>
                <option value="hadir">Hadir</option>
                <option value="tidak_hadir">Tidak hadir</option>
              </select>
              {hasAttendanceFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionFilter("all");
                    setRoomFilter("all");
                    setAttendanceFilter("all");
                    setAttendanceSearch("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <span className="text-[11px] font-semibold tabular-nums" style={{ color: "var(--text-muted)" }}>
              {filteredAttendance.length} peserta
            </span>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="thead-kehadiran">
                    <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider">
                      Nama Siswa
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Kelas
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Ruangan
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Kehadiran
                    </th>
                    <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                      Jam Scan Masuk
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAttendance.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                        Tidak ada data kehadiran yang sesuai.
                      </td>
                    </tr>
                  ) : (
                    filteredAttendance.map((att) => {
                      const st = workspace.students.find((s) => s.id === att.student_id);
                      const cls = workspace.classes.find((c) => c.id === st?.class_id);
                      const rm = workspace.rooms.find((r) => r.id === att.room_id);
                      const hadir = att.attendance_status !== "Belum masuk";
                      return (
                        <tr
                          key={att.id}
                          className="border-t transition-colors hover:bg-black/[0.02]"
                          style={{ borderColor: "var(--divider)" }}
                        >
                          <td className="px-4 py-3.5 font-bold" style={{ color: "var(--text-primary)" }}>
                            {st?.full_name ?? "-"}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className="tint-teal inline-flex whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-semibold">
                              {cls?.name ?? "-"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                            {rm ? `${rm.code} (${rm.name})` : "-"}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`${hadir ? "tint-emerald" : "tint-coral"} inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold`}
                            >
                              {hadir ? "Hadir" : "Tidak hadir"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 tabular-nums" style={{ color: "var(--text-muted)" }}>
                            {att.entered_at ? new Date(att.entered_at).toLocaleTimeString("id-ID") : "-"}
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

      {/* TAB 4: PELANGGARAN */}
      {tab === "pelanggaran" && (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="thead-pelanggaran">
                  <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider">
                    Nama Siswa
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Kelas
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Mapel
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Jumlah
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Jenis Pelanggaran
                  </th>
                  <th scope="col" className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">
                    Hasil Buka Kunci
                  </th>
                </tr>
              </thead>
              <tbody>
                {violationSummary.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                      Tidak ada pelanggaran tercatat pada ujian ini.
                    </td>
                  </tr>
                ) : (
                  violationSummary.map((row) => {
                    const st = workspace.students.find((s) => s.id === row.studentId);
                    const cls = workspace.classes.find((c) => c.id === st?.class_id);
                    const subj = workspace.subjects.find((s) => s.id === row.subjectId);
                    const unlock = examUnlocks.find((u) => u.student_id === row.studentId);
                    const unlockTint = getUnlockTint(unlock?.status);
                    return (
                      <tr
                        key={row.key}
                        className="border-t transition-colors hover:bg-black/[0.02]"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <td className="px-4 py-3.5 font-bold" style={{ color: "var(--text-primary)" }}>
                          {st?.full_name ?? "-"}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span className="tint-teal inline-flex whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-semibold">
                            {cls?.name ?? "-"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-semibold" style={{ color: "var(--text-secondary)" }}>
                          {subj?.short_name ?? "-"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="tint-coral inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums">
                            {row.count}x
                          </span>
                        </td>
                        <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                          {Array.from(row.types).join(", ")}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`${unlockTint} inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold`}
                            style={
                              unlockTint
                                ? undefined
                                : { backgroundColor: "var(--bg-soft)", color: "var(--text-muted)" }
                            }
                          >
                            {unlock?.status ?? "Tidak meminta"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Detail Siswa per Baris Nilai */}
      {activeNilaiGroup && (() => {
        const scores = activeNilaiGroup.items.map((i) => i.score);
        const avg = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
        const max = scores.length > 0 ? Math.max(...scores) : 0;
        const min = scores.length > 0 ? Math.min(...scores) : 0;
        const dq = detailSearch.trim().toLowerCase();
        const modalItems = activeNilaiGroup.items.filter((att) => {
          if (!dq) return true;
          const st = workspace.students.find((s) => s.id === att.student_id);
          return (
            (st?.full_name.toLowerCase().includes(dq) ?? false) ||
            (st?.nis.toLowerCase().includes(dq) ?? false)
          );
        });
        const closeModal = () => {
          setDetailGroupKey(null);
          setDetailSearch("");
        };

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
            onClick={closeModal}
          >
            <div
              className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
              style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header tetap di atas */}
              <div
                className="flex items-start justify-between gap-3 border-b px-5 py-4 shrink-0"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--divider)" }}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tint-teal inline-flex whitespace-nowrap rounded-lg px-2.5 py-0.5 text-[11px] font-bold">
                      {activeNilaiGroup.className}
                    </span>
                    <span
                      className={`${activeNilaiGroup.isPublished ? "tint-emerald" : "tint-amber"} inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold`}
                    >
                      {activeNilaiGroup.isPublished ? "Diumumkan" : "Ditahan"}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                    {activeNilaiGroup.subjectName}
                  </h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    Guru pengampu: {activeNilaiGroup.teacherName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition hover:opacity-80 cursor-pointer"
                  aria-label="Tutup detail nilai"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Ringkasan & Pencarian tetap di atas */}
              <div
                className="flex flex-col gap-3 border-b px-5 py-3.5 shrink-0"
                style={{ borderColor: "var(--divider)" }}
              >
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl p-2.5 text-center" style={{ backgroundColor: "var(--bg-soft)" }}>
                    <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                      Siswa
                    </div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums" style={{ color: "var(--text-primary)" }}>
                      {activeNilaiGroup.items.length}
                    </div>
                  </div>
                  <div className="tint-teal rounded-xl p-2.5 text-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                      Rata-rata
                    </div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums">
                      {avg.toFixed(1)}
                    </div>
                  </div>
                  <div className="tint-emerald rounded-xl p-2.5 text-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                      Tertinggi
                    </div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums">
                      {max}
                    </div>
                  </div>
                  <div className="tint-coral rounded-xl p-2.5 text-center">
                    <div className="text-[10px] font-semibold uppercase tracking-wider opacity-80">
                      Terendah
                    </div>
                    <div className="mt-0.5 text-base font-extrabold tabular-nums">
                      {min}
                    </div>
                  </div>
                </div>

                <input
                  type="text"
                  value={detailSearch}
                  onChange={(e) => setDetailSearch(e.target.value)}
                  placeholder="Cari nama siswa atau NIS..."
                  className="w-full rounded-xl border px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              {/* Tabel scrollable dengan sticky header */}
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="thead-nilai">
                      <th className="w-12 px-4 py-3 text-[11px] font-bold uppercase tracking-wider">No</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">NIS</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">Nama Siswa</th>
                      <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider">Benar</th>
                      <th className="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modalItems.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                          Tidak ada siswa yang cocok dengan pencarian.
                        </td>
                      </tr>
                    ) : (
                      modalItems.map((att, idx) => {
                        const st = workspace.students.find((s) => s.id === att.student_id);
                        const scoreTint =
                          att.score >= 75
                            ? "tint-emerald"
                            : att.score >= 55
                              ? "tint-amber"
                              : "tint-coral";
                        return (
                          <tr
                            key={att.id}
                            className="border-t transition-colors hover:bg-black/[0.02]"
                            style={{ borderColor: "var(--divider)" }}
                          >
                            <td className="px-4 py-3 tabular-nums" style={{ color: "var(--text-muted)" }}>
                              {idx + 1}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 tabular-nums" style={{ color: "var(--text-muted)" }}>
                              {st?.nis ?? "-"}
                            </td>
                            <td className="px-4 py-3 font-bold" style={{ color: "var(--text-primary)" }}>
                              {st?.full_name ?? "-"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 tabular-nums" style={{ color: "var(--text-secondary)" }}>
                              {att.correct_count}/{att.total_questions}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <span className={`${scoreTint} inline-flex min-w-[40px] justify-center rounded-md px-2 py-0.5 text-[11px] font-extrabold tabular-nums`}>
                                {att.score}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Footer */}
              <div
                className="flex items-center justify-between border-t px-5 py-3 text-[11px] shrink-0"
                style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--divider)", color: "var(--text-muted)" }}
              >
                <span className="tabular-nums">
                  Menampilkan {modalItems.length} dari {activeNilaiGroup.items.length} siswa
                </span>
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border px-3.5 py-1.5 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
