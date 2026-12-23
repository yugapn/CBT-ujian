export type AdminMenuKey =
  | "dashboard"
  | "master-data"
  | "kelola-ujian"
  | "pantau-ujian"
  | "laporan"
  | "setting"
  | "profile";

export interface AdminMenuItem {
  key: AdminMenuKey;
  href: string;
  label: string;
  title: string;
  backlog: string;
  accent: string;
  dividerBefore?: boolean;
}

export const ADMIN_PROFILE = {
  name: "Hendra Wijaya",
  roleLabel: "Admin Ujian",
  email: "admin@smk.sch.id",
  passwordDemo: "demo123",
  initials: "HW",
};

export const ADMIN_MENUS: AdminMenuItem[] = [
  {
    key: "dashboard",
    href: "/admin",
    label: "Dashboard",
    title: "Dashboard Utama",
    backlog: "",
    accent: "#E06B6B",
  },
  {
    key: "master-data",
    href: "/admin/master-data",
    label: "Master Data",
    title: "Master Data",
    backlog: "F-009–F-014",
    accent: "#81B4B5",
  },
  {
    key: "kelola-ujian",
    href: "/admin/kelola-ujian",
    label: "Kelola Ujian",
    title: "Kelola Ujian",
    backlog: "F-015–F-032",
    accent: "#DDA458",
  },
  {
    key: "pantau-ujian",
    href: "/admin/pantau-ujian",
    label: "Pantau Ujian",
    title: "Pantau Ujian",
    backlog: "F-088–F-098",
    accent: "#E06B6B",
  },
  {
    key: "laporan",
    href: "/admin/laporan",
    label: "Laporan & Hasil",
    title: "Laporan & Hasil",
    backlog: "F-099–F-103",
    accent: "#5EC2B4",
  },
  {
    key: "setting",
    href: "/admin/setting",
    label: "Setting",
    title: "Setting",
    backlog: "F-104–F-105",
    accent: "#D68583",
    dividerBefore: true,
  },
  {
    key: "profile",
    href: "/admin/profile",
    label: "Profile",
    title: "Profile",
    backlog: "F-106",
    accent: "#81B4B5",
  },
];

export type CategoryId =
  | "all"
  | "ujian"
  | "kelas"
  | "mapel"
  | "ruangan"
  | "guru"
  | "siswa"
  | "laporan";

export interface CategoryChip {
  id: CategoryId;
  label: string;
  bg: string;
  fg: string;
}

export const ADMIN_CATEGORIES: CategoryChip[] = [
  { id: "all", label: "Semua", bg: "#112840", fg: "#CFE8E9" },
  { id: "ujian", label: "Ujian", bg: "#D05151", fg: "#FFFFFF" },
  { id: "kelas", label: "Kelas", bg: "#1E4358", fg: "#E1F5F5" },
  { id: "mapel", label: "Mapel", bg: "#81B4B5", fg: "#112840" },
  { id: "ruangan", label: "Ruangan", bg: "#CFE8E9", fg: "#1E4358" },
  { id: "guru", label: "Guru", bg: "#0E293D", fg: "#D9EFF0" },
  { id: "siswa", label: "Siswa", bg: "#D68583", fg: "#112840" },
  { id: "laporan", label: "Laporan", bg: "#C9E4E6", fg: "#112840" },
];

export interface CoverCardItem {
  id: string;
  title: string;
  subtitle: string;
  status: "Berlangsung" | "Siap" | "Draf" | "Selesai";
  progress: number;
  tags: CategoryId[];
  coverBg: string;
  ribbon: string;
  accent: string;
  motif: "grid" | "rings" | "diagonal" | "waves";
  meta: { label: string; value: string }[];
  description: string;
}

// Data preview sementara (belum terhubung ke backend/Supabase)
export const ADMIN_COVER_CARDS: CoverCardItem[] = [
  {
    id: "adm-1",
    title: "ASAJ Genap 2026",
    subtitle: "Berlangsung • 12 Ruang • 420 Siswa",
    status: "Berlangsung",
    progress: 78,
    tags: ["ujian", "ruangan", "siswa", "kelas"],
    coverBg: "linear-gradient(155deg, #112840 0%, #1E4358 100%)",
    ribbon: "#D05151",
    accent: "#81B4B5",
    motif: "grid",
    meta: [
      { label: "Total Peserta", value: "420 Siswa" },
      { label: "Ruangan Aktif", value: "12 Ruangan (R-01 s/d R-12)" },
      { label: "Batas Pelanggaran", value: "3× (Auto-Kunci)" },
    ],
    description:
      "Ujian Sumatif Akhir Jenjang Genap 2026 sedang berlangsung di 12 laboratorium komputer dengan pengawasan real-time.",
  },
  {
    id: "adm-2",
    title: "ASTS Ganjil",
    subtitle: "Siap • 8 Ruang • 280 Siswa",
    status: "Siap",
    progress: 100,
    tags: ["ujian", "ruangan", "mapel", "siswa"],
    coverBg: "linear-gradient(155deg, #1E4358 0%, #12253C 100%)",
    ribbon: "#81B4B5",
    accent: "#CFE8E9",
    motif: "rings",
    meta: [
      { label: "Total Peserta", value: "280 Siswa" },
      { label: "Ruangan Disiapkan", value: "8 Ruangan" },
      { label: "Status Paket Soal", value: "Terverifikasi Lengkap" },
    ],
    description:
      "Asesmen Sumatif Tengah Semester Ganjil telah siap diaktifkan. Seluruh paket soal dan jadwal pengawas sudah terkunci.",
  },
  {
    id: "adm-3",
    title: "Uji Kompetensi RPL",
    subtitle: "Draf • 4 Ruang • 128 Siswa",
    status: "Draf",
    progress: 45,
    tags: ["ujian", "kelas", "mapel"],
    coverBg: "linear-gradient(155deg, #D05151 0%, #9E3434 100%)",
    ribbon: "#CFE8E9",
    accent: "#FFFFFF",
    motif: "diagonal",
    meta: [
      { label: "Total Peserta", value: "128 Siswa Kelas XII RPL" },
      { label: "Ruangan", value: "4 Lab RPL" },
      { label: "Catatan Admin", value: "Menunggu finalisasi rubrik nilai" },
    ],
    description:
      "Draf pelaksanaan Uji Kompetensi Keahlian jurusan RPL. Beberapa guru penguji sedang melengkapi daftar indikator penilaian.",
  },
  {
    id: "adm-4",
    title: "Tryout Kelas XII",
    subtitle: "Selesai • 10 Ruang • 350 Siswa",
    status: "Selesai",
    progress: 100,
    tags: ["ujian", "laporan", "siswa", "kelas"],
    coverBg: "linear-gradient(155deg, #81B4B5 0%, #1E4358 100%)",
    ribbon: "#112840",
    accent: "#FFFFFF",
    motif: "waves",
    meta: [
      { label: "Total Peserta", value: "350 Siswa" },
      { label: "Ruangan Digunakan", value: "10 Ruangan" },
      { label: "Berita Acara", value: "Sudah Diarsipkan" },
    ],
    description:
      "Seluruh sesi Tryout Kelas XII telah selesai dilaksanakan dan hasil nilai sudah direkap ke laporan sekolah.",
  },
  {
    id: "adm-5",
    title: "Kartu QR & Pengawas",
    subtitle: "Siap • 24 Guru • 420 Kartu",
    status: "Siap",
    progress: 100,
    tags: ["guru", "ruangan", "siswa", "laporan"],
    coverBg: "linear-gradient(155deg, #D68583 0%, #B85A58 100%)",
    ribbon: "#112840",
    accent: "#FFFFFF",
    motif: "grid",
    meta: [
      { label: "Kartu Siswa", value: "420 Kartu QR Unik" },
      { label: "Tim Pengawas", value: "24 Guru Terjadwal" },
      { label: "Status Cetak", value: "Siap Distribusi PDF" },
    ],
    description:
      "Kartu peserta ujian berbasis QR Code untuk verifikasi kehadiran di setiap ruangan telah selesai dibuat otomatis.",
  },
];

export interface UnlockNotification {
  id: string;
  name: string;
  room: string;
  className: string;
  reason: string;
  time: string;
  status: "pending" | "unlocked" | "rejected";
}

export const INITIAL_UNLOCK_NOTIFS: UnlockNotification[] = [
  {
    id: "n1",
    name: "Rizky Pratama",
    room: "R-04",
    className: "XII TKJ 1",
    reason: "Keluar aplikasi (3×)",
    time: "1 mnt lalu",
    status: "pending",
  },
  {
    id: "n2",
    name: "Nadia Safitri",
    room: "R-07",
    className: "XI RPL 2",
    reason: "Split screen terdeteksi",
    time: "3 mnt lalu",
    status: "pending",
  },
  {
    id: "n3",
    name: "Fajar Hidayat",
    room: "R-11",
    className: "X KA 3",
    reason: "Notifikasi melayang (3×)",
    time: "6 mnt lalu",
    status: "pending",
  },
];

export const ADMIN_SUMMARY_STATS = [
  {
    key: "siswa",
    value: "420 Siswa Aktif",
    desc: "Terdaftar pada 12 ruangan ujian",
    color: "#81B4B5",
  },
  {
    key: "guru",
    value: "24 Guru & Pengawas",
    desc: "Terjadwal di seluruh sesi aktif",
    color: "#1E4358",
  },
  {
    key: "paket",
    value: "84% Paket Soal Siap",
    desc: "Menunggu finalisasi 2 mapel draf",
    color: "#D05151",
  },
] as const;
