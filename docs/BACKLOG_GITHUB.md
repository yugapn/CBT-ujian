# Backlog GitHub — Sprint Kilat 10 Hari

Salin setiap baris di bawah menjadi **GitHub Issue** dan masukkan ke board **GitHub Projects** dengan 5 kolom:

`Backlog` → `To Do (Hari Ini)` → `In Progress` → `Review` → `Done`

| Issue | Judul Issue | Folder Kerja | Slot | Target | Kriteria Selesai |
| :-: | :--- | :--- | :---: | :---: | :--- |
| `#1` | Setup Repo, Firebase & `lib/core/` | `lib/core/`, `docs/` | Team Leader | H1 | Repo + board Projects aktif, `main` dikunci, Firebase terkoneksi, model & routes disepakati |
| `#2` | Halaman Login & Single-Device Lock | `lib/features/auth_login/` | Anggota 1 | H2–H3 | Login username/password via Firebase Auth, routing sesuai role, simpan `deviceId`, tolak login HP ke-2 + log `session_conflict` |
| `#3` | Dashboard Siswa: Daftar Ujian & Token | `lib/features/exam_list/` | Anggota 2 | H2–H4 | Daftar ujian aktif (`StreamBuilder`), validasi token 6 karakter & jadwal, buat/lanjutkan dokumen `sessions` |
| `#4` | Halaman Admin: Kelola Ujian & Bank Soal | `lib/features/admin_questions/` | Anggota 5 / 2 | H3–H6 | CRUD ujian, generate token acak, CRUD `questions` (kunci dipisah ke `answer_keys`), upload gambar WebP, export CSV |
| `#5` | Ruang Ujian + Timer + Acak + Auto-Save | `lib/features/exam_room/` | Anggota 3 | H4–H6 | Navigasi soal, acak soal & opsi via `questionSeed`, timer monotonic `Stopwatch`, auto-save Firestore offline persistence, submit + hitung skor |
| `#6` | Modul Anti-Cheat & Auto-Lock 3x | `lib/features/anti_cheat/`, `android/`, `web/` | Anggota 4 / Leader | H5–H7 | Deteksi keluar app / tab (`visibilitychange`/`blur`), Kotlin `FLAG_SECURE`, `startLockTask`, split screen, debounce 400 ms, overlay `Terkunci` otomatis + listener Unlock |
| `#7` | Dashboard Admin: Monitoring Real-Time | `lib/features/admin_monitor/` | Anggota 5 | H6–H8 | Tabel live peserta (`StreamBuilder`), badge status warna, peserta bermasalah di atas, detail riwayat `violations`, tombol `Unlock`, `Force Submit`, `Reset Device` |
| `#8` | Audit & Uji Firestore Security Rules | `firestore.rules` | Leader + Reviewer | H7–H8 | Siswa tidak bisa baca `answer_keys`, tidak bisa naikkan role, tidak bisa unlock sendiri atau ubah jawaban saat locked/submitted |
| `#9` | Integrasi, Uji Multi-HP & Build | Semua (via PR fix) | Semua | H9 | Uji ubah jam HP, offline mode, 2 HP login bersamaan, keluar 3x, split screen, screenshot; build APK `--split-per-abi` + deploy Web |
| `#10` | Dokumentasi & Gladi Resik Demo | `docs/`, `README.md` | Semua | H10 | Screenshot, panduan penggunaan, rapikan semua kartu ke `Done`, latihan presentasi ke pembimbing |
