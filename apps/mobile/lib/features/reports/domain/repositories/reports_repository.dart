import '../../data/models/category_model.dart';
import '../../data/models/department_model.dart';
import '../../data/models/report_model.dart';

abstract class IReportsRepository {
  Future<List<ReportModel>> getFeedReports({
    String? search,
    String? status,
    String? categoryId,
    bool forceRefresh = false,
  });
  Future<List<ReportModel>> getMyReports({
    required String reporterId,
    String? reporterEmail,
    bool forceRefresh = false,
  });
  Future<List<ReportModel>> getStaffReports({String? status, String? departmentId, bool forceRefresh = false});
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
  Future<List<CategoryModel>> getCategories({bool forceRefresh = false});
  Future<List<DepartmentModel>> getDepartments({bool forceRefresh = false});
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
  Future<void> syncOfflineReports();
}
