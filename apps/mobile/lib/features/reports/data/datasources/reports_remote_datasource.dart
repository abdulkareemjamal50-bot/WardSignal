import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import '../../../../core/network/dio_client.dart';
import '../models/category_model.dart';
import '../models/department_model.dart';
import '../models/report_model.dart';

abstract class IReportsRemoteDataSource {
  Future<List<ReportModel>> getReports({
    String? search,
    String? status,
    String? categoryId,
    String? reporterId,
    String? reporterEmail,
    String? departmentId,
    int limit = 20,
    int offset = 0,
  });
  Future<ReportModel> getReportDetails(String id);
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
  });
  Future<List<ReportCommentModel>> addComment(
    String reportId,
    String content, {
    String? userName,
    String? userEmail,
    String? userId,
  });
  Future<List<ReportCommentModel>> editComment(
      String reportId, String commentId, String content);
  Future<List<ReportCommentModel>> deleteComment(String reportId, String commentId);
  Future<void> flagContent(
    String reportId, {
    required String category,
    String? reason,
    String? commentId,
  });
  Future<void> deleteReport(String reportId);
  Future<Map<String, dynamic>> reactToReport(String reportId, String reactionType);
  Future<int> supportReport(String reportId);
  Future<ReportModel> updateStatus(String reportId, String status, {String? note});
  Future<ReportModel> assignReport(String reportId, {String? assignedStaffId, String? departmentId});
  Future<List<InternalNoteModel>> getInternalNotes(String reportId);
  Future<List<InternalNoteModel>> addInternalNote(String reportId, String content);
  Future<List<PublicResponseModel>> addPublicResponse(String reportId, String content);
  Future<List<CategoryModel>> getCategories();
  Future<List<DepartmentModel>> getDepartments();
  Future<Map<String, dynamic>> getStats();
  Future<void> pushLiveFrame(String reportId, String frameDataUrl);
  Future<List<int>?> fetchLiveFrameBytes(String reportId, {int? seq});
  Future<ReportModel> endLiveBroadcast(
    String reportId, {
    bool expectingReplay = false,
    int? durationSeconds,
  });
  Future<ReportModel> uploadReplayVideo(
    String reportId, {
    required List<String> filePaths,
    int? durationSeconds,
    String? title,
    String? description,
    void Function(double progress)? onProgress,
  });
  Future<ReportModel> updateLiveMedia(
    String reportId, {
    String? videoUrl,
    List<String>? videoSegments,
    List<String>? images,
    bool? isLive,
    String? title,
    String? description,
  });
  Future<Map<String, dynamic>> getLiveState(String reportId, {String? viewerId, String? guestId});
  Future<Map<String, dynamic>> joinLive(String reportId, {String? viewerName, String? viewerAvatar, String? guestId});
  Future<void> leaveLive(String reportId, {String? viewerId, String? guestId});
}

class ReportsRemoteDataSource implements IReportsRemoteDataSource {
  final DioClient _dioClient;

  ReportsRemoteDataSource(this._dioClient);

  @override
  Future<List<ReportModel>> getReports({
    String? search,
    String? status,
    String? categoryId,
    String? reporterId,
    String? reporterEmail,
    String? departmentId,
    int limit = 20,
    int offset = 0,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'limit': limit,
        'offset': offset,
      };
      if (search != null && search.isNotEmpty) queryParams['search'] = search;
      if (status != null && status.isNotEmpty) queryParams['status'] = status;
      if (categoryId != null && categoryId.isNotEmpty) queryParams['categoryId'] = categoryId;
      if (reporterId != null && reporterId.isNotEmpty) queryParams['reporterId'] = reporterId;
      if (reporterEmail != null && reporterEmail.isNotEmpty) queryParams['reporterEmail'] = reporterEmail;
      if (departmentId != null && departmentId.isNotEmpty) queryParams['departmentId'] = departmentId;

      final response = await _dioClient.dio.get('/api/reports/', queryParameters: queryParams);
      final data = response.data as Map<String, dynamic>;
      final items = (data['items'] ?? data['reports'] ?? []) as List;

      return items.map((item) => ReportModel.fromJson(item as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<ReportModel> getReportDetails(String id) async {
    try {
      final response = await _dioClient.dio.get('/api/reports/$id/');
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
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
      final trimmedVideoPath = videoFilePath?.trim() ?? '';
      final hasLocalVideoFile =
          trimmedVideoPath.isNotEmpty && File(trimmedVideoPath).existsSync();

      if (hasLocalVideoFile) {
        final filename = trimmedVideoPath.split(RegExp(r'[/\\]')).last;
        final lowerName = filename.toLowerCase();
        final videoSubType = lowerName.endsWith('.webm')
            ? 'webm'
            : lowerName.endsWith('.mov')
                ? 'quicktime'
                : 'mp4';

        final formMap = <String, dynamic>{
          'title': title.trim(),
          'description': description.trim(),
          'categoryId': categoryId,
          'severity': severity,
          'publicArea': publicArea?.trim() ?? 'Nigeria',
          'latitude': (latitude ?? 9.0765).toString(),
          'longitude': (longitude ?? 7.3986).toString(),
          'images': jsonEncode(images ?? const <String>[]),
          'isLive': isLive ? 'true' : 'false',
          if (audioUrl != null && audioUrl.trim().isNotEmpty) 'audioUrl': audioUrl,
          if (videoDurationSeconds != null && videoDurationSeconds > 0)
            'durationSeconds': videoDurationSeconds.toString(),
          if (reporterName != null && reporterName.trim().isNotEmpty) ...{
            'reporterName': reporterName.trim(),
            'userName': reporterName.trim(),
          },
          if (userEmail != null && userEmail.trim().isNotEmpty)
            'userEmail': userEmail.trim(),
          if (userId != null && userId.trim().isNotEmpty) 'userId': userId.trim(),
          'video': await MultipartFile.fromFile(
            trimmedVideoPath,
            filename: filename.isNotEmpty ? filename : 'evidence_720p.mp4',
            contentType: DioMediaType('video', videoSubType),
          ),
        };

        final response = await _dioClient.dio.post(
          '/api/reports/',
          data: FormData.fromMap(formMap),
          options: Options(
            contentType: 'multipart/form-data',
            sendTimeout: const Duration(seconds: 180),
            receiveTimeout: const Duration(seconds: 180),
          ),
        );
        final data = response.data as Map<String, dynamic>;
        final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
        return ReportModel.fromJson(reportJson);
      }

      final payload = <String, dynamic>{
        'title': title.trim(),
        'description': description.trim(),
        'categoryId': categoryId,
        'severity': severity,
        'publicArea': publicArea?.trim() ?? 'Nigeria',
        'latitude': latitude ?? 9.0765,
        'longitude': longitude ?? 7.3986,
        'images': images ?? [],
        'videoUrl': videoUrl,
        'audioUrl': audioUrl,
        'isLive': isLive,
        if (videoDurationSeconds != null && videoDurationSeconds > 0)
          'durationSeconds': videoDurationSeconds,
      };
      if (reporterName != null && reporterName.trim().isNotEmpty) {
        payload['reporterName'] = reporterName.trim();
        payload['userName'] = reporterName.trim();
      }
      if (userEmail != null && userEmail.trim().isNotEmpty) {
        payload['userEmail'] = userEmail.trim();
      }
      if (userId != null && userId.trim().isNotEmpty) {
        payload['userId'] = userId.trim();
      }

      final response = await _dioClient.dio.post(
        '/api/reports/',
        data: payload,
        options: Options(
          sendTimeout: const Duration(seconds: 90),
          receiveTimeout: const Duration(seconds: 90),
        ),
      );
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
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
    try {
      final payload = <String, dynamic>{'content': content.trim()};
      if (userName != null && userName.trim().isNotEmpty) {
        payload['userName'] = userName.trim();
      }
      if (userEmail != null && userEmail.trim().isNotEmpty) {
        payload['userEmail'] = userEmail.trim();
      }
      if (userId != null && userId.trim().isNotEmpty) {
        payload['userId'] = userId.trim();
      }
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/comments/',
        data: payload,
      );
      final data = response.data as Map<String, dynamic>;
      final list = (data['comments'] ?? []) as List;
      return list.map((c) => ReportCommentModel.fromJson(c as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> deleteReport(String reportId) async {
    try {
      await _dioClient.dio.delete('/api/reports/$reportId/');
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<ReportCommentModel>> editComment(
      String reportId, String commentId, String content) async {
    try {
      final response = await _dioClient.dio.patch(
        '/api/reports/$reportId/comments/$commentId/',
        data: {'content': content.trim()},
      );
      final data = response.data as Map<String, dynamic>;
      final list = (data['comments'] ?? []) as List;
      return list.map((c) => ReportCommentModel.fromJson(c as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<ReportCommentModel>> deleteComment(String reportId, String commentId) async {
    try {
      final response = await _dioClient.dio.delete(
        '/api/reports/$reportId/comments/$commentId/',
      );
      final data = response.data as Map<String, dynamic>;
      final list = (data['comments'] ?? []) as List;
      return list.map((c) => ReportCommentModel.fromJson(c as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> flagContent(
    String reportId, {
    required String category,
    String? reason,
    String? commentId,
  }) async {
    try {
      final payload = <String, dynamic>{
        'category': category,
      };
      if (reason != null && reason.trim().isNotEmpty) {
        payload['reason'] = reason.trim();
      }
      if (commentId != null && commentId.trim().isNotEmpty) {
        payload['commentId'] = commentId.trim();
      }
      await _dioClient.dio.post(
        '/api/reports/$reportId/flag/',
        data: payload,
      );
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> reactToReport(String reportId, String reactionType) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/react/',
        data: {'reactionType': reactionType},
      );
      return response.data as Map<String, dynamic>;
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<int> supportReport(String reportId) async {
    try {
      final response = await _dioClient.dio.post('/api/reports/$reportId/support/');
      final data = response.data as Map<String, dynamic>;
      return int.tryParse(data['supportCount']?.toString() ?? '0') ?? 0;
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<ReportModel> updateStatus(String reportId, String status, {String? note}) async {
    try {
      final response = await _dioClient.dio.patch(
        '/api/reports/$reportId/status/',
        data: {
          'status': status,
          if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
        },
      );
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<ReportModel> assignReport(String reportId, {String? assignedStaffId, String? departmentId}) async {
    try {
      final response = await _dioClient.dio.patch(
        '/api/reports/$reportId/assign/',
        data: {
          if (assignedStaffId != null) 'assignedStaffId': assignedStaffId,
          if (departmentId != null) 'departmentId': departmentId,
        },
      );
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<InternalNoteModel>> getInternalNotes(String reportId) async {
    try {
      final response = await _dioClient.dio.get('/api/reports/$reportId/notes/');
      final data = response.data as Map<String, dynamic>;
      final list = (data['notes'] ?? []) as List;
      return list.map((n) => InternalNoteModel.fromJson(n as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<InternalNoteModel>> addInternalNote(String reportId, String content) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/notes/',
        data: {'content': content.trim()},
      );
      final data = response.data as Map<String, dynamic>;
      final list = (data['notes'] ?? []) as List;
      return list.map((n) => InternalNoteModel.fromJson(n as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<PublicResponseModel>> addPublicResponse(String reportId, String content) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/response/',
        data: {'content': content.trim()},
      );
      final data = response.data as Map<String, dynamic>;
      final list = (data['publicResponses'] ?? []) as List;
      return list.map((pr) => PublicResponseModel.fromJson(pr as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<CategoryModel>> getCategories() async {
    try {
      final response = await _dioClient.dio.get('/api/meta/categories/');
      final data = response.data as Map<String, dynamic>;
      final list = (data['categories'] ?? []) as List;
      return list.map((c) => CategoryModel.fromJson(c as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<DepartmentModel>> getDepartments() async {
    try {
      final response = await _dioClient.dio.get('/api/meta/departments/');
      final data = response.data as Map<String, dynamic>;
      final list = (data['departments'] ?? []) as List;
      return list.map((d) => DepartmentModel.fromJson(d as Map<String, dynamic>)).toList();
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> getStats() async {
    try {
      final response = await _dioClient.dio.get('/api/meta/stats/');
      return response.data as Map<String, dynamic>;
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> pushLiveFrame(String reportId, String frameDataUrl) async {
    try {
      await _dioClient.dio.post(
        '/api/reports/$reportId/live-frame/',
        data: {'frameDataUrl': frameDataUrl},
      );
    } catch (_) {}
  }

  @override
  Future<List<int>?> fetchLiveFrameBytes(String reportId, {int? seq}) async {
    try {
      final response = await _dioClient.dio.get<List<int>>(
        '/api/reports/$reportId/live-frame/',
        queryParameters: {
          if (seq != null && seq > 0) 'afterSeq': seq,
        },
        options: Options(
          responseType: ResponseType.bytes,
          validateStatus: (code) => code != null && (code == 200 || code == 204 || code == 304),
        ),
      );
      if (response.statusCode == 200 && response.data != null && response.data!.isNotEmpty) {
        return response.data;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  @override
  Future<ReportModel> endLiveBroadcast(
    String reportId, {
    bool expectingReplay = false,
    int? durationSeconds,
  }) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/end-live/',
        data: {
          'expectingReplay': expectingReplay,
          if (durationSeconds != null) 'durationSeconds': durationSeconds,
        },
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final reportJson = Map<String, dynamic>.from((data['report'] ?? data) as Map);
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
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
    try {
      final formMap = <String, dynamic>{
        if (durationSeconds != null) 'durationSeconds': durationSeconds.toString(),
        if (title != null && title.trim().isNotEmpty) 'title': title.trim(),
        if (description != null && description.trim().isNotEmpty) 'description': description.trim(),
      };

      if (filePaths.length == 1) {
        final p = filePaths.first;
        final filename = p.split(RegExp(r'[/\\]')).last;
        formMap['video'] = await MultipartFile.fromFile(
          p,
          filename: filename.isNotEmpty ? filename : 'live_$reportId.mp4',
          contentType: DioMediaType('video', filename.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4'),
        );
      } else {
        final parts = <MultipartFile>[];
        for (int i = 0; i < filePaths.length; i++) {
          final p = filePaths[i];
          final filename = p.split(RegExp(r'[/\\]')).last;
          parts.add(
            await MultipartFile.fromFile(
              p,
              filename: filename.isNotEmpty ? filename : 'seg_${reportId}_$i.mp4',
              contentType: DioMediaType('video', filename.toLowerCase().endsWith('.webm') ? 'webm' : 'mp4'),
            ),
          );
        }
        formMap['segments'] = parts;
      }

      final formData = FormData.fromMap(formMap);
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/replay-upload/',
        data: formData,
        onSendProgress: (sent, total) {
          if (onProgress != null && total > 0) {
            onProgress((sent / total).clamp(0.0, 1.0));
          }
        },
        options: Options(
          contentType: 'multipart/form-data',
          sendTimeout: const Duration(seconds: 180),
          receiveTimeout: const Duration(seconds: 180),
        ),
      );
      final data = Map<String, dynamic>.from(response.data as Map);
      final reportJson = Map<String, dynamic>.from((data['report'] ?? data) as Map);
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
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
    try {
      final response = await _dioClient.dio.patch(
        '/api/reports/$reportId/live-media/',
        data: {
          if (videoUrl != null) 'videoUrl': videoUrl,
          if (videoSegments != null && videoSegments.isNotEmpty) 'videoSegments': videoSegments,
          if (images != null) 'images': images,
          if (isLive != null) 'isLive': isLive,
          if (title != null) 'title': title,
          if (description != null) 'description': description,
        },
        options: Options(
          sendTimeout: const Duration(seconds: 90),
          receiveTimeout: const Duration(seconds: 90),
        ),
      );
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> getLiveState(String reportId, {String? viewerId, String? guestId}) async {
    try {
      final response = await _dioClient.dio.get(
        '/api/reports/$reportId/live-state/',
        queryParameters: {
          'omitFrame': '1',
          if (viewerId != null) 'viewerId': viewerId,
          if (guestId != null) 'guestId': guestId,
        },
      );
      return response.data as Map<String, dynamic>;
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<Map<String, dynamic>> joinLive(String reportId, {String? viewerName, String? viewerAvatar, String? guestId}) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/live-join/',
        data: {
          if (viewerName != null) 'viewerName': viewerName,
          if (viewerAvatar != null) 'viewerAvatar': viewerAvatar,
          if (guestId != null) 'guestId': guestId,
        },
      );
      return response.data as Map<String, dynamic>;
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<void> leaveLive(String reportId, {String? viewerId, String? guestId}) async {
    try {
      await _dioClient.dio.post(
        '/api/reports/$reportId/live-leave/',
        data: {
          if (viewerId != null) 'viewerId': viewerId,
          if (guestId != null) 'guestId': guestId,
        },
      );
    } catch (_) {}
  }
}
