"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ADMIN_MENUS } from "@/lib/admin-data";
import { AdminHeader } from "./AdminHeader";
import { AdminSidebar } from "./AdminSidebar";
import { PantauProvider } from "./PantauContext";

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

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const activeMenu =
    ADMIN_MENUS.find((m) =>
      m.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(m.href),
    ) ?? ADMIN_MENUS[0];

  return (
    <PantauProvider>
      <AdminSearchContext.Provider value={{ searchQuery, setSearchQuery }}>
        <div
          className="admin-shell"
          style={{ "--active-accent": activeMenu.accent } as CSSProperties}
        >
          <AdminSidebar
            pathname={pathname}
            activeMenu={activeMenu}
            collapsed={collapsed}
            onToggleCollapse={() => setCollapsed((prev) => !prev)}
            mobileOpen={mobileOpen}
            onCloseMobile={() => setMobileOpen(false)}
          />

          <div className="flex-1 min-w-0 flex flex-col">
            <AdminHeader
              pathname={pathname}
              activeMenu={activeMenu}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenMobileMenu={() => setMobileOpen(true)}
            />

            <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
              {children}
            </main>
          </div>
        </div>
      </AdminSearchContext.Provider>
    </PantauProvider>
  );
}
