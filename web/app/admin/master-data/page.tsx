"use client";

import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  KeyRound,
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
import { buildMasterDummyDataset } from "@/lib/master-dummy-data";
import { createClient } from "@/lib/supabase/client";

type GuruMapelLink = { mapel_id: string };

type AkunSummary = {
  id: string;
  email: string;
  aktif: boolean;
  wajib_ganti_password: boolean;
  perangkat_id: string | null;
};

type KelasRow = {
  id: string;
  nama: string;
};

type MapelRow = {
  id: string;
  nama: string;
  singkatan: string | null;
};

type RuanganRow = {
  id: string;
  kode: string;
  nama: string;
};

type GuruRow = {
  id: string;
  nama: string;
  nip: string | null;
  akun_id: string | null;
  guru_mapel: GuruMapelLink[] | null;
};

type SiswaRow = {
  id: string;
  nama: string;
  nis: string;
  kelas_id: string | null;
  akun_id: string | null;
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
type AccountFilter = "all" | "active" | "no_account" | "inactive";
type FieldKey = "nama" | "singkatan" | "kode" | "nip" | "nis";
type Field = {
  key: FieldKey;
  label: string;
  placeholder: string;
  optional?: boolean;
};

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
    searchPlaceholder: string;
    tileBg: string;
    tileFg: string;
  }
> = {
  kelas: {
    label: "Kelas",
    title: "Data Kelas",
    description: "Rombongan belajar yang terhubung ke data siswa dan matriks jadwal ujian.",
    fields: [{ key: "nama", label: "Nama Kelas", placeholder: "Misal: X RPL 1" }],
    searchPlaceholder: "Cari nama kelas...",
    tileBg: "#1E4358",
    tileFg: "#E1F5F5",
  },
  mata_pelajaran: {
    label: "Mapel",
    title: "Mata Pelajaran",
    description: "Daftar mata pelajaran beserta singkatan resmi untuk kop jadwal cetak.",
    fields: [
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Matematika" },
      { key: "singkatan", label: "Singkatan", placeholder: "Misal: MTK" },
    ],
    searchPlaceholder: "Cari nama atau singkatan mapel...",
    tileBg: "#81B4B5",
    tileFg: "#112840",
  },
  ruangan: {
    label: "Ruangan",
    title: "Data Ruangan",
    description: "Ruang pelaksanaan ujian untuk pembagian peserta dan jadwal pengawas.",
    fields: [
      { key: "kode", label: "Kode Ruangan", placeholder: "Misal: R-01" },
      { key: "nama", label: "Nama Ruangan", placeholder: "Misal: Lab Komputer 1" },
    ],
    searchPlaceholder: "Cari kode atau nama ruangan...",
    tileBg: "#CFE8E9",
    tileFg: "#1E4358",
  },
  guru: {
    label: "Guru",
    title: "Data Guru",
    description: "Guru pengampu (1–2 mapel) sekaligus pengawas ruangan dan kelola akun login.",
    fields: [
      { key: "nip", label: "NIP", placeholder: "Opsional (boleh kosong)", optional: true },
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Budi Santoso, S.Pd" },
    ],
    searchPlaceholder: "Cari nama, NIP, mapel, atau email...",
    tileBg: "#0E293D",
    tileFg: "#D9EFF0",
  },
  siswa: {
    label: "Siswa",
    title: "Data Siswa",
    description: "Peserta ujian per kelas, impor Excel, generate akun login, dan unduh PDF akun.",
    fields: [
      { key: "nama", label: "Nama Lengkap", placeholder: "Misal: Alya Putri Ramadhani" },
      { key: "nis", label: "NIS", placeholder: "Misal: 2025001" },
    ],
    searchPlaceholder: "Cari nama, NIS, kelas, atau email...",
    tileBg: "#D68583",
    tileFg: "#112840",
  },
};

function TabIcon({ tab, className = "h-4 w-4" }: { tab: Tab; className?: string }) {
  switch (tab) {
    case "kelas":
      return <FolderKanban className={className} />;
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
  if (e.code === "23503") return "Tidak bisa dihapus karena masih dipakai oleh jadwal atau ujian.";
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

const INPUT_CLASS =
  "w-full rounded-xl border px-3.5 py-2.5 text-xs font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]";
const INPUT_STYLE = {
  backgroundColor: "var(--bg-panel)",
  borderColor: "var(--border-subtle)",
  color: "var(--text-primary)",
};

export default function MasterDataPage() {
  const [tab, setTab] = useState<Tab>("kelas");
  const [dummyMode, setDummyMode] = useState(true);
  const [kelasList, setKelasList] = useState<KelasRow[]>([]);
  const [mapelList, setMapelList] = useState<MapelRow[]>([]);
  const [ruanganList, setRuanganList] = useState<RuanganRow[]>([]);
  const [guruList, setGuruList] = useState<GuruRow[]>([]);
  const [siswaList, setSiswaList] = useState<SiswaRow[]>([]);
  const [akunMap, setAkunMap] = useState<Record<string, AkunSummary>>({});

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filter, pencarian & pagination
  const [search, setSearch] = useState("");
  const [kelasFilter, setKelasFilter] = useState("all");
  const [mapelFilter, setMapelFilter] = useState("all");
  const [accountFilter, setAccountFilter] = useState<AccountFilter>("all");
  const [page, setPage] = useState(1);

  // Modal Tambah/Edit
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormValues>({});
  const [formError, setFormError] = useState("");
  const [mapelIds, setMapelIds] = useState<string[]>([]);
  const [mapelSearch, setMapelSearch] = useState("");
  const [editId, setEditId] = useState<string | null>(null);

  // Modal Import Excel (F-014)
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importError, setImportError] = useState("");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Modal Konfirmasi
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const loadDummy = useCallback(() => {
    const ds = buildMasterDummyDataset();
    setKelasList(ds.kelas);
    setMapelList(ds.mapel);
    setRuanganList(ds.ruangan);
    setGuruList(ds.guru);
    setSiswaList(ds.siswa);
    setAkunMap(ds.akunMap);
    setLoading(false);
  }, []);

  const loadAll = useCallback(async () => {
    const db = createClient();
    const [kRes, mRes, rRes, gRes, sRes, aRes] = await Promise.all([
      db.from("kelas").select("id, nama").order("nama"),
      db.from("mata_pelajaran").select("id, nama, singkatan").order("nama"),
      db.from("ruangan").select("id, kode, nama").order("kode"),
      db.from("guru").select("id, nama, nip, akun_id, guru_mapel(mapel_id)").order("nama"),
      db.from("siswa").select("id, nama, nis, kelas_id, akun_id").order("nama"),
      db.from("akun").select("id, email, aktif, wajib_ganti_password, perangkat_id"),
    ]);

    const firstErr =
      kRes.error || mRes.error || rRes.error || gRes.error || sRes.error || aRes.error;
    if (firstErr) {
      setError(pesan(firstErr));
    }

    setKelasList((kRes.data as KelasRow[] | null) ?? []);
    setMapelList((mRes.data as MapelRow[] | null) ?? []);
    setRuanganList((rRes.data as RuanganRow[] | null) ?? []);
    setGuruList((gRes.data as GuruRow[] | null) ?? []);
    setSiswaList((sRes.data as SiswaRow[] | null) ?? []);

    const nextAkun: Record<string, AkunSummary> = {};
    for (const item of (aRes.data as AkunSummary[] | null) ?? []) {
      nextAkun[item.id] = item;
    }
    setAkunMap(nextAkun);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (dummyMode) {
      loadDummy();
    } else {
      setLoading(true);
      void loadAll();
    }
  }, [dummyMode, loadDummy, loadAll]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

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
    setMapelSearch("");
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
    setForm(tab === "siswa" && kelasFilter !== "all" ? { kelas_id: kelasFilter } : {});
    setMapelIds(tab === "guru" && mapelFilter !== "all" ? [mapelFilter] : []);
    setMapelSearch("");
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
    setMapelSearch("");
    setFormError("");
    setFormOpen(true);
  }

  function switchTab(
    nextTab: Tab,
    opts?: { kelasId?: string; mapelId?: string }
  ) {
    setSearch("");
    setKelasFilter(opts?.kelasId ?? "all");
    setMapelFilter(opts?.mapelId ?? "all");
    setAccountFilter("all");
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
    if (!dummyMode) {
      await loadAll();
    }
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
      values[f.key] = f.key === "singkatan" || f.key === "kode" ? (v ? v.toUpperCase() : null) : v || null;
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
      const label = TABS[tab].label;
      if (dummyMode) {
        const id = editId ?? `dm-local-${Date.now()}`;
        if (tab === "kelas") {
          const item: KelasRow = { id, nama: values.nama ?? "" };
          setKelasList((prev) =>
            editId ? prev.map((x) => (x.id === id ? item : x)) : [...prev, item]
          );
        } else if (tab === "mata_pelajaran") {
          const item: MapelRow = {
            id,
            nama: values.nama ?? "",
            singkatan: values.singkatan ?? null,
          };
          setMapelList((prev) =>
            editId ? prev.map((x) => (x.id === id ? item : x)) : [...prev, item]
          );
        } else if (tab === "ruangan") {
          const item: RuanganRow = {
            id,
            kode: values.kode ?? "",
            nama: values.nama ?? "",
          };
          setRuanganList((prev) =>
            editId ? prev.map((x) => (x.id === id ? item : x)) : [...prev, item]
          );
        } else if (tab === "guru") {
          const existing = guruList.find((x) => x.id === id);
          const item: GuruRow = {
            id,
            nama: values.nama ?? "",
            nip: values.nip ?? null,
            akun_id: existing?.akun_id ?? null,
            guru_mapel: mapelIds.map((mapel_id) => ({ mapel_id })),
          };
          setGuruList((prev) =>
            editId ? prev.map((x) => (x.id === id ? item : x)) : [...prev, item]
          );
        } else if (tab === "siswa") {
          const existing = siswaList.find((x) => x.id === id);
          const item: SiswaRow = {
            id,
            nama: values.nama ?? "",
            nis: values.nis ?? "",
            kelas_id: values.kelas_id ?? null,
            akun_id: existing?.akun_id ?? null,
          };
          setSiswaList((prev) =>
            editId ? prev.map((x) => (x.id === id ? item : x)) : [...prev, item]
          );
        }
        setNotice(
          `${label} ${editId ? "diperbarui" : "ditambahkan"} (mode preview dummy, tidak disimpan ke Supabase).`
        );
        closeFormModal();
        return;
      }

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

      setNotice(editId ? `${label} berhasil diperbarui.` : `${label} berhasil ditambahkan.`);
      closeFormModal();
      await loadAll();
    } catch (err) {
      setFormError(pesan(err as { code?: string; message: string }));
    } finally {
      setBusy(false);
    }
  }

  function requestDelete(r: MasterRow) {
    const label = tab === "ruangan" && r.kode ? `${r.kode} — ${r.nama}` : r.nama;
    const hasLinkedAccount = (tab === "guru" || tab === "siswa") && Boolean(r.akun_id);
    setConfirmState({
      title: `Hapus ${TABS[tab].label}?`,
      message: `Data "${label}"${hasLinkedAccount ? " beserta akun loginnya" : ""} akan dihapus permanen dari database sekolah. Tindakan ini ditolak otomatis jika data sedang terhubung ke jadwal atau ujian.`,
      confirmLabel: "Ya, Hapus",
      tone: "danger",
      onConfirm: async () => {
        if (dummyMode) {
          if (tab === "kelas") setKelasList((prev) => prev.filter((x) => x.id !== r.id));
          else if (tab === "mata_pelajaran")
            setMapelList((prev) => prev.filter((x) => x.id !== r.id));
          else if (tab === "ruangan")
            setRuanganList((prev) => prev.filter((x) => x.id !== r.id));
          else if (tab === "guru") setGuruList((prev) => prev.filter((x) => x.id !== r.id));
          else if (tab === "siswa") setSiswaList((prev) => prev.filter((x) => x.id !== r.id));
          if (r.akun_id) {
            const aid = r.akun_id;
            setAkunMap((prev) => {
              const next = { ...prev };
              delete next[aid];
              return next;
            });
          }
          return `${label} dihapus dari preview dummy (Supabase tidak disentuh).`;
        }

        const db = createClient();
        const linkedAkunId = r.akun_id;
        if (tab === "guru") {
          const { error: delErr } = await db.from("guru_mapel").delete().eq("guru_id", r.id);
          if (delErr) throw delErr;
        }
        const { error: err } = await db.from(tab).delete().eq("id", r.id);
        if (err) throw err;

        if ((tab === "guru" || tab === "siswa") && linkedAkunId) {
          const res = await fetch(`/api/admin/accounts/${linkedAkunId}`, {
            method: "DELETE",
          });
          if (res.ok) {
            return `${label} beserta akun loginnya berhasil dihapus.`;
          }
          if (res.status === 503) {
            return `${label} berhasil dihapus (akun Auth belum ikut terhapus karena SUPABASE_SECRET_KEY belum diatur).`;
          }
        }
        return `${label} berhasil dihapus.`;
      },
    });
  }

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

    const used = new Set(siswaList.map((s) => String(s.nis).trim()));
    const mapped: PreviewRow[] = data.map((d) => {
      const nama = getCellValue(d, "nama");
      const nis = getCellValue(d, "nis");
      const namaKelas = getCellValue(d, "kelas");
      const k = kelasList.find((x) => x.nama.trim().toLowerCase() === namaKelas.toLowerCase());
      let salah = "";
      if (!nama || !nis || !namaKelas) salah = "Ada kolom kosong";
      else if (!k) salah = "Kelas tidak ada di Data Kelas";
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
      if (dummyMode) {
        const added: SiswaRow[] = preview.map((p, idx) => ({
          id: `dm-imp-${Date.now()}-${idx}`,
          nama: p.nama,
          nis: p.nis,
          kelas_id: p.kelas_id ?? null,
          akun_id: null,
        }));
        setSiswaList((prev) => [...prev, ...added]);
        const count = added.length;
        closeImportModal();
        setNotice(`${count} siswa diimpor ke preview dummy (Supabase tidak disentuh).`);
        return;
      }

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
      await loadAll();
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
        ["Contoh Siswa", "2025001", kelasList[0]?.nama ?? "X RPL 1"],
      ]),
      "Siswa"
    );
    XLSX.writeFile(book, "template-siswa.xlsx");
  }

  const rows: MasterRow[] = useMemo(() => {
    switch (tab) {
      case "kelas":
        return kelasList;
      case "mata_pelajaran":
        return mapelList;
      case "ruangan":
        return ruanganList;
      case "guru":
        return guruList;
      case "siswa":
        return siswaList;
    }
  }, [tab, kelasList, mapelList, ruanganList, guruList, siswaList]);

  // Lookup relasi lintas tab (jumlah siswa per kelas & daftar guru per mapel)
  const kelasById = useMemo(
    () => new Map(kelasList.map((k) => [k.id, k.nama])),
    [kelasList]
  );
  const mapelById = useMemo(
    () => new Map(mapelList.map((m) => [m.id, m])),
    [mapelList]
  );
  const siswaCountByKelas = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of siswaList) {
      if (s.kelas_id) m.set(s.kelas_id, (m.get(s.kelas_id) ?? 0) + 1);
    }
    return m;
  }, [siswaList]);
  const teachersByMapel = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const g of guruList) {
      for (const link of g.guru_mapel ?? []) {
        const arr = m.get(link.mapel_id) ?? [];
        arr.push(g.nama);
        m.set(link.mapel_id, arr);
      }
    }
    return m;
  }, [guruList]);

  const isAccountTab = tab === "guru" || tab === "siswa";
  const noAccountCount = isAccountTab ? rows.filter((r) => !r.akun_id).length : 0;
  const hasAccountCount = isAccountTab ? rows.length - noAccountCount : 0;
  const unstaffedMapelCount = useMemo(
    () => mapelList.filter((m) => (teachersByMapel.get(m.id)?.length ?? 0) === 0).length,
    [mapelList, teachersByMapel]
  );

  function requestGenerateAccounts() {
    if (!isAccountTab || noAccountCount === 0) return;
    setConfirmState({
      title: `Generate Akun ${TABS[tab].label}?`,
      message: `Sistem akan membuat akun login baru untuk ${noAccountCount} ${TABS[tab].label.toLowerCase()} yang belum memiliki akun dengan password bawaan. Pengguna wajib mengganti password saat login pertama.`,
      confirmLabel: `Generate ${noAccountCount} Akun`,
      tone: "primary",
      onConfirm: async () => {
        if (dummyMode) {
          const domain = tab === "siswa" ? "smk.belajar.id" : "guru.smk.id";
          const nextAkun = { ...akunMap };
          let created = 0;
          if (tab === "guru") {
            setGuruList((prev) =>
              prev.map((g) => {
                if (g.akun_id) return g;
                created += 1;
                const aid = `dm-gen-g-${Date.now()}-${created}`;
                const words = g.nama
                  .split(",")[0]
                  .toLowerCase()
                  .replace(/[^a-z\s]/g, "")
                  .trim()
                  .split(/\s+/)
                  .filter((w) => w.length > 2);
                const prefix =
                  words.length >= 2 ? `${words[0]}.${words[1]}` : words[0] ?? "guru";
                nextAkun[aid] = {
                  id: aid,
                  email: `${prefix}${10 + created}@${domain}`,
                  aktif: true,
                  wajib_ganti_password: true,
                  perangkat_id: null,
                };
                return { ...g, akun_id: aid };
              })
            );
          } else {
            setSiswaList((prev) =>
              prev.map((s) => {
                if (s.akun_id) return s;
                created += 1;
                const aid = `dm-gen-s-${Date.now()}-${created}`;
                const words = s.nama
                  .toLowerCase()
                  .replace(/[^a-z\s]/g, "")
                  .trim()
                  .split(/\s+/)
                  .filter(Boolean);
                const prefix =
                  words.length >= 2 ? `${words[0]}.${words[1]}` : words[0] ?? "siswa";
                nextAkun[aid] = {
                  id: aid,
                  email: `${prefix}${10 + created}@${domain}`,
                  aktif: true,
                  wajib_ganti_password: true,
                  perangkat_id: null,
                };
                return { ...s, akun_id: aid };
              })
            );
          }
          setAkunMap(nextAkun);
          return `Berhasil generate ${created} akun ${TABS[tab].label.toLowerCase()} (mode preview dummy).`;
        }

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
    if (!isAccountTab) return;
    await run(async () => {
      if (dummyMode) {
        const pdfRows =
          tab === "siswa"
            ? siswaList
                .filter((s) => s.akun_id && akunMap[s.akun_id])
                .map((s) => {
                  const a = akunMap[s.akun_id!];
                  return {
                    name: s.nama,
                    group: (s.kelas_id && kelasById.get(s.kelas_id)) || "Tanpa Kelas",
                    email: a.email,
                    status: a.aktif ? "Aktif" : "Nonaktif",
                    mustChangePassword: a.wajib_ganti_password,
                  };
                })
            : guruList
                .filter((g) => g.akun_id && akunMap[g.akun_id])
                .map((g) => {
                  const a = akunMap[g.akun_id!];
                  const mList = (g.guru_mapel ?? [])
                    .map((gm) => mapelById.get(gm.mapel_id)?.singkatan)
                    .filter(Boolean)
                    .join(", ");
                  return {
                    name: g.nama,
                    group: mList || "Guru",
                    email: a.email,
                    status: a.aktif ? "Aktif" : "Nonaktif",
                    mustChangePassword: a.wajib_ganti_password,
                  };
                });
        if (pdfRows.length === 0) {
          throw new Error(`Belum ada akun ${TABS[tab].label.toLowerCase()} yang bisa diunduh.`);
        }
        await downloadAccountsPdf({
          type: tab,
          schoolName: "SMK NEGERI 1 NUSANTARA",
          schoolAddress: "Jl. Pendidikan No. 1, Kota Nusantara",
          academicYear: "2026/2027",
          defaultPassword: "SaksiUjian2026",
          rows: pdfRows,
        });
        return `PDF akun preview dummy diunduh (${pdfRows.length} akun).`;
      }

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
      await downloadAccountsPdf(payload);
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
        if (dummyMode && r.akun_id) {
          const aid = r.akun_id;
          setAkunMap((prev) => ({
            ...prev,
            [aid]: { ...prev[aid], aktif: nextAktif },
          }));
          return `Akun ${r.nama} di${nextAktif ? "aktifkan" : "nonaktifkan"} (preview dummy).`;
        }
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
        if (dummyMode && r.akun_id) {
          const aid = r.akun_id;
          setAkunMap((prev) => ({
            ...prev,
            [aid]: { ...prev[aid], wajib_ganti_password: true },
          }));
          return `Password ${r.nama} direset ke bawaan (preview dummy).`;
        }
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
        if (dummyMode && r.akun_id) {
          const aid = r.akun_id;
          setAkunMap((prev) => ({
            ...prev,
            [aid]: { ...prev[aid], perangkat_id: null },
          }));
          return `Ikatan perangkat HP ${r.nama} dilepas (preview dummy).`;
        }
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

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "siswa" && kelasFilter !== "all" && r.kelas_id !== kelasFilter) {
        return false;
      }
      if (
        tab === "guru" &&
        mapelFilter !== "all" &&
        !(r.guru_mapel ?? []).some((gm) => gm.mapel_id === mapelFilter)
      ) {
        return false;
      }
      if (isAccountTab && accountFilter !== "all") {
        const akun = r.akun_id ? akunMap[r.akun_id] : undefined;
        if (accountFilter === "no_account" && r.akun_id) return false;
        if (accountFilter === "active" && (!r.akun_id || akun?.aktif === false)) return false;
        if (accountFilter === "inactive" && (!r.akun_id || akun?.aktif !== false)) return false;
      }
      if (!q) return true;
      const hay: string[] = [r.nama];
      if (r.singkatan) hay.push(r.singkatan);
      if (r.kode) hay.push(r.kode);
      if (r.nip) hay.push(r.nip);
      if (r.nis) hay.push(r.nis);
      if (tab === "siswa" && r.kelas_id) hay.push(kelasById.get(r.kelas_id) ?? "");
      if (tab === "guru" && r.guru_mapel) {
        r.guru_mapel.forEach((gm) => {
          const m = mapelById.get(gm.mapel_id);
          if (m) hay.push(m.nama, m.singkatan ?? "");
        });
      }
      if (tab === "mata_pelajaran") {
        (teachersByMapel.get(r.id) ?? []).forEach((t) => hay.push(t));
      }
      if (r.akun_id && akunMap[r.akun_id]) hay.push(akunMap[r.akun_id].email);
      return hay.some((v) => v.toLowerCase().includes(q));
    });
  }, [
    rows,
    search,
    tab,
    kelasFilter,
    mapelFilter,
    isAccountTab,
    accountFilter,
    akunMap,
    kelasById,
    mapelById,
    teachersByMapel,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pageRows = filteredRows.slice(startIdx, startIdx + PAGE_SIZE);

  const errorCount = preview.filter((p) => p.salah).length;
  const validCount = preview.length - errorCount;
  const activeMeta = TABS[tab];

  const pageNumbers = useMemo(() => {
    const nums: number[] = [];
    const maxButtons = 5;
    let start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let i = start; i <= end; i += 1) nums.push(i);
    return nums;
  }, [safePage, totalPages]);

  const tableColSpan =
    tab === "kelas"
      ? 4
      : tab === "ruangan"
        ? 4
        : 5;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      {/* 1. Baris Atas: Strip Ikon Kategori + Aksi Utama */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <nav
          aria-label="Kategori Master Data"
          className="flex items-center gap-3 overflow-x-auto no-scrollbar py-2 px-1"
        >
          {(Object.keys(TABS) as Tab[]).map((t) => {
            const active = t === tab;
            const meta = TABS[t];
            return (
              <button
                key={t}
                type="button"
                disabled={busy}
                onClick={() => switchTab(t)}
                aria-pressed={active}
                className="group relative flex shrink-0 flex-col items-center gap-1.5 px-2.5 pt-2.5 pb-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-150 group-hover:-translate-y-0.5 ${
                    active
                      ? "ring-2 ring-[#D05151] ring-offset-2 ring-offset-[var(--bg-canvas)]"
                      : ""
                  }`}
                  style={{ backgroundColor: meta.tileBg, color: meta.tileFg }}
                >
                  <TabIcon tab={t} className="h-5 w-5" />
                </div>
                <span
                  className={`text-xs whitespace-nowrap ${
                    active ? "font-extrabold" : "font-medium"
                  }`}
                  style={{
                    color: active ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  {meta.label}
                </span>
                {active && (
                  <span className="absolute bottom-0 left-2.5 right-2.5 h-0.5 rounded-full bg-[#D05151]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          {tab === "siswa" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setImportError("");
                setImportOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#5EC2B4]" />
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
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer transition hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              <Download className="h-3.5 w-3.5 text-[#D05151]" />
              <span>{tab === "siswa" ? "PDF Per Kelas" : "Unduh PDF Akun"}</span>
            </button>
          )}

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
              className="btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Akun ({noAccountCount})
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50"
            style={{ backgroundColor: "#D05151" }}
          >
            <Plus className="h-4 w-4" />
            Tambah {activeMeta.label}
          </button>
        </div>
      </div>

      {/* Notifikasi Error / Sukses */}
      {error && (
        <div
          role="alert"
          className="tint-coral flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(208, 81, 81, 0.45)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="tint-emerald flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold"
          style={{ borderColor: "rgba(94, 194, 180, 0.45)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="break-words">{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice("")}
            className="shrink-0 underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 2. Baris Judul + Pencarian & Filter (1 baris seimbang kiri-kanan) */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2
            className="text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap"
            style={{ color: "var(--text-primary)" }}
          >
            {activeMeta.title}
          </h2>
          <span className="tint-teal rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular whitespace-nowrap">
            {loading ? "…" : `${rows.length} data`}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setPage(1);
              setKelasFilter("all");
              setMapelFilter("all");
              setAccountFilter("all");
              setError("");
              setNotice("");
              setDummyMode((prev) => !prev);
            }}
            title="Klik untuk beralih antara data dummy lokal dan data asli Supabase"
            className={`${dummyMode ? "tint-amber" : "tint-emerald"} inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer transition hover:opacity-85 whitespace-nowrap`}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: dummyMode ? "#DDA458" : "#5EC2B4" }}
            />
            {dummyMode ? "Mode Dummy (Klik ke Data Asli)" : "Data Asli (Klik ke Dummy)"}
          </button>
          {isAccountTab && !loading && (
            <>
              <span className="tint-emerald inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular whitespace-nowrap">
                <UserCheck className="h-3 w-3" />
                {hasAccountCount} punya akun
              </span>
              {noAccountCount > 0 && (
                <span className="tint-amber inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular whitespace-nowrap">
                  <UserPlus className="h-3 w-3" />
                  {noAccountCount} belum punya
                </span>
              )}
            </>
          )}
          {tab === "mata_pelajaran" && !loading && unstaffedMapelCount > 0 && (
            <span className="tint-amber inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular whitespace-nowrap">
              <AlertCircle className="h-3 w-3" />
              {unstaffedMapelCount} belum ada guru
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex h-9 w-56 sm:w-64 items-center gap-2.5 rounded-xl border px-3 transition focus-within:ring-2 focus-within:ring-[#81B4B5]"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <Search
              className="h-3.5 w-3.5 shrink-0"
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
              className="w-full min-w-0 bg-transparent text-xs font-medium outline-none"
              style={{ color: "var(--text-primary)" }}
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Hapus pencarian"
                className="shrink-0 rounded-md p-0.5 cursor-pointer"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {tab === "siswa" && (
            <div className="relative inline-flex items-center">
              <select
                id="md-kelas-filter"
                aria-label="Filter kelas"
                value={kelasFilter}
                onChange={(e) => {
                  setKelasFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none cursor-pointer focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Kelas ({siswaList.length})</option>
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({siswaCountByKelas.get(k.id) ?? 0})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
            </div>
          )}

          {tab === "guru" && (
            <div className="relative inline-flex items-center">
              <select
                id="md-mapel-filter"
                aria-label="Filter mata pelajaran"
                value={mapelFilter}
                onChange={(e) => {
                  setMapelFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none cursor-pointer focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Mapel ({guruList.length})</option>
                {mapelList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.singkatan || m.nama} ({teachersByMapel.get(m.id)?.length ?? 0})
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
            </div>
          )}

          {isAccountTab && (
            <div className="relative inline-flex items-center">
              <select
                id="md-account-filter"
                aria-label="Filter status akun"
                value={accountFilter}
                onChange={(e) => {
                  setAccountFilter(e.target.value as AccountFilter);
                  setPage(1);
                }}
                className="h-9 appearance-none rounded-xl border pl-3 pr-8 text-xs font-semibold outline-none cursor-pointer focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Status Akun</option>
                <option value="active">Akun Aktif</option>
                <option value="no_account">Belum Punya Akun</option>
                <option value="inactive">Akun Nonaktif</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 3. Tabel Utama Edge-to-Edge (selaras Kelola Ujian, Pantau Ujian & Laporan — tanpa kotak dalam kotak) */}
      <section className="surface-card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-14 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#81B4B5]" />
            <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              Memuat {activeMeta.title.toLowerCase()} dari database...
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="thead-nilai text-[11px] font-bold uppercase tracking-wider">
                    <th scope="col" className="w-14 px-4 py-3.5 text-center whitespace-nowrap">
                      No
                    </th>

                    {tab === "kelas" && (
                      <>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Nama Kelas
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Jumlah Siswa
                        </th>
                      </>
                    )}

                    {tab === "mata_pelajaran" && (
                      <>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Mata Pelajaran
                        </th>
                        <th scope="col" className="w-36 px-4 py-3.5 whitespace-nowrap">
                          Singkatan
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Guru Pengampu
                        </th>
                      </>
                    )}

                    {tab === "ruangan" && (
                      <>
                        <th scope="col" className="w-40 px-4 py-3.5 whitespace-nowrap">
                          Kode Ruangan
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Nama Ruangan
                        </th>
                      </>
                    )}

                    {tab === "guru" && (
                      <>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Guru &amp; NIP
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Mapel Diampu
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Akun Login &amp; Status
                        </th>
                      </>
                    )}

                    {tab === "siswa" && (
                      <>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Nama Siswa &amp; NIS
                        </th>
                        <th scope="col" className="w-36 px-4 py-3.5 whitespace-nowrap">
                          Kelas
                        </th>
                        <th scope="col" className="px-4 py-3.5 whitespace-nowrap">
                          Akun Login &amp; Status
                        </th>
                      </>
                    )}

                    <th scope="col" className="w-52 px-4 py-3.5 text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={tableColSpan}
                        className="px-4 py-14 text-center"
                      >
                        <div className="mx-auto max-w-sm space-y-2.5">
                          <div
                            className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl"
                            style={{
                              backgroundColor: "var(--bg-soft)",
                              color: "var(--text-muted)",
                            }}
                          >
                            <TabIcon tab={tab} className="h-5 w-5" />
                          </div>
                          <p
                            className="text-sm font-bold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {rows.length === 0
                              ? `Belum ada ${activeMeta.title.toLowerCase()}`
                              : "Tidak ada data yang cocok dengan filter"}
                          </p>
                          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {rows.length === 0
                              ? `Tambahkan ${activeMeta.label.toLowerCase()} pertama${tab === "siswa" ? " atau impor dari file Excel" : ""} untuk mulai menyiapkan data ujian.`
                              : "Ubah kata kunci pencarian atau setel ulang filter di atas."}
                          </p>
                          <div className="pt-1">
                            {rows.length === 0 ? (
                              <button
                                type="button"
                                onClick={openCreateModal}
                                className="btn-coral inline-flex items-center gap-1.5 px-4 py-2 text-xs"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Tambah {activeMeta.label} Pertama
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSearch("");
                                  setKelasFilter("all");
                                  setMapelFilter("all");
                                  setAccountFilter("all");
                                  setPage(1);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                                style={{
                                  backgroundColor: "var(--bg-panel)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                Reset Filter
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((r, idx) => {
                      const rowNum = startIdx + idx + 1;
                      const akun = r.akun_id ? akunMap[r.akun_id] : undefined;
                      const siswaCount = tab === "kelas" ? siswaCountByKelas.get(r.id) ?? 0 : 0;
                      const subjectTeachers =
                        tab === "mata_pelajaran" ? teachersByMapel.get(r.id) ?? [] : [];
                      const guruMapelItems =
                        tab === "guru"
                          ? (r.guru_mapel ?? [])
                              .map((gm) => mapelById.get(gm.mapel_id))
                              .filter((v): v is MapelRow => Boolean(v))
                          : [];

                      // Warna aksen strip kiri selaras Kelola Ujian & Pantau Ujian
                      let stripeColor = "#81B4B5";
                      if (isAccountTab) {
                        if (!r.akun_id) stripeColor = "#DDA458";
                        else if (akun?.aktif === false) stripeColor = "#D05151";
                        else stripeColor = "#5EC2B4";
                      } else if (tab === "mata_pelajaran" && subjectTeachers.length === 0) {
                        stripeColor = "#DDA458";
                      } else if (tab === "kelas" && siswaCount === 0) {
                        stripeColor = "#DDA458";
                      }

                      return (
                        <tr
                          key={r.id}
                          className="border-t transition-colors hover:bg-[#81B4B5]/[0.07]"
                          style={{ borderColor: "var(--divider)" }}
                        >
                          <td
                            className="px-4 py-3.5 text-center text-xs font-bold tabular"
                            style={{
                              borderLeft: `3px solid ${stripeColor}`,
                              color: "var(--text-muted)",
                            }}
                          >
                            {rowNum}
                          </td>

                          {/* Kolom Tab KELAS */}
                          {tab === "kelas" && (
                            <>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <span className="tint-teal flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                                    <FolderKanban className="h-4 w-4" />
                                  </span>
                                  <span
                                    className="text-[13px] font-extrabold"
                                    style={{ color: "var(--text-primary)" }}
                                  >
                                    {r.nama}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                {siswaCount > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => switchTab("siswa", { kelasId: r.id })}
                                    title="Klik untuk melihat daftar siswa di kelas ini"
                                    className="tint-teal inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold tabular cursor-pointer transition hover:opacity-80"
                                  >
                                    <Users className="h-3 w-3" />
                                    {siswaCount} Siswa
                                  </button>
                                ) : (
                                  <span className="tint-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold">
                                    Belum ada siswa
                                  </span>
                                )}
                              </td>
                            </>
                          )}

                          {/* Kolom Tab MAPEL */}
                          {tab === "mata_pelajaran" && (
                            <>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <span className="tint-teal flex h-8 w-8 shrink-0 items-center justify-center rounded-xl">
                                    <BookOpen className="h-4 w-4" />
                                  </span>
                                  <span
                                    className="text-[13px] font-extrabold"
                                    style={{ color: "var(--text-primary)" }}
                                  >
                                    {r.nama}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span className="tint-teal inline-flex rounded-lg px-2.5 py-1 text-[11px] font-extrabold tracking-wide">
                                  {r.singkatan || "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                {subjectTeachers.length > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {subjectTeachers.map((tName) => (
                                      <span
                                        key={tName}
                                        className="tint-emerald inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                                      >
                                        <GraduationCap className="h-3 w-3" />
                                        {tName}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="tint-amber inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold">
                                    <AlertCircle className="h-3 w-3" />
                                    Belum ada guru pengampu
                                  </span>
                                )}
                              </td>
                            </>
                          )}

                          {/* Kolom Tab RUANGAN */}
                          {tab === "ruangan" && (
                            <>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span className="tint-teal inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold tabular">
                                  <Building2 className="h-3.5 w-3.5" />
                                  {r.kode || "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className="text-[13px] font-extrabold"
                                  style={{ color: "var(--text-primary)" }}
                                >
                                  {r.nama}
                                </span>
                              </td>
                            </>
                          )}

                          {/* Kolom Tab GURU */}
                          {tab === "guru" && (
                            <>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                                    style={{ backgroundColor: "#1E4358" }}
                                  >
                                    {getInitials(r.nama)}
                                  </span>
                                  <div className="min-w-0">
                                    <p
                                      className="truncate text-[13px] font-extrabold"
                                      style={{ color: "var(--text-primary)" }}
                                    >
                                      {r.nama}
                                    </p>
                                    <p
                                      className="truncate text-[11px] tabular"
                                      style={{ color: "var(--text-muted)" }}
                                    >
                                      {r.nip ? `NIP ${r.nip}` : "NIP belum diisi"}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap gap-1.5">
                                  {guruMapelItems.length > 0 ? (
                                    guruMapelItems.map((m) => (
                                      <span
                                        key={m.id}
                                        title={m.nama}
                                        className="tint-teal inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                                      >
                                        <BookOpen className="h-3 w-3" />
                                        {m.singkatan || m.nama}
                                      </span>
                                    ))
                                  ) : (
                                    <span style={{ color: "var(--text-muted)" }}>—</span>
                                  )}
                                </div>
                              </td>
                            </>
                          )}

                          {/* Kolom Tab SISWA */}
                          {tab === "siswa" && (
                            <>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white"
                                    style={{ backgroundColor: "#2F7A7D" }}
                                  >
                                    {getInitials(r.nama)}
                                  </span>
                                  <div className="min-w-0">
                                    <p
                                      className="truncate text-[13px] font-extrabold"
                                      style={{ color: "var(--text-primary)" }}
                                    >
                                      {r.nama}
                                    </p>
                                    <p
                                      className="truncate text-[11px] tabular"
                                      style={{ color: "var(--text-muted)" }}
                                    >
                                      NIS {r.nis || "—"}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 whitespace-nowrap">
                                <span className="tint-teal inline-flex rounded-lg px-2.5 py-1 text-[11px] font-bold">
                                  {(r.kelas_id && kelasById.get(r.kelas_id)) || "Tanpa Kelas"}
                                </span>
                              </td>
                            </>
                          )}

                          {/* Kolom Akun Login & Status (Guru & Siswa) */}
                          {isAccountTab && (
                            <td className="px-4 py-3.5">
                              {!r.akun_id ? (
                                <span className="tint-amber inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: "#DDA458" }}
                                  />
                                  Belum punya akun
                                </span>
                              ) : (
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {akun?.aktif === false ? (
                                      <span className="tint-coral inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap">
                                        <span
                                          className="h-1.5 w-1.5 rounded-full"
                                          style={{ backgroundColor: "#D05151" }}
                                        />
                                        Nonaktif
                                      </span>
                                    ) : (
                                      <span className="tint-emerald inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap">
                                        <span
                                          className="h-1.5 w-1.5 rounded-full"
                                          style={{ backgroundColor: "#5EC2B4" }}
                                        />
                                        Aktif
                                      </span>
                                    )}

                                    {akun?.wajib_ganti_password && (
                                      <span
                                        className="tint-amber inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap"
                                        title="Pengguna wajib mengganti password saat login pertama"
                                      >
                                        Sandi awal
                                      </span>
                                    )}

                                    {akun?.perangkat_id && (
                                      <span
                                        className="tint-teal inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold whitespace-nowrap"
                                        title="Sedang terikat pada satu perangkat HP"
                                      >
                                        <Smartphone className="h-2.5 w-2.5" />
                                        Terikat HP
                                      </span>
                                    )}
                                  </div>

                                  {akun?.email && (
                                    <p
                                      className="truncate text-[11px] font-medium max-w-[240px]"
                                      style={{ color: "var(--text-muted)" }}
                                      title={akun.email}
                                    >
                                      {akun.email}
                                    </p>
                                  )}
                                </div>
                              )}
                            </td>
                          )}

                          {/* Kolom Aksi */}
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {isAccountTab && r.akun_id && akun && (
                                <>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => requestResetPassword(r)}
                                    title="Reset password ke bawaan"
                                    aria-label="Reset password ke bawaan"
                                    className="tint-amber inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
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
                                      className="tint-teal inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                      <Smartphone className="h-3.5 w-3.5" />
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => requestToggleActive(r, !akun.aktif)}
                                    title={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                    aria-label={akun.aktif ? "Nonaktifkan akun" : "Aktifkan akun"}
                                    className={`${akun.aktif ? "tint-coral" : "tint-emerald"} inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40`}
                                  >
                                    {akun.aktif ? (
                                      <UserX className="h-3.5 w-3.5" />
                                    ) : (
                                      <UserCheck className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openEditModal(r)}
                                title={`Edit ${activeMeta.label.toLowerCase()}`}
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                                style={{
                                  backgroundColor: "var(--bg-panel)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-primary)",
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5 text-[#81B4B5]" />
                                Edit
                              </button>

                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => requestDelete(r)}
                                title={`Hapus ${activeMeta.label.toLowerCase()}`}
                                aria-label={`Hapus ${activeMeta.label.toLowerCase()}`}
                                className="tint-coral inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Pagination menyatu di bawah surface-card (tanpa kotak terpisah) */}
            {filteredRows.length > 0 && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs"
                style={{
                  borderColor: "var(--divider)",
                  backgroundColor: "var(--bg-panel)",
                  color: "var(--text-muted)",
                }}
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
                  {activeMeta.label.toLowerCase()}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Halaman sebelumnya"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {pageNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      aria-label={`Halaman ${num}`}
                      aria-current={num === safePage ? "page" : undefined}
                      className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-bold tabular cursor-pointer transition"
                      style={
                        num === safePage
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
                      {num}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Halaman berikutnya"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Modal Tambah / Edit Data */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-form-modal-title"
          onClick={() => !busy && closeFormModal()}
        >
          <div
            className={`max-h-[90vh] w-full ${tab === "guru" ? "max-w-lg" : "max-w-md"} overflow-y-auto rounded-2xl border p-5 sm:p-6 shadow-2xl`}
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="tint-teal flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                  <TabIcon tab={tab} className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="md-form-modal-title"
                    className="text-base font-extrabold leading-tight"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {editId ? `Edit ${activeMeta.label}` : `Tambah ${activeMeta.label}`}
                  </h3>
                  <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    Perubahan langsung tersimpan ke database sekolah.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={closeFormModal}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 cursor-pointer disabled:opacity-50"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="tint-coral mb-3.5 flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold"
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
                    className="mb-1.5 block text-xs font-semibold"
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
                    className="mb-1.5 block text-xs font-semibold"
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
                    {kelasList.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {tab === "guru" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold" style={{ color: "var(--text-secondary)" }}>
                        Mata Pelajaran Diampu (pilih 1–2)
                      </span>
                      <span className="tint-teal rounded-full px-2 py-0.5 text-[11px] font-bold tabular">
                        {mapelIds.length}/2
                      </span>
                    </div>
                    {mapelIds.length > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setMapelIds([])}
                        className="text-[11px] font-semibold cursor-pointer hover:underline disabled:opacity-50"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Kosongkan
                      </button>
                    )}
                  </div>

                  {mapelList.length === 0 ? (
                    <p className="text-xs italic" style={{ color: "var(--text-muted)" }}>
                      Belum ada data mata pelajaran. Tambahkan di tab Mapel terlebih dahulu.
                    </p>
                  ) : (
                    <>
                      <div
                        className="flex h-9 items-center gap-2.5 rounded-xl border px-3 transition focus-within:ring-2 focus-within:ring-[#81B4B5]"
                        style={INPUT_STYLE}
                      >
                        <Search
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: "var(--text-muted)" }}
                        />
                        <input
                          type="text"
                          value={mapelSearch}
                          onChange={(e) => setMapelSearch(e.target.value)}
                          placeholder="Cari singkatan atau nama mapel..."
                          aria-label="Cari mata pelajaran"
                          disabled={busy}
                          className="w-full min-w-0 bg-transparent text-xs font-medium outline-none"
                          style={{ color: "var(--text-primary)" }}
                        />
                        {mapelSearch && (
                          <button
                            type="button"
                            onClick={() => setMapelSearch("")}
                            aria-label="Hapus pencarian mapel"
                            className="shrink-0 rounded-md p-0.5 cursor-pointer"
                            style={{ color: "var(--text-muted)" }}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="max-h-48 overflow-y-auto pr-1">
                        {(() => {
                          const q = mapelSearch.trim().toLowerCase();
                          const filtered = mapelList
                            .filter(
                              (m) =>
                                !q ||
                                m.nama.toLowerCase().includes(q) ||
                                (m.singkatan ?? "").toLowerCase().includes(q)
                            )
                            .sort((a, b) => {
                              const aSel = mapelIds.includes(a.id) ? 0 : 1;
                              const bSel = mapelIds.includes(b.id) ? 0 : 1;
                              if (aSel !== bSel) return aSel - bSel;
                              return a.nama.localeCompare(b.nama, "id");
                            });

                          if (filtered.length === 0) {
                            return (
                              <div
                                className="py-4 text-center text-xs"
                                style={{ color: "var(--text-muted)" }}
                              >
                                Tidak ada mata pelajaran yang cocok.
                              </div>
                            );
                          }

                          return (
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {filtered.map((m) => {
                                const checked = mapelIds.includes(m.id);
                                const disabled = (!checked && mapelIds.length >= 2) || busy;
                                return (
                                  <button
                                    key={m.id}
                                    type="button"
                                    disabled={disabled}
                                    title={m.nama}
                                    onClick={() =>
                                      setMapelIds(
                                        checked
                                          ? mapelIds.filter((id) => id !== m.id)
                                          : [...mapelIds, m.id]
                                      )
                                    }
                                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                                      disabled
                                        ? "opacity-45 cursor-not-allowed"
                                        : "cursor-pointer hover:opacity-90"
                                    }`}
                                    style={{
                                      backgroundColor: checked
                                        ? "var(--btn-primary-bg)"
                                        : "var(--bg-panel)",
                                      color: checked
                                        ? "var(--btn-primary-text)"
                                        : "var(--text-secondary)",
                                      borderColor: checked
                                        ? "var(--btn-primary-bg)"
                                        : "var(--border-subtle)",
                                    }}
                                  >
                                    <span
                                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                                      style={{
                                        backgroundColor: checked
                                          ? "rgba(255,255,255,0.22)"
                                          : "transparent",
                                        borderColor: checked
                                          ? "transparent"
                                          : "var(--border-subtle)",
                                      }}
                                    >
                                      {checked && <Check className="h-3 w-3" />}
                                    </span>
                                    <span className="truncate">
                                      {m.singkatan ? (
                                        <>
                                          <strong>{m.singkatan}</strong> — {m.nama}
                                        </>
                                      ) : (
                                        m.nama
                                      )}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </>
                  )}
                </div>
              )}

              <div
                className="flex items-center justify-end gap-2 pt-3.5 border-t"
                style={{ borderColor: "var(--divider)" }}
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={closeFormModal}
                  className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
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
                  className="btn-coral inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editId ? "Simpan Perubahan" : `Tambah ${activeMeta.label}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Import Excel Siswa (F-014) */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-import-modal-title"
          onClick={() => !busy && closeImportModal()}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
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
                <div className="tint-emerald flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="md-import-modal-title"
                    className="text-base font-extrabold leading-tight"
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
                className="rounded-lg p-1.5 cursor-pointer disabled:opacity-50"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-5">
              <div
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed p-4"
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
                      Baris dengan kelas tidak valid atau NIS duplikat ditandai merah sebelum disimpan.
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
                    className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Pilih File
                  </button>
                  <button
                    type="button"
                    onClick={downloadTemplate}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Unduh Template
                  </button>
                </div>
              </div>

              {importError && (
                <div
                  role="alert"
                  className="tint-coral flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold"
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
                        Error: {errorCount} (perbaiki dulu sebelum simpan)
                      </span>
                    )}
                  </div>

                  <div
                    className="max-h-64 overflow-x-auto overflow-y-auto rounded-xl border"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                      <thead className="thead-nilai sticky top-0 z-10 text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="w-12 px-3 py-2.5 text-center font-bold">No</th>
                          <th className="px-3 py-2.5 font-bold">Nama</th>
                          <th className="px-3 py-2.5 font-bold">NIS</th>
                          <th className="px-3 py-2.5 font-bold">Kelas</th>
                          <th className="px-3 py-2.5 font-bold">Status</th>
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
                              <td className="px-3 py-2.5 text-center font-medium tabular">
                                {i + 1}
                              </td>
                              <td className="px-3 py-2.5 font-semibold">
                                {p.nama || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2.5 tabular">
                                {p.nis || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2.5">
                                {p.namaKelas || <span className="italic opacity-70">(kosong)</span>}
                              </td>
                              <td className="px-3 py-2.5">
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
              className="flex shrink-0 items-center justify-end gap-2 border-t px-5 py-3.5"
              style={{
                borderColor: "var(--divider)",
                backgroundColor: "var(--bg-panel)",
              }}
            >
              <button
                type="button"
                disabled={busy}
                onClick={closeImportModal}
                className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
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
                className="btn-coral inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Simpan {preview.length > 0 ? `${preview.length} Siswa` : "Import"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="md-confirm-modal-title"
          onClick={() => !busy && setConfirmState(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 shadow-2xl"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3
                id="md-confirm-modal-title"
                className="text-base font-extrabold"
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
                className="rounded-lg p-1 cursor-pointer disabled:opacity-50"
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
                className="rounded-xl border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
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
                    ? "btn-coral inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
                    : confirmState.tone === "warning"
                      ? "tint-amber inline-flex items-center gap-1.5 rounded-xl border border-transparent px-4 py-2 text-xs font-bold cursor-pointer hover:opacity-85 disabled:opacity-50"
                      : "btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-50"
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
