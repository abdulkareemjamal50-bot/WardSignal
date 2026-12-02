import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'core/constants/app_colors.dart';
import 'core/routing/app_router.dart';
import 'core/services/firebase_service.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/theme_provider.dart';
import 'core/storage/cache_storage_service.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Full edge-to-edge phone screen layout like top modern apps
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
      statusBarBrightness: Brightness.light,
      systemNavigationBarColor: Colors.transparent,
      systemNavigationBarDividerColor: Colors.transparent,
      systemNavigationBarIconBrightness: Brightness.dark,
    ),
  );

  // Initialize Firebase Core (Android google-services.json) safely
  await Fix9jaFirebaseService.ensureInitialized();

  // Initialize structured local cache (Hive)
  await Hive.initFlutter();
  await Hive.openBox(CacheStorageService.boxFeeds);
  final metaBox = await Hive.openBox(CacheStorageService.boxMetadata);
  await Hive.openBox(CacheStorageService.boxOfflineQueue);
  await metaBox.delete('fix9ja_server_base_url');

  runApp(
    const ProviderScope(
      child: Fix9jaApp(),
    ),
  );
}

class Fix9jaApp extends ConsumerWidget {
  const Fix9jaApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final themeMode = ref.watch(themeModeProvider);
    final platformBrightness =
        WidgetsBinding.instance.platformDispatcher.platformBrightness;
    AppColors.isDarkMode = themeMode == ThemeMode.dark ||
        (themeMode == ThemeMode.system && platformBrightness == Brightness.dark);
    return MaterialApp.router(
      title: 'Fix9ja',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: themeMode,
      builder: (ctx, child) {
        final activeDark = Theme.of(ctx).brightness == Brightness.dark;
        AppColors.isDarkMode = activeDark;
        return child ?? const SizedBox.shrink();
      },
      routerConfig: appRouter,
    );
  }
}
