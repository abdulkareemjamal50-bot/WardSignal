import 'dart:io';
import '../../../../core/errors/app_failure.dart';
import '../../../../core/storage/cache_storage_service.dart';
import '../../../../core/storage/offline_report_queue.dart';
import '../../domain/repositories/reports_repository.dart';
import '../datasources/reports_remote_datasource.dart';
import '../models/category_model.dart';
import '../models/department_model.dart';
import '../models/report_model.dart';

class ReportsRepositoryImpl implements IReportsRepository {
  final IReportsRemoteDataSource _remoteDataSource;
  final ICacheStorageService _cacheService;
  final OfflineReportQueue _offlineQueue;

  ReportsRepositoryImpl({
    required IReportsRemoteDataSource remoteDataSource,
    required ICacheStorageService cacheService,
    required OfflineReportQueue offlineQueue,
  })  : _remoteDataSource = remoteDataSource,
        _cacheService = cacheService,
        _offlineQueue = offlineQueue;

  @override
  Future<List<ReportModel>> getFeedReports({
    String? search,
    String? status,
    String? categoryId,
    bool forceRefresh = false,
  }) async {
    const cacheKey = 'feed_reports_all';
    final isUnfiltered = (search == null || search.trim().isEmpty) &&
        (status == null || status.trim().isEmpty) &&
        (categoryId == null || categoryId.trim().isEmpty);

    try {
      final reports = await _remoteDataSource.getReports(
        search: search,
        status: status,
        categoryId: categoryId,
      );

      // Only persist the unfiltered feed into offline fallback cache so search
      // queries never overwrite the full community feed cache.
      if (isUnfiltered) {
        await _cacheService.put(
          CacheStorageService.boxFeeds,
          cacheKey,
          reports.map((r) => r.toJson()).toList(),
        );
      }

      return reports;
    } catch (e) {
      // Only fall back to local cache for unfiltered feed loads when offline
      if (isUnfiltered && (e is NetworkFailure || e is SocketException)) {
        final cached = _cacheService.get(CacheStorageService.boxFeeds, cacheKey);
        if (cached is List && cached.isNotEmpty) {
          return cached
              .map((item) => ReportModel.fromJson(Map<String, dynamic>.from(item as Map)))
              .toList();
        }
      }
      rethrow;
    }
  }

  @override
  Future<List<ReportModel>> getMyReports({
    required String reporterId,
    String? reporterEmail,
    bool forceRefresh = false,
  }) async {
    return await _remoteDataSource.getReports(
      reporterId: reporterId,
      reporterEmail: reporterEmail,
    );
  }

  @override
  Future<List<ReportModel>> getStaffReports({
    String? status,
    String? departmentId,
    bool forceRefresh = false,
  }) async {
    return await _remoteDataSource.getReports(
      status: status,
      departmentId: departmentId,
    );
  }

  @override
  Future<ReportModel> getReportDetails(String id) async {
    return await _remoteDataSource.getReportDetails(id);
  }

  @override
  Future<ReportModel> createReport({
    required String title,
    required String description,
    required String categoryId,
    String severity = 'MEDIUM',
    String? publicArea,
    double? latitude,
    double? longitude,
    List<String>? images,
    String? videoUrl,
    String? videoFilePath,
    int? videoDurationSeconds,
    String? audioUrl,
    bool isLive = false,
    String? reporterName,
    String? userEmail,
    String? userId,
  }) async {
    try {
      final report = await _remoteDataSource.createReport(
        title: title,
        description: description,
        categoryId: categoryId,
        severity: severity,
        publicArea: publicArea,
        latitude: latitude,
        longitude: longitude,
        images: images,
        videoUrl: videoUrl,
        videoFilePath: videoFilePath,
        videoDurationSeconds: videoDurationSeconds,
        audioUrl: audioUrl,
        isLive: isLive,
        reporterName: reporterName,
        userEmail: userEmail,
        userId: userId,
      );
      return report;
    } catch (e) {
      // Only queue offline for genuine network/connectivity failures — never for 400/401/403/500 server rejections
      if (e is NetworkFailure || e is SocketException) {
        await _offlineQueue.enqueueReport({
        'title': title,
        'description': description,
        'categoryId': categoryId,
        'severity': severity,
        'publicArea': publicArea,
        'latitude': latitude,
        'longitude': longitude,
        'images': images,
        'videoUrl': videoUrl,
        'videoFilePath': videoFilePath,
        'videoDurationSeconds': videoDurationSeconds,
        'audioUrl': audioUrl,
        'isLive': isLive,
        'reporterName': reporterName,
        'userEmail': userEmail,
        'userId': userId,
        });
      }
      rethrow;
    }
  }

  @override
  Future<List<ReportCommentModel>> addComment(
    String reportId,
    String content, {
    String? userName,
    String? userEmail,
    String? userId,
  }) async {
    return await _remoteDataSource.addComment(
      reportId,
      content,
      userName: userName,
      userEmail: userEmail,
      userId: userId,
    );
  }

  @override
  Future<void> deleteReport(String reportId) async {
    await _remoteDataSource.deleteReport(reportId);
  }

  @override
  Future<List<ReportCommentModel>> editComment(
      String reportId, String commentId, String content) async {
    return await _remoteDataSource.editComment(reportId, commentId, content);
  }

  @override
  Future<List<ReportCommentModel>> deleteComment(String reportId, String commentId) async {
    return await _remoteDataSource.deleteComment(reportId, commentId);
  }

  @override
  Future<void> flagContent(
    String reportId, {
    required String category,
    String? reason,
    String? commentId,
  }) async {
    await _remoteDataSource.flagContent(
      reportId,
      category: category,
      reason: reason,
      commentId: commentId,
    );
  }

  @override
  Future<Map<String, dynamic>> reactToReport(String reportId, String reactionType) async {
    return await _remoteDataSource.reactToReport(reportId, reactionType);
  }

  @override
  Future<int> supportReport(String reportId) async {
    return await _remoteDataSource.supportReport(reportId);
  }

  @override
  Future<ReportModel> updateStatus(String reportId, String status, {String? note}) async {
    return await _remoteDataSource.updateStatus(reportId, status, note: note);
  }

  @override
  Future<ReportModel> assignReport(String reportId, {String? assignedStaffId, String? departmentId}) async {
    return await _remoteDataSource.assignReport(
      reportId,
      assignedStaffId: assignedStaffId,
      departmentId: departmentId,
    );
  }

  @override
  Future<List<InternalNoteModel>> getInternalNotes(String reportId) async {
    return await _remoteDataSource.getInternalNotes(reportId);
  }

  @override
  Future<List<InternalNoteModel>> addInternalNote(String reportId, String content) async {
    return await _remoteDataSource.addInternalNote(reportId, content);
  }

  @override
  Future<List<PublicResponseModel>> addPublicResponse(String reportId, String content) async {
    return await _remoteDataSource.addPublicResponse(reportId, content);
  }

  @override
  Future<List<CategoryModel>> getCategories({bool forceRefresh = false}) async {
    const cacheKey = 'meta_categories';

    try {
      final categories = await _remoteDataSource.getCategories();
      await _cacheService.put(
        CacheStorageService.boxMetadata,
        cacheKey,
        categories.map((c) => c.toJson()).toList(),
      );
      return categories;
    } catch (_) {
      final cached = _cacheService.get(CacheStorageService.boxMetadata, cacheKey);
      if (cached is List && cached.isNotEmpty) {
        return cached
            .map((c) => CategoryModel.fromJson(Map<String, dynamic>.from(c as Map)))
            .toList();
      }
      rethrow;
    }
  }

  @override
  Future<List<DepartmentModel>> getDepartments({bool forceRefresh = false}) async {
    return await _remoteDataSource.getDepartments();
  }

  @override
  Future<Map<String, dynamic>> getStats() async {
    return await _remoteDataSource.getStats();
  }

  @override
  Future<void> pushLiveFrame(String reportId, String frameDataUrl) async {
    return await _remoteDataSource.pushLiveFrame(reportId, frameDataUrl);
  }

  @override
  Future<List<int>?> fetchLiveFrameBytes(String reportId, {int? seq}) async {
    return await _remoteDataSource.fetchLiveFrameBytes(reportId, seq: seq);
  }

  @override
  Future<ReportModel> endLiveBroadcast(
    String reportId, {
    bool expectingReplay = false,
    int? durationSeconds,
  }) async {
    return await _remoteDataSource.endLiveBroadcast(
      reportId,
      expectingReplay: expectingReplay,
      durationSeconds: durationSeconds,
    );
  }

  @override
  Future<ReportModel> uploadReplayVideo(
    String reportId, {
    required List<String> filePaths,
    int? durationSeconds,
    String? title,
    String? description,
    void Function(double progress)? onProgress,
  }) async {
    return await _remoteDataSource.uploadReplayVideo(
      reportId,
      filePaths: filePaths,
      durationSeconds: durationSeconds,
      title: title,
      description: description,
      onProgress: onProgress,
    );
  }

  @override
  Future<ReportModel> updateLiveMedia(
    String reportId, {
    String? videoUrl,
    List<String>? videoSegments,
    List<String>? images,
    bool? isLive,
    String? title,
    String? description,
  }) async {
    return await _remoteDataSource.updateLiveMedia(
      reportId,
      videoUrl: videoUrl,
      videoSegments: videoSegments,
      images: images,
      isLive: isLive,
      title: title,
      description: description,
    );
  }

  @override
  Future<Map<String, dynamic>> getLiveState(String reportId, {String? viewerId, String? guestId}) async {
    return await _remoteDataSource.getLiveState(reportId, viewerId: viewerId, guestId: guestId);
  }

  @override
  Future<Map<String, dynamic>> joinLive(String reportId, {String? viewerName, String? viewerAvatar, String? guestId}) async {
    return await _remoteDataSource.joinLive(reportId, viewerName: viewerName, viewerAvatar: viewerAvatar, guestId: guestId);
  }

  @override
  Future<void> leaveLive(String reportId, {String? viewerId, String? guestId}) async {
    return await _remoteDataSource.leaveLive(reportId, viewerId: viewerId, guestId: guestId);
  }

  @override
  Future<void> syncOfflineReports() async {
    if (_offlineQueue.isSyncing) return;
    _offlineQueue.setSyncing(true);
    try {
      await _offlineQueue.loadQueue();
      final items = _offlineQueue.items
          .where((i) =>
              i.status == QueueSyncStatus.pendingSync ||
              i.status == QueueSyncStatus.failed)
          .toList();

      for (final item in items) {
        await _offlineQueue.updateStatus(item.id, QueueSyncStatus.syncing);
        try {
          final payload = item.payload;
          final rawLat = payload['latitude'];
          final rawLng = payload['longitude'];
          final queuedVideoPath = payload['videoFilePath']?.toString();
          final validQueuedVideoPath =
              (queuedVideoPath != null && queuedVideoPath.isNotEmpty && File(queuedVideoPath).existsSync())
                  ? queuedVideoPath
                  : null;
          final rawDur = payload['videoDurationSeconds'];
          await _remoteDataSource.createReport(
            title: (payload['title'] ?? 'Civic Report').toString(),
            description: (payload['description'] ?? '').toString(),
            categoryId: (payload['categoryId'] ?? '1').toString(),
            severity: (payload['severity'] ?? 'MEDIUM').toString(),
            publicArea: payload['publicArea']?.toString(),
            latitude: rawLat is num ? rawLat.toDouble() : double.tryParse(rawLat?.toString() ?? ''),
            longitude: rawLng is num ? rawLng.toDouble() : double.tryParse(rawLng?.toString() ?? ''),
            images: (payload['images'] as List?)?.map((e) => e.toString()).toList(),
            videoUrl: payload['videoUrl']?.toString(),
            videoFilePath: validQueuedVideoPath,
            videoDurationSeconds: rawDur is num ? rawDur.toInt() : int.tryParse(rawDur?.toString() ?? ''),
            audioUrl: payload['audioUrl']?.toString(),
            isLive: payload['isLive'] == true,
            reporterName: payload['reporterName']?.toString(),
            userEmail: payload['userEmail']?.toString(),
            userId: payload['userId']?.toString(),
          );
          // Successfully synced — remove permanently from Hive & memory queue
          await _offlineQueue.updateStatus(item.id, QueueSyncStatus.synced);
        } catch (e) {
          final isNetwork = e is NetworkFailure || e is SocketException;
          if (!isNetwork || item.retryCount >= 3) {
            // Unrecoverable validation/server error or max retries reached: remove so banner does not stick forever
            await _offlineQueue.removeItem(item.id);
          } else {
            await _offlineQueue.updateStatus(
              item.id,
              QueueSyncStatus.failed,
              error: e.toString(),
            );
          }
        }
      }
    } finally {
      _offlineQueue.setSyncing(false);
    }
  }
}
