"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  GURU_DEMO_ACCOUNTS,
  GURU_MENUS,
  GURU_STORAGE_KEY,
  type GuruAccount,
} from "@/lib/guru-data";
import { GuruHeader } from "./GuruHeader";
import { GuruSidebar } from "./GuruSidebar";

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

export function GuruShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [account, setAccount] = useState<GuruAccount>(GURU_DEMO_ACCOUNTS[0]);
  const [selectedSubject, setSelectedSubject] = useState<string>(
    GURU_DEMO_ACCOUNTS[0].subjects[0],
  );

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
      </div>
    </GuruContext.Provider>
  );
}
