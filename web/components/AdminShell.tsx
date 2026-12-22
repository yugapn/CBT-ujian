"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Check,
  ClipboardList,
  Database,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  MonitorCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  UserCircle,
  XCircle,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ADMIN_MENUS,
  ADMIN_PROFILE,
  INITIAL_UNLOCK_NOTIFS,
  type AdminMenuKey,
  type UnlockNotification,
} from "@/lib/admin-data";
import { ThemeToggle } from "./ThemeToggle";

const AdminSearchContext = createContext<{
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}>({
  searchQuery: "",
  setSearchQuery: () => {},
});

export function useAdminSearch() {
  return useContext(AdminSearchContext);
}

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

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<UnlockNotification[]>(
    INITIAL_UNLOCK_NOTIFS,
  );

  const sidebarRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const activeMenu =
    ADMIN_MENUS.find((m) =>
      m.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(m.href),
    ) ?? ADMIN_MENUS[0];

  const pendingCount = notifs.filter((n) => n.status === "pending").length;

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
  }, [pathname, sidebarOpen, syncSlider]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const handleSidebarMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = sidebarRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
    if (!isHovering) setIsHovering(true);
  };

  const resolveUnlock = (id: string, status: "unlocked" | "rejected") => {
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, status } : n)));
  };

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="sidebar-inner">
      {/* Header profil admin */}
      <div className="pb-5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#CFE8E9] bg-[#D05151] text-xs font-extrabold text-white">
            {ADMIN_PROFILE.initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white leading-tight">
              {ADMIN_PROFILE.name}
            </p>
            <span className="mt-1 inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#CFE8E9]">
              {ADMIN_PROFILE.roleLabel}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            isMobile ? setMobileOpen(false) : setSidebarOpen(false)
          }
          title="Sembunyikan Sidebar"
          aria-label="Sembunyikan Sidebar"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#CFE8E9] hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {/* Daftar 7 menu Admin sesuai backlog */}
      <nav
        ref={isMobile ? undefined : navRef}
        className="sidebar-nav flex-1 overflow-y-auto no-scrollbar"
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
                onClick={() => isMobile && setMobileOpen(false)}
                className={`nav-link ${isActive ? "active" : ""}`}
                style={{ "--item-accent": item.accent } as CSSProperties}
              >
                <MenuIcon menuKey={item.key} />
                <span className="truncate">{item.label}</span>
              </Link>
            </div>
          );
        })}
      </nav>

      {/* Footer Keluar */}
      <div className="pt-3 border-t border-[#81B4B5]/20">
        <Link href="/login" className="nav-link">
          <LogOut className="nav-icon text-[#D68583]" />
          <span>Keluar</span>
        </Link>
      </div>
    </div>
  );

  return (
    <AdminSearchContext.Provider value={{ searchQuery, setSearchQuery }}>
      <div
        className="admin-shell"
        style={{ "--active-accent": activeMenu.accent } as CSSProperties}
      >
        {/* Sidebar Desktop */}
        <aside
          ref={sidebarRef}
          className={`admin-sidebar hidden lg:flex ${isHovering ? "is-hovering" : ""}`}
          style={{ width: sidebarOpen ? 240 : 0, opacity: sidebarOpen ? 1 : 0 }}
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
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 w-[240px] h-full admin-sidebar">
              {renderSidebarInner(true)}
            </aside>
          </div>
        )}

        {/* Konten Utama */}
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="admin-header px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  title="Tampilkan Sidebar"
                  aria-label="Tampilkan Sidebar"
                  className="hidden lg:inline-flex icon-circle !rounded-xl"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka Menu"
                className="inline-flex lg:hidden icon-circle !rounded-xl"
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
                  {activeMenu.backlog ? ` • ${activeMenu.backlog}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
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
                    setSearchQuery(e.target.value);
                    if (pathname !== "/admin") router.push("/admin");
                  }}
                  placeholder="Cari ujian, ruang..."
                  className="control-input h-9 w-48 md:w-56 pl-9 pr-3 text-xs"
                />
              </div>

              <ThemeToggle compact />

              {/* Lonceng Notifikasi Buka Kunci (F-092) */}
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
                    className="absolute right-0 mt-2 w-80 rounded-2xl border p-4 shadow-xl z-40"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between pb-2.5 border-b"
                      style={{ borderColor: "var(--divider)" }}
                    >
                      <p
                        className="text-xs font-bold"
                        style={{ color: "var(--text-primary)" }}
                      >
                        Permintaan Buka Kunci (F-092)
                      </p>
                      <span className="rounded-full bg-[#D05151]/15 px-2 py-0.5 text-[10px] font-bold text-[#D05151]">
                        {pendingCount} baru
                      </span>
                    </div>

                    <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto">
                      {notifs.map((n) => (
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
                              {n.time}
                            </span>
                          </div>
                          <p
                            className="mt-0.5 text-[11px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {n.className} • {n.reason}
                          </p>
                          {n.status === "pending" ? (
                            <div className="mt-2.5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => resolveUnlock(n.id, "unlocked")}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#81B4B5] py-1.5 text-[11px] font-bold text-[#112840] cursor-pointer hover:opacity-90"
                              >
                                <Check className="h-3.5 w-3.5" /> Buka Kunci
                              </button>
                              <button
                                type="button"
                                onClick={() => resolveUnlock(n.id, "rejected")}
                                className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#D05151]/15 py-1.5 text-[11px] font-bold text-[#D05151] cursor-pointer hover:bg-[#D05151] hover:text-white"
                              >
                                <XCircle className="h-3.5 w-3.5" /> Tolak
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                n.status === "unlocked"
                                  ? "bg-[#81B4B5]/20 text-[#1E6A6C]"
                                  : "bg-[#D05151]/15 text-[#D05151]"
                              }`}
                            >
                              {n.status === "unlocked"
                                ? "Telah dibuka kuncinya"
                                : "Permintaan ditolak"}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
            {children}
          </main>
        </div>
      </div>
    </AdminSearchContext.Provider>
  );
}
