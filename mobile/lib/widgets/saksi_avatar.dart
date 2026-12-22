import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../theme/app_colors.dart';

enum SaksiAvatarVariant { student, proctor }

/// Mode perilaku kucing hitam agar terasa hidup.
enum BlackCatMood {
  idle, // Bernapas, kedip alami, ekor bergoyang, telinga berkedut
  walk, // Jalan kaki kecil kiri-kanan di atas kartu
  sleep, // Merem, napas dalam, huruf Zzz melayang
  groom, // Mandi / menjilat cakar & menggosok pipi
  coverEyes, // Kedua cakar menutup mata (saat ketik password)
  peek, // Satu cakar turun mengintip (saat lihat password)
  happy, // Mata ^ ^ melompat kecil + balon suara kucing
}

/// Daftar ungkapan bahasa kucing (tanpa bahasa manusia).
const List<String> _kCatSounds = [
  'miau~',
  'prrr...',
  'nyaa!',
  'mew?',
  'mlem!',
  'miaw miaw~',
  'purr~',
];

/// Maskot kucing hitam bebas (tanpa bingkai/lingkaran) yang bisa jalan-jalan
/// di atas kartu dashboard, duduk, mandi (`groom`), tidur (`sleep`), dan
/// mengeong (`miau~`) saat di-tap.
class RoamingBlackCat extends StatefulWidget {
  const RoamingBlackCat({
    super.key,
    this.size = 58,
    this.variant = SaksiAvatarVariant.student,
  });

  final double size;
  final SaksiAvatarVariant variant;

  @override
  State<RoamingBlackCat> createState() => _RoamingBlackCatState();
}

class _RoamingBlackCatState extends State<RoamingBlackCat>
    with SingleTickerProviderStateMixin {
  late final AnimationController _walkCtrl;
  Timer? _actionTimer;
  Timer? _bubbleTimer;
  final math.Random _rng = math.Random();

  // Posisi horizontal relatif (-1.0 kiri ... 1.0 kanan)
  double _alignX = 0.0;
  bool _facingRight = true;
  BlackCatMood _mood = BlackCatMood.idle;
  String? _bubbleText;
  int _soundIdx = 0;

  @override
  void initState() {
    super.initState();
    _walkCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    );
    _scheduleNextAction();
  }

  @override
  void dispose() {
    _actionTimer?.cancel();
    _bubbleTimer?.cancel();
    _walkCtrl.dispose();
    super.dispose();
  }

  void _scheduleNextAction() {
    _actionTimer?.cancel();
    final delayMs = 3600 + _rng.nextInt(2600);
    _actionTimer = Timer(Duration(milliseconds: delayMs), () {
      if (!mounted) return;
      final pick = _rng.nextInt(4);
      if (pick == 0) {
        // Jalan santai ke posisi acak di atas kartu
        final nextX = (_rng.nextDouble() * 1.36) - 0.68;
        final goRight = nextX >= _alignX;
        final startX = _alignX;
        setState(() {
          _facingRight = goRight;
          _mood = BlackCatMood.walk;
        });
        _walkCtrl.removeListener(_onWalkTick);
        _walkListenerStart = startX;
        _walkListenerEnd = nextX;
        _walkCtrl.addListener(_onWalkTick);
        _walkCtrl.forward(from: 0).then((_) {
          if (!mounted) return;
          setState(() {
            _alignX = nextX;
            _mood = BlackCatMood.idle;
          });
          _scheduleNextAction();
        });
      } else if (pick == 1) {
        setState(() => _mood = BlackCatMood.groom);
        _showBubble('mlem~', durationMs: 1800);
        _scheduleNextAction();
      } else if (pick == 2) {
        setState(() => _mood = BlackCatMood.sleep);
        _showBubble('zzz...', durationMs: 2400);
        _scheduleNextAction();
      } else {
        setState(() => _mood = BlackCatMood.idle);
        _scheduleNextAction();
      }
    });
  }

  double _walkListenerStart = 0;
  double _walkListenerEnd = 0;

  void _onWalkTick() {
    if (!mounted) return;
    final t = Curves.easeInOut.transform(_walkCtrl.value);
    setState(() {
      _alignX = _walkListenerStart + (_walkListenerEnd - _walkListenerStart) * t;
    });
  }

  void _showBubble(String text, {int durationMs = 2000}) {
    _bubbleTimer?.cancel();
    setState(() => _bubbleText = text);
    _bubbleTimer = Timer(Duration(milliseconds: durationMs), () {
      if (mounted) setState(() => _bubbleText = null);
    });
  }

  void _onTapCat() {
    final sound = _kCatSounds[_soundIdx % _kCatSounds.length];
    _soundIdx++;
    setState(() => _mood = BlackCatMood.happy);
    _showBubble(sound, durationMs: 1900);
    _scheduleNextAction();
  }

  @override
  Widget build(BuildContext context) {
    final showBubbleOnLeft = _alignX > 0.25;

    return SizedBox(
      width: double.infinity,
      height: widget.size + 18,
      child: Align(
        alignment: Alignment(_alignX, 1.0),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            GestureDetector(
              onTap: _onTapCat,
              child: Transform.scale(
                scaleX: _facingRight ? 1.0 : -1.0,
                child: SaksiAvatar(
                  size: widget.size,
                  variant: widget.variant,
                  showFrame: false,
                  mood: _mood,
                  enableTapBubble: false,
                ),
              ),
            ),
            if (_bubbleText != null)
              Positioned(
                top: -6,
                left: showBubbleOnLeft ? null : widget.size - 4,
                right: showBubbleOnLeft ? widget.size - 4 : null,
                child: _CatSpeechBubble(
                  text: _bubbleText!,
                  tailOnRight: showBubbleOnLeft,
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Maskot kucing hitam (black cat) hidup & interaktif.
/// Secara default tidak dikurung lingkaran saat `showFrame == false`.
class SaksiAvatar extends StatefulWidget {
  const SaksiAvatar({
    super.key,
    this.size = 56,
    this.variant = SaksiAvatarVariant.student,
    this.showFrame = false,
    this.circular = false,
    this.mood = BlackCatMood.idle,
    this.autoCycle = false,
    this.lookX = 0.0,
    this.enableTapBubble = false,
  });

  final double size;
  final SaksiAvatarVariant variant;
  final bool showFrame;
  final bool circular;
  final BlackCatMood mood;
  final bool autoCycle;
  final double lookX;
  final bool enableTapBubble;

  @override
  State<SaksiAvatar> createState() => _SaksiAvatarState();
}

class _SaksiAvatarState extends State<SaksiAvatar>
    with TickerProviderStateMixin {
  late final AnimationController _loopCtrl;
  late final AnimationController _blinkCtrl;
  late final AnimationController _bounceCtrl;
  late final AnimationController _earCtrl;

  Timer? _blinkTimer;
  Timer? _earTimer;
  Timer? _moodTimer;
  Timer? _bubbleTimer;

  final math.Random _rng = math.Random();

  late BlackCatMood _activeMood;
  String? _bubbleText;
  int _soundIdx = 0;

  @override
  void initState() {
    super.initState();
    _activeMood = widget.mood;

    _loopCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2800),
    )..repeat();

    _blinkCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 190),
    );

    _bounceCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 420),
    );

    _earCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 260),
    );

    _scheduleNextBlink();
    _scheduleNextEarTwitch();
    if (widget.autoCycle) {
      _scheduleNextMood();
    }
  }

  @override
  void didUpdateWidget(covariant SaksiAvatar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.autoCycle && oldWidget.mood != widget.mood) {
      setState(() => _activeMood = widget.mood);
      if (widget.mood == BlackCatMood.happy) {
        _bounceCtrl.forward(from: 0);
      }
    }
    if (oldWidget.autoCycle != widget.autoCycle) {
      _moodTimer?.cancel();
      if (widget.autoCycle) {
        _scheduleNextMood();
      } else {
        setState(() => _activeMood = widget.mood);
      }
    }
  }

  @override
  void dispose() {
    _blinkTimer?.cancel();
    _earTimer?.cancel();
    _moodTimer?.cancel();
    _bubbleTimer?.cancel();
    _loopCtrl.dispose();
    _blinkCtrl.dispose();
    _bounceCtrl.dispose();
    _earCtrl.dispose();
    super.dispose();
  }

  void _scheduleNextBlink() {
    _blinkTimer?.cancel();
    final delayMs = 2400 + _rng.nextInt(2600);
    _blinkTimer = Timer(Duration(milliseconds: delayMs), () {
      if (!mounted) return;
      if (_activeMood == BlackCatMood.idle ||
          _activeMood == BlackCatMood.peek ||
          _activeMood == BlackCatMood.walk) {
        _blinkCtrl.forward(from: 0).then((_) {
          if (mounted) _blinkCtrl.reverse();
        });
      }
      _scheduleNextBlink();
    });
  }

  void _scheduleNextEarTwitch() {
    _earTimer?.cancel();
    final delayMs = 3800 + _rng.nextInt(3200);
    _earTimer = Timer(Duration(milliseconds: delayMs), () {
      if (!mounted) return;
      if (_activeMood != BlackCatMood.sleep) {
        _earCtrl.forward(from: 0).then((_) {
          if (mounted) _earCtrl.reverse();
        });
      }
      _scheduleNextEarTwitch();
    });
  }

  void _scheduleNextMood() {
    _moodTimer?.cancel();
    final durationSec = _activeMood == BlackCatMood.idle ? 6 : 5;
    _moodTimer = Timer(Duration(seconds: durationSec), () {
      if (!mounted || !widget.autoCycle) return;
      setState(() {
        switch (_activeMood) {
          case BlackCatMood.idle:
            _activeMood =
                _rng.nextBool() ? BlackCatMood.groom : BlackCatMood.sleep;
            if (_activeMood == BlackCatMood.sleep) {
              _showBubble('zzz...', durationMs: 2400);
            } else {
              _showBubble('mlem~', durationMs: 1800);
            }
          case BlackCatMood.groom:
          case BlackCatMood.sleep:
          case BlackCatMood.happy:
          case BlackCatMood.walk:
          case BlackCatMood.coverEyes:
          case BlackCatMood.peek:
            _activeMood = BlackCatMood.idle;
        }
      });
      _scheduleNextMood();
    });
  }

  void _showBubble(String text, {int durationMs = 2000}) {
    _bubbleTimer?.cancel();
    setState(() => _bubbleText = text);
    _bubbleTimer = Timer(Duration(milliseconds: durationMs), () {
      if (mounted) setState(() => _bubbleText = null);
    });
  }

  void _handleTap() {
    if (!widget.enableTapBubble) return;
    _bounceCtrl.forward(from: 0);
    final sound = _kCatSounds[_soundIdx % _kCatSounds.length];
    _soundIdx++;
    final prevMood = _activeMood;
    setState(() => _activeMood = BlackCatMood.happy);
    _showBubble(sound, durationMs: 1900);

    Timer(const Duration(milliseconds: 1400), () {
      if (!mounted) return;
      setState(() {
        _activeMood = widget.autoCycle
            ? BlackCatMood.idle
            : (prevMood == BlackCatMood.happy ? widget.mood : prevMood);
      });
      if (widget.autoCycle) _scheduleNextMood();
    });
  }

  @override
  Widget build(BuildContext context) {
    final isProctor = widget.variant == SaksiAvatarVariant.proctor;

    final catPaint = AnimatedBuilder(
      animation: Listenable.merge([
        _loopCtrl,
        _blinkCtrl,
        _bounceCtrl,
        _earCtrl,
      ]),
      builder: (context, _) {
        final walkBob = _activeMood == BlackCatMood.walk
            ? math.sin(_loopCtrl.value * math.pi * 8).abs() * -3.5
            : 0.0;
        final bounce = math.sin(_bounceCtrl.value * math.pi) * -6.0;
        return Transform.translate(
          offset: Offset(0, bounce + walkBob),
          child: CustomPaint(
            size: Size(widget.size, widget.size),
            painter: _BlackCatPainter(
              isProctor: isProctor,
              mood: _activeMood,
              phase: _loopCtrl.value * math.pi * 2,
              blink: _blinkCtrl.value,
              earTwitch: _earCtrl.value,
              lookX: widget.lookX.clamp(-1.0, 1.0),
            ),
          ),
        );
      },
    );

    Widget avatarWidget = catPaint;
    if (widget.circular) {
      avatarWidget = Container(
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: isProctor ? AppColors.softAqua : AppColors.pastelTurquoise,
          border: widget.showFrame
              ? Border.all(color: AppColors.pureWhite, width: 2.2)
              : null,
        ),
        child: ClipOval(child: catPaint),
      );
    } else if (widget.showFrame) {
      avatarWidget = Container(
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(
          color: isProctor ? AppColors.softAqua : AppColors.pastelTurquoise,
          borderRadius: BorderRadius.circular(widget.size * 0.34),
          border: Border.all(color: AppColors.pureWhite, width: 2.2),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(widget.size * 0.30),
          child: catPaint,
        ),
      );
    }

    if (widget.enableTapBubble) {
      avatarWidget = Stack(
        clipBehavior: Clip.none,
        children: [
          GestureDetector(onTap: _handleTap, child: avatarWidget),
          if (_bubbleText != null)
            Positioned(
              left: widget.size - 4,
              top: -4,
              child: _CatSpeechBubble(text: _bubbleText!),
            ),
        ],
      );
    }

    return avatarWidget;
  }
}

class _CatSpeechBubble extends StatelessWidget {
  const _CatSpeechBubble({required this.text, this.tailOnRight = false});

  final String text;
  final bool tailOnRight;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: AppColors.pureWhite,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(12),
            topRight: const Radius.circular(12),
            bottomLeft: Radius.circular(tailOnRight ? 12 : 3),
            bottomRight: Radius.circular(tailOnRight ? 3 : 12),
          ),
          border: Border.all(color: AppColors.borderLight, width: 1.2),
          boxShadow: [
            BoxShadow(
              color: AppColors.darkNavy.withValues(alpha: 0.14),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Text(
          text,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w800,
            color: AppColors.darkNavy,
            letterSpacing: 0.2,
          ),
        ),
      ),
    );
  }
}

class _BlackCatPainter extends CustomPainter {
  const _BlackCatPainter({
    required this.isProctor,
    required this.mood,
    required this.phase,
    required this.blink,
    required this.earTwitch,
    required this.lookX,
  });

  final bool isProctor;
  final BlackCatMood mood;
  final double phase;
  final double blink;
  final double earTwitch;
  final double lookX;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    const furColor = Color(0xFF1A202C);
    const furRim = Color(0xFF475569);
    const earInnerColor = AppColors.coralSoft;
    const eyeIrisColor = Color(0xFFFFE082);
    const cheekColor = Color(0x99D68583);

    final isSleeping = mood == BlackCatMood.sleep;
    final isGrooming = mood == BlackCatMood.groom;
    final isWalking = mood == BlackCatMood.walk;
    final isCovering = mood == BlackCatMood.coverEyes;
    final isPeeking = mood == BlackCatMood.peek;
    final isHappy = mood == BlackCatMood.happy;

    final breathAmp = isSleeping ? 0.022 : 0.012;
    final breathY = math.sin(phase) * h * breathAmp;

    // Bayangan tipis di tanah supaya kucing terlihat berdiri bebas
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.50, h * 0.96),
        width: w * (isSleeping ? 0.72 : 0.58),
        height: h * 0.08,
      ),
      Paint()..color = AppColors.darkNavy.withValues(alpha: 0.25),
    );

    canvas.save();
    canvas.translate(0, breathY);

    // Ekor bergoyang bebas
    final tailSpeed = isSleeping ? 1.0 : (isHappy ? 3.5 : 2.2);
    final tailSwing = math.sin(phase * tailSpeed) * (isSleeping ? 0.04 : 0.13);
    final tailPaint = Paint()
      ..color = furColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.095
      ..strokeCap = StrokeCap.round;
    final tail = Path()
      ..moveTo(w * 0.76, h * 0.84)
      ..quadraticBezierTo(
        w * (0.97 + tailSwing * 0.6),
        h * 0.78,
        w * (0.90 + tailSwing),
        h * (isSleeping ? 0.72 : 0.55),
      );
    canvas.drawPath(tail, tailPaint);

    // Outline tipis agar siluet kucing tetap jelas di atas latar Dark Navy
    final rimPaint = Paint()
      ..color = furRim.withValues(alpha: 0.65)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.032
      ..strokeJoin = StrokeJoin.round;

    final twitchRight = earTwitch * -0.045;
    final furPaint = Paint()..color = furColor;

    final catBody = Path()
      ..moveTo(w * 0.18, h * 0.94)
      ..quadraticBezierTo(w * 0.12, h * 0.66, w * 0.21, h * 0.44)
      ..lineTo(w * 0.20, h * 0.17)
      ..quadraticBezierTo(w * 0.21, h * 0.11, w * 0.27, h * 0.15)
      ..lineTo(w * 0.40, h * 0.30)
      ..quadraticBezierTo(w * 0.50, h * 0.27, w * 0.60, h * 0.30)
      ..lineTo(w * (0.73 + twitchRight), h * 0.15)
      ..quadraticBezierTo(
        w * (0.79 + twitchRight),
        h * 0.11,
        w * (0.80 + twitchRight),
        h * 0.17,
      )
      ..lineTo(w * 0.79, h * 0.44)
      ..quadraticBezierTo(w * 0.88, h * 0.66, w * 0.82, h * 0.94)
      ..close();

    canvas.drawPath(catBody, furPaint);
    canvas.drawPath(catBody, rimPaint);

    // Dalam telinga
    final earPaint = Paint()..color = earInnerColor.withValues(alpha: 0.88);
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.25, h * 0.22)
        ..lineTo(w * 0.25, h * 0.37)
        ..lineTo(w * 0.36, h * 0.33)
        ..close(),
      earPaint,
    );
    canvas.drawPath(
      Path()
        ..moveTo(w * (0.75 + twitchRight * 0.7), h * 0.22)
        ..lineTo(w * 0.75, h * 0.37)
        ..lineTo(w * 0.64, h * 0.33)
        ..close(),
      earPaint,
    );

    // Pipi merona
    final cheekPaint = Paint()..color = cheekColor;
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.29, h * 0.61),
        width: w * 0.12,
        height: h * 0.068,
      ),
      cheekPaint,
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.71, h * 0.61),
        width: w * 0.12,
        height: h * 0.068,
      ),
      cheekPaint,
    );

    // Mata sesuai mood
    final eyeLinePaint = Paint()
      ..color = eyeIrisColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.045
      ..strokeCap = StrokeCap.round;

    if (isHappy) {
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.30, h * 0.54)
          ..quadraticBezierTo(w * 0.37, h * 0.44, w * 0.44, h * 0.54),
        eyeLinePaint,
      );
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.56, h * 0.54)
          ..quadraticBezierTo(w * 0.63, h * 0.44, w * 0.70, h * 0.54),
        eyeLinePaint,
      );
    } else if (isSleeping || isGrooming || blink > 0.65) {
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.30, h * 0.52)
          ..quadraticBezierTo(w * 0.37, h * 0.57, w * 0.44, h * 0.52),
        eyeLinePaint,
      );
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.56, h * 0.52)
          ..quadraticBezierTo(w * 0.63, h * 0.57, w * 0.70, h * 0.52),
        eyeLinePaint,
      );
    } else {
      final irisPaint = Paint()..color = eyeIrisColor;
      final pupilPaint = Paint()..color = furColor;
      final sparklePaint = Paint()..color = AppColors.pureWhite;
      final eyeScaleY = (1.0 - blink * 0.85).clamp(0.15, 1.0);
      final pupilShiftX = lookX * w * 0.025;

      for (final cx in [w * 0.37, w * 0.63]) {
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset(cx, h * 0.52),
            width: w * 0.144,
            height: w * 0.144 * eyeScaleY,
          ),
          irisPaint,
        );
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset(cx + pupilShiftX, h * 0.52),
            width: w * 0.068,
            height: h * 0.095 * eyeScaleY,
          ),
          pupilPaint,
        );
        canvas.drawCircle(
          Offset(cx + pupilShiftX - w * 0.018, h * 0.49),
          w * 0.023 * eyeScaleY,
          sparklePaint,
        );
      }
    }

    // Hidung & mulut
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.50, h * 0.585),
        width: w * 0.062,
        height: h * 0.042,
      ),
      Paint()..color = AppColors.coralSoft,
    );

    final mouthPaint = Paint()
      ..color = AppColors.pureWhite.withValues(alpha: 0.9)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.028
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.435, h * 0.62)
        ..quadraticBezierTo(w * 0.468, h * 0.665, w * 0.50, h * 0.62)
        ..quadraticBezierTo(w * 0.532, h * 0.665, w * 0.565, h * 0.62),
      mouthPaint,
    );

    if (isGrooming) {
      final mlem = (math.sin(phase * 3) + 1) / 2;
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(w * 0.50, h * (0.645 + mlem * 0.02)),
          width: w * 0.055,
          height: h * (0.042 + mlem * 0.02),
        ),
        Paint()..color = const Color(0xFFF48FB1),
      );
    }

    // Kumis halus
    final whiskerPaint = Paint()
      ..color = AppColors.pastelTurquoise.withValues(alpha: 0.72)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.02
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(w * 0.13, h * 0.55),
      Offset(w * 0.27, h * 0.575),
      whiskerPaint,
    );
    canvas.drawLine(
      Offset(w * 0.12, h * 0.62),
      Offset(w * 0.26, h * 0.615),
      whiskerPaint,
    );
    canvas.drawLine(
      Offset(w * 0.87, h * 0.55),
      Offset(w * 0.73, h * 0.575),
      whiskerPaint,
    );
    canvas.drawLine(
      Offset(w * 0.88, h * 0.62),
      Offset(w * 0.74, h * 0.615),
      whiskerPaint,
    );

    // Kacamata mode Pengawas
    if (isProctor) {
      final glassPaint = Paint()
        ..color = AppColors.pastelTurquoise
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.032;
      canvas.drawCircle(Offset(w * 0.37, h * 0.52), w * 0.105, glassPaint);
      canvas.drawCircle(Offset(w * 0.63, h * 0.52), w * 0.105, glassPaint);
      canvas.drawLine(
        Offset(w * 0.475, h * 0.52),
        Offset(w * 0.525, h * 0.52),
        glassPaint,
      );
    }

    // Kalung & lonceng Coral Red
    final collarPaint = Paint()
      ..color = isProctor ? AppColors.mutedTeal : AppColors.pastelTurquoise
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.065
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.27, h * 0.76)
        ..quadraticBezierTo(w * 0.50, h * 0.82, w * 0.73, h * 0.76),
      collarPaint,
    );
    final bellSwing = isHappy ? math.sin(phase * 6) * w * 0.025 : 0.0;
    canvas.drawCircle(
      Offset(w * 0.50 + bellSwing, h * 0.805),
      w * 0.062,
      Paint()..color = AppColors.coralRed,
    );
    canvas.drawCircle(
      Offset(w * 0.482 + bellSwing, h * 0.788),
      w * 0.018,
      Paint()..color = AppColors.pureWhite,
    );

    // Posisi cakar (paws) dinamis: jalan, mandi, tutup mata, ngintip
    final pawLine = Paint()
      ..color = AppColors.pureWhite.withValues(alpha: 0.30)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.022;

    final walkStep = isWalking ? math.sin(phase * 4) * w * 0.055 : 0.0;
    Offset leftPaw = Offset(w * 0.31 + walkStep, h * 0.91);
    Offset rightPaw = Offset(w * 0.69 - walkStep, h * 0.91);

    if (isCovering) {
      leftPaw = Offset(w * 0.37, h * 0.53);
      rightPaw = Offset(w * 0.63, h * 0.53);
    } else if (isPeeking) {
      leftPaw = Offset(w * 0.37, h * 0.53);
      rightPaw = Offset(w * 0.66, h * 0.65);
    } else if (isGrooming) {
      final scrub = math.sin(phase * 3);
      leftPaw = Offset(
        w * (0.35 + scrub * 0.04),
        h * (0.63 - scrub.abs() * 0.07),
      );
    }

    final pawRadius = (isCovering || isPeeking) ? w * 0.095 : w * 0.072;
    canvas.drawCircle(leftPaw, pawRadius, furPaint);
    canvas.drawCircle(leftPaw, pawRadius, pawLine);
    canvas.drawCircle(rightPaw, pawRadius, furPaint);
    canvas.drawCircle(rightPaw, pawRadius, pawLine);

    canvas.restore();

    if (isSleeping) {
      final drift = phase / (math.pi * 2);
      final zPainter = TextPainter(
        text: TextSpan(
          text: 'z',
          style: TextStyle(
            color: AppColors.pastelTurquoise.withValues(
              alpha: (1 - drift) * 0.95,
            ),
            fontSize: w * 0.24,
            fontWeight: FontWeight.w800,
          ),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      zPainter.paint(
        canvas,
        Offset(w * (0.76 + drift * 0.08), h * (0.24 - drift * 0.18)),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _BlackCatPainter oldDelegate) =>
      oldDelegate.isProctor != isProctor ||
      oldDelegate.mood != mood ||
      oldDelegate.phase != phase ||
      oldDelegate.blink != blink ||
      oldDelegate.earTwitch != earTwitch ||
      oldDelegate.lookX != lookX;
}
