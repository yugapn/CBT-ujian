'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Search,
  Bell,
  LogOut,
  X,
  LayoutDashboard,
  Database,
  ClipboardList,
  MonitorCheck,
  FileBarChart2,
  Settings,
  UserCircle,
  BookOpen,
  FileSpreadsheet,
  Award,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
  AlertCircle,
  Info,
  CheckCircle2,
  Clock,
  LockKeyhole,
  Building2,
  FileText,
  Sparkles,
  BarChart3,
  Users,
  Layers,
  Check,
  XCircle,
  PanelLeftClose,
  PanelLeftOpen,
  FolderKanban,
  QrCode,
} from 'lucide-react';

/**
 * ============================================================================
 * 1. DATA AKUN DEMO (Sesuai Backlog F-001 s/d F-008, F-033)
 * ============================================================================
 */
const DEMO_ACCOUNTS = [
  {
    id: 'admin-1',
    role: 'admin',
    roleLabel: 'Admin Ujian',
    shortName: 'Hendra Wijaya',
    fullName: 'Hendra Wijaya',
    email: 'admin@smk.sch.id',
    password: 'demo123',
    initials: 'HW',
    subjects: [],
    description: 'Akses penuh manajemen ujian & pantau live',
  },
  {
    id: 'guru-2',
    role: 'guru',
    roleLabel: 'Guru • 2 Mapel',
    shortName: 'Budi Santoso, S.Pd',
    fullName: 'Budi Santoso, S.Pd',
    email: 'budi.santoso@guru.smk.id',
    password: 'demo123',
    initials: 'BS',
    subjects: ['PABP', 'DPK'],
    description: 'Dropdown pilih mapel aktif di header (PABP / DPK)',
  },
  {
    id: 'guru-1',
    role: 'guru',
    roleLabel: 'Guru • 1 Mapel',
    shortName: 'Siti Aminah, S.Pd',
    fullName: 'Siti Aminah, S.Pd',
    email: 'siti.aminah@guru.smk.id',
    password: 'demo123',
    initials: 'SA',
    subjects: ['PABP'],
    description: 'Chip statis mapel PABP (tanpa dropdown)',
  },
];

/**
 * ============================================================================
 * 2. KONFIGURASI MENU SIDEBAR
 * ============================================================================
 */
const ADMIN_MENUS = [
  { id: 'dashboard', label: 'Dashboard', title: 'Dashboard Utama', backlog: '', icon: LayoutDashboard },
  { id: 'master-data', label: 'Master Data', title: 'Master Data', backlog: 'F-009–F-014', icon: Database },
  { id: 'kelola-ujian', label: 'Kelola Ujian', title: 'Kelola Ujian', backlog: 'F-015–F-032', icon: ClipboardList },
  { id: 'pantau-ujian', label: 'Pantau Ujian', title: 'Pantau Ujian', backlog: 'F-088–F-098', icon: MonitorCheck },
  { id: 'laporan', label: 'Laporan & Hasil', title: 'Laporan & Hasil', backlog: 'F-099–F-103', icon: FileBarChart2 },
  { id: 'setting', label: 'Setting', title: 'Setting', backlog: 'F-104–F-105', icon: Settings },
  { id: 'profile', label: 'Profile', title: 'Profile', backlog: 'F-106', icon: UserCircle },
];

const GURU_MENUS = [
  { id: 'dashboard', label: 'Dashboard', title: 'Dashboard Utama', backlog: '', icon: LayoutDashboard },
  { id: 'kelola-soal', label: 'Kelola Soal', title: 'Kelola Soal', backlog: 'F-034–F-040', icon: BookOpen },
  { id: 'kisi-kisi', label: 'Kisi-kisi', title: 'Kisi-kisi', backlog: 'F-041–F-044', icon: FileSpreadsheet },
  { id: 'kelola-nilai', label: 'Kelola Nilai', title: 'Kelola Nilai', backlog: 'F-045–F-049', icon: Award },
  { id: 'jadwal-ujian', label: 'Jadwal Ujian', title: 'Jadwal Ujian', backlog: 'F-050', icon: CalendarDays },
  { id: 'profile', label: 'Profile', title: 'Profile', backlog: 'F-051', icon: UserCircle },
];

/**
 * ============================================================================
 * 3. STRIP KATEGORI IKON MINI
 * ============================================================================
 */
const ADMIN_CATEGORIES = [
  { id: 'all', label: 'Semua', icon: Layers, bg: '#112840', fg: '#CFE8E9' },
  { id: 'ujian', label: 'Ujian', icon: ClipboardList, bg: '#D05151', fg: '#FFFFFF' },
  { id: 'kelas', label: 'Kelas', icon: FolderKanban, bg: '#1E4358', fg: '#E1F5F5' },
  { id: 'mapel', label: 'Mapel', icon: BookOpen, bg: '#81B4B5', fg: '#112840' },
  { id: 'ruangan', label: 'Ruangan', icon: Building2, bg: '#CFE8E9', fg: '#1E4358' },
  { id: 'guru', label: 'Guru', icon: GraduationCap, bg: '#0E293D', fg: '#D9EFF0' },
  { id: 'siswa', label: 'Siswa', icon: Users, bg: '#D68583', fg: '#112840' },
  { id: 'laporan', label: 'Laporan', icon: FileBarChart2, bg: '#C9E4E6', fg: '#112840' },
];

const GURU_CATEGORIES = [
  { id: 'all', label: 'Semua', icon: Layers, bg: '#112840', fg: '#CFE8E9' },
  { id: 'soal', label: 'Soal', icon: BookOpen, bg: '#1E4358', fg: '#E1F5F5' },
  { id: 'kisi-kisi', label: 'Kisi-kisi', icon: FileSpreadsheet, bg: '#81B4B5', fg: '#112840' },
  { id: 'nilai', label: 'Nilai', icon: Award, bg: '#0E293D', fg: '#D9EFF0' },
  { id: 'jadwal', label: 'Jadwal', icon: CalendarDays, bg: '#CFE8E9', fg: '#1E4358' },
  { id: 'siap', label: 'Siap', icon: CheckCircle2, bg: '#12253C', fg: '#81B4B5' },
  { id: 'belum', label: 'Belum', icon: Clock, bg: '#D05151', fg: '#FFFFFF' },
  { id: 'analisis', label: 'Analisis', icon: BarChart3, bg: '#D68583', fg: '#112840' },
];

/**
 * ============================================================================
 * 4. DATA DUMMY KARTU COVER PORTRAIT (Admin & Guru Dinamis)
 * ============================================================================
 */
const ADMIN_COVER_CARDS = [
  {
    id: 'adm-1',
    title: 'ASAJ Genap 2026',
    subtitle: 'Berlangsung • 12 Ruang • 420 Siswa',
    status: 'Berlangsung',
    progress: 78,
    tags: ['ujian', 'ruangan', 'siswa', 'kelas'],
    coverBg: 'linear-gradient(155deg, #112840 0%, #1E4358 100%)',
    ribbon: '#D05151',
    accent: '#81B4B5',
    motif: 'grid',
    meta: [
      { label: 'Total Peserta', value: '420 Siswa' },
      { label: 'Ruangan Aktif', value: '12 Ruangan (R-01 s/d R-12)' },
      { label: 'Batas Pelanggaran', value: '3× (Auto-Kunci)' },
    ],
    description: 'Ujian Sumatif Akhir Jenjang Genap 2026 sedang berlangsung di 12 laboratorium komputer dengan pengawasan real-time.',
  },
  {
    id: 'adm-2',
    title: 'ASTS Ganjil',
    subtitle: 'Siap • 8 Ruang • 280 Siswa',
    status: 'Siap',
    progress: 100,
    tags: ['ujian', 'ruangan', 'mapel', 'siswa'],
    coverBg: 'linear-gradient(155deg, #1E4358 0%, #12253C 100%)',
    ribbon: '#81B4B5',
    accent: '#CFE8E9',
    motif: 'rings',
    meta: [
      { label: 'Total Peserta', value: '280 Siswa' },
      { label: 'Ruangan Disiapkan', value: '8 Ruangan' },
      { label: 'Status Paket Soal', value: 'Terverifikasi Lengkap' },
    ],
    description: 'Asesmen Sumatif Tengah Semester Ganjil telah siap diaktifkan. Seluruh paket soal dan jadwal pengawas sudah terkunci.',
  },
  {
    id: 'adm-3',
    title: 'Uji Kompetensi RPL',
    subtitle: 'Draf • 4 Ruang • 128 Siswa',
    status: 'Draf',
    progress: 45,
    tags: ['ujian', 'kelas', 'mapel'],
    coverBg: 'linear-gradient(155deg, #D05151 0%, #9E3434 100%)',
    ribbon: '#CFE8E9',
    accent: '#FFFFFF',
    motif: 'diagonal',
    meta: [
      { label: 'Total Peserta', value: '128 Siswa Kelas XII RPL' },
      { label: 'Ruangan', value: '4 Lab RPL' },
      { label: 'Catatan Admin', value: 'Menunggu finalisasi rubrik nilai' },
    ],
    description: 'Draf pelaksanaan Uji Kompetensi Keahlian jurusan RPL. Beberapa guru penguji sedang melengkapi daftar indikator penilaian.',
  },
  {
    id: 'adm-4',
    title: 'Tryout Kelas XII',
    subtitle: 'Selesai • 10 Ruang • 350 Siswa',
    status: 'Selesai',
    progress: 100,
    tags: ['ujian', 'laporan', 'siswa', 'kelas'],
    coverBg: 'linear-gradient(155deg, #81B4B5 0%, #1E4358 100%)',
    ribbon: '#112840',
    accent: '#FFFFFF',
    motif: 'waves',
    meta: [
      { label: 'Total Peserta', value: '350 Siswa' },
      { label: 'Ruangan Digunakan', value: '10 Ruangan' },
      { label: 'Berita Acara', value: 'Sudah Diarsipkan' },
    ],
    description: 'Seluruh sesi Tryout Kelas XII telah selesai dilaksanakan dan hasil nilai sudah direkap ke laporan sekolah.',
  },
  {
    id: 'adm-5',
    title: 'Kartu QR & Pengawas',
    subtitle: 'Siap • 24 Guru • 420 Kartu',
    status: 'Siap',
    progress: 100,
    tags: ['guru', 'ruangan', 'siswa', 'laporan'],
    coverBg: 'linear-gradient(155deg, #D68583 0%, #B85A58 100%)',
    ribbon: '#112840',
    accent: '#FFFFFF',
    motif: 'grid',
    meta: [
      { label: 'Kartu Siswa', value: '420 Kartu QR Unik' },
      { label: 'Tim Pengawas', value: '24 Guru Terjadwal' },
      { label: 'Status Cetak', value: 'Siap Distribusi PDF' },
    ],
    description: 'Kartu peserta ujian berbasis QR Code untuk verifikasi kehadiran di setiap ruangan telah selesai dibuat otomatis.',
  },
];

const getGuruCoverCards = (subject) => {
  const isDPK = subject === 'DPK';
  return [
    {
      id: 'gur-1',
      title: `Bank Soal ${subject} X`,
      subtitle: '40 Soal • Siap',
      status: 'Siap',
      progress: 100,
      tags: ['soal', 'siap', 'analisis'],
      coverBg: 'linear-gradient(155deg, #1E4358 0%, #112840 100%)',
      ribbon: '#81B4B5',
      accent: '#CFE8E9',
      motif: 'rings',
      meta: [
        { label: 'Mata Pelajaran', value: subject },
        { label: 'Jumlah Soal', value: '40 / 40 Butir' },
        { label: 'Status', value: 'Siap Diaktifkan Admin' },
      ],
      description: `Paket bank soal lengkap untuk mata pelajaran ${subject} kelas X telah selesai diinput dan divalidasi.`,
    },
    {
      id: 'gur-2',
      title: 'Paket Kelas XI RPL',
      subtitle: '35 Soal • Belum Submit',
      status: 'Belum',
      progress: 72,
      tags: ['soal', 'belum'],
      coverBg: 'linear-gradient(155deg, #D05151 0%, #8C2D2D 100%)',
      ribbon: '#CFE8E9',
      accent: '#FFFFFF',
      motif: 'diagonal',
      meta: [
        { label: 'Mata Pelajaran', value: subject },
        { label: 'Progres Input', value: '25 / 35 Butir Tersimpan' },
        { label: 'Batas Submit', value: 'Besok, 23:59 WIB' },
      ],
      description: `Paket soal ${subject} untuk kelas XI RPL masih tersimpan sebagai draf. Harap segera submit sebelum tenggat.`,
    },
    {
      id: 'gur-3',
      title: 'Kisi-kisi ASAJ',
      subtitle: '8 Indikator • Terbit',
      status: 'Terbit',
      progress: 100,
      tags: ['kisi-kisi', 'siap'],
      coverBg: 'linear-gradient(155deg, #81B4B5 0%, #1E4358 100%)',
      ribbon: '#112840',
      accent: '#FFFFFF',
      motif: 'waves',
      meta: [
        { label: 'Mata Pelajaran', value: subject },
        { label: 'Total Indikator', value: '8 Indikator Materi' },
        { label: 'Format', value: 'PDF Tanpa Kunci & Nomor Urut' },
      ],
      description: `Dokumen kisi-kisi ASAJ untuk mata pelajaran ${subject} telah diterbitkan dan dapat diunduh siswa.`,
    },
    {
      id: 'gur-4',
      title: 'Rekap Nilai XII',
      subtitle: `Rata-rata ${isDPK ? '87.2' : '84.5'} • Ditahan`,
      status: 'Ditahan',
      progress: 92,
      tags: ['nilai', 'analisis'],
      coverBg: 'linear-gradient(155deg, #112840 0%, #0E293D 100%)',
      ribbon: '#D68583',
      accent: '#81B4B5',
      motif: 'grid',
      meta: [
        { label: 'Mata Pelajaran', value: subject },
        { label: 'Rata-rata Nilai', value: isDPK ? '87.2' : '84.5' },
        { label: 'Visibilitas Siswa', value: 'Ditahan oleh Guru' },
      ],
      description: `Rekapitulasi nilai kelas XII untuk mapel ${subject}. Nilai masih ditahan dan belum diumumkan ke aplikasi siswa.`,
    },
    {
      id: 'gur-5',
      title: 'Jadwal Mengawas',
      subtitle: `Ruang ${isDPK ? 'R-07' : 'R-04'} • Sesi 1`,
      status: 'Terjadwal',
      progress: 100,
      tags: ['jadwal', 'siap'],
      coverBg: 'linear-gradient(155deg, #D68583 0%, #B85A58 100%)',
      ribbon: '#112840',
      accent: '#FFFFFF',
      motif: 'rings',
      meta: [
        { label: 'Lokasi Ruang', value: isDPK ? 'Lab R-07' : 'Lab R-04' },
        { label: 'Waktu Sesi', value: 'Sesi 1 (07.30 – 09.30 WIB)' },
        { label: 'Peran', value: 'Pengawas Ruangan Utama' },
      ],
      description: `Anda ditugaskan mengawas pelaksanaan ujian pada ruang ${isDPK ? 'R-07' : 'R-04'} sesi pertama.`,
    },
  ];
};

const INITIAL_ADMIN_NOTIFS = [
  { id: 'n1', name: 'Rizky Pratama', room: 'R-04', className: 'XII TKJ 1', reason: 'Keluar aplikasi (3×)', time: '1 mnt lalu', status: 'pending' },
  { id: 'n2', name: 'Nadia Safitri', room: 'R-07', className: 'XI RPL 2', reason: 'Split screen terdeteksi', time: '3 mnt lalu', status: 'pending' },
  { id: 'n3', name: 'Fajar Hidayat', room: 'R-11', className: 'X KA 3', reason: 'Notifikasi melayang (3×)', time: '6 mnt lalu', status: 'pending' },
];

/**
 * ============================================================================
 * 5. CUSTOM CSS KEYFRAMES (Animasi Halus Login & Concave Notch Sidebar)
 * ============================================================================
 */
function GlobalStyles() {
  return (
    <style>{`
      @keyframes gradientShift {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes sway {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(5deg); }
      }
      @keyframes swayReverse {
        0%, 100% { transform: rotate(0deg); }
        50% { transform: rotate(-6deg); }
      }
      @keyframes steam {
        0% { transform: translateY(0px) scaleX(1); opacity: 0; }
        25% { opacity: 0.6; }
        70% { opacity: 0.25; }
        100% { transform: translateY(-22px) scaleX(1.25); opacity: 0; }
      }
      @keyframes gentleFlutter {
        0%, 100% { transform: rotate(-5deg); }
        50% { transform: rotate(-2deg); }
      }
      @keyframes spotlightPulse {
        0%, 100% { opacity: 0.78; }
        50% { opacity: 1; }
      }
      @keyframes moteDrift {
        0%, 100% { transform: translate(0px, 0px); opacity: 0.28; }
        50% { transform: translate(8px, -14px); opacity: 0.8; }
      }
      @keyframes floatSlow {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(-10px) rotate(2.5deg); }
      }
      @keyframes floatSlowReverse {
        0%, 100% { transform: translateY(0px) rotate(0deg); }
        50% { transform: translateY(10px) rotate(-2deg); }
      }
      @keyframes spinVerySlow {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
      @keyframes bookFloat {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-6px); }
      }

      .anim-gradient { background-size: 200% 200%; animation: gradientShift 18s ease-in-out infinite; }
      .anim-sway { transform-origin: 0px 0px; animation: sway 4.5s ease-in-out infinite; }
      .anim-sway-rev { transform-origin: 0px 0px; animation: swayReverse 5.3s ease-in-out infinite; }
      .anim-steam-1 { animation: steam 3.2s ease-out infinite; }
      .anim-steam-2 { animation: steam 3.8s ease-out 1.1s infinite; }
      .anim-steam-3 { animation: steam 3.5s ease-out 2.1s infinite; }
      .anim-flutter { transform-origin: 30px 4px; animation: gentleFlutter 4.6s ease-in-out infinite; }
      .anim-spotlight { animation: spotlightPulse 5s ease-in-out infinite; }
      .anim-mote-1 { animation: moteDrift 6s ease-in-out infinite; }
      .anim-mote-2 { animation: moteDrift 7.4s ease-in-out 1.4s infinite; }
      .anim-mote-3 { animation: moteDrift 5.8s ease-in-out 2.6s infinite; }
      .anim-float-a { animation: floatSlow 11s ease-in-out infinite; }
      .anim-float-b { animation: floatSlowReverse 13s ease-in-out infinite; }
      .anim-spin-slow { transform-origin: center; animation: spinVerySlow 38s linear infinite; }
      .anim-book-float { animation: bookFloat 5s ease-in-out infinite; }

      .no-scrollbar::-webkit-scrollbar { display: none; }
      .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

      @media (prefers-reduced-motion: reduce) {
        .anim-gradient, .anim-sway, .anim-sway-rev,
        .anim-steam-1, .anim-steam-2, .anim-steam-3,
        .anim-flutter, .anim-spotlight,
        .anim-mote-1, .anim-mote-2, .anim-mote-3,
        .anim-float-a, .anim-float-b, .anim-spin-slow, .anim-book-float {
          animation: none !important;
        }
      }
    `}</style>
  );
}

/**
 * ============================================================================
 * 6. BACKGROUND DOODLE SEKOLAH BERGERAK (SVG)
 * ============================================================================
 */
function SchoolDoodleBackground({ isDark }) {
  const strokeColor = isDark ? '#81B4B5' : '#1E4358';
  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden select-none transition-opacity duration-500 ${
        isDark ? 'opacity-[0.14]' : 'opacity-[0.13]'
      }`}
      aria-hidden="true"
    >
      <svg className="h-full w-full" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice">
        <g className="anim-float-a" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {/* Topi Toga */}
          <g transform="translate(80, 90) rotate(-10)">
            <polygon points="34,6 68,20 34,34 0,20" />
            <path d="M16,27 L16,42 C16,48 52,48 52,42 L52,27" />
            <line x1="68" y1="20" x2="68" y2="44" />
            <circle cx="68" cy="46" r="2.5" />
          </g>
          {/* Buku Terbuka */}
          <g transform="translate(990, 80) rotate(8)">
            <path d="M6,10 C18,6 28,10 34,16 L34,48 C28,42 18,38 6,42 Z" />
            <path d="M62,10 C50,6 40,10 34,16 L34,48 C40,42 50,38 62,42 Z" />
            <line x1="12" y1="22" x2="27" y2="25" />
            <line x1="41" y1="25" x2="56" y2="22" />
          </g>
          {/* Penggaris */}
          <g transform="translate(140, 620) rotate(-16)">
            <rect x="0" y="0" width="84" height="22" rx="3" />
            <line x1="14" y1="0" x2="14" y2="9" />
            <line x1="28" y1="0" x2="28" y2="12" />
            <line x1="42" y1="0" x2="42" y2="9" />
            <line x1="56" y1="0" x2="56" y2="12" />
            <line x1="70" y1="0" x2="70" y2="9" />
          </g>
          <text x="540" y="75" fill={strokeColor} fontSize="34" fontFamily="serif" fontStyle="italic">∑</text>
          <text x="1080" y="540" fill={strokeColor} fontSize="32" fontFamily="serif">π</text>
        </g>

        <g className="anim-float-b" fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {/* Pensil */}
          <g transform="translate(65, 360) rotate(28)">
            <rect x="0" y="0" width="14" height="62" rx="2" />
            <polygon points="0,62 14,62 7,78" />
            <line x1="0" y1="12" x2="14" y2="12" />
          </g>
          {/* Busur Derajat */}
          <g transform="translate(940, 640) rotate(-8)">
            <path d="M0,42 A42,42 0 0,1 84,42 Z" />
            <path d="M20,42 A22,22 0 0,1 64,42" />
            <line x1="42" y1="0" x2="42" y2="10" />
          </g>
          {/* Bola Lampu */}
          <g transform="translate(1090, 290) rotate(-10)">
            <path d="M20,4 A16,16 0 0,0 10,32 C12,35 13,38 13,42 L27,42 C27,38 28,35 30,32 A16,16 0 0,0 20,4 Z" />
            <line x1="14" y1="47" x2="26" y2="47" />
          </g>
          <text x="640" y="745" fill={strokeColor} fontSize="30" fontFamily="sans-serif">√</text>
        </g>

        <g transform="translate(600, 400)">
          <circle className="anim-spin-slow" r="320" fill="none" stroke={strokeColor} strokeWidth="1.5" strokeDasharray="10 14" />
        </g>
      </svg>
    </div>
  );
}

/**
 * ============================================================================
 * 7. ILUSTRASI MEJA KERJA SEKOLAH SVG TOP-DOWN (DENGAN ANIMASI HIDUP)
 * ============================================================================
 */
function SchoolDeskIllustration({ isDark }) {
  return (
    <svg
      viewBox="0 0 560 440"
      className="h-full w-full select-none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={isDark ? 'Ilustrasi meja kerja sekolah mode gelap' : 'Ilustrasi meja kerja sekolah mode terang'}
    >
      <defs>
        <linearGradient id="monitorSpotlight" x1="50%" y1="15%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#D9EFF0" stopOpacity="0.50" />
          <stop offset="45%" stopColor="#81B4B5" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0E293D" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="deskSurfaceLight" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E1F5F5" />
          <stop offset="100%" stopColor="#F5F9F8" />
        </linearGradient>
        <linearGradient id="deskSurfaceDark" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0E293D" />
          <stop offset="100%" stopColor="#112840" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="560" height="440" fill={isDark ? 'url(#deskSurfaceDark)' : 'url(#deskSurfaceLight)'} />

      <g opacity={isDark ? '0.12' : '0.35'} stroke={isDark ? '#81B4B5' : '#C9E4E6'} strokeWidth="1.2">
        <line x1="0" y1="60" x2="560" y2="54" />
        <line x1="0" y1="140" x2="560" y2="146" />
        <line x1="0" y1="225" x2="560" y2="219" />
        <line x1="0" y1="315" x2="560" y2="321" />
        <line x1="0" y1="395" x2="560" y2="389" />
      </g>

      {/* Pot Tanaman dengan Daun Bergoyang */}
      <g transform="translate(95, 76)">
        <circle cx="4" cy="10" r="38" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <circle cx="0" cy="0" r="36" fill={isDark ? '#1E4358' : '#FFFFFF'} stroke={isDark ? '#81B4B5' : '#C9E4E6'} strokeWidth="2.5" />
        <circle cx="0" cy="0" r="29" fill={isDark ? '#112840' : '#E1F5F5'} />
        <g className="anim-sway">
          <path d="M0,0 C-12,-28 -30,-30 -32,-8 C-26,6 -8,6 0,0 Z" fill="#81B4B5" opacity="0.9" />
          <path d="M0,0 C26,6 28,26 6,28 C-4,22 -4,8 0,0 Z" fill="#1E4358" opacity="0.92" />
        </g>
        <g className="anim-sway-rev">
          <path d="M0,0 C12,-28 32,-26 28,-6 C20,8 6,6 0,0 Z" fill={isDark ? '#CFE8E9' : '#81B4B5'} />
          <path d="M0,0 C-24,8 -22,30 -2,28 C6,22 4,8 0,0 Z" fill={isDark ? '#81B4B5' : '#1E4358'} opacity="0.85" />
        </g>
        <circle cx="0" cy="0" r="4" fill="#112840" />
      </g>

      {/* Lembar Kertas Jadwal */}
      <g transform="translate(388, 30) rotate(12)">
        <rect x="6" y="10" width="128" height="158" rx="6" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.65" />
        <rect x="0" y="0" width="128" height="158" rx="6" fill={isDark ? '#D9EFF0' : '#FFFFFF'} stroke={isDark ? '#81B4B5' : '#C9E4E6'} strokeWidth="1.5" />
        <rect x="14" y="16" width="60" height="7" rx="3.5" fill="#1E4358" opacity="0.85" />
        <rect x="14" y="32" width="100" height="4" rx="2" fill="#98A1A1" opacity="0.6" />
        <rect x="14" y="42" width="88" height="4" rx="2" fill="#98A1A1" opacity="0.5" />
        <rect x="14" y="56" width="96" height="8" rx="2" fill="#D68583" opacity="0.5" />
        <rect x="14" y="72" width="84" height="8" rx="2" fill="#81B4B5" opacity="0.5" />
        <g transform="translate(16, 108)">
          <rect x="0" y="16" width="14" height="22" rx="2" fill="#D05151" />
          <rect x="22" y="6" width="14" height="32" rx="2" fill="#81B4B5" />
          <rect x="44" y="12" width="14" height="26" rx="2" fill="#D68583" />
          <rect x="66" y="2" width="14" height="36" rx="2" fill="#1E4358" />
          <line x1="-2" y1="40" x2="90" y2="40" stroke="#98A1A1" strokeWidth="1.2" />
        </g>
      </g>

      {/* Binder Merah + Sticky Note Bergetar Halus */}
      <g transform="translate(30, 180) rotate(-3)">
        <rect x="8" y="10" width="118" height="176" rx="10" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <rect x="0" y="0" width="118" height="176" rx="10" fill="#D05151" />
        <rect x="0" y="0" width="22" height="176" rx="6" fill="#112840" opacity="0.22" />
        <rect x="10" y="42" width="20" height="7" rx="3.5" fill="#E1F5F5" stroke="#1E4358" strokeWidth="1" />
        <rect x="10" y="124" width="20" height="7" rx="3.5" fill="#E1F5F5" stroke="#1E4358" strokeWidth="1" />
        <rect x="92" y="-12" width="18" height="16" rx="3" fill="#81B4B5" />
        <g transform="translate(40, 56)" className="anim-flutter">
          <rect x="2" y="4" width="60" height="58" rx="3" fill="#0E293D" opacity="0.22" />
          <rect x="0" y="0" width="60" height="58" rx="3" fill="#F5F9F8" />
          <rect x="0" y="0" width="60" height="9" rx="2" fill="#D68583" />
          <text x="30" y="34" textAnchor="middle" fill="#112840" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
            Penting!
          </text>
          <line x1="12" y1="44" x2="48" y2="44" stroke="#1E4358" strokeWidth="1.2" opacity="0.45" />
        </g>
      </g>

      {/* Buku Catatan Deep Blue */}
      <g transform="translate(418, 224) rotate(2)">
        <rect x="6" y="8" width="102" height="132" rx="10" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <rect x="0" y="0" width="102" height="132" rx="10" fill="#1E4358" />
        <rect x="0" y="0" width="12" height="132" rx="4" fill="#112840" />
        <g transform="translate(54, 58)">
          <circle cx="0" cy="0" r="24" fill="#D9EFF0" opacity="0.16" />
          <path d="M0,-18 C8,-8 10,6 0,16 C-10,6 -8,-8 0,-18 Z" fill="#FFFFFF" />
          <path d="M0,-18 C4,-12 6,-6 6,-2 L-6,-2 C-6,-6 -4,-12 0,-18 Z" fill="#D05151" />
          <circle cx="0" cy="3" r="3.5" fill="#81B4B5" />
        </g>
        <rect x="74" y="130" width="8" height="12" fill="#D05151" />
      </g>

      {/* Monitor */}
      <g transform="translate(154, 38)">
        <polygon points="10,12 246,12 224,108 32,108" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <polygon points="0,0 256,0 232,102 24,102" fill="#1E4358" stroke={isDark ? '#81B4B5' : '#112840'} strokeWidth="2" />
        <polygon points="10,9 246,9 224,93 32,93" fill={isDark ? '#E1F5F5' : '#FFFFFF'} />
        <rect x="34" y="18" width="188" height="10" rx="3" fill="#1E4358" opacity="0.2" />
        <circle cx="44" cy="23" r="2.5" fill="#D05151" />
        <circle cx="53" cy="23" r="2.5" fill="#81B4B5" />
        <circle cx="62" cy="23" r="2.5" fill="#1E4358" />
        <rect x="38" y="36" width="118" height="46" rx="4" fill="#F5F9F8" stroke="#C9E4E6" strokeWidth="1" />
        <rect x="46" y="44" width="90" height="5" rx="2.5" fill="#112840" opacity="0.45" />
        <rect x="46" y="54" width="100" height="4" rx="2" fill="#98A1A1" opacity="0.5" />
        <rect x="46" y="62" width="76" height="4" rx="2" fill="#98A1A1" opacity="0.5" />
        <rect x="46" y="70" width="44" height="6" rx="3" fill="#81B4B5" opacity="0.8" />
        <rect x="164" y="36" width="52" height="46" rx="4" fill="#CFE8E9" opacity="0.85" />
        <rect x="171" y="44" width="10" height="10" rx="2" fill="#1E4358" opacity="0.65" />
        <rect x="185" y="44" width="10" height="10" rx="2" fill="#81B4B5" />
        <rect x="199" y="44" width="10" height="10" rx="2" fill="#D05151" opacity="0.8" />
      </g>

      {/* Keyboard */}
      <g transform="translate(158, 174)">
        <rect x="4" y="6" width="244" height="84" rx="8" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <rect x="0" y="0" width="244" height="84" rx="8" fill="#112840" stroke="#1E4358" strokeWidth="1.5" />
        {[0, 1, 2, 3].map((row) => (
          <g key={row} transform={`translate(12, ${12 + row * 16})`}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((col) => {
              const w = row === 3 && col === 3 ? 66 : 16;
              if (row === 3 && col > 3 && col < 7) return null;
              const xPos = row === 3 && col >= 7 ? col * 20 - 12 : col * 20;
              return <rect key={col} x={xPos} y={0} width={w} height={11} rx="2.5" fill="#1E4358" opacity="0.95" />;
            })}
          </g>
        ))}
        <circle cx="222" cy="8" r="2" fill="#81B4B5" />
        <circle cx="230" cy="8" r="2" fill="#D05151" />
      </g>

      {/* Smartphone QR */}
      <g transform="translate(216, 294) rotate(-20)">
        <rect x="4" y="6" width="56" height="92" rx="10" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.7" />
        <rect x="0" y="0" width="56" height="92" rx="10" fill="#112840" stroke="#1E4358" strokeWidth="1.5" />
        <rect x="4" y="8" width="48" height="74" rx="5" fill={isDark ? '#E1F5F5' : '#FFFFFF'} />
        <g transform="translate(13, 24)">
          <rect x="0" y="0" width="30" height="30" rx="3" fill="#F5F9F8" stroke="#C9E4E6" />
          <rect x="4" y="4" width="8" height="8" fill="#112840" />
          <rect x="18" y="4" width="8" height="8" fill="#112840" />
          <rect x="4" y="18" width="8" height="8" fill="#112840" />
          <rect x="18" y="18" width="4" height="4" fill="#D05151" />
          <rect x="13" y="13" width="4" height="4" fill="#81B4B5" />
        </g>
      </g>

      {/* Cangkir Kopi + Uap Naik */}
      <g transform="translate(324, 344)">
        <circle cx="4" cy="8" r="29" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.65" />
        <rect x="-38" y="-4" width="16" height="8" rx="4" fill="#FFFFFF" stroke="#C9E4E6" strokeWidth="1.2" />
        <circle cx="0" cy="0" r="27" fill="#FFFFFF" stroke="#C9E4E6" strokeWidth="1.5" />
        <circle cx="0" cy="0" r="21" fill="#112840" opacity="0.82" />
        <circle cx="0" cy="0" r="15" fill="#1E4358" opacity="0.5" />
        <path className="anim-steam-1" d="M-8,-14 Q-12,-24 -6,-32" fill="none" stroke={isDark ? '#CFE8E9' : '#81B4B5'} strokeWidth="2" strokeLinecap="round" />
        <path className="anim-steam-2" d="M0,-16 Q4,-26 -2,-35" fill="none" stroke={isDark ? '#E1F5F5' : '#81B4B5'} strokeWidth="2" strokeLinecap="round" />
        <path className="anim-steam-3" d="M8,-14 Q12,-24 6,-32" fill="none" stroke={isDark ? '#CFE8E9' : '#81B4B5'} strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Mouse */}
      <g transform="translate(362, 274)">
        <ellipse cx="22" cy="36" rx="20" ry="30" fill={isDark ? '#0E293D' : '#C9E4E6'} opacity="0.65" />
        <ellipse cx="19" cy="30" rx="19" ry="30" fill="#112840" stroke="#1E4358" strokeWidth="1.5" />
        <line x1="19" y1="2" x2="19" y2="26" stroke="#1E4358" strokeWidth="1.5" />
        <rect x="17" y="10" width="4" height="10" rx="2" fill="#81B4B5" />
      </g>

      {/* Spotlight Monitor & Bokeh Khusus Dark Mode */}
      {isDark && (
        <g style={{ pointerEvents: 'none' }}>
          <polygon className="anim-spotlight" points="186,131 378,131 535,440 30,440" fill="url(#monitorSpotlight)" />
          <circle className="anim-mote-1" cx="250" cy="220" r="3" fill="#CFE8E9" />
          <circle className="anim-mote-2" cx="310" cy="290" r="2.2" fill="#81B4B5" />
          <circle className="anim-mote-3" cx="220" cy="330" r="2.8" fill="#D9EFF0" />
        </g>
      )}
    </svg>
  );
}

/**
 * ============================================================================
 * 8. ILUSTRASI TUMPUKAN BUKU SVG (BOTTOM HIGHLIGHT BENTO CARD)
 * ============================================================================
 */
function StackedBooksIllustration({ isDark }) {
  return (
    <div className="relative flex items-center justify-center">
      {isDark && (
        <div
          className="pointer-events-none absolute h-36 w-36 rounded-full blur-2xl"
          style={{ background: 'radial-gradient(circle, rgba(129,180,181,0.35) 0%, rgba(17,40,64,0) 70%)' }}
        />
      )}
      <svg viewBox="0 0 210 175" className="relative z-10 h-36 w-44 sm:h-40 sm:w-48 anim-book-float" role="img" aria-label="Tumpukan buku modul ujian">
        <ellipse cx="105" cy="164" rx="82" ry="8" fill={isDark ? '#0E293D' : '#1E4358'} opacity="0.22" />
        <g transform="translate(22, 134)">
          <rect x="0" y="0" width="166" height="24" rx="6" fill="#112840" />
          <rect x="12" y="4" width="142" height="16" rx="3" fill="#F5F9F8" />
        </g>
        <g transform="translate(30, 108)">
          <rect x="0" y="0" width="150" height="26" rx="6" fill="#81B4B5" />
          <rect x="8" y="4" width="134" height="18" rx="3" fill="#1E4358" opacity="0.22" />
          <rect x="122" y="14" width="12" height="20" rx="2" fill="#D05151" />
        </g>
        <g transform="translate(18, 82)">
          <rect x="0" y="0" width="174" height="26" rx="6" fill="#D05151" />
          <rect x="12" y="5" width="150" height="16" rx="3" fill="#FFFFFF" opacity="0.92" />
          <rect x="34" y="14" width="11" height="22" rx="2" fill="#CFE8E9" />
        </g>
        <g transform="translate(36, 56)">
          <rect x="0" y="0" width="138" height="26" rx="6" fill="#1E4358" />
          <rect x="18" y="10" width="46" height="4" rx="2" fill="#FFFFFF" opacity="0.7" />
        </g>
        <g transform="translate(28, 32)">
          <rect x="0" y="0" width="154" height="24" rx="6" fill="#D68583" />
          <rect x="12" y="4" width="130" height="16" rx="3" fill="#FFFFFF" opacity="0.9" />
          <rect x="104" y="12" width="11" height="20" rx="2" fill="#112840" />
        </g>
        <g transform="translate(42, 10)">
          <rect x="0" y="0" width="126" height="22" rx="6" fill="#CFE8E9" stroke="#1E4358" strokeWidth="1.2" />
          <rect x="18" y="8" width="60" height="5" rx="2.5" fill="#1E4358" opacity="0.65" />
          <circle cx="102" cy="11" r="4" fill="#D05151" />
        </g>
      </svg>
    </div>
  );
}

/**
 * ============================================================================
 * 9. SWITCH MODE PILL (MATAHARI / BULAN)
 * ============================================================================
 */
function ThemeTogglePill({ isDark, onToggle, compact = false }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle tema terang dan gelap"
      className={`relative inline-flex items-center rounded-full border p-1 transition-all duration-300 cursor-pointer ${
        compact ? 'h-9 w-[66px]' : 'h-10 w-[132px]'
      } ${
        isDark
          ? 'border-[#81B4B5]/40 bg-[#0E293D] text-[#E1F5F5]'
          : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#112840] shadow-sm'
      }`}
    >
      <span
        className={`absolute top-1 bottom-1 w-7 rounded-full transition-transform duration-300 ease-out ${
          isDark ? 'translate-x-[30px] bg-[#D05151] shadow-md' : 'translate-x-0 bg-[#CFE8E9]'
        }`}
      />
      <span className="relative z-10 flex h-7 w-7 items-center justify-center">
        <Sun className={`h-3.5 w-3.5 ${!isDark ? 'text-[#1E4358]' : 'text-[#98A1A1]'}`} />
      </span>
      <span className="relative z-10 flex h-7 w-7 items-center justify-center ml-0.5">
        <Moon className={`h-3.5 w-3.5 ${isDark ? 'text-[#FFFFFF]' : 'text-[#98A1A1]'}`} />
      </span>
      {!compact && (
        <span className="relative z-10 ml-1.5 text-[11px] font-bold tracking-tight whitespace-nowrap">
          {isDark ? 'Gelap' : 'Terang'}
        </span>
      )}
    </button>
  );
}

/**
 * ============================================================================
 * 10. HALAMAN LOGIN (F-001 s/d F-008)
 * ============================================================================
 */
function LoginPage({ isDark, onToggleTheme, onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPass = password.trim();

    if (!trimmedEmail || !trimmedPass) {
      setErrorMsg('Email dan password wajib diisi.');
      return;
    }

    const found = DEMO_ACCOUNTS.find(
      (acc) => acc.email.toLowerCase() === trimmedEmail && acc.password === trimmedPass
    );

    if (!found) {
      setErrorMsg('Email atau password tidak sesuai. Silakan gunakan salah satu akun demo di bawah.');
      return;
    }

    onLoginSuccess(found);
  };

  const handleDemoQuickLogin = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    setErrorMsg('');
    onLoginSuccess(acc);
  };

  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center p-4 sm:p-6 lg:p-8 anim-gradient transition-colors duration-500"
      style={{
        backgroundImage: isDark
          ? 'linear-gradient(135deg, #0E293D 0%, #112840 38%, #1E4358 72%, #12253C 100%)'
          : 'linear-gradient(135deg, #CFE8E9 0%, #E1F5F5 50%, #D9EFF0 100%)',
      }}
    >
      <SchoolDoodleBackground isDark={isDark} />

      <div className="fixed top-4 right-4 z-30 sm:top-6 sm:right-6">
        <ThemeTogglePill isDark={isDark} onToggle={onToggleTheme} />
      </div>

      <div
        className={`relative z-10 grid w-full max-w-[1080px] overflow-hidden rounded-[28px] border shadow-2xl transition-all duration-500 lg:grid-cols-12 ${
          isDark ? 'border-[#81B4B5]/25 bg-[#12253C]/95' : 'border-[#C9E4E6] bg-[#FFFFFF]'
        }`}
      >
        {/* KIRI: Ilustrasi Meja Sekolah */}
        <div className={`relative flex flex-col justify-between overflow-hidden lg:col-span-6 ${isDark ? 'bg-[#0E293D]' : 'bg-[#E1F5F5]'}`}>
          <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-6 pt-6 sm:px-8">
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-md ${isDark ? 'bg-[#D05151] text-[#FFFFFF]' : 'bg-[#1E4358] text-[#FFFFFF]'}`}>
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className={`text-lg font-extrabold leading-tight tracking-tight ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                  SaksiUjian
                </h2>
                <p className={`text-xs font-medium ${isDark ? 'text-[#81B4B5]' : 'text-[#1E4358]'}`}>
                  Sistem CBT Sekolah
                </p>
              </div>
            </div>
            <span className={`rounded-full px-3 py-1 text-[11px] font-semibold border ${isDark ? 'border-[#81B4B5]/30 bg-[#112840]/80 text-[#CFE8E9]' : 'border-[#C9E4E6] bg-[#FFFFFF]/90 text-[#1E4358]'}`}>
              Portal Admin &amp; Guru
            </span>
          </div>

          <div className="relative z-10 flex-1 flex items-center justify-center pt-2 lg:pr-6">
            <SchoolDeskIllustration isDark={isDark} />
          </div>

          <svg viewBox="0 0 60 560" preserveAspectRatio="none" className="pointer-events-none hidden lg:block absolute top-0 right-0 h-full w-12 z-20" aria-hidden="true">
            <path d="M60,0 L60,560 L0,560 C42,460 12,350 40,250 C62,165 10,80 34,0 Z" fill={isDark ? '#12253C' : '#FFFFFF'} />
          </svg>
        </div>

        {/* KANAN: Form Masuk */}
        <div className={`flex flex-col justify-center px-6 py-8 sm:px-10 sm:py-10 lg:col-span-6 ${isDark ? 'bg-[#12253C]' : 'bg-[#FFFFFF]'}`}>
          <div className="mx-auto w-full max-w-md">
            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
              Masuk ke SaksiUjian
            </h1>
            <p className={`mt-1.5 text-sm ${isDark ? 'text-[#98A1A1]' : 'text-[#1E4358]/80'}`}>
              Silakan masuk menggunakan akun sekolah Anda
            </p>

            {errorMsg && (
              <div className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${isDark ? 'border-[#D05151]/50 bg-[#D05151]/15 text-[#FFFFFF]' : 'border-[#D68583] bg-[#D05151]/10 text-[#D05151]'}`}>
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D05151]" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#CFE8E9]' : 'text-[#112840]'}`}>
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A1A1]" />
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@smk.sch.id"
                    className={`w-full rounded-full border py-3 pl-11 pr-4 text-sm outline-none transition-all ${
                      isDark
                        ? 'border-[#1E4358] bg-[#0E293D] text-[#FFFFFF] placeholder-[#98A1A1]/70 focus:border-[#81B4B5]'
                        : 'border-[#C9E4E6] bg-[#F5F9F8] text-[#112840] placeholder-[#98A1A1] focus:border-[#1E4358] focus:bg-[#FFFFFF]'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className={`mb-1.5 block text-xs font-semibold ${isDark ? 'text-[#CFE8E9]' : 'text-[#112840]'}`}>
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98A1A1]" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className={`w-full rounded-full border py-3 pl-11 pr-11 text-sm outline-none transition-all ${
                      isDark
                        ? 'border-[#1E4358] bg-[#0E293D] text-[#FFFFFF] placeholder-[#98A1A1]/70 focus:border-[#81B4B5]'
                        : 'border-[#C9E4E6] bg-[#F5F9F8] text-[#112840] placeholder-[#98A1A1] focus:border-[#1E4358] focus:bg-[#FFFFFF]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#98A1A1] hover:text-[#81B4B5] cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 w-full rounded-full py-3 text-sm font-bold text-[#FFFFFF] shadow-lg transition-all hover:opacity-95 active:scale-[0.99] cursor-pointer"
                style={{
                  backgroundImage: isDark
                    ? 'linear-gradient(135deg, #D05151 0%, #D68583 100%)'
                    : 'linear-gradient(135deg, #1E4358 0%, #112840 100%)',
                }}
              >
                Masuk
              </button>
            </form>

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => setInfoModalOpen(true)}
                className={`text-xs font-semibold underline-offset-4 hover:underline cursor-pointer ${
                  isDark ? 'text-[#81B4B5]' : 'text-[#1E4358]'
                }`}
              >
                Info Pembuatan Akun (F-006 / F-008)
              </button>
            </div>

            <div className="my-5 flex items-center gap-3">
              <div className={`h-px flex-1 ${isDark ? 'bg-[#1E4358]' : 'bg-[#C9E4E6]'}`} />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#98A1A1]">Akun Demo</span>
              <div className={`h-px flex-1 ${isDark ? 'bg-[#1E4358]' : 'bg-[#C9E4E6]'}`} />
            </div>

            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const isAdmin = acc.role === 'admin';
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleDemoQuickLogin(acc)}
                    className={`group flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                      isDark
                        ? 'border-[#1E4358] bg-[#0E293D]/80 hover:border-[#81B4B5]/60 hover:bg-[#1E4358]/50'
                        : 'border-[#C9E4E6] bg-[#F5F9F8] hover:border-[#81B4B5] hover:bg-[#E1F5F5]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                          isAdmin
                            ? 'bg-[#D05151]/15 text-[#D05151]'
                            : isDark
                            ? 'bg-[#81B4B5]/20 text-[#CFE8E9]'
                            : 'bg-[#CFE8E9] text-[#1E4358]'
                        }`}
                      >
                        {isAdmin ? <ShieldCheck className="h-4 w-4" /> : <GraduationCap className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <span className={`block truncate text-xs font-bold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                          {isAdmin ? 'Admin Ujian' : acc.subjects.length === 2 ? 'Guru 2 Mapel (PABP & DPK)' : 'Guru 1 Mapel (PABP)'}
                        </span>
                        <p className="truncate text-[11px] text-[#98A1A1]">
                          {acc.email} &bull; {acc.password}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors ${
                        isDark
                          ? 'bg-[#1E4358] text-[#CFE8E9] group-hover:bg-[#D05151] group-hover:text-[#FFFFFF]'
                          : 'bg-[#FFFFFF] text-[#1E4358] border border-[#C9E4E6] group-hover:bg-[#1E4358] group-hover:text-[#FFFFFF]'
                      }`}
                    >
                      Masuk
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Info Pembuatan Akun (Dark Navy + Coral Red) */}
      {infoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#0E293D]/75 backdrop-blur-xs" onClick={() => setInfoModalOpen(false)} />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-[#81B4B5]/30 bg-[#112840] p-6 text-[#FFFFFF] shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D05151] text-[#FFFFFF]">
                  <Info className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">Info Pembuatan Akun</h3>
                  <p className="text-[11px] text-[#81B4B5]">Kebijakan Akses SaksiUjian (F-006 / F-008)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInfoModalOpen(false)}
                className="rounded-full p-1.5 text-[#CFE8E9] hover:bg-[#1E4358] cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs sm:text-sm leading-relaxed text-[#CFE8E9]">
              Pendaftaran mandiri dinonaktifkan demi keamanan ujian sekolah. Seluruh akun <strong>Admin, Guru, dan Siswa</strong> dibuat serta dikelola secara otomatis oleh <strong>Admin Sekolah</strong> melalui menu Master Data.
            </p>
            <button
              type="button"
              onClick={() => setInfoModalOpen(false)}
              className="mt-5 w-full rounded-full bg-[#D05151] py-2.5 text-xs font-extrabold text-[#FFFFFF] hover:opacity-95 cursor-pointer"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * 11. KARTU COVER PORTRAIT (BOOK STYLE + PITA PEMBATAS BUKU)
 * ============================================================================
 */
function PortraitCoverCard({ card, isDark, onClick }) {
  const statusStyle =
    card.status === 'Berlangsung' || card.status === 'Belum'
      ? 'bg-[#D05151] text-[#FFFFFF]'
      : card.status === 'Siap' || card.status === 'Terbit'
      ? 'bg-[#81B4B5] text-[#112840]'
      : card.status === 'Selesai' || card.status === 'Terjadwal'
      ? 'bg-[#CFE8E9] text-[#112840]'
      : 'bg-[#FFFFFF]/90 text-[#112840]';

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col text-left focus:outline-none cursor-pointer w-full"
    >
      <div
        className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl p-4 flex flex-col justify-between shadow-lg transition-all duration-300 group-hover:-translate-y-1.5"
        style={{
          backgroundImage: card.coverBg,
          boxShadow: isDark
            ? '0 14px 28px rgba(7,21,34,0.6), inset 0 1px 0 rgba(207,232,233,0.18)'
            : '0 12px 24px rgba(17,40,64,0.18)',
        }}
      >
        {/* Motif Geometris SVG */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-20" viewBox="0 0 160 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {card.motif === 'rings' && (
            <>
              <circle cx="130" cy="40" r="56" fill="none" stroke={card.accent} strokeWidth="2" />
              <circle cx="130" cy="40" r="34" fill="none" stroke={card.accent} strokeWidth="1.5" />
            </>
          )}
          {card.motif === 'grid' && (
            <g stroke={card.accent} strokeWidth="1">
              <line x1="0" y1="50" x2="160" y2="50" />
              <line x1="0" y1="100" x2="160" y2="100" />
              <line x1="50" y1="0" x2="50" y2="220" />
              <line x1="110" y1="0" x2="110" y2="220" />
            </g>
          )}
          {card.motif === 'diagonal' && (
            <g stroke={card.accent} strokeWidth="18" opacity="0.45">
              <line x1="-20" y1="180" x2="180" y2="-20" />
              <line x1="-20" y1="230" x2="180" y2="30" />
            </g>
          )}
          {card.motif === 'waves' && (
            <path d="M-10,130 Q40,95 90,130 T190,130 L190,230 L-10,230 Z" fill={card.accent} opacity="0.35" />
          )}
        </svg>

        {/* Punggung Buku Kiri */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-2.5 bg-[#0E293D]/25 border-r border-[#FFFFFF]/10" />

        {/* Badge Status */}
        <div className="relative z-10 flex items-center justify-between pl-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide shadow-sm ${statusStyle}`}>
            {card.status}
          </span>
        </div>

        {/* Judul Sampul */}
        <div className="relative z-10 pl-2 my-auto">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#CFE8E9]/85">
            SaksiUjian
          </p>
          <h4 className="mt-1 text-base font-extrabold leading-snug text-[#FFFFFF] drop-shadow-sm">
            {card.title}
          </h4>
        </div>

        {/* Garis Bawah Sampul */}
        <div className="relative z-10 pl-2 pb-1">
          <div className="h-2 w-full rounded-full bg-[#FFFFFF]/85 shadow-inner" />
        </div>

        {/* Pita Pembatas Buku */}
        <div className="pointer-events-none absolute right-4 -bottom-1 z-20 drop-shadow">
          <svg width="22" height="36" viewBox="0 0 22 36">
            <path d="M0,0 H22 V36 L11,27 L0,36 Z" fill={card.ribbon} />
          </svg>
        </div>
      </div>

      <div className="mt-2.5 px-0.5">
        <p className={`truncate text-xs sm:text-[13px] font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
          {card.title}
        </p>
        <p className={`truncate text-[11px] font-medium mt-0.5 ${isDark ? 'text-[#81B4B5]' : 'text-[#1E4358]/75'}`}>
          {card.subtitle}
        </p>
      </div>
    </button>
  );
}

/**
 * ============================================================================
 * 12. DASHBOARD SHELL (SIDEBAR CONCAVE NOTCH + HIDE/SHOW + HEADER DINAMIS)
 * ============================================================================
 */
function DashboardShell({ user, isDark, onToggleTheme, onLogout }) {
  const isAdmin = user.role === 'admin';
  const menus = isAdmin ? ADMIN_MENUS : GURU_MENUS;
  const hasTwoSubjects = !isAdmin && user.subjects.length > 1;

  const [activeMenuId, setActiveMenuId] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(user.subjects[0] || 'PABP');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedCard, setSelectedCard] = useState(null);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [adminNotifs, setAdminNotifs] = useState(INITIAL_ADMIN_NOTIFS);

  const notifRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeMenu = menus.find((m) => m.id === activeMenuId) || menus[0];
  const isDashboardHome = activeMenuId === 'dashboard';
  const categories = isAdmin ? ADMIN_CATEGORIES : GURU_CATEGORIES;

  // Warna EXACT yang menyambungkan concave notch sidebar dengan panel utama
  const mainNotchColor = isDark ? '#10263B' : '#F7FBFA';

  const sourceCards = useMemo(() => {
    if (isAdmin) return ADMIN_COVER_CARDS;
    return getGuruCoverCards(selectedSubject);
  }, [isAdmin, selectedSubject]);

  const filteredCards = useMemo(() => {
    let list = sourceCards;
    if (activeCategory !== 'all') {
      list = list.filter((c) => c.tags.includes(activeCategory));
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subtitle.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q)
      );
    }
    return list;
  }, [sourceCards, activeCategory, searchQuery]);

  const pendingUnlockCount = adminNotifs.filter((n) => n.status === 'pending').length;

  const handleResolveUnlock = (id, decision) => {
    setAdminNotifs((prev) =>
      prev.map((n) => (n.id === id ? { ...n, status: decision } : n))
    );
  };

  // Style Sidebar Vertikal Penuh dengan Gradasi Kaya
  const sidebarBgStyle = {
    backgroundImage: isDark
      ? 'linear-gradient(180deg, #1E4358 0%, #142F48 52%, #0E293D 100%)'
      : 'linear-gradient(180deg, #98C7C8 0%, #81B4B5 55%, #6A9FA2 100%)',
    borderRight: isDark ? '1px solid rgba(129,180,181,0.22)' : 'none',
  };

  // Style Main Content Panel (Sisi kiri menyatu tepat dengan mainNotchColor)
  const mainPanelStyle = isDark
    ? {
        backgroundImage: 'linear-gradient(135deg, #10263B 0%, #112840 50%, #16334D 100%)',
      }
    : {
        backgroundColor: '#F7FBFA',
      };

  const cardSurfaceStyle = isDark
    ? {
        backgroundColor: 'rgba(14, 41, 61, 0.80)',
        borderColor: 'rgba(129, 180, 181, 0.20)',
      }
    : {
        backgroundColor: '#FFFFFF',
        borderColor: '#C9E4E6',
      };

  const bottomBannerStyle = isDark
    ? {
        backgroundImage: 'linear-gradient(135deg, #163652 0%, #1E4358 52%, #112840 100%)',
        borderColor: 'rgba(129, 180, 181, 0.25)',
      }
    : {
        backgroundImage: 'linear-gradient(135deg, #E1F5F5 0%, #CFE8E9 100%)',
        borderColor: '#C9E4E6',
      };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between py-5 pl-4 pr-0 select-none">
      {/* BAGIAN ATAS SIDEBAR: Avatar, Nama, Badge Peran, Tombol Hide Sidebar */}
      <div className="pr-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-md ${
                  isAdmin
                    ? 'border-[#FFFFFF] bg-[#D05151] text-[#FFFFFF]'
                    : 'border-[#CFE8E9] bg-[#112840] text-[#E1F5F5]'
                }`}
              >
                {user.initials}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-[#81B4B5] ring-2 ring-[#112840]" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-[#FFFFFF] leading-tight">
                {user.shortName}
              </p>
              <span
                className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  isDark
                    ? 'bg-[#0E293D]/80 text-[#CFE8E9] border border-[#81B4B5]/25'
                    : 'bg-[#112840]/20 text-[#FFFFFF]'
                }`}
              >
                {user.roleLabel}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isMobile ? setMobileDrawerOpen(false) : setSidebarOpen(false))}
            title="Sembunyikan Sidebar"
            aria-label="Sembunyikan Sidebar"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#FFFFFF]/85 transition-colors hover:bg-[#FFFFFF]/15 hover:text-[#FFFFFF] cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* BAGIAN TENGAH: Navigasi Vertikal dengan Active Concave Notch */}
      <nav className="my-6 flex flex-1 flex-col gap-1.5 overflow-y-auto no-scrollbar">
        {menus.map((item) => {
          const Icon = item.icon;
          const isActive = activeMenuId === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveMenuId(item.id);
                if (isMobile) setMobileDrawerOpen(false);
              }}
              className={`relative flex items-center gap-3 py-3 pl-4 pr-5 text-left transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'rounded-l-[26px] font-extrabold'
                  : 'mr-4 rounded-2xl text-[#FFFFFF]/90 hover:bg-[#FFFFFF]/12 hover:text-[#FFFFFF] font-semibold'
              }`}
              style={
                isActive
                  ? {
                      backgroundColor: mainNotchColor,
                      color: isDark ? '#FFFFFF' : '#112840',
                    }
                  : undefined
              }
            >
              {/* SUDUT LENGKUNG CEKUNG ATAS (CONCAVE NOTCH) */}
              {isActive && !isMobile && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 -top-5 h-5 w-5"
                  style={{
                    background: `radial-gradient(circle at 0 0, transparent 19.5px, ${mainNotchColor} 20px)`,
                  }}
                />
              )}

              {/* SUDUT LENGKUNG CEKUNG BAWAH (CONCAVE NOTCH) */}
              {isActive && !isMobile && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0 -bottom-5 h-5 w-5"
                  style={{
                    background: `radial-gradient(circle at 0 100%, transparent 19.5px, ${mainNotchColor} 20px)`,
                  }}
                />
              )}

              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  isActive ? (isDark ? 'text-[#D05151]' : 'text-[#1E4358]') : 'text-[#FFFFFF]/85'
                }`}
              />
              <span className="truncate text-[13px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* BAGIAN BAWAH SIDEBAR: Toggle Mode Kompak & Keluar */}
      <div className="pr-4 pt-3 border-t border-[#FFFFFF]/15 flex items-center justify-between gap-2">
        <ThemeTogglePill isDark={isDark} onToggle={onToggleTheme} compact />
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#D05151]/90 px-3.5 py-2 text-xs font-extrabold text-[#FFFFFF] shadow-sm transition-transform hover:scale-[1.03] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden lg:p-5 flex items-stretch justify-center transition-colors duration-500"
      style={{
        backgroundImage: isDark
          ? 'linear-gradient(135deg, #071522 0%, #0E293D 48%, #112840 100%)'
          : 'linear-gradient(135deg, #CFE8E9 0%, #E1F5F5 100%)',
      }}
    >
      {/* Radial Ambient Glow Orbs Khusus Dark Mode */}
      {isDark && (
        <>
          <div
            className="pointer-events-none fixed -top-24 -left-24 h-96 w-96 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle, rgba(30,67,88,0.55) 0%, rgba(7,21,34,0) 70%)' }}
          />
          <div
            className="pointer-events-none fixed top-1/3 right-0 h-80 w-80 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle, rgba(129,180,181,0.20) 0%, rgba(7,21,34,0) 70%)' }}
          />
          <div
            className="pointer-events-none fixed -bottom-24 right-1/4 h-96 w-96 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle, rgba(208,81,81,0.12) 0%, rgba(7,21,34,0) 70%)' }}
          />
        </>
      )}

      {/* FLOATING CONTAINER UTAMA */}
      <div
        className={`relative z-10 flex w-full max-w-[1440px] min-h-screen lg:min-h-[calc(100vh-2.5rem)] overflow-hidden lg:rounded-[28px] border shadow-2xl transition-all duration-300 ${
          isDark ? 'border-[#81B4B5]/22' : 'border-[#C9E4E6]'
        }`}
      >
        {/* SIDEBAR DESKTOP (COLLAPSIBLE DENGAN CONCAVE NOTCH) */}
        <aside
          className={`hidden lg:block shrink-0 overflow-hidden transition-all duration-300 ease-in-out ${
            sidebarOpen ? 'w-[236px] opacity-100' : 'w-0 opacity-0'
          }`}
          style={sidebarBgStyle}
        >
          <div className="w-[236px] h-full">{renderSidebarContent(false)}</div>
        </aside>

        {/* DRAWER SIDEBAR MOBILE */}
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-[#071522]/70 backdrop-blur-xs" onClick={() => setMobileDrawerOpen(false)} />
            <aside className="relative z-10 w-[250px] h-full shadow-2xl" style={sidebarBgStyle}>
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* PANEL KONTEN UTAMA (MELEBAR 100% SAAT SIDEBAR DISEMBUNYIKAN) */}
        <div className="flex min-w-0 flex-1 flex-col transition-all duration-300" style={mainPanelStyle}>
          {/* HEADER DINAMIS (MENYESUAIKAN HALAMAN AKTIF) */}
          <header className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 pt-5 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              {/* Tombol Show Sidebar Desktop saat tersembunyi */}
              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  title="Tampilkan Sidebar"
                  aria-label="Tampilkan Sidebar"
                  className={`hidden lg:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    isDark
                      ? 'border-[#81B4B5]/30 bg-[#0E293D] text-[#CFE8E9] hover:border-[#81B4B5]'
                      : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358] hover:bg-[#E1F5F5]'
                  }`}
                >
                  <PanelLeftOpen className="h-5 w-5" />
                </button>
              )}

              {/* Tombol Menu Mobile */}
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Buka Sidebar"
                className={`flex lg:hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                  isDark
                    ? 'border-[#81B4B5]/30 bg-[#0E293D] text-[#CFE8E9]'
                    : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358]'
                }`}
              >
                <PanelLeftOpen className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className={`truncate text-xl sm:text-2xl font-extrabold tracking-tight ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                  {activeMenu.title}
                </h1>
                <p className={`truncate text-[11px] sm:text-xs font-medium ${isDark ? 'text-[#81B4B5]' : 'text-[#1E4358]/75'}`}>
                  {isAdmin ? 'Admin' : 'Guru'} / {activeMenu.title}
                  {activeMenu.backlog ? ` • ${activeMenu.backlog}` : ''}
                </p>
              </div>
            </div>

            {/* SISI KANAN HEADER */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Dropdown / Chip Mapel Guru (F-033) */}
              {!isAdmin && hasTwoSubjects && (
                <div className="relative inline-flex items-center">
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    aria-label="Pilih mata pelajaran aktif"
                    className={`appearance-none rounded-full border py-2 pl-3.5 pr-8 text-xs font-bold outline-none cursor-pointer ${
                      isDark
                        ? 'border-[#81B4B5]/40 bg-[#0E293D] text-[#CFE8E9]'
                        : 'border-[#81B4B5] bg-[#FFFFFF] text-[#1E4358]'
                    }`}
                  >
                    {user.subjects.map((sub) => (
                      <option key={sub} value={sub}>
                        Mapel: {sub}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-[#81B4B5]" />
                </div>
              )}

              {!isAdmin && !hasTwoSubjects && (
                <span
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${
                    isDark ? 'border-[#81B4B5]/35 bg-[#0E293D] text-[#81B4B5]' : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358]'
                  }`}
                >
                  Mapel: PABP
                </span>
              )}

              {/* Search Bar Pill */}
              <div className="relative hidden sm:flex items-center">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#98A1A1]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!isDashboardHome) setActiveMenuId('dashboard');
                  }}
                  placeholder={isAdmin ? 'Cari ujian, ruang...' : 'Cari paket soal...'}
                  className={`w-44 md:w-56 rounded-full border py-2 pl-10 pr-3 text-xs outline-none transition-all ${
                    isDark
                      ? 'border-[#81B4B5]/25 bg-[#0E293D]/80 text-[#FFFFFF] placeholder-[#98A1A1] focus:border-[#81B4B5]'
                      : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#112840] placeholder-[#98A1A1] focus:border-[#1E4358]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setActiveMenuId('dashboard')}
                  className="ml-1.5 rounded-full px-3.5 py-2 text-[11px] font-extrabold text-[#FFFFFF] shadow-sm cursor-pointer"
                  style={{
                    backgroundImage: 'linear-gradient(135deg, #1E4358 0%, #81B4B5 55%, #D68583 100%)',
                  }}
                >
                  Cari
                </button>
              </div>

              {/* Quick Switch Light/Dark Mode Bulat */}
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label="Ganti mode terang atau gelap"
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-[#81B4B5]/35 bg-[#0E293D] text-[#CFE8E9] hover:border-[#81B4B5]'
                    : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358] hover:bg-[#E1F5F5]'
                }`}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Notifikasi Lonceng Khusus Admin (F-092) */}
              {isAdmin && (
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="Notifikasi buka kunci"
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                      isDark
                        ? 'border-[#81B4B5]/35 bg-[#0E293D] text-[#CFE8E9] hover:border-[#81B4B5]'
                        : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358] hover:bg-[#E1F5F5]'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                    {pendingUnlockCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#D05151] text-[10px] font-extrabold text-[#FFFFFF] shadow-sm">
                        {pendingUnlockCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-80 rounded-2xl border p-4 shadow-2xl z-40 ${
                        isDark ? 'border-[#81B4B5]/30 bg-[#12253C]' : 'border-[#C9E4E6] bg-[#FFFFFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between pb-2.5 border-b border-[#81B4B5]/20">
                        <p className={`text-xs font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                          Permintaan Buka Kunci (F-092)
                        </p>
                        <span className="rounded-full bg-[#D05151]/15 px-2 py-0.5 text-[10px] font-bold text-[#D05151]">
                          {pendingUnlockCount} baru
                        </span>
                      </div>

                      <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto">
                        {adminNotifs.map((n) => (
                          <div
                            key={n.id}
                            className={`rounded-xl border p-3 ${
                              isDark ? 'border-[#1E4358] bg-[#0E293D]/80' : 'border-[#C9E4E6] bg-[#F5F9F8]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-bold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                                {n.name} ({n.room})
                              </span>
                              <span className="text-[10px] text-[#98A1A1]">{n.time}</span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#98A1A1]">
                              {n.className} &bull; {n.reason}
                            </p>
                            {n.status === 'pending' ? (
                              <div className="mt-2.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleResolveUnlock(n.id, 'unlocked')}
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#81B4B5] py-1 text-[10px] font-extrabold text-[#112840] hover:opacity-90 cursor-pointer"
                                >
                                  <Check className="h-3 w-3" /> Buka Kunci
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveUnlock(n.id, 'rejected')}
                                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-full bg-[#D05151]/15 py-1 text-[10px] font-extrabold text-[#D05151] hover:bg-[#D05151] hover:text-[#FFFFFF] cursor-pointer"
                                >
                                  <XCircle className="h-3 w-3" /> Tolak
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  n.status === 'unlocked'
                                    ? 'bg-[#81B4B5]/20 text-[#81B4B5]'
                                    : 'bg-[#D05151]/15 text-[#D05151]'
                                }`}
                              >
                                {n.status === 'unlocked' ? 'Telah dibuka kuncinya' : 'Permintaan ditolak'}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </header>

          {/* KONTEN UTAMA: HANYA DASHBOARD UTAMA YANG DIISI */}
          {isDashboardHome ? (
            <main className="flex-1 flex flex-col gap-5 px-5 sm:px-7 pb-7">
              {/* 1. Strip Kategori Ikon Mini */}
              <section className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
                {categories.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className="group flex shrink-0 flex-col items-center gap-1.5 px-2 pt-1 pb-2 relative cursor-pointer"
                    >
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5 ${
                          isActive
                            ? `ring-2 ring-[#D05151] ring-offset-2 ${isDark ? 'ring-offset-[#10263B]' : 'ring-offset-[#F7FBFA]'}`
                            : ''
                        }`}
                        style={{ backgroundColor: cat.bg, color: cat.fg }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`text-[11px] whitespace-nowrap ${
                          isActive
                            ? isDark
                              ? 'font-extrabold text-[#FFFFFF]'
                              : 'font-extrabold text-[#112840]'
                            : 'font-medium text-[#98A1A1]'
                        }`}
                      >
                        {cat.label}
                      </span>
                      {isActive && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[#D05151]" />}
                    </button>
                  );
                })}
              </section>

              {/* 2. Header Bagian + Grid 5 Kartu Cover Portrait */}
              <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={`text-lg font-extrabold tracking-tight ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                    {isAdmin ? 'Agenda & Paket Ujian Populer' : `Modul & Tugas Mapel Populer (${selectedSubject})`}
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveCategory('all')}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                        isDark
                          ? 'border-[#81B4B5]/30 bg-[#0E293D]/80 text-[#CFE8E9] hover:border-[#81B4B5]'
                          : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358] hover:bg-[#E1F5F5]'
                      }`}
                    >
                      Lihat Semua
                    </button>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                        isDark ? 'border-[#81B4B5]/25 text-[#81B4B5]' : 'border-[#C9E4E6] text-[#1E4358]'
                      }`}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                        isDark ? 'border-[#81B4B5]/25 text-[#81B4B5]' : 'border-[#C9E4E6] text-[#1E4358]'
                      }`}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>

                {filteredCards.length === 0 ? (
                  <div className="rounded-2xl border p-8 text-center text-sm text-[#98A1A1]" style={cardSurfaceStyle}>
                    Tidak ada kartu yang cocok dengan filter atau pencarian saat ini.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {filteredCards.map((card) => (
                      <PortraitCoverCard
                        key={card.id}
                        card={card}
                        isDark={isDark}
                        onClick={() => setSelectedCard(card)}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* 3. Bottom Wide Highlight Bento Card */}
              <section
                className="rounded-[24px] border p-5 sm:p-6 grid gap-6 lg:grid-cols-12 items-center"
                style={bottomBannerStyle}
              >
                <div className="lg:col-span-3 flex justify-center">
                  <StackedBooksIllustration isDark={isDark} />
                </div>

                <div className="lg:col-span-4 text-center lg:text-left">
                  <h3 className={`text-xl font-extrabold leading-tight tracking-tight ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                    {isAdmin ? 'Statistik SaksiUjian 2026' : 'Target Semester Genap 2026'}
                  </h3>
                  <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#CFE8E9]/85' : 'text-[#1E4358]'}`}>
                    {isAdmin
                      ? 'Pantau kesiapan paket soal, jumlah peserta aktif, serta distribusi pengawas di seluruh ruangan ujian sekolah.'
                      : `Ringkasan progres soal, nilai rata-rata mapel ${selectedSubject}, dan jadwal mengawas Anda semester ini.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSummaryModalOpen(true)}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#D05151] px-5 py-2.5 text-xs font-extrabold text-[#FFFFFF] shadow-lg transition-transform hover:scale-[1.03] cursor-pointer"
                  >
                    <Eye className="h-4 w-4" />
                    Lihat Ringkasan
                  </button>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-3">
                  {(isAdmin
                    ? [
                        { icon: Users, value: '420 Siswa Aktif', desc: 'Terdaftar pada 12 ruangan ujian', color: '#81B4B5' },
                        { icon: GraduationCap, value: '24 Guru & Pengawas', desc: 'Terjadwal di seluruh sesi aktif', color: '#CFE8E9' },
                        { icon: CheckCircle2, value: '84% Paket Soal Siap', desc: 'Menunggu finalisasi 2 mapel draf', color: '#D05151' },
                      ]
                    : [
                        { icon: BookOpen, value: '40 / 40 Soal Tersedia', desc: `Bank soal utama ${selectedSubject} lengkap`, color: '#81B4B5' },
                        { icon: Award, value: `${selectedSubject === 'DPK' ? '87.2' : '84.5'} Rata-rata Nilai`, desc: `Rekap kelas XII mapel ${selectedSubject}`, color: '#CFE8E9' },
                        { icon: CalendarDays, value: '3 Jadwal Mengawas', desc: 'Ruang R-04 & R-07 sesi pagi', color: '#D05151' },
                      ]
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.value}
                        className="flex items-center gap-3.5 rounded-2xl border p-3.5 transition-all hover:-translate-y-0.5"
                        style={cardSurfaceStyle}
                      >
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${item.color}22`, color: item.color }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs sm:text-sm font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                            {item.value}
                          </p>
                          <p className="text-[11px] text-[#98A1A1]">{item.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </main>
          ) : (
            /* SEMUA HALAMAN SELAIN DASHBOARD UTAMA WAJIB KOSONG BERSIH */
            <main className="flex-1 flex items-center justify-center px-6 py-16">
              <div className="text-center max-w-md">
                <activeMenu.icon
                  className={`mx-auto h-12 w-12 ${isDark ? 'text-[#81B4B5]/40' : 'text-[#1E4358]/25'}`}
                />
                <h2 className={`mt-4 text-xl font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                  {activeMenu.title}
                </h2>
                {activeMenu.backlog && (
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-0.5 text-[11px] font-bold border ${
                      isDark
                        ? 'border-[#81B4B5]/30 bg-[#0E293D] text-[#81B4B5]'
                        : 'border-[#C9E4E6] bg-[#FFFFFF] text-[#1E4358]'
                    }`}
                  >
                    {activeMenu.backlog}
                  </span>
                )}
                <p className="mt-3 text-xs sm:text-sm text-[#98A1A1] leading-relaxed">
                  Area halaman ini sengaja dikosongkan — sesuaikan melalui Header &amp; Navigasi Sidebar.
                </p>
              </div>
            </main>
          )}
        </div>
      </div>

      {/* MODAL DETAIL KARTU */}
      {selectedCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#071522]/70 backdrop-blur-xs" onClick={() => setSelectedCard(null)} />
          <div
            className={`relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl ${
              isDark ? 'border-[#81B4B5]/35 bg-[#12253C]' : 'border-[#C9E4E6] bg-[#FFFFFF]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-[#81B4B5]/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#81B4B5]">
                  {selectedCard.status}
                </span>
                <h3 className={`mt-2 text-lg font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                  {selectedCard.title}
                </h3>
                <p className="text-xs text-[#98A1A1]">{selectedCard.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCard(null)}
                className="rounded-full p-1.5 text-[#98A1A1] hover:bg-[#1E4358]/20 cursor-pointer"
                aria-label="Tutup detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className={`mt-4 text-xs sm:text-sm leading-relaxed ${isDark ? 'text-[#CFE8E9]' : 'text-[#1E4358]'}`}>
              {selectedCard.description}
            </p>

            {/* Progress Bar */}
            <div className="mt-4">
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className="text-[#98A1A1]">Progres Kesiapan</span>
                <span className={isDark ? 'text-[#81B4B5]' : 'text-[#1E4358]'}>{selectedCard.progress}%</span>
              </div>
              <div className={`h-2 w-full overflow-hidden rounded-full ${isDark ? 'bg-[#0E293D]' : 'bg-[#E1F5F5]'}`}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${selectedCard.progress}%`,
                    backgroundImage: 'linear-gradient(90deg, #81B4B5 0%, #D05151 100%)',
                  }}
                />
              </div>
            </div>

            <div className={`mt-4 space-y-2 rounded-2xl border p-3.5 text-xs ${isDark ? 'border-[#1E4358] bg-[#0E293D]/70 text-[#CFE8E9]' : 'border-[#C9E4E6] bg-[#F5F9F8] text-[#112840]'}`}>
              {selectedCard.meta.map((m) => (
                <p key={m.label} className="flex items-center justify-between gap-2">
                  <span className="text-[#98A1A1]">{m.label}</span>
                  <strong>{m.value}</strong>
                </p>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSelectedCard(null)}
              className="mt-5 w-full rounded-full bg-[#D05151] py-2.5 text-xs font-extrabold text-[#FFFFFF] hover:opacity-95 cursor-pointer"
            >
              Tutup Detail
            </button>
          </div>
        </div>
      )}

      {/* MODAL RINGKASAN STATISTIK */}
      {summaryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#071522]/70 backdrop-blur-xs" onClick={() => setSummaryModalOpen(false)} />
          <div
            className={`relative z-10 w-full max-w-md rounded-3xl border p-6 shadow-2xl ${
              isDark ? 'border-[#81B4B5]/35 bg-[#12253C]' : 'border-[#C9E4E6] bg-[#FFFFFF]'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className={`text-lg font-extrabold ${isDark ? 'text-[#FFFFFF]' : 'text-[#112840]'}`}>
                {isAdmin ? 'Ringkasan Statistik 2026' : `Ringkasan Mapel ${selectedSubject}`}
              </h3>
              <button
                type="button"
                onClick={() => setSummaryModalOpen(false)}
                className="rounded-full p-1.5 text-[#98A1A1] hover:bg-[#1E4358]/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mt-2 text-xs leading-relaxed ${isDark ? 'text-[#CFE8E9]/85' : 'text-[#1E4358]'}`}>
              {isAdmin
                ? 'Seluruh indikator utama ujian sekolah SaksiUjian sedang berjalan stabil. 84% paket soal telah siap dan 420 siswa terdaftar pada 12 ruangan aktif.'
                : `Progres input soal untuk mata pelajaran ${selectedSubject} telah mencapai 100% pada bank soal utama kelas X, dengan rata-rata nilai kelas XII sebesar ${selectedSubject === 'DPK' ? '87.2' : '84.5'}.`}
            </p>
            <button
              type="button"
              onClick={() => setSummaryModalOpen(false)}
              className="mt-5 w-full rounded-full bg-[#1E4358] py-2.5 text-xs font-extrabold text-[#FFFFFF] cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * ============================================================================
 * 13. ROOT COMPONENT (APP)
 * ============================================================================
 */
export default function App() {
  const [theme, setTheme] = useState('light');
  const [currentUser, setCurrentUser] = useState(null);
  const isDark = theme === 'dark';

  return (
    <div style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif" }}>
      <GlobalStyles />
      {!currentUser ? (
        <LoginPage
          isDark={isDark}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onLoginSuccess={(acc) => setCurrentUser(acc)}
        />
      ) : (
        <DashboardShell
          user={currentUser}
          isDark={isDark}
          onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          onLogout={() => setCurrentUser(null)}
        />
      )}
    </div>
  );
}