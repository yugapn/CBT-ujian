import 'dart:async';
import 'dart:js_interop';

import '../../core/constants.dart';

@JS('document')
external _JSObject get _document;

@JS('window')
external _JSObject get _window;

@JS()
extension type _JSObject(JSObject _) implements JSObject {
  external void addEventListener(String type, JSFunction listener);
  external void removeEventListener(String type, JSFunction listener);
  external bool? get hidden;
  external _JSObject? get documentElement;
  external void requestFullscreen();
  external void exitFullscreen();
  external _JSObject? get fullscreenElement;
}

/// Implementasi Web menggunakan `dart:js_interop` (tanpa package tambahan)
/// untuk mendeteksi pindah tab (`visibilitychange`), kehilangan fokus (`blur`),
/// dan keluar dari mode fullscreen.
class PlatformAntiCheatBridge {
  StreamController<String>? _controller;
  JSFunction? _visibilityHandler;
  JSFunction? _blurHandler;
  JSFunction? _fullscreenHandler;

  Future<void> enableExamProtection() async {
    try {
      _document.documentElement?.requestFullscreen();
    } catch (_) {
      // Beberapa browser menolak fullscreen jika bukan dari gesture klik.
    }
  }

  Future<void> disableExamProtection() async {
    try {
      if (_document.fullscreenElement != null) {
        _document.exitFullscreen();
      }
    } catch (_) {
      // Aman diabaikan.
    }
  }

  Future<bool> isInMultiWindowMode() async => false;

  Stream<String> get violationEvents {
    _controller?.close();
    final controller = StreamController<String>.broadcast(onCancel: _detach);
    _controller = controller;

    _visibilityHandler = ((JSAny? _) {
      if (_document.hidden == true) {
        controller.add(AppConstants.violationTabSwitch);
      }
    }).toJS;

    _blurHandler = ((JSAny? _) {
      controller.add(AppConstants.violationTabSwitch);
    }).toJS;

    _fullscreenHandler = ((JSAny? _) {
      if (_document.fullscreenElement == null) {
        controller.add(AppConstants.violationFullscreenExit);
      }
    }).toJS;

    _document.addEventListener('visibilitychange', _visibilityHandler!);
    _window.addEventListener('blur', _blurHandler!);
    _document.addEventListener('fullscreenchange', _fullscreenHandler!);

    return controller.stream;
  }

  void _detach() {
    if (_visibilityHandler != null) {
      _document.removeEventListener('visibilitychange', _visibilityHandler!);
      _visibilityHandler = null;
    }
    if (_blurHandler != null) {
      _window.removeEventListener('blur', _blurHandler!);
      _blurHandler = null;
    }
    if (_fullscreenHandler != null) {
      _document.removeEventListener('fullscreenchange', _fullscreenHandler!);
      _fullscreenHandler = null;
    }
  }
}
