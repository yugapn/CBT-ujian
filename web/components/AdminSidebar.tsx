"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Database,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MonitorCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  UserCircle,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ADMIN_MENUS,
  type AdminMenuItem,
  type AdminMenuKey,
} from "@/lib/admin-data";
import { createClient } from "@/lib/supabase/client";
import { LogoutConfirmModal } from "./LogoutConfirmModal";

function MenuIcon({ menuKey }: { menuKey: AdminMenuKey }) {
  switch (menuKey) {
    case "dashboard":
      return <LayoutDashboard className="nav-icon" />;
    case "master-data":
      return <Database className="nav-icon" />;
    case "kelola-ujian":
      return <ClipboardList className="nav-icon" />;
    case "pantau-ujian":
      return <MonitorCheck className="nav-icon" />;
    case "laporan":
      return <FileBarChart2 className="nav-icon" />;
    case "setting":
      return <Settings className="nav-icon" />;
    case "profile":
      return <UserCircle className="nav-icon" />;
  }
}

interface AdminSidebarProps {
  pathname: string;
  activeMenu: AdminMenuItem;
  profile: {
    name: string;
    initials: string;
    roleLabel: string;
  };
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AdminSidebar({
  pathname,
  activeMenu,
  profile,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: AdminSidebarProps) {
  const router = useRouter();
  const [isHovering, setIsHovering] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  const syncSlider = useCallback(() => {
    const nav = navRef.current;
    const slider = sliderRef.current;
    if (!nav || !slider) return;
    const activeEl = nav.querySelector<HTMLElement>(".nav-link.active");
    if (!activeEl) return;
    slider.style.setProperty("--slider-y", `${activeEl.offsetTop}px`);
    slider.style.height = `${activeEl.offsetHeight}px`;
  }, []);

  useEffect(() => {
    syncSlider();
    window.addEventListener("resize", syncSlider);
    return () => window.removeEventListener("resize", syncSlider);
  }, [pathname, collapsed, syncSlider]);

  const handleSidebarMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = sidebarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
    if (!isHovering) setIsHovering(true);
  };

  const renderSidebarInner = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="sidebar-inner">
        {/* Header profil admin + tombol tutup/buka (transisi mulus tanpa blink) */}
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
                  ? `${profile.name} — ${profile.roleLabel}`
                  : undefined
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#CFE8E9] bg-[#D05151] text-xs font-extrabold text-white"
            >
              {profile.initials}
            </div>
            <div
              className={`min-w-0 overflow-hidden transition-[max-width,opacity,transform] duration-200 ease-out ${
                isCollapsed
                  ? "max-w-0 opacity-0 -translate-x-2 pointer-events-none"
                  : "max-w-[130px] opacity-100 translate-x-0"
              }`}
            >
              <p className="truncate whitespace-nowrap text-sm font-bold text-white leading-tight">
                {profile.name}
              </p>
              <span className="mt-1 inline-block whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#CFE8E9]">
                {profile.roleLabel}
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
            className="absolute flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#CFE8E9] hover:bg-white/10 hover:text-white cursor-pointer transition-[left,top,right,transform,background-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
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

        {/* Daftar menu Admin */}
        <nav
          ref={isMobile ? undefined : navRef}
          className="sidebar-nav flex-1 overflow-y-auto overflow-x-hidden no-scrollbar"
          aria-label="Menu Admin"
        >
          {!isMobile && (
            <div ref={sliderRef} className="nav-slider" aria-hidden="true" />
          )}
          {ADMIN_MENUS.map((item) => {
            const isActive = activeMenu.key === item.key;
            return (
              <div key={item.key}>
                {item.dividerBefore && (
                  <div className="my-2.5 border-t border-[#81B4B5]/20" />
                )}
                <Link
                  href={item.href}
                  onClick={() => isMobile && onCloseMobile()}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  className={`nav-link ${isActive ? "active" : ""}`}
                  style={{ "--item-accent": item.accent } as CSSProperties}
                >
                  <MenuIcon menuKey={item.key} />
                  <span className="sidebar-label truncate">{item.label}</span>
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Footer Keluar */}
        <div className="pt-3 border-t border-[#81B4B5]/20">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            title={isCollapsed ? "Keluar" : undefined}
            aria-label={isCollapsed ? "Keluar" : undefined}
            className="nav-link cursor-pointer"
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
      {/* Sidebar Desktop */}
      <aside
        ref={sidebarRef}
        className={`admin-sidebar hidden lg:flex ${collapsed ? "is-collapsed" : ""} ${isHovering ? "is-hovering" : ""}`}
        onPointerMove={handleSidebarMove}
        onPointerLeave={() => setIsHovering(false)}
      >
        <div className="sidebar-spotlight" aria-hidden="true" />
        {renderSidebarInner(false)}
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#071522]/65"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[240px] h-full admin-sidebar">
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
          setLogoutOpen(false);
          onCloseMobile();
          router.replace("/login");
          router.refresh();
        }}
      />
    </>
  );
}
