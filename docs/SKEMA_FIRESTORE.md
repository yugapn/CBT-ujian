# Skema Cloud Firestore (Acuan Bersama)

Seluruh nama koleksi & field di bawah wajib sama dengan `lib/core/constants.dart` dan `firestore.rules`.

## 1. `users/{uid}`
- `uid` (`string`) — sama dengan ID dokumen / UID Firebase Auth
- `username` (`string`)
- `name` (`string`)
- `role` (`'student'` | `'admin'`)
- `classGroup` (`string`)
- `activeDeviceId` (`string` | `null`) — dikosongkan admin saat `Reset Device`

## 2. `exams/{examId}`
- `title` (`string`)
- `durationMinutes` (`int`)
- `startsAt` (`timestamp`)
- `endsAt` (`timestamp`)
- `tokenCode` (`string`, 6 karakter dari `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`)
- `maxViolations` (`int`, default `3`)
- `shuffleQuestions` (`bool`)
- `shuffleOptions` (`bool`)
- `status` (`'draft'` | `'active'` | `'closed'`)

## 3. `questions/{questionId}`
- `examId` (`string`)
- `text` (`string`)
- `imageUrl` (`string`) — kompres WebP `< 150 KB`
- `points` (`int`)
- `options` (`list<map>`): `[{ "optionId": "opt_a", "text": "..." }]`

## 4. `answer_keys/{questionId}` *(HANYA Admin!)*
- `examId` (`string`)
- `correctOptionId` (`string`)

## 5. `sessions/{examId}_{userId}`
- `examId` (`string`)
- `userId` (`string`)
- `deviceId` (`string`)
- `status` (`'in_progress'` | `'warning'` | `'locked'` | `'submitted'` | `'force_submitted'`)
- `startedAt` (`timestamp`)
- `deadlineAt` (`timestamp`)
- `finishedAt` (`timestamp` | `null`)
- `violationCount` (`int`)
- `questionSeed` (`int`)
- `score` (`number` | `null`)

## 6. `answers/{sessionId}_{questionId}`
- `sessionId` (`string`)
- `questionId` (`string`)
- `selectedOptionId` (`string`) — selalu ID opsi, **bukan** huruf A/B/C/D
- `updatedAt` (`timestamp`)

## 7. `violations/{violationId}`
- `sessionId` (`string`)
- `type` (`'app_background'` | `'split_screen'` | `'floating_window'` | `'tab_switch'` | `'fullscreen_exit'` | `'screen_capture'` | `'session_conflict'`)
- `durationMs` (`int`)
- `occurredAt` (`timestamp`)
- `note` (`string`)

## Catatan Wajib Query (agar lolos `firestore.rules`)
- Siswa **wajib** memfilter query agar tidak ditolak *permission-denied*:
  - `exams`: `.where('status', isEqualTo: 'active')`
  - `questions`: `.where('examId', isEqualTo: examId)` (baru bisa dibaca setelah sesi berstatus `'in_progress'` atau `'warning'`)
  - `sessions`: `.where('userId', isEqualTo: uid)`
  - `answers` / `violations`: `.where('sessionId', isEqualTo: sessionId)`
- Simpan `users/{uid}.activeDeviceId` terlebih dahulu **sebelum** membuat dokumen `sessions/{sessionId}`.
- Saat menyinkronkan banyak jawaban sekaligus via `WriteBatch`, bagi maksimal **15 jawaban per batch** (batas lookup aturan Firestore).
- **Catatan produksi:** untuk ujian resmi skala besar, pindahkan verifikasi `tokenCode`, inisialisasi sesi, penegakan pelanggaran, dan perhitungan skor (`answer_keys`) ke **Cloud Functions** + **Firebase App Check**.

