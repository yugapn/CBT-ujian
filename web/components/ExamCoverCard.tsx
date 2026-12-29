"use client";

export interface CoverCardDisplay {
  id: string;
  title: string;
  subtitle: string;
  status: string;
  progress: number;
  coverBg: string;
  ribbon: string;
  accent: string;
  motif: "grid" | "rings" | "diagonal" | "waves";
}

export function ExamCoverCard({
  card,
  onClick,
  compact = false,
}: {
  card: CoverCardDisplay;
  onClick: () => void;
  compact?: boolean;
}) {
  const statusClass =
    card.status === "Berlangsung" || card.status === "Belum"
      ? "bg-[#D05151] text-[#FFFFFF]"
      : card.status === "Siap" || card.status === "Terbit"
        ? "bg-[#81B4B5] text-[#112840]"
        : card.status === "Selesai" || card.status === "Terjadwal"
          ? "bg-[#CFE8E9] text-[#112840]"
          : "bg-[#FFFFFF]/90 text-[#112840]";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col text-left cursor-pointer focus:outline-none"
    >
      <div
        className={`cover-card w-full ${compact ? "!aspect-[5/5.2] !p-3.5" : ""}`}
        style={{ backgroundImage: card.coverBg }}
      >
        {/* Pola geometris ringan */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
          viewBox="0 0 160 220"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {card.motif === "rings" && (
            <>
              <circle cx="130" cy="40" r="56" fill="none" stroke={card.accent} strokeWidth="2" />
              <circle cx="130" cy="40" r="34" fill="none" stroke={card.accent} strokeWidth="1.5" />
            </>
          )}
          {card.motif === "grid" && (
            <g stroke={card.accent} strokeWidth="1">
              <line x1="0" y1="50" x2="160" y2="50" />
              <line x1="0" y1="100" x2="160" y2="100" />
              <line x1="50" y1="0" x2="50" y2="220" />
              <line x1="110" y1="0" x2="110" y2="220" />
            </g>
          )}
          {card.motif === "diagonal" && (
            <g stroke={card.accent} strokeWidth="18" opacity="0.45">
              <line x1="-20" y1="180" x2="180" y2="-20" />
              <line x1="-20" y1="230" x2="180" y2="30" />
            </g>
          )}
          {card.motif === "waves" && (
            <path
              d="M-10,130 Q40,95 90,130 T190,130 L190,230 L-10,230 Z"
              fill={card.accent}
              opacity="0.35"
            />
          )}
        </svg>

        {/* Punggung kiri sampul */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-[#0E293D]/25 border-r border-white/10" />

        <div className="relative z-10 pl-1.5">
          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusClass}`}>
            {card.status}
          </span>
        </div>

        <div className="relative z-10 pl-1.5 my-auto">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#CFE8E9]/85">
            SaksiUjian
          </p>
          <h3 className="mt-1 text-base font-extrabold leading-snug text-white">
            {card.title}
          </h3>
        </div>

        <div className="relative z-10 pl-1.5 pb-1">
          <div className="h-1.5 w-full rounded-full bg-white/30 overflow-hidden">
            <div
              className="h-full rounded-full bg-white/90"
              style={{ width: `${card.progress}%` }}
            />
          </div>
        </div>

        {/* Pita pembatas */}
        <svg
          width="20"
          height="32"
          viewBox="0 0 22 36"
          className="pointer-events-none absolute right-3.5 -bottom-1 z-20"
          aria-hidden="true"
        >
          <path d="M0,0 H22 V36 L11,27 L0,36 Z" fill={card.ribbon} />
        </svg>
      </div>

      <div className="mt-2.5 px-0.5">
        <p
          className="truncate text-sm font-bold"
          style={{ color: "var(--text-primary)" }}
        >
          {card.title}
        </p>
        <p
          className="truncate text-xs font-medium mt-0.5"
          style={{ color: "var(--text-muted)" }}
        >
          {card.subtitle}
        </p>
      </div>
    </button>
  );
}
