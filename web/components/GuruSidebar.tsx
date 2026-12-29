"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Award,
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  UserCircle,
} from "lucide-react";
import {
  GURU_MENUS,
  GURU_STORAGE_KEY,
  type GuruAccount,
  type GuruMenuItem,
  type GuruMenuKey,
} from "@/lib/guru-data";
import { createClient } from "@/lib/supabase/client";
import { LogoutConfirmModal } from "./LogoutConfirmModal";
import { ThemeToggle } from "./ThemeToggle";

function MenuIcon({ menuKey }: { menuKey: GuruMenuKey }) {
  switch (menuKey) {
    case "dashboard":
      return <LayoutDashboard className="nav-icon" />;
    case "kelola-soal":
      return <BookOpen className="nav-icon" />;
    case "kisi-kisi":
      return <FileSpreadsheet className="nav-icon" />;
    case "kelola-nilai":
      return <Award className="nav-icon" />;
    case "jadwal-ujian":
      return <CalendarDays className="nav-icon" />;
    case "profile":
      return <UserCircle className="nav-icon" />;
  }
}

interface GuruSidebarProps {
  account: GuruAccount;
  activeMenu: GuruMenuItem;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function GuruSidebar({
  account,
  activeMenu,
  sidebarOpen,
  onToggleSidebar,
  mobileOpen,
  onCloseMobile,
}: GuruSidebarProps) {
  const router = useRouter();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const handleLogoutConfirm = async () => {
    try {
      window.sessionStorage.removeItem(GURU_STORAGE_KEY);
    } catch {
      // ignore
    }
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore in demo mode
    }
    setLogoutOpen(false);
    onCloseMobile();
    router.push("/login");
  };

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="flex h-full w-[244px] flex-col justify-between py-5 pl-4 pr-0 select-none">
      {/* BAGIAN ATAS SIDEBAR: Avatar + Indikator Aktif, Nama, Badge Peran, Tombol Hide */}
      <div className="pr-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-[#CFE8E9] bg-[#112840] text-xs font-extrabold text-[#E1F5F5] shadow-md">
                {account.initials}
              </div>
              <span
                className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#81B4B5] ring-2 ring-[#112840]"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-white leading-tight">
                {account.name}
              </p>
              <span className="mt-1 inline-block whitespace-nowrap rounded-full bg-[#112840]/25 px-2 py-0.5 text-[10px] font-bold text-white border border-white/15">
                {account.roleLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isMobile ? onCloseMobile() : onToggleSidebar())}
            title="Sembunyikan Sidebar"
            aria-label="Sembunyikan Sidebar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white/85 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* BAGIAN TENGAH: Navigasi Vertikal dengan Concave Notch */}
      <nav
        className="my-6 flex flex-1 flex-col gap-1.5 overflow-y-auto no-scrollbar py-5"
        aria-label="Menu Guru"
      >
        {GURU_MENUS.map((item) => {
          const isActive = activeMenu.key === item.key;
          return (
            <div key={item.key}>
              {item.dividerBefore && (
                <div className="my-2 mr-4 border-t border-white/20" />
              )}
              <Link
                href={item.href}
                onClick={() => isMobile && onCloseMobile()}
                className={`guru-nav-link ${isActive ? "active" : ""}`}
              >
                {isActive && !isMobile && (
                  <>
                    <span className="guru-notch-top" aria-hidden="true" />
                    <span className="guru-notch-bottom" aria-hidden="true" />
                  </>
                )}
                <MenuIcon menuKey={item.key} />
                <span className="truncate">{item.label}</span>
              </Link>
            </div>
          );
        })}
      </nav>

      {/* BAGIAN BAWAH SIDEBAR: Toggle Mode Kompak & Tombol Keluar */}
      <div className="pr-4 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
        <ThemeToggle compact />
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#D05151]/90 px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition-transform hover:scale-[1.03] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Desktop Guru (Hide/Show dengan transisi mulus sesuai referensi) */}
      <aside
        className={`guru-sidebar hidden lg:flex ${sidebarOpen ? "" : "is-hidden"}`}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#071522]/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[244px] h-full guru-sidebar shadow-2xl">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      <LogoutConfirmModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={handleLogoutConfirm}
      />
    </>
  );
}
