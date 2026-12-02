import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';

class AdvancedMobileFilterSheet extends ConsumerStatefulWidget {
  const AdvancedMobileFilterSheet({super.key});

  @override
  ConsumerState<AdvancedMobileFilterSheet> createState() => _AdvancedMobileFilterSheetState();
}

class _AdvancedMobileFilterSheetState extends ConsumerState<AdvancedMobileFilterSheet> {
  late String _selectedState;
  late String _selectedHub;
  late String _statusFilter;
  late String _sortBy;
  String? _selectedCategoryId;
  String? _selectedCategoryName;

  static const List<String> _states = [
    'All 36 States + FCT',
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
    'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe',
    'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
    'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
    'Taraba', 'Yobe', 'Zamfara'
  ];

  static const List<String> _hubs = [
    'NG All Nigeria',
    'Abuja (FCT)',
    'Lagos',
    'Rivers (PH)',
    'Kano',
    'Oyo (Ibadan)',
    'Enugu',
  ];

  static const List<Map<String, dynamic>> _statusOptions = [
    {'key': 'ALL', 'label': 'All Statuses', 'icon': Icons.public_rounded, 'color': AppColors.primary},
    {'key': 'SUBMITTED', 'label': 'Submitted (Awaiting Dispatch)', 'icon': Icons.schedule_rounded, 'color': Color(0xFFD97706)},
    {'key': 'ACKNOWLEDGED', 'label': 'Acknowledged by Agency', 'icon': Icons.verified_outlined, 'color': Color(0xFF0284C7)},
    {'key': 'ASSIGNED', 'label': 'Field Crew Assigned', 'icon': Icons.engineering_rounded, 'color': Color(0xFF7C3AED)},
    {'key': 'IN_PROGRESS', 'label': 'Work Underway', 'icon': Icons.handyman_rounded, 'color': Color(0xFF2563EB)},
    {'key': 'RESOLVED', 'label': 'Fixed & Verified', 'icon': Icons.check_circle_rounded, 'color': Color(0xFF008751)},
    {'key': 'CLOSED', 'label': 'Closed', 'icon': Icons.lock_outline_rounded, 'color': Color(0xFF64748B)},
    {'key': 'REJECTED', 'label': 'Rejected', 'icon': Icons.cancel_rounded, 'color': Color(0xFFDC2626)},
  ];

  static const List<Map<String, dynamic>> _sortOptions = [
    {'key': 'newest', 'label': 'Latest First', 'desc': 'Chronological stream', 'icon': Icons.schedule_rounded, 'color': AppColors.primary},
    {'key': 'supported', 'label': 'Most Supported', 'desc': 'Highest citizen resonance', 'icon': Icons.local_fire_department_rounded, 'color': Color(0xFFEA580C)},
    {'key': 'urgency', 'label': 'High Urgency', 'desc': 'Critical hazards priority', 'icon': Icons.bolt_rounded, 'color': Color(0xFFDC2626)},
    {'key': 'solved', 'label': 'Solved / Fixed', 'desc': 'Completed works proof', 'icon': Icons.verified_rounded, 'color': Color(0xFF008751)},
  ];

  @override
  void initState() {
    super.initState();
    final filters = ref.read(feedReportsProvider).filters;
    _selectedState = filters.selectedState;
    _selectedHub = filters.selectedHub;
    _statusFilter = filters.statusFilter;
    _sortBy = filters.sortBy;
    _selectedCategoryId = filters.selectedCategoryId;
    _selectedCategoryName = filters.selectedCategoryName;
  }

  void _resetAll() {
    setState(() {
      _selectedState = 'All 36 States + FCT';
      _selectedHub = 'NG All Nigeria';
      _statusFilter = 'ALL';
      _sortBy = 'newest';
      _selectedCategoryId = null;
      _selectedCategoryName = null;
    });
  }

  void _applyFilters() {
    final notifier = ref.read(feedReportsProvider.notifier);
    notifier.setStateFilter(_selectedState);
    notifier.setHub(_selectedHub);
    notifier.setStatusFilter(_statusFilter);
    notifier.setSortBy(_sortBy);
    notifier.setCategory(_selectedCategoryId, _selectedCategoryName);

    ref.read(audioServiceProvider).playClickSound();
    Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final categoriesAsync = ref.watch(categoriesProvider);
    final feedState = ref.watch(feedReportsProvider);

    return Container(
      height: MediaQuery.of(context).size.height * 0.85,
      padding: const EdgeInsets.only(top: 14, left: 20, right: 20, bottom: 20),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Drag Handle
          Center(
            child: Container(
              width: 44,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.grey.shade300,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Expanded(
                child: Row(
                  children: [
                    Icon(Icons.tune_rounded, color: AppColors.primary, size: 22),
                    SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        'Civic Feed Filters',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                      ),
                    ),
                  ],
                ),
              ),
              TextButton(
                onPressed: _resetAll,
                child: const Text(
                  'Reset All',
                  style: TextStyle(
                    color: AppColors.accentRed,
                    fontWeight: FontWeight.w700,
                    fontSize: 13,
                  ),
                ),
              ),
            ],
          ),
          const Divider(height: 1),
          const SizedBox(height: 10),

          // Scrollable Sections
          Expanded(
            child: ListView(
              children: [
                // 1. Geographic State Selector
                _buildSectionHeader('1. Pan-Nigeria State / Federal Territory'),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceMutedLight,
                    borderRadius: AppRadius.radiusMd,
                    border: Border.all(color: AppColors.borderLight),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _selectedState,
                      isExpanded: true,
                      icon: const Icon(Icons.arrow_drop_down_rounded, color: AppColors.primary),
                      items: _states.map((s) {
                        return DropdownMenuItem(
                          value: s,
                          child: Text(
                            s,
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
                          ),
                        );
                      }).toList(),
                      onChanged: (val) {
                        if (val != null) setState(() => _selectedState = val);
                      },
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                // 2. Regional Community Hubs
                _buildSectionHeader('2. Key Regional Hubs'),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _hubs.map((hub) {
                    final isSel = _selectedHub == hub;
                    return ChoiceChip(
                      label: Text(hub),
                      selected: isSel,
                      selectedColor: AppColors.primarySoft,
                      backgroundColor: AppColors.surfaceMutedLight,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: isSel ? FontWeight.w800 : FontWeight.w500,
                        color: isSel ? AppColors.primaryDark : AppColors.textPrimaryLight,
                      ),
                      onSelected: (_) => setState(() => _selectedHub = hub),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 16),

                // 3. Post Status Lifecycle (Web Parity)
                _buildSectionHeader('3. Report Lifecycle Status'),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: _statusOptions.map((opt) {
                    final isSel = _statusFilter == opt['key'];
                    final Color iconColor = opt['color'] as Color;
                    return ChoiceChip(
                      avatar: Icon(opt['icon'] as IconData, size: 15, color: isSel ? AppColors.primary : iconColor),
                      label: Text(opt['label'] as String),
                      selected: isSel,
                      selectedColor: AppColors.primarySoft,
                      backgroundColor: AppColors.surfaceMutedLight,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: isSel ? FontWeight.w800 : FontWeight.w500,
                        color: isSel ? AppColors.primaryDark : AppColors.textPrimaryLight,
                      ),
                      onSelected: (_) => setState(() => _statusFilter = opt['key'] as String),
                    );
                  }).toList(),
                ),
                const SizedBox(height: 16),

                // 4. Infrastructure Categories
                _buildSectionHeader('4. Defect Category'),
                const SizedBox(height: 8),
                categoriesAsync.when(
                  data: (categories) {
                    return Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        ChoiceChip(
                          label: const Text('All Categories'),
                          selected: _selectedCategoryId == null,
                          selectedColor: AppColors.primarySoft,
                          backgroundColor: AppColors.surfaceMutedLight,
                          labelStyle: TextStyle(
                            fontSize: 12,
                            fontWeight: _selectedCategoryId == null ? FontWeight.w800 : FontWeight.w500,
                            color: _selectedCategoryId == null ? AppColors.primaryDark : AppColors.textPrimaryLight,
                          ),
                          onSelected: (_) {
                            setState(() {
                              _selectedCategoryId = null;
                              _selectedCategoryName = null;
                            });
                          },
                        ),
                        ...categories.map((cat) {
                          final isSel = _selectedCategoryId == cat.id;
                          return ChoiceChip(
                            label: Text(cat.name),
                            selected: isSel,
                            selectedColor: AppColors.primarySoft,
                            backgroundColor: AppColors.surfaceMutedLight,
                            labelStyle: TextStyle(
                              fontSize: 12,
                              fontWeight: isSel ? FontWeight.w800 : FontWeight.w500,
                              color: isSel ? AppColors.primaryDark : AppColors.textPrimaryLight,
                            ),
                            onSelected: (_) {
                              setState(() {
                                _selectedCategoryId = cat.id;
                                _selectedCategoryName = cat.name;
                              });
                            },
                          );
                        }),
                      ],
                    );
                  },
                  loading: () => const LinearProgressIndicator(),
                  error: (_, __) => const SizedBox.shrink(),
                ),
                const SizedBox(height: 16),

                // 5. Civic Sort Preference
                _buildSectionHeader('5. Sort Priority'),
                const SizedBox(height: 8),
                ..._sortOptions.map((opt) {
                  final isSel = _sortBy == opt['key'];
                  final Color iconColor = opt['color'] as Color;
                  return InkWell(
                    onTap: () => setState(() => _sortBy = opt['key'] as String),
                    borderRadius: BorderRadius.circular(10),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 4),
                      child: Row(
                        children: [
                          Icon(
                            isSel ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                            color: isSel ? AppColors.primary : AppColors.textMutedLight,
                            size: 20,
                          ),
                          const SizedBox(width: 10),
                          Icon(opt['icon'] as IconData, size: 17, color: iconColor),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  opt['label'] as String,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: isSel ? FontWeight.w800 : FontWeight.w600,
                                    color: isSel ? AppColors.primary : AppColors.textPrimaryLight,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  opt['desc'] as String,
                                  style: TextStyle(fontSize: 11, color: AppColors.textMutedLight),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              ],
            ),
          ),

          // Apply Button
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton(
              onPressed: _applyFilters,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
              ),
              child: Text(
                'Apply Filters (${feedState.filteredReports.length} Reports)',
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Text(
      title,
      style: TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w800,
        color: AppColors.textPrimaryLight,
      ),
    );
  }
}