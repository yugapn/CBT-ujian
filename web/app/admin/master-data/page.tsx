"use client";

import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  GraduationCap,
  KeyRound,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { downloadAccountsPdf, type AccountPdfPayload } from "@/lib/account-pdf";
import { createClient } from "@/lib/supabase/client";

type GuruMapelLink = { mapel_id: string };
type AkunSummary = {
  id: string;
  email: string;
  aktif: boolean;
  wajib_ganti_password: boolean;
  perangkat_id: string | null;
};
type MasterRow = {
  id: string;
  nama: string;
  singkatan?: string | null;
  kode?: string | null;
  nip?: string | null;
  nis?: string | null;
  kelas_id?: string | null;
  akun_id?: string | null;
  guru_mapel?: GuruMapelLink[] | null;
};
type FormValues = {
  nama?: string | null;
  singkatan?: string | null;
  kode?: string | null;
  nip?: string | null;
  nis?: string | null;
  kelas_id?: string | null;
};
type PreviewRow = {
  nama: string;
  nis: string;
  namaKelas: string;
  kelas_id?: string;
  salah: string;
};
type Tab = "kelas" | "mata_pelajaran" | "ruangan" | "guru" | "siswa";
type FieldKey = "nama" | "singkatan" | "kode" | "nip" | "nis";
type Field = { key: FieldKey; label: string; placeholder: string; optional?: boolean };
type ConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  tone: "danger" | "warning" | "primary";
  onConfirm: () => Promise<string | void>;
};

const PAGE_SIZE = 10;

const TABS: Record<
  Tab,
  {
    label: string;
    title: string;
    description: string;
    fields: Field[];
    orderBy: "nama" | "kode";
    searchPlaceholder: string;
  }
> = {
  kelas: {
    label: "Kelas",
    title: "Data Kelas",
    description: "Kelola daftar rombongan belajar yang terhubung ke siswa dan jadwal ujian.",
    fields: [{ key: "nama", label: "Nama Kelas", placeholder: "Misal: X RPL 1" }],
    orderBy: "nama",
    searchPlaceholder: "Cari nama kelas...",
  },
  mata_pelajaran: {
    label: "Mapel",
    title: "Mata Pelajaran",
    description: "Kelola daftar mata pelajaran lengkap beserta singkatan untuk jadwal cetak.",
    fields: [
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Matematika" },
      { key: "singkatan", label: "Singkatan", placeholder: "Misal: MTK" },
    ],
    orderBy: "nama",
    searchPlaceholder: "Cari nama atau singkatan mapel...",
  },
  ruangan: {
    label: "Ruangan",
    title: "Data Ruangan",
    description: "Kelola kode dan nama ruang ujian untuk pembagian peserta dan pengawas.",
    fields: [
      { key: "kode", label: "Kode Ruangan", placeholder: "Misal: R-01" },
      { key: "nama", label: "Nama Ruangan", placeholder: "Misal: Lab Komputer 1" },
    ],
    orderBy: "kode",
    searchPlaceholder: "Cari kode atau nama ruangan...",
  },
  guru: {
    label: "Guru",
    title: "Data Guru",
    description: "Kelola data guru pengampu (1–2 mapel) beserta status akun loginnya.",
    fields: [
      { key: "nip", label: "NIP", placeholder: "Opsional (boleh kosong)", optional: true },
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Budi Santoso, S.Pd" },
    ],
    orderBy: "nama",
    searchPlaceholder: "Cari nama, NIP, mapel, atau email...",
  },
  siswa: {
    label: "Siswa",
    title: "Data Siswa",
    description: "Kelola data peserta didik, impor massal Excel, akun login, dan cetak PDF per kelas.",
    fields: [
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Alya Putri Ramadhani" },
      { key: "nis", label: "NIS", placeholder: "Misal: 2025001" },
    ],
    orderBy: "nama",
    searchPlaceholder: "Cari nama, NIS, kelas, atau email...",
  },
};

function TabIcon({ tab, className = "h-4 w-4" }: { tab: Tab; className?: string }) {
  switch (tab) {
    case "kelas":
      return <Layers className={className} />;
    case "mata_pelajaran":
      return <BookOpen className={className} />;
    case "ruangan":
      return <Building2 className={className} />;
    case "guru":
      return <GraduationCap className={className} />;
    case "siswa":
      return <Users className={className} />;
  }
}

function pesan(e: { code?: string; message: string }) {
  if (e.code === "23505") return "Data sudah ada (duplikat).";
  if (e.code === "23503") return "Tidak bisa dihapus karena masih dipakai data lain.";
  return e.message;
}

function getCellValue(row: Record<string, unknown>, target: string): string {
  const key = Object.keys(row).find((k) => k.trim().toLowerCase() === target);
  return key ? String(row[key] ?? "").trim() : "";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

async function fetchTabData(tab: Tab) {
  const db = createClient();
  const select = tab === "guru" ? "*, guru_mapel(mapel_id)" : "*";
  const [main, k, m, a] = await Promise.all([
    db.from(tab).select(select).order(TABS[tab].orderBy),
    db.from("kelas").select("*").order("nama"),
    db.from("mata_pelajaran").select("*").order("nama"),
    tab === "guru" || tab === "siswa"
      ? db
          .from("akun")
          .select("id, email, aktif, wajib_ganti_password, perangkat_id")
      : Promise.resolve({ data: [], error: null }),
  ]);
  const akunMap: Record<string, AkunSummary> = {};
  for (const item of (a.data as AkunSummary[] | null) ?? []) {
    akunMap[item.id] = item;
  }
  return {
    rows: (main.data as MasterRow[] | null) ?? [],
    kelas: (k.data as MasterRow[] | null) ?? [],
    mapel: (m.data as MasterRow[] | null) ?? [],
    akunMap,
    err: main.error || k.error || m.error || a.error,
  };
}

const inputCls =
  "control-input min-h-[52px] w-full rounded-2xl border px-4 py-3 text-[18px] outline-none transition duration-200 focus:ring-2 focus:ring-[var(--border-input-focus)] placeholder:text-[var(--text-secondary)]";
const inputStyle = {
  backgroundColor: "var(--bg-panel)",
  borderColor: "var(--border-subtle)",
  color: "var(--text-primary)",
};

export default function MasterDataPage() {
  const [tab, setTab] = useState<Tab>("kelas");
  const [rows, setRows] = useState<MasterRow[]>([]);
  const [kelas, setKelas] = useState<MasterRow[]>([]);
  const [mapel, setMapel] = useState<MasterRow[]>([]);
  const [akunMap, setAkunMap] = useState<Record<string, AkunSummary>>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filter, pencarian & pagination
  const [search, setSearch] = useState("");
  const [kelasFilter, setKelasFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Modal Tambah/Edit
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormValues>({});
  const [formError, setFormError] = useState("");
  const [mapelIds, setMapelIds] = useState<string[]>([]);
  const [editId, setEditId] = useState<string | null>(null);

  // Modal Import Excel (F-014)
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importError, setImportError] = useState("");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal Konfirmasi
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const load = useCallback(async () => {
    const res = await fetchTabData(tab);
    if (res.err) setError(pesan(res.err));
    setRows(res.rows);
    setKelas(res.kelas);
    setMapel(res.mapel);
    setAkunMap(res.akunMap);
  }, [tab]);

  useEffect(() => {
    let active = true;
    fetchTabData(tab).then((res) => {
      if (!active) return;
      if (res.err) setError(pesan(res.err));
      setRows(res.rows);
      setKelas(res.kelas);
      setMapel(res.mapel);
      setAkunMap(res.akunMap);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab]);

  // Auto-hilangkan notifikasi sukses
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Tutup modal dengan Escape
  useEffect(() => {
    if (!formOpen && !importOpen && !confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || busy) return;
      if (confirmState) setConfirmState(null);
      else if (formOpen) closeFormModal();
      else if (importOpen) closeImportModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formOpen, importOpen, confirmState, busy]);

  function closeFormModal() {
    setFormOpen(false);
    setForm({});
    setFormError("");
    setMapelIds([]);
    setEditId(null);
  }

  function closeImportModal() {
    setImportOpen(false);
    setPreview([]);
    setImportFileName("");
    setImportError("");
  }

  function openCreateModal() {
    setEditId(null);
    setForm({});
    setMapelIds([]);
    setFormError("");
    setFormOpen(true);
  }

  function openEditModal(r: MasterRow) {
    setEditId(r.id);
    setForm({
      nama: r.nama,
      singkatan: r.singkatan,
      kode: r.kode,
      nip: r.nip,
      nis: r.nis,
      kelas_id: r.kelas_id,
    });
    setMapelIds((r.guru_mapel ?? []).map((g) => g.mapel_id));
    setFormError("");
    setFormOpen(true);
  }

  function switchTab(nextTab: Tab) {
    if (nextTab === tab) return;
    setLoading(true);
    setRows([]);
    setSearch("");
    setKelasFilter("all");
    setPage(1);
    setError("");
    setNotice("");
    closeFormModal();
    closeImportModal();
    setConfirmState(null);
    setTab(nextTab);
  }

  async function sekolahId(): Promise<string> {
    const { data, error: err } = await createClient()
      .from("sekolah")
      .select("id")
      .limit(1)
      .single();
    if (err) throw err;
    return data.id;
  }

  async function run(action: () => Promise<string | void>): Promise<boolean> {
    setBusy(true);
    setError("");
    setNotice("");
    let ok = false;
    try {
      const msg = await action();
      if (msg) setNotice(msg);
      ok = true;
    } catch (e) {
      setError(pesan(e as { code?: string; message: string }));
    }
    await load();
    setBusy(false);
    return ok;
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    const values: FormValues = {};
    for (const f of TABS[tab].fields) {
      const v = String(form[f.key] ?? "").trim();
      if (!v && !f.optional) {
        setFormError(`${f.label} wajib diisi.`);
        return;
      }
      values[f.key] = v || null;
    }
    if (tab === "siswa") {
      if (!form.kelas_id) {
        setFormError("Pilih kelas terlebih dahulu.");
        return;
      }
      values.kelas_id = form.kelas_id;
    }
    if (tab === "guru" && (mapelIds.length < 1 || mapelIds.length > 2)) {
      setFormError("Guru wajib memiliki 1 atau 2 mata pelajaran.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      const db = createClient();
      const sid = await sekolahId();
      const query = editId
        ? db.from(tab).update(values).eq("id", editId)
        : db.from(tab).insert({ ...values, sekolah_id: sid });
      const { data, error: err } = await query.select("id").single();
      if (err) throw err;

      if (tab === "guru") {
        const { error: delErr } = await db
          .from("guru_mapel")
          .delete()
          .eq("guru_id", data.id);
        if (delErr) throw delErr;

        const links = mapelIds.map((mapel_id) => ({
          guru_id: data.id,
          mapel_id,
          sekolah_id: sid,
        }));
        const { error: insErr } = await db.from("guru_mapel").insert(links);
        if (insErr) {
          if (!editId) {
            await db.from("guru").delete().eq("id", data.id);
          } else {
            setEditId(data.id);
          }
          throw insErr;
        }
      }

      const label = TABS[tab].label;
      setNotice(editId ? `${label} berhasil diperbarui.` : `${label} berhasil ditambahkan.`);
      closeFormModal();
      await load();
    } catch (err) {
      setFormError(pesan(err as { code?: string; message: string }));
    } finally {
      setBusy(false);
    }
  }

  function requestDelete(r: MasterRow) {
    const label = tab === "ruangan" && r.kode ? `${r.kode} — ${r.nama}` : r.nama;
    setConfirmState({
      title: `Hapus ${TABS[tab].label}?`,
      message: `Data "${label}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan jika tidak sedang dipakai oleh data lain.`,
      confirmLabel: "Ya, Hapus",
      tone: "danger",
      onConfirm: async () => {
        const db = createClient();
        if (tab === "guru") {
          const { error: delErr } = await db.from("guru_mapel").delete().eq("guru_id", r.id);
          if (delErr) throw delErr;
        }
        const { error: err } = await db.from(tab).delete().eq("id", r.id);
        if (err) throw err;
        return `${label} berhasil dihapus.`;
      },
    });
  }

  // F-014: baca Excel, tampilkan pratinjau tabel dan tandai baris error merah
  async function readExcel(file: File) {
    setImportError("");
    setImportFileName(file.name);
    setPreview([]);
    const book = XLSX.read(await file.arrayBuffer());
    const firstSheet = book.SheetNames[0];
    if (!firstSheet) {
      setImportError("File Excel tidak memiliki sheet.");
      return;
    }
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[firstSheet], {
      defval: "",
    });
    if (data.length === 0) {
      setImportError("File Excel kosong.");
      return;
    }
    const headers = Object.keys(data[0]).map((h) => h.trim().toLowerCase());
    if (!headers.includes("nama") || !headers.includes("nis") || !headers.includes("kelas")) {
      setImportError("Header Excel wajib memiliki kolom: Nama, NIS, dan Kelas.");
      return;
    }

    const { data: existing, error: err } = await createClient().from("siswa").select("nis");
    if (err) {
      setImportError(pesan(err));
      return;
    }
    const used = new Set((existing ?? []).map((s) => String(s.nis).trim()));
    const mapped: PreviewRow[] = data.map((d) => {
      const nama = getCellValue(d, "nama");
      const nis = getCellValue(d, "nis");
      const namaKelas = getCellValue(d, "kelas");
      const k = kelas.find((x) => x.nama.trim().toLowerCase() === namaKelas.toLowerCase());
      let salah = "";
      if (!nama || !nis || !namaKelas) salah = "Ada kolom kosong";
      else if (!k) salah = "Kelas tidak ada";
      else if (used.has(nis)) salah = "NIS duplikat";
      if (nis) used.add(nis);
      return { nama, nis, namaKelas, kelas_id: k?.id, salah };
    });
    setPreview(mapped);
  }

  async function saveImport() {
    if (preview.length === 0 || preview.some((p) => p.salah)) return;
    setBusy(true);
    setImportError("");
    setError("");
    setNotice("");
    try {
      const sekolah_id = await sekolahId();
      const { error: err } = await createClient()
        .from("siswa")
        .insert(
          preview.map((p) => ({
            nama: p.nama,
            nis: p.nis,
            kelas_id: p.kelas_id,
            sekolah_id,
          }))
        );
      if (err) throw err;
      const count = preview.length;
      closeImportModal();
      setNotice(`${count} siswa berhasil diimpor dari Excel.`);
      await load();
    } catch (e) {
      setImportError(pesan(e as { code?: string; message: string }));
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      book,
      XLSX.utils.aoa_to_sheet([
        ["Nama", "NIS", "Kelas"],
        ["Contoh Siswa", "2025001", kelas[0]?.nama ?? "X RPL 1"],
      ]),
      "Siswa"
    );
    XLSX.writeFile(book, "template-siswa.xlsx");
  }

  function requestGenerateAccounts() {
    if (tab !== "guru" && tab !== "siswa") return;
    if (noAccountCount === 0) return;
    setConfirmState({
      title: `Generate Akun ${TABS[tab].label}?`,
      message: `Sistem akan membuat akun login baru untuk ${noAccountCount} ${TABS[tab].label.toLowerCase()} yang belum memiliki akun dengan password bawaan. Pengguna wajib mengganti password saat login pertama.`,
      confirmLabel: `Generate ${noAccountCount} Akun`,
      tone: "primary",
      onConfirm: async () => {
        const res = await fetch("/api/admin/accounts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target: tab }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          created?: number;
          failed?: number;
          errors?: string[];
          error?: string;
          message?: string;
        };
        if (!res.ok || !payload.ok) {
          throw new Error(payload.error || "Gagal generate akun.");
        }
        if (payload.message) return payload.message;
        if ((payload.failed ?? 0) > 0) {
          const previewErr = (payload.errors ?? []).slice(0, 3).join("; ");
          throw new Error(
            `Berhasil ${payload.created ?? 0}, gagal ${payload.failed}: ${previewErr}`
          );
        }
        return `Berhasil membuat ${payload.created ?? 0} akun ${TABS[tab].label.toLowerCase()}.`;
      },
    });
  }

  async function downloadPdfAccounts() {
    if (tab !== "guru" && tab !== "siswa") return;
    await run(async () => {
      const res = await fetch(`/api/admin/accounts/pdf-data?type=${tab}`, {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => ({}))) as AccountPdfPayload & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || "Gagal menyiapkan data PDF akun.");
      }
      if (!payload.rows || payload.rows.length === 0) {
        throw new Error(`Belum ada akun ${TABS[tab].label.toLowerCase()} yang bisa diunduh.`);
      }
      downloadAccountsPdf(payload);
      return `PDF akun ${TABS[tab].label.toLowerCase()} berhasil diunduh (${payload.rows.length} akun).`;
    });
  }

  function requestToggleActive(r: MasterRow, nextAktif: boolean) {
    if (!r.akun_id) return;
    const verb = nextAktif ? "mengaktifkan" : "menonaktifkan";
    setConfirmState({
      title: nextAktif ? "Aktifkan Akun?" : "Nonaktifkan Akun?",
      message: `Yakin ingin ${verb} akun "${r.nama}"?${nextAktif ? "" : " Pengguna tidak akan dapat masuk hingga akun diaktifkan kembali."}`,
      confirmLabel: nextAktif ? "Ya, Aktifkan" : "Ya, Nonaktifkan",
      tone: nextAktif ? "primary" : "danger",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/accounts/${r.akun_id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle_active", aktif: nextAktif }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(payload.error || `Gagal ${verb} akun.`);
        return `Akun ${r.nama} berhasil di${nextAktif ? "aktifkan" : "nonaktifkan"}.`;
      },
    });
  }

  function requestResetPassword(r: MasterRow) {
    if (!r.akun_id) return;
    setConfirmState({
      title: "Reset Password Akun?",
      message: `Password "${r.nama}" akan dikembalikan ke password bawaan sekolah dan pengguna wajib mengganti password saat login berikutnya.`,
      confirmLabel: "Ya, Reset Password",
      tone: "warning",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/accounts/${r.akun_id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "reset_password" }),
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(payload.error || "Gagal mereset password.");
        return `Password ${r.nama} berhasil direset ke password bawaan.`;
      },
    });
  }

  function requestResetSession(r: MasterRow) {
    if (!r.akun_id) return;
    setConfirmState({
      title: "Reset Sesi Perangkat?",
      message: `Ikatan perangkat HP untuk "${r.nama}" akan dilepas agar pengguna dapat login kembali di perangkat baru.`,
      confirmLabel: "Ya, Reset Sesi",
      tone: "warning",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/accounts/${r.akun_id}/reset-session`, {
          method: "POST",
        });
        const payload = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(payload.error || "Gagal mereset sesi perangkat.");
        return `Ikatan perangkat HP ${r.nama} berhasil direset.`;
      },
    });
  }

  async function executeConfirm() {
    if (!confirmState) return;
    const fn = confirmState.onConfirm;
    setConfirmState(null);
    await run(fn);
  }

  // Lookup map cepat
  const kelasById = useMemo(() => new Map(kelas.map((k) => [k.id, k.nama])), [kelas]);
  const mapelById = useMemo(() => new Map(mapel.map((m) => [m.id, m.singkatan ?? m.nama])), [mapel]);

  // Filter & pencarian
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "siswa" && kelasFilter !== "all" && r.kelas_id !== kelasFilter) {
        return false;
      }
      if (!q) return true;
      const hay: string[] = [r.nama];
      if (r.singkatan) hay.push(r.singkatan);
      if (r.kode) hay.push(r.kode);
      if (r.nip) hay.push(r.nip);
      if (r.nis) hay.push(r.nis);
      if (tab === "siswa" && r.kelas_id) hay.push(kelasById.get(r.kelas_id) ?? "");
      if (tab === "guru" && r.guru_mapel) {
        r.guru_mapel.forEach((gm) => hay.push(mapelById.get(gm.mapel_id) ?? ""));
      }
      if (r.akun_id && akunMap[r.akun_id]) hay.push(akunMap[r.akun_id].email);
      return hay.some((v) => v.toLowerCase().includes(q));
    });
  }, [rows, search, tab, kelasFilter, kelasById, mapelById, akunMap]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredRows.slice(startIdx, startIdx + PAGE_SIZE);

  const errorCount = preview.filter((p) => p.salah).length;
  const validCount = preview.length - errorCount;
  const noAccountCount =
    tab === "guru" || tab === "siswa" ? rows.filter((r) => !r.akun_id).length : 0;
  const hasAccountCount =
    tab === "guru" || tab === "siswa" ? rows.length - noAccountCount : 0;
  const activeMeta = TABS[tab];
  const isAccountTab = tab === "guru" || tab === "siswa";

  // Nomor halaman ringkas
  const pageNumbers = useMemo(() => {
    const nums: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [safePage, totalPages]);

  return (
    <div className="min-w-0 space-y-6 text-[18px] leading-relaxed text-[var(--text-primary)] [&_button]:gap-[8px] [&_button]:rounded-2xl [&_button]:text-[18px] [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-2 [&_button]:focus-visible:outline-[var(--border-input-focus)] [&_button_svg]:shrink-0 [&_input:not([type=checkbox]):not([type=file])]:min-h-[52px] [&_input]:text-[18px] [&_select]:min-h-[52px] [&_select]:text-[18px]">
      {/* Animasi tipis scoped khusus halaman Master Data */}
      <style>{`
        @keyframes mdFadeSlide {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mdBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes mdModalIn {
          from { opacity: 0; transform: translateY(10px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .md-panel-enter {
          animation: mdFadeSlide 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .md-backdrop-enter {
          animation: mdBackdropIn 0.16s ease-out both;
        }
        .md-modal-enter {
          animation: mdModalIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .md-panel-enter, .md-backdrop-enter, .md-modal-enter { animation: none; }
        }
      `}</style>

      <header className="relative isolate flex items-start gap-4 overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-[var(--shadow-card)] sm:gap-5 sm:p-7">
        <BookOpen
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 -z-10 h-[160px] w-[160px] rotate-12 text-[var(--accent-teal)] opacity-15"
        />
        <div className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-2xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] sm:h-[64px] sm:w-[64px]">
          <Layers
            aria-hidden="true"
            className="h-[28px] w-[28px] sm:h-[32px] sm:w-[32px]"
          />
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-[16px] font-bold text-[var(--text-secondary)]">
            SaksiUjian · Administrasi sekolah
          </p>
          <h1 className="text-[32px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[40px]">
            Master Data
          </h1>
          <p className="mt-2 text-[16px] leading-relaxed text-[var(--text-secondary)] sm:text-[18px]">
            Pilih kategori untuk mengelola data sekolah.
          </p>
        </div>
      </header>

      {/* Strip Tab Navigasi Master Data */}
      <nav
        aria-label="Kategori Master Data"
        className="grid grid-cols-2 gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-[var(--shadow-card)] sm:grid-cols-3 sm:p-5 lg:grid-cols-5"
      >
        {(Object.keys(TABS) as Tab[]).map((t) => {
          const active = t === tab;
          return (
            <button
              key={t}
              type="button"
              disabled={busy}
              onClick={() => switchTab(t)}
              aria-pressed={active}
              className={`relative inline-flex min-h-[72px] min-w-0 items-center justify-center gap-3 rounded-xl border-2 px-3 py-3 text-[18px] font-bold leading-snug cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${
                t === "siswa" ? "col-span-2 sm:col-span-1" : ""
              } ${
                active
                  ? "shadow-md ring-2 ring-[var(--btn-primary-bg)] ring-offset-2 ring-offset-[var(--bg-panel)]"
                  : "hover:ring-2 hover:ring-[var(--border-input)]"
              }`}
              style={
                active
                  ? {
                      backgroundColor: "var(--btn-primary-bg)",
                      borderColor: "var(--btn-primary-bg)",
                      color: "var(--btn-primary-text)",
                    }
                  : {
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }
              }
            >
              <TabIcon tab={t} className="h-[24px] w-[24px] shrink-0" />
              <span>{TABS[t].label}</span>
              {active && (
                <CheckCircle2
                  aria-hidden="true"
                  className="absolute right-1.5 top-1.5 h-[18px] w-[18px]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Notifikasi Berhasil / Gagal */}
      {error && (
        <div
          role="alert"
          className="md-panel-enter tint-coral flex items-start justify-between gap-4 rounded-2xl border px-5 py-4 text-[18px] font-semibold"
          style={{ borderColor: "rgba(208, 81, 81, 0.35)" }}
        >
          <div className="flex min-w-0 items-start gap-3">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Tutup pesan error"
            className="min-h-[52px] inline-flex shrink-0 items-center gap-[8px] px-3 py-2 text-[18px] font-bold cursor-pointer hover:opacity-90"
          >
            <X className="h-[20px] w-[20px]" />
            <span>Tutup</span>
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="md-panel-enter tint-emerald flex items-start justify-between gap-4 rounded-2xl border px-5 py-4 text-[18px] font-semibold"
          style={{ borderColor: "rgba(94, 194, 180, 0.45)" }}
        >
          <div className="flex min-w-0 items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="break-words">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Tutup notifikasi"
            className="min-h-[52px] inline-flex shrink-0 items-center gap-[8px] px-3 py-2 text-[18px] font-bold cursor-pointer hover:opacity-90"
          >
            <X className="h-[20px] w-[20px]" />
            <span>Tutup</span>
          </button>
        </div>
      )}

      {/* Konten Utama Tab */}
      <div key={tab} className="md-panel-enter space-y-4">
        {/* Header Tab */}
        <section className="summary-banner relative flex flex-col gap-6 border border-[var(--border-subtle)] p-5 shadow-[var(--shadow-card)] sm:p-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <div
              className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-2xl text-white shadow-sm sm:h-[64px] sm:w-[64px]"
              style={{
                backgroundImage: "linear-gradient(135deg, #112840 0%, #1E4358 100%)",
              }}
            >
              <TabIcon
                tab={tab}
                className="h-[28px] w-[28px] sm:h-[32px] sm:w-[32px]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h2
                  className="text-[32px] font-extrabold leading-tight tracking-tight sm:text-[36px]"
                  style={{ color: "var(--text-primary)" }}
                >
                  {activeMeta.title}
                </h2>
                <span
                  className="inline-flex items-center rounded-full px-3 py-1 text-[16px] font-bold tabular"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    color: "var(--text-secondary)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  {loading ? "..." : `${rows.length} data`}
                </span>
              </div>
              <p className="mt-2 text-[16px] leading-relaxed text-[var(--text-secondary)]">
                {activeMeta.description}
              </p>
              {isAccountTab && !loading && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[16px] font-bold leading-relaxed">
                  <span className="tint-emerald inline-flex items-center gap-2 rounded-full px-3 py-1 tabular">
                    <UserCheck className="h-[20px] w-[20px] shrink-0" />
                    {hasAccountCount} punya akun
                  </span>
                  <span className="tint-amber inline-flex items-center gap-2 rounded-full px-3 py-1 tabular">
                    <UserPlus className="h-[20px] w-[20px] shrink-0" />
                    {noAccountCount} belum punya akun
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            disabled={busy}
            className="btn-primary inline-flex min-h-[52px] w-full shrink-0 items-center justify-center gap-3 px-5 py-3 text-[16px] font-bold shadow-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-50 lg:w-auto"
          >
            <Plus aria-hidden="true" className="h-[22px] w-[22px] shrink-0" />
            Tambah {activeMeta.label}
          </button>
        </section>

        {/* Card Toolbar + Tabel Data */}
        <section className="surface-card min-w-0 overflow-hidden rounded-3xl">
          {/* Toolbar Pencarian, Filter Kelas & Aksi Massal */}
          <div
            className="flex flex-col gap-5 border-b bg-[var(--bg-panel)] p-5 sm:p-6"
            style={{ borderColor: "var(--divider)" }}
          >
            <div className="flex min-w-0 flex-col gap-4 md:flex-row md:items-end">
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="md-search"
                  className="mb-2 block text-[16px] font-bold text-[var(--text-primary)]"
                >
                  Cari data
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 h-[22px] w-[22px] -translate-y-1/2"
                    style={{ color: "var(--text-secondary)" }}
                  />
                  <input
                    id="md-search"
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={activeMeta.searchPlaceholder}
                    className="control-input min-h-[56px] w-full rounded-2xl pl-[48px] pr-[128px] text-[18px] placeholder:text-[var(--text-secondary)]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setPage(1);
                      }}
                      aria-label="Hapus pencarian"
                      className="absolute right-1 top-1/2 inline-flex min-h-[52px] -translate-y-1/2 items-center justify-center gap-[8px] px-3 cursor-pointer"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      <X className="h-[20px] w-[20px]" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>

              {tab === "siswa" && (
                <div className="min-w-0 md:w-[260px] md:shrink-0">
                  <label
                    htmlFor="md-kelas-filter"
                    className="mb-2 block text-[16px] font-bold text-[var(--text-primary)]"
                  >
                    Filter kelas
                  </label>
                  <select
                    id="md-kelas-filter"
                    aria-label="Filter kelas"
                    value={kelasFilter}
                    onChange={(e) => {
                      setKelasFilter(e.target.value);
                      setPage(1);
                    }}
                    className="control-input min-h-[56px] w-full rounded-2xl px-4 text-[18px] font-semibold cursor-pointer"
                  >
                    <option value="all">Semua Kelas ({rows.length})</option>
                    {kelas.map((k) => {
                      const count = rows.filter((r) => r.kelas_id === k.id).length;
                      return (
                        <option key={k.id} value={k.id}>
                          {k.nama} ({count})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {isAccountTab && (
              <div className="grid min-w-0 gap-4 border-t border-[var(--divider)] pt-5 sm:grid-cols-2 xl:grid-cols-3">
                {tab === "siswa" && (
                  <div className="min-w-0 space-y-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setImportError("");
                        setImportOpen(true);
                      }}
                      className="inline-flex min-h-[52px] w-full items-center justify-center gap-[8px] rounded-xl border px-4 py-3 text-[16px] font-bold cursor-pointer transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-50"
                      style={{
                        backgroundColor: "var(--bg-soft)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <FileSpreadsheet className="h-[22px] w-[22px] shrink-0" />
                      Import Excel
                    </button>
                    <p className="text-[16px] leading-relaxed text-[var(--text-secondary)]">
                      Tambah banyak siswa dari file Excel.
                    </p>
                  </div>
                )}

                <div className="min-w-0 space-y-2">
                  <button
                    type="button"
                    disabled={busy || noAccountCount === 0}
                    onClick={requestGenerateAccounts}
                    title={
                      noAccountCount === 0
                        ? `Semua ${activeMeta.label.toLowerCase()} sudah memiliki akun`
                        : `Buat akun login untuk ${noAccountCount} ${activeMeta.label.toLowerCase()}`
                    }
                    className="tint-teal inline-flex min-h-[52px] w-full items-center justify-center gap-[8px] rounded-2xl border border-[var(--border-input)] px-4 py-3 text-[18px] font-bold disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Sparkles className="h-[22px] w-[22px] shrink-0" />
                    Generate Akun ({noAccountCount})
                  </button>
                  <p className="text-[16px] leading-relaxed text-[var(--text-secondary)]">
                    Buat akun untuk data yang belum punya akun.
                  </p>
                </div>

                <div className="min-w-0 space-y-2">
                  <button
                    type="button"
                    disabled={busy || hasAccountCount === 0}
                    onClick={downloadPdfAccounts}
                    title={
                      tab === "siswa"
                        ? "Unduh PDF akun siswa (1 halaman per kelas)"
                        : "Unduh PDF akun guru"
                    }
                    className="inline-flex min-h-[52px] w-full items-center justify-center gap-[8px] rounded-xl border px-4 py-3 text-[16px] font-bold cursor-pointer transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <Download className="h-[22px] w-[22px] shrink-0" />
                    {tab === "siswa" ? "PDF Per Kelas" : "Unduh PDF"}
                  </button>
                  <p className="text-[16px] leading-relaxed text-[var(--text-secondary)]">
                    Unduh daftar akun untuk dibagikan.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Kondisi Loading */}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center">
              <Loader2 className="h-[40px] w-[40px] animate-spin text-[var(--text-primary)]" />
              <p
                className="text-[16px] font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                Memuat {activeMeta.title.toLowerCase()}...
              </p>
            </div>
          ) : filteredRows.length === 0 ? (
            /* Kondisi Kosong */
            <div className="flex flex-col items-center justify-center gap-5 px-5 py-16 text-center">
              <div className="tint-teal flex h-[88px] w-[88px] items-center justify-center rounded-3xl shadow-[var(--shadow-card)]">
                <TabIcon tab={tab} className="h-[40px] w-[40px]" />
              </div>
              <div className="space-y-1">
                <p
                  className="text-[18px] font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {rows.length === 0
                    ? `Belum ada ${activeMeta.title.toLowerCase()}`
                    : "Data tidak ditemukan"}
                </p>
                <p
                  className="max-w-md text-[16px] leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {rows.length === 0
                    ? `Klik tombol "+ Tambah ${activeMeta.label}"${tab === "siswa" ? " atau Import Excel" : ""} untuk mulai mengisi data.`
                    : "Coba ubah kata kunci pencarian atau reset filter kelas."}
                </p>
              </div>
              {rows.length === 0 ? (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="btn-primary mt-1 inline-flex min-h-[52px] items-center gap-[8px] px-4 py-3 text-[16px]"
                >
                  <Plus className="h-[22px] w-[22px] shrink-0" />
                  Tambah {activeMeta.label}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setKelasFilter("all");
                    setPage(1);
                  }}
                  className="inline-flex min-h-[52px] items-center gap-[8px] rounded-xl border px-4 py-3 text-[16px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <Search className="h-[22px] w-[22px] shrink-0" />
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            /* Tabel Data Responsif */
            <>
              <div className="min-w-0 2xl:max-h-[72vh] 2xl:overflow-y-auto">
                <table className="block w-full table-fixed border-collapse text-left text-[18px] 2xl:table">
                  <thead className="sticky top-0 z-10 hidden text-[16px] 2xl:table-header-group">
                    <tr className="thead-nilai">
                      <th className="w-[56px] px-3 py-4 text-center font-bold">
                        No
                      </th>
                      {tab === "ruangan" && (
                        <th className="px-4 py-3 font-bold">Kode</th>
                      )}
                      <th className="px-4 py-3 font-bold">
                        {tab === "kelas"
                          ? "Nama Kelas"
                          : tab === "mata_pelajaran"
                            ? "Mata Pelajaran"
                            : tab === "ruangan"
                              ? "Nama Ruangan"
                              : "Nama"}
                      </th>
                      {tab === "mata_pelajaran" && (
                        <th className="px-4 py-3 font-bold">Singkatan</th>
                      )}
                      {tab === "guru" && (
                        <>
                          <th className="px-4 py-3 font-bold">NIP</th>
                          <th className="px-4 py-3 font-bold">Mapel</th>
                        </>
                      )}
                      {tab === "siswa" && (
                        <>
                          <th className="px-4 py-3 font-bold">NIS</th>
                          <th className="px-4 py-3 font-bold">Kelas</th>
                        </>
                      )}
                      {isAccountTab && (
                        <th className="px-4 py-3 font-bold">Akun &amp; Status</th>
                      )}
                      <th className="w-[320px] px-3 py-4 text-left font-bold">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className="grid gap-4 p-3 sm:p-4 2xl:table-row-group 2xl:divide-y 2xl:p-0"
                    style={{ borderColor: "var(--divider)" }}
                  >
                    {pageRows.map((r, idx) => {
                      const akun = r.akun_id ? akunMap[r.akun_id] : undefined;
                      const rowNum = startIdx + idx + 1;
                      const guruMapels =
                        tab === "guru"
                          ? (r.guru_mapel ?? [])
                              .map((g) => mapelById.get(g.mapel_id))
                              .filter((v): v is string => Boolean(v))
                          : [];

                      return (
                        <tr
                          key={r.id}
                          className="grid min-h-[80px] min-w-0 grid-cols-1 rounded-2xl border transition-colors duration-200 odd:bg-[var(--bg-card)] even:bg-[var(--bg-soft)] hover:bg-[var(--accent-aqua)] sm:grid-cols-2 2xl:table-row 2xl:h-[80px] 2xl:rounded-none 2xl:border-0"
                          style={{ borderColor: "var(--divider)" }}
                        >
                          <td
                            className="block min-w-0 px-4 py-3 text-[18px] font-semibold tabular 2xl:table-cell 2xl:px-3 2xl:text-center"
                            style={{ color: "var(--text-secondary)" }}
                          >
                            <span className="mr-2 text-[16px] font-bold 2xl:hidden">
                              No:
                            </span>
                            {rowNum}
                          </td>

                          {tab === "ruangan" && (
                            <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                              <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                                Kode
                              </span>
                              <span className="tint-teal inline-flex rounded-lg px-2.5 py-1 font-bold tabular">
                                {r.kode || "-"}
                              </span>
                            </td>
                          )}

                          <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                            <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                              {tab === "kelas"
                                ? "Nama Kelas"
                                : tab === "mata_pelajaran"
                                  ? "Mata Pelajaran"
                                  : tab === "ruangan"
                                    ? "Nama Ruangan"
                                    : "Nama"}
                            </span>
                            <div className="flex min-w-0 items-center gap-3">
                              {isAccountTab && (
                                <div
                                  className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl text-[18px] font-extrabold text-[var(--btn-primary-text)]"
                                  style={{
                                    backgroundColor: "var(--btn-primary-bg)",
                                  }}
                                >
                                  {getInitials(r.nama)}
                                </div>
                              )}
                              <span
                                className="min-w-0 break-words text-[18px] font-bold leading-relaxed"
                                style={{ color: "var(--text-primary)" }}
                              >
                                {r.nama}
                              </span>
                            </div>
                          </td>

                          {tab === "mata_pelajaran" && (
                            <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                              <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                                Singkatan
                              </span>
                              <span className="tint-teal inline-flex max-w-full break-words rounded-full px-3 py-1 text-[18px] font-bold">
                                {r.singkatan || "-"}
                              </span>
                            </td>
                          )}

                          {tab === "guru" && (
                            <>
                              <td
                                className="block min-w-0 break-words px-4 py-4 text-[18px] tabular 2xl:table-cell 2xl:px-3"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                <span className="mb-2 block text-[16px] font-bold 2xl:hidden">
                                  NIP
                                </span>
                                {r.nip || (
                                  <span style={{ color: "var(--text-secondary)" }}>
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                                <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                                  Mapel
                                </span>
                                <div className="flex flex-wrap gap-[8px]">
                                  {guruMapels.length > 0 ? (
                                    guruMapels.map((singkatan) => (
                                      <span
                                        key={singkatan}
                                        className="tint-teal inline-flex rounded-full px-2 py-0.5 text-[18px] font-bold"
                                      >
                                        {singkatan}
                                      </span>
                                    ))
                                  ) : (
                                    <span style={{ color: "var(--text-secondary)" }}>
                                      —
                                    </span>
                                  )}
                                </div>
                              </td>
                            </>
                          )}

                          {tab === "siswa" && (
                            <>
                              <td
                                className="block min-w-0 break-words px-4 py-4 text-[18px] font-medium tabular 2xl:table-cell 2xl:px-3"
                                style={{ color: "var(--text-secondary)" }}
                              >
                                <span className="mb-2 block text-[16px] font-bold 2xl:hidden">
                                  NIS
                                </span>
                                {r.nis || "-"}
                              </td>
                              <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                                <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                                  Kelas
                                </span>
                                <span className="tint-teal inline-flex max-w-full break-words rounded-full px-3 py-1 text-[18px] font-bold">
                                  {(r.kelas_id && kelasById.get(r.kelas_id)) ||
                                    "Tanpa kelas"}
                                </span>
                              </td>
                            </>
                          )}

                          {isAccountTab && (
                            <td className="block min-w-0 break-words px-4 py-4 align-middle 2xl:table-cell 2xl:px-3">
                              <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                                Akun &amp; Status
                              </span>
                              <div className="flex min-w-0 flex-col gap-[8px]">
                                <div className="flex flex-wrap items-center gap-[8px]">
                                  {!r.akun_id ? (
                                    <span className="tint-amber inline-flex rounded-full px-2 py-0.5 text-[16px] font-bold">
                                      Belum punya akun
                                    </span>
                                  ) : akun?.aktif === false ? (
                                    <span className="tint-coral inline-flex rounded-full px-2 py-0.5 text-[16px] font-bold">
                                      Nonaktif
                                    </span>
                                  ) : (
                                    <span className="tint-emerald inline-flex rounded-full px-2 py-0.5 text-[16px] font-bold">
                                      Aktif
                                    </span>
                                  )}
                                  {akun?.perangkat_id && (
                                    <span
                                      className="tint-teal inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[16px] font-bold"
                                      title="Akun sedang terikat pada satu perangkat HP"
                                    >
                                      <Smartphone className="h-[18px] w-[18px] shrink-0" />
                                      Terikat HP
                                    </span>
                                  )}
                                </div>
                                {akun?.email && (
                                  <span
                                    className="min-w-0 break-all text-[18px] font-medium leading-relaxed text-[var(--text-primary)]"
                                    title={akun.email}
                                  >
                                    {akun.email}
                                  </span>
                                )}
                              </div>
                            </td>
                          )}

                          <td className="col-span-full block min-w-0 px-4 py-3 align-middle 2xl:table-cell 2xl:px-3">
                            <span className="mb-2 block text-[16px] font-bold text-[var(--text-secondary)] 2xl:hidden">
                              Aksi
                            </span>
                            <div className="grid min-w-0 grid-cols-2 gap-[8px]">
                              {isAccountTab && r.akun_id && akun && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => requestToggleActive(r, !akun.aktif)}
                                    title={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                    aria-label={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                    className={`min-h-[52px] ${akun.aktif ? "tint-coral" : "tint-emerald"} inline-flex min-h-[52px] min-w-0 items-center justify-start gap-[8px] rounded-xl px-[8px] py-[8px] text-[16px] font-bold leading-snug cursor-pointer transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40`}
                                  >
                                    {akun.aktif ? (
                                      <UserX className="h-[20px] w-[20px] shrink-0" />
                                    ) : (
                                      <UserCheck className="h-[20px] w-[20px] shrink-0" />
                                    )}
                                    <span className="min-w-0 break-words">
                                      {akun.aktif ? "Nonaktifkan" : "Aktifkan"}
                                    </span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => requestResetPassword(r)}
                                    title="Reset password ke bawaan"
                                    aria-label="Reset password ke bawaan"
                                    className="tint-amber inline-flex min-h-[52px] min-w-0 items-center justify-start gap-[8px] rounded-xl px-[8px] py-[8px] text-[16px] font-bold leading-snug cursor-pointer transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <KeyRound className="h-[20px] w-[20px] shrink-0" />
                                    <span className="min-w-0 break-words">
                                      Reset Password
                                    </span>
                                  </button>

                                  {akun.perangkat_id && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => requestResetSession(r)}
                                      title="Reset sesi perangkat HP"
                                      aria-label="Reset sesi perangkat HP"
                                      className="tint-teal inline-flex min-h-[52px] min-w-0 items-center justify-start gap-[8px] rounded-xl px-[8px] py-[8px] text-[16px] font-bold leading-snug cursor-pointer transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Smartphone className="h-[20px] w-[20px] shrink-0" />
                                      <span className="min-w-0 break-words">
                                        Reset Sesi
                                      </span>
                                    </button>
                                  )}
                                </>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openEditModal(r)}
                                title={`Edit ${activeMeta.label.toLowerCase()}`}
                                aria-label={`Edit ${activeMeta.label.toLowerCase()}`}
                                className="tint-teal inline-flex min-h-[52px] min-w-0 items-center justify-start gap-[8px] rounded-xl px-[8px] py-[8px] text-[16px] font-bold leading-snug cursor-pointer transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Pencil className="h-[20px] w-[20px] shrink-0" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => requestDelete(r)}
                                title={`Hapus ${activeMeta.label.toLowerCase()}`}
                                aria-label={`Hapus ${activeMeta.label.toLowerCase()}`}
                                className="tint-coral inline-flex min-h-[52px] min-w-0 items-center justify-start gap-[8px] rounded-xl px-[8px] py-[8px] text-[16px] font-bold leading-snug cursor-pointer transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2 className="h-[20px] w-[20px] shrink-0" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer Pagination */}
              <div
                className="flex flex-col gap-4 border-t px-4 py-5 text-[16px] leading-relaxed text-[var(--text-primary)] xl:flex-row xl:items-center xl:justify-between"
                style={{ borderColor: "var(--divider)" }}
              >
                <span className="tabular">
                  Menampilkan{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {startIdx + 1}
                  </strong>
                  –
                  <strong style={{ color: "var(--text-primary)" }}>
                    {Math.min(startIdx + PAGE_SIZE, filteredRows.length)}
                  </strong>{" "}
                  dari{" "}
                  <strong style={{ color: "var(--text-primary)" }}>
                    {filteredRows.length}
                  </strong>{" "}
                  data
                </span>

                <div className="flex flex-wrap items-center gap-[8px]">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                    className="inline-flex min-h-[52px] min-w-[52px] items-center justify-center gap-[8px] rounded-xl border px-3 py-2 text-[16px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-panel)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronLeft className="h-[22px] w-[22px] shrink-0" />
                    <span>Sebelumnya</span>
                  </button>

                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      aria-label={`Halaman ${num}`}
                      aria-current={num === safePage ? "page" : undefined}
                      className="inline-flex min-h-[52px] min-w-[52px] items-center justify-center rounded-xl border px-3 py-2 text-[16px] font-bold tabular cursor-pointer transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)]"
                      style={
                        num === safePage
                          ? {
                              backgroundColor: "var(--btn-primary-bg)",
                              borderColor: "var(--btn-primary-bg)",
                              color: "var(--btn-primary-text)",
                            }
                          : {
                              backgroundColor: "var(--bg-panel)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }
                      }
                    >
                      <BookOpen className="h-[20px] w-[20px] shrink-0" />
                      <span>{num}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                    className="inline-flex min-h-[52px] min-w-[52px] items-center justify-center gap-[8px] rounded-xl border px-3 py-2 text-[16px] font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--border-input-focus)] disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-panel)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="h-[22px] w-[22px] shrink-0" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Modal Tambah / Edit Data */}
      {formOpen && (
        <div
          className="md-backdrop-enter fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-form-modal-title"
          onClick={() => !busy && closeFormModal()}
        >
          <div
            className="md-modal-enter max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full" style={{ backgroundColor: "#81B4B5" }} />

            <div className="p-5 sm:p-8">
              <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="tint-teal flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                    <TabIcon tab={tab} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3
                      id="md-form-modal-title"
                      className="text-[24px] font-extrabold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {editId ? `Edit ${activeMeta.label}` : `Tambah ${activeMeta.label}`}
                    </h3>
                    <p
                      className="text-[16px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Lengkapi data berikut lalu simpan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeFormModal}
                  aria-label="Tutup modal"
                  className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-[8px] px-3 py-2 text-[18px] font-bold cursor-pointer transition hover:bg-[var(--bg-soft)] disabled:opacity-50"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <X className="h-[20px] w-[20px]" />
                  <span>Tutup</span>
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="tint-coral mb-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-5">
                {activeMeta.fields.map((f) => (
                  <div key={f.key}>
                    <label
                      htmlFor={`md-field-${f.key}`}
                      className="mb-2 block text-[18px] font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {f.label}{" "}
                      {f.optional && (
                        <span
                          className="font-normal"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          (opsional)
                        </span>
                      )}
                    </label>
                    <input
                      id={`md-field-${f.key}`}
                      type="text"
                      className={inputCls}
                      style={inputStyle}
                      placeholder={f.placeholder}
                      value={form[f.key] ?? ""}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      disabled={busy}
                    />
                  </div>
                ))}

                {tab === "siswa" && (
                  <div>
                    <label
                      htmlFor="md-field-kelas"
                      className="mb-2 block text-[18px] font-bold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Kelas
                    </label>
                    <select
                      id="md-field-kelas"
                      className={inputCls}
                      style={inputStyle}
                      value={form.kelas_id ?? ""}
                      onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
                      disabled={busy}
                    >
                      <option value="">Pilih kelas...</option>
                      {kelas.map((k) => (
                        <option key={k.id} value={k.id}>
                          {k.nama}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {tab === "guru" && (
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[18px]">
                      <span
                        className="font-semibold"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Mata Pelajaran (pilih 1–2)
                      </span>
                      <span
                        className="font-bold tabular"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {mapelIds.length}/2 dipilih
                      </span>
                    </div>
                    {mapel.length === 0 ? (
                      <p
                        className="text-[16px] italic"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Belum ada data mata pelajaran. Tambahkan di tab Mapel terlebih dahulu.
                      </p>
                    ) : (
                      <div className="flex max-h-[240px] flex-wrap gap-3 overflow-y-auto p-1">
                        {mapel.map((m) => {
                          const checked = mapelIds.includes(m.id);
                          const disabled = !checked && mapelIds.length >= 2;
                          return (
                            <label
                              key={m.id}
                              className={`inline-flex min-h-[52px] items-center gap-[8px] rounded-2xl border px-4 py-3 text-[18px] font-bold transition duration-200 focus-within:ring-2 focus-within:ring-[var(--border-input-focus)] ${
                                disabled
                                  ? "opacity-45 cursor-not-allowed"
                                  : "cursor-pointer hover:opacity-90"
                              }`}
                              style={
                                checked
                                  ? {
                                      backgroundColor: "#112840",
                                      borderColor: "#112840",
                                      color: "#FFFFFF",
                                    }
                                  : {
                                      backgroundColor: "var(--bg-panel)",
                                      borderColor: "var(--border-subtle)",
                                      color: "var(--text-secondary)",
                                    }
                              }
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={checked}
                                disabled={disabled || busy}
                                onChange={(e) =>
                                  setMapelIds(
                                    e.target.checked
                                      ? [...mapelIds, m.id]
                                      : mapelIds.filter((id) => id !== m.id)
                                  )
                                }
                              />
                              <BookOpen
                                aria-hidden="true"
                                className="h-[20px] w-[20px] shrink-0"
                              />
                              <span>{m.singkatan || m.nama}</span>
                              {checked && (
                                <CheckCircle2
                                  aria-hidden="true"
                                  className="h-[20px] w-[20px] shrink-0"
                                />
                              )}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div
                  className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t bg-[var(--bg-card)] pt-5 pb-1"
                  style={{ borderColor: "var(--divider)" }}
                >
                  <button
                    type="button"
                    disabled={busy}
                    onClick={closeFormModal}
                    className="inline-flex min-h-[52px] items-center justify-center gap-[8px] border px-5 py-3 text-[18px] font-bold cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <X className="h-[20px] w-[20px]" />
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[52px] btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[16px] disabled:opacity-50"
                  >
                    {busy && (
                      <Loader2 className="h-[20px] w-[20px] animate-spin" />
                    )}
                    {!busy && <CheckCircle2 className="h-[20px] w-[20px]" />}
                    {editId ? "Simpan Perubahan" : `Tambah ${activeMeta.label}`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal Import Excel Siswa (F-014) */}
      {importOpen && (
        <div
          className="md-backdrop-enter fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-import-modal-title"
          onClick={() => !busy && closeImportModal()}
        >
          <div
            className="md-modal-enter flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="h-1.5 w-full shrink-0"
              style={{ backgroundColor: "#1A6B5F" }}
            />

            <div
              className="flex shrink-0 flex-wrap items-start justify-between gap-4 border-b p-5 sm:p-8"
              style={{ borderColor: "var(--divider)" }}
            >
              <div className="flex items-center gap-3">
                <div className="tint-emerald flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="md-import-modal-title"
                    className="text-[24px] font-extrabold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Import Siswa dari Excel
                  </h3>
                  <p
                    className="text-[16px]"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Gunakan file .xlsx / .xls dengan kolom wajib: Nama, NIS, Kelas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={closeImportModal}
                aria-label="Tutup modal import"
                className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-[8px] px-3 py-2 text-[18px] font-bold cursor-pointer transition hover:bg-[var(--bg-soft)] disabled:opacity-50"
                style={{ color: "var(--text-secondary)" }}
              >
                <X className="h-[20px] w-[20px]" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-8">
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-dashed p-4"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-input)",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="tint-teal flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
                    <Upload className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-[18px] font-bold break-words"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {importFileName || "Pilih file Excel untuk pratinjau"}
                    </p>
                    <p
                      className="text-[16px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Baris error akan ditandai merah sebelum disimpan.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        readExcel(file).catch(() =>
                          setImportError("File Excel tidak dapat dibaca.")
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[52px] btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-[16px] disabled:opacity-50"
                  >
                    <Upload className="h-[20px] w-[20px]" />
                    Pilih File
                  </button>
                  <button
                    type="button"
                    onClick={downloadTemplate}
                    className="inline-flex min-h-[52px] items-center gap-[8px] rounded-2xl border px-4 py-3 text-[18px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <Download className="h-[20px] w-[20px]" />
                    Template
                  </button>
                </div>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="tint-coral flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[16px] font-semibold"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {preview.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[16px] font-bold">
                    <span
                      className="rounded-full px-3 py-1 tabular"
                      style={{
                        backgroundColor: "var(--bg-soft)",
                        color: "var(--text-primary)",
                      }}
                    >
                      Total: {preview.length} baris
                    </span>
                    <span className="tint-emerald rounded-full px-3 py-1 text-[16px] tabular">
                      Valid: {validCount}
                    </span>
                    {errorCount > 0 && (
                      <span className="tint-coral rounded-full px-3 py-1 text-[16px] tabular">
                        Error: {errorCount} (perbaiki di file Excel)
                      </span>
                    )}
                  </div>

                  <div
                    className="max-h-[400px] overflow-y-auto rounded-2xl border"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <table className="block w-full table-fixed border-collapse text-left text-[18px] lg:table">
                      <thead className="thead-kehadiran sticky top-0 z-10 hidden text-[16px] lg:table-header-group">
                        <tr>
                          <th className="w-10 px-3 py-2.5 text-center font-bold">#</th>
                          <th className="px-3 py-2.5 font-bold">Nama</th>
                          <th className="px-3 py-2.5 font-bold">NIS</th>
                          <th className="px-3 py-2.5 font-bold">Kelas</th>
                          <th className="px-3 py-2.5 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody
                        className="grid gap-3 p-3 lg:table-row-group lg:divide-y lg:p-0"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        {preview.map((p, i) => {
                          const hasErr = Boolean(p.salah);
                          return (
                            <tr
                              key={i}
                              className={
                                hasErr
                                  ? "tint-coral grid min-h-[80px] grid-cols-1 rounded-2xl border break-words sm:grid-cols-2 lg:table-row lg:h-[80px] lg:rounded-none"
                                  : "grid min-h-[80px] grid-cols-1 rounded-2xl border break-words odd:bg-[var(--bg-card)] even:bg-[var(--bg-soft)] sm:grid-cols-2 lg:table-row lg:h-[80px] lg:rounded-none"
                              }
                              style={hasErr ? undefined : { borderColor: "var(--divider)" }}
                            >
                              <td className="block min-w-0 px-3 py-3 lg:table-cell text-center font-semibold tabular">
                                <span className="mr-2 text-[16px] font-bold lg:hidden">
                                  No:
                                </span>
                                {i + 1}
                              </td>
                              <td className="block min-w-0 px-3 py-3 lg:table-cell font-semibold">
                                <span className="mb-1 block text-[16px] font-bold lg:hidden">
                                  Nama
                                </span>
                                {p.nama || (
                                  <span className="italic opacity-70">(kosong)</span>
                                )}
                              </td>
                              <td className="block min-w-0 px-3 py-3 lg:table-cell tabular">
                                <span className="mb-1 block text-[16px] font-bold lg:hidden">
                                  NIS
                                </span>
                                {p.nis || (
                                  <span className="italic opacity-70">(kosong)</span>
                                )}
                              </td>
                              <td className="block min-w-0 px-3 py-3 lg:table-cell">
                                <span className="mb-1 block text-[16px] font-bold lg:hidden">
                                  Kelas
                                </span>
                                {p.namaKelas || (
                                  <span className="italic opacity-70">(kosong)</span>
                                )}
                              </td>
                              <td className="block min-w-0 px-3 py-3 lg:table-cell">
                                <span className="mb-1 block text-[16px] font-bold lg:hidden">
                                  Status
                                </span>
                                {hasErr ? (
                                  <span className="inline-flex items-center gap-1 font-bold">
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                    {p.salah}
                                  </span>
                                ) : (
                                  <span className="tint-emerald inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[16px] font-bold">
                                    <CheckCircle2 className="h-3 w-3" /> Valid
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div
              className="flex flex-wrap items-center justify-end gap-2.5 px-5 sm:px-6 py-4 border-t shrink-0"
              style={{
                borderColor: "var(--divider)",
                backgroundColor: "var(--bg-panel)",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={closeImportModal}
                className="inline-flex min-h-[52px] items-center justify-center gap-[8px] border px-5 py-3 text-[18px] font-bold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <X className="h-[20px] w-[20px]" />
                Batal
              </button>
              <button
                type="button"
                disabled={busy || preview.length === 0 || errorCount > 0}
                onClick={saveImport}
                className="min-h-[52px] btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-[16px] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <Loader2 className="h-[20px] w-[20px] animate-spin" />}
                {!busy && <CheckCircle2 className="h-[20px] w-[20px]" />}
                Simpan {preview.length > 0 ? `${preview.length} Siswa` : "Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi */}
      {confirmState && (
        <div
          className="md-backdrop-enter fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-confirm-modal-title"
          onClick={() => !busy && setConfirmState(null)}
        >
          <div
            className="md-modal-enter max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="h-1.5 w-full"
              style={{
                backgroundColor:
                  confirmState.tone === "danger"
                    ? "#D05151"
                    : confirmState.tone === "warning"
                      ? "#DDA458"
                      : "#81B4B5",
              }}
            />

            <div className="p-5 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div
                  className={`${
                    confirmState.tone === "danger"
                      ? "tint-coral"
                      : confirmState.tone === "warning"
                        ? "tint-amber"
                        : "tint-teal"
                  } flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}
                >
                  <AlertCircle className="h-5 w-5" />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmState(null)}
                  aria-label="Tutup dialog"
                  className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-[8px] px-3 py-2 text-[18px] font-bold cursor-pointer transition hover:bg-[var(--bg-soft)] disabled:opacity-50"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <X className="h-[20px] w-[20px]" />
                  <span>Tutup</span>
                </button>
              </div>

              <h3
                id="md-confirm-modal-title"
                className="mt-4 text-[24px] font-extrabold"
                style={{ color: "var(--text-primary)" }}
              >
                {confirmState.title}
              </h3>
              <p
                className="mt-1.5 text-[16px] leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                {confirmState.message}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmState(null)}
                  className="inline-flex min-h-[52px] items-center justify-center gap-[8px] border px-5 py-3 text-[18px] font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--bg-soft)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <X className="h-[20px] w-[20px]" />
                  Batal
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={executeConfirm}
                  className={
                    confirmState.tone === "danger"
                      ? "min-h-[52px] btn-coral inline-flex items-center gap-1.5 px-4 py-2 text-[16px] disabled:opacity-50"
                      : confirmState.tone === "warning"
                        ? "min-h-[52px] tint-amber inline-flex items-center gap-[8px] rounded-2xl px-5 py-3 text-[18px] font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                        : "min-h-[52px] btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-[16px] disabled:opacity-50"
                  }
                >
                  {busy && <Loader2 className="h-[20px] w-[20px] animate-spin" />}
                  {!busy &&
                    (confirmState.tone === "danger" ? (
                      <Trash2 className="h-[20px] w-[20px]" />
                    ) : (
                      <CheckCircle2 className="h-[20px] w-[20px]" />
                    ))}
                  {confirmState.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}