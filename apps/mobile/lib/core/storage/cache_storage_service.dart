import 'dart:convert';
import 'package:hive_flutter/hive_flutter.dart';

abstract class ICacheStorageService {
  Future<void> init();
  Future<void> put(String boxName, String key, dynamic value);
  dynamic get(String boxName, String key, {dynamic defaultValue});
  Future<void> delete(String boxName, String key);
  Future<void> clearBox(String boxName);
}

class CacheStorageService implements ICacheStorageService {
  static const String boxFeeds = 'fix9ja_cache_feeds';
  static const String boxMetadata = 'fix9ja_cache_metadata';
  static const String boxOfflineQueue = 'fix9ja_offline_report_queue';

  @override
  Future<void> init() async {
    await Hive.initFlutter();
    await Hive.openBox(boxFeeds);
    await Hive.openBox(boxMetadata);
    await Hive.openBox(boxOfflineQueue);
  }

  @override
  Future<void> put(String boxName, String key, dynamic value) async {
    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    if (value is Map || value is List) {
      await box.put(key, jsonEncode(value));
    } else {
      await box.put(key, value);
    }
  }

  @override
  dynamic get(String boxName, String key, {dynamic defaultValue}) {
    if (!Hive.isBoxOpen(boxName)) return defaultValue;
    final box = Hive.box(boxName);
    final val = box.get(key, defaultValue: defaultValue);
    if (val is String) {
      try {
        if ((val.startsWith('{') && val.endsWith('}')) || (val.startsWith('[') && val.endsWith(']'))) {
          return jsonDecode(val);
        }
      } catch (_) {
        return val;
      }
    }
    return val;
  }

  @override
  Future<void> delete(String boxName, String key) async {
    if (Hive.isBoxOpen(boxName)) {
      await Hive.box(boxName).delete(key);
    }
  }

  @override
  Future<void> clearBox(String boxName) async {
    if (Hive.isBoxOpen(boxName)) {
      await Hive.box(boxName).clear();
    }
  }
}
