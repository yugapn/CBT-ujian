"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Clock, PanelLeftOpen, RefreshCw } from "lucide-react";
import type { GuruAccount, GuruMenuItem } from "@/lib/guru-data";
import { ThemeToggle } from "./ThemeToggle";

interface GuruHeaderProps {
  pathname: string;
  account: GuruAccount;
  activeMenu: GuruMenuItem;
  selectedSubject: string;
  onSubjectChange: (subject: string) => void;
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

export function GuruHeader({
  account,
  activeMenu,
  selectedSubject,
  onSubjectChange,
  onOpenMobileMenu,
}: GuruHeaderProps) {
  const hasTwoSubjects = account.subjects.length > 1;
  const [clockLabel, setClockLabel] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);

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
            Guru / {activeMenu.title}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Dropdown / Chip Mapel Guru */}
        {hasTwoSubjects ? (
          <div className="relative inline-flex items-center">
            <select
              value={selectedSubject}
              onChange={(e) => onSubjectChange(e.target.value)}
              aria-label="Pilih mata pelajaran aktif"
              className="control-input appearance-none h-9 pl-3.5 pr-8 text-xs font-bold cursor-pointer"
            >
              {account.subjects.map((sub) => (
                <option key={sub} value={sub}>
                  Mapel: {sub}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5"
              style={{ color: "var(--text-muted)" }}
            />
          </div>
        ) : (
          <span
            className="inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            Mapel: {selectedSubject}
          </span>
        )}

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
      </div>
    </header>
  );
}
