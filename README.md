# CBT PKL — Flutter + Firebase (Sprint Kilat 10 Hari)

Aplikasi ujian digital (Computer Based Test) berbasis **Flutter** untuk **Android & Web** (kode siap **iOS**, build `.ipa` butuh Mac + Xcode) dengan fitur pengawasan anti-curang bertingkat, monitoring real-time admin, auto-save offline, token ujian + single-device login, serta timer monotonic dan acak soal deterministik.

> [!NOTE]
> Saat ini proyek berjalan dalam **mode preview** agar semua anggota tim bisa langsung klik semua halaman dan mulai bekerja di foldernya masing-masing. Untuk menyambungkan ke Firebase, ikuti [docs/SETUP_FIREBASE.md](docs/SETUP_FIREBASE.md).

## Struktur Folder (Pembagian Tugas per Halaman)

Supaya tidak saling bentrok saat push ke GitHub, **setiap anggota hanya mengedit foldernya sendiri**:

```text
lib/
├── core/                      # [Dikunci Hari 1] Tema, route, model data, konstanta, utilitas
└── features/
    ├── auth_login/            # Issue #2 — Halaman Login & Single-Device Lock
    ├── exam_list/             # Issue #3 — Dashboard Siswa: Daftar Ujian & Input Token
    ├── exam_room/             # Issue #5 — Ruang Ujian, Timer, Acak Soal & Auto-Save
    ├── anti_cheat/            # Issue #6 — Anti-Cheat Bridge (Android/Web) & Auto-Lock 3x
    ├── admin_monitor/         # Issue #7 — Dashboard Admin: Monitoring Real-Time
    └── admin_questions/       # Issue #4 — Dashboard Admin: Kelola Ujian & Bank Soal
```

## Menjalankan Proyek di Komputer Lokal

```powershell
cd "D:\PROJECT ICOMMITS\CBT"
flutter pub get
flutter analyze
flutter test
flutter run -d chrome      # Jalankan versi Web
flutter run                # Jalankan di HP/emulator Android
```

Build APK ramping untuk demo (dibagi per arsitektur HP):
```powershell
flutter build apk --release --split-per-abi --obfuscate --split-debug-info=debug-info/
```

## Cara Pakai GitHub & Backlog (Ringkas untuk Pemula)

1. Lihat daftar tugas di tab **Projects** (`Backlog` → `To Do` → `In Progress` → `Review` → `Done`). Semua kartu awal ada di [docs/BACKLOG_GITHUB.md](docs/BACKLOG_GITHUB.md).
2. Jangan pernah langsung `git push` ke branch `main`.
3. Setiap mulai 1 Issue (misal `#2`):
   ```powershell
   git checkout main
   git pull origin main
   git checkout -b feat/2-halaman-login
   ```
4. Setelah selesai mengerjakan **di folder kamu sendiri**:
   ```powershell
   git add .
   git commit -m "feat: selesai halaman login"
   git push -u origin feat/2-halaman-login
   ```
5. Buka GitHub → buat **Pull Request** → tulis `Closes #2` di deskripsi → geser kartu ke `Review`.
6. Team Leader mengecek lalu klik **Merge** — kartu otomatis pindah ke `Done`.

## Dokumen Penting
- [docs/BACKLOG_GITHUB.md](docs/BACKLOG_GITHUB.md) — 10 tugas backlog siap salin ke GitHub Issues
- [docs/SKEMA_FIRESTORE.md](docs/SKEMA_FIRESTORE.md) — nama koleksi & field wajib seragam
- [docs/SETUP_FIREBASE.md](docs/SETUP_FIREBASE.md) — cara menyambungkan Firebase Auth, Firestore & Hosting
- `firestore.rules` — aturan keamanan Cloud Firestore
