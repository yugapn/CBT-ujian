"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  GURU_DEMO_ACCOUNTS,
  GURU_MENUS,
  GURU_STORAGE_KEY,
  type GuruAccount,
} from "@/lib/guru-data";
import { fetchGuruWorkspace } from "@/lib/supabase/guru-service";
import type { SubjectItem } from "@/lib/types/cbt";
import type { GuruWorkspaceData } from "@/lib/types/guru";
import { ForceChangePasswordModal } from "./ForceChangePasswordModal";
import { GuruHeader } from "./GuruHeader";
import { GuruSidebar } from "./GuruSidebar";

interface GuruContextValue {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedSubject: string;
  setSelectedSubject: (shortName: string) => void;
  selectedSubjectItem: SubjectItem | null;
  teacherSubjects: SubjectItem[];
  account: GuruAccount;
  demoAccountId: "guru-2" | "guru-1";
  workspace: GuruWorkspaceData | null;
  setWorkspace: (next: GuruWorkspaceData) => void;
  reloadWorkspace: () => Promise<void>;
  loadingWorkspace: boolean;
}

const GuruContext = createContext<GuruContextValue>({
  searchQuery: "",
  setSearchQuery: () => {},
  selectedSubject: GURU_DEMO_ACCOUNTS[0].subjects[0],
  setSelectedSubject: () => {},
  selectedSubjectItem: null,
  teacherSubjects: [],
  account: GURU_DEMO_ACCOUNTS[0],
  demoAccountId: "guru-2",
  workspace: null,
  setWorkspace: () => {},
  reloadWorkspace: async () => {},
  loadingWorkspace: true,
});

export function useGuruContext() {
  return useContext(GuruContext);
}

export function GuruShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [demoAccountId, setDemoAccountId] = useState<"guru-2" | "guru-1">("guru-2");
  const [selectedSubject, setSelectedSubject] = useState<string>(
    GURU_DEMO_ACCOUNTS[0].subjects[0]
  );
  const [workspace, setWorkspace] = useState<GuruWorkspaceData | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [wajibGantiPassword, setWajibGantiPassword] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as { wajibGantiPassword?: boolean };
        if (!active) return;
        setWajibGantiPassword(Boolean(data.wajibGantiPassword));
      })
      .catch(() => {
        // biarkan proxy menangani sesi saat navigasi berikutnya
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let targetId: "guru-2" | "guru-1" = "guru-2";
    try {
      const savedId = window.sessionStorage.getItem(GURU_STORAGE_KEY);
      if (savedId === "guru-1" || savedId === "guru-2") {
        targetId = savedId;
      }
    } catch {
      // sessionStorage tidak tersedia
    }
    fetchGuruWorkspace(targetId).then((data) => {
      if (!active) return;
      setDemoAccountId(targetId);
      setWorkspace(data);
      const firstSub = data.teacher.subjects[0]?.short_name ?? "PABP";
      setSelectedSubject(firstSub);
      setLoadingWorkspace(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const reloadWorkspace = useCallback(async () => {
    setLoadingWorkspace(true);
    try {
      const data = await fetchGuruWorkspace(demoAccountId);
      setWorkspace(data);
      setSelectedSubject((prev) =>
        data.teacher.subjects.some((s) => s.short_name === prev)
          ? prev
          : (data.teacher.subjects[0]?.short_name ?? prev)
      );
    } finally {
      setLoadingWorkspace(false);
    }
  }, [demoAccountId]);

  const demoFallback =
    GURU_DEMO_ACCOUNTS.find((a) => a.id === demoAccountId) ?? GURU_DEMO_ACCOUNTS[0];

  const account: GuruAccount = useMemo(() => {
    if (!workspace) return demoFallback;
    return {
      id: demoAccountId,
      roleLabel: workspace.teacher.roleLabel,
      name: workspace.teacher.fullName,
      email: workspace.teacher.email,
      passwordDemo: demoFallback.passwordDemo,
      initials: workspace.teacher.initials,
      subjects: workspace.teacher.subjects.map((s) => s.short_name),
      description: demoFallback.description,
    };
  }, [workspace, demoFallback, demoAccountId]);

  const teacherSubjects: SubjectItem[] = useMemo(() => {
    if (workspace) return workspace.teacher.subjects;
    return demoFallback.subjects.map((s, idx) => ({
      id: `sub-${idx + 1}`,
      name: s,
      short_name: s,
    }));
  }, [workspace, demoFallback]);

  const selectedSubjectItem = useMemo(
    () =>
      teacherSubjects.find((s) => s.short_name === selectedSubject) ??
      teacherSubjects[0] ??
      null,
    [teacherSubjects, selectedSubject]
  );

  const activeMenu =
    GURU_MENUS.find((m) =>
      m.href === "/guru" ? pathname === "/guru" : pathname.startsWith(m.href)
    ) ?? GURU_MENUS[0];

  return (
    <GuruContext.Provider
      value={{
        searchQuery,
        setSearchQuery,
        selectedSubject,
        setSelectedSubject,
        selectedSubjectItem,
        teacherSubjects,
        account,
        demoAccountId,
        workspace,
        setWorkspace,
        reloadWorkspace,
        loadingWorkspace,
      }}
    >
      <div className="guru-shell">
        <GuruSidebar
          account={account}
          activeMenu={activeMenu}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div className="guru-main-panel flex-1 min-w-0 min-h-screen flex flex-col transition-all duration-300">
          <GuruHeader
            pathname={pathname}
            account={account}
            activeMenu={activeMenu}
            sidebarOpen={sidebarOpen}
            onShowSidebar={() => setSidebarOpen(true)}
            selectedSubject={selectedSubject}
            onSubjectChange={setSelectedSubject}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenMobileMenu={() => setMobileOpen(true)}
            onRefreshData={reloadWorkspace}
          />

          <main className="flex-1 min-w-0 px-5 sm:px-8 py-6 flex flex-col">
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
