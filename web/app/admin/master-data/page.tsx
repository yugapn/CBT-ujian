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

const INPUT_CLASS =
  "w-full rounded-xl border px-3 py-2 text-xs font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]";
const INPUT_STYLE = {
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
  const [counts, setCounts] = useState<Record<Tab, number>>({
    kelas: 0,
    mata_pelajaran: 0,
    ruangan: 0,
    guru: 0,
    siswa: 0,
  });
  const [countsLoaded, setCountsLoaded] = useState(false);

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

  const loadCounts = useCallback(async () => {
    const db = createClient();
    const [kRes, mRes, rRes, gRes, sRes] = await Promise.all([
      db.from("kelas").select("id", { count: "exact", head: true }),
      db.from("mata_pelajaran").select("id", { count: "exact", head: true }),
      db.from("ruangan").select("id", { count: "exact", head: true }),
      db.from("guru").select("id", { count: "exact", head: true }),
      db.from("siswa").select("id", { count: "exact", head: true }),
    ]);
    setCounts({
      kelas: kRes.count ?? 0,
      mata_pelajaran: mRes.count ?? 0,
      ruangan: rRes.count ?? 0,
      guru: gRes.count ?? 0,
      siswa: sRes.count ?? 0,
    });
    setCountsLoaded(true);
  }, []);

  const load = useCallback(async () => {
    const res = await fetchTabData(tab);
    if (res.err) setError(pesan(res.err));
    setRows(res.rows);
    setKelas(res.kelas);
    setMapel(res.mapel);
    setAkunMap(res.akunMap);
    void loadCounts();
  }, [tab, loadCounts]);

  useEffect(() => {
    let active = true;
    const db = createClient();
    Promise.all([
      db.from("kelas").select("id", { count: "exact", head: true }),
      db.from("mata_pelajaran").select("id", { count: "exact", head: true }),
      db.from("ruangan").select("id", { count: "exact", head: true }),
      db.from("guru").select("id", { count: "exact", head: true }),
      db.from("siswa").select("id", { count: "exact", head: true }),
    ]).then(([kRes, mRes, rRes, gRes, sRes]) => {
      if (!active) return;
      setCounts({
        kelas: kRes.count ?? 0,
        mata_pelajaran: mRes.count ?? 0,
        ruangan: rRes.count ?? 0,
        guru: gRes.count ?? 0,
        siswa: sRes.count ?? 0,
      });
      setCountsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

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

  const kpiTint: Record<Tab, string> = {
    kelas: "tint-amber",
    mata_pelajaran: "tint-teal",
    ruangan: "tint-teal",
    guru: "tint-emerald",
    siswa: "tint-teal",
  };

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* Animasi tipis scoped khusus halaman Master Data */}
      <style>{`
        @keyframes mdFadeSlide {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes mdBackdropIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes mdModalIn {
          from { opacity: 0; transform: translateY(8px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .md-panel-enter {
          animation: mdFadeSlide 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .md-backdrop-enter {
          animation: mdBackdropIn 0.15s ease-out both;
        }
        .md-modal-enter {
          animation: mdModalIn 0.2s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .md-panel-enter, .md-backdrop-enter, .md-modal-enter { animation: none; }
        }
      `}</style>

      {/* 1. Banner Atas — persis pola banner Dashboard Utama */}
      <section className="summary-banner p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tint-teal inline-flex rounded-full px-3 py-0.5 text-[11px] font-bold">
              Master Data Sekolah
            </span>
          </div>
          <h2
            className="text-xl sm:text-2xl font-extrabold tracking-tight truncate"
            style={{ color: "var(--text-primary)" }}
          >
            {activeMeta.title}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
            {activeMeta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openCreateModal}
            disabled={busy}
            className="btn-coral inline-flex items-center gap-2 px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah {activeMeta.label}
          </button>

          {isAccountTab && (
            <button
              type="button"
              disabled={busy || noAccountCount === 0}
              onClick={requestGenerateAccounts}
              title={
                noAccountCount === 0
                  ? `Semua ${activeMeta.label.toLowerCase()} sudah memiliki akun`
                  : `Buat akun login untuk ${noAccountCount} ${activeMeta.label.toLowerCase()}`
              }
              className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Generate Akun ({noAccountCount})
            </button>
          )}
        </div>
      </section>

      {/* 2. Baris 5 Kartu Statistik Kecil — persis pola KPI Dashboard Utama */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {(Object.keys(TABS) as Tab[]).map((t) => {
          const isActive = t === tab;
          return (
            <button
              key={t}
              type="button"
              disabled={busy}
              onClick={() => switchTab(t)}
              className={`surface-card group flex items-center gap-3.5 p-4 text-left transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                isActive ? "ring-1.5 ring-[#D05151]" : ""
              }`}
            >
              <div
                className={`${kpiTint[t]} flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl`}
              >
                <TabIcon tab={t} className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p
                  className="text-2xl font-extrabold leading-none tabular"
                  style={{ color: "var(--text-primary)" }}
                >
                  {countsLoaded ? counts[t] : "–"}
                </p>
                <p
                  className="mt-1 text-xs font-medium truncate"
                  style={{ color: "var(--text-muted)" }}
                >
                  {TABS[t].label}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* 3. Strip Ikon Navigasi Master Data (desain final Refky — tidak diubah) */}
      <nav
        aria-label="Kategori Master Data"
        className="flex items-center gap-3 overflow-x-auto no-scrollbar pt-2 pb-2"
      >
        {(Object.keys(TABS) as Tab[]).map((t) => {
          const active = t === tab;
          const tileColors: Record<Tab, { bg: string; fg: string }> = {
            kelas: { bg: "#1E4358", fg: "#E1F5F5" },
            mata_pelajaran: { bg: "#81B4B5", fg: "#112840" },
            ruangan: { bg: "#CFE8E9", fg: "#1E4358" },
            guru: { bg: "#0E293D", fg: "#D9EFF0" },
            siswa: { bg: "#D68583", fg: "#112840" },
          };
          const colors = tileColors[t];
          return (
            <button
              key={t}
              type="button"
              disabled={busy}
              onClick={() => switchTab(t)}
              aria-pressed={active}
              className="group relative flex shrink-0 flex-col items-center gap-1.5 px-2.5 pt-2 pb-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-150 group-hover:-translate-y-0.5 ${
                  active ? "ring-2 ring-[#D05151] ring-offset-2 ring-offset-[var(--bg-canvas)]" : ""
                }`}
                style={{ backgroundColor: colors.bg, color: colors.fg }}
              >
                <TabIcon tab={t} className="h-5 w-5" />
              </div>
              <span
                className={`text-xs whitespace-nowrap ${
                  active ? "font-bold" : "font-medium"
                }`}
                style={{
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {TABS[t].label}
              </span>
              {active && (
                <span className="absolute bottom-0 left-2.5 right-2.5 h-0.5 rounded-full bg-[#D05151]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Notifikasi Berhasil / Gagal */}
      {error && (
        <div
          role="alert"
          className="md-panel-enter tint-coral flex items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(208, 81, 81, 0.35)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Tutup pesan error"
            className="shrink-0 rounded-lg p-1 cursor-pointer hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="md-panel-enter tint-emerald flex items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(129, 180, 181, 0.45)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="break-words">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Tutup notifikasi"
            className="shrink-0 rounded-lg p-1 cursor-pointer hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 4. Kartu Putih Utama (Header + Pencarian + Toolbar + Tabel + Pagination) — persis gaya Dashboard */}
      <section key={tab} className="md-panel-enter surface-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
        {/* Header Kartu (mirip "Ujian Aktif / Terdekat" & "Aktivitas Terbaru") */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`${kpiTint[tab]} flex h-9 w-9 shrink-0 items-center justify-center rounded-xl`}>
              <TabIcon tab={tab} className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  className="text-sm font-extrabold"
                  style={{ color: "var(--text-primary)" }}
                >
                  Daftar {activeMeta.label}
                </h3>
                {isAccountTab && !loading && (
                  <>
                    <span className="tint-emerald inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular">
                      <UserCheck className="h-2.5 w-2.5" />
                      {hasAccountCount} aktif akun
                    </span>
                    <span className="tint-amber inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular">
                      <UserPlus className="h-2.5 w-2.5" />
                      {noAccountCount} belum punya
                    </span>
                  </>
                )}
              </div>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                Total {loading ? "…" : rows.length} data terdaftar
                {filteredRows.length !== rows.length && !loading
                  ? ` • ${filteredRows.length} cocok dengan filter`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex w-48 sm:w-56 items-center">
              <Search
                className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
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
                aria-label="Cari data"
                className="h-8 w-full rounded-xl border pl-8 pr-7 text-xs outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                style={INPUT_STYLE}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 rounded-md p-0.5 cursor-pointer hover:bg-black/5"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {tab === "siswa" && (
              <select
                id="md-kelas-filter"
                aria-label="Filter kelas"
                value={kelasFilter}
                onChange={(e) => {
                  setKelasFilter(e.target.value);
                  setPage(1);
                }}
                className="h-8 rounded-xl border px-2.5 text-xs font-semibold outline-none cursor-pointer focus:ring-2 focus:ring-[#81B4B5]"
                style={INPUT_STYLE}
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
            )}

            {tab === "siswa" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setImportError("");
                  setImportOpen(true);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-[#81B4B5]" />
                <span>Import Excel</span>
              </button>
            )}

            {isAccountTab && (
              <button
                type="button"
                disabled={busy || hasAccountCount === 0}
                onClick={downloadPdfAccounts}
                title={
                  tab === "siswa"
                    ? "Unduh PDF akun siswa (1 halaman per kelas)"
                    : "Unduh PDF akun guru"
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold cursor-pointer transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <Download className="h-3.5 w-3.5 text-[#D05151]" />
                <span>{tab === "siswa" ? "PDF Per Kelas" : "Unduh PDF"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Isi Kartu: Loading / Empty State / Tabel */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-[#81B4B5]" />
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Memuat {activeMeta.title.toLowerCase()}...
            </p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-8 text-center space-y-3"
            style={{
              backgroundColor: "var(--bg-panel)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl" style={{ color: "var(--text-muted)" }}>
              <TabIcon tab={tab} className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                {rows.length === 0
                  ? `Belum ada ${activeMeta.title.toLowerCase()}`
                  : "Data tidak ditemukan"}
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {rows.length === 0
                  ? `Klik "+ Tambah ${activeMeta.label}"${tab === "siswa" ? " atau Import Excel" : ""} untuk mulai mengisi data.`
                  : "Coba ubah kata kunci pencarian atau reset filter kelas."}
              </p>
            </div>
            {rows.length === 0 ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-coral inline-flex items-center gap-2 px-4 py-2 text-xs"
              >
                <Plus className="h-4 w-4" />
                Tambah {activeMeta.label} Pertama
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setKelasFilter("all");
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              className="overflow-x-auto rounded-xl border"
              style={{ borderColor: "var(--divider)" }}
            >
              <table className="w-full min-w-[580px] border-collapse text-left text-xs">
                <thead>
                  <tr
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: "var(--bg-soft)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <th className="w-11 px-3 py-2.5 text-center">No</th>
                    {tab === "ruangan" && <th className="w-24 px-3 py-2.5">Kode</th>}
                    <th className="px-3 py-2.5">
                      {tab === "kelas"
                        ? "Nama Kelas"
                        : tab === "mata_pelajaran"
                          ? "Mata Pelajaran"
                          : tab === "ruangan"
                            ? "Nama Ruangan"
                            : "Nama"}
                    </th>
                    {tab === "mata_pelajaran" && (
                      <th className="w-32 px-3 py-2.5">Singkatan</th>
                    )}
                    {tab === "guru" && (
                      <>
                        <th className="w-36 px-3 py-2.5">NIP</th>
                        <th className="px-3 py-2.5">Mapel</th>
                      </>
                    )}
                    {tab === "siswa" && (
                      <>
                        <th className="w-28 px-3 py-2.5">NIS</th>
                        <th className="w-28 px-3 py-2.5">Kelas</th>
                      </>
                    )}
                    {isAccountTab && <th className="px-3 py-2.5">Akun &amp; Status</th>}
                    <th className="w-32 px-3 py-2.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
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
                        className="transition-colors hover:bg-[#81B4B5]/10"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <td
                          className="px-3 py-2 text-center font-medium tabular"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {rowNum}
                        </td>

                        {tab === "ruangan" && (
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="tint-teal inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold tabular">
                              {r.kode || "-"}
                            </span>
                          </td>
                        )}

                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {isAccountTab && (
                              <span
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold text-white"
                                style={{
                                  backgroundColor:
                                    tab === "guru" ? "#1E4358" : "#81B4B5",
                                }}
                              >
                                {getInitials(r.nama)}
                              </span>
                            )}
                            <span
                              className="font-semibold truncate"
                              style={{ color: "var(--text-primary)" }}
                            >
                              {r.nama}
                            </span>
                          </div>
                        </td>

                        {tab === "mata_pelajaran" && (
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span className="tint-teal inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold">
                              {r.singkatan || "-"}
                            </span>
                          </td>
                        )}

                        {tab === "guru" && (
                          <>
                            <td
                              className="px-3 py-2 tabular whitespace-nowrap"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {r.nip || <span style={{ color: "var(--text-muted)" }}>—</span>}
                            </td>
                            <td className="px-3 py-2">
                              <div className="flex flex-wrap gap-1">
                                {guruMapels.length > 0 ? (
                                  guruMapels.map((singkatan) => (
                                    <span
                                      key={singkatan}
                                      className="tint-teal inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold"
                                    >
                                      {singkatan}
                                    </span>
                                  ))
                                ) : (
                                  <span style={{ color: "var(--text-muted)" }}>—</span>
                                )}
                              </div>
                            </td>
                          </>
                        )}

                        {tab === "siswa" && (
                          <>
                            <td
                              className="px-3 py-2 tabular whitespace-nowrap"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {r.nis || "-"}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className="tint-teal inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold">
                                {(r.kelas_id && kelasById.get(r.kelas_id)) || "Tanpa kelas"}
                              </span>
                            </td>
                          </>
                        )}

                        {isAccountTab && (
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {!r.akun_id ? (
                                <span className="tint-amber inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                                  Belum punya akun
                                </span>
                              ) : akun?.aktif === false ? (
                                <span className="tint-coral inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                                  Nonaktif
                                </span>
                              ) : (
                                <span className="tint-emerald inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap">
                                  Aktif
                                </span>
                              )}
                              {akun?.perangkat_id && (
                                <span
                                  className="tint-teal inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap"
                                  title="Akun sedang terikat pada satu perangkat HP"
                                >
                                  <Smartphone className="h-2.5 w-2.5" />
                                  Terikat HP
                                </span>
                              )}
                              {akun?.email && (
                                <span
                                  className="text-[11px] truncate max-w-[180px]"
                                  style={{ color: "var(--text-muted)" }}
                                  title={akun.email}
                                >
                                  {akun.email}
                                </span>
                              )}
                            </div>
                          </td>
                        )}

                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {isAccountTab && r.akun_id && akun && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => requestToggleActive(r, !akun.aktif)}
                                  title={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                  aria-label={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                  className={`${akun.aktif ? "tint-coral" : "tint-emerald"} inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40`}
                                >
                                  {akun.aktif ? (
                                    <UserX className="h-3.5 w-3.5" />
                                  ) : (
                                    <UserCheck className="h-3.5 w-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => requestResetPassword(r)}
                                  title="Reset password ke bawaan"
                                  aria-label="Reset password ke bawaan"
                                  className="tint-amber inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                </button>

                                {akun.perangkat_id && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => requestResetSession(r)}
                                    title="Reset sesi perangkat HP"
                                    aria-label="Reset sesi perangkat HP"
                                    className="tint-teal inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    <Smartphone className="h-3.5 w-3.5" />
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
                              className="tint-teal inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => requestDelete(r)}
                              title={`Hapus ${activeMeta.label.toLowerCase()}`}
                              aria-label={`Hapus ${activeMeta.label.toLowerCase()}`}
                              className="tint-coral inline-flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
              className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
              style={{ color: "var(--text-muted)" }}
            >
              <span className="tabular">
                Menampilkan{" "}
                <strong style={{ color: "var(--text-primary)" }}>{startIdx + 1}</strong>–
                <strong style={{ color: "var(--text-primary)" }}>
                  {Math.min(startIdx + PAGE_SIZE, filteredRows.length)}
                </strong>{" "}
                dari{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  {filteredRows.length}
                </strong>{" "}
                data
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman sebelumnya"
                  title="Halaman sebelumnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    aria-label={`Halaman ${num}`}
                    aria-current={num === safePage ? "page" : undefined}
                    className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg border px-1.5 text-[11px] font-bold tabular cursor-pointer transition"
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
                    {num}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Halaman berikutnya"
                  title="Halaman berikutnya"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Modal Tambah / Edit Data (gaya selaras ExamModals.tsx) */}
      {formOpen && (
        <div
          className="md-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-form-modal-title"
          onClick={() => !busy && closeFormModal()}
        >
          <div
            className="md-modal-enter max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="tint-teal flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                  <TabIcon tab={tab} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="md-form-modal-title"
                    className="text-base font-bold leading-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {editId ? `Edit ${activeMeta.label}` : `Tambah ${activeMeta.label}`}
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Lengkapi data berikut lalu simpan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={closeFormModal}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 cursor-pointer hover:bg-black/5 disabled:opacity-50"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="tint-coral mb-3 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5">
              {activeMeta.fields.map((f) => (
                <div key={f.key}>
                  <label
                    htmlFor={`md-field-${f.key}`}
                    className="mb-1 block text-xs font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {f.label}{" "}
                    {f.optional && (
                      <span className="font-normal" style={{ color: "var(--text-muted)" }}>
                        (opsional)
                      </span>
                    )}
                  </label>
                  <input
                    id={`md-field-${f.key}`}
                    type="text"
                    className={INPUT_CLASS}
                    style={INPUT_STYLE}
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
                    className="mb-1 block text-xs font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Kelas
                  </label>
                  <select
                    id="md-field-kelas"
                    className={INPUT_CLASS}
                    style={INPUT_STYLE}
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
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                      Mata Pelajaran (pilih 1–2)
                    </span>
                    <span className="font-bold tabular" style={{ color: "var(--text-muted)" }}>
                      {mapelIds.length}/2 dipilih
                    </span>
                  </div>
                  {mapel.length === 0 ? (
                    <p className="text-xs italic" style={{ color: "var(--text-muted)" }}>
                      Belum ada data mata pelajaran. Tambahkan di tab Mapel terlebih dahulu.
                    </p>
                  ) : (
                    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto py-0.5">
                      {mapel.map((m) => {
                        const checked = mapelIds.includes(m.id);
                        const disabled = !checked && mapelIds.length >= 2;
                        return (
                          <label
                            key={m.id}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
                              disabled
                                ? "opacity-45 cursor-not-allowed"
                                : "cursor-pointer hover:opacity-90"
                            }`}
                            style={
                              checked
                                ? {
                                    backgroundColor: "#1E4358",
                                    borderColor: "#1E4358",
                                    color: "#CFE8E9",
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
                            <span>{m.singkatan || m.nama}</span>
                            {checked && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div
                className="flex items-center justify-end gap-2 pt-3 border-t"
                style={{ borderColor: "var(--divider)" }}
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeFormModal}
                  className="rounded-xl border px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  style={{
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editId ? "Simpan Perubahan" : `Tambah ${activeMeta.label}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Import Excel Siswa (F-014, gaya selaras ExamModals.tsx) */}
      {importOpen && (
        <div
          className="md-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-import-modal-title"
          onClick={() => !busy && closeImportModal()}
        >
          <div
            className="md-modal-enter flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4"
              style={{ borderColor: "var(--divider)" }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="tint-emerald flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="md-import-modal-title"
                    className="text-base font-bold leading-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Import Siswa dari Excel
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Format .xlsx / .xls dengan kolom wajib: Nama, NIS, Kelas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={closeImportModal}
                aria-label="Tutup modal import"
                className="rounded-lg p-1.5 cursor-pointer hover:bg-black/5 disabled:opacity-50"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5">
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed p-3.5"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="tint-teal flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                    <Upload className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-xs font-bold truncate"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {importFileName || "Pilih file Excel untuk pratinjau"}
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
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
                    className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Pilih File
                  </button>
                  <button
                    type="button"
                    onClick={downloadTemplate}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Template
                  </button>
                </div>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="tint-coral flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {preview.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    <span
                      className="rounded-full px-2.5 py-0.5 tabular"
                      style={{
                        backgroundColor: "var(--bg-soft)",
                        color: "var(--text-primary)",
                      }}
                    >
                      Total: {preview.length} baris
                    </span>
                    <span className="tint-emerald rounded-full px-2.5 py-0.5 tabular">
                      Valid: {validCount}
                    </span>
                    {errorCount > 0 && (
                      <span className="tint-coral rounded-full px-2.5 py-0.5 tabular">
                        Error: {errorCount} (perbaiki di file Excel)
                      </span>
                    )}
                  </div>

                  <div
                    className="max-h-64 overflow-x-auto overflow-y-auto rounded-xl border"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <table className="w-full min-w-[500px] border-collapse text-left text-xs">
                      <thead className="thead-kehadiran sticky top-0 z-10 text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="w-10 px-3 py-2 text-center font-bold">#</th>
                          <th className="px-3 py-2 font-bold">Nama</th>
                          <th className="px-3 py-2 font-bold">NIS</th>
                          <th className="px-3 py-2 font-bold">Kelas</th>
                          <th className="px-3 py-2 font-bold">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: "var(--divider)" }}>
                        {preview.map((p, i) => {
                          const hasErr = Boolean(p.salah);
                          return (
                            <tr
                              key={i}
                              className={hasErr ? "tint-coral" : ""}
                              style={hasErr ? undefined : { borderColor: "var(--divider)" }}
                            >
                              <td className="px-3 py-2 text-center font-medium tabular">
                                {i + 1}
                              </td>
                              <td className="px-3 py-2 font-semibold">
                                {p.nama || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2 tabular">
                                {p.nis || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2">
                                {p.namaKelas || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2">
                                {hasErr ? (
                                  <span className="inline-flex items-center gap-1 font-bold">
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                                    {p.salah}
                                  </span>
                                ) : (
                                  <span className="tint-emerald inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold">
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
              className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3"
              style={{
                borderColor: "var(--divider)",
                backgroundColor: "var(--bg-panel)",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={closeImportModal}
                className="rounded-xl border px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy || preview.length === 0 || errorCount > 0}
                onClick={saveImport}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Simpan {preview.length > 0 ? `${preview.length} Siswa` : "Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi (gaya selaras kelola-ujian/page.tsx & ExamModals.tsx) */}
      {confirmState && (
        <div
          className="md-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-confirm-modal-title"
          onClick={() => !busy && setConfirmState(null)}
        >
          <div
            className="md-modal-enter w-full max-w-md rounded-2xl border p-5 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3
                id="md-confirm-modal-title"
                className="text-sm font-bold"
                style={{
                  color:
                    confirmState.tone === "danger"
                      ? "#D05151"
                      : "var(--text-primary)",
                }}
              >
                {confirmState.title}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmState(null)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 cursor-pointer hover:bg-black/5 disabled:opacity-50"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p
              className="mb-5 text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              {confirmState.message}
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmState(null)}
                className="rounded-xl border px-4 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                style={{
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={executeConfirm}
                className={
                  confirmState.tone === "danger"
                    ? "btn-coral inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs disabled:opacity-50"
                    : confirmState.tone === "warning"
                      ? "tint-amber inline-flex items-center gap-1.5 rounded-xl border border-transparent px-4 py-1.5 text-xs font-bold cursor-pointer hover:opacity-85 disabled:opacity-50"
                      : "btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs disabled:opacity-50"
                }
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
