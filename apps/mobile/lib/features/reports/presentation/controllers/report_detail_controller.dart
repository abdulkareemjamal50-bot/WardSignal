import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/models/report_model.dart';
import '../../domain/repositories/reports_repository.dart';
import 'reports_controller.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';

class ReportDetailState {
  final ReportModel? report;
  final bool isLoading;
  final bool isSubmittingAction;
  final String? errorMessage;

  const ReportDetailState({
    this.report,
    this.isLoading = false,
    this.isSubmittingAction = false,
    this.errorMessage,
  });

  ReportDetailState copyWith({
    ReportModel? report,
    bool? isLoading,
    bool? isSubmittingAction,
    String? errorMessage,
    bool clearError = false,
  }) {
    return ReportDetailState(
      report: report ?? this.report,
      isLoading: isLoading ?? this.isLoading,
      isSubmittingAction: isSubmittingAction ?? this.isSubmittingAction,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

class ReportDetailNotifier extends StateNotifier<ReportDetailState> {
  final IReportsRepository _repository;
  final Ref _ref;

  ReportDetailNotifier(this._repository, this._ref) : super(const ReportDetailState());

  Future<void> loadReportDetails(String reportId) async {
    if (reportId.isEmpty || reportId == 'undefined') {
      state = state.copyWith(isLoading: false, errorMessage: 'Invalid report reference.');
      return;
    }
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      var report = await _repository.getReportDetails(reportId);

      // If user is staff, also fetch internal notes
      final isStaff = _ref.read(authNotifierProvider).isStaff;
      if (isStaff) {
        try {
          final notes = await _repository.getInternalNotes(reportId);
          report = report.copyWith(internalNotes: notes);
        } catch (_) {}
      }

      state = state.copyWith(isLoading: false, report: report);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  Future<bool> postComment(String content) async {
    final current = state.report;
    if (current == null) return false;

    final user = _ref.read(authNotifierProvider).user;
    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final comments = await _repository.addComment(
        current.id,
        content,
        userName: user?.name,
        userEmail: user?.email,
        userId: user?.id,
      );
      state = state.copyWith(
        isSubmittingAction: false,
        report: current.copyWith(
          comments: comments,
          commentsCount: comments.length,
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> editComment(String commentId, String content) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final comments =
          await _repository.editComment(current.id, commentId, content);
      state = state.copyWith(
        isSubmittingAction: false,
        report: current.copyWith(
          comments: comments,
          commentsCount: comments.length,
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> deleteComment(String commentId) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final comments = await _repository.deleteComment(current.id, commentId);
      state = state.copyWith(
        isSubmittingAction: false,
        report: current.copyWith(
          comments: comments,
          commentsCount: comments.length,
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> flagContent({
    required String category,
    String? reason,
    String? commentId,
  }) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      await _repository.flagContent(
        current.id,
        category: category,
        reason: reason,
        commentId: commentId,
      );
      state = state.copyWith(isSubmittingAction: false);
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<void> supportReport() async {
    final current = state.report;
    if (current == null) return;

    final previous = current;
    final newCount = current.supportCount + 1;
    state = state.copyWith(
      report: current.copyWith(supportCount: newCount),
    );

    try {
      final serverCount = await _repository.supportReport(current.id);
      if (state.report != null) {
        state = state.copyWith(
          report: state.report!.copyWith(
            supportCount: serverCount > 0 ? serverCount : state.report!.supportCount,
          ),
        );
      }
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
    } catch (e) {
      state = state.copyWith(
        report: previous,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  Future<void> reactToReport(String reactionType) async {
    final current = state.report;
    if (current == null) return;

    final previous = current;
    final currentCount = current.reactions[reactionType] ?? 0;
    final updatedReactions = Map<String, int>.from(current.reactions);
    updatedReactions[reactionType] = currentCount + 1;

    state = state.copyWith(
      report: current.copyWith(
        reactions: updatedReactions,
        reactionsCount: current.reactionsCount + 1,
      ),
    );

    try {
      final res = await _repository.reactToReport(current.id, reactionType);
      if (state.report != null && res['reactions'] is Map) {
        final serverMap = <String, int>{};
        (res['reactions'] as Map).forEach((k, v) {
          serverMap[k.toString()] = int.tryParse(v.toString()) ?? 0;
        });
        final serverRxCount = int.tryParse(res['reactionsCount']?.toString() ?? '') ?? state.report!.reactionsCount;
        final serverSupportCount = int.tryParse(res['supportCount']?.toString() ?? '') ?? state.report!.supportCount;
        state = state.copyWith(
          report: state.report!.copyWith(
            reactions: serverMap,
            reactionsCount: serverRxCount,
            supportCount: serverSupportCount,
          ),
        );
      }
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
    } catch (e) {
      state = state.copyWith(
        report: previous,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  Future<bool> updateStatus(String newStatus, {String? note}) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final updated = await _repository.updateStatus(current.id, newStatus, note: note);
      state = state.copyWith(
        isSubmittingAction: false,
        report: updated.copyWith(
          internalNotes: updated.internalNotes.isNotEmpty ? updated.internalNotes : current.internalNotes,
          publicResponses: updated.publicResponses.isNotEmpty ? updated.publicResponses : current.publicResponses,
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> assignReport({String? assignedStaffId, String? departmentId}) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final updated = await _repository.assignReport(
        current.id,
        assignedStaffId: assignedStaffId,
        departmentId: departmentId,
      );
      state = state.copyWith(
        isSubmittingAction: false,
        report: updated.copyWith(
          internalNotes: updated.internalNotes.isNotEmpty ? updated.internalNotes : current.internalNotes,
          publicResponses: updated.publicResponses.isNotEmpty ? updated.publicResponses : current.publicResponses,
        ),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> addInternalNote(String content) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final notes = await _repository.addInternalNote(current.id, content);
      state = state.copyWith(
        isSubmittingAction: false,
        report: current.copyWith(internalNotes: notes),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }

  Future<bool> addPublicResponse(String content) async {
    final current = state.report;
    if (current == null) return false;

    state = state.copyWith(isSubmittingAction: true, clearError: true);
    try {
      final responses = await _repository.addPublicResponse(current.id, content);
      state = state.copyWith(
        isSubmittingAction: false,
        report: current.copyWith(publicResponses: responses),
      );
      return true;
    } catch (e) {
      state = state.copyWith(
        isSubmittingAction: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
      return false;
    }
  }
}

final reportDetailProvider = StateNotifierProvider.family<ReportDetailNotifier, ReportDetailState, String>((ref, reportId) {
  final repo = ref.watch(reportsRepositoryProvider);
  final notifier = ReportDetailNotifier(repo, ref);
  notifier.loadReportDetails(reportId);
  return notifier;
});
