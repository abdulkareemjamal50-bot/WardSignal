import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/app_colors.dart';

class ThemeModeNotifier extends StateNotifier<ThemeMode> {
  static const _storageKey = 'fix9ja_theme_mode';

  ThemeModeNotifier() : super(ThemeMode.light) {
    _loadSavedTheme();
  }

  bool get isDark => state == ThemeMode.dark;

  Future<void> _loadSavedTheme() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final saved = prefs.getString(_storageKey);
      final dark = saved == 'dark';
      AppColors.isDarkMode = dark;
      state = dark ? ThemeMode.dark : ThemeMode.light;
      _applySystemOverlay(dark);
    } catch (_) {}
  }

  Future<void> setDarkMode(bool dark) async {
    AppColors.isDarkMode = dark;
    state = dark ? ThemeMode.dark : ThemeMode.light;
    _applySystemOverlay(dark);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_storageKey, dark ? 'dark' : 'light');
    } catch (_) {}
  }

  Future<void> toggleTheme() async {
    await setDarkMode(state != ThemeMode.dark);
  }

  void _applySystemOverlay(bool dark) {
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
