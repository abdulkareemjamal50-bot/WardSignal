import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fix9ja/features/reports/data/models/report_model.dart';
import 'package:fix9ja/features/reports/domain/repositories/reports_repository.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class StaffQueueState {
  final List<ReportModel> reports;
  final bool isLoading;
  final String? errorMessage;
  final String selectedStatusFilter;
  final String? selectedDepartmentId;
  final String searchQuery;

  const StaffQueueState({
    this.reports = const [],
    this.isLoading = false,
    this.errorMessage,
    this.selectedStatusFilter = 'ALL',
    this.selectedDepartmentId,
    this.searchQuery = '',
  });

  List<ReportModel> get filteredReports {
    Iterable<ReportModel> list = reports;
    if (selectedStatusFilter != 'ALL') {
      if (selectedStatusFilter == 'IN_PROGRESS') {
        list = list.where(
          (r) =>
              r.status == 'IN_PROGRESS' ||
              r.status == 'ASSIGNED' ||
              r.status == 'ACKNOWLEDGED' ||
              r.status == 'INFO_REQUESTED',
        );
      } else if (selectedStatusFilter == 'RESOLVED') {
        list = list.where((r) => r.status == 'RESOLVED' || r.status == 'CLOSED');
      } else {
        list = list.where((r) => r.status == selectedStatusFilter);
      }
    }
    final q = searchQuery.trim().toLowerCase();
    if (q.isNotEmpty) {
      list = list.where((r) {
        return r.title.toLowerCase().contains(q) ||
            r.description.toLowerCase().contains(q) ||
            r.id.toLowerCase().contains(q) ||
            (r.publicArea?.toLowerCase().contains(q) ?? false) ||
            (r.categoryName?.toLowerCase().contains(q) ?? false) ||
            (r.reporterName?.toLowerCase().contains(q) ?? false);
      });
    }
    return list.toList();
  }

  int get submittedCount => reports.where((r) => r.status == 'SUBMITTED').length;
  int get inProgressCount => reports
      .where(
        (r) =>
            r.status == 'IN_PROGRESS' ||
            r.status == 'ASSIGNED' ||
            r.status == 'ACKNOWLEDGED' ||
            r.status == 'INFO_REQUESTED',
      )
      .length;
  int get resolvedCount =>
      reports.where((r) => r.status == 'RESOLVED' || r.status == 'CLOSED').length;

  StaffQueueState copyWith({
    List<ReportModel>? reports,
    bool? isLoading,
    String? errorMessage,
    String? selectedStatusFilter,
    String? selectedDepartmentId,
    String? searchQuery,
    bool clearError = false,
  }) {
    return StaffQueueState(
      reports: reports ?? this.reports,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
      selectedStatusFilter: selectedStatusFilter ?? this.selectedStatusFilter,
      selectedDepartmentId: selectedDepartmentId ?? this.selectedDepartmentId,
      searchQuery: searchQuery ?? this.searchQuery,
    );
  }
}

class StaffQueueNotifier extends StateNotifier<StaffQueueState> {
  final IReportsRepository _repository;
  final Ref _ref;

  StaffQueueNotifier(this._repository, this._ref) : super(const StaffQueueState()) {
    loadQueue();
  }

  Future<void> loadQueue({bool forceRefresh = false}) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final reports = await _repository.getStaffReports(
        departmentId: state.selectedDepartmentId,
        forceRefresh: forceRefresh,
      );
      state = state.copyWith(reports: reports, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: e.toString().replaceFirst('Exception: ', ''),
      );
    }
  }

  void setStatusFilter(String status) {
    state = state.copyWith(selectedStatusFilter: status);
  }

  void setSearchQuery(String query) {
    state = state.copyWith(searchQuery: query);
  }

  void setDepartmentFilter(String? departmentId) {
    state = state.copyWith(selectedDepartmentId: departmentId);
    loadQueue(forceRefresh: true);
  }

  Future<String?> updateStatus(String reportId, String newStatus, {String? note}) async {
    try {
      final updated = await _repository.updateStatus(reportId, newStatus, note: note);
      final updatedList = state.reports.map((r) {
        if (r.id == reportId) {
          return updated.copyWith(
            internalNotes: updated.internalNotes.isNotEmpty ? updated.internalNotes : r.internalNotes,
            publicResponses: updated.publicResponses.isNotEmpty ? updated.publicResponses : r.publicResponses,
          );
        }
        return r;
      }).toList();
      if (mounted) state = state.copyWith(reports: updatedList);
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      return null;
    } catch (e) {
      return e.toString().replaceFirst('Exception: ', '');
    }
  }

  Future<String?> addPublicResponse(String reportId, String content) async {
    try {
      final responses = await _repository.addPublicResponse(reportId, content);
      final updatedList = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(publicResponses: responses);
        }
        return r;
      }).toList();
      if (mounted) state = state.copyWith(reports: updatedList);
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      return null;
    } catch (e) {
      return e.toString().replaceFirst('Exception: ', '');
    }
  }

  Future<String?> addInternalNote(String reportId, String content) async {
    try {
      final notes = await _repository.addInternalNote(reportId, content);
      final updatedList = state.reports.map((r) {
        if (r.id == reportId) {
          return r.copyWith(internalNotes: notes);
        }
        return r;
      }).toList();
      if (mounted) state = state.copyWith(reports: updatedList);
      return null;
    } catch (e) {
      return e.toString().replaceFirst('Exception: ', '');
    }
  }

  Future<String?> assignDepartment(String reportId, String departmentId) async {
    try {
      final updated = await _repository.assignReport(reportId, departmentId: departmentId);
      final updatedList = state.reports.map((r) {
        if (r.id == reportId) {
          return updated.copyWith(
            internalNotes: updated.internalNotes.isNotEmpty ? updated.internalNotes : r.internalNotes,
            publicResponses: updated.publicResponses.isNotEmpty ? updated.publicResponses : r.publicResponses,
          );
        }
        return r;
      }).toList();
      if (mounted) state = state.copyWith(reports: updatedList);
      _ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
      return null;
    } catch (e) {
      return e.toString().replaceFirst('Exception: ', '');
    }
  }
}

final staffQueueProvider = StateNotifierProvider<StaffQueueNotifier, StaffQueueState>((ref) {
  final repo = ref.watch(reportsRepositoryProvider);
  return StaffQueueNotifier(repo, ref);
});
