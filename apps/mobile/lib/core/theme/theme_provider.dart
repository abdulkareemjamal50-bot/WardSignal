import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/app_colors.dart';

class ThemeModeNotifier extends StateNotifier<ThemeMode> {
  static const _storageKey = 'fix9ja_theme_mode';

  ThemeModeNotifier() : super(ThemeMode.system) {
    _loadSavedTheme();
  }

  bool get isDark {
    if (state == ThemeMode.dark) return true;
    if (state == ThemeMode.light) return false;
    return WidgetsBinding.instance.platformDispatcher.platformBrightness == Brightness.dark;
  }

  bool isDarkForBrightness(Brightness platformBrightness) {
    if (state == ThemeMode.dark) return true;
    if (state == ThemeMode.light) return false;
    return platformBrightness == Brightness.dark;
  }

  Future<void> _loadSavedTheme() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_storageKey);
      ThemeMode resolved;
      if (saved == 'dark') {
        resolved = ThemeMode.dark;
      } else if (saved == 'light') {
        resolved = ThemeMode.light;
      } else {
        resolved = ThemeMode.system;
      }
      state = resolved;
      final effectiveDark = isDark;
      AppColors.isDarkMode = effectiveDark;
      applySystemOverlay(effectiveDark);
    } catch (_) {}
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    state = mode;
    final effectiveDark = isDark;
    AppColors.isDarkMode = effectiveDark;
    applySystemOverlay(effectiveDark);
    try {
      final prefs = await SharedPreferences.getInstance();
      final value = mode == ThemeMode.dark
          ? 'dark'
          : (mode == ThemeMode.light ? 'light' : 'system');
      await prefs.setString(_storageKey, value);
    } catch (_) {}
  }

  Future<void> setDarkMode(bool dark) async {
    await setThemeMode(dark ? ThemeMode.dark : ThemeMode.light);
  }

  Future<void> toggleTheme() async {
    await setThemeMode(isDark ? ThemeMode.light : ThemeMode.dark);
  }

  void syncWithPlatformBrightness(Brightness platformBrightness) {
    final effectiveDark = isDarkForBrightness(platformBrightness);
    if (AppColors.isDarkMode != effectiveDark) {
      AppColors.isDarkMode = effectiveDark;
    }
    applySystemOverlay(effectiveDark);
  }

  void applySystemOverlay(bool dark) {
    SystemChrome.setSystemUIOverlayStyle(
      SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: dark ? Brightness.light : Brightness.dark,
        statusBarBrightness: dark ? Brightness.dark : Brightness.light,
        systemNavigationBarColor: Colors.transparent,
        systemNavigationBarDividerColor: Colors.transparent,
        systemNavigationBarIconBrightness: dark ? Brightness.light : Brightness.dark,
      ),
    );
  }
}

final themeModeProvider = StateNotifierProvider<ThemeModeNotifier, ThemeMode>((ref) {
  return ThemeModeNotifier();
});
