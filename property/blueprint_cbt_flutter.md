# Blueprint Aplikasi CBT — Sprint Kilat 10 Hari (Flutter + Firebase)

Rencana ini sudah disesuaikan dengan 3 kondisi tim kamu:
1. **1 codebase Flutter** untuk **Android, Web** (siswa & admin, bisa dibuka di laptop/HP/Safari iPhone), dan kode siap **iOS** *(build `.ipa` native tetap butuh Mac + Xcode)*.
2. **Backend pakai Firebase (Auth + Cloud Firestore + Hosting)** — tidak perlu membangun server API terpisah agar realistis selesai dalam **10 hari**.
3. **Pembagian tugas per halaman/dashboard (*vertical slice*)** — setiap anggota memegang **1 halaman utuh** (tampilan + logika + koneksi Firestore-nya) langsung dari **Backlog GitHub**.

---

## 1. Kenapa Pembagian Per Halaman Aman di GitHub?

Supaya kode antar anggota **tidak saling menimpa (conflict)**, proyek memakai struktur **Feature-First** — setiap anggota hanya mengedit foldernya sendiri.

```text
cbt-pkl/
├── docs/                       # ERD, panduan demo, screenshot laporan PKL
├── lib/
│   ├── core/                   # [DIKUNCI HARI 1] Tema, route, model & nama koleksi Firestore
│   │   ├── constants.dart      # Nama koleksi Firestore & aturan (maxViolations = 3)
│   │   ├── app_routes.dart     # Daftar alamat semua halaman
│   │   ├── models/             # ExamModel, QuestionModel, SessionModel, UserModel
│   │   └── theme.dart          # Warna & gaya tombol yang seragam
│   ├── features/
│   │   ├── auth_login/         # Paket 1: Halaman Login + Single-Device Lock
│   │   ├── exam_list/          # Paket 2: Dashboard Siswa (Daftar Ujian & Input Token)
│   │   ├── exam_room/          # Paket 3: Ruang Ujian + Timer + Acak Soal + Auto-Save Offline
│   │   ├── anti_cheat/         # Paket 4: Lock Screen, Split Screen, Deteksi Keluar & Auto-Lock
│   │   ├── admin_monitor/      # Paket 5: Dashboard Monitoring Real-Time + Unlock/Reset Device
│   │   └── admin_questions/    # Paket 6: Dashboard Kelola Ujian, Token, Bank Soal & Export CSV
│   └── main.dart
├── android/                    # MethodChannel Kotlin (FLAG_SECURE, startLockTask, split screen)
├── ios/                        # MethodChannel Swift dasar (lifecycle & screen capture)
├── web/                        # Listener JS ringan (visibilitychange, blur, fullscreen)
├── firestore.rules             # Aturan keamanan database
└── README.md                   # Cara run & link board GitHub Projects
```

> [!TIP]
> **Aturan emas agar tidak bentrok:**
> - **Hari 1** semua sepakat dulu isi folder `lib/core/` (model data & nama koleksi Firestore). Setelah itu, sebisa mungkin `lib/core/` jarang diubah.
> - Anggota **hanya mengedit folder fitur miliknya sendiri**. Untuk pindah ke halaman anggota lain, cukup panggil konstanta dari `lib/core/app_routes.dart`.

---

## 2. Arsitektur Sederhana (Tanpa Server Terpisah)

```mermaid
flowchart LR
    subgraph App["1 Proyek Flutter (Android / Web / iOS-ready)"]
        AuthUI["Login & Token"]
        ExamUI["Ruang Ujian + Offline Cache"]
        Guard["Anti-Cheat Bridge (Kotlin / JS / Swift)"]
        AdminUI["Dashboard Admin & Monitoring"]
    end

    subgraph FB["Firebase (Otomatis Real-Time & Offline)"]
        FA["Firebase Auth"]
        FS["Cloud Firestore (+ Offline Persistence)"]
        FH["Firebase Hosting (Deploy Web)"]
    end

    AuthUI <--> FA
    AuthUI <--> FS
    ExamUI <--> FS
    Guard -->|"Catat Pelanggaran"| ExamUI
    AdminUI <-->|"Stream Real-Time"| FS
    App -.->|"Build Web"| FH
```

**Kenapa ringan?**
- Build APK memakai `--split-per-abi --obfuscate --split-debug-info=debug-info/` (target ~12–20 MB per arsitektur).
- Gambar soal dikompres **WebP (< 150 KB, maks. 1000 px)**.
- Widget hitung mundur (`Stopwatch` + `ValueListenableBuilder`) dipisah agar tidak me-render ulang seluruh soal tiap detik.
- Fitur **Offline Persistence** bawaan Firestore otomatis menyimpan jawaban di HP saat sinyal putus dan menyinkronkannya kembali begitu online.

---

## 3. Skema Cloud Firestore (Acuan Bersama Semua Anggota)

Wajib disepakati pada **Hari 1** supaya halaman Login, Ujian, dan Admin memakai nama *field* yang sama persis.

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : takes
    EXAMS ||--o{ QUESTIONS : contains
    EXAMS ||--o{ SESSIONS : schedules
    SESSIONS ||--o{ ANSWERS : saves
    SESSIONS ||--o{ VIOLATIONS : logs

    USERS {
        string uid PK
        string username
        string name
        string role
        string classGroup
        string activeDeviceId
    }

    EXAMS {
        string examId PK
        string title
        int durationMinutes
        timestamp startsAt
        timestamp endsAt
        string tokenCode
        int maxViolations
        bool shuffleQuestions
        bool shuffleOptions
        string status
    }

    QUESTIONS {
        string questionId PK
        string examId FK
        string text
        string imageUrl
        int points
        array options
    }

    ANSWER_KEYS {
        string questionId PK
        string examId FK
        string correctOptionId
    }

    SESSIONS {
        string sessionId PK
        string examId FK
        string userId FK
        string deviceId
        string status
        timestamp startedAt
        timestamp deadlineAt
        timestamp finishedAt
        int violationCount
        int questionSeed
        number score
    }

    ANSWERS {
        string answerId PK
        string sessionId FK
        string questionId FK
        string selectedOptionId
        timestamp updatedAt
    }

    VIOLATIONS {
        string violationId PK
        string sessionId FK
        string type
        int durationMs
        timestamp occurredAt
        string note
    }
```

**Catatan penting untuk semua anggota:**
- `answer_keys` dipisah dari `questions` agar siswa **tidak bisa mengintip kunci jawaban** lewat Inspect Browser / jaringan.
- Format `sessionId`: `${examId}_${userId}` (otomatis mencegah 1 siswa membuat 2 sesi ujian ganda).
- Format `answerId`: `${sessionId}_${questionId}` (aman ditimpa berkali-kali tanpa duplikat).
- Setiap opsi di `options` punya `optionId` (`"opt_a"`, `"opt_b"`, ...) dan `text` — jawaban disimpan memakai **`optionId`**, bukan huruf urutan `A/B/C/D`, supaya aman saat opsi diacak!
- Status di `sessions.status`: `in_progress` | `warning` | `locked` | `submitted` | `force_submitted`.
- Tipe di `violations.type`: `app_background` | `split_screen` | `floating_window` | `tab_switch` | `fullscreen_exit` | `screen_capture` | `session_conflict`.

---

## 4. Ringkasan Teknis 5 Fitur Nilai Tambah (Versi Firestore)

1. **Pelanggaran Bertingkat & Auto-Lock (3x):**
   - Pelanggaran 1: modal peringatan keras + simpan ke `violations` + `violationCount = 1`.
   - Pelanggaran 2: modal peringatan + `status = "warning"` (baris **Kuning** di dashboard admin).
   - Pelanggaran 3: `status = "locked"` → layar ujian otomatis tertutup overlay terkunci (via `StreamBuilder` Firestore) sampai admin menekan **Unlock** (atau **Force Submit**).
   - Wajib pakai **debounce 300–500 ms** agar 1x keluar aplikasi tidak tercatat menjadi 2–3 log sekaligus.
   - *(Batas jujur OS: aplikasi tidak bisa membaca kata kunci pencarian di Google/browser lain; yang dicatat adalah keluar app, pindah tab, split screen/hilang fokus, dan durasinya.)*
2. **Monitoring Real-Time Admin:** cukup pakai `StreamBuilder` pada query `sessions` per `examId` — begitu siswa keluar app, ganti status, atau terkunci, layar admin langsung berubah dalam hitungan detik tanpa refresh.
3. **Auto-Save Lokal (Tahan Sinyal Putus):** aktifkan *offline persistence* Firestore + tulis jawaban langsung saat dipilih (`selectedOptionId`), tampilkan indikator status sinkronisasi (`Tersimpan` / `Menunggu Sinyal`). Tidak pernah melempar ke layar error.
4. **Token Ujian + Single-Device Login:** token 6 karakter (tanpa `O/0/I/1`); `deviceId` (UUID di `flutter_secure_storage`) dicatat di `sessions` & `users.activeDeviceId`. Login dari HP ke-2 saat ujian aktif ditolak + dicatat sebagai `session_conflict`; admin punya tombol **`Reset Device`** jika HP siswa benar-benar rusak.
5. **Timer Server-Side + Acak Soal/Opsi:** saat mulai sesi, `startedAt = FieldValue.serverTimestamp()` dan `deadlineAt = min(startedAt + duration, exam.endsAt)`. Flutter menampilkan hitung mundur memakai **`Stopwatch` monotonic** (ubah jam HP tidak memengaruhi timer). Urutan soal & opsi diacak berdasarkan `questionSeed` unik di dokumen `sessions` sehingga tidak berubah saat restart.

---

## 5. Backlog GitHub Siap Pakai (Berbasis Halaman / Dashboard)

Buat **GitHub Projects (Kanban)** dengan 5 kolom:
```text
Backlog  →  To Do (Hari Ini)  →  In Progress  →  Review  →  Done
```

> [!NOTE]
> Kolom **Slot** di bawah bisa langsung diganti nama anggota tim. Jika anggota lebih sedikit (misal 3 orang), tinggal gabungkan 2 paket per orang; jika lebih banyak (misal 6 orang), 1 paket = 1 orang.

| Issue | Paket / Halaman | Folder Kerja | Slot | Target Hari | Tugas Utama & Kriteria Selesai (*Done*) |
| :-: | :--- | :--- | :---: | :---: | :--- |
| `#1` | Setup Repo, Firebase & `lib/core/` | `lib/core/`, `docs/` | Team Leader | H1 | Repo + board Projects aktif, `main` dikunci, proyek Flutter konek Firebase, model & `app_routes.dart` + akun dummy siap dipakai semua anggota |
| `#2` | **Halaman Login & Single-Device** | `features/auth_login/` | Anggota 1 | H2–H3 | UI login username/password, routing sesuai role (`siswa`/`admin`), simpan `deviceId` aman, blokir login HP ke-2 saat ujian aktif + catat `session_conflict` |
| `#3` | **Dashboard Siswa: Daftar Ujian & Token** | `features/exam_list/` | Anggota 2 | H2–H4 | Daftar ujian aktif/selesai, dialog input token 6 karakter, validasi jadwal & status sesi (`lanjutkan` / `terkunci` / `selesai`), buat dokumen `sessions` |
| `#4` | **Halaman Admin: Kelola Ujian & Bank Soal** | `features/admin_questions/` | Anggota 5 (atau 2) | H3–H6 | Tambah/edit ujian, atur durasi & generate token acak, CRUD soal + opsi + upload gambar WebP (kunci disimpan di `answer_keys`), export rekap nilai CSV |
| `#5` | **Halaman Ruang Ujian + Timer + Auto-Save** | `features/exam_room/` | Anggota 3 | H4–H6 | Navigasi nomor soal, acak soal & opsi pakai `questionSeed`, timer `Stopwatch` dari `deadlineAt`, simpan jawaban offline-first (`ANSWER`), banner `Mode Offline`, tombol `Submit` + hitung skor |
| `#6` | **Modul Anti-Cheat & Auto-Lock** | `features/anti_cheat/`, `android/`, `web/`, `ios/` | Anggota 4 / Leader | H5–H7 | Deteksi keluar app & pindah tab (`visibilitychange`/`blur`), Kotlin Android (`FLAG_SECURE`, `startLockTask`, split screen), debounce 300–500 ms, pelanggaran 1/2/3 + overlay `Terkunci` yang otomatis terbuka saat di-unlock |
| `#7` | **Dashboard Admin: Monitoring Real-Time** | `features/admin_monitor/` | Anggota 5 | H6–H8 | Tabel live peserta (`StreamBuilder`), badge warna status (Hijau/Kuning/Oranye/Merah/Abu/Biru), urutan peserta bermasalah di atas, popup riwayat `violations`, tombol **`Unlock`**, **`Force Submit`**, **`Reset Device`** |
| `#8` | **Firestore Security Rules** | `firestore.rules` | Leader + Reviewer | H7–H8 | Siswa hanya bisa baca soal & tulis jawaban/log miliknya sendiri (tidak bisa baca `answer_keys` atau ubah `score`/`status` jadi unlocked); hanya admin yang bisa kelola ujian & unlock |
| `#9` | **Integrasi, Uji Coba & Build** | Semua (via PR fix) | Semua Anggota | H9 | Uji di HP Android asli + browser laptop/iPhone: offline sync, ubah jam HP, login 2 HP, keluar 3x, split screen, screenshot; build APK `--split-per-abi` + deploy Web ke Firebase Hosting |
| `#10` | **Dokumentasi & Gladi Resik Demo** | `docs/`, `README.md` | Semua Anggota | H10 | Screenshot alur aplikasi, panduan penggunaan singkat, rapikan papan GitHub Projects (`Done`), latihan presentasi ke pembimbing |

---

## 6. Alur Kerja Harian Anggota dengan GitHub Backlog

1. **Pagi (5 menit):** Team Leader memindahkan kartu target hari itu dari `Backlog` ke `To Do`, lalu memastikan setiap anggota tahu nomor Issue miliknya.
2. **Mulai kerja:** Anggota menggeser kartunya ke `In Progress`, lalu menjalankan:
   ```bash
   git checkout main
   git pull origin main
   git checkout -b feat/2-halaman-login
   ```
3. **Selesai kerja (cukup folder fiturnya sendiri):**
   ```bash
   git add .
   git commit -m "feat: selesai halaman login dan cek single-device"
   git push -u origin feat/2-halaman-login
   ```
4. **Buat Pull Request (PR)** di GitHub → di deskripsi tulis `Closes #2` → geser kartu ke `Review`.
5. **Team Leader cek hasil** (pastikan tidak error & tidak mengedit folder anggota lain) → klik **Merge**. Kartu otomatis pindah ke `Done` dan progres langsung terlihat oleh pembimbing.

---

## 7. Checklist Uji Wajib (Hari 9)
- [ ] Ubah jam HP maju/mundur 2 jam saat ujian → timer tidak berubah.
- [ ] Matikan WiFi/data, jawab 5 soal, tutup paksa aplikasi, buka lagi → jawaban tetap ada; nyalakan data → masuk ke Firestore.
- [ ] Login akun yang sama dari HP ke-2 saat ujian aktif → ditolak & muncul log `session_conflict`; admin klik `Reset Device` → HP ke-2 bisa lanjut.
- [ ] Keluar aplikasi 1x → peringatan (1/3); 2x → status **Kuning** di admin (2/3); 3x → **Terkunci** (3/3); admin klik `Unlock` → otomatis terbuka.
- [ ] Coba *split screen* / *floating window* & screenshot di Android → terdeteksi / layar diblokir.
- [ ] Buka dari browser (laptop & HP/Safari iPhone) → tampilan responsif & pindah tab tercatat.
