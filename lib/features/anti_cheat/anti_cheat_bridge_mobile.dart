import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import '../../core/constants.dart';

/// Implementasi default (Android/iOS/Desktop) menggunakan MethodChannel
/// dan EventChannel ke kode native (`MainActivity.kt` di Android).
class PlatformAntiCheatBridge {
  static const MethodChannel _method = MethodChannel(
    AppConstants.antiCheatMethodChannel,
  );
  static const EventChannel _events = EventChannel(
    AppConstants.antiCheatEventChannel,
  );

  Future<void> enableExamProtection() async {
    if (kIsWeb) return;
    try {
      await _method.invokeMethod<void>('enableSecureScreen');
      await _method.invokeMethod<void>('startLockTaskMode');
    } on MissingPluginException {
      // Di platform tanpa implementasi native (mis. test/desktop), abaikan.
    } on PlatformException {
      // Sebagian vendor Android menolak startLockTask sebelum user menyetujui.
    }
  }

  Future<void> disableExamProtection() async {
    if (kIsWeb) return;
    try {
      await _method.invokeMethod<void>('stopLockTaskMode');
      await _method.invokeMethod<void>('disableSecureScreen');
    } on MissingPluginException {
      // Aman diabaikan.
    } on PlatformException {
      // Aman diabaikan.
    }
  }

  Future<bool> isInMultiWindowMode() async {
    if (kIsWeb) return false;
    try {
      return await _method.invokeMethod<bool>('isInMultiWindowMode') ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  Stream<String> get violationEvents {
    if (kIsWeb) return const Stream<String>.empty();
    return _events
        .receiveBroadcastStream()
        .map((event) => event.toString())
        .handleError((_) {});
  }
}
