"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ADMIN_MENUS } from "@/lib/admin-data";
import { AdminHeader } from "./AdminHeader";
import { AdminSidebar } from "./AdminSidebar";
import { PantauProvider } from "./PantauContext";
import { ForceChangePasswordModal } from "./ForceChangePasswordModal";

interface AuthProfileState {
  id: string;
  email: string;
  name: string;
  initials: string;
  roleLabel: string;
  wajibGantiPassword: boolean;
}

const DEFAULT_ADMIN_DISPLAY: AuthProfileState = {
  id: "",
  email: "",
  name: "Administrator",
  initials: "AD",
  roleLabel: "Admin Ujian",
  wajibGantiPassword: false,
};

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
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [profile, setProfile] = useState<AuthProfileState>(DEFAULT_ADMIN_DISPLAY);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          router.replace("/login");
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          id: string;
          email: string;
          fullName: string;
          initials: string;
          wajibGantiPassword: boolean;
        };
        if (!active) return;
        setProfile({
          id: data.id,
          email: data.email,
          name: data.fullName || "Administrator",
          initials: data.initials || "AD",
          roleLabel: "Admin Ujian",
          wajibGantiPassword: Boolean(data.wajibGantiPassword),
        });
      })
      .catch(() => {
        // biarkan proxy menangani sesi saat navigasi berikutnya
      });
    return () => {
      active = false;
    };
  }, [router]);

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
            profile={profile}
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

          <ForceChangePasswordModal
            open={profile.wajibGantiPassword}
            email={profile.email}
            onSuccess={() => {
              setProfile((prev) => ({ ...prev, wajibGantiPassword: false }));
            }}
          />
        </div>
      </AdminSearchContext.Provider>
    </PantauProvider>
  );
}
