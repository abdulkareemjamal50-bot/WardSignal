import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_status_badge.dart';
import '../../../../core/widgets/fix9ja_top_navbar.dart';
import '../../../auth/data/models/user_model.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../../../reports/data/models/report_model.dart';
import '../../../reports/presentation/controllers/reports_controller.dart';

/// Personal user profile screen.
///
/// Strictly dedicated to the individual user's identity, account details,
/// personal posts, reports & civic activity, and Edit Profile — clearly
/// separated from the app-wide Hamburger Navigation Drawer and Settings.
class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  String _activityFilter = 'ALL'; // 'ALL' | 'ACTIVE' | 'RESOLVED'

  String _deriveUsername(UserModel user) {
    final emailLocal = user.email.contains('@')
        ? user.email.split('@').first.trim().toLowerCase()
        : '';
    if (emailLocal.isNotEmpty) {
      final cleaned = emailLocal.replaceAll(RegExp(r'[^a-z0-9._-]'), '');
      if (cleaned.isNotEmpty) return '@$cleaned';
    }
    final nameSlug = (user.name ?? 'resident')
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '');
    return '@${nameSlug.isEmpty ? 'resident' : nameSlug}';
  }

  String _roleLabel(UserModel user) {
    if (user.isAdminRole) return 'Administrator';
    if (user.isStaffRole) return 'Municipal Staff';
    return 'Verified Resident';
  }

  Future<void> _pickAndUploadAvatar(BuildContext context) async {
    final user = ref.read(authNotifierProvider).user;
    if (user == null) return;
    ref.read(audioServiceProvider).playClickSound();

    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Profile Picture',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              'Your photo appears across your Fix9ja posts, comments, and reports.',
              style: TextStyle(
                fontSize: 12.5,
                color: AppColors.textSecondaryLight,
              ),
            ),
            const SizedBox(height: 16),
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: AppColors.primarySoft,
                child: Icon(
                  Icons.camera_alt_rounded,
                  color: AppColors.primary,
                  size: 20,
                ),
              ),
              title: const Text(
                'Take Photo with Camera',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              onTap: () async {
                Navigator.pop(ctx);
                await _captureAndSaveAvatar(ImageSource.camera);
              },
            ),
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: Color(0xFFEFF6FF),
                child: Icon(
                  Icons.photo_library_rounded,
                  color: Color(0xFF2563EB),
                  size: 20,
                ),
              ),
              title: const Text(
                'Choose from Photo Gallery',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              onTap: () async {
                Navigator.pop(ctx);
                await _captureAndSaveAvatar(ImageSource.gallery);
              },
            ),
            if (user.avatar != null && user.avatar!.isNotEmpty)
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFFEE2E2),
                  child: Icon(
                    Icons.delete_outline_rounded,
                    color: AppColors.accentRed,
                    size: 20,
                  ),
                ),
                title: const Text(
                  'Remove Current Picture',
                  style: TextStyle(
                    fontWeight: FontWeight.w600,
                    color: AppColors.accentRed,
                  ),
                ),
                onTap: () async {
                  Navigator.pop(ctx);
                  final ok = await ref
                      .read(authNotifierProvider.notifier)
                      .updateProfile(avatar: '');
                  if (!context.mounted) return;
                  if (ok) {
                    ref.read(audioServiceProvider).playSuccessSound();
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Profile photo removed.')),
                    );
                  } else {
                    ref.read(audioServiceProvider).playErrorSound();
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'Could not remove photo. Please check your connection.',
                        ),
                      ),
                    );
                  }
                },
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _captureAndSaveAvatar(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: 512,
        maxHeight: 512,
        imageQuality: 82,
      );
      if (picked == null) return;
      final bytes = await File(picked.path).readAsBytes();
      final base64String = 'data:image/jpeg;base64,${base64Encode(bytes)}';
      final ok = await ref
          .read(authNotifierProvider.notifier)
          .updateProfile(avatar: base64String);
      if (!mounted) return;
      if (ok) {
        ref.read(audioServiceProvider).playSuccessSound();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Profile photo updated across Fix9ja!'),
            backgroundColor: AppColors.primary,
          ),
        );
      } else {
        ref.read(audioServiceProvider).playErrorSound();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ref.read(authNotifierProvider).errorMessage ??
                  'Could not save photo to server.',
            ),
            backgroundColor: AppColors.accentRed,
          ),
        );
      }
    } catch (e) {
      ref.read(audioServiceProvider).playErrorSound();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error uploading picture: $e')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;
    final myReportsState = ref.watch(myReportsProvider);

    final allPersonalPosts = <ReportModel>[
      ...myReportsState.activeReports,
      ...myReportsState.resolvedReports,
    ]..sort((a, b) {
        final aDt = a.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bDt = b.createdAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bDt.compareTo(aDt);
      });

    final visiblePosts = switch (_activityFilter) {
      'ACTIVE' => myReportsState.activeReports,
      'RESOLVED' => myReportsState.resolvedReports,
      _ => allPersonalPosts,
    };

    final totalReports = allPersonalPosts.length;
    final totalResolved = myReportsState.resolvedReports.length;
    final totalEndorsements = allPersonalPosts.fold<int>(
      0,
      (acc, r) => acc + r.supportCount,
    );

    final bgColor = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final textMuted =
        isDark ? AppColors.textMutedDark : AppColors.textMutedLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: const Fix9jaTopNavbar(title: 'Profile'),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: () async {
          if (user != null) {
            await ref
                .read(myReportsProvider.notifier)
                .loadMyReports(forceRefresh: true);
          }
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
          children: [
            if (user == null)
              _buildGuestView(context, textPrimary, textSecondary)
            else ...[
              // 1. Personal Identity Card
              _buildIdentityCard(
                context: context,
                user: user,
                isDark: isDark,
                cardColor: cardColor,
                borderColor: borderColor,
                textPrimary: textPrimary,
                textSecondary: textSecondary,
              ),
              const SizedBox(height: 14),

              // 2. Personal Impact Metrics
              Row(
                children: [
                  Expanded(
                    child: _buildStatCard(
                      icon: Icons.campaign_rounded,
                      label: 'Posts',
                      value: totalReports.toString(),
                      color: AppColors.primary,
                      cardColor: cardColor,
                      borderColor: borderColor,
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildStatCard(
                      icon: Icons.favorite_rounded,
                      label: 'Endorsements',
                      value: totalEndorsements.toString(),
                      color: AppColors.accentRed,
                      cardColor: cardColor,
                      borderColor: borderColor,
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildStatCard(
                      icon: Icons.task_alt_rounded,
                      label: 'Resolved',
                      value: totalResolved.toString(),
                      color: AppColors.statusResolved,
                      cardColor: cardColor,
                      borderColor: borderColor,
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // 3. Personal Account Information
              _buildSectionHeader('ACCOUNT INFORMATION', textMuted),
              Container(
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: borderColor),
                ),
                child: Column(
                  children: [
                    _AccountInfoRow(
                      icon: Icons.alternate_email_rounded,
                      label: 'Username',
                      value: _deriveUsername(user),
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                    Divider(height: 1, color: borderColor),
                    _AccountInfoRow(
                      icon: Icons.mail_outline_rounded,
                      label: 'Email',
                      value: user.email,
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                    Divider(height: 1, color: borderColor),
                    _AccountInfoRow(
                      icon: Icons.badge_outlined,
                      label: 'Account Role',
                      value: _roleLabel(user),
                      textPrimary: textPrimary,
                      textSecondary: textSecondary,
                    ),
                    if (user.community != null &&
                        user.community!.trim().isNotEmpty) ...[
                      Divider(height: 1, color: borderColor),
                      _AccountInfoRow(
                        icon: Icons.location_on_outlined,
                        label: 'Community',
                        value: user.community!.trim(),
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                      ),
                    ],
                    if (user.phone != null &&
                        user.phone!.trim().isNotEmpty) ...[
                      Divider(height: 1, color: borderColor),
                      _AccountInfoRow(
                        icon: Icons.phone_outlined,
                        label: 'Phone',
                        value: user.phone!.trim(),
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                      ),
                    ],
                    if (user.isStaffRole &&
                        user.departmentName != null &&
                        user.departmentName!.trim().isNotEmpty) ...[
                      Divider(height: 1, color: borderColor),
                      _AccountInfoRow(
                        icon: Icons.apartment_rounded,
                        label: 'Department',
                        value: user.departmentName!.trim(),
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 4. Personal Posts & Civic Activity
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: _buildSectionHeader(
                      'MY POSTS & ACTIVITY ($totalReports)',
                      textMuted,
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.go(RoutePaths.myReports);
                    },
                    style: TextButton.styleFrom(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: const Text(
                      'All Reports',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),

              // Activity Filter Chips
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _buildFilterChip(
                      label: 'All ($totalReports)',
                      selected: _activityFilter == 'ALL',
                      onTap: () => setState(() => _activityFilter = 'ALL'),
                      isDark: isDark,
                      borderColor: borderColor,
                    ),
                    const SizedBox(width: 8),
                    _buildFilterChip(
                      label: 'Active (${myReportsState.activeReports.length})',
                      selected: _activityFilter == 'ACTIVE',
                      onTap: () => setState(() => _activityFilter = 'ACTIVE'),
                      isDark: isDark,
                      borderColor: borderColor,
                    ),
                    const SizedBox(width: 8),
                    _buildFilterChip(
                      label: 'Resolved ($totalResolved)',
                      selected: _activityFilter == 'RESOLVED',
                      onTap: () => setState(() => _activityFilter = 'RESOLVED'),
                      isDark: isDark,
                      borderColor: borderColor,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              if (myReportsState.isLoading && allPersonalPosts.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 28),
                  child: Center(
                    child: CircularProgressIndicator(color: AppColors.primary),
                  ),
                )
              else if (visiblePosts.isEmpty)
                Container(
                  padding: const EdgeInsets.all(22),
                  decoration: BoxDecoration(
                    color: cardColor,
                    borderRadius: AppRadius.radiusMd,
                    border: Border.all(color: borderColor),
                  ),
                  child: Column(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        decoration: BoxDecoration(
                          color: AppColors.primary.withValues(alpha: 0.1),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.post_add_rounded,
                          color: AppColors.primary,
                          size: 24,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        _activityFilter == 'RESOLVED'
                            ? 'No resolved reports yet'
                            : 'No personal posts yet',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Your submitted civic reports, voice notes, and broadcasts will appear here.',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 12.5,
                          height: 1.45,
                          color: textSecondary,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Fix9jaButton(
                        label: 'Create a Civic Post',
                        onPressed: () {
                          ref.read(audioServiceProvider).playClickSound();
                          context.go(RoutePaths.createReport);
                        },
                      ),
                    ],
                  ),
                )
              else
                ...visiblePosts.take(12).map(
                      (report) => _PersonalPostCard(
                        report: report,
                        cardColor: cardColor,
                        borderColor: borderColor,
                        textPrimary: textPrimary,
                        textSecondary: textSecondary,
                        textMuted: textMuted,
                        onTap: () {
                          ref.read(audioServiceProvider).playClickSound();
                          context.push('/app/report/${report.id}');
                        },
                      ),
                    ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildGuestView(
    BuildContext context,
    Color textPrimary,
    Color textSecondary,
  ) {
    return Fix9jaCard(
      padding: const EdgeInsets.all(22),
      child: Column(
        children: [
          Container(
            width: 60,
            height: 60,
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.12),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.person_outline_rounded,
              size: 32,
              color: AppColors.primary,
            ),
          ),
          const SizedBox(height: 14),
          Text(
            'Your Personal Civic Space',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Sign in or create an account to view your personal profile, track your posts, and follow municipal repair progress.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 13,
              height: 1.45,
              color: textSecondary,
            ),
          ),
          const SizedBox(height: 18),
          Fix9jaButton(
            label: 'Sign In / Create Account',
            onPressed: () => context.push(RoutePaths.signIn),
          ),
        ],
      ),
    );
  }

  Widget _buildIdentityCard({
    required BuildContext context,
    required UserModel user,
    required bool isDark,
    required Color cardColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    final roleText = _roleLabel(user);
    return Container(
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A)
                .withValues(alpha: isDark ? 0.24 : 0.05),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Compact Emerald/Slate Header Banner + Overlapping Avatar
          Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                height: 76,
                width: double.infinity,
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: user.isStaffRole
                        ? const [Color(0xFF0F172A), Color(0xFF1E293B)]
                        : const [Color(0xFF064E3B), AppColors.primary],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.24),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            user.isStaffRole
                                ? Icons.shield_rounded
                                : Icons.verified_user_rounded,
                            size: 13,
                            color: user.isStaffRole
                                ? const Color(0xFFFBBF24)
                                : const Color(0xFFA7F3D0),
                          ),
                          const SizedBox(width: 5),
                          Text(
                            roleText,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Positioned(
                left: 16,
                bottom: -34,
                child: GestureDetector(
                  onTap: () => _pickAndUploadAvatar(context),
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(3.5),
                        decoration: BoxDecoration(
                          color: cardColor,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.1),
                              blurRadius: 10,
                              offset: const Offset(0, 3),
                            ),
                          ],
                        ),
                        child: Fix9jaAvatar(
                          avatar: user.avatar,
                          name: user.name,
                          radius: 36,
                          showVerifiedBadge: false,
                        ),
                      ),
                      Positioned(
                        bottom: 0,
                        right: 0,
                        child: Container(
                          padding: const EdgeInsets.all(5.5),
                          decoration: BoxDecoration(
                            color: AppColors.primary,
                            shape: BoxShape.circle,
                            border: Border.all(color: cardColor, width: 2),
                          ),
                          child: const Icon(
                            Icons.camera_alt_rounded,
                            size: 12,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),

          // Overflow-safe Photo + Edit Profile actions
          Padding(
            padding: const EdgeInsets.fromLTRB(104, 10, 16, 0),
            child: Align(
              alignment: Alignment.centerRight,
              child: Wrap(
                alignment: WrapAlignment.end,
                spacing: 8,
                runSpacing: 6,
                children: [
                  OutlinedButton.icon(
                    onPressed: () => _pickAndUploadAvatar(context),
                    icon: const Icon(Icons.photo_camera_outlined, size: 15),
                    label: const Text(
                      'Photo',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor: textPrimary,
                      side: BorderSide(color: borderColor),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: const Size(0, 36),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      textStyle: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                  OutlinedButton.icon(
                    onPressed: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.editProfile);
                    },
                    icon: const Icon(Icons.edit_outlined, size: 15),
                    label: const Text(
                      'Edit Profile',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    style: OutlinedButton.styleFrom(
                      foregroundColor:
                          isDark ? const Color(0xFF6EE7B7) : AppColors.primary,
                      backgroundColor: isDark
                          ? const Color(0xFF064E3B).withValues(alpha: 0.45)
                          : const Color(0xFFF0FDF4),
                      side: BorderSide(
                        color: AppColors.primary.withValues(alpha: 0.35),
                      ),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      minimumSize: const Size(0, 36),
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      textStyle: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Full Display Name, @username, Bio & Personal Chips
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(
                        text: user.name?.trim().isNotEmpty == true
                            ? user.name!.trim()
                            : 'Citizen Resident',
                        style: TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w800,
                          color: textPrimary,
                          letterSpacing: -0.3,
                          height: 1.2,
                        ),
                      ),
                      WidgetSpan(
                        alignment: PlaceholderAlignment.middle,
                        child: Padding(
                          padding: const EdgeInsets.only(left: 5),
                          child: Icon(
                            Icons.verified_rounded,
                            size: 18,
                            color: user.isStaffRole
                                ? const Color(0xFF2563EB)
                                : AppColors.primary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 3),
                Text(
                  _deriveUsername(user),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primary,
                  ),
                ),
                if (user.bio != null && user.bio!.trim().isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Text(
                    user.bio!.trim(),
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.48,
                      color: textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title, Color color) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 6),
      child: Text(
        title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          color: color,
          letterSpacing: 0.75,
        ),
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required bool selected,
    required VoidCallback onTap,
    required bool isDark,
    required Color borderColor,
  }) {
    return InkWell(
      borderRadius: BorderRadius.circular(20),
      onTap: () {
        ref.read(audioServiceProvider).playClickSound();
        onTap();
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 7),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary
              : (isDark ? AppColors.surfaceDark : Colors.white),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: selected ? AppColors.primary : borderColor,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: selected
                ? Colors.white
                : (isDark
                    ? AppColors.textPrimaryDark
                    : AppColors.textPrimaryLight),
          ),
        ),
      ),
    );
  }

  Widget _buildStatCard({
    required IconData icon,
    required String label,
    required String value,
    required Color color,
    required Color cardColor,
    required Color borderColor,
    required Color textPrimary,
    required Color textSecondary,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: AppRadius.radiusMd,
        border: Border.all(color: borderColor),
      ),
      child: Column(
        children: [
          Icon(icon, size: 20, color: color),
          const SizedBox(height: 6),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              value,
              maxLines: 1,
              style: TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: textPrimary,
              ),
            ),
          ),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                color: textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AccountInfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final Color textPrimary;
  final Color textSecondary;

  const _AccountInfoRow({
    required this.icon,
    required this.label,
    required this.value,
    required this.textPrimary,
    required this.textSecondary,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w600,
                    color: textPrimary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PersonalPostCard extends StatelessWidget {
  final ReportModel report;
  final Color cardColor;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final VoidCallback onTap;

  const _PersonalPostCard({
    required this.report,
    required this.cardColor,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final hasAudio = report.audioUrl != null &&
        report.audioUrl!.trim().isNotEmpty &&
        !report.audioUrl!.contains('dummy-data-null');
    final hasVideo =
        report.videoUrl != null && report.videoUrl!.trim().isNotEmpty;

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: AppRadius.radiusMd,
        border: Border.all(color: borderColor),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: AppRadius.radiusMd,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 3.5,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.primary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          report.categoryName ?? 'Civic Issue',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: AppColors.primary,
                          ),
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
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: textPrimary,
                  ),
                ),
                if (report.description.trim().isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Text(
                    report.description.trim(),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 12.5,
                      height: 1.4,
                      color: textSecondary,
                    ),
                  ),
                ],
                const SizedBox(height: 10),
                Wrap(
                  spacing: 12,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          size: 13.5,
                          color: AppColors.primary,
                        ),
                        const SizedBox(width: 3),
                        ConstrainedBox(
                          constraints: const BoxConstraints(maxWidth: 165),
                          child: Text(
                            report.publicArea ?? 'Nigeria',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11.5,
                              color: textSecondary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (report.createdAt != null)
                      Text(
                        DateFormat('dd MMM yyyy')
                            .format(report.createdAt!.toLocal()),
                        style: TextStyle(fontSize: 11.5, color: textMuted),
                      ),
                    if (hasVideo)
                      const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.videocam_outlined,
                            size: 13.5,
                            color: AppColors.primary,
                          ),
                          SizedBox(width: 2),
                          Text(
                            'Video',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primary,
                            ),
                          ),
                        ],
                      ),
                    if (hasAudio)
                      const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.mic_none_rounded,
                            size: 13.5,
                            color: AppColors.primary,
                          ),
                          SizedBox(width: 2),
                          Text(
                            'Voice',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primary,
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Icon(
                      Icons.favorite_outline_rounded,
                      size: 14,
                      color: textMuted,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '${report.supportCount}',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: textSecondary,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Icon(
                      Icons.chat_bubble_outline_rounded,
                      size: 13.5,
                      color: textMuted,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '${report.commentsCount}',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: textSecondary,
                      ),
                    ),
                    const Spacer(),
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 18,
                      color: textMuted,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
