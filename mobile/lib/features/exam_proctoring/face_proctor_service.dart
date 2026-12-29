import 'dart:async';
import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import '../../theme/app_colors.dart';

/// Modul kamera depan ringan (Opsi 1 & 3) — terisolasi agar mudah diuji atau
/// dihapus kapan saja:
///
/// - **Opsi 3 (Preview kecil di pojok):** menampilkan kamera depan mini di
///   layar ujian sebagai efek jera (tanpa upload video / tanpa ML Kit).
/// - **Opsi 1 (Snapshot bukti saat melanggar):** menyimpan 1 foto JPEG lokal
///   hanya ketika pelanggaran nyata terjadi (`captureViolationSnapshot`).
class FaceProctorController extends ChangeNotifier {
  CameraController? _camera;
  bool _initializing = false;
  bool _ready = false;
  bool _unavailable = false;
  bool _busy = false;
  bool _disposed = false;

  CameraController? get cameraController => _camera;
  bool get isInitializing => _initializing;
  bool get isReady =>
      _ready && _camera != null && _camera!.value.isInitialized && !_disposed;
  bool get isUnavailable => _unavailable;

  bool get _supportsNative =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);

  Future<void> start() async {
    if (_disposed || _initializing || isReady) return;
    if (!_supportsNative) {
      _unavailable = true;
      notifyListeners();
      return;
    }

    _initializing = true;
    notifyListeners();
    try {
      final cameras = await availableCameras();
      if (cameras.isEmpty) {
        _unavailable = true;
        _initializing = false;
        notifyListeners();
        return;
      }

      final front = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.front,
        orElse: () => cameras.first,
      );

      final ctrl = CameraController(
        front,
        ResolutionPreset.low,
        enableAudio: false,
      );
      await ctrl.initialize();
      if (_disposed) {
        await ctrl.dispose();
        return;
      }

      _camera = ctrl;
      _ready = true;
      _unavailable = false;
    } catch (_) {
      _unavailable = true;
      _ready = false;
    } finally {
      _initializing = false;
      if (!_disposed) notifyListeners();
    }
  }

  void pause() {
    if (!isReady) return;
    try {
      _camera!.pausePreview();
    } catch (_) {}
  }

  void resume() {
    if (!isReady) return;
    try {
      _camera!.resumePreview();
    } catch (_) {}
  }

  /// Opsi 1: Ambil 1 foto bukti lokal dari kamera depan saat pelanggaran terjadi.
  /// Mengembalikan path file JPEG lokal, atau `null` bila kamera tidak tersedia.
  Future<String?> captureViolationSnapshot() async {
    if (_disposed || !isReady || _busy) return null;
    _busy = true;
    try {
      final xfile = await _camera!.takePicture();
      final docsDir = await getApplicationDocumentsDirectory();
      final folder = Directory('${docsDir.path}/violation_evidence');
      if (!await folder.exists()) {
        await folder.create(recursive: true);
      }
      final destPath =
          '${folder.path}/ev_${DateTime.now().millisecondsSinceEpoch}.jpg';
      final saved = await File(xfile.path).copy(destPath);
      try {
        await File(xfile.path).delete();
      } catch (_) {}
      return saved.path;
    } catch (_) {
      return null;
    } finally {
      _busy = false;
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _camera?.dispose();
    super.dispose();
  }
}

/// Opsi 3: Preview kamera depan mini yang bisa digeser di layar ujian
/// agar tidak pernah menghalangi soal atau pilihan jawaban.
class FaceProctorMiniPreview extends StatefulWidget {
  const FaceProctorMiniPreview({
    super.key,
    required this.controller,
  });

  final FaceProctorController controller;

  @override
  State<FaceProctorMiniPreview> createState() => _FaceProctorMiniPreviewState();
}

class _FaceProctorMiniPreviewState extends State<FaceProctorMiniPreview> {
  static const double _width = 82;
  static const double _height = 108;

  Offset? _offset;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.controller,
      builder: (context, _) {
        if (widget.controller.isUnavailable) {
          return const SizedBox.shrink();
        }

        final size = MediaQuery.sizeOf(context);
        final topPad = MediaQuery.paddingOf(context).top;
        final bottomPad = MediaQuery.paddingOf(context).bottom;

        final maxX = (size.width - _width - 12).clamp(12.0, size.width);
        final minY = topPad + 72.0;
        final maxY = (size.height - bottomPad - _height - 84.0)
            .clamp(minY, size.height);

        final current = _offset ?? Offset(maxX, maxY);

        return Positioned(
          left: current.dx.clamp(12.0, maxX),
          top: current.dy.clamp(minY, maxY),
          child: GestureDetector(
            onPanUpdate: (details) {
              setState(() {
                final next = (_offset ?? current) + details.delta;
                _offset = Offset(
                  next.dx.clamp(12.0, maxX),
                  next.dy.clamp(minY, maxY),
                );
              });
            },
            child: Container(
              width: _width,
              height: _height,
              decoration: BoxDecoration(
                color: AppColors.darkNavy,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: AppColors.pastelTurquoise.withValues(alpha: 0.85),
                  width: 2,
                ),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.darkNavy.withValues(alpha: 0.28),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (widget.controller.isReady)
                      FittedBox(
                        fit: BoxFit.cover,
                        child: SizedBox(
                          width: _width,
                          height: _width *
                              widget.controller.cameraController!.value
                                  .aspectRatio,
                          child: CameraPreview(
                            widget.controller.cameraController!,
                          ),
                        ),
                      )
                    else
                      const Center(
                        child: SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: AppColors.pastelTurquoise,
                          ),
                        ),
                      ),
                    // Label tipis di bagian atas
                    Positioned(
                      top: 5,
                      left: 5,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xAA0A1D2E),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            CircleAvatar(
                              radius: 3,
                              backgroundColor: Color(0xFFFF5C5C),
                            ),
                            SizedBox(width: 4),
                            Text(
                              'LIVE',
                              style: TextStyle(
                                fontSize: 8.5,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.4,
                                color: AppColors.pureWhite,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
