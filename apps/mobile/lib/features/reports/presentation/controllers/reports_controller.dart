import 'dart:math' as math;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import '../../../../core/storage/cache_storage_service.dart';
import '../../../../core/storage/offline_report_queue.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../data/datasources/reports_remote_datasource.dart';
import '../../data/models/category_model.dart';
import '../../data/models/department_model.dart';
import '../../data/models/report_model.dart';
import '../../data/repositories/reports_repository_impl.dart';
import '../../domain/repositories/reports_repository.dart';

final cacheStorageServiceProvider = Provider<ICacheStorageService>((ref) {
  return CacheStorageService();
});

final offlineReportQueueProvider = ChangeNotifierProvider<OfflineReportQueue>((ref) {
  final queue = OfflineReportQueue();
  queue.loadQueue();
  return queue;
});

final reportsRemoteDataSourceProvider = Provider<IReportsRemoteDataSource>((ref) {
  final dioClient = ref.watch(dioClientProvider);
  return ReportsRemoteDataSource(dioClient);
});

final reportsRepositoryProvider = Provider<IReportsRepository>((ref) {
  final remote = ref.watch(reportsRemoteDataSourceProvider);
  final cache = ref.watch(cacheStorageServiceProvider);
  final queue = ref.read(offlineReportQueueProvider);
  return ReportsRepositoryImpl(
    remoteDataSource: remote,
    cacheService: cache,
    offlineQueue: queue,
  );
});

final categoriesProvider = FutureProvider<List<CategoryModel>>((ref) async {
  final repo = ref.watch(reportsRepositoryProvider);
  return await repo.getCategories();
});

final departmentsProvider = FutureProvider<List<DepartmentModel>>((ref) async {
  final repo = ref.watch(reportsRepositoryProvider);
  return await repo.getDepartments();
});

class FeedFilterState {
  final String? selectedCategoryName;
  final String? selectedCategoryId;
  final String selectedHub;
  final String selectedState;
  final String searchQuery;
  final String statusFilter; // 'ALL', 'IN_PROGRESS', 'RESOLVED', 'SUBMITTED'
  final String sortBy; // 'newest', 'supported', 'urgency', 'solved'
  final String userArea;
  final double? userLat;
  final double? userLng;

  const FeedFilterState({
    this.selectedCategoryName,
    this.selectedCategoryId,
    this.selectedHub = 'NG All Nigeria',
    this.selectedState = 'All 36 States + FCT',
    this.searchQuery = '',
    this.statusFilter = 'ALL',
    this.sortBy = 'newest',
    this.userArea = '',
    this.userLat,
    this.userLng,
  });

  FeedFilterState copyWith({
    String? selectedCategoryName,
    String? selectedCategoryId,
    String? selectedHub,
    String? selectedState,
    String? searchQuery,
    String? statusFilter,
    String? sortBy,
    String? userArea,
    double? userLat,
    double? userLng,
    bool clearCategory = false,
  }) {
    return FeedFilterState(
      selectedCategoryName: clearCategory ? null : (selectedCategoryName ?? this.selectedCategoryName),
      selectedCategoryId: clearCategory ? null : (selectedCategoryId ?? this.selectedCategoryId),
      selectedHub: selectedHub ?? this.selectedHub,
      selectedState: selectedState ?? this.selectedState,
      searchQuery: searchQuery ?? this.searchQuery,
      statusFilter: statusFilter ?? this.statusFilter,
      sortBy: sortBy ?? this.sortBy,
      userArea: userArea ?? this.userArea,
      userLat: userLat ?? this.userLat,
      userLng: userLng ?? this.userLng,
    );
  }
}

class FeedReportsState {
  final List<ReportModel> reports;
  final bool isLoading;
  final String? errorMessage;
  final FeedFilterState filters;

  const FeedReportsState({
    this.reports = const [],
    this.isLoading = false,
    this.errorMessage,
    this.filters = const FeedFilterState(),
  });

  int get totalCount => reports.length;
  int get inProgressCount => reports.where((r) => r.status == 'IN_PROGRESS').length;
  int get resolvedCount => reports.where((r) => r.status == 'RESOLVED' || r.status == 'CLOSED').length;
  int get awaitingCount => reports.where((r) => r.status == 'SUBMITTED' || r.status == 'ACKNOWLEDGED').length;

  List<ReportModel> get filteredReports {
    var result = List<ReportModel>.from(reports);

    // Filter by category
    if (filters.selectedCategoryId != null && filters.selectedCategoryId!.isNotEmpty) {
      result = result.where((r) => r.categoryId == filters.selectedCategoryId).toList();
    } else if (filters.selectedCategoryName != null && filters.selectedCategoryName != 'All' && filters.selectedCategoryName != 'All Feed') {
      final queryCat = filters.selectedCategoryName!.toLowerCase();
      result = result.where((r) {
        final cat = r.categoryName?.toLowerCase() ?? '';
        return cat.contains(queryCat) || queryCat.contains(cat);
      }).toList();
    }

    // Filter by Nigerian State if selected
    if (filters.selectedState != 'All 36 States + FCT' && filters.selectedState != 'NG All 36 States + FCT') {
      final stateQ = filters.selectedState.toLowerCase();
      result = result.where((r) {
        final area = (r.publicArea ?? '').toLowerCase();
        return area.contains(stateQ);
      }).toList();
    }

    // Filter by hub
    if (filters.selectedHub != 'NG All Nigeria') {
      final hubQuery = filters.selectedHub.toLowerCase();
      result = result.where((r) {
        final area = (r.publicArea ?? '').toLowerCase();
        if (hubQuery.contains('abuja')) return area.contains('abuja') || area.contains('fct');
        if (hubQuery.contains('lagos')) return area.contains('lagos') || area.contains('ikeja') || area.contains('lekki') || area.contains('yaba') || area.contains('allen');
        if (hubQuery.contains('rivers') || hubQuery.contains('ph')) return area.contains('rivers') || area.contains('port harcourt') || area.contains('ph');
        if (hubQuery.contains('kano')) return area.contains('kano');
        if (hubQuery.contains('oyo') || hubQuery.contains('ibadan')) return area.contains('oyo') || area.contains('ibadan');
        if (hubQuery.contains('enugu')) return area.contains('enugu');
        return true;
      }).toList();
    }

    // Filter by status tab
    if (filters.statusFilter != 'ALL') {
      if (filters.statusFilter == 'IN_PROGRESS') {
        result = result.where((r) => r.status == 'IN_PROGRESS').toList();
      } else if (filters.statusFilter == 'RESOLVED') {
        result = result.where((r) => r.status == 'RESOLVED' || r.status == 'CLOSED').toList();
      } else if (filters.statusFilter == 'SUBMITTED') {
        result = result.where((r) => r.status == 'SUBMITTED' || r.status == 'ACKNOWLEDGED').toList();
      }
    }

    // Filter by search query
    if (filters.searchQuery.trim().isNotEmpty) {
      final q = filters.searchQuery.toLowerCase();
      result = result.where((r) {
        return r.title.toLowerCase().contains(q) ||
            r.description.toLowerCase().contains(q) ||
            (r.publicArea ?? '').toLowerCase().contains(q) ||
            (r.categoryName ?? '').toLowerCase().contains(q);
      }).toList();
    }

    // Sorting
    if (filters.sortBy == 'supported') {
      result.sort((a, b) => b.supportCount.compareTo(a.supportCount));
    } else if (filters.sortBy == 'urgency') {
      int severityWeight(String s) {
        switch (s.toUpperCase()) {
          case 'CRITICAL':
            return 4;
          case 'HIGH':
            return 3;
          case 'MEDIUM':
            return 2;
          default:
            return 1;
        }
      }
      result.sort((a, b) => severityWeight(b.severity).compareTo(severityWeight(a.severity)));
    } else if (filters.sortBy == 'solved') {
      result.sort((a, b) {
        final aSolved = (a.status == 'RESOLVED' || a.status == 'CLOSED') ? 1 : 0;
        final bSolved = (b.status == 'RESOLVED' || b.status == 'CLOSED') ? 1 : 0;
        return bSolved.compareTo(aSolved);
      });
    } else {
      // Automatic GPS & community nearby-first sorting (just like Facebook/Instagram)
      double distanceKm(double lat1, double lng1, double lat2, double lng2) {
        const r = 6371.0;
        final dLat = (lat2 - lat1) * math.pi / 180.0;
        final dLng = (lng2 - lng1) * math.pi / 180.0;
        final a = math.sin(dLat / 2) * math.sin(dLat / 2) +
            math.cos(lat1 * math.pi / 180.0) *
                math.cos(lat2 * math.pi / 180.0) *
                math.sin(dLng / 2) *
                math.sin(dLng / 2);
        return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a));
      }

      int areaMatchTier(ReportModel r) {
        // Freshly created posts (within the last 6 hours) always appear at the very top of the feed like Facebook & Instagram
        if (r.createdAt != null) {
          final ageHours = DateTime.now().difference(r.createdAt!.toLocal()).inHours;
          if (ageHours <= 6) return 0;
        }
        final uLat = filters.userLat;
        final uLng = filters.userLng;
        if (uLat != null && uLng != null && r.latitude != null && r.longitude != null) {
          final dist = distanceKm(uLat, uLng, r.latitude!, r.longitude!);
          if (dist <= 45) return 0;
          if (dist <= 180) return 1;
        }
        final uArea = filters.userArea.trim().toLowerCase();
        if (uArea.isNotEmpty) {
          final hay = '${r.publicArea ?? ''} ${r.title} ${r.description}'.toLowerCase();
          final tokens = uArea.split(RegExp(r'[\s,/()-]+')).where((w) => w.length >= 4);
          for (final t in tokens) {
            if (hay.contains(t)) return 0;
          }
        }
        return 2;
      }

      result.sort((a, b) {
        if (filters.selectedState == 'All 36 States + FCT' &&
            filters.selectedHub == 'NG All Nigeria' &&
            filters.searchQuery.trim().isEmpty &&
            (filters.userArea.trim().isNotEmpty || (filters.userLat != null && filters.userLng != null))) {
          final tierA = areaMatchTier(a);
          final tierB = areaMatchTier(b);
          if (tierA != tierB) return tierA.compareTo(tierB);
        }
        final aTime = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bTime = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bTime.compareTo(aTime);
      });
    }

    return result;
  }

  FeedReportsState copyWith({
    List<ReportModel>? reports,
    bool? isLoading,
    String? errorMessage,
    FeedFilterState? filters,
    bool clearError = false,
  }) {
    return FeedReportsState(
      reports: reports ?? this.reports,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      filters: filters ?? this.filters,
    );
  }
}

class FeedReportsNotifier extends StateNotifier<FeedReportsState> {
  final IReportsRepository _repository;
  final Ref _ref;

  FeedReportsNotifier(this._repository, this._ref, {String initialUserArea = ''})
      : super(FeedReportsState(filters: FeedFilterState(userArea: initialUserArea))) {
    loadReports();
    _detectBackgroundGps();
  }

  Future<void> _detectBackgroundGps() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) return;
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.whileInUse || permission == LocationPermission.always) {
        final pos = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.low,
        timeLimit: const Duration(seconds: 6),
);
        if (mounted) {
          state = state.copyWith(
            filters: state.filters.copyWith(
              userLat: pos.latitude,
              userLng: pos.longitude,
            ),
          );
        }
      }
    } catch (_) {
      // Silently ignore if GPS is unavailable
    }
  }

  void setUserArea(String area) {
    state = state.copyWith(
      filters: state.filters.copyWith(userArea: area),
    );
  }

  Future<void> loadReports({bool forceRefresh = false}) async {
    // Only show full loading state on initial empty feed — never flash loading on reload or new post
    if (state.reports.isEmpty) {
      state = state.copyWith(isLoading: true, clearError: true);
    } else if (state.errorMessage != null) {
      state = state.copyWith(clearError: true);
    }
    try {
      // Auto-sync any queued offline reports seamlessly now that server is reachable
      final offlineQueue = _ref.read(offlineReportQueueProvider);
      if (offlineQueue.pendingCount > 0 && !offlineQueue.isSyncing) {
        await _repository.syncOfflineReports();
      }
      final reports = await _repository.getFeedReports(forceRefresh: forceRefresh);
      state = state.copyWith(reports: reports, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  void prependReport(ReportModel report) {
    final next = [
      report,
      ...state.reports.where((r) => r.id != report.id),
    ];
    state = state.copyWith(reports: next, isLoading: false, clearError: true);
  }

  Future<bool> addCommentInline(String reportId, String content) async {
    final trimmed = content.trim();
    if (trimmed.isEmpty) return false;
    try {
      final user = _ref.read(authNotifierProvider).user;
      final updatedComments = await _repository.addComment(
        reportId,
        trimmed,
        userName: user?.name,
        userEmail: user?.email,
        userId: user?.id,
      );
      final updated = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(
            comments: updatedComments,
            commentsCount: updatedComments.length,
          );
        }
        return r;
      }).toList();
      state = state.copyWith(reports: updated);
      return true;
    } catch (e) {
      state = state.copyWith(
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> editCommentInline(
      String reportId, String commentId, String content) async {
    try {
      final updatedComments =
          await _repository.editComment(reportId, commentId, content);
      final updated = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(
            comments: updatedComments,
            commentsCount: updatedComments.length,
          );
        }
        return r;
      }).toList();
      state = state.copyWith(reports: updated);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> deleteCommentInline(String reportId, String commentId) async {
    try {
      final updatedComments = await _repository.deleteComment(reportId, commentId);
      final updated = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(
            comments: updatedComments,
            commentsCount: updatedComments.length,
          );
        }
        return r;
      }).toList();
      state = state.copyWith(reports: updated);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> flagContent(
    String reportId, {
    required String category,
    String? reason,
    String? commentId,
  }) async {
    try {
      await _repository.flagContent(
        reportId,
        category: category,
        reason: reason,
        commentId: commentId,
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  void setCategory(String? categoryId, String? categoryName) {
    state = state.copyWith(
      filters: state.filters.copyWith(
        selectedCategoryId: categoryId,
        selectedCategoryName: categoryName,
        clearCategory: categoryId == null && categoryName == null,
      ),
    );
  }

  void setHub(String hub) {
    state = state.copyWith(
      filters: state.filters.copyWith(selectedHub: hub),
    );
  }

  void setStateFilter(String stateName) {
    state = state.copyWith(
      filters: state.filters.copyWith(selectedState: stateName),
    );
  }

  void setStatusFilter(String status) {
    state = state.copyWith(
      filters: state.filters.copyWith(statusFilter: status),
    );
  }

  void setSortBy(String sortBy) {
    state = state.copyWith(
      filters: state.filters.copyWith(sortBy: sortBy),
    );
  }

  void setSearchQuery(String query) {
    state = state.copyWith(
      filters: state.filters.copyWith(searchQuery: query),
    );
  }

  Future<void> reactToReport(String reportId, String reactionType) async {
    final previousReports = state.reports;
    final updated = state.reports.map((r) {
      if (r.id == reportId) {
        final currentCount = r.reactions[reactionType] ?? 0;
        final newReactions = Map<String, int>.from(r.reactions);
        newReactions[reactionType] = currentCount + 1;
        return r.copyWith(
          reactions: newReactions,
          reactionsCount: r.reactionsCount + 1,
        );
      }
      return r;
    }).toList();

    state = state.copyWith(reports: updated);

    try {
      final res = await _repository.reactToReport(reportId, reactionType);
      if (res['reactions'] is Map) {
        final serverMap = <String, int>{};
        (res['reactions'] as Map).forEach((k, v) {
          serverMap[k.toString()] = int.tryParse(v.toString()) ?? 0;
        });
        final synced = state.reports.map((r) {
          if (r.id == reportId) {
            return r.copyWith(
              reactions: serverMap,
              reactionsCount: int.tryParse(res['reactionsCount']?.toString() ?? '') ?? r.reactionsCount,
            );
          }
          return r;
        }).toList();
        state = state.copyWith(reports: synced);
      }
    } catch (e) {
      state = state.copyWith(
        reports: previousReports,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  Future<void> supportReport(String reportId) async {
    final previousReports = state.reports;
    final updated = state.reports.map((r) {
      if (r.id == reportId) {
        return r.copyWith(supportCount: r.supportCount + 1);
      }
      return r;
    }).toList();

    state = state.copyWith(reports: updated);

    try {
      final newCount = await _repository.supportReport(reportId);
      final synced = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(supportCount: newCount);
        }
        return r;
      }).toList();
      state = state.copyWith(reports: synced);
    } catch (e) {
      state = state.copyWith(
        reports: previousReports,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }
}

final feedReportsProvider = StateNotifierProvider<FeedReportsNotifier, FeedReportsState>((ref) {
  final repo = ref.watch(reportsRepositoryProvider);
  final authState = ref.watch(authNotifierProvider);
  final userCommunity = authState.user?.community ?? '';
  return FeedReportsNotifier(repo, ref, initialUserArea: userCommunity);
});

// My Reports Provider
class MyReportsState {
  final List<ReportModel> activeReports;
  final List<ReportModel> resolvedReports;
  final bool isLoading;
  final String? errorMessage;

  const MyReportsState({
    this.activeReports = const [],
    this.resolvedReports = const [],
    this.isLoading = false,
    this.errorMessage,
  });

  MyReportsState copyWith({
    List<ReportModel>? activeReports,
    List<ReportModel>? resolvedReports,
    bool? isLoading,
    String? errorMessage,
    bool clearError = false,
  }) {
    return MyReportsState(
      activeReports: activeReports ?? this.activeReports,
      resolvedReports: resolvedReports ?? this.resolvedReports,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

class MyReportsNotifier extends StateNotifier<MyReportsState> {
  final IReportsRepository _repository;
  final Ref _ref;

  MyReportsNotifier(this._repository, this._ref) : super(const MyReportsState()) {
    loadMyReports();
  }

  Future<void> loadMyReports({bool forceRefresh = false}) async {
    final user = _ref.read(authNotifierProvider).user;
    if (user == null) {
      state = const MyReportsState();
      return;
    }

    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final reports = await _repository.getMyReports(
        reporterId: user.id,
        reporterEmail: user.email,
        forceRefresh: forceRefresh,
      );

      final active = reports.where((r) => r.status != 'RESOLVED' && r.status != 'CLOSED').toList();
      final resolved = reports.where((r) => r.status == 'RESOLVED' || r.status == 'CLOSED').toList();

      state = state.copyWith(
        activeReports: active,
        resolvedReports: resolved,
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }
}

final myReportsProvider = StateNotifierProvider<MyReportsNotifier, MyReportsState>((ref) {
  final repo = ref.watch(reportsRepositoryProvider);
  return MyReportsNotifier(repo, ref);
});
