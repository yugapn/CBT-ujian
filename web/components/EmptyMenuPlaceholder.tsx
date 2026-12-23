import {
  ClipboardList,
  Database,
  FileBarChart2,
  MonitorCheck,
  Settings,
  UserCircle,
} from "lucide-react";
import type { AdminMenuKey } from "@/lib/admin-data";

function PlaceholderIcon({ menuKey }: { menuKey: AdminMenuKey }) {
  const cls = "h-10 w-10";
  switch (menuKey) {
    case "master-data":
      return <Database className={cls} />;
    case "kelola-ujian":
      return <ClipboardList className={cls} />;
    case "pantau-ujian":
      return <MonitorCheck className={cls} />;
    case "laporan":
      return <FileBarChart2 className={cls} />;
    case "setting":
      return <Settings className={cls} />;
    default:
      return <UserCircle className={cls} />;
  }
}

export function EmptyMenuPlaceholder({
  menuKey,
  title,
  backlog,
  description,
}: {
  menuKey: AdminMenuKey;
  title: string;
  backlog: string;
  description: string;
}) {
  return (
    <section className="flex-1 flex items-center justify-center py-16 px-4">
      <div className="max-w-md text-center space-y-3">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-muted)",
          }}
        >
          <PlaceholderIcon menuKey={menuKey} />
        </div>
        <h2
          className="text-xl font-extrabold"
          style={{ color: "var(--text-primary)" }}
        >
          {title}
        </h2>
        <span
          className="inline-block rounded-full border px-3 py-0.5 text-[11px] font-bold"
          style={{
            backgroundColor: "var(--bg-soft)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          {backlog}
        </span>
        <p className="text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
          {description}
        </p>
      </div>
    </section>
  );
}
