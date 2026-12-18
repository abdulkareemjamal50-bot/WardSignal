import 'dart:convert';
import 'dart:io';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/tts_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_reaction_badge.dart';
import '../../../../core/widgets/fix9ja_video_player.dart';
import '../../../../core/widgets/fix9ja_voice_note_card.dart';
import '../../../../core/widgets/fix9ja_feedback_popup.dart';
import '../../../../core/widgets/staff_composer_sheet.dart';
import '../../../staff/presentation/controllers/staff_controller.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../controllers/report_detail_controller.dart';
import '../controllers/reports_controller.dart';
import '../../data/models/report_model.dart';

class ReportDetailScreen extends ConsumerStatefulWidget {
  final String reportId;

  const ReportDetailScreen({super.key, required this.reportId});

  @override
  ConsumerState<ReportDetailScreen> createState() => _ReportDetailScreenState();
}

class _ReportDetailScreenState extends ConsumerState<ReportDetailScreen> {
  final _commentController = TextEditingController();
  final FocusNode _commentFocusNode = FocusNode();
  bool _isSpeaking = false;
  ReportCommentModel? _replyingTo;
  final Set<String> _likedComments = {};

  @override
  void dispose() {
    _commentController.dispose();
    _commentFocusNode.dispose();
    super.dispose();
  }

  Future<void> _submitComment() async {
    final rawText = _commentController.text.trim();
    if (rawText.isEmpty) return;

    final text =
        _replyingTo != null ? '@${_replyingTo!.userName} $rawText' : rawText;

    _commentFocusNode.unfocus();
    final ok = await ref
        .read(reportDetailProvider(widget.reportId).notifier)
        .postComment(text);
    if (!mounted) return;
    if (ok) {
      ref.read(audioServiceProvider).playNotificationSound();
      showPhoneTopNotificationBanner(
        context,
        title: 'Civic Comment Posted',
        message: text,
      );
      _commentController.clear();
      setState(() => _replyingTo = null);
    } else {
      ref.read(audioServiceProvider).playErrorSound();
      final err = ref.read(reportDetailProvider(widget.reportId)).errorMessage;
      showFix9jaFeedbackPopup(
        context,
        title: 'Unable to Post Comment',
        message: err ??
            'Could not save your comment to the server. Please check your connection and try again.',
        isError: true,
      );
    }
  }

  void _editComment(String commentId, String currentContent) {
    final controller = TextEditingController(text: currentContent);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Edit Comment', style: TextStyle(fontWeight: FontWeight.w800)),
        content: TextField(
          controller: controller,
          maxLines: 4,
          minLines: 2,
          autofocus: true,
          decoration: const InputDecoration(
            hintText: 'Update your comment...',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            onPressed: () async {
              final nextText = controller.text.trim();
              if (nextText.isEmpty) return;
              Navigator.pop(ctx);
              final ok = await ref
                  .read(reportDetailProvider(widget.reportId).notifier)
                  .editComment(commentId, nextText);
              ref.read(audioServiceProvider).playClickSound();
              if (!mounted) return;
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(ok
                      ? 'Comment updated.'
                      : 'Could not update comment. Please try again.'),
                ),
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
            ),
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }

  void _openReportContentDialog({String? commentId, required String label}) {
    String selectedCategory = 'HATE_SPEECH';
    final reasonController = TextEditingController();
    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            commentId != null ? 'Report Comment to Admin' : 'Report Post to Admin',
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Flagging "$label" for Administrator review.',
                  style: const TextStyle(fontSize: 12.5, color: Colors.black54),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  value: selectedCategory,
                  decoration: const InputDecoration(
                    labelText: 'Reason Category',
                    border: OutlineInputBorder(),
                    isDense: true,
                  ),
                  items: const [
                    DropdownMenuItem(value: 'HATE_SPEECH', child: Text('Hate Speech / Abuse')),
                    DropdownMenuItem(value: 'FRAUD', child: Text('Fraud / Scam / Impersonation')),
                    DropdownMenuItem(value: 'HARASSMENT', child: Text('Harassment / Threats')),
                    DropdownMenuItem(value: 'SPAM', child: Text('Spam / Misleading')),
                    DropdownMenuItem(value: 'OTHER', child: Text('Other Bad Act')),
                  ],
                  onChanged: (val) {
                    if (val != null) {
                      setDialogState(() => selectedCategory = val);
                    }
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: reasonController,
                  maxLines: 3,
                  decoration: const InputDecoration(
                    labelText: 'Details (Optional)',
                    hintText: 'Describe what happened...',
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () async {
                Navigator.pop(ctx);
                final ok = await ref
                    .read(reportDetailProvider(widget.reportId).notifier)
                    .flagContent(
                      category: selectedCategory,
                      reason: reasonController.text.trim(),
                      commentId: commentId,
                    );
                if (!mounted) return;
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(ok
                        ? 'Submitted to Fix9ja Administrators for review.'
                        : 'Could not submit report. Please sign in and try again.'),
                  ),
                );
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFFD97706),
                foregroundColor: Colors.white,
              ),
              child: const Text('Submit'),
            ),
          ],
        ),
      ),
    );
  }

  void _deleteComment(String commentId) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Comment?'),
        content: const Text(
            'Are you sure you want to remove this comment from this civic report?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () {
              Navigator.pop(ctx);
              ref
                  .read(reportDetailProvider(widget.reportId).notifier)
                  .deleteComment(commentId);
              ref.read(audioServiceProvider).playClickSound();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(content: Text('Comment deleted.')),
              );
            },
            child: const Text('Delete',
                style: TextStyle(
                    color: AppColors.accentRed, fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }

  void _shareComment(ReportCommentModel comment) {
    Clipboard.setData(ClipboardData(
        text: '${comment.userName ?? "Citizen"}: ${comment.content}'));
    ref.read(audioServiceProvider).playClickSound();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Comment copied to clipboard!')),
    );
  }

  Future<void> _handleListenAloud(ReportModel report) async {
    final tts = ref.read(ttsServiceProvider);

    if (_isSpeaking) {
      await tts.stop();
      setState(() => _isSpeaking = false);
      return;
    }

    setState(() => _isSpeaking = true);

    await tts.speakReport(
      reportId: report.id,
      title: report.title,
      description: report.description,
      status: report.status,
      publicArea: report.publicArea ?? 'Nigeria',
    );

    if (mounted) {
      setState(() => _isSpeaking = false);
    }
  }

  void _openShareSheet(BuildContext context, ReportModel report) {
    final shareLink = 'https://fix9ja-web.onrender.com/report/${report.id}';
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(Icons.share_rounded,
                      color: AppColors.primary, size: 22),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Share "${report.title}"',
                      style: const TextStyle(
                          fontSize: 16, fontWeight: FontWeight.w700),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFF25D366),
                  child: Icon(Icons.chat_bubble_outline_rounded,
                      color: Colors.white, size: 20),
                ),
                title: const Text('Share to WhatsApp Community',
                    style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle:
                    const Text('Alert neighborhood group & community executives'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: '${report.title} — $shareLink'));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                        content: Text('Report message copied for WhatsApp!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Colors.black,
                  child: Icon(Icons.alternate_email_rounded,
                      color: Colors.white, size: 20),
                ),
                title: const Text('Share to X (Twitter)',
                    style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: const Text('Tag LGA Chairman, Ministry & Fix9ja Desk'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: '${report.title} $shareLink #Fix9ja'));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                        content: Text('Civic alert copied for X!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFF1877F2),
                  child:
                      Icon(Icons.facebook_rounded, color: Colors.white, size: 20),
                ),
                title: const Text('Share to Facebook',
                    style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle:
                    const Text('Post to LGA Community Voice & Youth Groups'),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: shareLink));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Report link copied for Facebook!')),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.primarySoft,
                  child: Icon(Icons.link_rounded,
                      color: AppColors.primary, size: 20),
                ),
                title: const Text('Copy Fix9ja Report Link',
                    style: TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text(
                  shareLink,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                onTap: () {
                  Clipboard.setData(ClipboardData(text: shareLink));
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                        content: Text('Report link copied to clipboard!')),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openStatusModal(BuildContext context, ReportModel report) {
    showStaffStatusSheet(
      context: context,
      currentStatus: report.status,
      history: report.history
          .map(
            (h) => StaffSheetEntry(
              author: h.changedByName ?? 'Fix9ja System',
              role: h.changedByRole,
              content: h.note ??
                  'Operational status transitioned to ${h.status.replaceAll("_", " ")}.',
              createdAt: h.timestamp,
              statusBadge: h.status,
            ),
          )
          .toList(),
      onSubmit: (selectedStatus, note) async {
        final ok = await ref
            .read(reportDetailProvider(widget.reportId).notifier)
            .updateStatus(selectedStatus, note: note);
        if (ok) {
          ref.read(staffQueueProvider.notifier).loadQueue(forceRefresh: true);
          ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  'Ticket status updated to ${selectedStatus.replaceAll("_", " ")}',
                ),
                backgroundColor: AppColors.primary,
              ),
            );
          }
          return null;
        }
        return ref.read(reportDetailProvider(widget.reportId)).errorMessage ??
            'Unable to update ticket status. Please verify your staff session and connection.';
      },
    );
  }

  void _openNoteModal(BuildContext context, ReportModel report) {
    showStaffComposerSheet(
      context: context,
      icon: Icons.lock_outline_rounded,
      accent: const Color(0xFFD97706),
      title: 'Internal Staff Notes',
      subtitle:
          'Confidential operational log for local staff and supervisors only.',
      badgeLabel: 'Restricted • Staff & Agency Only',
      hint:
          'Write an internal note (e.g. site measurements, equipment needed, contractor updates)...',
      buttonLabel: 'Save Internal Note',
      historyLabel: 'Internal Staff Note Log',
      quickTemplates: const [
        'Verified defect on site; measurements logged for field crew.',
        'Escalated to Works Supervisor for priority equipment dispatch.',
        'Awaiting utility clearance before physical repair begins.',
        'Follow-up inspection scheduled for tomorrow morning.',
      ],
      history: report.internalNotes
          .map(
            (n) => StaffSheetEntry(
              author: n.authorName ?? 'Staff Officer',
              role: n.authorRole ?? 'STAFF',
              content: n.content,
              createdAt: n.createdAt,
            ),
          )
          .toList(),
      onSubmit: (text) async {
        final ok = await ref
            .read(reportDetailProvider(widget.reportId).notifier)
            .addInternalNote(text);
        if (ok) {
          ref.read(staffQueueProvider.notifier).loadQueue(forceRefresh: true);
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Internal staff note saved'),
                backgroundColor: Color(0xFFD97706),
              ),
            );
          }
          return null;
        }
        return ref.read(reportDetailProvider(widget.reportId)).errorMessage ??
            'Could not save internal note. Please check your connection.';
      },
    );
  }

  void _openResponseModal(BuildContext context, ReportModel report) {
    showStaffComposerSheet(
      context: context,
      icon: Icons.campaign_rounded,
      accent: AppColors.primary,
      title: 'Official Public Response',
      subtitle:
          'Published openly to the reporting resident and community feed.',
      badgeLabel: 'Official Public Broadcast',
      hint: 'Write an official update for the citizen and community...',
      buttonLabel: 'Publish Public Response',
      historyLabel: 'Published Official Responses',
      quickTemplates: const [
        'Field engineering crew has been dispatched to inspect and resolve this issue.',
        'Site inspection completed. Materials have been scheduled for repair works.',
        'Repair work is actively underway on site. Thank you for alerting the community.',
        'Issue has been resolved and verified by our municipal field team.',
      ],
      history: report.publicResponses
          .map(
            (pr) => StaffSheetEntry(
              author: pr.authorName ?? 'Fix9ja Municipal Desk',
              role: pr.authorRole ?? 'OFFICIAL',
              content: pr.content,
              createdAt: pr.createdAt,
            ),
          )
          .toList(),
      onSubmit: (text) async {
        final ok = await ref
            .read(reportDetailProvider(widget.reportId).notifier)
            .addPublicResponse(text);
        if (ok) {
          ref.read(staffQueueProvider.notifier).loadQueue(forceRefresh: true);
          ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Official public response published'),
                backgroundColor: AppColors.primary,
              ),
            );
          }
          return null;
        }
        return ref.read(reportDetailProvider(widget.reportId)).errorMessage ??
            'Could not publish official response. Please check your connection.';
      },
    );
  }

  Future<void> _openAssignModal(BuildContext context, ReportModel report) async {
    try {
      final depts = await ref.read(reportsRepositoryProvider).getDepartments();
      if (!context.mounted) return;
      showStaffAssignSheet(
        context: context,
        departments: depts.map((d) => (id: d.id, name: d.name)).toList(),
        currentDepartmentId: report.departmentId,
        onSubmit: (departmentId) async {
          final ok = await ref
              .read(reportDetailProvider(widget.reportId).notifier)
              .assignReport(departmentId: departmentId);
          if (ok) {
            ref.read(staffQueueProvider.notifier).loadQueue(forceRefresh: true);
            ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Ticket routed to selected municipal department'),
                  backgroundColor: Color(0xFF4F46E5),
                ),
              );
            }
            return null;
          }
          return ref.read(reportDetailProvider(widget.reportId)).errorMessage ??
              'Could not assign department. Please try again.';
        },
      );
    } catch (_) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Unable to load municipal departments right now.'),
          backgroundColor: AppColors.accentRed,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(reportDetailProvider(widget.reportId));
    final notifier = ref.read(reportDetailProvider(widget.reportId).notifier);
    final authState = ref.watch(authNotifierProvider);
    final isStaff = authState.isStaff;
    final currentUser = authState.user;

    final report = state.report;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: Text(
          report != null && report.isLive && (report.videoUrl == null || report.videoUrl!.trim().isEmpty)
              ? 'Live Report'
              : 'Report Details',
        ),
        actions: [
          if (report != null)
            IconButton(
              icon: const Icon(Icons.share_outlined),
              onPressed: () => _openShareSheet(context, report),
            ),
          if (report != null &&
              currentUser != null &&
              currentUser.id != report.reporterId)
            IconButton(
              icon: const Icon(Icons.flag_outlined, color: Color(0xFFD97706)),
              tooltip: 'Report Post',
              onPressed: () => _openReportContentDialog(label: report.title),
            ),
          if (report != null &&
              currentUser != null &&
              (currentUser.id == report.reporterId || currentUser.isAdminRole))
            IconButton(
              icon: const Icon(Icons.delete_outline_rounded,
                  color: AppColors.accentRed),
              tooltip: 'Delete Post',
              onPressed: () {
                showDialog(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: const Text('Delete Post?'),
                    content: const Text(
                      'Are you sure you want to delete this uploaded post? This action cannot be undone.',
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: const Text('Cancel'),
                      ),
                      TextButton(
                        onPressed: () async {
                          Navigator.pop(ctx);
                          try {
                            final dio = ref.read(dioClientProvider).dio;
                            await dio.delete('/api/reports/${report.id}/');
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Post deleted.'),
                                backgroundColor: AppColors.primary,
                              ),
                            );
                            Navigator.of(context).maybePop(true);
                          } catch (_) {
                            if (!context.mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text(
                                    'Could not delete post. Please try again.'),
                                backgroundColor: AppColors.accentRed,
                              ),
                            );
                          }
                        },
                        child: const Text(
                          'Delete',
                          style: TextStyle(
                            color: AppColors.accentRed,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
        ],
      ),
      body: state.isLoading && report == null
          ? const Center(
              child: CircularProgressIndicator(color: AppColors.primary))
          : report == null
              ? Center(
                  child: Text(
                    state.errorMessage ?? 'Report not found.',
                    style: const TextStyle(color: AppColors.accentRed),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: () => notifier.loadReportDetails(widget.reportId),
                  color: AppColors.primary,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      // Status & Category Header (Zero Overflow)
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Flexible(
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 10, vertical: 4),
                              decoration: const BoxDecoration(
                                color: AppColors.primarySoft,
                                borderRadius: AppRadius.radiusFull,
                              ),
                              child: Text(
                                report.categoryName ?? 'Civic Infrastructure',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primary,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Fix9jaStatusBadge(status: report.status),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // Title
                      Text(
                        report.title,
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: AppColors.textPrimaryLight,
                          height: 1.25,
                        ),
                      ),
                      const SizedBox(height: 8),

                      // Location & Date
                      Row(
                        children: [
                          Icon(Icons.location_on_outlined,
                              size: 16, color: AppColors.textMutedLight),
                          const SizedBox(width: 4),
                          Expanded(
                            child: Text(
                              report.publicArea ?? 'Nigeria',
                              style: TextStyle(
                                fontSize: 13,
                                color: AppColors.textSecondaryLight,
                                fontWeight: FontWeight.w500,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            report.createdAt != null
                                ? DateFormat('dd MMM yyyy')
                                    .format(report.createdAt!.toLocal())
                                : '',
                            style: TextStyle(
                                fontSize: 12, color: AppColors.textMutedLight),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // Live Broadcast Player (active live always shown; ended replays gated by liveReplaySavingAndPlaybackEnabled)
                      if ((AppConfig.videoAndLiveBroadcastUiEnabled && report.isLive) ||
                          (AppConfig.liveReplaySavingAndPlaybackEnabled &&
                              (report.isReplayProcessing ||
                                  report.isReplayFailed ||
                                  (report.videoUrl != null &&
                                      report.videoUrl!.trim().isNotEmpty)))) ...[
                        Fix9jaVideoPlayer(
                          videoUrl: report.videoUrl ?? '',
                          coverImageUrl: report.coverImage,
                          isLive: report.isLive,
                          replayStatus: report.replayStatus,
                          replayError: report.replayError,
                          height: 245,
                          reportId: report.id,
                          title: report.title,
                          reporterName: report.reporterName,
                          publicArea: report.publicArea,
                          createdAt: report.createdAt,
                          updatedAt: report.updatedAt,
                        ),
                        const SizedBox(height: 14),
                      ],

                      // Resident Voice Note Player (Standalone Stage OR Attached Waveform Strip)
                      if (report.audioUrl != null &&
                          report.audioUrl!.trim().isNotEmpty &&
                          !report.audioUrl!.contains('dummy-data-null') &&
                          (report.audioUrl!.startsWith('http') ||
                              report.audioUrl!.startsWith('/') ||
                              report.audioUrl!.startsWith('data:'))) ...[
                        Builder(
                          builder: (_) {
                            final hasVisual = (AppConfig.videoAndLiveBroadcastUiEnabled && report.isLive) ||
                                (AppConfig.liveReplaySavingAndPlaybackEnabled &&
                                    report.videoUrl != null &&
                                    report.videoUrl!.trim().isNotEmpty) ||
                                report.imageUrls.isNotEmpty ||
                                (report.coverImage != null &&
                                    report.coverImage!.trim().isNotEmpty);
                            return ClipRRect(
                              borderRadius: AppRadius.radiusMd,
                              child: Fix9jaVoiceNoteCard(
                                audioSource: report.audioUrl!,
                                isStandalone: !hasVisual,
                                reporterName: report.reporterName,
                                subtitle: report.publicArea,
                              ),
                            );
                          },
                        ),
                        const SizedBox(height: 14),
                      ],

                      // Media Images Gallery (Real uploaded images — zero dummy fallback)
                      Builder(
                        builder: (ctx) {
                          final hasVideo = report.isLive ||
                              (report.videoUrl != null &&
                                  report.videoUrl!.trim().isNotEmpty);
                          final galleryUrls = report.imageUrls
                              .map((u) => u.trim())
                              .where((u) => u.isNotEmpty)
                              .toList();
                          if (galleryUrls.isEmpty &&
                              !hasVideo &&
                              report.coverImage != null &&
                              report.coverImage!.trim().isNotEmpty) {
                            galleryUrls.add(report.coverImage!.trim());
                          }
                          if (galleryUrls.isEmpty) {
                            return const SizedBox.shrink();
                          }
                          if (galleryUrls.length == 1) {
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 14),
                              child: ClipRRect(
                                borderRadius: AppRadius.radiusMd,
                                child: _buildImage(
                                  galleryUrls.first,
                                  width: double.infinity,
                                  height: 235,
                                ),
                              ),
                            );
                          }
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 14),
                            child: SizedBox(
                              height: 220,
                              child: ListView.separated(
                                scrollDirection: Axis.horizontal,
                                itemCount: galleryUrls.length,
                                separatorBuilder: (_, __) =>
                                    const SizedBox(width: 8),
                                itemBuilder: (context, index) {
                                  final imgUrl = galleryUrls[index];
                                  return ClipRRect(
                                    borderRadius: AppRadius.radiusMd,
                                    child: _buildImage(
                                      imgUrl,
                                      width: 270,
                                      height: 220,
                                    ),
                                  );
                                },
                              ),
                            ),
                          );
                        },
                      ),

                      // Citizen Report Narrative Card (with English Accessibility Read-Aloud)
                      Fix9jaCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Citizen Report Narrative',
                                    style: TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.textPrimaryLight,
                                    ),
                                  ),
                                ),
                                InkWell(
                                  onTap: () => _handleListenAloud(report),
                                  borderRadius: BorderRadius.circular(20),
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                        horizontal: 10, vertical: 5),
                                    decoration: BoxDecoration(
                                      color: _isSpeaking
                                          ? const Color(0xFFEFF6FF)
                                          : AppColors.backgroundLight,
                                      borderRadius: BorderRadius.circular(20),
                                      border: Border.all(
                                        color: _isSpeaking
                                            ? const Color(0xFF3B82F6)
                                            : AppColors.borderLight,
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          _isSpeaking
                                              ? Icons.stop_circle_outlined
                                              : Icons.volume_up_outlined,
                                          size: 15,
                                          color: _isSpeaking
                                              ? const Color(0xFF2563EB)
                                              : AppColors.textSecondaryLight,
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          _isSpeaking
                                              ? 'Stop Audio'
                                              : 'Read Aloud',
                                          style: TextStyle(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                            color: _isSpeaking
                                                ? const Color(0xFF2563EB)
                                                : AppColors.textSecondaryLight,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Text(
                              report.description,
                              style: TextStyle(
                                fontSize: 14,
                                color: AppColors.textSecondaryLight,
                                height: 1.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Interactive Nigerian Emoji Reactions Bar (Web Parity)
                      Fix9jaCard(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Civic Endorsements & Reactions',
                              style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.textPrimaryLight),
                            ),
                            const SizedBox(height: 10),
                            SingleChildScrollView(
                              scrollDirection: Axis.horizontal,
                              child: Row(
                                children: [
                                  _buildDetailReactionBtn(
                                    emoji: 'LOVE',
                                    label: 'Support',
                                    count: report.supportCount,
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playSuccessSound();
                                      notifier.supportReport();
                                    },
                                  ),
                                  const SizedBox(width: 8),
                                  _buildDetailReactionBtn(
                                    emoji: 'LIKE',
                                    label: 'Endorse',
                                    count: (report.reactions['endorse'] ?? 0) +
                                        (report.reactions['LIKE'] ?? 0),
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playClickSound();
                                      notifier.reactToReport('LIKE');
                                    },
                                  ),
                                  const SizedBox(width: 8),
                                  _buildDetailReactionBtn(
                                    emoji: 'FIRE',
                                    label: 'Urgent',
                                    count: (report.reactions['urgent'] ?? 0) +
                                        (report.reactions['FIRE'] ?? 0),
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playClickSound();
                                      notifier.reactToReport('FIRE');
                                    },
                                  ),
                                  const SizedBox(width: 8),
                                  _buildDetailReactionBtn(
                                    emoji: 'CLAP',
                                    label: 'Commend',
                                    count: (report.reactions['commend'] ?? 0) +
                                        (report.reactions['CLAP'] ?? 0),
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playClickSound();
                                      notifier.reactToReport('CLAP');
                                    },
                                  ),
                                  const SizedBox(width: 8),
                                  _buildDetailReactionBtn(
                                    emoji: 'BULB',
                                    label: 'Insight',
                                    count: (report.reactions['insight'] ?? 0) +
                                        (report.reactions['BULB'] ?? 0),
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playClickSound();
                                      notifier.reactToReport('BULB');
                                    },
                                  ),
                                  const SizedBox(width: 8),
                                  _buildDetailReactionBtn(
                                    emoji: 'ALERT',
                                    label: 'Critical',
                                    count: (report.reactions['critical'] ?? 0) +
                                        (report.reactions['ALERT'] ?? 0),
                                    onTap: () {
                                      ref
                                          .read(audioServiceProvider)
                                          .playClickSound();
                                      notifier.reactToReport('ALERT');
                                    },
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Staff Action Panel (Only visible to authenticated Staff)
                      if (isStaff) ...[
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceLight,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: AppColors.borderLight),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.03),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(7),
                                    decoration: BoxDecoration(
                                      color: AppColors.primarySoft,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: const Icon(
                                      Icons.admin_panel_settings_rounded,
                                      size: 18,
                                      color: AppColors.primary,
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'Municipal Staff Dispatch Controls',
                                          style: TextStyle(
                                            fontSize: 14.5,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.textPrimaryLight,
                                          ),
                                        ),
                                        Text(
                                          'Tap an action to update status, publish a response, or log a note',
                                          style: TextStyle(
                                            fontSize: 11.5,
                                            color: AppColors.textSecondaryLight,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              Row(
                                children: [
                                  StaffActionTile(
                                    icon: Icons.tune_rounded,
                                    label: 'Status',
                                    color: AppColors.primary,
                                    filled: true,
                                    onTap: () =>
                                        _openStatusModal(context, report),
                                  ),
                                  const SizedBox(width: 6),
                                  StaffActionTile(
                                    icon: Icons.campaign_rounded,
                                    label: 'Respond',
                                    color: AppColors.primary,
                                    badgeCount: report.publicResponses.length,
                                    onTap: () =>
                                        _openResponseModal(context, report),
                                  ),
                                  const SizedBox(width: 6),
                                  StaffActionTile(
                                    icon: Icons.lock_outline_rounded,
                                    label: 'Note',
                                    color: const Color(0xFFD97706),
                                    badgeCount: report.internalNotes.length,
                                    onTap: () =>
                                        _openNoteModal(context, report),
                                  ),
                                  const SizedBox(width: 6),
                                  StaffActionTile(
                                    icon: Icons.apartment_rounded,
                                    label: 'Assign',
                                    color: const Color(0xFF4F46E5),
                                    onTap: () =>
                                        _openAssignModal(context, report),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 16),

                        // Internal Notes Section (Staff Only — Always visible with full details)
                        Builder(
                          builder: (ctx) {
                            final isDark =
                                Theme.of(ctx).brightness == Brightness.dark;
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: isDark
                                    ? const Color(0xFF78350F)
                                        .withValues(alpha: 0.25)
                                    : const Color(0xFFFFFBEB),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: isDark
                                      ? const Color(0xFFF59E0B)
                                          .withValues(alpha: 0.4)
                                      : const Color(0xFFFDE68A),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Icon(
                                        Icons.lock_rounded,
                                        size: 16,
                                        color: isDark
                                            ? const Color(0xFFFBBF24)
                                            : const Color(0xFFB45309),
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          'Internal Staff Notes (Confidential)',
                                          style: TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: isDark
                                                ? const Color(0xFFFDE68A)
                                                : const Color(0xFF92400E),
                                          ),
                                        ),
                                      ),
                                      InkWell(
                                        onTap: () =>
                                            _openNoteModal(context, report),
                                        borderRadius: BorderRadius.circular(8),
                                        child: Container(
                                          padding: const EdgeInsets.symmetric(
                                              horizontal: 8, vertical: 4),
                                          decoration: BoxDecoration(
                                            color: isDark
                                                ? const Color(0xFF92400E)
                                                    .withValues(alpha: 0.45)
                                                : const Color(0xFFFEF3C7),
                                            borderRadius:
                                                BorderRadius.circular(8),
                                            border: Border.all(
                                                color: const Color(0xFFF59E0B)
                                                    .withValues(alpha: 0.4)),
                                          ),
                                          child: Text(
                                            '+ Add Note',
                                            style: TextStyle(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w800,
                                              color: isDark
                                                  ? const Color(0xFFFDE68A)
                                                  : const Color(0xFFB45309),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 10),
                                  if (report.internalNotes.isEmpty)
                                    Text(
                                      'No internal staff notes recorded yet. Tap "+ Add Note" to log confidential field observations.',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        color: isDark
                                            ? const Color(0xFFFCD34D)
                                            : const Color(0xFF92400E),
                                        height: 1.4,
                                      ),
                                    )
                                  else
                                    ...report.internalNotes.map(
                                      (n) => StaffEntryCard(
                                        entry: StaffSheetEntry(
                                          author:
                                              n.authorName ?? 'Staff Officer',
                                          role: n.authorRole ?? 'STAFF',
                                          content: n.content,
                                          createdAt: n.createdAt,
                                        ),
                                        accent: const Color(0xFFD97706),
                                      ),
                                    ),
                                ],
                              ),
                            );
                          },
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Official Public Responses (Visible to all when present, or always for Staff)
                      if (report.publicResponses.isNotEmpty || isStaff) ...[
                        Builder(
                          builder: (ctx) {
                            final isDark =
                                Theme.of(ctx).brightness == Brightness.dark;
                            return Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: isDark
                                    ? const Color(0xFF064E3B)
                                        .withValues(alpha: 0.35)
                                    : const Color(0xFFF0FDF4),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: isDark
                                      ? const Color(0xFF10B981)
                                          .withValues(alpha: 0.38)
                                      : const Color(0xFFA7F3D0),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Icon(
                                        Icons.verified_rounded,
                                        size: 17,
                                        color: isDark
                                            ? const Color(0xFF34D399)
                                            : AppColors.primary,
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          'Official Public Responses',
                                          style: TextStyle(
                                            fontSize: 13.5,
                                            fontWeight: FontWeight.w800,
                                            color: isDark
                                                ? const Color(0xFF6EE7B7)
                                                : const Color(0xFF065F46),
                                          ),
                                        ),
                                      ),
                                      if (isStaff)
                                        InkWell(
                                          onTap: () => _openResponseModal(
                                              context, report),
                                          borderRadius:
                                              BorderRadius.circular(8),
                                          child: Container(
                                            padding: const EdgeInsets.symmetric(
                                                horizontal: 8, vertical: 4),
                                            decoration: BoxDecoration(
                                              color: isDark
                                                  ? const Color(0xFF065F46)
                                                      .withValues(alpha: 0.55)
                                                  : const Color(0xFFD1FAE5),
                                              borderRadius:
                                                  BorderRadius.circular(8),
                                              border: Border.all(
                                                  color: AppColors.primary
                                                      .withValues(alpha: 0.35)),
                                            ),
                                            child: Text(
                                              '+ Respond',
                                              style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w800,
                                                color: isDark
                                                    ? const Color(0xFF6EE7B7)
                                                    : const Color(0xFF065F46),
                                              ),
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: 10),
                                  if (report.publicResponses.isEmpty)
                                    Text(
                                      'No official public response has been published yet. Tap "+ Respond" to post an official update to the community.',
                                      style: TextStyle(
                                        fontSize: 12.5,
                                        color: isDark
                                            ? const Color(0xFFA7F3D0)
                                            : const Color(0xFF047857),
                                        height: 1.4,
                                      ),
                                    )
                                  else
                                    ...report.publicResponses.map(
                                      (pr) => StaffEntryCard(
                                        entry: StaffSheetEntry(
                                          author: pr.authorName ??
                                              'Fix9ja Municipal Desk',
                                          role: pr.authorRole ?? 'OFFICIAL',
                                          content: pr.content,
                                          createdAt: pr.createdAt,
                                        ),
                                        accent: AppColors.primary,
                                      ),
                                    ),
                                ],
                              ),
                            );
                          },
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Strengthened Status Progression & Audit Timeline Card
                      _buildStatusProgressionCard(report),
                      const SizedBox(height: 16),

                      // Instagram-Style Community Discussion Section
                      Row(
                        children: [
                          const Icon(Icons.forum_outlined,
                              size: 18, color: AppColors.primary),
                          const SizedBox(width: 6),
                          const Flexible(
                            child: Text(
                              'Community Discussion',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                  fontSize: 15, fontWeight: FontWeight.w800),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 2),
                            decoration: BoxDecoration(
                              color: AppColors.primarySoft,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              '${report.comments.length}',
                              style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.primary),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),

                      // Comments List
                      if (report.comments.isEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                              vertical: 24, horizontal: 16),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceLight,
                            borderRadius: AppRadius.radiusMd,
                            border: Border.all(color: AppColors.borderLight),
                          ),
                          child: Column(
                            children: [
                              Icon(Icons.chat_bubble_outline_rounded,
                                  size: 36, color: Colors.grey.shade400),
                              const SizedBox(height: 8),
                              const Text(
                                'No comments yet',
                                style: TextStyle(
                                    fontWeight: FontWeight.w700, fontSize: 14),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Start the civic conversation! Share status, updates, or reply below.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                    fontSize: 12,
                                    color: AppColors.textSecondaryLight),
                              ),
                            ],
                          ),
                        )
                      else
                        ...report.comments.map(
                          (c) {
                            final isMyComment = currentUser != null &&
                                (currentUser.id == c.userId || currentUser.isAdminRole);
                            final isLiked = _likedComments.contains(c.id);

                            return Container(
                              margin: const EdgeInsets.only(bottom: 10),
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceLight,
                                borderRadius: AppRadius.radiusMd,
                                border:
                                    Border.all(color: AppColors.borderLight),
                                boxShadow: [
                                  BoxShadow(
                                    color: Colors.black.withValues(alpha: 0.02),
                                    blurRadius: 4,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Builder(
                                        builder: (ctx) {
                                          final isAuthorMe = currentUser !=
                                                  null &&
                                              (currentUser.id == c.userId ||
                                                  (currentUser.name != null &&
                                                      currentUser.name ==
                                                          c.userName));
                                          return Fix9jaAvatar(
                                            avatar: isAuthorMe
                                                ? (currentUser.avatar ??
                                                    c.userAvatar)
                                                : c.userAvatar,
                                            name: isAuthorMe
                                                ? (currentUser.name ??
                                                    c.userName)
                                                : c.userName,
                                            radius: 17,
                                            showVerifiedBadge: true,
                                          );
                                        },
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Row(
                                              children: [
                                                Flexible(
                                                  child: Text(
                                                    c.userName ??
                                                        'Citizen Resident',
                                                    style: const TextStyle(
                                                        fontWeight:
                                                            FontWeight.w700,
                                                        fontSize: 13),
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                  ),
                                                ),
                                                const SizedBox(width: 6),
                                                Text(
                                                  c.createdAt != null
                                                      ? DateFormat(
                                                              'dd MMM, hh:mm a')
                                                          .format(c.createdAt!
                                                              .toLocal())
                                                      : '',
                                                  style: TextStyle(
                                                      fontSize: 11,
                                                      color: AppColors
                                                          .textMutedLight),
                                                ),
                                              ],
                                            ),
                                            const SizedBox(height: 4),
                                            Text(
                                              c.content,
                                              style: TextStyle(
                                                  fontSize: 13,
                                                  height: 1.35,
                                                  color: AppColors
                                                      .textPrimaryLight),
                                            ),
                                            const SizedBox(height: 8),
                                            // Instagram-style action row (Overflow-safe Wrap)
                                            Wrap(
                                              spacing: 12,
                                              runSpacing: 4,
                                              crossAxisAlignment: WrapCrossAlignment.center,
                                              children: [
                                                InkWell(
                                                  onTap: () {
                                                    ref
                                                        .read(
                                                            audioServiceProvider)
                                                        .playClickSound();
                                                    setState(
                                                        () => _replyingTo = c);
                                                    _commentFocusNode
                                                        .requestFocus();
                                                  },
                                                  child: const Padding(
                                                    padding:
                                                        EdgeInsets.symmetric(
                                                            vertical: 2,
                                                            horizontal: 4),
                                                    child: Row(
                                                      mainAxisSize: MainAxisSize.min,
                                                      children: [
                                                        Icon(
                                                            Icons.reply_rounded,
                                                            size: 14,
                                                            color: AppColors
                                                                .primary),
                                                        SizedBox(width: 4),
                                                        Text(
                                                          'Reply',
                                                          style: TextStyle(
                                                            fontSize: 11.5,
                                                            fontWeight:
                                                                FontWeight.w700,
                                                            color: AppColors
                                                                .primary,
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ),
                                                ),
                                                InkWell(
                                                  onTap: () => _shareComment(c),
                                                  child: Padding(
                                                    padding:
                                                        const EdgeInsets.symmetric(
                                                            vertical: 2,
                                                            horizontal: 4),
                                                    child: Row(
                                                      mainAxisSize: MainAxisSize.min,
                                                      children: [
                                                        Icon(Icons.copy_rounded,
                                                            size: 13,
                                                            color: AppColors
                                                                .textSecondaryLight),
                                                        const SizedBox(width: 4),
                                                        Text(
                                                          'Share',
                                                          style: TextStyle(
                                                            fontSize: 11.5,
                                                            fontWeight:
                                                                FontWeight.w600,
                                                            color: AppColors
                                                                .textSecondaryLight,
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ),
                                                ),
                                                if (isMyComment)
                                                  InkWell(
                                                    onTap: () => _editComment(
                                                        c.id, c.content),
                                                    child: const Padding(
                                                      padding:
                                                          EdgeInsets.symmetric(
                                                              vertical: 2,
                                                              horizontal: 4),
                                                      child: Row(
                                                        mainAxisSize:
                                                            MainAxisSize.min,
                                                        children: [
                                                          Icon(
                                                              Icons
                                                                  .edit_outlined,
                                                              size: 14,
                                                              color: Color(
                                                                  0xFF0284C7)),
                                                          SizedBox(width: 4),
                                                          Text(
                                                            'Edit',
                                                            style: TextStyle(
                                                              fontSize: 11.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w600,
                                                              color: Color(
                                                                  0xFF0284C7),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ),
                                                  ),
                                                if (currentUser != null &&
                                                    !isMyComment)
                                                  InkWell(
                                                    onTap: () =>
                                                        _openReportContentDialog(
                                                      commentId: c.id,
                                                      label:
                                                          'comment by ${c.userName ?? 'Resident'}',
                                                    ),
                                                    child: const Padding(
                                                      padding:
                                                          EdgeInsets.symmetric(
                                                              vertical: 2,
                                                              horizontal: 4),
                                                      child: Row(
                                                        mainAxisSize:
                                                            MainAxisSize.min,
                                                        children: [
                                                          Icon(
                                                              Icons
                                                                  .flag_outlined,
                                                              size: 14,
                                                              color: Color(
                                                                  0xFFD97706)),
                                                          SizedBox(width: 4),
                                                          Text(
                                                            'Report',
                                                            style: TextStyle(
                                                              fontSize: 11.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w600,
                                                              color: Color(
                                                                  0xFFD97706),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ),
                                                  ),
                                                if (isMyComment ||
                                                    (currentUser?.isAdminRole ??
                                                        false))
                                                  InkWell(
                                                    onTap: () =>
                                                        _deleteComment(c.id),
                                                    child: const Padding(
                                                      padding:
                                                          EdgeInsets.symmetric(
                                                              vertical: 2,
                                                              horizontal: 4),
                                                      child: Row(
                                                        mainAxisSize: MainAxisSize.min,
                                                        children: [
                                                          Icon(
                                                              Icons
                                                                  .delete_outline_rounded,
                                                              size: 14,
                                                              color: AppColors
                                                                  .accentRed),
                                                          SizedBox(width: 4),
                                                          Text(
                                                            'Delete',
                                                            style: TextStyle(
                                                              fontSize: 11.5,
                                                              fontWeight:
                                                                  FontWeight
                                                                      .w600,
                                                              color: AppColors
                                                                  .accentRed,
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ),
                                                  ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      // Like reaction toggle
                                      IconButton(
                                        icon: Icon(
                                          isLiked
                                              ? Icons.favorite_rounded
                                              : Icons.favorite_border_rounded,
                                          size: 18,
                                          color: isLiked
                                              ? AppColors.accentRed
                                              : AppColors.textMutedLight,
                                        ),
                                        padding: EdgeInsets.zero,
                                        constraints: const BoxConstraints(),
                                        onPressed: () {
                                          ref
                                              .read(audioServiceProvider)
                                              .playClickSound();
                                          setState(() {
                                            if (isLiked) {
                                              _likedComments.remove(c.id);
                                            } else {
                                              _likedComments.add(c.id);
                                            }
                                          });
                                        },
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            );
                          },
                        ),
                      const SizedBox(height: 48),
                    ],
                  ),
                ),
      bottomNavigationBar: report == null
          ? null
          : Container(
              decoration: BoxDecoration(
                color: AppColors.surfaceLight,
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.08),
                    blurRadius: 8,
                    offset: const Offset(0, -2),
                  ),
                ],
              ),
              padding: EdgeInsets.only(
                left: 12,
                right: 12,
                top: 8,
                bottom: MediaQuery.of(context).viewInsets.bottom > 0
                    ? MediaQuery.of(context).viewInsets.bottom + 8
                    : MediaQuery.of(context).padding.bottom + 8,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Replying To Banner
                  if (_replyingTo != null)
                    Container(
                      margin: const EdgeInsets.only(bottom: 6),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.primarySoft,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.reply_rounded,
                              size: 14, color: AppColors.primary),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'Replying to @${_replyingTo!.userName ?? "Citizen"}',
                              style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primaryDark),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          GestureDetector(
                            onTap: () => setState(() => _replyingTo = null),
                            child: Icon(Icons.close_rounded,
                                size: 16, color: AppColors.textSecondaryLight),
                          ),
                        ],
                      ),
                    ),
                  // Quick Civic Reaction & Phrase Bar
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        ('LOVE', 'Support'),
                        ('LIKE', 'Endorse'),
                        ('FIRE', 'Urgent'),
                        ('CLAP', 'Commend'),
                        ('BULB', 'Insight'),
                        ('ALERT', 'Critical'),
                      ].map((item) {
                        final rxType = item.$1;
                        final rxLabel = item.$2;
                        return Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 3),
                          child: InkWell(
                            onTap: () {
                              ref.read(audioServiceProvider).playClickSound();
                              if (rxType == 'LOVE') {
                                notifier.supportReport();
                              } else {
                                notifier.reactToReport(rxType);
                              }
                            },
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 8, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceMutedLight,
                                borderRadius: BorderRadius.circular(16),
                                border:
                                    Border.all(color: AppColors.borderLight),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Fix9jaReactionBadge(type: rxType, size: 16),
                                  const SizedBox(width: 4),
                                  Text(
                                    rxLabel,
                                    style: TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.textSecondaryLight,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 6),
                  // Input Row
                  Row(
                    children: [
                      Fix9jaAvatar(
                        avatar: currentUser?.avatar,
                        name: currentUser?.name,
                        radius: 17,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _commentController,
                          focusNode: _commentFocusNode,
                          decoration: InputDecoration(
                            hintText: _replyingTo != null
                                ? 'Reply to @${_replyingTo!.userName}...'
                                : 'Add a civic comment...',
                            hintStyle: TextStyle(
                                fontSize: 13, color: AppColors.textMutedLight),
                            contentPadding: const EdgeInsets.symmetric(
                                horizontal: 14, vertical: 8),
                            isDense: true,
                            fillColor: AppColors.backgroundLight,
                            filled: true,
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(20),
                              borderSide:
                                  BorderSide(color: AppColors.borderLight),
                            ),
                            enabledBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(20),
                              borderSide:
                                  BorderSide(color: AppColors.borderLight),
                            ),
                            focusedBorder: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(20),
                              borderSide:
                                  const BorderSide(color: AppColors.primary),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      IconButton(
                        icon: const Icon(Icons.send_rounded,
                            color: AppColors.primary, size: 22),
                        onPressed: _submitComment,
                      ),
                    ],
                  ),
                ],
              ),
            ),
    );
  }

  int _statusStageIndex(String status) {
    switch (status.toUpperCase()) {
      case 'SUBMITTED':
        return 0;
      case 'ACKNOWLEDGED':
      case 'INFO_REQUESTED':
      case 'ASSIGNED':
        return 1;
      case 'IN_PROGRESS':
        return 2;
      case 'RESOLVED':
      case 'CLOSED':
        return 3;
      default:
        return 0;
    }
  }

  Widget _buildStatusProgressionCard(ReportModel report) {
    final currentStage = _statusStageIndex(report.status);
    const stages = [
      ('Submitted', Icons.outbox_rounded),
      ('Reviewed', Icons.fact_check_outlined),
      ('In Progress', Icons.engineering_outlined),
      ('Resolved', Icons.verified_outlined),
    ];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.borderLight),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.timeline_rounded,
                  size: 18, color: AppColors.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Report Status & Progression Timeline',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    color: AppColors.textPrimaryLight,
                  ),
                ),
              ),
              Fix9jaStatusBadge(status: report.status),
            ],
          ),
          const SizedBox(height: 16),
          // 4-Stage Visual Stepper
          Row(
            children: List.generate(stages.length, (i) {
              final isDone = i <= currentStage && report.status != 'REJECTED';
              final isCurrent =
                  i == currentStage && report.status != 'REJECTED';
              return Expanded(
                child: Column(
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Container(
                            height: 3,
                            color: i == 0
                                ? Colors.transparent
                                : (isDone
                                    ? AppColors.primary
                                    : AppColors.borderLight),
                          ),
                        ),
                        Container(
                          width: 28,
                          height: 28,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: isDone
                                ? AppColors.primary
                                : AppColors.surfaceMutedLight,
                            border: Border.all(
                              color: isCurrent
                                  ? AppColors.primaryDark
                                  : (isDone
                                      ? AppColors.primary
                                      : const Color(0xFFCBD5E1)),
                              width: isCurrent ? 2 : 1,
                            ),
                          ),
                          child: Icon(
                            isDone ? Icons.check_rounded : stages[i].$2,
                            size: 14,
                            color: isDone
                                ? Colors.white
                                : AppColors.textMutedLight,
                          ),
                        ),
                        Expanded(
                          child: Container(
                            height: 3,
                            color: i == stages.length - 1
                                ? Colors.transparent
                                : (i < currentStage
                                    ? AppColors.primary
                                    : AppColors.borderLight),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      stages[i].$1,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight:
                            isCurrent ? FontWeight.w800 : FontWeight.w600,
                        color: isDone
                            ? AppColors.textPrimaryLight
                            : AppColors.textMutedLight,
                      ),
                    ),
                  ],
                ),
              );
            }),
          ),
          if (report.history.isNotEmpty) ...[
            const SizedBox(height: 16),
            Divider(height: 1, color: AppColors.surfaceMutedLight),
            const SizedBox(height: 14),
            ...report.history.asMap().entries.map((entry) {
              final idx = entry.key;
              final h = entry.value;
              final isLast = idx == report.history.length - 1;
              return IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Column(
                      children: [
                        Container(
                          width: 11,
                          height: 11,
                          margin: const EdgeInsets.only(top: 3),
                          decoration: BoxDecoration(
                            color: isLast
                                ? AppColors.primary
                                : const Color(0xFF94A3B8),
                            shape: BoxShape.circle,
                          ),
                        ),
                        if (!isLast)
                          Expanded(
                            child: Container(
                              width: 2,
                              margin: const EdgeInsets.symmetric(vertical: 3),
                              color: AppColors.borderLight,
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Padding(
                        padding: EdgeInsets.only(bottom: isLast ? 0 : 14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Flexible(
                                  child: Text(
                                    h.status.replaceAll('_', ' '),
                                    style: TextStyle(
                                      fontWeight: FontWeight.w800,
                                      fontSize: 12.5,
                                      color: AppColors.textPrimaryLight,
                                    ),
                                  ),
                                ),
                                if (h.changedByName != null &&
                                    h.changedByName!.isNotEmpty) ...[
                                  const SizedBox(width: 6),
                                  Flexible(
                                    child: Text(
                                      '• ${h.changedByName}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.textSecondaryLight,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            if (h.note != null && h.note!.isNotEmpty) ...[
                              const SizedBox(height: 3),
                              Text(
                                h.note!,
                                style: TextStyle(
                                  fontSize: 12.5,
                                  height: 1.4,
                                  color: AppColors.textSecondaryLight,
                                ),
                              ),
                            ],
                            const SizedBox(height: 3),
                            Text(
                              h.timestamp != null
                                  ? DateFormat('dd MMM yyyy • hh:mm a')
                                      .format(h.timestamp!.toLocal())
                                  : '',
                              style: TextStyle(
                                fontSize: 11,
                                color: AppColors.textMutedLight,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _buildDetailReactionBtn({
    required String emoji,
    required String label,
    required int count,
    required VoidCallback onTap,
  }) {
    final hasCount = count > 0;
    final accentColor = Fix9jaReactionBadge.colorFor(emoji);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
        decoration: BoxDecoration(
          color: hasCount
              ? accentColor.withValues(alpha: 0.1)
              : AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: hasCount
                ? accentColor.withValues(alpha: 0.4)
                : AppColors.borderLight,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Fix9jaReactionBadge(type: emoji, size: 18),
            const SizedBox(width: 6),
            Text(
              hasCount ? '$label ($count)' : label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: hasCount ? FontWeight.w700 : FontWeight.w600,
                color: hasCount ? accentColor : AppColors.textSecondaryLight,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildImage(String url, {double width = 260, double height = 210}) {
    final trimmed = url.trim();
    if (trimmed.startsWith('data:image/')) {
      try {
        final commaIdx = trimmed.indexOf(',');
        final base64Str = commaIdx != -1 ? trimmed.substring(commaIdx + 1) : trimmed;
        final bytes = base64Decode(base64Str);
        return Image.memory(bytes, width: width, height: height, fit: BoxFit.cover);
      } catch (_) {}
    } else if (trimmed.startsWith('file://') || File(trimmed).existsSync()) {
      try {
        final cleanPath = trimmed.startsWith('file://')
            ? trimmed.replaceFirst('file://', '')
            : trimmed;
        final file = File(cleanPath);
        if (file.existsSync()) {
          return Image.file(file, width: width, height: height, fit: BoxFit.cover);
        }
      } catch (_) {}
    } else if (trimmed.startsWith('/media/')) {
      final fullUrl = '${AppConfig.apiBaseUrl}$trimmed';
      return CachedNetworkImage(
        imageUrl: fullUrl,
        width: width,
        height: height,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(
          width: width,
          height: height,
          color: AppColors.shimmerBase,
        ),
        errorWidget: (_, __, ___) => Container(
          width: width,
          height: height,
          color: AppColors.surfaceMutedLight,
          child: Icon(Icons.broken_image_rounded, color: AppColors.textMutedLight),
        ),
      );
    } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      final resolvedUrl = (trimmed.startsWith('http://localhost:8000/') ||
              trimmed.startsWith('http://127.0.0.1:8000/'))
          ? '${AppConfig.apiBaseUrl}${Uri.parse(trimmed).path}'
          : trimmed;
      return CachedNetworkImage(
        imageUrl: resolvedUrl,
        width: width,
        height: height,
        fit: BoxFit.cover,
        placeholder: (_, __) => Container(
          width: width,
          height: height,
          color: AppColors.shimmerBase,
        ),
        errorWidget: (_, __, ___) => Container(
          width: width,
          height: height,
          color: AppColors.surfaceMutedLight,
          child: Icon(Icons.broken_image_rounded, color: AppColors.textMutedLight),
        ),
      );
    } else if (trimmed.startsWith('assets/')) {
      return Image.asset(trimmed, width: width, height: height, fit: BoxFit.cover);
    }
    return Container(
      width: width,
      height: height,
      color: AppColors.surfaceMutedLight,
      child: Center(
        child: Icon(Icons.image_not_supported_outlined,
            size: 32, color: AppColors.textMutedLight),
      ),
    );
  }
}
