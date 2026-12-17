# Panduan Cepat Menghubungkan Firebase

Proyek awal ini sengaja bisa langsung dijalankan **tanpa konfigurasi Firebase** (mode preview) agar seluruh tim bisa mulai membangun UI hari ini.

Saat **Team Leader (Issue #1)** sudah siap menghubungkan database:

1. Buat proyek gratis di [Firebase Console](https://console.firebase.google.com/), lalu aktifkan:
   - **Authentication** → Email/Password
   - **Cloud Firestore** (pilih lokasi terdekat, mis. `asia-southeast2` Jakarta)
   - **Hosting** (untuk deploy versi Web)
2. Pasang paket Firebase di folder `D:\PROJECT ICOMMITS\CBT`:
   ```powershell
   flutter pub add firebase_core firebase_auth cloud_firestore flutter_secure_storage uuid
   ```
3. Pasang & jalankan FlutterFire CLI:
   ```powershell
   dart pub global activate flutterfire_cli
   flutterfire configure
   ```
   Perintah ini otomatis membuat `lib/firebase_options.dart` dan file config Android/iOS/Web.
4. Di `lib/main.dart`, aktifkan `Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform)` dan aktifkan offline persistence Firestore:
   ```dart
   FirebaseFirestore.instance.settings = const Settings(
     persistenceEnabled: true,
   );
   ```
5. Deploy aturan keamanan `firestore.rules` (review dulu setelah perubahan skema):
   ```powershell
   npx -y firebase-tools@latest deploy --only firestore:rules
   ```
6. Buat minimal 2 akun dummy di Firebase Auth + dokumennya di koleksi `users`:
   - 1 akun `role: "admin"`
   - 1 akun `role: "student"`
