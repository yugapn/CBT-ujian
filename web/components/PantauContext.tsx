"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ADMIN_PROFILE } from "@/lib/admin-data";
import {
  INITIAL_PARTICIPANTS,
  INITIAL_PROCTOR_REPORTS,
  INITIAL_UNLOCK_REQUESTS,
  formatTimeNow,
  type ActivityLogItem,
  type PantauParticipant,
  type ProctorReportItem,
  type UnlockRequestItem,
} from "@/lib/pantau-data";
import { createClient } from "@/lib/supabase/client";

export interface UnlockDecisionPayload {
  decision: "unlocked" | "rejected";
  kendala: string;
  note: string;
  addedMinutes: number;
}

type DbKendala = "telepon_masuk" | "hp_bermasalah" | "keluar_sengaja" | "lainnya";

function fromDbKendala(val: string | null | undefined): string {
  switch (val) {
    case "telepon_masuk":
      return "Telepon masuk";
    case "hp_bermasalah":
      return "HP bermasalah";
    case "keluar_sengaja":
      return "Keluar aplikasi dengan sengaja";
    default:
      return "Lainnya";
  }
}

function toDbKendala(label: string): DbKendala {
  const lower = label.toLowerCase();
  if (lower.includes("telepon")) return "telepon_masuk";
  if (lower.includes("hp")) return "hp_bermasalah";
  if (lower.includes("sengaja") || lower.includes("keluar")) return "keluar_sengaja";
  return "lainnya";
}

function fromDbUnlockStatus(val: string | null | undefined): UnlockRequestItem["status"] {
  if (val === "dibuka") return "unlocked";
  if (val === "ditolak") return "rejected";
  return "pending";
}

function formatWibShort(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  })} WIB`;
}

interface PantauContextValue {
  participants: PantauParticipant[];
  unlockRequests: UnlockRequestItem[];
  unlockSource: "supabase" | "local";
  unlockLoading: boolean;
  unlockError: string | null;
  clearUnlockError: () => void;
  refreshUnlockRequests: () => Promise<void>;
  reports: ProctorReportItem[];
  activityLogs: ActivityLogItem[];
  pendingUnlockCount: number;
  newReportCount: number;
  decideUnlock: (requestId: string, payload: UnlockDecisionPayload) => Promise<boolean>;
  addTime: (participantId: string, minutes: number, reason: string) => void;
  resetSession: (participantId: string, reason: string) => void;
  markFinished: (participantId: string, reason: string) => void;
  decideVerification: (
    participantId: string,
    decision: "verif_admin" | "tanpa_verif",
    reason: string,
  ) => void;
  markReportHandled: (reportId: string) => void;
}

const PantauContext = createContext<PantauContextValue | null>(null);

export function PantauProvider({ children }: { children: ReactNode }) {
  const [participants, setParticipants] =
    useState<PantauParticipant[]>(INITIAL_PARTICIPANTS);
  const [unlockRequests, setUnlockRequests] = useState<UnlockRequestItem[]>(
    INITIAL_UNLOCK_REQUESTS,
  );
  const [unlockSource, setUnlockSource] = useState<"supabase" | "local">("local");
  const [unlockLoading, setUnlockLoading] = useState<boolean>(true);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [reports, setReports] = useState<ProctorReportItem[]>(
    INITIAL_PROCTOR_REPORTS,
  );
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  const clearUnlockError = useCallback(() => setUnlockError(null), []);

  const refreshUnlockRequests = useCallback(async () => {
    const supabase = createClient();
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setUnlockSource("local");
        setUnlockRequests(INITIAL_UNLOCK_REQUESTS);
        setUnlockLoading(false);
        return;
      }

      setUnlockSource("supabase");

      const { data: rows, error } = await supabase
        .from("permintaan_buka_kunci")
        .select(
          "id, pengerjaan_id, diminta_oleh, kendala, status, catatan, tambahan_menit, diminta_at, diputuskan_at",
        )
        .order("diminta_at", { ascending: false })
        .limit(50);

      if (error) {
        setUnlockError(error.message);
        setUnlockLoading(false);
        return;
      }

      if (!rows || rows.length === 0) {
        setUnlockRequests([]);
        setUnlockError(null);
        setUnlockLoading(false);
        return;
      }

      const pengerjaanIds = Array.from(
        new Set(rows.map((r) => r.pengerjaan_id).filter(Boolean) as string[]),
      );
      const guruIds = Array.from(
        new Set(rows.map((r) => r.diminta_oleh).filter(Boolean) as string[]),
      );

      const [pengerjaanRes, guruRes] = await Promise.all([
        pengerjaanIds.length > 0
          ? supabase
              .from("pengerjaan")
              .select("id, siswa_id, jadwal_id, jumlah_pelanggaran")
              .in("id", pengerjaanIds)
          : Promise.resolve({ data: [], error: null }),
        guruIds.length > 0
          ? supabase.from("guru").select("id, nama").in("id", guruIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const pengerjaanMap = new Map(
        (pengerjaanRes.data ?? []).map((p) => [p.id, p]),
      );
      const guruMap = new Map(
        (guruRes.data ?? []).map((g) => [g.id, g.nama as string]),
      );

      const siswaIds = Array.from(
        new Set(
          (pengerjaanRes.data ?? [])
            .map((p) => p.siswa_id)
            .filter(Boolean) as string[],
        ),
      );
      const jadwalIds = Array.from(
        new Set(
          (pengerjaanRes.data ?? [])
            .map((p) => p.jadwal_id)
            .filter(Boolean) as string[],
        ),
      );

      const [siswaRes, jadwalRes] = await Promise.all([
        siswaIds.length > 0
          ? supabase
              .from("siswa")
              .select("id, nama, kelas_id")
              .in("id", siswaIds)
          : Promise.resolve({ data: [], error: null }),
        jadwalIds.length > 0
          ? supabase
              .from("jadwal")
              .select("id, sesi_id")
              .in("id", jadwalIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const siswaMap = new Map((siswaRes.data ?? []).map((s) => [s.id, s]));
      const jadwalMap = new Map((jadwalRes.data ?? []).map((j) => [j.id, j]));

      const kelasIds = Array.from(
        new Set(
          (siswaRes.data ?? [])
            .map((s) => s.kelas_id)
            .filter(Boolean) as string[],
        ),
      );
      const sesiIds = Array.from(
        new Set(
          (jadwalRes.data ?? [])
            .map((j) => j.sesi_id)
            .filter(Boolean) as string[],
        ),
      );

      const [kelasRes, sesiRes, penempatanRes] = await Promise.all([
        kelasIds.length > 0
          ? supabase.from("kelas").select("id, nama").in("id", kelasIds)
          : Promise.resolve({ data: [], error: null }),
        sesiIds.length > 0
          ? supabase.from("sesi").select("id, ujian_id").in("id", sesiIds)
          : Promise.resolve({ data: [], error: null }),
        sesiIds.length > 0 && siswaIds.length > 0
          ? supabase
              .from("penempatan")
              .select("sesi_id, siswa_id, ruangan_id")
              .in("sesi_id", sesiIds)
              .in("siswa_id", siswaIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const kelasMap = new Map(
        (kelasRes.data ?? []).map((k) => [k.id, k.nama as string]),
      );
      const sesiMap = new Map(
        (sesiRes.data ?? []).map((s) => [s.id, s.ujian_id as string]),
      );
      const penempatanMap = new Map(
        (penempatanRes.data ?? []).map((pt) => [
          `${pt.sesi_id}:${pt.siswa_id}`,
          pt.ruangan_id as string,
        ]),
      );

      const ruanganIds = Array.from(
        new Set(
          (penempatanRes.data ?? [])
            .map((pt) => pt.ruangan_id)
            .filter(Boolean) as string[],
        ),
      );
      const ruanganRes =
        ruanganIds.length > 0
          ? await supabase
              .from("ruangan")
              .select("id, kode, nama")
              .in("id", ruanganIds)
          : { data: [], error: null };
      const ruanganMap = new Map(
        (ruanganRes.data ?? []).map((r) => [
          r.id,
          (r.kode || r.nama || "-") as string,
        ]),
      );

      const mapped: UnlockRequestItem[] = rows.map((row) => {
        const p = pengerjaanMap.get(row.pengerjaan_id);
        const s = p ? siswaMap.get(p.siswa_id) : undefined;
        const j = p ? jadwalMap.get(p.jadwal_id) : undefined;
        const sesiId = j?.sesi_id as string | undefined;
        const ruanganId =
          sesiId && p ? penempatanMap.get(`${sesiId}:${p.siswa_id}`) : undefined;
        const status = fromDbUnlockStatus(row.status);
        const kendalaLabel = fromDbKendala(row.kendala);

        return {
          id: row.id as string,
          participantId: (row.pengerjaan_id as string) ?? "",
          examId: (sesiId && sesiMap.get(sesiId)) || "",
          name: (s?.nama as string) || "Siswa",
          className: (s?.kelas_id && kelasMap.get(s.kelas_id)) || "-",
          room: (ruanganId && ruanganMap.get(ruanganId)) || "-",
          proctor:
            (row.diminta_oleh && guruMap.get(row.diminta_oleh)) || "Pengawas",
          kendala: kendalaLabel,
          violationCount: Number(p?.jumlah_pelanggaran ?? 0),
          requestedAt: formatWibShort(row.diminta_at),
          status,
          decisionKendala: status !== "pending" ? kendalaLabel : undefined,
          decisionNote: (row.catatan as string) || undefined,
          addedMinutes: Number(row.tambahan_menit ?? 0),
          decidedAt: row.diputuskan_at
            ? formatWibShort(row.diputuskan_at)
            : undefined,
        };
      });

      setUnlockRequests(mapped);
      setUnlockError(null);
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : "Gagal memuat notifikasi.",
      );
    } finally {
      setUnlockLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUnlockRequests();

    const supabase = createClient();
    const channel = supabase
      .channel("admin-unlock-requests")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "permintaan_buka_kunci",
        },
        () => {
          void refreshUnlockRequests();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refreshUnlockRequests]);

  const pushLog = useCallback(
    (action: string, target: string, detail: string) => {
      setActivityLogs((prev) => [
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: formatTimeNow(),
          action,
          target,
          detail,
        },
        ...prev,
      ]);
    },
    [],
  );

  const decideUnlock = useCallback(
    async (requestId: string, payload: UnlockDecisionPayload): Promise<boolean> => {
      const now = formatTimeNow();
      const minutes = Math.max(0, Math.round(payload.addedMinutes));
      const req = unlockRequests.find((r) => r.id === requestId);
      if (!req) return false;

      if (unlockSource === "supabase") {
        setUnlockError(null);
        const supabase = createClient();
        const { error } = await supabase.rpc("putuskan_buka_kunci", {
          p_permintaan: requestId,
          p_buka: payload.decision === "unlocked",
          p_kendala: toDbKendala(payload.kendala),
          p_catatan: payload.note || null,
          p_tambahan_menit: payload.decision === "unlocked" ? minutes : 0,
        });
        if (error) {
          setUnlockError(error.message);
          return false;
        }
      }

      setUnlockRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: payload.decision,
                decisionKendala: payload.kendala,
                decisionNote: payload.note,
                addedMinutes: minutes,
                decidedAt: now,
              }
            : r,
        ),
      );

      setParticipants((prev) =>
        prev.map((p) => {
          if (p.id !== req.participantId) return p;
          return {
            ...p,
            status: payload.decision === "unlocked" ? "mengerjakan" : "terkunci",
            remainingMinutes:
              payload.decision === "unlocked"
                ? p.remainingMinutes + minutes
                : p.remainingMinutes,
            unlockHistory: [
              {
                id: `uh-${Date.now()}`,
                time: now,
                decision: payload.decision === "unlocked" ? "dibuka" : "ditolak",
                kendala: payload.kendala,
                note: payload.note || "-",
                addedMinutes: payload.decision === "unlocked" ? minutes : 0,
                adminName: ADMIN_PROFILE.name,
              },
              ...p.unlockHistory,
            ],
          };
        }),
      );

      pushLog(
        payload.decision === "unlocked" ? "Buka Kunci" : "Tolak Buka Kunci",
        req.name,
        `${payload.kendala}${minutes > 0 && payload.decision === "unlocked" ? ` (+${minutes} mnt)` : ""}${payload.note ? ` — ${payload.note}` : ""}`,
      );

      if (unlockSource === "supabase") {
        void refreshUnlockRequests();
      }
      return true;
    },
    [unlockRequests, unlockSource, pushLog, refreshUnlockRequests],
  );

  const addTime = useCallback(
    (participantId: string, minutes: number, reason: string) => {
      const safeMinutes = Math.max(1, Math.round(minutes));
      const target = participants.find((p) => p.id === participantId);
      if (!target) return;

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId
            ? { ...p, remainingMinutes: p.remainingMinutes + safeMinutes }
            : p,
        ),
      );
      pushLog("Tambah Waktu", target.name, `+${safeMinutes} menit — ${reason}`);
    },
    [participants, pushLog],
  );

  const resetSession = useCallback(
    (participantId: string, reason: string) => {
      const target = participants.find((p) => p.id === participantId);
      if (!target) return;

      // F-095: Reset sesi tidak membuka kunci jika status siswa Terkunci
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId ? { ...p, lastHeartbeatSec: 0 } : p,
        ),
      );
      pushLog(
        "Reset Sesi",
        target.name,
        `Ikatan HP dilepas (tidak membuka kunci) — ${reason}`,
      );
    },
    [participants, pushLog],
  );

  const markFinished = useCallback(
    (participantId: string, reason: string) => {
      const target = participants.find((p) => p.id === participantId);
      if (!target) return;

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId
            ? {
                ...p,
                status: "selesai",
                remainingMinutes: 0,
                verificationFlag: "verif_admin",
                verificationReason: reason,
              }
            : p,
        ),
      );
      pushLog(
        "Tandai Selesai",
        target.name,
        `Difinalkan dengan tanda Verif admin — ${reason}`,
      );
    },
    [participants, pushLog],
  );

  const decideVerification = useCallback(
    (
      participantId: string,
      decision: "verif_admin" | "tanpa_verif",
      reason: string,
    ) => {
      const target = participants.find((p) => p.id === participantId);
      if (!target) return;

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId
            ? {
                ...p,
                verificationFlag: decision,
                verificationReason: reason,
              }
            : p,
        ),
      );
      pushLog(
        "Putuskan Status",
        target.name,
        `${decision === "verif_admin" ? "Verif admin" : "Tetap Tanpa verif"} — ${reason}`,
      );
    },
    [participants, pushLog],
  );

  const markReportHandled = useCallback(
    (reportId: string) => {
      const now = formatTimeNow();
      const target = reports.find((r) => r.id === reportId);
      if (!target) return;

      setReports((prev) =>
        prev.map((r) =>
          r.id === reportId ? { ...r, status: "ditangani", handledAt: now } : r,
        ),
      );
      pushLog(
        "Laporan Ditangani",
        `${target.room} (${target.proctor})`,
        target.studentName ?? "Laporan umum ruangan",
      );
    },
    [reports, pushLog],
  );

  const pendingUnlockCount = unlockRequests.filter(
    (r) => r.status === "pending",
  ).length;
  const newReportCount = reports.filter((r) => r.status === "baru").length;

  return (
    <PantauContext.Provider
      value={{
        participants,
        unlockRequests,
        unlockSource,
        unlockLoading,
        unlockError,
        clearUnlockError,
        refreshUnlockRequests,
        reports,
        activityLogs,
        pendingUnlockCount,
        newReportCount,
        decideUnlock,
        addTime,
        resetSession,
        markFinished,
        decideVerification,
        markReportHandled,
      }}
    >
      {children}
    </PantauContext.Provider>
  );
}

export function usePantau() {
  const ctx = useContext(PantauContext);
  if (!ctx) {
    throw new Error("usePantau must be used inside PantauProvider");
  }
  return ctx;
}
