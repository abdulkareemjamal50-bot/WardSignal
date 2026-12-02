import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../constants/app_colors.dart';
import '../services/audio_service_provider.dart';
import 'fix9ja_status_badge.dart';
import '../../features/reports/data/models/report_model.dart';
import '../../features/reports/presentation/controllers/reports_controller.dart';

/// Opens the Fix9ja Global Search experience with a subtle fade/slide transition.
/// Uses the real Django `/api/reports/?search=...` endpoint without reloading
/// the Feed or duplicating navigation routes.
Future<void> openFix9jaGlobalSearch(BuildContext context) {
  return Navigator.of(context, rootNavigator: true).push<void>(
    PageRouteBuilder<void>(
      opaque: true,
      transitionDuration: const Duration(milliseconds: 220),
      reverseTransitionDuration: const Duration(milliseconds: 180),
      pageBuilder: (_, __, ___) => const Fix9jaGlobalSearchScreen(),
      transitionsBuilder: (_, animation, __, child) {
        final curved = CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
          reverseCurve: Curves.easeInCubic,
        );
        return FadeTransition(
          opacity: curved,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: const Offset(0, 0.03),
              end: Offset.zero,
            ).animate(curved),
            child: child,
          ),
        );
      },
    ),
  );
}

class Fix9jaGlobalSearchScreen extends ConsumerStatefulWidget {
  const Fix9jaGlobalSearchScreen({super.key});

  @override
  ConsumerState<Fix9jaGlobalSearchScreen> createState() =>
      _Fix9jaGlobalSearchScreenState();
}

class _Fix9jaGlobalSearchScreenState
    extends ConsumerState<Fix9jaGlobalSearchScreen> {
  final TextEditingController _queryController = TextEditingController();
  final FocusNode _focusNode = FocusNode();

  Timer? _debounce;
  int _requestSeq = 0;

  String _activeQuery = '';
  String? _selectedCategoryId;
  bool _isLoading = false;
  String? _errorMessage;
  bool _hasSearched = false;
  List<ReportModel> _results = const [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _focusNode.requestFocus();
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _queryController.dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _onQueryChanged(String value) {
    setState(() {});
    _debounce?.cancel();
    final trimmed = value.trim();

    if (trimmed.isEmpty && _selectedCategoryId == null) {
      setState(() {
        _activeQuery = '';
        _hasSearched = false;
        _isLoading = false;
        _errorMessage = null;
        _results = const [];
      });
      return;
    }

    _debounce = Timer(const Duration(milliseconds: 320), () {
      if (mounted) {
        _executeSearch(trimmed, categoryId: _selectedCategoryId);
      }
    });
  }

  Future<void> _executeSearch(String query, {String? categoryId}) async {
    final trimmed = query.trim();
    if (trimmed.isEmpty && categoryId == null) {
      return;
    }

    final seq = ++_requestSeq;
    setState(() {
      _activeQuery = trimmed;
      _isLoading = true;
      _errorMessage = null;
      _hasSearched = true;
    });

    try {
      final repo = ref.read(reportsRepositoryProvider);
      final items = await repo.getFeedReports(
        search: trimmed.isNotEmpty ? trimmed : null,
        categoryId: categoryId,
        forceRefresh: true,
      );
      if (!mounted || seq != _requestSeq) return;
      setState(() {
        _results = items;
        _isLoading = false;
        _errorMessage = null;
      });
    } catch (e) {
      if (!mounted || seq != _requestSeq) return;
      setState(() {
        _isLoading = false;
        _errorMessage = e.toString().replaceFirst('Exception: ', '');
      });
    }
  }

  void _clearSearch() {
    _debounce?.cancel();
    _requestSeq++;
    _queryController.clear();
    ref.read(audioServiceProvider).playClickSound();
    setState(() {
      _activeQuery = '';
      _selectedCategoryId = null;
      _hasSearched = false;
      _isLoading = false;
      _errorMessage = null;
      _results = const [];
    });
    _focusNode.requestFocus();
  }

  void _toggleCategory(String categoryId) {
    ref.read(audioServiceProvider).playClickSound();
    final nextCategory = _selectedCategoryId == categoryId ? null : categoryId;
    setState(() => _selectedCategoryId = nextCategory);
    final trimmed = _queryController.text.trim();
    if (trimmed.isEmpty && nextCategory == null) {
      setState(() {
        _hasSearched = false;
        _isLoading = false;
        _errorMessage = null;
        _results = const [];
      });
      return;
    }
    _executeSearch(trimmed, categoryId: nextCategory);
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final categoriesAsync = ref.watch(categoriesProvider);
    final surface = isDark ? AppColors.surfaceDark : Colors.white;
    final bg = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final border = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;

    return Scaffold(
      backgroundColor: bg,
      body: SafeArea(
        child: Column(
          children: [
            // Compact, accessible search header
            Container(
              padding: const EdgeInsets.fromLTRB(8, 8, 12, 10),
              decoration: BoxDecoration(
                color: surface,
                border: Border(bottom: BorderSide(color: border, width: 1)),
              ),
              child: Row(
                children: [
                  IconButton(
                    tooltip: 'Close search',
                    icon: Icon(Icons.arrow_back_rounded, color: textPrimary),
                    onPressed: () {
                      ref.read(audioServiceProvider).playClickSound();
                      Navigator.of(context).pop();
                    },
                  ),
                  Expanded(
                    child: Container(
                      height: 44,
                      decoration: BoxDecoration(
                        color: isDark
                            ? AppColors.backgroundDark
                            : AppColors.surfaceMutedLight,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: border),
                      ),
                      child: TextField(
                        controller: _queryController,
                        focusNode: _focusNode,
                        textInputAction: TextInputAction.search,
                        style: TextStyle(
                          fontSize: 14.5,
                          color: textPrimary,
                          fontWeight: FontWeight.w500,
                        ),
                        onChanged: _onQueryChanged,
                        onSubmitted: (val) => _executeSearch(
                          val,
                          categoryId: _selectedCategoryId,
                        ),
                        decoration: InputDecoration(
                          hintText: 'Search reports, streets, LGAs...',
                          hintStyle: TextStyle(fontSize: 13.5, color: textMuted),
                          prefixIcon: const Icon(
                            Icons.search_rounded,
                            size: 20,
                            color: AppColors.primary,
                          ),
                          suffixIcon: _queryController.text.isNotEmpty
                              ? IconButton(
                                  tooltip: 'Clear search',
                                  icon: Icon(
                                    Icons.close_rounded,
                                    size: 18,
                                    color: textSecondary,
                                  ),
                                  onPressed: _clearSearch,
                                )
                              : null,
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          filled: false,
                          contentPadding:
                              const EdgeInsets.symmetric(vertical: 11),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),

            // Category quick filters (real categories from backend)
            categoriesAsync.when(
              data: (categories) {
                if (categories.isEmpty) return const SizedBox.shrink();
                return Container(
                  width: double.infinity,
                  color: surface,
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: categories.map((cat) {
                        final selected = _selectedCategoryId == cat.id;
                        return Padding(
                          padding: const EdgeInsets.only(right: 8),
                          child: ChoiceChip(
                            label: Text(
                              cat.name,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: selected
                                    ? FontWeight.w700
                                    : FontWeight.w600,
                                color: selected
                                    ? Colors.white
                                    : textSecondary,
                              ),
                            ),
                            selected: selected,
                            selectedColor: AppColors.primary,
                            backgroundColor: isDark
                                ? AppColors.backgroundDark
                                : AppColors.surfaceMutedLight,
                            side: BorderSide(
                              color: selected ? AppColors.primary : border,
                            ),
                            visualDensity: VisualDensity.compact,
                            onSelected: (_) => _toggleCategory(cat.id),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                );
              },
              loading: () => const SizedBox.shrink(),
              error: (_, __) => const SizedBox.shrink(),
            ),

            // Main body states: initial prompt, loading, error+retry, empty, or results
            Expanded(
              child: _buildBody(
                context,
                isDark: isDark,
                surface: surface,
                border: border,
                textPrimary: textPrimary,
                textSecondary: textSecondary,
                textMuted: textMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(
    BuildContext context, {
    required bool isDark,
    required Color surface,
    required Color border,
    required Color textPrimary,
    required Color textSecondary,
    required Color textMuted,
  }) {
    if (_isLoading) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(
                  strokeWidth: 2.6,
                  color: AppColors.primary,
                ),
              ),
              SizedBox(height: 12),
              Text(
                'Searching civic reports...',
                style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
      );
    }

    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(
                Icons.wifi_off_rounded,
                size: 40,
                color: textMuted,
              ),
              const SizedBox(height: 12),
              Text(
                'Unable to reach Fix9ja search',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: textPrimary,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                _errorMessage!,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: textSecondary),
              ),
              const SizedBox(height: 16),
              ElevatedButton.icon(
                onPressed: () => _executeSearch(
                  _queryController.text,
                  categoryId: _selectedCategoryId,
                ),
                icon: const Icon(Icons.refresh_rounded, size: 18),
                label: const Text('Retry Search'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 20, vertical: 11),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (!_hasSearched) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 56,
                height: 56,
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.search_rounded,
                  size: 28,
                  color: AppColors.primary,
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'Search Fix9ja Reports',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: textPrimary,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'Find infrastructure defects by street name, neighborhood, LGA, or issue description — or pick a category above.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 13,
                  height: 1.45,
                  color: textSecondary,
                ),
              ),
            ],
          ),
        ),
      );
    }

    if (_results.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.search_off_rounded, size: 42, color: textMuted),
              const SizedBox(height: 12),
              Text(
                _activeQuery.isNotEmpty
                    ? 'No reports found for "$_activeQuery"'
                    : 'No reports match this category',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w700,
                  color: textPrimary,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'Try another landmark, LGA name, or clear your search filters.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: textSecondary),
              ),
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: _clearSearch,
                icon: const Icon(Icons.clear_all_rounded, size: 18),
                label: const Text('Clear Search'),
              ),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
      itemCount: _results.length + 1,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, index) {
        if (index == 0) {
          return Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${_results.length} matching report${_results.length == 1 ? '' : 's'}',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: textSecondary,
                ),
              ),
              TextButton(
                onPressed: _clearSearch,
                style: TextButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                  padding: const EdgeInsets.symmetric(horizontal: 8),
                ),
                child: const Text(
                  'Clear',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primary,
                  ),
                ),
              ),
            ],
          );
        }

        final report = _results[index - 1];
        return Material(
          color: surface,
          borderRadius: BorderRadius.circular(14),
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: () {
              ref.read(audioServiceProvider).playClickSound();
              Navigator.of(context).pop();
              context.push('/app/report/${report.id}');
            },
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      if (report.isLive) ...[
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: const Color(0xFFDC2626),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: const Text(
                            'LIVE',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                      ],
                      Expanded(
                        child: Text(
                          report.categoryName ?? 'Civic Infrastructure',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Fix9jaStatusBadge(status: report.status),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    report.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: textPrimary,
                      height: 1.3,
                    ),
                  ),
                  if (report.description.trim().isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      report.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 12.5,
                        color: textSecondary,
                        height: 1.4,
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Icon(
                        Icons.location_on_outlined,
                        size: 14,
                        color: textMuted,
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          report.publicArea ?? 'Nigeria',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 12, color: textMuted),
                        ),
                      ),
                      if (report.createdAt != null) ...[
                        const SizedBox(width: 8),
                        Text(
                          DateFormat('dd MMM').format(report.createdAt!.toLocal()),
                          style: TextStyle(fontSize: 11.5, color: textMuted),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
