"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { GURU_MENUS, type GuruAccount } from "@/lib/guru-data";
import { ForceChangePasswordModal } from "./ForceChangePasswordModal";
import { GuruHeader } from "./GuruHeader";
import { GuruSidebar } from "./GuruSidebar";

const DEFAULT_GURU_ACCOUNT: GuruAccount = {
  id: "",
  roleLabel: "Guru",
  name: "Guru",
  email: "",
  passwordDemo: "",
  initials: "GR",
  subjects: [],
  description: "",
};

const GuruContext = createContext<{
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedSubject: string;
  account: GuruAccount;
}>({
  searchQuery: "",
  setSearchQuery: () => {},
  selectedSubject: "",
  account: DEFAULT_GURU_ACCOUNT,
});

export function useGuruContext() {
  return useContext(GuruContext);
}

export function GuruShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [account, setAccount] = useState<GuruAccount>(DEFAULT_GURU_ACCOUNT);
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [wajibGantiPassword, setWajibGantiPassword] = useState(false);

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
          subjects?: string[];
          wajibGantiPassword: boolean;
        };
        if (!active) return;
        const subjects = Array.isArray(data.subjects) ? data.subjects : [];
        const roleLabel =
          subjects.length > 0 ? `Guru • ${subjects.length} Mapel` : "Guru";
        setAccount({
          id: data.id,
          roleLabel,
          name: data.fullName || data.email,
          email: data.email,
          passwordDemo: "",
          initials: data.initials || "GR",
          subjects,
          description: "",
        });
        setSelectedSubject(subjects[0] ?? "");
        setWajibGantiPassword(Boolean(data.wajibGantiPassword));
      })
      .catch(() => {
        // biarkan proxy menangani sesi saat navigasi berikutnya
      });
    return () => {
      active = false;
    };
  }, [router]);

  const activeMenu =
    GURU_MENUS.find((m) =>
      m.href === "/guru" ? pathname === "/guru" : pathname.startsWith(m.href),
    ) ?? GURU_MENUS[0];

  return (
    <GuruContext.Provider
      value={{ searchQuery, setSearchQuery, selectedSubject, account }}
    >
      <div className="admin-shell">
        <GuruSidebar
          account={account}
          activeMenu={activeMenu}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <GuruHeader
            pathname={pathname}
            account={account}
            activeMenu={activeMenu}
            selectedSubject={selectedSubject}
            onSubjectChange={setSelectedSubject}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenMobileMenu={() => setMobileOpen(true)}
          />

          <main className="flex-1 min-w-0 p-5 sm:p-7 flex flex-col">
            {children}
          </main>
        </div>

        <ForceChangePasswordModal
          open={wajibGantiPassword}
          email={account.email}
          onSuccess={() => {
            setWajibGantiPassword(false);
          }}
        />
      </div>
    </GuruContext.Provider>
  );
}
