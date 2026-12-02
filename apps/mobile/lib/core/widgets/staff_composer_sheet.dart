import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../constants/app_colors.dart';

/// A previous entry (note / response / status change) shown inside the staff sheet history.
class StaffSheetEntry {
  final String author;
  final String? role;
  final String content;
  final DateTime? createdAt;
  final String? statusBadge;

  const StaffSheetEntry({
    required this.author,
    required this.content,
    this.role,
    this.createdAt,
    this.statusBadge,
  });
}

/// Compact equal-width action tile used in the staff action panel.
/// Icon on top, label underneath, optional count pill — never overflows on narrow phones.
class StaffActionTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final bool filled;
  final int? badgeCount;
  final VoidCallback onTap;

  const StaffActionTile({
    super.key,
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
    this.filled = false,
    this.badgeCount,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Expanded(
      child: Material(
        color: filled ? color : (isDark ? AppColors.surfaceMutedDark : Colors.white),
        borderRadius: BorderRadius.circular(14),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 6),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: filled ? color : color.withValues(alpha: 0.28),
                width: 1.2,
              ),
              boxShadow: [
                BoxShadow(
                  color: color.withValues(alpha: filled ? 0.18 : 0.05),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      width: 36,
                      height: 36,
                      decoration: BoxDecoration(
                        color: filled ? Colors.white.withValues(alpha: 0.2) : color.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(icon, size: 18, color: filled ? Colors.white : color),
                    ),
                    if (badgeCount != null && badgeCount! > 0)
                      Positioned(
                        top: -4,
                        right: -6,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                          decoration: BoxDecoration(
                            color: filled ? Colors.white : color,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: filled ? color : Colors.white,
                              width: 1.5,
                            ),
                          ),
                          child: Text(
                            badgeCount! > 99 ? '99+' : '$badgeCount',
                            style: TextStyle(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              color: filled ? color : Colors.white,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 7),
                Text(
                  label,
                  textAlign: TextAlign.center,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11.5,
                    height: 1.2,
                    fontWeight: FontWeight.w700,
                    color: filled ? Colors.white : AppColors.textPrimaryLight,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Shared rounded bottom-sheet frame: grab handle, header, scrollable body,
/// sticky bottom action. Respects keyboard and limits height to 90% of screen
/// so content is always fully visible and scrollable without overflow.
Future<T?> showStaffSheet<T>({
  required BuildContext context,
  required IconData icon,
  required Color accent,
  required String title,
  required String subtitle,
  required Widget Function(BuildContext ctx, StateSetter setSheetState) bodyBuilder,
  required Widget Function(BuildContext ctx, StateSetter setSheetState) actionBuilder,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final media = MediaQuery.of(ctx);
      return StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.only(bottom: media.viewInsets.bottom),
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: media.size.height * 0.9),
            child: Container(
              decoration: BoxDecoration(
                color: AppColors.surfaceLight,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      margin: const EdgeInsets.only(top: 10, bottom: 6),
                      decoration: BoxDecoration(
                        color: AppColors.borderLight,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 8, 12, 12),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 42,
                          height: 42,
                          decoration: BoxDecoration(
                            color: accent.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(icon, color: accent, size: 22),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                title,
                                style: TextStyle(
                                  fontSize: 17,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.textPrimaryLight,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                subtitle,
                                style: TextStyle(
                                  fontSize: 12.5,
                                  height: 1.35,
                                  color: AppColors.textSecondaryLight,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          icon: Icon(Icons.close_rounded, size: 22, color: AppColors.textMutedLight),
                          onPressed: () => Navigator.of(ctx).pop(),
                        ),
                      ],
                    ),
                  ),
                  Divider(height: 1, color: AppColors.surfaceMutedLight),
                  Flexible(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
                      child: bodyBuilder(ctx, setSheetState),
                    ),
                  ),
                  Container(
                    padding: EdgeInsets.fromLTRB(
                      20,
                      10,
                      20,
                      14 + (media.viewInsets.bottom > 0 ? 0 : media.padding.bottom),
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceLight,
                      border: Border(top: BorderSide(color: AppColors.surfaceMutedLight)),
                    ),
                    child: actionBuilder(ctx, setSheetState),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}

/// Composer sheet for Public Responses & Internal Staff Notes.
/// Shows quick templates, a full multi-line input with counter, and the complete
/// history of all entries so staff can read everything without truncation.
Future<void> showStaffComposerSheet({
  required BuildContext context,
  required IconData icon,
  required Color accent,
  required String title,
  required String subtitle,
  required String hint,
  required String buttonLabel,
  required String historyLabel,
  required List<StaffSheetEntry> history,
  required Future<String?> Function(String text) onSubmit,
  String? badgeLabel,
  List<String> quickTemplates = const [],
}) {
  final controller = TextEditingController();
  const maxChars = 1000;
  bool isSubmitting = false;
  String? errorMessage;

  return showStaffSheet<void>(
    context: context,
    icon: icon,
    accent: accent,
    title: title,
    subtitle: subtitle,
    bodyBuilder: (ctx, setSheetState) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (errorMessage != null) ...[
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFFEE2E2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFFCA5A5)),
            ),
            child: Row(
              children: [
                const Icon(Icons.error_outline_rounded, size: 18, color: Color(0xFFDC2626)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    errorMessage!,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF991B1B),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        if (badgeLabel != null) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(
              badgeLabel,
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: accent),
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (quickTemplates.isNotEmpty) ...[
          Text(
            'QUICK RESPONSE TEMPLATES',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
              color: AppColors.textMutedLight,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: quickTemplates.map((tpl) {
              return InkWell(
                onTap: () {
                  controller.text = tpl;
                  controller.selection = TextSelection.fromPosition(
                    TextPosition(offset: controller.text.length),
                  );
                  setSheetState(() {});
                },
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: AppColors.backgroundLight,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: AppColors.borderLight),
                  ),
                  child: Text(
                    tpl,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.textSecondaryLight,
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
        ],
        TextField(
          controller: controller,
          minLines: 3,
          maxLines: 7,
          maxLength: maxChars,
          textCapitalization: TextCapitalization.sentences,
          onChanged: (_) => setSheetState(() {}),
          style: TextStyle(fontSize: 14.5, height: 1.45, color: AppColors.textPrimaryLight),
          decoration: InputDecoration(
            hintText: hint,
            hintMaxLines: 3,
            hintStyle: TextStyle(fontSize: 13.5, color: AppColors.textMutedLight),
            filled: true,
            fillColor: AppColors.backgroundLight,
            contentPadding: const EdgeInsets.all(14),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide(color: AppColors.borderLight),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide(color: AppColors.borderLight),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(14),
              borderSide: BorderSide(color: accent, width: 1.6),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: Text(
                historyLabel.toUpperCase(),
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.6,
                  color: AppColors.textMutedLight,
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                '${history.length} recorded',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: accent),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (history.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 14),
            decoration: BoxDecoration(
              color: AppColors.backgroundLight,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Text(
              'No entries recorded for this ticket yet. Use the field above to log the first entry.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, color: AppColors.textMutedLight, height: 1.4),
            ),
          )
        else
          ...history.reversed.map((e) => StaffEntryCard(entry: e, accent: accent)),
      ],
    ),
    actionBuilder: (ctx, setSheetState) {
      final canSend = controller.text.trim().isNotEmpty && !isSubmitting;
      return SizedBox(
        width: double.infinity,
        height: 48,
        child: ElevatedButton.icon(
          onPressed: canSend
              ? () async {
                  final text = controller.text.trim();
                  setSheetState(() {
                    isSubmitting = true;
                    errorMessage = null;
                  });
                  final err = await onSubmit(text);
                  if (!ctx.mounted) return;
                  if (err == null) {
                    Navigator.of(ctx).pop();
                  } else {
                    setSheetState(() {
                      isSubmitting = false;
                      errorMessage = err;
                    });
                  }
                }
              : null,
          icon: isSubmitting
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.2,
                    color: Colors.white,
                  ),
                )
              : const Icon(Icons.send_rounded, size: 18),
          label: Text(
            isSubmitting ? 'Saving...' : buttonLabel,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: accent,
            foregroundColor: Colors.white,
            disabledBackgroundColor: accent.withValues(alpha: 0.35),
            disabledForegroundColor: Colors.white,
            elevation: 0,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
      );
    },
  );
}

/// Interactive status update sheet with visual status selector chips,
/// optional public status note, and full status progression log.
Future<void> showStaffStatusSheet({
  required BuildContext context,
  required String currentStatus,
  required List<StaffSheetEntry> history,
  required Future<String?> Function(String status, String? note) onSubmit,
}) {
  const statusOptions = [
    ('ACKNOWLEDGED', 'Acknowledged', 'Logged for municipal engineering review', Icons.fact_check_rounded, Color(0xFF2563EB)),
    ('INFO_REQUESTED', 'Info Needed', 'Request additional details from resident', Icons.help_outline_rounded, Color(0xFFD97706)),
    ('ASSIGNED', 'Assigned', 'Assigned to municipal field operations team', Icons.assignment_ind_rounded, Color(0xFF4F46E5)),
    ('IN_PROGRESS', 'In Progress', 'Field crew actively working on site', Icons.engineering_rounded, Color(0xFF0D9488)),
    ('RESOLVED', 'Resolved', 'Repair completed & verified by staff', Icons.verified_rounded, Color(0xFF059669)),
    ('CLOSED', 'Closed', 'Ticket archived & closed', Icons.lock_clock_rounded, Color(0xFF475569)),
    ('REJECTED', 'Rejected', 'Invalid or duplicate report', Icons.cancel_outlined, Color(0xFFDC2626)),
  ];

  String selectedStatus = statusOptions.any((s) => s.$1 == currentStatus)
      ? currentStatus
      : 'IN_PROGRESS';
  final noteController = TextEditingController();
  bool isSubmitting = false;
  String? errorMessage;

  return showStaffSheet<void>(
    context: context,
    icon: Icons.tune_rounded,
    accent: AppColors.primary,
    title: 'Update Ticket Status',
    subtitle: 'Transition operational stage and notify the reporting resident.',
    bodyBuilder: (ctx, setSheetState) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (errorMessage != null) ...[
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFFEE2E2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFFCA5A5)),
            ),
            child: Row(
              children: [
                const Icon(Icons.error_outline_rounded, size: 18, color: Color(0xFFDC2626)),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    errorMessage!,
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF991B1B),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
        Text(
          'SELECT OPERATIONAL STAGE',
          style: TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.6,
            color: AppColors.textMutedLight,
          ),
        ),
        const SizedBox(height: 10),
        ...statusOptions.map((opt) {
          final isSelected = selectedStatus == opt.$1;
          final color = opt.$5;
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: InkWell(
              onTap: () => setSheetState(() => selectedStatus = opt.$1),
              borderRadius: BorderRadius.circular(14),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? color.withValues(alpha: 0.08) : AppColors.backgroundLight,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: isSelected ? color : AppColors.borderLight,
                    width: isSelected ? 1.6 : 1,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 34,
                      height: 34,
                      decoration: BoxDecoration(
                        color: color.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(opt.$4, size: 18, color: color),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            opt.$2,
                            style: TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: isSelected ? color : AppColors.textPrimaryLight,
                            ),
                          ),
                          Text(
                            opt.$3,
                            style: TextStyle(
                              fontSize: 11.5,
                              color: AppColors.textSecondaryLight,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      isSelected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                      color: isSelected ? color : AppColors.textMutedLight,
                      size: 20,
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
        const SizedBox(height: 8),
        Text(
          'STATUS UPDATE NOTE (VISIBLE TO CITIZEN)',
          style: TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w800,
            letterSpacing: 0.6,
            color: AppColors.textMutedLight,
          ),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: noteController,
          minLines: 2,
          maxLines: 4,
          textCapitalization: TextCapitalization.sentences,
          style: TextStyle(fontSize: 14, height: 1.4, color: AppColors.textPrimaryLight),
          decoration: InputDecoration(
            hintText: 'e.g. Field crew dispatched to clear drainage channel...',
            hintStyle: TextStyle(fontSize: 13, color: AppColors.textMutedLight),
            filled: true,
            fillColor: AppColors.backgroundLight,
            contentPadding: const EdgeInsets.all(12),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: AppColors.borderLight),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: BorderSide(color: AppColors.borderLight),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(12),
              borderSide: const BorderSide(color: AppColors.primary, width: 1.5),
            ),
          ),
        ),
        if (history.isNotEmpty) ...[
          const SizedBox(height: 16),
          Text(
            'PROGRESSION AUDIT LOG',
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.6,
              color: AppColors.textMutedLight,
            ),
          ),
          const SizedBox(height: 8),
          ...history.reversed.map(
            (e) => StaffEntryCard(
              entry: e,
              accent: AppColors.primary,
            ),
          ),
        ],
      ],
    ),
    actionBuilder: (ctx, setSheetState) => SizedBox(
      width: double.infinity,
      height: 48,
      child: ElevatedButton.icon(
        onPressed: isSubmitting
            ? null
            : () async {
                final note = noteController.text.trim();
                setSheetState(() {
                  isSubmitting = true;
                  errorMessage = null;
                });
                final err = await onSubmit(selectedStatus, note.isNotEmpty ? note : null);
                if (!ctx.mounted) return;
                if (err == null) {
                  Navigator.of(ctx).pop();
                } else {
                  setSheetState(() {
                    isSubmitting = false;
                    errorMessage = err;
                  });
                }
              },
        icon: isSubmitting
            ? const SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  color: Colors.white,
                ),
              )
            : const Icon(Icons.check_circle_outline_rounded, size: 18),
        label: Text(
          isSubmitting ? 'Updating Status...' : 'Save Status Update',
          style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
        ),
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.primary.withValues(alpha: 0.45),
          disabledForegroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
    ),
  );
}

/// Interactive department dispatch assignment sheet for staff & admins.
Future<void> showStaffAssignSheet({
  required BuildContext context,
  required List<({String id, String name})> departments,
  String? currentDepartmentId,
  required Future<String?> Function(String departmentId) onSubmit,
}) {
  String? selectedDeptId = currentDepartmentId ?? (departments.isNotEmpty ? departments.first.id : null);
  bool isSubmitting = false;
  String? errorMessage;

  return showStaffSheet<void>(
    context: context,
    icon: Icons.apartment_rounded,
    accent: const Color(0xFF4F46E5),
    title: 'Assign Department',
    subtitle: 'Route this civic ticket to the responsible municipal engineering unit.',
    bodyBuilder: (ctx, setSheetState) => Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (errorMessage != null) ...[
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: const Color(0xFFFEE2E2),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFFCA5A5)),
            ),
            child: Text(
              errorMessage!,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF991B1B)),
            ),
          ),
        ],
        if (departments.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Text('No departments available from server yet.'),
          )
        else
          ...departments.map((dept) {
            final isSelected = selectedDeptId == dept.id;
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: InkWell(
                onTap: () => setSheetState(() => selectedDeptId = dept.id),
                borderRadius: BorderRadius.circular(14),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                  decoration: BoxDecoration(
                    color: isSelected ? const Color(0xFF4F46E5).withValues(alpha: 0.08) : AppColors.backgroundLight,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isSelected ? const Color(0xFF4F46E5) : AppColors.borderLight,
                      width: isSelected ? 1.6 : 1,
                    ),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.business_rounded, size: 18, color: Color(0xFF4F46E5)),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          dept.name,
                          style: TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: isSelected ? const Color(0xFF4F46E5) : AppColors.textPrimaryLight,
                          ),
                        ),
                      ),
                      Icon(
                        isSelected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                        color: isSelected ? const Color(0xFF4F46E5) : AppColors.textMutedLight,
                        size: 20,
                      ),
                    ],
                  ),
                ),
              ),
            );
          }),
      ],
    ),
    actionBuilder: (ctx, setSheetState) => SizedBox(
      width: double.infinity,
      height: 48,
      child: ElevatedButton.icon(
        onPressed: (isSubmitting || selectedDeptId == null)
            ? null
            : () async {
                setSheetState(() {
                  isSubmitting = true;
                  errorMessage = null;
                });
                final err = await onSubmit(selectedDeptId!);
                if (!ctx.mounted) return;
                if (err == null) {
                  Navigator.of(ctx).pop();
                } else {
                  setSheetState(() {
                    isSubmitting = false;
                    errorMessage = err;
                  });
                }
              },
        icon: isSubmitting
            ? const SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white),
              )
            : const Icon(Icons.assignment_turned_in_rounded, size: 18),
        label: Text(
          isSubmitting ? 'Assigning...' : 'Assign Department',
          style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
        ),
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF4F46E5),
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        ),
      ),
    ),
  );
}

/// Readable card for a single note / response / history item.
/// Text wraps completely so nothing is ever cut off or hidden.
class StaffEntryCard extends StatelessWidget {
  final StaffSheetEntry entry;
  final Color accent;

  const StaffEntryCard({
    super.key,
    required this.entry,
    required this.accent,
  });

  @override
  Widget build(BuildContext context) {
    final initial = entry.author.trim().isNotEmpty ? entry.author.trim()[0].toUpperCase() : 'S';
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: accent.withValues(alpha: 0.22)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              CircleAvatar(
                radius: 15,
                backgroundColor: accent.withValues(alpha: 0.12),
                child: Text(
                  initial,
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: accent),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            entry.author,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.textPrimaryLight,
                            ),
                          ),
                        ),
                        if (entry.role != null && entry.role!.isNotEmpty) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                            decoration: BoxDecoration(
                              color: accent.withValues(alpha: 0.1),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              entry.role!,
                              style: TextStyle(
                                fontSize: 9.5,
                                fontWeight: FontWeight.w800,
                                color: accent,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (entry.createdAt != null)
                      Text(
                        DateFormat('dd MMM yyyy • hh:mm a').format(entry.createdAt!.toLocal()),
                        style: TextStyle(fontSize: 11, color: AppColors.textMutedLight),
                      ),
                  ],
                ),
              ),
              if (entry.statusBadge != null && entry.statusBadge!.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    entry.statusBadge!.replaceAll('_', ' '),
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: accent,
                    ),
                  ),
                ),
            ],
          ),
          if (entry.content.isNotEmpty) ...[
            const SizedBox(height: 10),
            SelectableText(
              entry.content,
              style: TextStyle(
                fontSize: 13.5,
                height: 1.5,
                color: AppColors.textPrimaryLight,
              ),
            ),
          ],
        ],
      ),
    );
  }
}