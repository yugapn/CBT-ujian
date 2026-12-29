"use client";

import Link from "next/link";
import { Bell, Check, Clock, PanelLeftOpen, RefreshCw, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type AdminMenuItem } from "@/lib/admin-data";
import { usePantau } from "./PantauContext";
import { ThemeToggle } from "./ThemeToggle";

interface AdminHeaderProps {
  pathname: string;
  activeMenu: AdminMenuItem;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onOpenMobileMenu: () => void;
}

function formatLiveClockId(d: Date): string {
  const datePart = d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timePart = d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${datePart} • ${timePart} WIB`;
}

export function AdminHeader({
  activeMenu,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  const {
    unlockRequests,
    unlockSource,
    unlockLoading,
    unlockError,
    clearUnlockError,
    pendingUnlockCount,
    decideUnlock,
  } = usePantau();
  const [notifOpen, setNotifOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clockLabel, setClockLabel] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const pendingCount = pendingUnlockCount;

  useEffect(() => {
    const updateClock = () => setClockLabel(formatLiveClockId(new Date()));
    updateClock();
    const timer = window.setInterval(updateClock, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    window.location.reload();
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const resolveUnlock = async (id: string, status: "unlocked" | "rejected") => {
    const req = unlockRequests.find((r) => r.id === id);
    setBusyId(id);
    try {
      await decideUnlock(id, {
        decision: status,
        kendala: req?.kendala ?? "Lainnya",
        note:
          status === "unlocked"
            ? "Dibuka cepat lewat lonceng notifikasi"
            : "Ditolak cepat lewat lonceng notifikasi",
        addedMinutes: 0,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <header className="admin-header px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka Menu"
          className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border cursor-pointer"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <h1
            className="truncate text-xl font-extrabold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            {activeMenu.title}
          </h1>
          <p
            className="truncate text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            Admin / {activeMenu.title}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Jam & Tanggal Live (WIB) */}
        {clockLabel && (
          <div
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 h-9 text-xs font-semibold tabular-nums whitespace-nowrap"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
            aria-label="Waktu saat ini"
          >
            <Clock className="h-3.5 w-3.5 text-[#81B4B5]" aria-hidden="true" />
            <span>{clockLabel}</span>
          </div>
        )}

        {/* Tombol Refresh */}
        <button
          type="button"
          onClick={handleRefresh}
          aria-label="Muat ulang halaman"
          title="Muat ulang data"
          className="icon-circle cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        <ThemeToggle compact />

        {/* Lonceng Notifikasi Buka Kunci */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifikasi Permintaan Buka Kunci"
            className="relative icon-circle"
          >
            <Bell className="h-4 w-4" />
            {pendingCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#D05151] px-1 text-[10px] font-bold text-white tabular">
                {pendingCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border p-4 shadow-xl z-40"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="flex items-center justify-between pb-2.5 border-b"
                style={{ borderColor: "var(--divider)" }}
              >
                <div className="flex items-center gap-2">
                  <p
                    className="text-xs font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Permintaan Buka Kunci
                  </p>
                  <span
                    className={`${unlockSource === "supabase" ? "tint-emerald" : "tint-amber"} rounded-full px-1.5 py-0.5 text-[9px] font-bold`}
                  >
                    {unlockSource === "supabase" ? "Live" : "Preview"}
                  </span>
                </div>
                <span className="tint-coral rounded-full px-2 py-0.5 text-[10px] font-bold">
                  {pendingCount} baru
                </span>
              </div>

              {unlockError && (
                <div className="tint-coral mt-2.5 flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold">
                  <span>{unlockError}</span>
                  <button
                    type="button"
                    onClick={clearUnlockError}
                    className="shrink-0 cursor-pointer underline"
                  >
                    Tutup
                  </button>
                </div>
              )}

              <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto">
                {unlockLoading ? (
                  <p
                    className="py-6 text-center text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Memuat notifikasi...
                  </p>
                ) : unlockRequests.length === 0 ? (
                  <p
                    className="py-6 text-center text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Belum ada permintaan buka kunci.
                  </p>
                ) : (
                  unlockRequests.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border p-3"
                      style={{
                        backgroundColor: "var(--bg-soft)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-bold truncate"
                          style={{ color: "var(--text-primary)" }}
                        >
                          {n.name} ({n.room})
                        </span>
                        <span
                          className="text-[10px] shrink-0"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {n.requestedAt}
                        </span>
                      </div>
                      <p
                        className="mt-0.5 text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {n.className} • {n.kendala} • {n.violationCount}× pelanggaran
                      </p>
                      {n.status === "pending" ? (
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === n.id}
                            onClick={() => void resolveUnlock(n.id, "unlocked")}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#81B4B5] py-1.5 text-[11px] font-bold text-[#112840] cursor-pointer hover:opacity-90 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />{" "}
                            {busyId === n.id ? "..." : "Buka Kunci"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === n.id}
                            onClick={() => void resolveUnlock(n.id, "rejected")}
                            className="tint-coral flex-1 inline-flex items-center justify-center gap-1 rounded-full py-1.5 text-[11px] font-bold cursor-pointer hover:bg-[#D05151] hover:text-white disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Tolak
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            n.status === "unlocked"
                              ? "tint-emerald"
                              : "tint-coral"
                          }`}
                        >
                          {n.status === "unlocked"
                            ? "Telah dibuka kuncinya"
                            : "Permintaan ditolak"}
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>

              <Link
                href="/admin/pantau-ujian"
                onClick={() => setNotifOpen(false)}
                className="mt-3 block w-full rounded-full border py-1.5 text-center text-[11px] font-bold transition hover:opacity-80"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Buka Panel Permintaan Lengkap
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
