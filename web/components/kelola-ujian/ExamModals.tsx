"use client";

import { useState } from "react";
import { AlertTriangle, Download, Printer, RefreshCw, X } from "lucide-react";
import {
  buildScheduleMatrix,
  exportExamCardsPdf,
  exportExamScheduleDocx,
  exportExamSchedulePdf,
  exportProctorScheduleDocx,
  exportProctorSchedulePdf,
  exportRoomListPerClassDocx,
  exportRoomListPerClassPdf,
  SCHEDULE_CLASS_PALETTE,
} from "@/lib/export-utils";
import {
  detectAllocationIssues,
  generateQrToken,
  uid,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import type { ExamBundle } from "@/lib/types/cbt";

interface ModalBaseProps {
  title: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalShell({ title, maxWidthClass = "max-w-2xl", onClose, children }: ModalBaseProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        className={`max-h-[90vh] w-full ${maxWidthClass} overflow-y-auto rounded-2xl border p-6 shadow-2xl`}
        style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-black/5"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ExamDetailModal({
  bundle,
  workspace,
  onClose,
}: {
  bundle: ExamBundle;
  workspace: CbtWorkspaceData;
  onClose: () => void;
}) {
  const uniqueStudents = new Set(bundle.studentAssignments.map((s) => s.student_id)).size;
  const uniqueRooms = new Set(bundle.roomAssignments.map((r) => r.room_id)).size;
  const matrix = buildScheduleMatrix(bundle, workspace.classes, workspace.subjects);

  return (
    <ModalShell
      title={`Detail Ujian — ${bundle.exam.name}`}
      maxWidthClass="max-w-5xl"
      onClose={onClose}
    >
      <div className="space-y-5 text-xs">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border p-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div style={{ color: "var(--text-muted)" }}>Status</div>
            <div className="mt-1 font-bold">{bundle.exam.status}</div>
          </div>
          <div className="rounded-xl border p-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div style={{ color: "var(--text-muted)" }}>Rentang Tanggal</div>
            <div className="mt-1 font-bold">
              {bundle.exam.start_date} s.d. {bundle.exam.end_date}
            </div>
          </div>
          <div className="rounded-xl border p-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div style={{ color: "var(--text-muted)" }}>Siswa / Ruangan</div>
            <div className="mt-1 font-bold">
              {uniqueStudents} siswa / {uniqueRooms} ruang
            </div>
          </div>
          <div className="rounded-xl border p-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div style={{ color: "var(--text-muted)" }}>Batas Pelanggaran</div>
            <div className="mt-1 font-bold">{bundle.exam.violation_limit}x per mapel</div>
          </div>
        </div>

        {/* Matriks Jadwal Pelaksanaan (tampilan persis seperti jadwal cetak resmi) */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
              Jadwal Pelaksanaan (Pratinjau Cetak)
            </div>
            <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              Tahun Pelajaran {workspace.schoolSettings.academic_year}
            </span>
          </div>

          {matrix.rows.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-5 text-center text-xs"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
            >
              Belum ada jadwal mapel yang diisi pada ujian ini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-700/60">
              <table className="w-full border-collapse text-center text-[11px]">
                <thead>
                  <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap"
                    >
                      KELAS
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-2.5 py-2 font-extrabold whitespace-nowrap"
                    >
                      JAM KE-
                    </th>
                    <th
                      rowSpan={2}
                      className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap"
                    >
                      PUKUL
                    </th>
                    <th
                      colSpan={Math.max(1, matrix.dates.length)}
                      className="border border-slate-800 px-3 py-1.5 font-extrabold"
                    >
                      HARI / TANGGAL
                    </th>
                  </tr>
                  <tr style={{ backgroundColor: "#C5D4EC", color: "#111827" }}>
                    {matrix.dates.length === 0 ? (
                      <th className="border border-slate-800 px-3 py-1.5 font-bold">-</th>
                    ) : (
                      matrix.dates.map((d) => (
                        <th
                          key={d.iso}
                          className="min-w-[110px] border border-slate-800 px-2.5 py-1.5 leading-tight"
                        >
                          <div className="font-extrabold">{d.dayName}</div>
                          <div className="text-[10px] font-semibold">{d.shortDate}</div>
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {matrix.rows.map((row, rIdx) => {
                    const bg = `#${SCHEDULE_CLASS_PALETTE[row.colorIndex]?.bgHex ?? "FFFFFF"}`;
                    return (
                      <tr key={`${row.classId}-${row.periodNumber}-${rIdx}`} style={{ color: "#111827" }}>
                        {row.isFirstForClass && (
                          <td
                            rowSpan={row.classRowSpan}
                            className="border border-slate-800 px-3 py-2 font-extrabold whitespace-nowrap"
                            style={{ backgroundColor: bg }}
                          >
                            {row.className}
                          </td>
                        )}
                        <td
                          className="border border-slate-800 px-2 py-2 font-bold"
                          style={{ backgroundColor: bg }}
                        >
                          {row.periodNumber}
                        </td>
                        <td
                          className="border border-slate-800 px-2.5 py-2 font-semibold whitespace-nowrap tabular-nums"
                          style={{ backgroundColor: bg }}
                        >
                          {row.timeRange}
                        </td>
                        {matrix.dates.length === 0 ? (
                          <td className="border border-slate-800" style={{ backgroundColor: "#A6A6A6" }} />
                        ) : (
                          row.cells.map((val, cIdx) =>
                            val === null ? (
                              <td
                                key={cIdx}
                                className="border border-slate-800"
                                style={{ backgroundColor: "#A6A6A6" }}
                                aria-label="Tidak ada ujian"
                              />
                            ) : (
                              <td
                                key={cIdx}
                                className="border border-slate-800 px-2 py-2 font-extrabold leading-snug"
                                style={{ backgroundColor: bg }}
                              >
                                {val}
                              </td>
                            )
                          )
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
          >
            <div className="mb-2 font-bold" style={{ color: "var(--text-primary)" }}>
              Kelas Peserta
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set(bundle.sessions.flatMap((s) => s.class_ids))).length === 0 ? (
                <span style={{ color: "var(--text-muted)" }}>Belum ada kelas dipilih</span>
              ) : (
                Array.from(new Set(bundle.sessions.flatMap((s) => s.class_ids))).map((cid) => {
                  const cls = workspace.classes.find((c) => c.id === cid);
                  return (
                    <span
                      key={cid}
                      className="tint-teal rounded-lg px-2 py-0.5 text-[11px] font-bold"
                    >
                      {cls?.name ?? cid}
                    </span>
                  );
                })
              )}
            </div>
          </div>

          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
          >
            <div className="mb-2 font-bold" style={{ color: "var(--text-primary)" }}>
              Ruangan &amp; Pengawas
            </div>
            {bundle.roomAssignments.length === 0 ? (
              <span style={{ color: "var(--text-muted)" }}>Belum ada ruangan ditetapkan</span>
            ) : (
              <div className="space-y-1">
                {bundle.roomAssignments.map((ra) => {
                  const rm = workspace.rooms.find((r) => r.id === ra.room_id);
                  const tch = ra.proctor_teacher_id
                    ? workspace.teachers.find((t) => t.id === ra.proctor_teacher_id)
                    : undefined;
                  return (
                    <div key={ra.id} className="flex items-center justify-between gap-2">
                      <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                        {rm ? `${rm.code} — ${rm.name}` : ra.room_id}
                        {ra.session_date ? (
                          <span className="ml-1.5 font-normal text-[10px]" style={{ color: "var(--text-muted)" }}>
                            ({ra.session_date})
                          </span>
                        ) : null}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {tch?.full_name ?? "Belum ada pengawas"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>
    </ModalShell>
  );
}

/**
 * F-028, F-029, F-030: Unduh Dokumen Ujian
 */
export function ExamDocumentsModal({
  bundle,
  workspace,
  onClose,
}: {
  bundle: ExamBundle;
  workspace: CbtWorkspaceData;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const handleCardsPdf = async () => {
    setBusy(true);
    try {
      await exportExamCardsPdf(
        bundle,
        workspace.schoolSettings,
        bundle.cards,
        workspace.students,
        workspace.classes,
        "Semua-Siswa",
        workspace.rooms
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title={`Unduh Dokumen — ${bundle.exam.name}`} onClose={onClose}>
      <div className="space-y-4 text-xs">
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
          style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="text-sm font-bold">Jadwal Ujian Sekolah</div>
            <div style={{ color: "var(--text-muted)" }}>
              Tabel per kelas berisi jam ke-, pukul, hari/tanggal, dan singkatan mapel.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                exportExamSchedulePdf(
                  bundle,
                  workspace.schoolSettings,
                  workspace.classes,
                  workspace.subjects
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold"
              style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportExamScheduleDocx(
                  bundle,
                  workspace.schoolSettings,
                  workspace.classes,
                  workspace.subjects
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Download className="h-3.5 w-3.5" />
              DOCX
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
          style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="text-sm font-bold">Jadwal Mengawas Guru</div>
            <div style={{ color: "var(--text-muted)" }}>
              Tabel matriks ruangan &amp; guru pengawas per hari.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                exportProctorSchedulePdf(
                  bundle,
                  workspace.schoolSettings,
                  workspace.rooms,
                  workspace.teachers
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold"
              style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportProctorScheduleDocx(
                  bundle,
                  workspace.schoolSettings,
                  workspace.rooms,
                  workspace.teachers
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Download className="h-3.5 w-3.5" />
              DOCX
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
          style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="text-sm font-bold">Ruangan Selama Ujian</div>
            <div style={{ color: "var(--text-muted)" }}>
              Daftar per kelas (1 halaman per kelas) berisi No, Nama Siswa, dan Ruangan.
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                exportRoomListPerClassPdf(
                  bundle,
                  workspace.schoolSettings,
                  workspace.students,
                  workspace.classes,
                  workspace.rooms
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold"
              style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
            >
              <Download className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() =>
                exportRoomListPerClassDocx(
                  bundle,
                  workspace.schoolSettings,
                  workspace.students,
                  workspace.classes,
                  workspace.rooms
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Download className="h-3.5 w-3.5" />
              DOCX
            </button>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
          style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
        >
          <div>
            <div className="text-sm font-bold">Kartu Ujian QR Semua Siswa</div>
            <div style={{ color: "var(--text-muted)" }}>
              PDF beberapa kartu per halaman, urut per kelas, berisi token QR acak (tanpa data pribadi di QR).
            </div>
          </div>
          <button
            type="button"
            onClick={handleCardsPdf}
            disabled={busy || bundle.cards.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold disabled:opacity-50"
            style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
          >
            <Printer className="h-3.5 w-3.5" />
            {busy ? "Membuat PDF..." : `Unduh PDF (${bundle.cards.filter((c) => c.is_active).length} Kartu)`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/**
 * F-031: Cetak Ulang Kartu Satu Siswa (QR lama mati, siswa lain tidak terpengaruh)
 */
export function ReprintCardModal({
  bundle,
  workspace,
  onReprint,
  onClose,
}: {
  bundle: ExamBundle;
  workspace: CbtWorkspaceData;
  onReprint: (studentId: string) => Promise<void>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const participatingIds = Array.from(new Set(bundle.studentAssignments.map((s) => s.student_id)));
  const candidates = workspace.students.filter(
    (s) =>
      participatingIds.includes(s.id) &&
      (s.full_name.toLowerCase().includes(query.toLowerCase()) ||
        s.nis.toLowerCase().includes(query.toLowerCase()))
  );

  return (
    <ModalShell title={`Cetak Ulang Kartu Siswa — ${bundle.exam.name}`} onClose={onClose}>
      <div className="space-y-3 text-xs">
        <p style={{ color: "var(--text-muted)" }}>
          Mencetak ulang kartu akan menonaktifkan token QR lama milik siswa tersebut saja dan menerbitkan PDF kartu baru.
        </p>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama atau NIS siswa..."
          className="w-full rounded-xl border px-3 py-2 text-xs"
          style={{
            backgroundColor: "var(--bg-panel)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {candidates.map((st) => {
            const cls = workspace.classes.find((c) => c.id === st.class_id);
            const activeCard = bundle.cards.find((c) => c.student_id === st.id && c.is_active);
            return (
              <div
                key={st.id}
                className="flex items-center justify-between rounded-xl border p-3"
                style={{ backgroundColor: "var(--bg-soft)", borderColor: "var(--border-subtle)" }}
              >
                <div>
                  <div className="font-bold">{st.full_name}</div>
                  <div style={{ color: "var(--text-muted)" }}>
                    NIS {st.nis} • {cls?.name ?? "-"} • Cetak ulang: {activeCard?.reprint_count ?? 0}x
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === st.id}
                  onClick={async () => {
                    setBusyId(st.id);
                    try {
                      await onReprint(st.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-semibold"
                  style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {busyId === st.id ? "Memproses..." : "Cetak Ulang PDF"}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ModalShell>
  );
}

/**
 * F-032: Edit Pembagian Sebelum Mulai (hanya saat status Siap)
 */
export function EditAllocationModal({
  bundle,
  workspace,
  onSave,
  onClose,
}: {
  bundle: ExamBundle;
  workspace: CbtWorkspaceData;
  onSave: (next: ExamBundle) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ExamBundle>(bundle);
  const issues = detectAllocationIssues(
    draft,
    workspace.students,
    workspace.rooms,
    workspace.teachers
  );

  return (
    <ModalShell title={`Edit Pembagian — ${bundle.exam.name}`} onClose={onClose}>
      <div className="space-y-4 text-xs">
        <p style={{ color: "var(--text-muted)" }}>
          Perubahan kecil (ganti pengawas atau pindah ruangan siswa) dapat dilakukan sebelum ujian dimulai.
        </p>

        {issues.length > 0 && (
          <div
            className="tint-coral rounded-xl border p-3"
            style={{ borderColor: "rgba(208, 81, 81, 0.55)" }}
          >
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Ditemukan {issues.length} masalah pembagian
            </div>
            <ul className="list-disc space-y-0.5 pl-4">
              {issues.map((iss, idx) => (
                <li key={idx}>{iss.message}</li>
              ))}
            </ul>
          </div>
        )}

        {draft.sessions.map((ses) => {
          const rooms = draft.roomAssignments.filter((r) => r.session_id === ses.id);
          const students = draft.studentAssignments.filter((s) => s.session_id === ses.id);
          return (
            <div key={ses.id} className="space-y-2 rounded-xl border p-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="font-bold">
                {ses.name} ({ses.session_date})
              </div>
              {rooms.map((ra) => {
                const rm = workspace.rooms.find((r) => r.id === ra.room_id);
                return (
                  <div
                    key={ra.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg p-2"
                    style={{ backgroundColor: "var(--bg-soft)" }}
                  >
                    <span className="font-semibold">
                      {rm?.code} — {rm?.name}
                      {ra.session_date ? (
                        <span className="ml-1.5 font-normal" style={{ color: "var(--text-muted)" }}>
                          ({ra.session_date})
                        </span>
                      ) : null}
                    </span>
                    <select
                      value={ra.proctor_teacher_id ?? ""}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          roomAssignments: draft.roomAssignments.map((r) =>
                            r.id === ra.id ? { ...r, proctor_teacher_id: e.target.value || null } : r
                          ),
                        })
                      }
                      className="rounded border px-2 py-1"
                      style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
                    >
                      <option value="">— Pengawas —</option>
                      {workspace.teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}

              <div className="max-h-40 space-y-1 overflow-y-auto pt-1">
                {students.map((sa) => {
                  const st = workspace.students.find((s) => s.id === sa.student_id);
                  return (
                    <div key={sa.id} className="flex items-center justify-between px-2 py-1">
                      <span>{st?.full_name}</span>
                      <select
                        value={sa.room_id}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            studentAssignments: draft.studentAssignments.map((s) =>
                              s.id === sa.id ? { ...s, room_id: e.target.value } : s
                            ),
                          })
                        }
                        className="rounded border px-2 py-0.5"
                        style={{ backgroundColor: "var(--bg-panel)", borderColor: "var(--border-subtle)" }}
                      >
                        {Array.from(new Set(rooms.map((r) => r.room_id))).map((roomId) => {
                          const rm = workspace.rooms.find((x) => x.id === roomId);
                          return (
                            <option key={roomId} value={roomId}>
                              {rm?.code}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border px-4 py-2 font-semibold"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={issues.length > 0}
            onClick={() => onSave(draft)}
            className="rounded-xl px-4 py-2 font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: "var(--btn-primary-bg)", color: "var(--btn-primary-text)" }}
          >
            Simpan Perubahan Pembagian
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/**
 * Helper to duplicate an existing exam as a fresh Draf (F-015)
 */
export function cloneExamAsDraft(source: ExamBundle): ExamBundle {
  const newExamId = uid("exm");
  const sessionIdMap = new Map<string, string>();
  const slotIdMap = new Map<string, string>();

  const sessions = source.sessions.map((s) => {
    const newId = uid("ses");
    sessionIdMap.set(s.id, newId);
    return { ...s, id: newId, exam_id: newExamId };
  });

  const timeSlots = source.timeSlots.map((ts) => {
    const newId = uid("slt");
    slotIdMap.set(ts.id, newId);
    return {
      ...ts,
      id: newId,
      exam_id: newExamId,
      session_id: sessionIdMap.get(ts.session_id) ?? ts.session_id,
    };
  });

  const scheduleCells = source.scheduleCells.map((c) => ({
    ...c,
    id: uid("cel"),
    exam_id: newExamId,
    time_slot_id: slotIdMap.get(c.time_slot_id) ?? c.time_slot_id,
    question_package_id: null,
  }));

  const roomAssignments = source.roomAssignments.map((r) => ({
    ...r,
    id: uid("ra"),
    exam_id: newExamId,
    session_id: sessionIdMap.get(r.session_id) ?? r.session_id,
  }));

  const studentAssignments = source.studentAssignments.map((s) => ({
    ...s,
    id: uid("sa"),
    exam_id: newExamId,
    session_id: sessionIdMap.get(s.session_id) ?? s.session_id,
  }));

  return {
    exam: {
      ...source.exam,
      id: newExamId,
      name: `${source.exam.name} (Salinan)`,
      status: "Draf",
      locked_at: null,
      created_at: new Date().toISOString(),
    },
    sessions,
    timeSlots,
    scheduleCells,
    roomAssignments,
    studentAssignments,
    questionPackages: [],
    cards: [],
  };
}

export function createBlankExamBundle(): ExamBundle {
  const id = uid("exm");
  const today = new Date().toISOString().slice(0, 10);
  return {
    exam: {
      id,
      name: "Ujian Baru",
      start_date: today,
      end_date: today,
      status: "Draf",
      violation_limit: 3,
      locked_at: null,
      created_at: new Date().toISOString(),
    },
    sessions: [
      {
        id: uid("ses"),
        exam_id: id,
        name: "Sesi 1",
        session_date: today,
        start_time: "07:30",
        end_time: "11:30",
        sort_order: 1,
        class_ids: [],
        excluded_proctor_ids: [],
      },
    ],
    timeSlots: [],
    scheduleCells: [],
    roomAssignments: [],
    studentAssignments: [],
    questionPackages: [],
    cards: [],
  };
}

export function generateNewStudentCardToken() {
  return generateQrToken();
}
