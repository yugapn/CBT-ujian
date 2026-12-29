"use client";

import { useEffect, useState } from "react";
import {
  ChevronDown,
  Clock,
  PanelLeftOpen,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import type { GuruAccount, GuruMenuItem } from "@/lib/guru-data";
import { ThemeToggle } from "./ThemeToggle";

interface GuruHeaderProps {
  pathname: string;
  account: GuruAccount;
  activeMenu: GuruMenuItem;
  sidebarOpen: boolean;
  onShowSidebar: () => void;
  selectedSubject: string;
  onSubjectChange: (subject: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenMobileMenu: () => void;
  onRefreshData?: () => Promise<void> | void;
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
  sidebarOpen,
  onShowSidebar,
  selectedSubject,
  onSubjectChange,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
  onRefreshData,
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

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      if (onRefreshData) {
        await onRefreshData();
      } else {
        window.location.reload();
      }
    } finally {
      window.setTimeout(() => setRefreshing(false), 400);
    }
  };

  return (
    <header className="guru-header flex flex-wrap items-center justify-between gap-3 px-5 sm:px-8 py-4">
      <div className="flex items-center gap-3 min-w-0">
        {/* Tombol Show Sidebar Desktop saat tersembunyi */}
        {!sidebarOpen && (
          <button
            type="button"
            onClick={onShowSidebar}
            title="Tampilkan Sidebar"
            aria-label="Tampilkan Sidebar"
            className="hidden lg:flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}

        {/* Tombol Buka Drawer Mobile */}
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka Sidebar"
          className="flex lg:hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl border cursor-pointer"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>

        <div className="min-w-0">
          <h1
            className="truncate text-lg sm:text-xl font-extrabold tracking-tight"
            style={{ color: "var(--text-primary)" }}
          >
            {activeMenu.title}
          </h1>
          <p
            className="truncate text-xs font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            Guru / {activeMenu.title}
            {activeMenu.backlog ? ` • ${activeMenu.backlog}` : ""}
          </p>
        </div>
      </div>

      {/* Sisi Kanan Header: Mapel Guru (F-033), Search Bar, Jam Live, Refresh, ThemeToggle */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Dropdown / Chip Mapel Guru (F-033) */}
        {hasTwoSubjects ? (
          <div className="relative inline-flex items-center">
            <select
              value={selectedSubject}
              onChange={(e) => onSubjectChange(e.target.value)}
              aria-label="Pilih mata pelajaran aktif"
              className="appearance-none rounded-full border h-9 pl-3.5 pr-8 text-xs font-bold outline-none cursor-pointer transition-colors"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--accent-teal)",
                color: "var(--text-secondary)",
              }}
            >
              {account.subjects.map((sub) => (
                <option key={sub} value={sub}>
                  Mapel: {sub}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#81B4B5]"
              aria-hidden="true"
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

        {/* Search Bar Pill Kompak */}
        <div className="relative hidden md:flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#98A1A1]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari paket soal, siswa, jadwal..."
            aria-label="Pencarian"
            className="h-9 w-52 lg:w-64 rounded-full border pl-9 pr-8 text-xs outline-none transition-all focus:ring-2 focus:ring-[#81B4B5]/40"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 text-[#98A1A1] hover:text-[#D05151] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Jam Live WIB */}
        {clockLabel && (
          <div
            className="hidden xl:inline-flex items-center gap-1.5 rounded-full border px-3 h-9 text-xs font-semibold tabular-nums whitespace-nowrap"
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
          aria-label="Muat ulang data"
          title="Muat ulang data"
          className="icon-circle !w-9 !h-9 cursor-pointer"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
        </button>

        {/* Quick Switch Light/Dark Mode Bulat */}
        <ThemeToggle compact />
      </div>
    </header>
  );
}
