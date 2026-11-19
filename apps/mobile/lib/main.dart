import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'core/routing/app_router.dart';
import 'core/theme/app_theme.dart';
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

class Fix9jaApp extends StatelessWidget {
  const Fix9jaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'Fix9ja',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.light,
      routerConfig: appRouter,
    );
  }
}
