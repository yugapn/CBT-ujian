// Ekspor kondisional agar kode fitur cukup mengimpor file ini:
// Web memakai `dart:js_interop`, Android/iOS memakai MethodChannel native.
export 'anti_cheat_bridge_mobile.dart'
    if (dart.library.js_interop) 'anti_cheat_bridge.dart';
