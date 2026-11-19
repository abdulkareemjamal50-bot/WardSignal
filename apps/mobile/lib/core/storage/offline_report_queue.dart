import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:uuid/uuid.dart';

enum QueueSyncStatus {
  pendingSync,
  syncing,
  synced,
  failed,
}

class QueuedReportItem {
  final String id;
  final Map<String, dynamic> payload;
  final DateTime createdAt;
  final QueueSyncStatus status;
  final int retryCount;
  final String? lastError;

  QueuedReportItem({
    required this.id,
    required this.payload,
    required this.createdAt,
    this.status = QueueSyncStatus.pendingSync,
    this.retryCount = 0,
    this.lastError,
  });

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'payload': payload,
      'createdAt': createdAt.toIso8601String(),
      'status': status.name,
      'retryCount': retryCount,
      'lastError': lastError,
    };
  }

  factory QueuedReportItem.fromMap(Map<String, dynamic> map) {
    return QueuedReportItem(
      id: map['id'] as String,
      payload: Map<String, dynamic>.from(map['payload'] as Map),
      createdAt: DateTime.parse(map['createdAt'] as String),
      status: QueueSyncStatus.values.firstWhere(
        (e) => e.name == map['status'],
        orElse: () => QueueSyncStatus.pendingSync,
      ),
      retryCount: map['retryCount'] as int? ?? 0,
      lastError: map['lastError'] as String?,
    );
  }

  QueuedReportItem copyWith({
    QueueSyncStatus? status,
    int? retryCount,
    String? lastError,
  }) {
    return QueuedReportItem(
      id: id,
      payload: payload,
      createdAt: createdAt,
      status: status ?? this.status,
      retryCount: retryCount ?? this.retryCount,
      lastError: lastError ?? this.lastError,
    );
  }
}

class OfflineReportQueue extends ChangeNotifier {
  static const String boxName = 'fix9ja_offline_report_queue';
  final _uuid = const Uuid();

  List<QueuedReportItem> _items = [];
  List<QueuedReportItem> get items => List.unmodifiable(_items);

  int get pendingCount => _items.where((i) => i.status == QueueSyncStatus.pendingSync || i.status == QueueSyncStatus.failed).length;

  Future<void> loadQueue() async {
    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    final rawList = box.values.toList();
    _items = rawList.map((item) {
      if (item is String) {
        return QueuedReportItem.fromMap(jsonDecode(item) as Map<String, dynamic>);
      }
      return QueuedReportItem.fromMap(Map<String, dynamic>.from(item as Map));
    }).toList();
    notifyListeners();
  }

  Future<String> enqueueReport(Map<String, dynamic> payload) async {
    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    final id = _uuid.v4();
    final item = QueuedReportItem(
      id: id,
      payload: payload,
      createdAt: DateTime.now(),
      status: QueueSyncStatus.pendingSync,
    );

    await box.put(id, jsonEncode(item.toMap()));
    _items.add(item);
    notifyListeners();
    return id;
  }

  Future<void> updateStatus(String id, QueueSyncStatus status, {String? error}) async {
    final index = _items.indexWhere((i) => i.id == id);
    if (index == -1) return;

    final current = _items[index];
    final updated = current.copyWith(
      status: status,
      retryCount: status == QueueSyncStatus.failed ? current.retryCount + 1 : current.retryCount,
      lastError: error,
    );

    _items[index] = updated;

    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    if (status == QueueSyncStatus.synced) {
      // Remove synced item from offline queue
      await box.delete(id);
      _items.removeAt(index);
    } else {
      await box.put(id, jsonEncode(updated.toMap()));
    }

    notifyListeners();
  }

  Future<void> removeItem(String id) async {
    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    await box.delete(id);
    _items.removeWhere((i) => i.id == id);
    notifyListeners();
  }

  Future<void> clearAll() async {
    final box = Hive.isBoxOpen(boxName) ? Hive.box(boxName) : await Hive.openBox(boxName);
    await box.clear();
    _items.clear();
    notifyListeners();
  }
}
