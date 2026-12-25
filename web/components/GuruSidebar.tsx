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
  PanelLeftOpen,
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
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function GuruSidebar({
  account,
  activeMenu,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: GuruSidebarProps) {
  const router = useRouter();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const renderSidebarInner = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="relative z-10 flex h-full w-full flex-col py-5 px-3">
        {/* Header profil guru + tombol tutup/buka (transisi mulus tanpa blink) */}
        <div
          className="relative mb-5 shrink-0 transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ height: isCollapsed ? 86 : 44 }}
        >
          <div
            className="absolute top-0 flex items-center min-w-0 transition-[left,transform,gap] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              left: isCollapsed ? "50%" : "0px",
              transform: isCollapsed ? "translateX(-50%)" : "translateX(0px)",
              gap: isCollapsed ? 0 : 12,
            }}
          >
            <div
              title={
                isCollapsed
                  ? `${account.name} — ${account.roleLabel}`
                  : undefined
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#CFE8E9] bg-[#112840] text-xs font-extrabold text-[#E1F5F5]"
            >
              {account.initials}
            </div>
            <div
              className={`min-w-0 overflow-hidden transition-[max-width,opacity,transform] duration-200 ease-out ${
                isCollapsed
                  ? "max-w-0 opacity-0 -translate-x-2 pointer-events-none"
                  : "max-w-[130px] opacity-100 translate-x-0"
              }`}
            >
              <p className="truncate whitespace-nowrap text-sm font-bold text-white leading-tight">
                {account.name}
              </p>
              <span className="mt-1 inline-block whitespace-nowrap rounded-full bg-[#112840]/25 px-2 py-0.5 text-[10px] font-semibold text-white">
                {account.roleLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isMobile ? onCloseMobile() : onToggleCollapse())}
            title={
              isMobile
                ? "Tutup Menu"
                : isCollapsed
                  ? "Buka Sidebar"
                  : "Ciutkan Sidebar"
            }
            aria-label={
              isMobile
                ? "Tutup Menu"
                : isCollapsed
                  ? "Buka Sidebar"
                  : "Ciutkan Sidebar"
            }
            className="absolute flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 hover:text-white cursor-pointer transition-[left,top,right,transform,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              top: isCollapsed ? 50 : 4,
              left: isCollapsed ? "50%" : "calc(100% - 32px)",
              transform: isCollapsed ? "translateX(-50%)" : "translateX(0px)",
            }}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Daftar menu Guru */}
        <nav
          className="flex-1 flex flex-col gap-1.5 overflow-y-auto overflow-x-hidden no-scrollbar py-5 -mr-3 pr-3"
          aria-label="Menu Guru"
        >
          {GURU_MENUS.map((item) => {
            const isActive = activeMenu.key === item.key;
            return (
              <div key={item.key}>
                {item.dividerBefore && (
                  <div
                    className={`my-2 border-t border-white/20 transition-[margin] duration-300 ${
                      isCollapsed ? "mr-0" : "mr-1"
                    }`}
                  />
                )}
                <Link
                  href={item.href}
                  onClick={() => isMobile && onCloseMobile()}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  className={`guru-nav-link ${isActive ? "active" : ""}`}
                >
                  {isActive && !isMobile && !isCollapsed && (
                    <>
                      <span className="guru-notch-top" aria-hidden="true" />
                      <span className="guru-notch-bottom" aria-hidden="true" />
                    </>
                  )}
                  <MenuIcon menuKey={item.key} />
                  <span className="sidebar-label truncate">{item.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Footer Keluar */}
        <div className="pt-3 border-t border-white/20">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            title={isCollapsed ? "Keluar" : undefined}
            aria-label={isCollapsed ? "Keluar" : undefined}
            className="guru-nav-link !mr-0 w-full cursor-pointer"
            style={{
              backgroundColor: "rgba(208, 81, 81, 0.16)",
              color: "#FFE0E0",
              border: "1px solid rgba(208, 81, 81, 0.35)",
            }}
          >
            <LogOut className="nav-icon" style={{ color: "#FF9B9B" }} />
            <span className="sidebar-label font-semibold">Keluar</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Sidebar Desktop Guru */}
      <aside
        className={`guru-sidebar hidden lg:flex ${collapsed ? "is-collapsed" : ""}`}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[240px] h-full guru-sidebar">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      <LogoutConfirmModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={async () => {
          const supabase = createClient();
          await supabase.auth.signOut();
          try {
            window.sessionStorage.removeItem(GURU_STORAGE_KEY);
          } catch {
            // ignore
          }
          setLogoutOpen(false);
          onCloseMobile();
          router.replace("/login");
          router.refresh();
        }}
      />
    </>
  );
}
