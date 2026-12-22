/// Kumpulan parameter pose numerik kucing hitam agar dapat di-lerp halus
/// antar state (stand, sit, groom, sleep, stretch, pat, jump, fall, climb,
/// hang, splat). Nilai di-port langsung dari `kucing-rintangan.html`.
class CatPose {
  const CatPose({
    required this.bx,
    required this.by,
    required this.brx,
    required this.bry,
    required this.brot,
    required this.hx,
    required this.hy,
    required this.hrot,
    required this.fhx,
    required this.fhy,
    required this.fa,
    required this.fl,
    required this.na,
    required this.nl,
    required this.hhx,
    required this.hhy,
    required this.ha,
    required this.hl,
    required this.hcx,
    required this.hcy,
    required this.hs,
    required this.tbx,
    required this.tby,
    required this.ta,
    required this.tc,
    required this.tl,
    required this.tamp,
    required this.eye,
    required this.cl,
    required this.hp,
  });

  // Badan elips
  final double bx, by, brx, bry, brot;

  // Kepala
  final double hx, hy, hrot;

  // Kaki depan (far: fa/fl, near: na/nl)
  final double fhx, fhy, fa, fl, na, nl;

  // Kaki belakang
  final double hhx, hhy, ha, hl;

  // Paha / haunch
  final double hcx, hcy, hs;

  // Ekor (pangkal, sudut awal, lengkung per segmen, panjang segmen, amplitudo)
  final double tbx, tby, ta, tc, tl, tamp;

  // Mata (bukaan, tutup 0..1, bahagia 0..1)
  final double eye, cl, hp;

  CatPose copyWith({
    double? bx,
    double? by,
    double? brx,
    double? bry,
    double? brot,
    double? hx,
    double? hy,
    double? hrot,
    double? fhx,
    double? fhy,
    double? fa,
    double? fl,
    double? na,
    double? nl,
    double? hhx,
    double? hhy,
    double? ha,
    double? hl,
    double? hcx,
    double? hcy,
    double? hs,
    double? tbx,
    double? tby,
    double? ta,
    double? tc,
    double? tl,
    double? tamp,
    double? eye,
    double? cl,
    double? hp,
  }) {
    return CatPose(
      bx: bx ?? this.bx,
      by: by ?? this.by,
      brx: brx ?? this.brx,
      bry: bry ?? this.bry,
      brot: brot ?? this.brot,
      hx: hx ?? this.hx,
      hy: hy ?? this.hy,
      hrot: hrot ?? this.hrot,
      fhx: fhx ?? this.fhx,
      fhy: fhy ?? this.fhy,
      fa: fa ?? this.fa,
      fl: fl ?? this.fl,
      na: na ?? this.na,
      nl: nl ?? this.nl,
      hhx: hhx ?? this.hhx,
      hhy: hhy ?? this.hhy,
      ha: ha ?? this.ha,
      hl: hl ?? this.hl,
      hcx: hcx ?? this.hcx,
      hcy: hcy ?? this.hcy,
      hs: hs ?? this.hs,
      tbx: tbx ?? this.tbx,
      tby: tby ?? this.tby,
      ta: ta ?? this.ta,
      tc: tc ?? this.tc,
      tl: tl ?? this.tl,
      tamp: tamp ?? this.tamp,
      eye: eye ?? this.eye,
      cl: cl ?? this.cl,
      hp: hp ?? this.hp,
    );
  }

  /// Lerp seluruh parameter menuju [target] dengan faktor [k] (0..1).
  static CatPose lerp(CatPose a, CatPose b, double k) {
    double l(double x, double y) => x + (y - x) * k;
    return CatPose(
      bx: l(a.bx, b.bx),
      by: l(a.by, b.by),
      brx: l(a.brx, b.brx),
      bry: l(a.bry, b.bry),
      brot: l(a.brot, b.brot),
      hx: l(a.hx, b.hx),
      hy: l(a.hy, b.hy),
      hrot: l(a.hrot, b.hrot),
      fhx: l(a.fhx, b.fhx),
      fhy: l(a.fhy, b.fhy),
      fa: l(a.fa, b.fa),
      fl: l(a.fl, b.fl),
      na: l(a.na, b.na),
      nl: l(a.nl, b.nl),
      hhx: l(a.hhx, b.hhx),
      hhy: l(a.hhy, b.hhy),
      ha: l(a.ha, b.ha),
      hl: l(a.hl, b.hl),
      hcx: l(a.hcx, b.hcx),
      hcy: l(a.hcy, b.hcy),
      hs: l(a.hs, b.hs),
      tbx: l(a.tbx, b.tbx),
      tby: l(a.tby, b.tby),
      ta: l(a.ta, b.ta),
      tc: l(a.tc, b.tc),
      tl: l(a.tl, b.tl),
      tamp: l(a.tamp, b.tamp),
      eye: l(a.eye, b.eye),
      cl: l(a.cl, b.cl),
      hp: l(a.hp, b.hp),
    );
  }
}

/// Library pose statis kucing hitam sesuai nilai referensi.
class CatPoses {
  CatPoses._();

  static const CatPose stand = CatPose(
    bx: 0,
    by: -48,
    brx: 34,
    bry: 19,
    brot: 0,
    hx: 36,
    hy: -64,
    hrot: 0,
    fhx: 22,
    fhy: -42,
    fa: 0,
    fl: 40,
    na: 0,
    nl: 40,
    hhx: -24,
    hhy: -42,
    ha: 0,
    hl: 40,
    hcx: -24,
    hcy: -40,
    hs: 14,
    tbx: -32,
    tby: -52,
    ta: -70,
    tc: 5,
    tl: 11,
    tamp: 14,
    eye: 1,
    cl: 0,
    hp: 1,
  );

  static final CatPose sit = stand.copyWith(
    bx: -6,
    by: -42,
    brx: 30,
    bry: 23,
    brot: -55,
    hx: 14,
    hy: -90,
    fhx: 10,
    fhy: -58,
    fl: 56,
    nl: 56,
    hhx: -14,
    hhy: -12,
    ha: 80,
    hl: 24,
    hcx: -18,
    hcy: -20,
    hs: 20,
    tbx: -26,
    tby: -14,
    ta: -95,
    tc: 6,
    tamp: 8,
  );

  static final CatPose groom = sit.copyWith(
    hx: 18,
    hy: -82,
    hrot: 18,
    na: 158,
    nl: 24,
    eye: 0.5,
  );

  static final CatPose sleep = sit.copyWith(
    bx: 0,
    by: -20,
    brx: 42,
    bry: 20,
    brot: 0,
    hx: 40,
    hy: -20,
    hrot: 20,
    fhx: 28,
    fhy: -8,
    fa: 80,
    fl: 16,
    na: 80,
    nl: 16,
    hhx: -20,
    hhy: -8,
    ha: -70,
    hl: 12,
    hcx: -22,
    hcy: -14,
    tbx: -40,
    tby: -16,
    ta: -85,
    tc: 9,
    tl: 8,
    tamp: 3,
    eye: 0,
    cl: 1,
    hp: 0,
  );

  static final CatPose stretch = stand.copyWith(
    brot: 15,
    by: -46,
    hx: 52,
    hy: -34,
    hrot: 22,
    fhx: 28,
    fhy: -30,
    fa: 58,
    fl: 34,
    na: 58,
    nl: 34,
    hhy: -50,
    hl: 46,
    hcy: -46,
    ta: -25,
    tamp: 6,
    eye: 0.6,
  );

  static final CatPose pat = sit.copyWith(
    hy: -95,
    hrot: -8,
    eye: 0,
    cl: 1,
    hp: 1,
    tamp: 20,
  );

  static final CatPose jump = stand.copyWith(
    by: -52,
    hx: 38,
    hy: -72,
    fhx: 24,
    fhy: -48,
    fa: 105,
    fl: 34,
    na: 105,
    nl: 34,
    hhx: -24,
    hhy: -46,
    ha: -105,
    hl: 34,
    ta: -100,
    tamp: 6,
    eye: 1.1,
  );

  static final CatPose fall = stand.copyWith(
    by: -52,
    hx: 38,
    hy: -72,
    fa: 140,
    fl: 34,
    na: 122,
    nl: 34,
    ha: -130,
    hl: 34,
    ta: 20,
    tamp: 34,
    eye: 1.45,
    hrot: -8,
  );

  static final CatPose climb = stand.copyWith(
    brot: -86,
    bx: 4,
    by: -40,
    brx: 30,
    bry: 17,
    hx: 6,
    hy: -84,
    hrot: -6,
    fhx: 6,
    fhy: -66,
    fa: 170,
    fl: 26,
    na: 165,
    nl: 26,
    hhx: -4,
    hhy: -18,
    ha: 75,
    hl: 22,
    hcx: -6,
    hcy: -18,
    hs: 13,
    tbx: -8,
    tby: -12,
    ta: 175,
    tc: -3,
    tl: 11,
    tamp: 14,
    eye: 1.1,
  );

  static final CatPose hang = climb.copyWith(
    fa: 174,
    na: 178,
    fl: 30,
    nl: 30,
    ha: 0,
    hl: 26,
    hhx: -2,
    hhy: -16,
    brot: -84,
    ta: 178,
    tamp: 10,
    eye: 1.3,
  );

  static final CatPose splat = sleep.copyWith(
    by: -12,
    bry: 13,
    hy: -14,
    hrot: 10,
    cl: 1,
    hp: 0,
    tamp: 2,
  );

  static CatPose byName(String name) {
    switch (name) {
      case 'sit':
        return sit;
      case 'groom':
        return groom;
      case 'sleep':
        return sleep;
      case 'stretch':
        return stretch;
      case 'pat':
        return pat;
      case 'jump':
        return jump;
      case 'fall':
        return fall;
      case 'climb':
        return climb;
      case 'hang':
        return hang;
      case 'splat':
        return splat;
      case 'stand':
      default:
        return stand;
    }
  }
}
