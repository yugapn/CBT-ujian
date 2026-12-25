# Progress Anggota 1 — SaksiUjian (`CBT-ujian/web`)

Branch aktif: `feat/anggota1-login`  
Update terakhir: Tahap 1 selesai (lint & build area Anggota 1 bersih).

---

## Status per ID Backlog

| ID | Fitur | Status | Catatan |
|---|---|---|---|
| F-001 | Halaman Masuk | Jalan (perlu tes ulang lengkap) | `LoginView.tsx` terhubung ke `supabase.auth.signInWithPassword` + cek `akun` (`peran`, `aktif`). |
| F-002 | Login Sekali | Siap dites (Tahap 4) | Sesi via `@supabase/ssr` cookies & redirect di `lib/supabase/proxy.ts`. |
| F-003 | Pop Up Wajib Ganti Password | Siap dites (Tahap 4) | `ForceChangePasswordModal.tsx` + `/api/auth/complete-password-change`. Butuh `SUPABASE_SECRET_KEY`. |
| F-004 | Keluar (Logout) | Siap dites (Tahap 4) | `signOut()` di `AdminSidebar` & `GuruSidebar`. Bagian mobile/HP menunggu tim Flutter. |
| F-005 | Satu Akun Satu HP | Sebagian (sisi web server ada) | Endpoint `POST /api/admin/accounts/[id]/reset-session` sudah ada. Tombol UI dipasang di Tahap 3. Penegakan perangkat di HP menunggu tim Flutter. |
| F-006 | Generate Akun | Belum dikerjakan (Tahap 3) | Route server `generate` belum dibuat. |
| F-007 | Unduh PDF Akun | Belum dikerjakan (Tahap 3) | PDF 1 halaman per kelas belum dibuat. |
| F-008 | Aktif/Nonaktif & Reset Password | Belum dikerjakan (Tahap 3) | Route server toggle `aktif` & reset password belum dibuat. |
| F-009 | Data Kelas | Draft polos (Tahap 2) | CRUD dasar ada di `app/admin/master-data/page.tsx`, perlu dirapikan ke tema SaksiUjian & dites. |
| F-010 | Mata Pelajaran | Draft polos (Tahap 2) | Sama seperti F-009. |
| F-011 | Data Ruangan | Draft polos (Tahap 2) | Sama seperti F-009. |
| F-012 | Data Guru | Draft polos (Tahap 2) | Perlu rapikan relasi `guru_mapel`, validasi 1–2 mapel, dan status akun. |
| F-013 | Data Siswa (Form) | Draft polos (Tahap 2) | Perlu rapikan UI tema SaksiUjian, validasi, dan status akun. |
| F-014 | Import Siswa dari Excel | Draft polos (Tahap 2) | Cukup tandai error di pratinjau (tanpa fitur edit baris), rapikan UI & validasi. |

---

## File yang Diubah di Tahap 1

- `web/app/admin/master-data/page.tsx` — Ganti `any` dengan tipe eksplisit (`MasterRow`, `FormValues`, `PreviewRow`, `GuruMapelLink`, `FieldKey`) dan perbaiki `useEffect` agar lolos `react-hooks/set-state-in-effect`.
- `build-error.txt` — Dihapus (berisi log `next build` yang sukses).
- `docs/PROGRESS_ANGGOTA1.md` — Dibuat.

*(File yang sudah ada dari commit `fa3b21f` dan lolos ESLint: `lib/supabase/admin-client.ts`, `lib/supabase/proxy.ts`, `lib/guru-data.ts`, `app/api/auth/me/route.ts`, `app/api/auth/complete-password-change/route.ts`, `app/api/admin/accounts/[id]/reset-session/route.ts`, `components/LoginView.tsx`, `components/ForceChangePasswordModal.tsx`, `components/AdminShell.tsx`, `components/AdminSidebar.tsx`, `components/GuruShell.tsx`, `components/GuruSidebar.tsx`.)*

---

## Tabel & Kolom yang Dipakai (Skema Indonesia)

- `sekolah`: `id`
- `akun`: `id`, `sekolah_id`, `email`, `peran`, `aktif`, `wajib_ganti_password`, `perangkat_id`, `perangkat_terikat_at`, `created_at`
- `kelas`: `id`, `sekolah_id`, `nama`
- `mata_pelajaran`: `id`, `sekolah_id`, `nama`, `singkatan`
- `ruangan`: `id`, `sekolah_id`, `kode`, `nama`
- `guru`: `id`, `sekolah_id`, `nip`, `nama`, `akun_id`
- `guru_mapel`: `guru_id`, `mapel_id`, `sekolah_id` *(perlu konfirmasi kolom live)*
- `siswa`: `id`, `sekolah_id`, `nis`, `nama`, `kelas_id`, `akun_id`
- `riwayat_aktivitas`: *(policy live SELECT-only untuk admin; insert **wajib** lewat route server admin memakai `SUPABASE_SECRET_KEY`, bukan dari client)*

---

## Env yang Dibutuhkan (`web/.env.local`, nama saja)

- `NEXT_PUBLIC_SUPABASE_URL` *(sudah ada)*
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(sudah ada)*
- `SUPABASE_SECRET_KEY` *(belum ada — diisi manual untuk F-003, F-005, F-006, F-008 & log server)*
- `DEFAULT_ACCOUNT_PASSWORD` *(belum ada — diisi manual untuk F-006, F-007, F-008)*

---

## Cara Tes Tahap 1

1. Dari folder `CBT-ujian/web`, jalankan:
   - ESLint file Anggota 1:
     `.\node_modules\.bin\eslint.cmd app/admin/master-data/page.tsx app/api/auth/me/route.ts app/api/auth/complete-password-change/route.ts "app/api/admin/accounts/[id]/reset-session/route.ts" components/LoginView.tsx components/ForceChangePasswordModal.tsx components/AdminShell.tsx components/AdminSidebar.tsx components/GuruShell.tsx components/GuruSidebar.tsx lib/supabase/admin-client.ts lib/supabase/proxy.ts lib/guru-data.ts`
   - Build produksi: `npm run build`
2. Pastikan keduanya selesai dengan exit code 0.
3. Hasil tes terakhir:
   - ESLint 13 file Anggota 1: **0 error, 0 warning**.
   - `npm run build`: **berhasil (21/21 route)**.

---

## Masalah yang Belum Beres / Catatan

- **File `mobile/` ikut ter-commit di `fa3b21f`:** 480 file (`mobile/linux` 224, `mobile/macos` 5, `mobile/windows` 251). Harus dikeluarkan dari tracking git (tanpa menghapus file di laptop) sebelum push.
- **2 error ESLint di luar area Anggota 1 (tidak diubah):**
  - `web/app/guru/profile/page.tsx:37` (`react-hooks/set-state-in-effect`)
  - `web/lib/export-utils.ts:749` (`prefer-const`)
- **6 warning ESLint di luar area Anggota 1:** `SaksiUjianApp.jsx`, `ExamWizard.tsx`, `export-utils.ts`.
- **Koreksi `riwayat_aktivitas`:** Karena RLS hanya mengizinkan `SELECT` untuk admin, semua insert log aktivitas di Tahap 2 & 3 harus lewat route server terverifikasi admin (`requireActiveAdmin()`), dan nama kolom asli `riwayat_aktivitas` perlu dipastikan dulu.
- **Migration `20261223000001`:** Tidak dijalankan (skema berbeda).
- **Koordinasi Flutter (F-004 & F-005):** Pengikatan `perangkat_id`, blokir login HP ke-2, lepas ikatan saat logout, disable logout saat `mengerjakan`/`terkunci`/`menunggu_scan`, dan modal F-003 di aplikasi Android menunggu tim Flutter.

---

## Langkah Berikutnya

- **Tahap 2:** Rapikan & uji Master Data **F-009 s/d F-014** sesuai tema SaksiUjian (termasuk pratinjau import Excel yang menandai baris error tanpa edit baris langsung, modal konfirmasi hapus, dan konfirmasi kolom asli `riwayat_aktivitas` & `guru_mapel`).
