# Progress Anggota 1 — SaksiUjian (`CBT-ujian/web`)

Branch aktif: `feat/anggota1-login`  
Update terakhir: Tahap 2 (F-009 s/d F-014) + F-006 + F-008 + F-007 selesai di sisi kode (lint & build lolos; belum commit/push).

---

## Status per ID Backlog

| ID | Fitur | Status | Catatan |
|---|---|---|---|
| F-001 | Halaman Masuk | Jalan (perlu tes lengkap) | `LoginView.tsx` terhubung ke Supabase Auth + cek `akun`. |
| F-002 | Login Sekali | Siap dites (Tahap 4) | Sesi via `@supabase/ssr` cookies & redirect di `lib/supabase/proxy.ts`. |
| F-003 | Pop Up Wajib Ganti Password | Siap dites (Tahap 4) | `ForceChangePasswordModal.tsx` + `/api/auth/complete-password-change`. |
| F-004 | Keluar (Logout) | Siap dites (Tahap 4) | `signOut()` di `AdminSidebar` & `GuruSidebar`. Sisi HP menunggu tim Flutter. |
| F-005 | Satu Akun Satu HP | Sebagian (sisi web selesai) | `POST /api/admin/accounts/[id]/reset-session` + tombol **Reset Sesi** di tab Guru/Siswa (muncul jika `perangkat_id` terisi). Sisi HP menunggu tim Flutter. |
| F-006 | Generate Akun | Selesai (perlu tes live) | `POST /api/admin/accounts/generate` + tombol **Generate Akun** di tab Guru & Siswa. Format `kata1.kata2NN@smk.belajar.id` / `@guru.smk.id` (1 kata: `kata1NN@...`), retry jika bentrok, rollback jika DB gagal. |
| F-007 | Unduh PDF Akun | Selesai (perlu tes live) | `GET /api/admin/accounts/pdf-data` + `lib/account-pdf.ts` (`jspdf` + `jspdf-autotable`), 1 halaman per kelas untuk Siswa. |
| F-008 | Aktif/Nonaktif & Reset Password | Selesai (perlu tes live) | `PATCH /api/admin/accounts/[id]` (toggle `aktif` + ban/unban Auth, reset password ke `DEFAULT_ACCOUNT_PASSWORD` + `wajib_ganti_password: true`), tombol di tab Guru & Siswa. |
| F-009 | Data Kelas | Selesai (perlu tes live) | CRUD `kelas` di `app/admin/master-data/page.tsx`. |
| F-010 | Mata Pelajaran | Selesai (perlu tes live) | CRUD `mata_pelajaran` (nama & singkatan). |
| F-011 | Data Ruangan | Selesai (perlu tes live) | CRUD `ruangan` (kode & nama, urut `kode`). |
| F-012 | Data Guru | Selesai (perlu tes live) | CRUD `guru` + `guru_mapel` (wajib 1–2 mapel, rollback jika link gagal), tampil status akun & email. |
| F-013 | Data Siswa (Form) | Selesai (perlu tes live) | CRUD `siswa` (nama, NIS, kelas dropdown), tampil status akun & email. |
| F-014 | Import Siswa dari Excel | Selesai (perlu tes live) | Validasi header case-insensitive, cek sheet kosong, tandai error di pratinjau (tanpa edit baris), tombol simpan nonaktif jika ada error. |

---

## File yang Diubah / Dibuat

- `web/app/admin/master-data/page.tsx` — CRUD F-009..F-013, import Excel F-014, integrasi tombol F-005/F-006/F-007/F-008, **UI dirapikan**: header banner per tab (`summary-banner`), modal Tambah/Edit, modal Konfirmasi (hapus, aktif/nonaktif, reset password, reset sesi, generate akun), modal Import Excel dengan tabel pratinjau merah untuk baris error, tabel data dengan pencarian, filter kelas (Siswa), pagination, badge status akun, ikon aksi ber-tooltip, empty/loading/toast state, animasi tipis tab & modal, aman light/dark/mobile.
- `web/app/api/admin/accounts/generate/route.ts` — F-006 (server-only, `requireActiveAdmin()`).
- `web/app/api/admin/accounts/[id]/route.ts` — F-008 (server-only, `requireActiveAdmin()`, cek sesekolah, cegah nonaktifkan diri sendiri).
- `web/app/api/admin/accounts/pdf-data/route.ts` — F-007 (server-only, `requireActiveAdmin()`).
- `web/lib/account-pdf.ts` — F-007 generator PDF 1 halaman per kelas.
- `docs/PROGRESS_ANGGOTA1.md` — Diperbarui.

*(File anggota lain dan `mobile/` tidak disentuh.)*

---

## Tabel & Kolom yang Dipakai (Skema Indonesia)

- `sekolah`: `id`, `nama`, `tahun_pelajaran`
- `akun`: `id`, `sekolah_id`, `email`, `peran`, `aktif`, `wajib_ganti_password`, `perangkat_id`, `perangkat_terikat_at`
- `kelas`: `id`, `sekolah_id`, `nama`
- `mata_pelajaran`: `id`, `sekolah_id`, `nama`, `singkatan`
- `ruangan`: `id`, `sekolah_id`, `kode`, `nama`
- `guru`: `id`, `sekolah_id`, `nip`, `nama`, `akun_id`
- `guru_mapel`: `guru_id`, `mapel_id`, `sekolah_id`
- `siswa`: `id`, `sekolah_id`, `nis`, `nama`, `kelas_id`, `akun_id`
- `riwayat_aktivitas`: insert hanya lewat route server admin (`sekolah_id`, `pelaku_id`, `pelaku_peran`, `aksi`, `detail`)

---

## Env yang Dibutuhkan (`web/.env.local`, nama saja)

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` *(wajib untuk F-003, F-005, F-006, F-007, F-008)*
- `DEFAULT_ACCOUNT_PASSWORD` *(wajib min. 6 karakter untuk F-006, F-007, F-008)*

---

## Cara Tes

1. Pastikan `SUPABASE_SECRET_KEY` & `DEFAULT_ACCOUNT_PASSWORD` sudah diisi di `web/.env.local`, lalu restart `npm run dev`.
2. Buka `/admin/master-data` sebagai admin:
   - **F-009..F-013:** Tambah/edit/hapus Kelas, Mapel, Ruangan, Guru (1–2 mapel), Siswa.
   - **F-014:** Unduh template Excel, isi data (coba 1 kelas salah & 1 NIS duplikat -> harus ditandai error dan tombol simpan nonaktif), lalu perbaiki & simpan.
   - **F-006:** Klik **Generate Akun** di tab Guru & Siswa -> pastikan email `nama.depanNN@...` terbentuk, status berubah jadi `Aktif`.
   - **F-007:** Klik **Unduh PDF Akun (Per Kelas)** di tab Siswa -> cek 1 halaman per kelas berisi nama, kelas, email, password bawaan.
   - **F-008:** Coba **Nonaktifkan** -> user ditolak login; **Aktifkan** lagi; klik **Reset Pass** -> login ulang memunculkan pop up wajib ganti password (F-003).
   - **F-005:** Untuk akun yang punya badge `Terikat HP`, klik **Reset Sesi** -> badge hilang.
3. Hasil verifikasi otomatis terakhir:
   - ESLint 16 file Anggota 1: **0 error, 0 warning**.
   - `npm run build`: **berhasil (23/23 route)**.

---

## Masalah / Catatan Terbuka

- CSV kolom terbaru **belum ikut terlampir** pada pesan sebelumnya; penulisan `riwayat_aktivitas` memakai kolom `sekolah_id, pelaku_id, pelaku_peran, aksi, detail` sesuai `cbt-service.ts`. Jika saat tes live muncul error kolom pada `riwayat_aktivitas`, kirimkan CSV kolomnya.
- `mobile/` tidak diubah (sesuai arahan).
- 2 error ESLint di luar area Anggota 1 (`app/guru/profile/page.tsx:37`, `lib/export-utils.ts:749`) tidak disentuh.
- Koordinasi tim Flutter (F-004 & F-005): simpan/cek `perangkat_id` saat login Android, tolak login HP ke-2, lepas ikatan saat logout, nonaktifkan tombol Keluar saat ujian aktif, modal F-003 di Flutter.

---

## Langkah Berikutnya

- Tes live semua fitur di browser dengan `SUPABASE_SECRET_KEY` & `DEFAULT_ACCOUNT_PASSWORD` terisi (termasuk F-002, F-003, F-004, F-005 sisi web).
- Rapikan commit & push setelah Anda izinkan.
