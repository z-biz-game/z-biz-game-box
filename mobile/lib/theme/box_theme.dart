import 'package:material_ui/material_ui.dart';

import '../models/storefront.dart';

/// #rrggbb → Color；非法值退回 fallback。
Color parseHexColor(String hex, [Color fallback = const Color(0xFF8C2F2F)]) {
  final s = hex.trim().replaceFirst('#', '');
  if (s.length != 6 || !RegExp(r'^[0-9a-fA-F]{6}$').hasMatch(s)) return fallback;
  return Color(int.parse('FF$s', radix: 16));
}

class BoxColors {
  final Color paper;
  final Color paper2;
  final Color ink;
  final Color inkSoft;
  final Color rule;
  final Color accent;

  const BoxColors({
    required this.paper,
    required this.paper2,
    required this.ink,
    required this.inkSoft,
    required this.rule,
    required this.accent,
  });

  factory BoxColors.fromTheme(StorefrontTheme t) => BoxColors(
        paper: parseHexColor(t.paper, const Color(0xFFF4EFE3)),
        paper2: parseHexColor(t.paper2, const Color(0xFFEBE4D4)),
        ink: parseHexColor(t.ink, const Color(0xFF16130F)),
        inkSoft: parseHexColor(t.inkSoft, const Color(0xFF4A443A)),
        rule: parseHexColor(t.rule, const Color(0xFF2A251D)),
        accent: parseHexColor(t.accent, const Color(0xFF8C2F2F)),
      );
}

/// 报纸头版风格：纸色底、墨色字、强调色；颜色全部来自服务端 config。
ThemeData buildBoxTheme(StorefrontTheme t) {
  final c = BoxColors.fromTheme(t);
  final scheme = ColorScheme.fromSeed(
    seedColor: c.accent,
    brightness: Brightness.light,
    primary: c.accent,
    onPrimary: Colors.white,
    surface: c.paper,
    onSurface: c.ink,
  );
  final base = ThemeData(useMaterial3: true, colorScheme: scheme);
  return base.copyWith(
    scaffoldBackgroundColor: c.paper,
    dividerColor: c.rule.withValues(alpha: 0.35),
    appBarTheme: AppBarTheme(
      backgroundColor: c.paper,
      foregroundColor: c.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
    ),
    cardTheme: CardThemeData(
      color: c.paper2,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: BorderSide(color: c.rule.withValues(alpha: 0.25)),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: c.paper2,
      indicatorColor: c.accent.withValues(alpha: 0.16),
      elevation: 0,
      labelTextStyle: WidgetStatePropertyAll(TextStyle(fontSize: 12, color: c.ink)),
      iconTheme: WidgetStateProperty.resolveWith(
        (states) => IconThemeData(
          color: states.contains(WidgetState.selected) ? c.accent : c.inkSoft,
        ),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.paper2,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: BorderSide(color: c.rule.withValues(alpha: 0.3)),
      ),
    ),
    chipTheme: base.chipTheme.copyWith(
      backgroundColor: c.paper2,
      selectedColor: c.accent.withValues(alpha: 0.18),
      labelStyle: TextStyle(color: c.ink, fontSize: 12),
      side: BorderSide(color: c.rule.withValues(alpha: 0.25)),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    textTheme: base.textTheme.apply(bodyColor: c.ink, displayColor: c.ink),
  );
}
