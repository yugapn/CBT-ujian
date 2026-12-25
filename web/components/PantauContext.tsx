"use client";

import {
  createContext,
  useCallback,
  useContext,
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

export interface UnlockDecisionPayload {
  decision: "unlocked" | "rejected";
  kendala: string;
  note: string;
  addedMinutes: number;
}

interface PantauContextValue {
  participants: PantauParticipant[];
  unlockRequests: UnlockRequestItem[];
  reports: ProctorReportItem[];
  activityLogs: ActivityLogItem[];
  pendingUnlockCount: number;
  newReportCount: number;
  decideUnlock: (requestId: string, payload: UnlockDecisionPayload) => void;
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
  const [reports, setReports] = useState<ProctorReportItem[]>(
    INITIAL_PROCTOR_REPORTS,
  );
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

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
    (requestId: string, payload: UnlockDecisionPayload) => {
      const now = formatTimeNow();
      const minutes = Math.max(0, Math.round(payload.addedMinutes));
      const req = unlockRequests.find((r) => r.id === requestId);
      if (!req) return;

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
    },
    [unlockRequests, pushLog],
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
