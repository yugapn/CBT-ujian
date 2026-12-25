"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  MapPin,
  PenLine,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";
import { useAdminSearch } from "@/components/AdminShell";
import {
  appendActivityLog,
  fetchWorkspaceData,
  type CbtWorkspaceData,
} from "@/lib/supabase/cbt-service";
import { createClient } from "@/lib/supabase/client";

type SettingTab = "identitas" | "riwayat";

function getActionTint(actionType: string): string {
  const lower = actionType.toLowerCase();
  if (lower.includes("hapus") || lower.includes("buka kunci") || lower.includes("reset")) {
    return "tint-coral";
  }
  if (lower.includes("kunci") || lower.includes("umumkan") || lower.includes("selesai")) {
    return "tint-emerald";
  }
  if (lower.includes("setting") || lower.includes("pembagian") || lower.includes("profil")) {
    return "tint-amber";
  }
  return "tint-teal";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SettingPage() {
  const { searchQuery } = useAdminSearch();
  const [workspace, setWorkspace] = useState<CbtWorkspaceData | null>(null);
  const [tab, setTab] = useState<SettingTab>("identitas");

  // Form state Identitas Sekolah
  const [schoolName, setSchoolName] = useState("");
  const [address, setAddress] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [city, setCity] = useState("");
  const [principalName, setPrincipalName] = useState("");
  const [principalNip, setPrincipalNip] = useState("");
  const [principalSignatureUrl, setPrincipalSignatureUrl] = useState<string>("");
  const [savedMsg, setSavedMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);

  const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB
  const ALLOWED_IMAGE_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);
  const ALLOWED_IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

  const isSafeImageUrl = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return true;
    if (/^data:image\/(png|jpeg|webp);base64,/i.test(trimmed)) return true;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const handleImageFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void,
    label: string
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    const mimeOk = ALLOWED_IMAGE_MIME.has(file.type.toLowerCase());
    const extOk = ALLOWED_IMAGE_EXT.test(file.name);
    if (!mimeOk && !(file.type === "" && extOk)) {
      input.value = "";
      setSavedMsg({
        type: "err",
        text: `File ${label} (${file.name}) harus berformat PNG, JPG, atau WebP (SVG tidak diizinkan demi keamanan).`,
      });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      const sizeKb = (file.size / 1024).toFixed(1);
      input.value = "";
      setSavedMsg({
        type: "err",
        text: `Ukuran file ${label} (${sizeKb} KB) melebihi batas maksimal 2 MB.`,
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onResult(reader.result);
        setSavedMsg({
          type: "ok",
          text: `File ${label} (${file.name}, ${(file.size / 1024).toFixed(1)} KB) berhasil dimuat. Klik "Simpan Perubahan".`,
        });
      }
    };
    reader.onerror = () => {
      setSavedMsg({ type: "err", text: `Gagal membaca file ${label}.` });
    };
    reader.onloadend = () => {
      input.value = "";
    };
    reader.readAsDataURL(file);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    handleImageFile(e, setLogoUrl, "logo");

  const handleSignatureFileChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    handleImageFile(e, setPrincipalSignatureUrl, "tanda tangan");

  // Filters Riwayat Aktivitas
  const [dateFilter, setDateFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [logSearch, setLogSearch] = useState("");

  useEffect(() => {
    fetchWorkspaceData().then((data) => {
      setWorkspace(data);
      setSchoolName(data.schoolSettings.school_name);
      setAddress(data.schoolSettings.address);
      setAcademicYear(data.schoolSettings.academic_year);
      setLogoUrl(data.schoolSettings.logo_url ?? "");
      setCity(data.schoolSettings.city ?? "");
      setPrincipalName(data.schoolSettings.principal_name ?? "");
      setPrincipalNip(data.schoolSettings.principal_nip ?? "");
      setPrincipalSignatureUrl(data.schoolSettings.principal_signature_url ?? "");
    });
  }, []);

  const actors = useMemo(
    () => Array.from(new Set((workspace?.activityLogs ?? []).map((l) => l.actor_name))),
    [workspace]
  );
  const actionTypes = useMemo(
    () => Array.from(new Set((workspace?.activityLogs ?? []).map((l) => l.action_type))),
    [workspace]
  );

  const filteredLogs = useMemo(() => {
    if (!workspace) return [];
    const q = (logSearch || searchQuery).trim().toLowerCase();
    return workspace.activityLogs.filter((log) => {
      if (dateFilter && !log.occurred_at.startsWith(dateFilter)) return false;
      if (actorFilter !== "all" && log.actor_name !== actorFilter) return false;
      if (actionFilter !== "all" && log.action_type !== actionFilter) return false;
      if (
        q &&
        !log.detail.toLowerCase().includes(q) &&
        !log.actor_name.toLowerCase().includes(q) &&
        !log.action_type.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [workspace, dateFilter, actorFilter, actionFilter, logSearch, searchQuery]);

  if (!workspace) {
    return (
      <div className="surface-card p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
        Memuat pengaturan...
      </div>
    );
  }

  const orig = workspace.schoolSettings;
  const hasChanges =
    schoolName.trim() !== orig.school_name ||
    academicYear.trim() !== orig.academic_year ||
    address.trim() !== orig.address ||
    (logoUrl.trim() || "") !== (orig.logo_url ?? "") ||
    city.trim() !== (orig.city ?? "") ||
    principalName.trim() !== (orig.principal_name ?? "") ||
    principalNip.trim() !== (orig.principal_nip ?? "") ||
    (principalSignatureUrl.trim() || "") !== (orig.principal_signature_url ?? "");

  const handleResetForm = () => {
    setSchoolName(orig.school_name);
    setAddress(orig.address);
    setAcademicYear(orig.academic_year);
    setLogoUrl(orig.logo_url ?? "");
    setCity(orig.city ?? "");
    setPrincipalName(orig.principal_name ?? "");
    setPrincipalNip(orig.principal_nip ?? "");
    setPrincipalSignatureUrl(orig.principal_signature_url ?? "");
    setSavedMsg(null);
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasChanges) return;
    setSavedMsg(null);

    const trimmedName = schoolName.trim();
    const trimmedYear = academicYear.trim();
    if (!trimmedName || !trimmedYear) {
      setSavedMsg({ type: "err", text: "Nama sekolah dan tahun pelajaran wajib diisi." });
      return;
    }
    if (!isSafeImageUrl(logoUrl)) {
      setSavedMsg({
        type: "err",
        text: "URL logo harus menggunakan https:// atau hasil upload PNG/JPG/WebP.",
      });
      return;
    }
    if (!isSafeImageUrl(principalSignatureUrl)) {
      setSavedMsg({
        type: "err",
        text: "URL tanda tangan harus menggunakan https:// atau hasil upload PNG/JPG/WebP.",
      });
      return;
    }

    setBusy(true);
    try {
      const updatedSettings = {
        ...orig,
        school_name: trimmedName,
        address: address.trim(),
        academic_year: trimmedYear,
        logo_url: logoUrl.trim() || null,
        city: city.trim(),
        principal_name: principalName.trim(),
        principal_nip: principalNip.trim(),
        principal_signature_url: principalSignatureUrl.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (workspace.source === "supabase") {
        const supabase = createClient();
        const { error } = await supabase
          .from("sekolah")
          .update({
            nama: updatedSettings.school_name,
            alamat: updatedSettings.address,
            tahun_pelajaran: updatedSettings.academic_year,
            logo_url: updatedSettings.logo_url,
            kota: updatedSettings.city || null,
            nama_kepsek: updatedSettings.principal_name || null,
            nip_kepsek: updatedSettings.principal_nip || null,
            ttd_kepsek_url: updatedSettings.principal_signature_url,
          })
          .eq("id", updatedSettings.id);
        if (error) {
          setSavedMsg({ type: "err", text: error.message });
          return;
        }
      }

      const next = await appendActivityLog(
        { ...workspace, schoolSettings: updatedSettings },
        "Perubahan Setting",
        `Memperbarui Identitas Sekolah (${updatedSettings.school_name}, TP ${updatedSettings.academic_year})`,
        "sekolah",
        updatedSettings.id
      );
      setWorkspace(next);
      setSavedMsg({ type: "ok", text: "Identitas sekolah berhasil disimpan." });
      setTimeout(() => setSavedMsg(null), 3500);
    } finally {
      setBusy(false);
    }
  };

  const hasLogFilters = Boolean(
    dateFilter || actorFilter !== "all" || actionFilter !== "all" || logSearch.trim()
  );

  return (
    <div className="flex flex-col gap-5">
      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-subtle)" }}
          role="tablist"
          aria-label="Tab pengaturan"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "identitas"}
            onClick={() => setTab("identitas")}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer"
            style={{
              backgroundColor: tab === "identitas" ? "var(--btn-primary-bg)" : "transparent",
              color: tab === "identitas" ? "var(--btn-primary-text)" : "var(--text-secondary)",
            }}
          >
            <Building2 className="h-3.5 w-3.5" />
            Identitas Sekolah
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "riwayat"}
            onClick={() => setTab("riwayat")}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition cursor-pointer"
            style={{
              backgroundColor: tab === "riwayat" ? "var(--btn-primary-bg)" : "transparent",
              color: tab === "riwayat" ? "var(--btn-primary-text)" : "var(--text-secondary)",
            }}
          >
            <History className="h-3.5 w-3.5" />
            Riwayat Aktivitas
            <span
              className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums"
              style={{
                backgroundColor:
                  tab === "riwayat"
                    ? "color-mix(in srgb, currentColor 16%, transparent)"
                    : "var(--bg-soft)",
              }}
            >
              {workspace.activityLogs.length}
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: IDENTITAS SEKOLAH */}
      {tab === "identitas" && (
        <form onSubmit={handleSaveSchool} className="grid gap-5 lg:grid-cols-12 items-start">
          {/* Kolom Kiri: Form Identitas Sekolah */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            <section className="surface-card overflow-hidden">
              <div className="h-1.5 w-full" style={{ backgroundColor: "#D68583" }} />

              <div className="p-6">
                <div className="mb-5 flex items-center gap-3">
                  <div className="tint-amber flex h-10 w-10 items-center justify-center rounded-2xl">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                      Identitas Sekolah
                    </h2>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Dipakai otomatis pada kop jadwal, kartu peserta QR, kisi-kisi, dan laporan.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-school-name"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Nama Sekolah
                    </label>
                    <div className="relative flex items-center">
                      <span className="tint-teal pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                        <Building2 className="h-3.5 w-3.5" />
                      </span>
                      <input
                        id="setting-school-name"
                        type="text"
                        required
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-academic-year"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Tahun Pelajaran Aktif
                    </label>
                    <div className="relative flex items-center">
                      <span className="tint-emerald pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                        <CalendarDays className="h-3.5 w-3.5" />
                      </span>
                      <input
                        id="setting-academic-year"
                        type="text"
                        required
                        value={academicYear}
                        onChange={(e) => setAcademicYear(e.target.value)}
                        placeholder="2026/2027"
                        className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-logo-url"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Logo Sekolah (URL atau Upload, Opsional)
                    </label>
                    <div className="flex items-stretch gap-2">
                      <div className="relative flex min-w-0 flex-1 items-center">
                        <span className="tint-amber pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                          <ImageIcon className="h-3.5 w-3.5" />
                        </span>
                        <input
                          id="setting-logo-url"
                          type="text"
                          value={logoUrl.startsWith("data:") ? "" : logoUrl}
                          onChange={(e) => setLogoUrl(e.target.value)}
                          placeholder={
                            logoUrl.startsWith("data:")
                              ? "Logo dari file upload aktif"
                              : "https://.../logo.png"
                          }
                          className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                          style={{
                            backgroundColor: "var(--bg-panel)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>

                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-4 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <Upload className="h-3.5 w-3.5 text-[#81B4B5]" />
                        Upload Logo
                      </button>

                      {logoUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl("")}
                          aria-label="Hapus logo sekolah"
                          className="tint-coral inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      PNG, JPG, atau WebP (maks. 2 MB).
                    </p>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-address"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Alamat Sekolah (Opsional)
                    </label>
                    <div className="relative flex items-start">
                      <span className="tint-coral pointer-events-none absolute left-2 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg">
                        <MapPin className="h-3.5 w-3.5" />
                      </span>
                      <textarea
                        id="setting-address"
                        rows={3}
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Jl. Pendidikan No. 1..."
                        className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Kepala Sekolah & Tanda Tangan (dipakai pada Kartu Ujian & Dokumen Resmi) */}
                <div className="my-6 border-t" style={{ borderColor: "var(--divider)" }} />

                <div className="mb-4 flex items-center gap-3">
                  <div className="tint-emerald flex h-10 w-10 items-center justify-center rounded-2xl">
                    <PenLine className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-extrabold" style={{ color: "var(--text-primary)" }}>
                      Kepala Sekolah &amp; Tanda Tangan
                    </h2>
                    <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Tampil otomatis di sudut kanan bawah Kartu Ujian PDF. Disimpan lokal di browser.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-principal-name"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Nama Kepala Sekolah
                    </label>
                    <div className="relative flex items-center">
                      <span className="tint-emerald pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                        <UserCheck className="h-3.5 w-3.5" />
                      </span>
                      <input
                        id="setting-principal-name"
                        type="text"
                        value={principalName}
                        onChange={(e) => setPrincipalName(e.target.value)}
                        placeholder="Drs. H. Ahmad Suryadi, M.Pd."
                        className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm font-medium outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="setting-principal-nip"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      NIP Kepala Sekolah (Opsional)
                    </label>
                    <input
                      id="setting-principal-nip"
                      type="text"
                      value={principalNip}
                      onChange={(e) => setPrincipalNip(e.target.value)}
                      placeholder="19681231 199512 1 001"
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                      style={{
                        backgroundColor: "var(--bg-panel)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="setting-city"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Kota (Tanggal TTD)
                    </label>
                    <input
                      id="setting-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Bandung"
                      className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                      style={{
                        backgroundColor: "var(--bg-panel)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-primary)",
                      }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="setting-signature-url"
                      className="mb-1.5 block text-xs font-semibold"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Tanda Tangan Kepala Sekolah (Upload PNG Transparan / URL)
                    </label>
                    <div className="flex items-stretch gap-2">
                      <div className="relative flex min-w-0 flex-1 items-center">
                        <span className="tint-teal pointer-events-none absolute left-2 flex h-7 w-7 items-center justify-center rounded-lg">
                          <PenLine className="h-3.5 w-3.5" />
                        </span>
                        <input
                          id="setting-signature-url"
                          type="text"
                          value={principalSignatureUrl.startsWith("data:") ? "" : principalSignatureUrl}
                          onChange={(e) => setPrincipalSignatureUrl(e.target.value)}
                          placeholder={
                            principalSignatureUrl.startsWith("data:")
                              ? "Tanda tangan dari file upload aktif"
                              : "https://.../ttd-kepsek.png"
                          }
                          className="w-full rounded-xl border py-2.5 pl-11 pr-3.5 text-sm outline-none transition focus:ring-2 focus:ring-[#81B4B5]"
                          style={{
                            backgroundColor: "var(--bg-panel)",
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>

                      <input
                        ref={signatureInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleSignatureFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => signatureInputRef.current?.click()}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-4 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor: "var(--bg-panel)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <Upload className="h-3.5 w-3.5 text-[#81B4B5]" />
                        Upload TTD
                      </button>

                      {principalSignatureUrl.trim() && (
                        <button
                          type="button"
                          onClick={() => setPrincipalSignatureUrl("")}
                          aria-label="Hapus tanda tangan"
                          className="tint-coral inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl px-3 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px]" style={{ color: "var(--text-muted)" }}>
                      Disarankan PNG berlatar transparan (maks. 2 MB).
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Action Row: Status + Reset + Simpan */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-h-[20px]">
                {savedMsg && (
                  <div
                    className={`${savedMsg.type === "ok" ? "tint-emerald" : "tint-coral"} inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold`}
                  >
                    {savedMsg.type === "ok" && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                    {savedMsg.text}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {hasChanges && !busy && (
                  <button
                    type="button"
                    onClick={handleResetForm}
                    className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold transition hover:opacity-80 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-card)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Batal
                  </button>
                )}

                <button
                  type="submit"
                  disabled={!hasChanges || busy}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold transition-colors duration-200 ${
                    hasChanges && !busy
                      ? "text-white shadow-sm hover:opacity-90 cursor-pointer"
                      : "border cursor-not-allowed"
                  }`}
                  style={
                    hasChanges && !busy
                      ? { backgroundColor: "#D05151" }
                      : {
                          backgroundColor: "var(--bg-soft)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-muted)",
                        }
                  }
                >
                  <Save className="h-4 w-4" />
                  {busy ? "Menyimpan..." : "Simpan Perubahan"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Pratinjau Dokumen Cetak */}
          <aside className="surface-card overflow-hidden lg:col-span-5">
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--divider)" }}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold" style={{ color: "var(--text-primary)" }}>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#112840] text-white">
                  <FileText className="h-3.5 w-3.5" />
                </span>
                Pratinjau Kop Cetak
              </div>
              <span className="tint-teal rounded-full px-2.5 py-0.5 text-[10px] font-bold">
                PDF / DOCX
              </span>
            </div>

            <div className="p-5 space-y-4" style={{ backgroundColor: "var(--bg-soft)" }}>
              {/* Kartu 1: Pratinjau Kop Surat */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-sm">
                <div className="mb-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kop Surat
                </div>

                {/* Kop Surat: Logo kiri + Teks tengah simetris */}
                <div className="grid grid-cols-[44px_1fr_44px] items-center gap-2">
                  <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg">
                    {logoUrl.trim() ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoUrl}
                        alt="Logo Sekolah"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[9px] font-extrabold text-slate-400">
                        LOGO
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 text-center">
                    <div className="text-[13px] font-extrabold uppercase leading-tight tracking-wide text-[#112840]">
                      {schoolName || "Nama Sekolah"}
                    </div>
                    <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                      {address || "Alamat sekolah belum diisi"}
                    </div>
                  </div>

                  <div aria-hidden="true" />
                </div>

                {/* Garis ganda khas kop surat resmi */}
                <div className="mt-3 space-y-[2px]">
                  <div className="h-[2.5px] w-full bg-[#112840]" />
                  <div className="h-[1px] w-full bg-[#112840]" />
                </div>

                {/* Tahun Pelajaran */}
                <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-500">Tahun Pelajaran</span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-extrabold text-emerald-800 tabular-nums">
                    {academicYear || "2026/2027"}
                  </span>
                </div>
              </div>

              {/* Kartu 2: Pratinjau Tanda Tangan Kepala Sekolah (terpisah dari Kop Surat) */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 text-slate-900 shadow-sm">
                <div className="mb-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Tanda Tangan Kepala Sekolah
                </div>

                <div className="flex justify-center">
                  <div className="min-w-[180px] text-center">
                    <div className="text-[10.5px] text-slate-600">
                      {city || "Kota"},{" "}
                      {new Date().toLocaleDateString("id-ID", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-800">
                      Kepala Sekolah,
                    </div>
                    <div className="my-2 flex h-12 items-center justify-center">
                      {principalSignatureUrl.trim() ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={principalSignatureUrl}
                          alt="Tanda Tangan Kepala Sekolah"
                          className="max-h-12 max-w-[140px] object-contain"
                        />
                      ) : (
                        <span className="text-[10px] italic text-slate-400">
                          (TTD belum diunggah)
                        </span>
                      )}
                    </div>
                    <div className="inline-block border-b border-slate-800 px-1 text-[11.5px] font-extrabold leading-tight text-[#112840]">
                      {principalName || "Nama Kepala Sekolah"}
                    </div>
                    {principalNip.trim() && (
                      <div className="mt-1 text-[10px] text-slate-500 tabular-nums">
                        NIP. {principalNip}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Meta Terakhir Diperbarui (rata, tanpa kotak tambahan) */}
              <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: "var(--text-muted)" }}>
                  <Clock className="h-3.5 w-3.5" />
                  Terakhir diperbarui
                </span>
                <span className="font-bold tabular-nums" style={{ color: "var(--text-primary)" }}>
                  {formatDateTimeId(orig.updated_at)}
                </span>
              </div>
            </div>
          </aside>
        </form>
      )}

      {/* TAB 2: RIWAYAT AKTIVITAS */}
      {tab === "riwayat" && (
        <div className="space-y-4">
          {/* Mini KPI Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="kpi-card kpi-navy flex items-center justify-between gap-3 p-4">
              <div>
                <div className="text-[11px] font-semibold text-white/80">Total Aktivitas</div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">
                  {workspace.activityLogs.length}
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
                <History className="h-5 w-5" />
              </div>
            </div>
            <div className="kpi-card kpi-teal flex items-center justify-between gap-3 p-4">
              <div>
                <div className="text-[11px] font-semibold text-white/80">Pelaku Tercatat</div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">
                  {actors.length}
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
                <Users className="h-5 w-5" />
              </div>
            </div>
            <div className="kpi-card kpi-amber flex items-center justify-between gap-3 p-4">
              <div>
                <div className="text-[11px] font-semibold text-white/80">Jenis Aksi</div>
                <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">
                  {actionTypes.length}
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
                <Zap className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative flex min-w-[200px] flex-1 max-w-xs items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-3.5 w-3.5"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Cari detail, pelaku, atau aksi..."
                  aria-label="Cari riwayat aktivitas"
                  className="w-full rounded-xl border py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter tanggal"
                className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <select
                value={actorFilter}
                onChange={(e) => setActorFilter(e.target.value)}
                aria-label="Filter pelaku"
                className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Pelaku</option>
                {actors.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                aria-label="Filter jenis aksi"
                className="rounded-xl border px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-[#81B4B5]"
                style={{
                  backgroundColor: "var(--bg-panel)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                <option value="all">Semua Jenis Aksi</option>
                {actionTypes.map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
              {hasLogFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFilter("");
                    setActorFilter("all");
                    setActionFilter("all");
                    setLogSearch("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: "var(--bg-panel)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>

            <span className="tint-teal rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums whitespace-nowrap">
              {filteredLogs.length} aktivitas
            </span>
          </div>

          {/* Scrollable Activity Table with Sticky Colored Header */}
          <div className="surface-card overflow-hidden">
            <div className="max-h-[60vh] overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="thead-nilai">
                    <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Waktu
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Pelaku
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
                      Aksi
                    </th>
                    <th scope="col" className="px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-12 text-center text-sm"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Tidak ada riwayat aktivitas yang cocok.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="border-t transition-colors hover:bg-black/[0.02]"
                        style={{ borderColor: "var(--divider)" }}
                      >
                        <td
                          className="whitespace-nowrap px-4 py-3.5 tabular-nums"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 opacity-60" />
                            {formatDateTimeId(log.occurred_at)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="inline-flex items-center gap-2.5">
                            <span className="tint-teal flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold">
                              {getInitials(log.actor_name)}
                            </span>
                            <span className="font-bold" style={{ color: "var(--text-primary)" }}>
                              {log.actor_name}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`${getActionTint(log.action_type)} inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold`}
                          >
                            {log.action_type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                          {log.detail}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
