"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, PanelLeftOpen, Search } from "lucide-react";
import type { GuruAccount, GuruMenuItem } from "@/lib/guru-data";
import { ThemeToggle } from "./ThemeToggle";

interface GuruHeaderProps {
  pathname: string;
  account: GuruAccount;
  activeMenu: GuruMenuItem;
  selectedSubject: string;
  onSubjectChange: (subject: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenMobileMenu: () => void;
}

export function GuruHeader({
  pathname,
  account,
  activeMenu,
  selectedSubject,
  onSubjectChange,
  searchQuery,
  onSearchChange,
  onOpenMobileMenu,
}: GuruHeaderProps) {
  const router = useRouter();
  const hasTwoSubjects = account.subjects.length > 1;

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

        {/* Pencarian */}
        <div className="relative hidden sm:flex items-center">
          <Search
            className="pointer-events-none absolute left-3.5 h-4 w-4"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              onSearchChange(e.target.value);
              if (pathname !== "/guru") router.push("/guru");
            }}
            placeholder="Cari paket soal..."
            className="control-input h-9 w-48 md:w-56 pl-9 pr-3 text-xs"
          />
        </div>

        <ThemeToggle compact />
      </div>
    </header>
  );
}
