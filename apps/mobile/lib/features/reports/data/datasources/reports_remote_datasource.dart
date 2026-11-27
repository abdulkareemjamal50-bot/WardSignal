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
    int limit = 50,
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
    String? audioUrl,
    bool isLive = false,
  });
  Future<List<ReportCommentModel>> addComment(String reportId, String content);
  Future<List<ReportCommentModel>> deleteComment(String reportId, String commentId);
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
    int limit = 50,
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
    String? audioUrl,
    bool isLive = false,
  }) async {
    try {
      final payload = {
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
      };

      final response = await _dioClient.dio.post('/api/reports/', data: payload);
      final data = response.data as Map<String, dynamic>;
      final reportJson = (data['report'] ?? data) as Map<String, dynamic>;
      return ReportModel.fromJson(reportJson);
    } catch (e) {
      throw _dioClient.handleDioError(e);
    }
  }

  @override
  Future<List<ReportCommentModel>> addComment(String reportId, String content) async {
    try {
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/comments/',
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
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/status/',
        data: {
          'status': status,
          'note': note?.trim(),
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
      final response = await _dioClient.dio.post(
        '/api/reports/$reportId/assign/',
        data: {
          'assignedStaffId': assignedStaffId,
          'departmentId': departmentId,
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
}
