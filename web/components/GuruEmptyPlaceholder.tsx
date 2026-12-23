import {
  Award,
  BookOpen,
  CalendarDays,
  FileSpreadsheet,
  UserCircle,
} from "lucide-react";
import type { GuruMenuKey } from "@/lib/guru-data";

function PlaceholderIcon({ menuKey }: { menuKey: GuruMenuKey }) {
  const cls = "h-10 w-10";
  switch (menuKey) {
    case "kelola-soal":
      return <BookOpen className={cls} />;
    case "kisi-kisi":
      return <FileSpreadsheet className={cls} />;
    case "kelola-nilai":
      return <Award className={cls} />;
    case "jadwal-ujian":
      return <CalendarDays className={cls} />;
    default:
      return <UserCircle className={cls} />;
  }
}

export function GuruEmptyPlaceholder({
  menuKey,
  title,
  backlog,
  description,
}: {
  menuKey: GuruMenuKey;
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
