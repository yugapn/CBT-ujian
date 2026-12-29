  export type GuruMenuKey =
    | "dashboard"
    | "kelola-soal"
    | "kisi-kisi"
    | "kelola-nilai"
    | "jadwal-ujian"
    | "profile";

  export interface GuruMenuItem {
    key: GuruMenuKey;
    href: string;
    label: string;
    title: string;
    backlog: string;
    accent: string;
    dividerBefore?: boolean;
  }

  export interface GuruAccount {
    id: "guru-2" | "guru-1";
    roleLabel: string;
    name: string;
    email: string;
    passwordDemo: string;
    initials: string;
    subjects: string[];
    description: string;
  }

  export const GURU_STORAGE_KEY = "saksiujian_guru_account";

  export const GURU_DEMO_ACCOUNTS: GuruAccount[] = [
    {
      id: "guru-2",
      roleLabel: "Guru • 2 Mapel",
      name: "Budi Santoso, S.Pd",
      email: "budi.santoso@guru.smk.id",
      passwordDemo: "demo123",
      initials: "BS",
      subjects: ["PABP", "DPK"],
      description: "Dropdown pilih mapel aktif di header (PABP / DPK)",
    },
    {
      id: "guru-1",
      roleLabel: "Guru • 1 Mapel",
      name: "Siti Aminah, S.Pd",
      email: "siti.aminah@guru.smk.id",
      passwordDemo: "demo123",
      initials: "SA",
      subjects: ["PABP"],
      description: "Chip statis mapel PABP (tanpa dropdown)",
    },
  ];

  export const GURU_MENUS: GuruMenuItem[] = [
    {
      key: "dashboard",
      href: "/guru",
      label: "Dashboard",
      title: "Dashboard Utama",
      backlog: "",
      accent: "#81B4B5",
    },
    {
      key: "kelola-soal",
      href: "/guru/kelola-soal",
      label: "Kelola Soal",
      title: "Kelola Soal",
      backlog: "F-034–F-040",
      accent: "#DDA458",
    },
    {
      key: "kisi-kisi",
      href: "/guru/kisi-kisi",
      label: "Kisi-kisi",
      title: "Kisi-kisi",
      backlog: "F-041–F-044",
      accent: "#5EC2B4",
    },
    {
      key: "kelola-nilai",
      href: "/guru/kelola-nilai",
      label: "Kelola Nilai",
      title: "Kelola Nilai",
      backlog: "F-045–F-049",
      accent: "#E06B6B",
    },
    {
      key: "jadwal-ujian",
      href: "/guru/jadwal-ujian",
      label: "Jadwal Ujian",
      title: "Jadwal Ujian",
      backlog: "F-050",
      accent: "#D68583",
    },
    {
      key: "profile",
      href: "/guru/profile",
      label: "Profile",
      title: "Profile",
      backlog: "F-051",
      accent: "#81B4B5",
      dividerBefore: true,
    },
  ];

  export type GuruCategoryId =
    | "all"
    | "soal"
    | "kisi-kisi"
    | "nilai"
    | "jadwal"
    | "siap"
    | "belum"
    | "analisis";

  export interface GuruCategoryChip {
    id: GuruCategoryId;
    label: string;
    bg: string;
    fg: string;
  }

  export const GURU_CATEGORIES: GuruCategoryChip[] = [
    { id: "all", label: "Semua", bg: "#112840", fg: "#CFE8E9" },
    { id: "soal", label: "Soal", bg: "#1E4358", fg: "#E1F5F5" },
    { id: "kisi-kisi", label: "Kisi-kisi", bg: "#81B4B5", fg: "#112840" },
    { id: "nilai", label: "Nilai", bg: "#0E293D", fg: "#D9EFF0" },
    { id: "jadwal", label: "Jadwal", bg: "#CFE8E9", fg: "#1E4358" },
    { id: "siap", label: "Siap", bg: "#12253C", fg: "#81B4B5" },
    { id: "belum", label: "Belum", bg: "#D05151", fg: "#FFFFFF" },
    { id: "analisis", label: "Analisis", bg: "#D68583", fg: "#112840" },
  ];

  export interface GuruCoverCardItem {
    id: string;
    title: string;
    subtitle: string;
    status: "Siap" | "Belum" | "Terbit" | "Ditahan" | "Terjadwal";
    progress: number;
    tags: GuruCategoryId[];
    coverBg: string;
    ribbon: string;
    accent: string;
    motif: "grid" | "rings" | "diagonal" | "waves";
    meta: { label: string; value: string }[];
    description: string;
  }

  // Data preview sementara dari rancangan Guru (belum terhubung ke backend/Supabase)
  export function getGuruCoverCards(subject: string): GuruCoverCardItem[] {
    const isDPK = subject === "DPK";
    return [
      {
        id: "gur-1",
        title: `Bank Soal ${subject} X`,
        subtitle: "40 Soal • Siap",
        status: "Siap",
        progress: 100,
        tags: ["soal", "siap", "analisis"],
        coverBg: "linear-gradient(155deg, #1E4358 0%, #112840 100%)",
        ribbon: "#81B4B5",
        accent: "#CFE8E9",
        motif: "rings",
        meta: [
          { label: "Mata Pelajaran", value: subject },
          { label: "Jumlah Soal", value: "40 / 40 Butir" },
          { label: "Status", value: "Siap Diaktifkan Admin" },
        ],
        description: `Paket bank soal lengkap untuk mata pelajaran ${subject} kelas X telah selesai diinput dan divalidasi.`,
      },
      {
        id: "gur-2",
        title: "Paket Kelas XI RPL",
        subtitle: "35 Soal • Belum Submit",
        status: "Belum",
        progress: 72,
        tags: ["soal", "belum"],
        coverBg: "linear-gradient(155deg, #D05151 0%, #8C2D2D 100%)",
        ribbon: "#CFE8E9",
        accent: "#FFFFFF",
        motif: "diagonal",
        meta: [
          { label: "Mata Pelajaran", value: subject },
          { label: "Progres Input", value: "25 / 35 Butir Tersimpan" },
          { label: "Batas Submit", value: "Besok, 23:59 WIB" },
        ],
        description: `Paket soal ${subject} untuk kelas XI RPL masih tersimpan sebagai draf. Harap segera submit sebelum tenggat.`,
      },
      {
        id: "gur-3",
        title: "Kisi-kisi ASAJ",
        subtitle: "8 Indikator • Terbit",
        status: "Terbit",
        progress: 100,
        tags: ["kisi-kisi", "siap"],
        coverBg: "linear-gradient(155deg, #81B4B5 0%, #1E4358 100%)",
        ribbon: "#112840",
        accent: "#FFFFFF",
        motif: "waves",
        meta: [
          { label: "Mata Pelajaran", value: subject },
          { label: "Total Indikator", value: "8 Indikator Materi" },
          { label: "Format", value: "PDF Tanpa Kunci & Nomor Urut" },
        ],
        description: `Dokumen kisi-kisi ASAJ untuk mata pelajaran ${subject} telah diterbitkan dan dapat diunduh siswa.`,
      },
      {
        id: "gur-4",
        title: "Rekap Nilai XII",
        subtitle: `Rata-rata ${isDPK ? "87.2" : "84.5"} • Ditahan`,
        status: "Ditahan",
        progress: 92,
        tags: ["nilai", "analisis"],
        coverBg: "linear-gradient(155deg, #112840 0%, #0E293D 100%)",
        ribbon: "#D68583",
        accent: "#81B4B5",
        motif: "grid",
        meta: [
          { label: "Mata Pelajaran", value: subject },
          { label: "Rata-rata Nilai", value: isDPK ? "87.2" : "84.5" },
          { label: "Visibilitas Siswa", value: "Ditahan oleh Guru" },
        ],
        description: `Rekapitulasi nilai kelas XII untuk mapel ${subject}. Nilai masih ditahan dan belum diumumkan ke aplikasi siswa.`,
      },
      {
        id: "gur-5",
        title: "Jadwal Mengawas",
        subtitle: `Ruang ${isDPK ? "R-07" : "R-04"} • Sesi 1`,
        status: "Terjadwal",
        progress: 100,
        tags: ["jadwal", "siap"],
        coverBg: "linear-gradient(155deg, #D68583 0%, #B85A58 100%)",
        ribbon: "#112840",
        accent: "#FFFFFF",
        motif: "rings",
        meta: [
          { label: "Lokasi Ruang", value: isDPK ? "Lab R-07" : "Lab R-04" },
          { label: "Waktu Sesi", value: "Sesi 1 (07.30 – 09.30 WIB)" },
          { label: "Peran", value: "Pengawas Ruangan Utama" },
        ],
        description: `Anda ditugaskan mengawas pelaksanaan ujian pada ruang ${isDPK ? "R-07" : "R-04"} sesi pertama.`,
      },
    ];
  }

  export function getGuruSummaryStats(subject: string) {
    const isDPK = subject === "DPK";
    return [
      {
        key: "soal" as const,
        value: "40 / 40 Soal Tersedia",
        desc: `Bank soal utama ${subject} lengkap`,
        color: "#81B4B5",
      },
      {
        key: "nilai" as const,
        value: `${isDPK ? "87.2" : "84.5"} Rata-rata Nilai`,
        desc: `Rekap kelas XII mapel ${subject}`,
        color: "#1E4358",
      },
      {
        key: "jadwal" as const,
        value: "3 Jadwal Mengawas",
        desc: "Ruang R-04 & R-07 sesi pagi",
        color: "#D05151",
      },
    ];
  }
