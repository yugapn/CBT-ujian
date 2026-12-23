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
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAdminSearch } from "@/components/AdminShell";
import { exportReportExcel, exportSummaryAndViolationsPdf } from "@/lib/export-utils";
import { fetchWorkspaceData, type CbtWorkspaceData } from "@/lib/supabase/cbt-service";

type LaporanTab = "ringkasan" | "nilai" | "kehadiran" | "pelanggaran";

function getUnlockBadgeStyle(status?: string): { bg: string; text: string } {
  if (status === "Dibuka") return { bg: "#E4F6F3", text: "#1A6B5F" };
  if (status === "Ditolak") return { bg: "#FAE8E8", text: "#9E2A2B" };
  if (status === "Menunggu") return { bg: "#FBF1E3", text: "#8C5A1B" };
  return { bg: "var(--bg-soft)", text: "var(--text-muted)" };
}

export default function LaporanPage() {
  const { searchQuery } = useAdminSearch();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [selectedExamId, setSelectedExamId] = useState<string>("");
  const [tab, setTab] = useState<LaporanTab>("ringkasan");
  const [sessionFilter, setSessionFilter] = useState<string>("all");
  const [roomFilter, setRoomFilter] = useState<string>("all");
  const [detailGroupKey, setDetailGroupKey] = useState<string | null>(null);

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

  // F-100: Group attempts by class + subject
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
    const st = workspace.students.find((s) => s.id === a.student_id);
    const q = searchQuery.trim().toLowerCase();
    return !q || (st?.full_name.toLowerCase().includes(q) ?? false);
  });

  // Group violations per student + subject (F-102)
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

  const hasAttendanceFilters = sessionFilter !== "all" || roomFilter !== "all";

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
                  backgroundColor: isActive ? "#112840" : "transparent",
                  color: isActive ? "#FFFFFF" : "var(--text-secondary)",
                }}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.count === "number" && (
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[10px] font-bold"
                    style={{
                      backgroundColor: isActive ? "rgba(255,255,255,0.2)" : "var(--bg-soft)",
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

      {/* TAB 1: RINGKASAN (F-099) */}
      {tab === "ringkasan" && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: "Total Peserta Terdaftar",
                value: `${totalPeserta}`,
                sub: `${bundle.sessions.length} sesi ujian`,
                icon: <Users className="h-5 w-5" />,
                bg: "#E1F5F5",
                fg: "#1E4358",
              },
              {
                label: "Hadir / Tidak Hadir",
                value: `${hadirCount} / ${tidakHadirCount}`,
                sub: `${hadirPct}% tingkat kehadiran`,
                icon: <UserCheck className="h-5 w-5" />,
                bg: "#E4F6F3",
                fg: "#1A6B5F",
              },
              {
                label: "Selesai Normal",
                value: `${selesaiNormal}`,
                sub: `Dari ${totalSelesai} pengerjaan selesai`,
                icon: <CheckCircle2 className="h-5 w-5" />,
                bg: "#E4F6F3",
                fg: "#1A6B5F",
              },
              {
                label: "Tanpa Verif / Verif Admin",
                value: `${selesaiTanpaVerif} / ${selesaiVerifAdmin}`,
                sub: "Pengerjaan selesai non-reguler",
                icon: <ClipboardCheck className="h-5 w-5" />,
                bg: "#FBF1E3",
                fg: "#8C5A1B",
              },
              {
                label: "Pernah Terkunci",
                value: `${pernahTerkunci} siswa`,
                sub: `${examViolations.length} total pelanggaran tercatat`,
                icon: <AlertTriangle className="h-5 w-5" />,
                bg: "#FAE8E8",
                fg: "#D05151",
              },
              {
                label: "Buka Kunci (Dibuka / Ditolak)",
                value: `${dibukaCount} / ${ditolakCount}`,
                sub: `${examUnlocks.length} total permintaan`,
                icon: <Lock className="h-5 w-5" />,
                bg: "#CFE8E9",
                fg: "#112840",
              },
            ].map((card) => (
              <div key={card.label} className="surface-card flex items-start justify-between gap-3 p-5">
                <div className="min-w-0">
                  <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                    {card.label}
                  </div>
                  <div
                    className="mt-1.5 text-2xl font-extrabold tabular-nums tracking-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {card.value}
                  </div>
                  <div className="mt-1 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {card.sub}
                  </div>
                </div>
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: card.bg, color: card.fg }}
                >
                  {card.icon}
                </div>
              </div>
            ))}
          </div>

          {/* Visual Distribution Summary */}
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="surface-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Proporsi Kehadiran Peserta
                </h3>
                <span className="text-xs font-extrabold" style={{ color: "#1A6B5F" }}>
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
                  Hadir: <strong>{hadirCount}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#D05151" }} />
                  Tidak hadir: <strong>{tidakHadirCount}</strong>
                </span>
              </div>
            </div>

            <div className="surface-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Verifikasi Penyelesaian Ujian
                </h3>
                <span className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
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
                    backgroundColor: "#81B4B5",
                  }}
                />
                <div
                  className="h-full"
                  style={{
                    width: `${totalSelesai > 0 ? (selesaiVerifAdmin / totalSelesai) * 100 : 0}%`,
                    backgroundColor: "#112840",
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
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#81B4B5" }} />
                  Normal: <strong>{selesaiNormal}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#112840" }} />
                  Verif admin: <strong>{selesaiVerifAdmin}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "#DDA458" }} />
                  Tanpa verif: <strong>{selesaiTanpaVerif}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: NILAI (F-100) */}
      {tab === "nilai" && (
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
                    <td colSpan={8} className="px-4 py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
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
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold"
                            style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                          >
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
                          <span className="font-semibold text-[#1A6B5F]">{max}</span>
                          <span className="mx-1" style={{ color: "var(--text-muted)" }}>/</span>
                          <span className="font-semibold text-[#D05151]">{min}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: g.isPublished ? "#E4F6F3" : "#FBF1E3",
                              color: g.isPublished ? "#1A6B5F" : "#8C5A1B",
                            }}
                          >
                            {g.isPublished ? "Diumumkan" : "Ditahan"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => setDetailGroupKey(g.key)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition hover:opacity-80 cursor-pointer"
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

      {/* TAB 3: KEHADIRAN (F-101) */}
      {tab === "kehadiran" && (
        <div className="space-y-4">
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={sessionFilter}
                onChange={(e) => setSessionFilter(e.target.value)}
                aria-label="Filter sesi"
                className="rounded-xl border px-3 py-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Sesi</option>
                {bundle.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                aria-label="Filter ruangan"
                className="rounded-xl border px-3 py-2 text-xs"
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
              {hasAttendanceFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSessionFilter("all");
                    setRoomFilter("all");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer"
                  style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
            <span className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
              Menampilkan {filteredAttendance.length} peserta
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
                      <td colSpan={5} className="px-4 py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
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
                          <td className="px-4 py-3.5">
                            <span
                              className="inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold"
                              style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                            >
                              {cls?.name ?? "-"}
                            </span>
                          </td>
                          <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                            {rm ? `${rm.code} (${rm.name})` : "-"}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                              style={{
                                backgroundColor: hadir ? "#E4F6F3" : "#FAE8E8",
                                color: hadir ? "#1A6B5F" : "#9E2A2B",
                              }}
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

      {/* TAB 4: PELANGGARAN (F-102) */}
      {tab === "pelanggaran" && (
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
                    <td colSpan={6} className="px-4 py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                      Tidak ada pelanggaran tercatat pada ujian ini.
                    </td>
                  </tr>
                ) : (
                  violationSummary.map((row) => {
                    const st = workspace.students.find((s) => s.id === row.studentId);
                    const cls = workspace.classes.find((c) => c.id === st?.class_id);
                    const subj = workspace.subjects.find((s) => s.id === row.subjectId);
                    const unlock = examUnlocks.find((u) => u.student_id === row.studentId);
                    const unlockStyle = getUnlockBadgeStyle(unlock?.status);
                    return (
                      <tr
                        key={row.key}
                        className="border-t transition-colors hover:bg-black/[0.02]"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <td className="px-4 py-3.5 font-bold" style={{ color: "var(--text-primary)" }}>
                          {st?.full_name ?? "-"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex rounded-lg px-2 py-0.5 text-[11px] font-semibold"
                            style={{ backgroundColor: "#E1F5F5", color: "#1E4358" }}
                          >
                            {cls?.name ?? "-"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-semibold" style={{ color: "var(--text-secondary)" }}>
                          {subj?.short_name ?? "-"}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums"
                            style={{ backgroundColor: "#FAE8E8", color: "#D05151" }}
                          >
                            {row.count}x
                          </span>
                        </td>
                        <td className="px-4 py-3.5" style={{ color: "var(--text-secondary)" }}>
                          {Array.from(row.types).join(", ")}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className="inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: unlockStyle.bg, color: unlockStyle.text }}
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

      {/* Modal Detail Siswa per Baris Nilai (F-100) */}
      {activeNilaiGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 shadow-2xl"
            style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          >
            <div className="mb-4 flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--divider)" }}>
              <div>
                <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  Nilai {activeNilaiGroup.className} — {activeNilaiGroup.subjectName}
                </h3>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Guru: {activeNilaiGroup.teacherName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailGroupKey(null)}
                className="rounded-lg p-1.5 hover:bg-black/5 cursor-pointer"
                aria-label="Tutup detail nilai"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl border" style={{ borderColor: "var(--border-subtle)" }}>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr style={{ backgroundColor: "var(--bg-soft)", color: "var(--text-secondary)" }}>
                    <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider">Nama Siswa</th>
                    <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider">Benar</th>
                    <th className="px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {activeNilaiGroup.items.map((att) => {
                    const st = workspace.students.find((s) => s.id === att.student_id);
                    return (
                      <tr key={att.id} className="border-t" style={{ borderColor: "var(--divider)" }}>
                        <td className="px-3.5 py-2.5 font-semibold" style={{ color: "var(--text-primary)" }}>
                          {st?.full_name ?? "-"}
                        </td>
                        <td className="px-3.5 py-2.5 tabular-nums">
                          {att.correct_count}/{att.total_questions}
                        </td>
                        <td className="px-3.5 py-2.5 font-extrabold tabular-nums" style={{ color: "#1A6B5F" }}>
                          {att.score}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
