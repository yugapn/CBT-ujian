"use client";

import { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { createClient } from "@/lib/supabase/client";

type GuruMapelLink = { mapel_id: string };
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
type Field = { key: FieldKey; label: string; optional?: boolean };

const TABS: Record<Tab, { label: string; fields: Field[] }> = {
  kelas: { label: "Kelas", fields: [{ key: "nama", label: "Nama kelas" }] },
  mata_pelajaran: {
    label: "Mapel",
    fields: [{ key: "nama", label: "Nama lengkap" }, { key: "singkatan", label: "Singkatan" }],
  },
  ruangan: {
    label: "Ruangan",
    fields: [{ key: "kode", label: "Kode ruangan" }, { key: "nama", label: "Nama ruangan" }],
  },
  guru: {
    label: "Guru",
    fields: [{ key: "nip", label: "NIP", optional: true }, { key: "nama", label: "Nama" }],
  },
  siswa: { label: "Siswa", fields: [{ key: "nama", label: "Nama" }, { key: "nis", label: "NIS" }] },
};

const input = "rounded-lg border border-slate-300 bg-transparent px-3 py-2 text-sm";
const button = "rounded-lg bg-[#1F4258] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";

function pesan(e: { code?: string; message: string }) {
  if (e.code === "23505") return "Data sudah ada (duplikat).";
  if (e.code === "23503") return "Tidak bisa dihapus karena masih dipakai data lain.";
  return e.message;
}

export default function MasterDataPage() {
  const [tab, setTab] = useState<Tab>("kelas");
  const [rows, setRows] = useState<MasterRow[]>([]);
  const [kelas, setKelas] = useState<MasterRow[]>([]);
  const [mapel, setMapel] = useState<MasterRow[]>([]);
  const [form, setForm] = useState<FormValues>({});
  const [mapelIds, setMapelIds] = useState<string[]>([]);
  const [editId, setEditId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const db = createClient();
    const select = tab === "guru" ? "*, guru_mapel(mapel_id)" : "*";
    const [main, k, m] = await Promise.all([
      db.from(tab).select(select).order("nama"),
      db.from("kelas").select("*").order("nama"),
      db.from("mata_pelajaran").select("*").order("nama"),
    ]);
    const err = main.error || k.error || m.error;
    if (err) setError(pesan(err));
    setRows((main.data as MasterRow[] | null) ?? []);
    setKelas((k.data as MasterRow[] | null) ?? []);
    setMapel((m.data as MasterRow[] | null) ?? []);
  }, [tab]);

  useEffect(() => {
    let active = true;
    const db = createClient();
    const select = tab === "guru" ? "*, guru_mapel(mapel_id)" : "*";
    Promise.all([
      db.from(tab).select(select).order("nama"),
      db.from("kelas").select("*").order("nama"),
      db.from("mata_pelajaran").select("*").order("nama"),
    ]).then(([main, k, m]) => {
      if (!active) return;
      const err = main.error || k.error || m.error;
      if (err) setError(pesan(err));
      setRows((main.data as MasterRow[] | null) ?? []);
      setKelas((k.data as MasterRow[] | null) ?? []);
      setMapel((m.data as MasterRow[] | null) ?? []);
    });
    return () => {
      active = false;
    };
  }, [tab]);

  function reset() {
    setForm({});
    setMapelIds([]);
    setEditId(null);
  }

  async function sekolahId(): Promise<string> {
    const { data, error } = await createClient().from("sekolah").select("id").limit(1).single();
    if (error) throw error;
    return data.id;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(pesan(e as { code?: string; message: string }));
    }
    await load();
    setBusy(false);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      const db = createClient();
      const values: FormValues = {};
      for (const f of TABS[tab].fields) {
        const v = String(form[f.key] ?? "").trim();
        if (!v && !f.optional) throw new Error(`${f.label} wajib diisi.`);
        values[f.key] = v || null;
      }
      if (tab === "siswa") {
        if (!form.kelas_id) throw new Error("Pilih kelas dulu.");
        values.kelas_id = form.kelas_id;
      }
      if (tab === "guru" && (mapelIds.length < 1 || mapelIds.length > 2)) {
        throw new Error("Pilih 1 atau 2 mapel.");
      }

      const query = editId
        ? db.from(tab).update(values).eq("id", editId)
        : db.from(tab).insert({ ...values, sekolah_id: await sekolahId() });
      const { data, error } = await query.select("id").single();
      if (error) throw error;

      if (tab === "guru") {
        const del = await db.from("guru_mapel").delete().eq("guru_id", data.id);
        if (del.error) throw del.error;
        const links = mapelIds.map((mapel_id) => ({ guru_id: data.id, mapel_id }));
        const sid = await sekolahId();
        let res = await db.from("guru_mapel").insert(links.map((l) => ({ ...l, sekolah_id: sid })));
        // kalau guru_mapel tidak punya kolom sekolah_id
        if (res.error?.code === "PGRST204") res = await db.from("guru_mapel").insert(links);
        if (res.error) {
          setEditId(data.id);
          throw res.error;
        }
      }
      reset();
    });
  }

  function edit(r: MasterRow) {
    setEditId(r.id);
    setForm(r);
    setMapelIds((r.guru_mapel ?? []).map((g) => g.mapel_id));
    setError("");
  }

  function remove(r: MasterRow) {
    if (!confirm(`Hapus ${r.nama}?`)) return;
    run(async () => {
      const db = createClient();
      if (tab === "guru") {
        const del = await db.from("guru_mapel").delete().eq("guru_id", r.id);
        if (del.error) throw del.error;
      }
      const { error } = await db.from(tab).delete().eq("id", r.id);
      if (error) throw error;
    });
  }

  // F-014: baca Excel, tampilkan pratinjau dan tandai baris yang salah
  async function readExcel(file: File) {
    setError("");
    const book = XLSX.read(await file.arrayBuffer());
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      book.Sheets[book.SheetNames[0]],
      { defval: "" }
    );
    const { data: existing, error } = await createClient().from("siswa").select("nis");
    if (error) return setError(pesan(error));
    const used = new Set((existing ?? []).map((s) => String(s.nis)));
    setPreview(
      data.map((d) => {
        const nama = String(d.Nama ?? "").trim();
        const nis = String(d.NIS ?? "").trim();
        const namaKelas = String(d.Kelas ?? "").trim();
        const k = kelas.find((x) => x.nama.toLowerCase() === namaKelas.toLowerCase());
        let salah = "";
        if (!nama || !nis || !namaKelas) salah = "Ada kolom kosong";
        else if (!k) salah = "Kelas tidak ada";
        else if (used.has(nis)) salah = "NIS duplikat";
        used.add(nis);
        return { nama, nis, namaKelas, kelas_id: k?.id, salah };
      })
    );
  }

  function saveImport() {
    run(async () => {
      const sekolah_id = await sekolahId();
      const { error } = await createClient().from("siswa").insert(
        preview.map((p) => ({ nama: p.nama, nis: p.nis, kelas_id: p.kelas_id, sekolah_id }))
      );
      if (error) throw error;
      setPreview([]);
    });
  }

  function template() {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Nama", "NIS", "Kelas"]]), "Siswa");
    XLSX.writeFile(book, "template-siswa.xlsx");
  }

  function detail(r: MasterRow) {
    const out = TABS[tab].fields.filter((f) => f.key !== "nama" && r[f.key]).map((f) => `${f.label}: ${r[f.key]}`);
    if (tab === "siswa") out.push(kelas.find((k) => k.id === r.kelas_id)?.nama ?? "Tanpa kelas");
    if (tab === "guru") {
      out.push((r.guru_mapel ?? []).map((g) => mapel.find((m) => m.id === g.mapel_id)?.singkatan).join(", "));
    }
    if (tab === "guru" || tab === "siswa") out.push(r.akun_id ? "Sudah punya akun" : "Belum punya akun");
    return out.filter(Boolean).join(" • ");
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button key={t} disabled={busy}
            className={t === tab ? button : `${input} font-semibold`}
            onClick={() => {
              if (t === tab) return;
              setRows([]);
              setPreview([]);
              setError("");
              reset();
              setTab(t);
            }}>
            {TABS[t].label}
          </button>
        ))}
      </div>

      <form onSubmit={save} className="flex flex-wrap items-center gap-2">
        {TABS[tab].fields.map((f) => (
          <input key={f.key} className={input} placeholder={f.optional ? `${f.label} (boleh kosong)` : f.label}
            value={form[f.key] ?? ""} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
        ))}
        {tab === "siswa" && (
          <select className={input} value={form.kelas_id ?? ""}
            onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}>
            <option value="">Pilih kelas</option>
            {kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
          </select>
        )}
        {tab === "guru" && mapel.map((m) => (
          <label key={m.id} className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={mapelIds.includes(m.id)}
              disabled={!mapelIds.includes(m.id) && mapelIds.length >= 2}
              onChange={(e) => setMapelIds(e.target.checked ? [...mapelIds, m.id] : mapelIds.filter((id) => id !== m.id))} />
            {m.singkatan}
          </label>
        ))}
        <button className={button} disabled={busy}>{editId ? "Simpan" : "Tambah"}</button>
        {editId && <button type="button" className={input} onClick={reset}>Batal</button>}
      </form>

      {tab === "siswa" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>Import Excel:</span>
            <input type="file" accept=".xlsx,.xls"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readExcel(file).catch(() => setError("File tidak bisa dibaca."));
                e.target.value = "";
              }} />
            <button type="button" className={input} onClick={template}>Unduh template</button>
          </div>
          {preview.length > 0 && (
            <div className="space-y-2 rounded-lg border border-slate-300 p-3 text-sm">
              {preview.map((p, i) => (
                <p key={i} className={p.salah ? "text-red-600" : ""}>
                  {p.nama} • {p.nis} • {p.namaKelas} {p.salah && `(${p.salah})`}
                </p>
              ))}
              <button className={button} disabled={busy || preview.some((p) => p.salah)} onClick={saveImport}>
                Simpan {preview.length} siswa
              </button>{" "}
              <button className={input} onClick={() => setPreview([])}>Batal</button>
            </div>
          )}
        </div>
      )}

      {error && <p role="alert" className="rounded-lg bg-red-100 p-3 text-sm text-red-700">{error}</p>}

      <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
        {rows.length === 0 && <li className="p-4 text-sm text-slate-500">Belum ada data.</li>}
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 p-3">
            <div className="flex-1">
              <p className="font-semibold">{r.nama}</p>
              <p className="text-xs text-slate-500">{detail(r)}</p>
            </div>
            <button className="text-sm text-[#4F8F8B]" disabled={busy} onClick={() => edit(r)}>Edit</button>
            <button className="text-sm text-red-600" disabled={busy} onClick={() => remove(r)}>Hapus</button>
          </li>
        ))}
      </ul>
    </div>
  );
}