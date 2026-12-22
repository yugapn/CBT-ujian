"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  CalendarDays,
  ChevronDown,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  UserCircle,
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
  GURU_DEMO_ACCOUNTS,
  GURU_MENUS,
  GURU_STORAGE_KEY,
  type GuruAccount,
  type GuruMenuKey,
} from "@/lib/guru-data";
import { ThemeToggle } from "./ThemeToggle";

const GuruContext = createContext<{
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedSubject: string;
  account: GuruAccount;
}>({
  searchQuery: "",
  setSearchQuery: () => {},
  selectedSubject: GURU_DEMO_ACCOUNTS[0].subjects[0],
  account: GURU_DEMO_ACCOUNTS[0],
});

export function useGuruContext() {
  return useContext(GuruContext);
}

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

export function GuruShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [account, setAccount] = useState<GuruAccount>(GURU_DEMO_ACCOUNTS[0]);
  const [selectedSubject, setSelectedSubject] = useState<string>(
    GURU_DEMO_ACCOUNTS[0].subjects[0],
  );

  const sidebarRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const savedId = window.sessionStorage.getItem(GURU_STORAGE_KEY);
      const found = GURU_DEMO_ACCOUNTS.find((a) => a.id === savedId);
      if (found) {
        const frame = window.requestAnimationFrame(() => {
          setAccount(found);
          setSelectedSubject(found.subjects[0]);
        });
        return () => window.cancelAnimationFrame(frame);
      }
    } catch {
      // sessionStorage tidak tersedia
    }
  }, []);

  const activeMenu =
    GURU_MENUS.find((m) =>
      m.href === "/guru" ? pathname === "/guru" : pathname.startsWith(m.href),
    ) ?? GURU_MENUS[0];

  const hasTwoSubjects = account.subjects.length > 1;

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
        {/* Header profil guru + satu tombol tutup/buka di dalam sidebar */}
        <div
          className={`pb-5 flex ${
            isCollapsed
              ? "flex-col items-center gap-3"
              : "items-start justify-between gap-2 overflow-hidden"
          }`}
        >
          <div
            className={`flex items-center gap-3 min-w-0 ${
              isCollapsed ? "justify-center" : ""
            }`}
          >
            <div
              title={
                isCollapsed
                  ? `${account.name} — ${account.roleLabel}`
                  : undefined
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#CFE8E9] bg-[#1E4358] text-xs font-extrabold text-white"
            >
              {account.initials}
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="truncate whitespace-nowrap text-sm font-bold text-white leading-tight">
                  {account.name}
                </p>
                <span className="mt-1 inline-block whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-[#CFE8E9]">
                  {account.roleLabel}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              isMobile ? setMobileOpen(false) : setCollapsed((prev) => !prev)
            }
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
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#CFE8E9] hover:bg-white/10 hover:text-white cursor-pointer transition-colors"
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Daftar 6 menu Guru sesuai backlog F-033–F-051 */}
        <nav
          ref={isMobile ? undefined : navRef}
          className="sidebar-nav flex-1 overflow-y-auto no-scrollbar"
          aria-label="Menu Guru"
        >
          {!isMobile && (
            <div ref={sliderRef} className="nav-slider" aria-hidden="true" />
          )}
          {GURU_MENUS.map((item) => {
            const isActive = activeMenu.key === item.key;
            return (
              <div key={item.key}>
                {item.dividerBefore && (
                  <div className="my-2.5 border-t border-[#81B4B5]/20" />
                )}
                <Link
                  href={item.href}
                  onClick={() => isMobile && setMobileOpen(false)}
                  title={isCollapsed ? item.label : undefined}
                  aria-label={isCollapsed ? item.label : undefined}
                  className={`nav-link ${isActive ? "active" : ""}`}
                  style={{ "--item-accent": item.accent } as CSSProperties}
                >
                  <MenuIcon menuKey={item.key} />
                  {!isCollapsed && (
                    <span className="truncate whitespace-nowrap">
                      {item.label}
                    </span>
                  )}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Footer Keluar */}
        <div className="pt-3 border-t border-[#81B4B5]/20">
          <Link
            href="/login"
            title={isCollapsed ? "Keluar" : undefined}
            aria-label={isCollapsed ? "Keluar" : undefined}
            onClick={() => {
              try {
                window.sessionStorage.removeItem(GURU_STORAGE_KEY);
              } catch {
                // ignore
              }
            }}
            className="nav-link"
          >
            <LogOut className="nav-icon text-[#D68583]" />
            {!isCollapsed && <span className="whitespace-nowrap">Keluar</span>}
          </Link>
        </div>
      </div>
    );
  };

  return (
    <GuruContext.Provider
      value={{ searchQuery, setSearchQuery, selectedSubject, account }}
    >
      <div
        className="admin-shell"
        style={{ "--active-accent": activeMenu.accent } as CSSProperties}
      >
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
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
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
                  {activeMenu.backlog ? ` • ${activeMenu.backlog}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Dropdown / Chip Mapel Guru (F-033) */}
              {hasTwoSubjects ? (
                <div className="relative inline-flex items-center">
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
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
                    setSearchQuery(e.target.value);
                    if (pathname !== "/guru") router.push("/guru");
                  }}
                  placeholder="Cari paket soal..."
                  className="control-input h-9 w-48 md:w-56 pl-9 pr-3 text-xs"
                />
              </div>

              <ThemeToggle compact />
            </div>
          </header>

          <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
            {children}
          </main>
        </div>
      </div>
    </GuruContext.Provider>
  );
}
