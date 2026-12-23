import 'package:flutter/material.dart';

/// Palet warna resmi SaksiUjian untuk Mode Terang dan Mode Gelap.
@immutable
class SaksiColors extends ThemeExtension<SaksiColors> {
  final Color bgStart;
  final Color bgEnd;
  final Color surface;
  final Color surfaceAlt;
  final Color panelLeft;
  final Color primary;
  final Color primaryHover;
  final Color accent;
  final Color softAqua;
  final Color coralSoft;
  final Color textMain;
  final Color textMuted;
  final Color textSubtle;
  final Color border;
  final Color inputBg;
  final Color inputBorder;
  final Color doodleColor;
  final Color danger;
  final Color dangerBg;
  final Color warning;
  final Color warningBg;
  final Color success;
  final Color successBg;

  const SaksiColors({
    required this.bgStart,
    required this.bgEnd,
    required this.surface,
    required this.surfaceAlt,
    required this.panelLeft,
    required this.primary,
    required this.primaryHover,
    required this.accent,
    required this.softAqua,
    required this.coralSoft,
    required this.textMain,
    required this.textMuted,
    required this.textSubtle,
    required this.border,
    required this.inputBg,
    required this.inputBorder,
    required this.doodleColor,
    required this.danger,
    required this.dangerBg,
    required this.warning,
    required this.warningBg,
    required this.success,
    required this.successBg,
  });

  static const light = SaksiColors(
    bgStart: Color(0xFFCDE5E6),
    bgEnd: Color(0xFFDDF1F1),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFF5F9F8),
    panelLeft: Color(0xFFE4F3F3),
    primary: Color(0xFF1E4358),
    primaryHover: Color(0xFF112840),
    accent: Color(0xFF81B4B5),
    softAqua: Color(0xFFC9E4E6),
    coralSoft: Color(0xFFD68583),
    textMain: Color(0xFF112840),
    textMuted: Color(0xFF5A6D72),
    textSubtle: Color(0xFF8B9A9E),
    border: Color(0xFFD7E8E9),
    inputBg: Color(0xFFF1F6F6),
    inputBorder: Color(0xFFD6E6E7),
    doodleColor: Color(0x141E4358),
    danger: Color(0xFFC43E3E),
    dangerBg: Color(0xFFFDF1F1),
    warning: Color(0xFFA36A14),
    warningBg: Color(0xFFFDF6E9),
    success: Color(0xFF1B6B5E),
    successBg: Color(0xFFECF7F5),
  );

  static const dark = SaksiColors(
    bgStart: Color(0xFF0D1F32),
    bgEnd: Color(0xFF11263C),
    surface: Color(0xFF132B42),
    surfaceAlt: Color(0xFF10253A),
    panelLeft: Color(0xFF0B2135),
    primary: Color(0xFFD05151),
    primaryHover: Color(0xFFBF4545),
    accent: Color(0xFF81B4B5),
    softAqua: Color(0xFF1F3C57),
    coralSoft: Color(0xFFD68583),
    textMain: Color(0xFFF3F7F9),
    textMuted: Color(0xFF98A8B2),
    textSubtle: Color(0xFF8496A1),
    border: Color(0xFF203C55),
    inputBg: Color(0xFF102438),
    inputBorder: Color(0xFF25435D),
    doodleColor: Color(0x1681B4B5),
    danger: Color(0xFFE47575),
    dangerBg: Color(0x26D05151),
    warning: Color(0xFFE6B86A),
    warningBg: Color(0x21E6B86A),
    success: Color(0xFF81B4B5),
    successBg: Color(0x1F81B4B5),
  );

  @override
  SaksiColors copyWith({Color? primary}) => SaksiColors(
        bgStart: bgStart,
        bgEnd: bgEnd,
        surface: surface,
        surfaceAlt: surfaceAlt,
        panelLeft: panelLeft,
        primary: primary ?? this.primary,
        primaryHover: primaryHover,
        accent: accent,
        softAqua: softAqua,
        coralSoft: coralSoft,
        textMain: textMain,
        textMuted: textMuted,
        textSubtle: textSubtle,
        border: border,
        inputBg: inputBg,
        inputBorder: inputBorder,
        doodleColor: doodleColor,
        danger: danger,
        dangerBg: dangerBg,
        warning: warning,
        warningBg: warningBg,
        success: success,
        successBg: successBg,
      );

  @override
  SaksiColors lerp(ThemeExtension<SaksiColors>? other, double t) {
    if (other is! SaksiColors) return this;
    return SaksiColors(
      bgStart: Color.lerp(bgStart, other.bgStart, t)!,
      bgEnd: Color.lerp(bgEnd, other.bgEnd, t)!,
      surface: Color.lerp(surface, other.surface, t)!,
      surfaceAlt: Color.lerp(surfaceAlt, other.surfaceAlt, t)!,
      panelLeft: Color.lerp(panelLeft, other.panelLeft, t)!,
      primary: Color.lerp(primary, other.primary, t)!,
      primaryHover: Color.lerp(primaryHover, other.primaryHover, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      softAqua: Color.lerp(softAqua, other.softAqua, t)!,
      coralSoft: Color.lerp(coralSoft, other.coralSoft, t)!,
      textMain: Color.lerp(textMain, other.textMain, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      textSubtle: Color.lerp(textSubtle, other.textSubtle, t)!,
      border: Color.lerp(border, other.border, t)!,
      inputBg: Color.lerp(inputBg, other.inputBg, t)!,
      inputBorder: Color.lerp(inputBorder, other.inputBorder, t)!,
      doodleColor: Color.lerp(doodleColor, other.doodleColor, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerBg: Color.lerp(dangerBg, other.dangerBg, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningBg: Color.lerp(warningBg, other.warningBg, t)!,
      success: Color.lerp(success, other.success, t)!,
      successBg: Color.lerp(successBg, other.successBg, t)!,
    );
  }
}

class AppTheme {
  static ThemeData buildTheme(Brightness brightness) {
    final isDark = brightness == Brightness.dark;
    final palette = isDark ? SaksiColors.dark : SaksiColors.light;

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: ColorScheme(
        brightness: brightness,
        primary: palette.primary,
        onPrimary: Colors.white,
        secondary: palette.accent,
        onSecondary: isDark ? const Color(0xFF0E1E31) : Colors.white,
        error: palette.danger,
        onError: Colors.white,
        surface: palette.surface,
        onSurface: palette.textMain,
      ),
      scaffoldBackgroundColor: palette.bgStart,
      extensions: <ThemeExtension<dynamic>>[palette],
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: palette.inputBg,
        hintStyle: TextStyle(color: palette.textSubtle, fontSize: 13.5),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(99),
          borderSide: BorderSide(color: palette.inputBorder),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(99),
          borderSide: BorderSide(color: palette.accent, width: 1.8),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(99),
          borderSide: BorderSide(color: palette.danger),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: palette.primary,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 15),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(99),
          ),
          textStyle: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}

extension SaksiThemeX on BuildContext {
  SaksiColors get saksi => Theme.of(this).extension<SaksiColors>()!;
  bool get isDarkMode => Theme.of(this).brightness == Brightness.dark;
}
