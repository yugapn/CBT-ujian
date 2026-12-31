import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../../core/exam_runtime.dart';
import '../../../theme/app_colors.dart';
import '../../../widgets/organic_backdrop.dart';
import '../../exam_proctoring/face_proctor_service.dart';
import '../../exam_security/exam_security_service.dart';
import '../../settings/app_settings.dart';
import '../data/exam_repository.dart';
import '../data/supabase_exam_repository.dart';
import '../domain/exam_models.dart';
import 'violation_history_screen.dart';

enum QrScanMode {
  examCard, // F-057
  proctorCheckIn, // F-058 / F-070
  proctorSubmit, // F-068
}

/// Layar pemindai QR/barcode reusable (`F-057`, `F-058`, `F-068`, `F-070`, `F-080`).
/// Menggunakan kamera asli (`mobile_scanner`) di Android/iOS serta tetap menyediakan
/// input token manual untuk uji coba di browser/desktop tanpa kamera.
class ExamQrScanScreen extends StatefulWidget {
  const ExamQrScanScreen({
    super.key,
    required this.mode,
    required this.repository,
    this.currentStatus = StudentExamStatus.idle,
  });

  final QrScanMode mode;
  final StudentExamRepository repository;
  final StudentExamStatus currentStatus;

  @override
  State<ExamQrScanScreen> createState() => _ExamQrScanScreenState();
}

class _ExamQrScanScreenState extends State<ExamQrScanScreen> {
  final _tokenCtrl = TextEditingController();
  MobileScannerController? _scannerCtrl;
  bool _loading = false;
  bool _handlingScan = false;
  bool _cameraActive = false;
  String? _errorMessage;
  String? _lastScannedCode;

  bool get _supportsNativeCamera =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);

  Color get _modeAccent {
    switch (widget.mode) {
      case QrScanMode.examCard:
        return const Color(0xFF6ED3D6); // Teal untuk Kartu Ujian
      case QrScanMode.proctorCheckIn:
        return const Color(0xFFFFD166); // Amber untuk QR Pengawas
      case QrScanMode.proctorSubmit:
        return const Color(0xFF5CE0A0); // Mint untuk Serah Jawaban
    }
  }

  String get _modeBadge {
    switch (widget.mode) {
      case QrScanMode.examCard:
        return 'LANGKAH 1 • KARTU UJIAN';
      case QrScanMode.proctorCheckIn:
        return 'LANGKAH 2 • QR PENGAWAS';
      case QrScanMode.proctorSubmit:
        return 'SELESAI • SERAH JAWABAN';
    }
  }

  IconData get _modeIcon {
    switch (widget.mode) {
      case QrScanMode.examCard:
        return Icons.badge_rounded;
      case QrScanMode.proctorCheckIn:
        return Icons.qr_code_2_rounded;
      case QrScanMode.proctorSubmit:
        return Icons.verified_rounded;
    }
  }

  @override
  void initState() {
    super.initState();
    if (_supportsNativeCamera) {
      _cameraActive = true;
      _scannerCtrl = MobileScannerController(
        facing: CameraFacing.back,
        detectionSpeed: DetectionSpeed.normal,
        torchEnabled: false,
      );
    }
  }

  @override
  void dispose() {
    _scannerCtrl?.dispose();
    _tokenCtrl.dispose();
    super.dispose();
  }

  String get _title {
    switch (widget.mode) {
      case QrScanMode.examCard:
        return 'Scan Kartu Ujian';
      case QrScanMode.proctorCheckIn:
        return 'Scan QR Pengawas';
      case QrScanMode.proctorSubmit:
        return 'Serah Jawaban (QR)';
    }
  }

  String get _subtitle {
    switch (widget.mode) {
      case QrScanMode.examCard:
        return 'Arahkan kamera ke QR pada kartu ujian milikmu.';
      case QrScanMode.proctorCheckIn:
        return 'Scan QR di HP pengawas untuk masuk ruangan dan izin mulai.';
      case QrScanMode.proctorSubmit:
        return 'Scan QR pengawas untuk memfinalkan jawaban & melepas kunci layar.';
    }
  }

  Future<void> _onBarcodeDetect(BarcodeCapture capture) async {
    if (_loading || _handlingScan) return;
    String? raw;
    for (final b in capture.barcodes) {
      final v = b.rawValue?.trim();
      if (v != null && v.isNotEmpty) {
        raw = v;
        break;
      }
    }
    if (raw == null) return;
    // Hindari spam kode yang sama persis ketika sedang menampilkan error.
    if (raw == _lastScannedCode && _errorMessage != null) return;

    _handlingScan = true;
    _lastScannedCode = raw;
    await _processToken(raw, fromCamera: true);
  }

  Future<void> _processToken(String token, {bool fromCamera = false}) async {
    setState(() {
      _loading = true;
      _errorMessage = null;
    });

    final QrValidationResult result = widget.mode == QrScanMode.examCard
        ? await widget.repository.validateExamCard(token)
        : await widget.repository.validateProctorQr(
            qrToken: token,
            currentStatus: widget.currentStatus,
          );

    if (!mounted) return;
    setState(() => _loading = false);

    if (!result.ok) {
      HapticFeedback.heavyImpact();
      setState(() => _errorMessage = result.message);
      if (fromCamera) {
        Future<void>.delayed(const Duration(milliseconds: 1200), () {
          if (mounted) _handlingScan = false;
        });
      }
      return;
    }

    HapticFeedback.mediumImpact();
    Navigator.of(context).pop<QrValidationResult>(result);
  }

  Widget _buildCameraError(BuildContext context, MobileScannerException error) {
    final isDenied =
        error.errorCode == MobileScannerErrorCode.permissionDenied;
    final msg = isDenied
        ? 'Izin kamera ditolak. Aktifkan izin kamera di Pengaturan HP untuk memindai QR.'
        : 'Kamera tidak dapat dibuka (${error.errorCode.name}).';

    return ColoredBox(
      color: const Color(0xFF0A1D2E),
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(
                Icons.no_photography_rounded,
                size: 52,
                color: AppColors.coralSoft,
              ),
              const SizedBox(height: 12),
              Text(
                msg,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  height: 1.4,
                  color: AppColors.pureWhite,
                ),
              ),
              const SizedBox(height: 14),
              OutlinedButton.icon(
                onPressed: () {
                  setState(() {
                    _errorMessage = null;
                    _lastScannedCode = null;
                    _handlingScan = false;
                  });
                  _scannerCtrl?.start();
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.pastelTurquoise,
                  side: const BorderSide(color: AppColors.pastelTurquoise),
                ),
                icon: const Icon(Icons.refresh_rounded, size: 18),
                label: const Text('Coba Lagi'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildModeBanner() {
    final accent = _modeAccent;
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: accent.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: accent.withValues(alpha: 0.55), width: 1.4),
      ),
      child: Row(
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.22),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(_modeIcon, color: accent, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _modeBadge,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.6,
                    color: accent,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  _subtitle,
                  style: const TextStyle(
                    fontSize: 12.5,
                    height: 1.3,
                    color: AppColors.pureWhite,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildViewfinder() {
    final accent = _modeAccent;
    final borderColor =
        _errorMessage != null ? AppColors.coralRed : accent.withValues(alpha: 0.85);

    if (!_cameraActive || _scannerCtrl == null) {
      return Container(
        width: double.infinity,
        height: 250,
        decoration: BoxDecoration(
          color: const Color(0xFF0A1D2E),
          borderRadius: BorderRadius.circular(26),
          border: Border.all(color: borderColor, width: 2),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              _modeIcon,
              size: 86,
              color: _errorMessage != null ? AppColors.coralSoft : accent,
            ),
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Text(
                'Kamera native aktif di HP Android/iOS.\n$_subtitle',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  height: 1.4,
                  color: accent.withValues(alpha: 0.9),
                ),
              ),
            ),
          ],
        ),
      );
    }

    return Container(
      width: double.infinity,
      height: 330,
      decoration: BoxDecoration(
        color: const Color(0xFF0A1D2E),
        borderRadius: BorderRadius.circular(26),
        border: Border.all(color: borderColor, width: 2.5),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(24),
        child: Stack(
          fit: StackFit.expand,
          children: [
            MobileScanner(
              controller: _scannerCtrl,
              onDetect: _onBarcodeDetect,
              errorBuilder: _buildCameraError,
            ),
            // Bingkai panduan pindai di tengah (berbeda warna sesuai jenis QR)
            Center(
              child: Container(
                width: 196,
                height: 196,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: _errorMessage != null ? AppColors.coralRed : accent,
                    width: 2.8,
                  ),
                ),
              ),
            ),
            if (_loading)
              ColoredBox(
                color: const Color(0x88000000),
                child: Center(
                  child: CircularProgressIndicator(color: accent),
                ),
              ),
            // Label pil ringkas di bagian bawah viewfinder
            Positioned(
              left: 0,
              right: 0,
              bottom: 14,
              child: Center(
                child: Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                  decoration: BoxDecoration(
                    color: const Color(0xCC0A1D2E),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: accent.withValues(alpha: 0.5)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(_modeIcon, size: 15, color: accent),
                      const SizedBox(width: 6),
                      Text(
                        widget.mode == QrScanMode.examCard
                            ? 'Arahkan ke Kartu Ujian'
                            : (widget.mode == QrScanMode.proctorCheckIn
                                ? 'Arahkan ke QR Pengawas'
                                : 'Arahkan ke QR Serah Jawaban'),
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.pureWhite,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openManualSheet(BuildContext context, Widget manualPanel) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.pureWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        return Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(sheetCtx).viewInsets.bottom + 12,
          ),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppColors.borderLight,
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
                manualPanel,
              ],
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isCard = widget.mode == QrScanMode.examCard;

    final manualPanel = Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.pureWhite,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _cameraActive ? 'Input Token Manual / Uji' : 'Uji Validasi QR (Mock)',
            style: const TextStyle(
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color: AppColors.darkNavy,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            _cameraActive
                ? 'Gunakan bila QR rusak/sulit dipindai atau untuk menguji respon server.'
                : 'Tekan salah satu skenario di bawah untuk menguji respon server.',
            style: const TextStyle(
              fontSize: 12,
              color: AppColors.textSecondary,
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _tokenCtrl,
            decoration: InputDecoration(
              hintText: isCard ? 'CARD-VALID' : 'QR-VALID',
            ),
          ),
          const SizedBox(height: 10),
          ElevatedButton(
            onPressed: _loading
                ? null
                : () {
                    if (_cameraActive && Navigator.of(context).canPop()) {
                      Navigator.of(context).pop();
                    }
                    _processToken(
                      _tokenCtrl.text.trim().isEmpty
                          ? (isCard ? 'CARD-VALID' : 'QR-VALID')
                          : _tokenCtrl.text.trim(),
                    );
                  },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.darkNavy,
            ),
            child: _loading
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: AppColors.pureWhite,
                    ),
                  )
                : const Text('Validasi QR'),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: isCard
                ? [
                    _SimChip(
                      label: 'Kartu Valid',
                      onTap: () {
                        if (_cameraActive) Navigator.of(context).pop();
                        _processToken('CARD-VALID');
                      },
                    ),
                    _SimChip(
                      label: 'Kartu Teman',
                      isError: true,
                      onTap: () {
                        if (_cameraActive) Navigator.of(context).pop();
                        _processToken('CARD-OTHER');
                      },
                    ),
                  ]
                : [
                    _SimChip(
                      label: 'QR Valid',
                      onTap: () {
                        if (_cameraActive) Navigator.of(context).pop();
                        _processToken('QR-VALID');
                      },
                    ),
                    _SimChip(
                      label: 'Bukan Ruanganmu',
                      isError: true,
                      onTap: () {
                        if (_cameraActive) Navigator.of(context).pop();
                        _processToken('QR-WRONG-ROOM');
                      },
                    ),
                    _SimChip(
                      label: 'QR Kedaluwarsa',
                      isError: true,
                      onTap: () {
                        if (_cameraActive) Navigator.of(context).pop();
                        _processToken('QR-EXPIRED');
                      },
                    ),
                  ],
          ),
        ],
      ),
    );

    return Scaffold(
      backgroundColor: AppColors.darkNavy,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        foregroundColor: AppColors.pureWhite,
        title: Text(
          _title,
          style: const TextStyle(color: AppColors.pureWhite),
        ),
        iconTheme: const IconThemeData(color: AppColors.pureWhite),
        actions: _cameraActive && _scannerCtrl != null
            ? [
                ValueListenableBuilder<MobileScannerState>(
                  valueListenable: _scannerCtrl!,
                  builder: (context, state, _) {
                    final torchOn = state.torchState == TorchState.on;
                    return IconButton(
                      tooltip: torchOn ? 'Matikan flash' : 'Nyalakan flash',
                      onPressed: state.isInitialized
                          ? () => _scannerCtrl!.toggleTorch()
                          : null,
                      icon: Icon(
                        torchOn
                            ? Icons.flash_on_rounded
                            : Icons.flash_off_rounded,
                        color: torchOn
                            ? const Color(0xFFFFD166)
                            : AppColors.pureWhite,
                      ),
                    );
                  },
                ),
              ]
            : null,
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          child: Column(
            children: [
              _buildModeBanner(),
              _buildViewfinder(),
              if (_errorMessage != null) ...[
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.coralRed.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.coralRed),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        Icons.error_outline_rounded,
                        color: AppColors.coralSoft,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          _errorMessage!,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.pureWhite,
                          ),
                        ),
                      ),
                      if (_cameraActive)
                        TextButton(
                          onPressed: () {
                            setState(() {
                              _errorMessage = null;
                              _lastScannedCode = null;
                              _handlingScan = false;
                            });
                          },
                          child: const Text(
                            'Scan Ulang',
                            style: TextStyle(
                              color: AppColors.pastelTurquoise,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
              const SizedBox(height: 20),
              if (_cameraActive)
                OutlinedButton.icon(
                  onPressed: () => _openManualSheet(context, manualPanel),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.pureWhite,
                    backgroundColor: AppColors.pureWhite.withValues(alpha: 0.08),
                    minimumSize: const Size(double.infinity, 50),
                    side: BorderSide(
                      color: AppColors.pastelTurquoise.withValues(alpha: 0.35),
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  icon: const Icon(
                    Icons.keyboard_rounded,
                    color: AppColors.pastelTurquoise,
                    size: 20,
                  ),
                  label: const Text(
                    'Input manual / uji skenario',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                )
              else
                manualPanel,
            ],
          ),
        ),
      ),
    );
  }
}

class _SimChip extends StatelessWidget {
  const _SimChip({
    required this.label,
    required this.onTap,
    this.isError = false,
  });

  final String label;
  final VoidCallback onTap;
  final bool isError;

  @override
  Widget build(BuildContext context) {
    final color = isError ? AppColors.coralRed : AppColors.deepBlue;
    return ActionChip(
      onPressed: onTap,
      label: Text(
        label,
        style: TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
      backgroundColor: color.withValues(alpha: 0.1),
      side: BorderSide(color: color.withValues(alpha: 0.3)),
    );
  }
}

/// F-059 & F-060: Form Ujian read-only dengan tombol Mulai sesuai jam server.
class ExamFormScreen extends StatefulWidget {
  const ExamFormScreen({
    super.key,
    required this.repository,
    required this.schedule,
    required this.serverNow,
    required this.onStatusChanged,
  });

  final StudentExamRepository repository;
  final ExamScheduleItem? schedule;
  final DateTime serverNow;
  final ValueChanged<StudentExamStatus> onStatusChanged;

  @override
  State<ExamFormScreen> createState() => _ExamFormScreenState();
}

class _ExamFormScreenState extends State<ExamFormScreen> {
  late final ServerClock _clock = ServerClock(serverNow: widget.serverNow);
  Timer? _timer;
  bool _starting = false;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  String _fmtHm(DateTime t) =>
      '${t.hour.toString().padLeft(2, '0')}.${t.minute.toString().padLeft(2, '0')}';

  Future<void> _startExam(ExamScheduleItem schedule) async {
    setState(() => _starting = true);
    final session = await widget.repository.startAttempt(schedule);
    if (!mounted) return;
    setState(() => _starting = false);

    widget.onStatusChanged(StudentExamStatus.working);
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ExamSessionScreen(
          repository: widget.repository,
          session: session,
          onStatusChanged: widget.onStatusChanged,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final student = widget.repository.currentStudent;
    final sch = widget.schedule;
    final now = _clock.now();
    final canStart = sch != null &&
        !now.isBefore(sch.startTime) &&
        now.isBefore(sch.endTime);

    String statusText = 'Tidak ada ujian';
    String buttonLabel = 'Mulai Ujian';
    if (sch != null) {
      if (now.isBefore(sch.startTime)) {
        statusText =
            'Mulai pukul ${_fmtHm(sch.startTime)} – ${_fmtHm(sch.endTime)}';
        buttonLabel = 'Belum Waktunya';
      } else if (!now.isBefore(sch.endTime)) {
        statusText =
            'Waktu ujian sudah berakhir (${_fmtHm(sch.startTime)} – ${_fmtHm(sch.endTime)})';
        buttonLabel = 'Waktu Berakhir';
      } else {
        statusText =
            'Mulai pukul ${_fmtHm(sch.startTime)} • Selesai ${_fmtHm(sch.endTime)}';
        buttonLabel = 'Mulai Ujian';
      }
    }

    final topPad = MediaQuery.paddingOf(context).top;
    final bottomPad = MediaQuery.paddingOf(context).bottom;
    final headerHeight = topPad + 72.0;

    return Scaffold(
      backgroundColor: AppColors.offWhite,
      body: Stack(
        children: [
          const Positioned.fill(child: DashboardSoftBackdrop()),

          // Gelombang header lembut di belakang kartu mapel aktif
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topPad + 146.0,
            child: const HeroHeaderBackdrop(),
          ),

          Positioned.fill(
            child: SingleChildScrollView(
              padding: EdgeInsets.fromLTRB(16, headerHeight + 12.0, 16, 152),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // 1. Kartu Hero Mapel Aktif
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: AppColors.pureWhite,
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: canStart
                            ? AppColors.mutedTeal.withValues(alpha: 0.7)
                            : AppColors.coralSoft.withValues(alpha: 0.6),
                        width: 1.2,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.darkNavy.withValues(alpha: 0.10),
                          blurRadius: 16,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(10),
                              decoration: BoxDecoration(
                                color: canStart
                                    ? AppColors.pastelTurquoise
                                        .withValues(alpha: 0.7)
                                    : AppColors.coralSoft
                                        .withValues(alpha: 0.18),
                                borderRadius: BorderRadius.circular(13),
                              ),
                              child: Icon(
                                Icons.menu_book_rounded,
                                size: 22,
                                color: canStart
                                    ? AppColors.darkNavy
                                    : AppColors.coralRed,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'MATA PELAJARAN AKTIF',
                                    style: TextStyle(
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.mutedTeal,
                                      letterSpacing: 0.7,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    sch?.subjectName ?? 'Tidak ada ujian',
                                    style: const TextStyle(
                                      fontSize: 19,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkNavy,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              decoration: BoxDecoration(
                                color: canStart
                                    ? AppColors.pastelTurquoise
                                    : AppColors.coralSoft
                                        .withValues(alpha: 0.2),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: Text(
                                canStart ? 'Aktif' : 'Menunggu',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: canStart
                                      ? AppColors.darkNavy
                                      : AppColors.coralRed,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: canStart
                                ? AppColors.lightAqua
                                : AppColors.coralSoft.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            children: [
                              Icon(
                                canStart
                                    ? Icons.check_circle_rounded
                                    : Icons.schedule_rounded,
                                size: 17,
                                color: canStart
                                    ? AppColors.deepBlue
                                    : AppColors.coralRed,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  statusText,
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: canStart
                                        ? AppColors.darkNavy
                                        : AppColors.coralRed,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  // 2. Data Peserta (berikon & terstruktur)
                  const Padding(
                    padding: EdgeInsets.only(left: 4, bottom: 8),
                    child: Text(
                      'DATA PESERTA',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: AppColors.deepBlue,
                        letterSpacing: 0.8,
                      ),
                    ),
                  ),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.pureWhite,
                      borderRadius: BorderRadius.circular(18),
                      border: Border.all(
                        color: AppColors.softAqua.withValues(alpha: 0.9),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: AppColors.darkNavy.withValues(alpha: 0.05),
                          blurRadius: 10,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Column(
                      children: [
                        _ReadOnlyRow(
                          icon: Icons.badge_outlined,
                          label: 'NIS',
                          value: student.nis,
                        ),
                        const Divider(
                          height: 1,
                          color: AppColors.borderLight,
                        ),
                        _ReadOnlyRow(
                          icon: Icons.person_outline_rounded,
                          label: 'Nama Lengkap',
                          value: student.name,
                        ),
                        const Divider(
                          height: 1,
                          color: AppColors.borderLight,
                        ),
                        _ReadOnlyRow(
                          icon: Icons.school_outlined,
                          label: 'Kelas',
                          value: student.className,
                        ),
                        const Divider(
                          height: 1,
                          color: AppColors.borderLight,
                        ),
                        _ReadOnlyRow(
                          icon: Icons.meeting_room_outlined,
                          label: 'Ruangan',
                          value: sch != null
                              ? '${sch.roomName} (${sch.roomCode})'
                              : '-',
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Header solid ter-clip
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: ClipRect(
              child: SizedBox(
                height: headerHeight,
                child: Stack(
                  children: [
                    Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: topPad + 146.0,
                      child: const HeroHeaderBackdrop(),
                    ),
                    SafeArea(
                      bottom: false,
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(12, 8, 16, 8),
                        child: Row(
                          children: [
                            IconButton(
                              onPressed: () => Navigator.of(context).pop(),
                              tooltip: 'Kembali',
                              style: IconButton.styleFrom(
                                backgroundColor:
                                    AppColors.pureWhite.withValues(alpha: 0.14),
                                minimumSize: const Size(38, 38),
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                padding: EdgeInsets.zero,
                                shape: const CircleBorder(),
                              ),
                              icon: const Icon(
                                Icons.arrow_back_rounded,
                                color: AppColors.pureWhite,
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 12),
                            const Expanded(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Form Ujian',
                                    style: TextStyle(
                                      fontSize: 17.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.pureWhite,
                                    ),
                                  ),
                                  Text(
                                    'Pastikan data peserta sudah benar',
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: AppColors.pastelTurquoise,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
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

          // Panel tombol Mulai Ujian menempel rapi di bawah
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              width: double.infinity,
              padding: EdgeInsets.fromLTRB(16, 14, 16, bottomPad + 16),
              decoration: BoxDecoration(
                color: AppColors.pureWhite,
                borderRadius: const BorderRadius.vertical(
                  top: Radius.circular(22),
                ),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.darkNavy.withValues(alpha: 0.10),
                    blurRadius: 16,
                    offset: const Offset(0, -4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.lock_outline_rounded,
                        size: 14,
                        color: AppColors.mutedTeal,
                      ),
                      SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          'Screen Pinning, anti-screenshot & anti-copy aktif saat mulai.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: AppColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: (!canStart || _starting)
                          ? null
                          : () => _startExam(sch),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.darkNavy,
                        minimumSize: const Size(double.infinity, 50),
                      ),
                      icon: _starting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.pureWhite,
                              ),
                            )
                          : const Icon(Icons.play_arrow_rounded, size: 22),
                      label: Text(buttonLabel),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReadOnlyRow extends StatelessWidget {
  const _ReadOnlyRow({
    required this.label,
    required this.value,
    this.icon,
  });

  final String label;
  final String value;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(icon, size: 17, color: AppColors.mutedTeal),
            const SizedBox(width: 10),
          ],
          SizedBox(
            width: 106,
            child: Text(
              label,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: AppColors.textSecondary,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w800,
                color: AppColors.darkNavy,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// F-061..F-067 & F-071..F-079: Halaman Mengerjakan Ujian CBT.
/// PENTING: Tidak menampilkan maskot kucing agar siswa fokus penuh.
class ExamSessionScreen extends StatefulWidget {
  const ExamSessionScreen({
    super.key,
    required this.repository,
    required this.session,
    required this.onStatusChanged,
  });

  final StudentExamRepository repository;
  final ExamAttemptSession session;
  final ValueChanged<StudentExamStatus> onStatusChanged;

  @override
  State<ExamSessionScreen> createState() => _ExamSessionScreenState();
}

class _ExamSessionScreenState extends State<ExamSessionScreen>
    with WidgetsBindingObserver {
  late final ServerClock _clock = ServerClock(
    serverNow: widget.session.serverNow,
  );
  Timer? _countdownTimer;
  Timer? _heartbeatTimer;

  int _currentIndex = 0;
  final Map<String, String> _answers = <String, String>{};
  final Set<String> _doubtful = <String>{};
  AnswerSaveStatus _saveStatus = AnswerSaveStatus.synced;

  Duration _remaining = Duration.zero;
  int _violationCount = 0;
  bool _lockLostOverlay = false;
  Timer? _pinningWatchTimer;
  RealtimeChannel? _attemptChannel;
  late DateTime _endTimeServer;
  int _lastExtraMinutes = 0;
  bool _flushingQueues = false;
  late final FaceProctorController _faceProctor;
  bool _awaitingPinning = false;
  bool _isPinningPromptTransition = false;
  DateTime? _lastPinningPromptAt;
  DateTime? _leftAppAt;
  double _questionZoom = AppSettings.instance.largeExamText ? 1.2 : 1.0;

  bool get _isAndroidNative =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;

  void _changeZoom(double delta) {
    setState(() {
      _questionZoom = (_questionZoom + delta).clamp(0.85, 1.60);
    });
  }

  void _openImagePreview(String imageUrl) {
    showDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        backgroundColor: AppColors.pureWhite,
        insetPadding: const EdgeInsets.all(16),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 8, 4),
              child: Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Pratinjau Gambar',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.of(dialogCtx).pop(),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
            ),
            SizedBox(
              height: 300,
              width: double.infinity,
              child: InteractiveViewer(
                minScale: 1,
                maxScale: 4,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: _ExamMediaView(url: imageUrl, height: 260),
                ),
              ),
            ),
            const Padding(
              padding: EdgeInsets.only(bottom: 12),
              child: Text(
                'Cubit atau geser gambar untuk memperbesar',
                style: TextStyle(
                  fontSize: 11.5,
                  color: AppColors.textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _violationCount = widget.session.initialViolationCount;
    _endTimeServer = widget.session.endTimeServer;
    _remaining = _clock.remainingUntil(_endTimeServer);
    _faceProctor = FaceProctorController();
    _faceProctor.start();
    _activateProtection();
    _subscribeRealtimeAttempt();
    _flushOfflineQueues();

    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      final rem = _clock.remainingUntil(_endTimeServer);
      if (!mounted) return;
      setState(() => _remaining = rem);
      if (rem == Duration.zero) {
        _handleTimeExpired();
      }
    });

    // F-065 Heartbeat berkala (~60 detik) sekaligus kirim ulang antrean offline
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      widget.repository.sendHeartbeat(widget.session.attemptId);
      _flushOfflineQueues();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _countdownTimer?.cancel();
    _heartbeatTimer?.cancel();
    _pinningWatchTimer?.cancel();
    _attemptChannel?.unsubscribe();
    _faceProctor.dispose();
    ExamSecurityService.instance.stopViolationAlarm();
    super.dispose();
  }

  /// Dengarkan perubahan realtime pada baris `pengerjaan` (tambah waktu / kunci).
  void _subscribeRealtimeAttempt() {
    final repo = widget.repository;
    if (repo is! SupabaseStudentExamRepository) return;
    _attemptChannel = repo.subscribeAttempt(
      attemptId: widget.session.attemptId,
      onChanged: (row) {
        if (!mounted) return;

        // 1. Tambah waktu dari admin
        final extraMin = (row['tambahan_menit'] as num?)?.toInt() ?? 0;
        if (extraMin > _lastExtraMinutes) {
          final delta = extraMin - _lastExtraMinutes;
          _lastExtraMinutes = extraMin;
          setState(() {
            _endTimeServer = _endTimeServer.add(Duration(minutes: delta));
            _remaining = _clock.remainingUntil(_endTimeServer);
          });
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('+$delta menit ditambahkan oleh pengawas/admin.'),
              backgroundColor: AppColors.deepBlue,
              behavior: SnackBarBehavior.floating,
            ),
          );
        }

        // 2. Penguncian jarak jauh oleh server/admin
        final remoteStatus = (row['status'] as String?) ?? '';
        if (remoteStatus == 'terkunci') {
          _openLockedScreen(
            violationCount:
                (row['jumlah_pelanggaran'] as num?)?.toInt() ?? _violationCount,
            violationLimit: widget.session.violationLimit,
          );
        }
      },
    );
  }

  Future<void> _openLockedScreen({
    required int violationCount,
    required int violationLimit,
  }) async {
    await ExamLocalStore.instance.saveLockState({
      'attempt_id': widget.session.attemptId,
      'subject_name': widget.session.schedule.subjectName,
      'violation_count': violationCount,
      'violation_limit': violationLimit,
    });
    widget.onStatusChanged(StudentExamStatus.locked);
    if (!mounted) return;
    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ExamLockedScreen(
          subjectName: widget.session.schedule.subjectName,
          violationCount: violationCount,
          violationLimit: violationLimit,
          attemptId: widget.session.attemptId,
          repository: widget.repository,
          onUnlocked: () {
            widget.onStatusChanged(StudentExamStatus.idle);
            Navigator.of(context).pop();
          },
        ),
      ),
    );
  }

  /// Kirim ulang antrean jawaban & pelanggaran offline ketika koneksi kembali.
  Future<void> _flushOfflineQueues() async {
    if (_flushingQueues) return;
    _flushingQueues = true;
    try {
      // 1. Flush jawaban yang belum tersinkronisasi
      final pendingAnswers = await ExamLocalStore.instance
          .loadPendingAnswers(widget.session.attemptId);
      if (pendingAnswers.isNotEmpty) {
        var allAnswersOk = true;
        for (final entry in pendingAnswers.entries) {
          final data = entry.value;
          if (data is! Map) continue;
          final optionId = data['option_id'] as String?;
          final doubtful = (data['doubtful'] as bool?) ?? false;
          final ok = await widget.repository.upsertAnswer(
            attemptId: widget.session.attemptId,
            questionId: entry.key,
            optionId: optionId,
            doubtful: doubtful,
          );
          if (!ok) allAnswersOk = false;
        }
        if (allAnswersOk) {
          await ExamLocalStore.instance
              .clearPendingAnswers(widget.session.attemptId);
          if (mounted) {
            setState(() => _saveStatus = AnswerSaveStatus.synced);
          }
        }
      }

      // 2. Flush pelanggaran yang tertunda
      final pendingViolations = await ExamLocalStore.instance
          .loadPendingViolations(widget.session.attemptId);
      if (pendingViolations.isNotEmpty) {
        var allViolationsOk = true;
        for (final v in pendingViolations) {
          try {
            await widget.repository.reportViolation(
              attemptId: widget.session.attemptId,
              kind: (v['kind'] as String?) ?? 'background',
              durationOutsideMs:
                  (v['duration_outside_ms'] as num?)?.toInt() ?? 0,
            );
          } catch (_) {
            allViolationsOk = false;
          }
        }
        if (allViolationsOk) {
          await ExamLocalStore.instance
              .clearPendingViolations(widget.session.attemptId);
        }
      }
    } finally {
      _flushingQueues = false;
    }
  }

  void _startPinningWatch() {
    if (!_isAndroidNative) return;
    _pinningWatchTimer?.cancel();
    _pinningWatchTimer =
        Timer.periodic(const Duration(milliseconds: 500), (timer) async {
      if (!mounted || !_awaitingPinning) {
        timer.cancel();
        return;
      }
      final isPinned = await ExamSecurityService.instance.isInLockTaskMode();
      if (isPinned && mounted) {
        timer.cancel();
        setState(() {
          _awaitingPinning = false;
          _isPinningPromptTransition = false;
        });
      }
    });
  }

  Future<void> _activateProtection({bool promptPinning = true}) async {
    await ExamSecurityService.instance.enableExamProtection();
    if (!_isAndroidNative) {
      if (mounted) setState(() => _awaitingPinning = false);
      return;
    }

    final isPinned = await ExamSecurityService.instance.isInLockTaskMode();
    if (!mounted) return;
    if (isPinned) {
      _pinningWatchTimer?.cancel();
      setState(() {
        _awaitingPinning = false;
        _isPinningPromptTransition = false;
      });
      return;
    }

    setState(() => _awaitingPinning = true);
    _startPinningWatch();
    if (promptPinning) {
      await _promptScreenPinning();
    }
  }

  Future<void> _promptScreenPinning() async {
    if (!_isAndroidNative) return;
    final now = DateTime.now();
    // Hindari spam dialog sistem berturut-turut dalam rentang sangat pendek.
    if (_lastPinningPromptAt != null &&
        now.difference(_lastPinningPromptAt!).inMilliseconds < 1500) {
      return;
    }
    _lastPinningPromptAt = now;
    _isPinningPromptTransition = true;
    await ExamSecurityService.instance.startScreenPinning();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive) {
      _faceProctor.pause();
      _leftAppAt ??= DateTime.now();
    } else if (state == AppLifecycleState.resumed) {
      _faceProctor.resume();
      final leftAt = _leftAppAt;
      _leftAppAt = null;
      _handleAppResumed(leftAt);
    }
  }

  Future<void> _handleAppResumed(DateTime? leftAt) async {
    // Jika masih dalam tahap wajib menyalakan Screen Pinning ("Mengerti" vs "Lain kali")
    if (_awaitingPinning || _isPinningPromptTransition) {
      final isPinned = await ExamSecurityService.instance.isInLockTaskMode();
      if (!mounted) return;
      if (isPinned) {
        setState(() {
          _awaitingPinning = false;
          _isPinningPromptTransition = false;
        });
      } else {
        setState(() => _awaitingPinning = true);
        // Jika siswa menekan "Lain kali", tunggu sebentar lalu munculkan kembali dialog pinning
        await Future<void>.delayed(const Duration(milliseconds: 600));
        if (!mounted || !_awaitingPinning) return;
        final stillUnpinned =
            !(await ExamSecurityService.instance.isInLockTaskMode());
        if (stillUnpinned && mounted) {
          await _promptScreenPinning();
        }
      }
      return;
    }

    if (leftAt != null) {
      final durationMs = DateTime.now().difference(leftAt).inMilliseconds;
      if (durationMs > 800) {
        await _classifyAndRecordViolation(durationMs);
      }
    }
    _flushOfflineQueues();
  }

  Future<void> _classifyAndRecordViolation(int durationMs) async {
    final isMultiWindow =
        await ExamSecurityService.instance.isInMultiWindowMode();
    final isPinned = await ExamSecurityService.instance.isInLockTaskMode();

    final kind = isMultiWindow
        ? 'split_screen'
        : (!isPinned ? 'pinning_dilepas' : 'background');

    await _recordViolation(kind: kind, durationOutsideMs: durationMs);
  }

  Future<void> _recordViolation({
    required String kind,
    required int durationOutsideMs,
  }) async {
    // F-076: Alarm getar + sirene keras pada volume maksimal terkunci
    HapticFeedback.heavyImpact();
    await ExamSecurityService.instance.startViolationAlarm();

    // Opsi 1: Ambil 1 foto bukti lokal dari kamera depan saat pelanggaran terjadi
    final evidencePath = await _faceProctor.captureViolationSnapshot();

    final payload = {
      'kind': kind,
      'subject_name': widget.session.schedule.subjectName,
      'duration_outside_ms': durationOutsideMs,
      'occurred_at': _clock.now().toIso8601String(),
      if (evidencePath != null) 'evidence_path': evidencePath,
    };
    await ExamLocalStore.instance.queueViolation(
      attemptId: widget.session.attemptId,
      payload: payload,
    );
    await ExamLocalStore.instance.recordViolationHistory(payload);

    final result = await widget.repository.reportViolation(
      attemptId: widget.session.attemptId,
      kind: kind,
      durationOutsideMs: durationOutsideMs,
    );
    if (!mounted) return;

    setState(() {
      _violationCount = result.violationCount;
      _lockLostOverlay = !result.isLocked;
    });

    if (result.isLocked) {
      // F-079: Kunci permanen di server & penyimpanan lokal
      await _openLockedScreen(
        violationCount: result.violationCount,
        violationLimit: result.violationLimit,
      );
    }
  }

  Future<void> _selectOption(ExamQuestion q, String optionId) async {
    setState(() {
      _answers[q.id] = optionId;
      _saveStatus = AnswerSaveStatus.localOnly; // Kuning: tersimpan di HP
    });

    await ExamLocalStore.instance.saveAnswer(
      attemptId: widget.session.attemptId,
      questionId: q.id,
      optionId: optionId,
      doubtful: _doubtful.contains(q.id),
      synced: false,
    );

    final ok = await widget.repository.upsertAnswer(
      attemptId: widget.session.attemptId,
      questionId: q.id,
      optionId: optionId,
      doubtful: _doubtful.contains(q.id),
    );
    if (!mounted) return;

    if (ok) {
      await ExamLocalStore.instance.saveAnswer(
        attemptId: widget.session.attemptId,
        questionId: q.id,
        optionId: optionId,
        doubtful: _doubtful.contains(q.id),
        synced: true,
      );
      setState(() => _saveStatus = AnswerSaveStatus.synced); // Hijau
      _flushOfflineQueues();
    } else {
      setState(() => _saveStatus = AnswerSaveStatus.failed); // Merah
    }
  }

  void _toggleDoubtful(ExamQuestion q) {
    setState(() {
      if (_doubtful.contains(q.id)) {
        _doubtful.remove(q.id);
      } else {
        _doubtful.add(q.id);
      }
    });
  }

  Future<void> _confirmSubmit() async {
    final total = widget.session.questions.length;
    final unanswered = total - _answers.length;
    final doubtfulCount = _doubtful.length;

    // Validasi manual: wajib jawab semua soal & tidak ada yang masih ragu-ragu.
    // (Saat waktu habis, _handleTimeExpired tetap otomatis mengumpulkan semua jawaban.)
    if (unanswered > 0 || doubtfulCount > 0) {
      final parts = <String>[];
      if (unanswered > 0) parts.add('$unanswered soal belum dijawab');
      if (doubtfulCount > 0) {
        parts.add('$doubtfulCount soal masih ditandai ragu-ragu');
      }
      final openGrid = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          backgroundColor: AppColors.pureWhite,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20),
          ),
          title: const Row(
            children: [
              Icon(
                Icons.warning_amber_rounded,
                color: AppColors.coralRed,
                size: 24,
              ),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Belum Bisa Dikumpulkan',
                  style: TextStyle(
                    fontSize: 17,
                    fontWeight: FontWeight.w800,
                    color: AppColors.darkNavy,
                  ),
                ),
              ),
            ],
          ),
          content: Text(
            'Masih ada ${parts.join(' dan ')}.\n\n'
            'Pastikan semua soal sudah dijawab dan tanda ragu-ragu dilepas sebelum mengumpulkan.',
            style: const TextStyle(color: AppColors.textSecondary, height: 1.45),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Kembali'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(context).pop(true),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.darkNavy,
                minimumSize: const Size(136, 42),
              ),
              child: const Text('Lihat Daftar Soal'),
            ),
          ],
        ),
      );
      if (openGrid == true && mounted) {
        _showQuestionGridSheet();
      }
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AppColors.pureWhite,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text(
          'Kumpulkan Ujian?',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            color: AppColors.darkNavy,
          ),
        ),
        content: const Text(
          'Semua soal sudah dijawab dan tidak ada yang ragu-ragu.\n\n'
          'Apakah kamu yakin ingin mengumpulkan ujian sekarang?',
          style: TextStyle(color: AppColors.textSecondary, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Batal'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.darkNavy,
              minimumSize: const Size(120, 44),
            ),
            child: const Text('Ya, Kumpulkan'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;
    _countdownTimer?.cancel();
    _heartbeatTimer?.cancel();
    await widget.repository.requestFinish(widget.session.attemptId);
    widget.onStatusChanged(StudentExamStatus.waitingScan);
    if (!mounted) return;

    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ExamWaitingScreen(
          repository: widget.repository,
          session: widget.session,
          autoFinalized: false,
          onStatusChanged: widget.onStatusChanged,
        ),
      ),
    );
  }

  Future<void> _handleTimeExpired() async {
    _countdownTimer?.cancel();
    _heartbeatTimer?.cancel();
    await widget.repository.autoFinalizeTimeout(widget.session.attemptId);
    await ExamSecurityService.instance.stopScreenPinning();
    await ExamSecurityService.instance.disableExamProtection();
    widget.onStatusChanged(StudentExamStatus.finished);
    if (!mounted) return;

    await Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        builder: (_) => ExamWaitingScreen(
          repository: widget.repository,
          session: widget.session,
          autoFinalized: true,
          onStatusChanged: widget.onStatusChanged,
        ),
      ),
    );
  }

  String _formatDuration(Duration d) {
    final h = d.inHours.toString().padLeft(2, '0');
    final m = (d.inMinutes % 60).toString().padLeft(2, '0');
    final s = (d.inSeconds % 60).toString().padLeft(2, '0');
    return '$h:$m:$s';
  }

  Color get _saveColor {
    switch (_saveStatus) {
      case AnswerSaveStatus.synced:
        return const Color(0xFF16A34A); // Hijau: server
      case AnswerSaveStatus.localOnly:
        return const Color(0xFFEAB308); // Kuning: lokal
      case AnswerSaveStatus.failed:
        return AppColors.coralRed; // Merah: gagal
    }
  }

  String get _saveLabel {
    switch (_saveStatus) {
      case AnswerSaveStatus.synced:
        return 'Tersimpan';
      case AnswerSaveStatus.localOnly:
        return 'Di HP';
      case AnswerSaveStatus.failed:
        return 'Gagal';
    }
  }

  Future<void> _showQuestionGridSheet() {
    final total = widget.session.questions.length;

    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.offWhite,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (sheetCtx) {
        return SafeArea(
          top: false,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(sheetCtx).height * 0.72,
            ),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 44,
                    height: 4,
                    decoration: BoxDecoration(
                      color: AppColors.softAqua,
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      const Expanded(
                        child: Text(
                          'Daftar Nomor Soal',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w800,
                            color: AppColors.darkNavy,
                          ),
                        ),
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(sheetCtx).pop(),
                        icon: const Icon(
                          Icons.close_rounded,
                          color: AppColors.darkNavy,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Flexible(
                    child: GridView.builder(
                      shrinkWrap: true,
                      itemCount: total,
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 5,
                        mainAxisSpacing: 10,
                        crossAxisSpacing: 10,
                        childAspectRatio: 1.15,
                      ),
                      itemBuilder: (context, i) {
                        final item = widget.session.questions[i];
                        final answered = _answers.containsKey(item.id);
                        final doubtful = _doubtful.contains(item.id);
                        final active = i == _currentIndex;

                        Color bg = AppColors.pureWhite;
                        Color fg = AppColors.darkNavy;
                        if (doubtful) {
                          bg = const Color(0xFFF59E0B);
                          fg = AppColors.pureWhite;
                        } else if (answered) {
                          bg = AppColors.deepBlue;
                          fg = AppColors.pureWhite;
                        }

                        return InkWell(
                          onTap: () {
                            setState(() => _currentIndex = i);
                            Navigator.of(sheetCtx).pop();
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: bg,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: active
                                    ? AppColors.coralRed
                                    : AppColors.borderLight,
                                width: active ? 2.2 : 1,
                              ),
                            ),
                            child: Text(
                              '${item.number}',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: fg,
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 12),
                  const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _LegendDot(
                        color: AppColors.deepBlue,
                        label: 'Dijawab',
                      ),
                      SizedBox(width: 14),
                      _LegendDot(
                        color: Color(0xFFF59E0B),
                        label: 'Ragu-ragu',
                      ),
                      SizedBox(width: 14),
                      _LegendDot(
                        color: AppColors.coralRed,
                        label: 'Aktif',
                        outlined: true,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final q = widget.session.questions[_currentIndex];
    final selectedOpt = _answers[q.id];
    final isDoubt = _doubtful.contains(q.id);

    return PopScope(
      canPop: false,
      child: SelectionContainer.disabled(
        child: Scaffold(
          backgroundColor: AppColors.offWhite,
          body: Stack(
            children: [
            SafeArea(
              child: Column(
                children: [
                  // Header soal: mapel, timer jam server, indikator simpan 3 warna
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 12,
                    ),
                    color: AppColors.darkNavy,
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.session.schedule.subjectName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.pureWhite,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Row(
                                children: [
                                  Container(
                                    width: 9,
                                    height: 9,
                                    decoration: BoxDecoration(
                                      color: _saveColor,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    '$_saveLabel • Pelanggaran $_violationCount/${widget.session.violationLimit}',
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      color: AppColors.pastelTurquoise,
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 6,
                          ),
                          decoration: BoxDecoration(
                            color: _remaining.inMinutes < 5
                                ? AppColors.coralRed
                                : AppColors.deepBlue,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            _formatDuration(_remaining),
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              color: AppColors.pureWhite,
                              fontFeatures: [FontFeature.tabularFigures()],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Bar ringkas nomor soal + tombol Daftar Soal (cocok untuk ratusan soal)
                  Container(
                    color: AppColors.pureWhite,
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                    child: Column(
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Soal ${_currentIndex + 1} dari ${widget.session.questions.length}',
                                    style: const TextStyle(
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.darkNavy,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(99),
                                    child: LinearProgressIndicator(
                                      value: widget.session.questions.isEmpty
                                          ? 0
                                          : _answers.length /
                                              widget.session.questions.length,
                                      minHeight: 5,
                                      backgroundColor: AppColors.lightAqua,
                                      color: AppColors.deepBlue,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 14),
                            Material(
                              color: AppColors.darkNavy,
                              borderRadius: BorderRadius.circular(12),
                              child: InkWell(
                                borderRadius: BorderRadius.circular(12),
                                onTap: _showQuestionGridSheet,
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 8,
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.grid_view_rounded,
                                        size: 16,
                                        color: AppColors.pureWhite,
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        '${_answers.length}/${widget.session.questions.length}',
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w800,
                                          color: AppColors.pureWhite,
                                          fontFeatures: [
                                            FontFeature.tabularFigures(),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Divider(
                    height: 1,
                    thickness: 1,
                    color: AppColors.borderLight,
                  ),

                  // Isi soal & opsi
                  Expanded(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(18),
                            decoration: BoxDecoration(
                              color: AppColors.pureWhite,
                              borderRadius: BorderRadius.circular(18),
                              border: Border.all(color: AppColors.borderLight),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        'Soal No. ${q.number}',
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.mutedTeal,
                                        ),
                                      ),
                                    ),
                                    // Kontrol Zoom khusus area soal (A- / % / A+)
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 4,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppColors.offWhite,
                                        borderRadius: BorderRadius.circular(999),
                                        border: Border.all(
                                          color: AppColors.softAqua,
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          _ZoomIconBtn(
                                            icon: Icons.remove_rounded,
                                            tooltip: 'Perkecil soal',
                                            onTap: _questionZoom > 0.86
                                                ? () => _changeZoom(-0.15)
                                                : null,
                                          ),
                                          Padding(
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 6,
                                            ),
                                            child: Text(
                                              '${(_questionZoom * 100).round()}%',
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w800,
                                                color: AppColors.darkNavy,
                                                fontFeatures: [
                                                  FontFeature.tabularFigures(),
                                                ],
                                              ),
                                            ),
                                          ),
                                          _ZoomIconBtn(
                                            icon: Icons.add_rounded,
                                            tooltip: 'Perbesar soal',
                                            onTap: _questionZoom < 1.59
                                                ? () => _changeZoom(0.15)
                                                : null,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  q.text,
                                  style: TextStyle(
                                    fontSize: 15.5 * _questionZoom,
                                    height: 1.5,
                                    fontWeight: FontWeight.w600,
                                    color: AppColors.darkNavy,
                                  ),
                                ),
                                if (q.imageUrl != null &&
                                    q.imageUrl!.isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  GestureDetector(
                                    onTap: () => _openImagePreview(q.imageUrl!),
                                    child: Container(
                                      width: double.infinity,
                                      padding: const EdgeInsets.all(10),
                                      decoration: BoxDecoration(
                                        color: AppColors.offWhite,
                                        borderRadius: BorderRadius.circular(14),
                                        border: Border.all(
                                          color: AppColors.softAqua,
                                        ),
                                      ),
                                      child: Column(
                                        children: [
                                          _ExamMediaView(
                                            url: q.imageUrl!,
                                            height: 150 * _questionZoom,
                                          ),
                                          const SizedBox(height: 6),
                                          const Row(
                                            mainAxisAlignment:
                                                MainAxisAlignment.center,
                                            children: [
                                              Icon(
                                                Icons.zoom_in_rounded,
                                                size: 14,
                                                color: AppColors.mutedTeal,
                                              ),
                                              SizedBox(width: 4),
                                              Text(
                                                'Ketuk gambar untuk memperbesar',
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  color:
                                                      AppColors.textSecondary,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(height: 14),
                          for (final opt in q.options)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Material(
                                color: selectedOpt == opt.id
                                    ? AppColors.pastelTurquoise
                                    : AppColors.pureWhite,
                                borderRadius: BorderRadius.circular(14),
                                child: InkWell(
                                  onTap: () => _selectOption(q, opt.id),
                                  borderRadius: BorderRadius.circular(14),
                                  child: Container(
                                    padding: const EdgeInsets.all(14),
                                    decoration: BoxDecoration(
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: selectedOpt == opt.id
                                            ? AppColors.deepBlue
                                            : AppColors.borderLight,
                                        width:
                                            selectedOpt == opt.id ? 1.8 : 1,
                                      ),
                                    ),
                                    child: Row(
                                      children: [
                                        Container(
                                          width: 30,
                                          height: 30,
                                          alignment: Alignment.center,
                                          decoration: BoxDecoration(
                                            color: selectedOpt == opt.id
                                                ? AppColors.darkNavy
                                                : AppColors.offWhite,
                                            shape: BoxShape.circle,
                                          ),
                                          child: Text(
                                            opt.label,
                                            style: TextStyle(
                                              fontSize: 13,
                                              fontWeight: FontWeight.w800,
                                              color: selectedOpt == opt.id
                                                  ? AppColors.pureWhite
                                                  : AppColors.darkNavy,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 12),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              if (opt.imageUrl != null &&
                                                  opt.imageUrl!.isNotEmpty) ...[
                                                _ExamMediaView(
                                                  url: opt.imageUrl!,
                                                  height: 68 * _questionZoom,
                                                ),
                                                const SizedBox(height: 6),
                                              ],
                                              Text(
                                                opt.text,
                                                style: TextStyle(
                                                  fontSize: 14 * _questionZoom,
                                                  fontWeight: FontWeight.w600,
                                                  color: AppColors.darkNavy,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ),

                  // Bar tombol bawah: Sebelumnya, Ragu-ragu, Selanjutnya / Kumpulkan
                  Container(
                    padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                    decoration: const BoxDecoration(
                      color: AppColors.pureWhite,
                      border: Border(
                        top: BorderSide(color: AppColors.borderLight),
                      ),
                    ),
                    child: Row(
                      children: [
                        IconButton.outlined(
                          onPressed: _currentIndex > 0
                              ? () => setState(() => _currentIndex--)
                              : null,
                          icon: const Icon(Icons.chevron_left_rounded),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => _toggleDoubtful(q),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: isDoubt
                                  ? const Color(0xFFB45309)
                                  : AppColors.deepBlue,
                              backgroundColor: isDoubt
                                  ? const Color(0xFFFEF3C7)
                                  : null,
                              minimumSize: const Size(0, 44),
                            ),
                            child: Text(isDoubt ? 'Ragu ✓' : 'Ragu-ragu'),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: ElevatedButton(
                            onPressed:
                                _currentIndex < widget.session.questions.length - 1
                                    ? () => setState(() => _currentIndex++)
                                    : _confirmSubmit,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: _currentIndex <
                                      widget.session.questions.length - 1
                                  ? AppColors.darkNavy
                                  : AppColors.coralRed,
                              minimumSize: const Size(0, 44),
                            ),
                            child: Text(
                              _currentIndex <
                                      widget.session.questions.length - 1
                                  ? 'Lanjut'
                                  : 'Kumpulkan',
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // Opsi 3: Preview kamera depan mini (bisa digeser, mode efek jera)
            if (!_awaitingPinning && !_lockLostOverlay)
              FaceProctorMiniPreview(controller: _faceProctor),

            // Wajib Screen Pinning: siswa tidak dapat melihat/mengerjakan soal sebelum menekan "Mengerti"
            if (_awaitingPinning && !_lockLostOverlay)
              Positioned.fill(
                child: Container(
                  color: AppColors.darkNavy,
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 78,
                        height: 78,
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFD166).withValues(alpha: 0.16),
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: const Color(0xFFFFD166),
                            width: 2,
                          ),
                        ),
                        child: const Icon(
                          Icons.lock_rounded,
                          color: Color(0xFFFFD166),
                          size: 40,
                        ),
                      ),
                      const SizedBox(height: 18),
                      const Text(
                        'Kunci Layar Wajib Diaktifkan',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 21,
                          fontWeight: FontWeight.w800,
                          color: AppColors.pureWhite,
                        ),
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Pada dialog Screen Pinning yang muncul, tekan "Mengerti" (bukan "Lain kali").\n\nSoal ujian disembunyikan dan tidak dapat dikerjakan sampai layar benar-benar terkunci.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 13.5,
                          height: 1.5,
                          color: AppColors.pastelTurquoise,
                        ),
                      ),
                      const SizedBox(height: 26),
                      ElevatedButton.icon(
                        onPressed: () async {
                          _lastPinningPromptAt = null;
                          await _activateProtection(promptPinning: true);
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFFFD166),
                          foregroundColor: AppColors.darkNavy,
                          minimumSize: const Size(double.infinity, 50),
                        ),
                        icon: const Icon(Icons.push_pin_rounded),
                        label: const Text(
                          'Sematkan Layar Sekarang',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                      ),
                    ],
                  ),
                ),
              ),

            // F-078: Sembunyikan soal sampai kunci layar aktif kembali
            if (_lockLostOverlay)
              Positioned.fill(
                child: Container(
                  color: AppColors.darkNavy,
                  padding: const EdgeInsets.all(28),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(
                        Icons.warning_amber_rounded,
                        color: AppColors.coralSoft,
                        size: 64,
                      ),
                      const SizedBox(height: 16),
                      const Text(
                        'Peringatan Pelanggaran',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: AppColors.pureWhite,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        'Pelanggaran ke-$_violationCount dari ${widget.session.violationLimit}.\n'
                        'Soal disembunyikan sampai kamu mengaktifkan kunci layar kembali. Waktu ujian tetap berjalan.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontSize: 14,
                          height: 1.5,
                          color: AppColors.pastelTurquoise,
                        ),
                      ),
                      const SizedBox(height: 24),
                      ElevatedButton(
                        onPressed: () async {
                          await ExamSecurityService.instance
                              .stopViolationAlarm();
                          _lastPinningPromptAt = null;
                          await _activateProtection(promptPinning: true);
                          if (!mounted) return;
                          final isPinned = !_isAndroidNative ||
                              await ExamSecurityService.instance
                                  .isInLockTaskMode();
                          if (mounted) {
                            setState(() {
                              _lockLostOverlay = false;
                              _awaitingPinning = !isPinned;
                            });
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.coralRed,
                        ),
                        child: const Text('Aktifkan kunci kembali'),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
        ),
      ),
    );
  }
}

/// F-067..F-070: Halaman Menunggu Scan Serah Jawaban, Waktu Habis, atau Istirahat.
class ExamWaitingScreen extends StatefulWidget {
  const ExamWaitingScreen({
    super.key,
    required this.repository,
    required this.session,
    required this.autoFinalized,
    required this.onStatusChanged,
  });

  final StudentExamRepository repository;
  final ExamAttemptSession session;
  final bool autoFinalized;
  final ValueChanged<StudentExamStatus> onStatusChanged;

  @override
  State<ExamWaitingScreen> createState() => _ExamWaitingScreenState();
}

class _ExamWaitingScreenState extends State<ExamWaitingScreen> {
  bool _submitted = false;

  Future<void> _scanToFinish() async {
    final result = await Navigator.of(context).push<QrValidationResult>(
      MaterialPageRoute<QrValidationResult>(
        builder: (_) => ExamQrScanScreen(
          mode: QrScanMode.proctorSubmit,
          repository: widget.repository,
          currentStatus: StudentExamStatus.waitingScan,
        ),
      ),
    );
    if (result == null || !result.ok || !mounted) return;

    await ExamSecurityService.instance.stopScreenPinning();
    await ExamSecurityService.instance.disableExamProtection();
    widget.onStatusChanged(StudentExamStatus.finished);
    setState(() => _submitted = true);
  }

  @override
  Widget build(BuildContext context) {
    final isAutoTimeout = widget.autoFinalized;
    final done = _submitted || isAutoTimeout;

    return PopScope(
      canPop: done,
      child: Scaffold(
        backgroundColor: AppColors.offWhite,
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: AppColors.pureWhite,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: done
                            ? AppColors.pastelTurquoise
                            : AppColors.coralSoft.withValues(alpha: 0.16),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        done
                            ? Icons.task_alt_rounded
                            : Icons.qr_code_scanner_rounded,
                        size: 42,
                        color: done ? AppColors.darkNavy : AppColors.coralRed,
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      isAutoTimeout
                          ? 'Waktu Ujian Berakhir'
                          : (_submitted
                              ? 'Jawaban Berhasil Diserahkan'
                              : 'Menunggu Scan Pengawas'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: AppColors.darkNavy,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      isAutoTimeout
                          ? 'Waktu ujian telah berakhir. Jawabanmu sudah tersimpan. Datangi admin untuk menyampaikan alasan kamu belum menyerahkan jawaban.'
                          : (_submitted
                              ? (widget.session.hasNextSubjectToday
                                  ? 'Kunci layar dilepas. Kamu bebas istirahat sebelum mapel berikutnya: ${widget.session.nextSubjectName}.'
                                  : 'Tidak ada ujian lagi hari ini.')
                              : 'Jawaban sudah dibekukan dan waktu berhenti. Kunci layar tetap aktif, namun keluar aplikasi tidak dihitung pelanggaran.'),
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 13.5,
                        height: 1.45,
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 22),
                    if (!done)
                      ElevatedButton.icon(
                        onPressed: _scanToFinish,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.darkNavy,
                        ),
                        icon: const Icon(Icons.qr_code_scanner_rounded),
                        label: const Text('Scan untuk menyelesaikan Ujian'),
                      )
                    else
                      ElevatedButton(
                        onPressed: () => Navigator.of(context).pop(),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.deepBlue,
                        ),
                        child: const Text('Kembali ke Beranda'),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// F-079: Halaman Terkunci Permanen (pelanggaran mencapai batas).
/// Tanpa maskot kucing agar siswa segera menemui pengawas.
class ExamLockedScreen extends StatefulWidget {
  const ExamLockedScreen({
    super.key,
    required this.subjectName,
    required this.violationCount,
    required this.violationLimit,
    required this.onUnlocked,
    this.attemptId,
    this.repository,
  });

  final String subjectName;
  final int violationCount;
  final int violationLimit;
  final VoidCallback onUnlocked;
  final String? attemptId;
  final StudentExamRepository? repository;

  @override
  State<ExamLockedScreen> createState() => _ExamLockedScreenState();
}

class _ExamLockedScreenState extends State<ExamLockedScreen> {
  RealtimeChannel? _channel;
  bool _unlocked = false;

  @override
  void initState() {
    super.initState();
    final repo = widget.repository;
    final id = widget.attemptId;
    if (repo is SupabaseStudentExamRepository && id != null && id.isNotEmpty) {
      _channel = repo.subscribeAttempt(
        attemptId: id,
        onChanged: (row) async {
          if (_unlocked || !mounted) return;
          final status = (row['status'] as String?) ?? '';
          if (status == 'mengerjakan' ||
              status == 'hadir' ||
              status == 'aktif') {
            _unlocked = true;
            await ExamSecurityService.instance.stopViolationAlarm();
            await ExamLocalStore.instance.saveLockState(null);
            if (mounted) widget.onUnlocked();
          }
        },
      );
    }
  }

  @override
  void dispose() {
    _channel?.unsubscribe();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final subjectName = widget.subjectName;
    final violationCount = widget.violationCount;
    final violationLimit = widget.violationLimit;
    final onUnlocked = widget.onUnlocked;
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: AppColors.darkNavy,
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: AppColors.coralRed.withValues(alpha: 0.2),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.lock_rounded,
                      size: 56,
                      color: AppColors.coralSoft,
                    ),
                  ),
                  const SizedBox(height: 20),
                  const Text(
                    'Ujian Terkunci',
                    style: TextStyle(
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: AppColors.pureWhite,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Sesi ujian $subjectName terkunci karena pelanggaran telah mencapai batas ($violationCount/$violationLimit).\n\nSegera hubungi pengawas ruangan untuk meminta buka kunci dari admin.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 14,
                      height: 1.5,
                      color: AppColors.pastelTurquoise,
                    ),
                  ),
                  const SizedBox(height: 18),
                  FutureBuilder<List<Map<String, dynamic>>>(
                    future: ExamLocalStore.instance.loadViolationHistory(
                      subjectName: subjectName,
                    ),
                    builder: (context, snapshot) {
                      final items = (snapshot.data ?? []).take(3).toList();
                      if (items.isEmpty) return const SizedBox.shrink();
                      return Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: AppColors.pureWhite.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AppColors.coralSoft.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'RINCIAN PELANGGARAN',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.coralSoft,
                                letterSpacing: 0.7,
                              ),
                            ),
                            const SizedBox(height: 8),
                            for (final e in items)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 6),
                                child: Row(
                                  children: [
                                    Icon(
                                      violationKindIcon(
                                        (e['kind'] as String?) ?? '',
                                      ),
                                      size: 15,
                                      color: AppColors.coralSoft,
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        '${violationKindLabel((e['kind'] as String?) ?? '')} • ${((e['duration_outside_ms'] as num?)?.toInt() ?? 0) ~/ 1000} dtk',
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w600,
                                          color: AppColors.pureWhite,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      );
                    },
                  ),
                  const SizedBox(height: 22),
                  OutlinedButton(
                    onPressed: () async {
                      await ExamLocalStore.instance.saveLockState(null);
                      await ExamSecurityService.instance.stopScreenPinning();
                      await ExamSecurityService.instance
                          .disableExamProtection();
                      onUnlocked();
                    },
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.pastelTurquoise,
                      side: const BorderSide(color: AppColors.mutedTeal),
                    ),
                    child: const Text('Simulasi Buka Kunci Admin'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}


class _LegendDot extends StatelessWidget {
  const _LegendDot({
    required this.color,
    required this.label,
    this.outlined = false,
  });

  final Color color;
  final String label;
  final bool outlined;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: outlined ? AppColors.pureWhite : color,
            borderRadius: BorderRadius.circular(4),
            border: Border.all(color: color, width: outlined ? 2 : 1),
          ),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w600,
            color: AppColors.textSecondary,
          ),
        ),
      ],
    );
  }
}

class _ZoomIconBtn extends StatelessWidget {
  const _ZoomIconBtn({
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Padding(
        padding: const EdgeInsets.all(4),
        child: Icon(
          icon,
          size: 16,
          color: onTap != null ? AppColors.darkNavy : AppColors.gray,
        ),
      ),
    );
  }
}

/// Menampilkan gambar soal / opsi jawaban:
/// - URL `http://` / `https://` dari Supabase Storage
/// - Kode `mock:*` berupa diagram vektor tajam untuk pengujian offline/preview
class _ExamMediaView extends StatelessWidget {
  const _ExamMediaView({required this.url, required this.height});

  final String url;
  final double height;

  @override
  Widget build(BuildContext context) {
    if (url.startsWith('mock:')) {
      return SizedBox(
        height: height,
        width: double.infinity,
        child: CustomPaint(
          painter: _MockDiagramPainter(kind: url.substring(5)),
        ),
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: Image.network(
        url,
        height: height,
        width: double.infinity,
        fit: BoxFit.contain,
        errorBuilder: (context, error, stackTrace) => Container(
          height: height,
          alignment: Alignment.center,
          color: AppColors.offWhite,
          child: const Icon(
            Icons.broken_image_outlined,
            color: AppColors.gray,
            size: 32,
          ),
        ),
      ),
    );
  }
}

class _MockDiagramPainter extends CustomPainter {
  const _MockDiagramPainter({required this.kind});

  final String kind;

  @override
  void paint(Canvas canvas, Size size) {
    final fill = Paint()..color = AppColors.pastelTurquoise;
    final stroke = Paint()
      ..color = AppColors.darkNavy
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.2
      ..strokeJoin = StrokeJoin.round;

    final w = size.width;
    final h = size.height;

    if (kind == 'triangle_diagram') {
      final left = w * 0.24;
      final right = w * 0.76;
      final top = h * 0.16;
      final bottom = h * 0.78;
      final tri = Path()
        ..moveTo(left, top)
        ..lineTo(left, bottom)
        ..lineTo(right, bottom)
        ..close();
      canvas.drawPath(tri, fill);
      canvas.drawPath(tri, stroke);

      // Tanda siku-siku
      final sq = h * 0.10;
      canvas.drawPath(
        Path()
          ..moveTo(left + sq, bottom)
          ..lineTo(left + sq, bottom - sq)
          ..lineTo(left, bottom - sq),
        stroke..strokeWidth = 1.6,
      );

      _drawLabel(canvas, '6 cm', Offset(left - 34, (top + bottom) / 2 - 8));
      _drawLabel(canvas, '8 cm', Offset((left + right) / 2 - 16, bottom + 6));
      _drawLabel(canvas, '10 cm', Offset((left + right) / 2 + 8, (top + bottom) / 2 - 14));
      return;
    }

    final cx = w * 0.5;
    final cy = h * 0.5;
    final box = h * 0.62;

    if (kind == 'opt_rect') {
      final rect = Rect.fromCenter(center: Offset(cx, cy), width: box * 1.45, height: box * 0.85);
      canvas.drawRect(rect, fill);
      canvas.drawRect(rect, stroke);
    } else if (kind == 'opt_square') {
      final rect = Rect.fromCenter(center: Offset(cx, cy), width: box, height: box);
      canvas.drawRect(rect, fill);
      canvas.drawRect(rect, stroke);
    } else if (kind == 'opt_tri') {
      final tri = Path()
        ..moveTo(cx, cy - box * 0.5)
        ..lineTo(cx - box * 0.62, cy + box * 0.45)
        ..lineTo(cx + box * 0.62, cy + box * 0.45)
        ..close();
      canvas.drawPath(tri, fill);
      canvas.drawPath(tri, stroke);
    } else {
      canvas.drawCircle(Offset(cx, cy), box * 0.48, fill);
      canvas.drawCircle(Offset(cx, cy), box * 0.48, stroke);
    }
  }

  void _drawLabel(Canvas canvas, String text, Offset pos) {
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: const TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w800,
          color: AppColors.darkNavy,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, pos);
  }

  @override
  bool shouldRepaint(covariant _MockDiagramPainter oldDelegate) =>
      oldDelegate.kind != kind;
}
