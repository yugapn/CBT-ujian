"use client";

import { useCallback, useEffect, useState } from "react";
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
type Field = { key: FieldKey; label: string; optional?: boolean };

const TABS: Record<Tab, { label: string; fields: Field[]; orderBy: "nama" | "kode" }> = {
  kelas: { label: "Kelas", fields: [{ key: "nama", label: "Nama kelas" }], orderBy: "nama" },
  mata_pelajaran: {
    label: "Mapel",
    fields: [
      { key: "nama", label: "Nama lengkap" },
      { key: "singkatan", label: "Singkatan" },
    ],
    orderBy: "nama",
  },
  ruangan: {
    label: "Ruangan",
    fields: [
      { key: "kode", label: "Kode ruangan" },
      { key: "nama", label: "Nama ruangan" },
    ],
    orderBy: "kode",
  },
  guru: {
    label: "Guru",
    fields: [
      { key: "nip", label: "NIP", optional: true },
      { key: "nama", label: "Nama" },
    ],
    orderBy: "nama",
  },
  siswa: {
    label: "Siswa",
    fields: [
      { key: "nama", label: "Nama" },
      { key: "nis", label: "NIS" },
    ],
    orderBy: "nama",
  },
};

const inputCls =
  "rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#81B4B5]";
const inputStyle = {
  backgroundColor: "var(--bg-panel)",
  borderColor: "var(--border-subtle)",
  color: "var(--text-primary)",
};
const btnPrimaryCls = "btn-primary px-4 py-2 text-sm disabled:opacity-50";
const btnGhostCls =
  "rounded-full border px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50";

function pesan(e: { code?: string; message: string }) {
  if (e.code === "23505") return "Data sudah ada (duplikat).";
  if (e.code === "23503") return "Tidak bisa dihapus karena masih dipakai data lain.";
  return e.message;
}

function getCellValue(row: Record<string, unknown>, target: string): string {
  const key = Object.keys(row).find((k) => k.trim().toLowerCase() === target);
  return key ? String(row[key] ?? "").trim() : "";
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

export default function MasterDataPage() {
  const [tab, setTab] = useState<Tab>("kelas");
  const [rows, setRows] = useState<MasterRow[]>([]);
  const [kelas, setKelas] = useState<MasterRow[]>([]);
  const [mapel, setMapel] = useState<MasterRow[]>([]);
  const [akunMap, setAkunMap] = useState<Record<string, AkunSummary>>({});
  const [form, setForm] = useState<FormValues>({});
  const [mapelIds, setMapelIds] = useState<string[]>([]);
  const [editId, setEditId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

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
    const { data, error: err } = await createClient()
      .from("sekolah")
      .select("id")
      .limit(1)
      .single();
    if (err) throw err;
    return data.id;
  }

  async function run(action: () => Promise<string | void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const msg = await action();
      if (msg) setNotice(msg);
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
        if (!form.kelas_id) throw new Error("Pilih kelas terlebih dahulu.");
        values.kelas_id = form.kelas_id;
      }
      if (tab === "guru" && (mapelIds.length < 1 || mapelIds.length > 2)) {
        throw new Error("Guru wajib memiliki 1 atau 2 mata pelajaran.");
      }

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
      const doneMsg = editId ? `${label} berhasil diperbarui.` : `${label} berhasil ditambahkan.`;
      reset();
      return doneMsg;
    });
  }

  function edit(r: MasterRow) {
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
    setError("");
    setNotice("");
  }

  function remove(r: MasterRow) {
    const label = tab === "ruangan" && r.kode ? `${r.kode} - ${r.nama}` : r.nama;
    if (!confirm(`Hapus ${label}?`)) return;
    run(async () => {
      const db = createClient();
      if (tab === "guru") {
        const { error: delErr } = await db.from("guru_mapel").delete().eq("guru_id", r.id);
        if (delErr) throw delErr;
      }
      const { error: err } = await db.from(tab).delete().eq("id", r.id);
      if (err) throw err;
      if (editId === r.id) reset();
      return `${label} berhasil dihapus.`;
    });
  }

  // F-014: baca Excel, tampilkan pratinjau dan tandai baris yang salah
  async function readExcel(file: File) {
    setError("");
    setNotice("");
    const book = XLSX.read(await file.arrayBuffer());
    const firstSheet = book.SheetNames[0];
    if (!firstSheet) {
      setError("File Excel tidak memiliki sheet.");
      return;
    }
    const data = XLSX.utils.sheet_to_json<Record<string, unknown>>(book.Sheets[firstSheet], {
      defval: "",
    });
    if (data.length === 0) {
      setError("File Excel kosong.");
      return;
    }
    const headers = Object.keys(data[0]).map((h) => h.trim().toLowerCase());
    if (!headers.includes("nama") || !headers.includes("nis") || !headers.includes("kelas")) {
      setError("Header Excel wajib memiliki kolom: Nama, NIS, dan Kelas.");
      return;
    }

    const { data: existing, error: err } = await createClient().from("siswa").select("nis");
    if (err) {
      setError(pesan(err));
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

  function saveImport() {
    if (preview.length === 0 || preview.some((p) => p.salah)) return;
    run(async () => {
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
      setPreview([]);
      return `${count} siswa berhasil diimpor.`;
    });
  }

  function template() {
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

  function detail(r: MasterRow) {
    const out = TABS[tab].fields
      .filter((f) => f.key !== "nama" && r[f.key])
      .map((f) => `${f.label}: ${r[f.key]}`);
    if (tab === "siswa") {
      out.push(kelas.find((k) => k.id === r.kelas_id)?.nama ?? "Tanpa kelas");
    }
    if (tab === "guru") {
      out.push(
        (r.guru_mapel ?? [])
          .map((g) => mapel.find((m) => m.id === g.mapel_id)?.singkatan)
          .filter(Boolean)
          .join(", ")
      );
    }
    if ((tab === "guru" || tab === "siswa") && r.akun_id) {
      const akun = akunMap[r.akun_id];
      if (akun) out.push(akun.email);
    }
    return out.filter(Boolean).join(" • ");
  }

  const errorCount = preview.filter((p) => p.salah).length;
  const noAccountCount =
    tab === "guru" || tab === "siswa" ? rows.filter((r) => !r.akun_id).length : 0;
  const hasAccountCount =
    tab === "guru" || tab === "siswa" ? rows.length - noAccountCount : 0;

  async function generateAccounts() {
    if (tab !== "guru" && tab !== "siswa") return;
    if (noAccountCount === 0) return;
    if (!confirm(`Generate akun untuk ${noAccountCount} ${TABS[tab].label.toLowerCase()} yang belum punya akun?`)) {
      return;
    }
    await run(async () => {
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

  async function toggleActive(r: MasterRow, nextAktif: boolean) {
    if (!r.akun_id) return;
    const verb = nextAktif ? "aktifkan" : "nonaktifkan";
    if (!confirm(`Yakin ingin meng-${verb} akun ${r.nama}?`)) return;
    await run(async () => {
      const res = await fetch(`/api/admin/accounts/${r.akun_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_active", aktif: nextAktif }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || `Gagal meng-${verb} akun.`);
      return `Akun ${r.nama} berhasil di${verb}.`;
    });
  }

  async function resetPassword(r: MasterRow) {
    if (!r.akun_id) return;
    if (
      !confirm(
        `Reset password ${r.nama} ke password bawaan? Pengguna wajib mengganti password saat login berikutnya.`
      )
    ) {
      return;
    }
    await run(async () => {
      const res = await fetch(`/api/admin/accounts/${r.akun_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_password" }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || "Gagal mereset password.");
      return `Password ${r.nama} berhasil direset ke password bawaan.`;
    });
  }

  async function resetSession(r: MasterRow) {
    if (!r.akun_id) return;
    if (!confirm(`Reset ikatan perangkat HP untuk ${r.nama}?`)) return;
    await run(async () => {
      const res = await fetch(`/api/admin/accounts/${r.akun_id}/reset-session`, {
        method: "POST",
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || "Gagal mereset sesi perangkat.");
      return `Ikatan perangkat HP ${r.nama} berhasil direset.`;
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TABS) as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            disabled={busy}
            className={t === tab ? btnPrimaryCls : btnGhostCls}
            style={
              t === tab
                ? undefined
                : {
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }
            }
            onClick={() => {
              if (t === tab) return;
              setRows([]);
              setPreview([]);
              setError("");
              setNotice("");
              reset();
              setTab(t);
            }}
          >
            {TABS[t].label}
          </button>
        ))}
      </div>

      <section className="surface-card p-4 space-y-3">
        <form onSubmit={save} className="flex flex-wrap items-center gap-2">
          {TABS[tab].fields.map((f) => (
            <input
              key={f.key}
              className={inputCls}
              style={inputStyle}
              placeholder={f.optional ? `${f.label} (boleh kosong)` : f.label}
              value={form[f.key] ?? ""}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          ))}
          {tab === "siswa" && (
            <select
              className={inputCls}
              style={inputStyle}
              value={form.kelas_id ?? ""}
              onChange={(e) => setForm({ ...form, kelas_id: e.target.value })}
            >
              <option value="">Pilih kelas</option>
              {kelas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
          )}
          {tab === "guru" &&
            mapel.map((m) => (
              <label
                key={m.id}
                className="flex items-center gap-1.5 text-sm cursor-pointer"
                style={{ color: "var(--text-secondary)" }}
              >
                <input
                  type="checkbox"
                  checked={mapelIds.includes(m.id)}
                  disabled={!mapelIds.includes(m.id) && mapelIds.length >= 2}
                  onChange={(e) =>
                    setMapelIds(
                      e.target.checked
                        ? [...mapelIds, m.id]
                        : mapelIds.filter((id) => id !== m.id)
                    )
                  }
                />
                {m.singkatan}
              </label>
            ))}
          <button type="submit" className={btnPrimaryCls} disabled={busy}>
            {editId ? "Simpan" : "Tambah"}
          </button>
          {editId && (
            <button
              type="button"
              className={btnGhostCls}
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              onClick={reset}
            >
              Batal
            </button>
          )}
        </form>

        {tab === "siswa" && (
          <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--divider)" }}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span style={{ color: "var(--text-secondary)" }}>Import Excel:</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                className="text-xs"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) readExcel(file).catch(() => setError("File tidak bisa dibaca."));
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className={btnGhostCls}
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
                onClick={template}
              >
                Unduh template
              </button>
            </div>
            {preview.length > 0 && (
              <div
                className="space-y-2 rounded-xl border p-3 text-sm"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                  Pratinjau: {preview.length} baris
                  {errorCount > 0 ? ` (${errorCount} baris error — perbaiki file Excel)` : " (siap disimpan)"}
                </p>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {preview.map((p, i) => (
                    <p
                      key={i}
                      className={p.salah ? "text-xs font-semibold text-[#D05151]" : "text-xs"}
                      style={p.salah ? undefined : { color: "var(--text-secondary)" }}
                    >
                      {i + 1}. {p.nama || "(kosong)"} • {p.nis || "(kosong)"} •{" "}
                      {p.namaKelas || "(kosong)"} {p.salah && `— ${p.salah}`}
                    </p>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    className={btnPrimaryCls}
                    disabled={busy || errorCount > 0}
                    onClick={saveImport}
                  >
                    Simpan {preview.length} siswa
                  </button>
                  <button
                    type="button"
                    className={btnGhostCls}
                    style={{
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                    onClick={() => setPreview([])}
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {(tab === "guru" || tab === "siswa") && (
          <div
            className="border-t pt-3 flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: "var(--divider)", color: "var(--text-muted)" }}
          >
            <span>
              Total: {rows.length} {TABS[tab].label.toLowerCase()} • Sudah punya akun:{" "}
              {hasAccountCount} • Belum punya akun: {noAccountCount}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={btnPrimaryCls}
                disabled={busy || noAccountCount === 0}
                onClick={generateAccounts}
              >
                Generate Akun ({noAccountCount})
              </button>
              <button
                type="button"
                className={btnGhostCls}
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
                disabled={busy || hasAccountCount === 0}
                onClick={downloadPdfAccounts}
              >
                {tab === "siswa" ? "Unduh PDF Akun (Per Kelas)" : "Unduh PDF Akun"}
              </button>
            </div>
          </div>
        )}
      </section>

      {error && (
        <p role="alert" className="tint-coral rounded-xl px-4 py-3 text-sm font-medium">
          {error}
        </p>
      )}
      {notice && (
        <p className="tint-emerald rounded-xl px-4 py-3 text-sm font-medium">{notice}</p>
      )}

      <section className="surface-card overflow-hidden">
        <ul className="divide-y" style={{ borderColor: "var(--divider)" }}>
          {rows.length === 0 && (
            <li className="p-4 text-sm" style={{ color: "var(--text-muted)" }}>
              Belum ada data.
            </li>
          )}
          {rows.map((r) => {
            const akun = r.akun_id ? akunMap[r.akun_id] : undefined;
            return (
              <li
                key={r.id}
                className="flex flex-wrap items-center gap-3 p-3.5"
                style={{ borderColor: "var(--divider)" }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold" style={{ color: "var(--text-primary)" }}>
                      {r.nama}
                    </p>
                    {(tab === "guru" || tab === "siswa") &&
                      (!r.akun_id ? (
                        <span className="tint-amber rounded-full px-2 py-0.5 text-[11px] font-bold">
                          Belum punya akun
                        </span>
                      ) : akun?.aktif === false ? (
                        <span className="tint-coral rounded-full px-2 py-0.5 text-[11px] font-bold">
                          Nonaktif
                        </span>
                      ) : (
                        <span className="tint-emerald rounded-full px-2 py-0.5 text-[11px] font-bold">
                          Aktif
                        </span>
                      ))}
                    {(tab === "guru" || tab === "siswa") && akun?.perangkat_id && (
                      <span className="tint-teal rounded-full px-2 py-0.5 text-[11px] font-bold">
                        Terikat HP
                      </span>
                    )}
                  </div>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {detail(r)}
                  </p>
                </div>
                {(tab === "guru" || tab === "siswa") && r.akun_id && akun && (
                  <>
                    <button
                      type="button"
                      className={`${akun.aktif ? "tint-teal" : "tint-emerald"} rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50`}
                      disabled={busy}
                      onClick={() => toggleActive(r, !akun.aktif)}
                    >
                      {akun.aktif ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                    <button
                      type="button"
                      className="tint-amber rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                      disabled={busy}
                      onClick={() => resetPassword(r)}
                    >
                      Reset Pass
                    </button>
                    {akun.perangkat_id && (
                      <button
                        type="button"
                        className="tint-teal rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        disabled={busy}
                        onClick={() => resetSession(r)}
                      >
                        Reset Sesi
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  className="text-sm font-semibold text-[#4F8F8B] cursor-pointer disabled:opacity-50"
                  disabled={busy}
                  onClick={() => edit(r)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-sm font-semibold text-[#D05151] cursor-pointer disabled:opacity-50"
                  disabled={busy}
                  onClick={() => remove(r)}
                >
                  Hapus
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
