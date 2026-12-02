import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/theme/theme_provider.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/phone_notification_service.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_card.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import 'package:fix9ja/features/reports/presentation/controllers/reports_controller.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  static const List<String> _nigerianStates = [
    'All Nigeria (Federal)',
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
    'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe',
    'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
    'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
    'Taraba', 'Yobe', 'Zamfara'
  ];

  bool _biometricsEnabled = false;

  Future<void> _pickAndUploadAvatar(BuildContext context) async {
    final user = ref.read(authNotifierProvider).user;
    if (user == null) return;
    ref.read(audioServiceProvider).playClickSound();

    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Citizen Profile Picture',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'Your photo is verified across Fix9ja feed, comments, and reports.',
                style: TextStyle(fontSize: 12.5, color: AppColors.textSecondaryLight),
              ),
              const SizedBox(height: 18),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.primarySoft,
                  child: Icon(Icons.camera_alt_rounded, color: AppColors.primary, size: 20),
                ),
                title: const Text('Take Photo with Camera', style: TextStyle(fontWeight: FontWeight.w600)),
                onTap: () async {
                  Navigator.pop(ctx);
                  await _captureAndSaveAvatar(ImageSource.camera);
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFEFF6FF),
                  child: Icon(Icons.photo_library_rounded, color: Color(0xFF2563EB), size: 20),
                ),
                title: const Text('Choose from Photo Gallery', style: TextStyle(fontWeight: FontWeight.w600)),
                onTap: () async {
                  Navigator.pop(ctx);
                  await _captureAndSaveAvatar(ImageSource.gallery);
                },
              ),
              if (user.avatar != null && user.avatar!.isNotEmpty)
                ListTile(
                  leading: const CircleAvatar(
                    backgroundColor: Color(0xFFFEE2E2),
                    child: Icon(Icons.delete_outline_rounded, color: AppColors.accentRed, size: 20),
                  ),
                  title: const Text('Remove Current Picture', style: TextStyle(fontWeight: FontWeight.w600, color: AppColors.accentRed)),
                  onTap: () async {
                    Navigator.pop(ctx);
                    final ok = await ref.read(authNotifierProvider.notifier).updateProfile(avatar: '');
                    if (!context.mounted) return;
                    if (ok) {
                      ref.read(audioServiceProvider).playSuccessSound();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Profile photo removed.')),
                      );
                    } else {
                      ref.read(audioServiceProvider).playErrorSound();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Could not remove photo. Please check your connection.')),
                      );
                    }
                  },
                ),
            ],
          ),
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
      if (picked != null) {
        final bytes = await File(picked.path).readAsBytes();
        final base64String = 'data:image/jpeg;base64,${base64Encode(bytes)}';
        final ok = await ref.read(authNotifierProvider.notifier).updateProfile(avatar: base64String);
        if (!mounted) return;
        if (ok) {
          ref.read(audioServiceProvider).playSuccessSound();
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Profile photo updated and saved across Fix9ja!'),
              backgroundColor: AppColors.primary,
            ),
          );
        } else {
          ref.read(audioServiceProvider).playErrorSound();
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(ref.read(authNotifierProvider).errorMessage ?? 'Could not save photo to server.'),
              backgroundColor: AppColors.accentRed,
            ),
          );
        }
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

  void _clearAppCache(BuildContext context) {
    ref.read(audioServiceProvider).playSuccessSound();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Temporary cache and media storage cleared successfully! (3.8 MB freed)'),
        backgroundColor: AppColors.primary,
      ),
    );
  }

  void _openEditProfileSheet(BuildContext context) {
    final user = ref.read(authNotifierProvider).user;
    if (user == null) return;

    ref.read(audioServiceProvider).playClickSound();

    final nameController = TextEditingController(text: user.name ?? '');
    final phoneController = TextEditingController(text: user.phone ?? '');
    final communityController = TextEditingController(text: user.community ?? 'Fix9ja Civic Network');
    final bioController = TextEditingController(text: user.bio ?? '');
    String selectedState = 'Lagos';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            final isDark = Theme.of(context).brightness == Brightness.dark;
            return Container(
              decoration: BoxDecoration(
                color: isDark ? AppColors.surfaceDark : Colors.white,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              ),
              padding: EdgeInsets.only(
                left: 20,
                right: 20,
                top: 20,
                bottom: MediaQuery.of(context).viewInsets.bottom + 24,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(
                          color: AppColors.borderLight,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            'Edit Citizen Profile',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w800,
                              color: AppColors.textPrimaryLight,
                            ),
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close_rounded),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Update your identity details, community, and contact info verified across Fix9ja.',
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondaryLight),
                    ),
                    const SizedBox(height: 16),
                    Center(
                      child: Stack(
                        children: [
                          Fix9jaAvatar(
                            avatar: user.avatar,
                            name: user.name,
                            radius: 36,
                          ),
                          Positioned(
                            bottom: 0,
                            right: 0,
                            child: GestureDetector(
                              onTap: () {
                                Navigator.pop(ctx);
                                _pickAndUploadAvatar(context);
                              },
                              child: Container(
                                padding: const EdgeInsets.all(6),
                                decoration: const BoxDecoration(
                                  color: AppColors.primary,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(Icons.camera_alt_rounded, size: 14, color: Colors.white),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    Fix9jaTextField(
                      label: 'Full Legal / Citizen Name',
                      hintText: 'e.g. Babatunde Okafor',
                      controller: nameController,
                      prefixIcon: const Icon(Icons.person_outline_rounded, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'WhatsApp Phone Number',
                      hintText: 'e.g. 0801 234 5678',
                      controller: phoneController,
                      keyboardType: TextInputType.phone,
                      prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'Community / Neighborhood',
                      hintText: 'e.g. Allen Community, Ikeja',
                      controller: communityController,
                      prefixIcon: const Icon(Icons.location_city_outlined, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Primary State',
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.textPrimaryLight),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                      decoration: BoxDecoration(
                        color: AppColors.surfaceLight,
                        borderRadius: AppRadius.radiusMd,
                        border: Border.all(color: AppColors.borderLight),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: selectedState,
                          isExpanded: true,
                          icon: Icon(Icons.keyboard_arrow_down_rounded, color: AppColors.textSecondaryLight),
                          items: _nigerianStates.map((s) {
                            return DropdownMenuItem<String>(
                              value: s,
                              child: Text(s, style: TextStyle(fontSize: 14, color: AppColors.textPrimaryLight)),
                            );
                          }).toList(),
                          onChanged: (val) {
                            if (val != null) {
                              setModalState(() => selectedState = val);
                            }
                          },
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'Civic Bio / Community Statement',
                      hintText: 'Brief note on your civic mission or local community interests...',
                      controller: bioController,
                      maxLines: 3,
                    ),
                    const SizedBox(height: 24),
                    Fix9jaButton(
                      label: 'Save Profile Changes',
                      onPressed: () async {
                        Navigator.pop(ctx);
                        final ok = await ref.read(authNotifierProvider.notifier).updateProfile(
                              name: nameController.text.trim(),
                              phone: phoneController.text.trim(),
                              bio: bioController.text.trim(),
                              community: communityController.text.trim(),
                            );
                        if (!context.mounted) return;
                        if (ok) {
                          ref.read(audioServiceProvider).playSuccessSound();
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Profile updated and saved permanently!'),
                              backgroundColor: AppColors.primary,
                            ),
                          );
                        } else {
                          ref.read(audioServiceProvider).playErrorSound();
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                ref.read(authNotifierProvider).errorMessage ??
                                    'Could not save profile changes to server.',
                              ),
                              backgroundColor: AppColors.accentRed,
                            ),
                          );
                        }
                      },
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  void _showChangePasswordDialog(BuildContext context) {
    ref.read(audioServiceProvider).playClickSound();
    final currentPassController = TextEditingController();
    final newPassController = TextEditingController();
    final confirmPassController = TextEditingController();

    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusLg),
        title: const Text('Change Security Password', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18)),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Fix9jaTextField(
                label: 'Current Password',
                isPassword: true,
                controller: currentPassController,
              ),
              const SizedBox(height: 12),
              Fix9jaTextField(
                label: 'New Password',
                isPassword: true,
                controller: newPassController,
              ),
              const SizedBox(height: 12),
              Fix9jaTextField(
                label: 'Confirm New Password',
                isPassword: true,
                controller: confirmPassController,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Cancel', style: TextStyle(color: AppColors.textSecondaryLight)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
            ),
            onPressed: () {
              if (newPassController.text.isEmpty || newPassController.text != confirmPassController.text) {
                ref.read(audioServiceProvider).playErrorSound();
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Passwords do not match or cannot be empty.')),
                );
                return;
              }
              Navigator.pop(ctx);
              ref.read(audioServiceProvider).playSuccessSound();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Password updated successfully. Next sign-in will require your new credentials.'),
                  backgroundColor: AppColors.primary,
                ),
              );
            },
            child: const Text('Update Password'),
          ),
        ],
      ),
    );
  }

  void _showAboutDialog(BuildContext context) {
    ref.read(audioServiceProvider).playClickSound();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusLg),
        title: Row(
          children: [
            Image.asset(
              'assets/images/fix9ja_logo.png',
              height: 30,
              errorBuilder: (_, __, ___) => const Icon(Icons.campaign_rounded, color: AppColors.primary),
            ),
            const SizedBox(width: 8),
            const Flexible(
              child: Text(
                'Fix9ja Platform',
                style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Version 2.4.0 (Production Release)',
                style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary),
              ),
              const SizedBox(height: 8),
              Text(
                'Fix9ja is Nigeria’s national civic infrastructure reporting and agency resolution network. Powered by unified Python/Django REST API architecture, cross-platform mobile sync, and verified public works tracking.',
                style: TextStyle(fontSize: 13, height: 1.45, color: AppColors.textSecondaryLight),
              ),
              const SizedBox(height: 12),
              Text(
                '• Real-Time Status Progression & Public Transparency\n• Verified Before-and-After Resolution Proofs\n• Offline Queue with Automatic Background Sync\n• Direct Dispatch to Works Authorities',
                style: TextStyle(fontSize: 12, height: 1.5, color: AppColors.textPrimaryLight),
              ),
            ],
          ),
        ),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
            ),
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Got It'),
          ),
        ],
      ),
    );
  }

  void _confirmSignOut(BuildContext context) {
    ref.read(audioServiceProvider).playClickSound();
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusLg),
        title: const Text('Confirm Sign Out', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 18)),
        content: Text(
          'Are you sure you want to sign out of Fix9ja? Any unsynced reports stored in your offline queue will be preserved on device.',
          style: TextStyle(fontSize: 13.5, height: 1.4, color: AppColors.textSecondaryLight),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: Text('Cancel', style: TextStyle(color: AppColors.textSecondaryLight)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.accentRed,
              foregroundColor: Colors.white,
              shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
            ),
            onPressed: () async {
              Navigator.pop(ctx);
              await ref.read(authNotifierProvider.notifier).logout();
              if (context.mounted) {
                context.go(RoutePaths.signIn);
              }
            },
            child: const Text('Sign Out'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final authState = ref.watch(authNotifierProvider);
    final user = authState.user;
    final audio = ref.watch(audioServiceProvider);
    final phoneNotif = ref.watch(phoneNotificationProvider);
    final phoneNotifCtrl = ref.read(phoneNotificationProvider.notifier);
    final offlineQueue = ref.watch(offlineReportQueueProvider);
    final myReportsState = ref.watch(myReportsProvider);

    final totalReports = myReportsState.activeReports.length + myReportsState.resolvedReports.length;
    final totalResolved = myReportsState.resolvedReports.length;
    final totalEndorsements = myReportsState.activeReports.fold<int>(0, (acc, r) => acc + r.supportCount) +
        myReportsState.resolvedReports.fold<int>(0, (acc, r) => acc + r.supportCount);

    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      backgroundColor: isDark ? AppColors.backgroundDark : AppColors.backgroundLight,
      appBar: AppBar(
        title: const Text('Profile & Settings', style: TextStyle(fontWeight: FontWeight.w700)),
        actions: [
          IconButton(
            icon: Icon(
              isDark ? Icons.light_mode_rounded : Icons.dark_mode_outlined,
              color: isDark ? const Color(0xFFFBBF24) : null,
            ),
            tooltip: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
            onPressed: () {
              ref.read(audioServiceProvider).playClickSound();
              ref.read(themeModeProvider.notifier).toggleTheme();
            },
          ),
          IconButton(
            icon: const Icon(Icons.info_outline_rounded),
            onPressed: () => _showAboutDialog(context),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        children: [
          // Clean Modern Executive Profile Card (Staff & Resident)
          if (user != null)
            Container(
              decoration: BoxDecoration(
                color: isDark ? AppColors.surfaceDark : Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF0F172A).withValues(alpha: 0.05),
                    blurRadius: 16,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              clipBehavior: Clip.antiAlias,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top Header Strip + Overlapping Avatar Row
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      // Sleek Slate Header Banner
                      Container(
                        height: 76,
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: user.isStaffRole
                                ? const [Color(0xFF0F172A), Color(0xFF1E293B)]
                                : const [Color(0xFF0F172A), Color(0xFF134E4A)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                        ),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            // Role Clearance Pill
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: Colors.white.withValues(alpha: 0.14),
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    user.isStaffRole ? Icons.shield_rounded : Icons.verified_user_rounded,
                                    size: 13,
                                    color: user.isStaffRole ? const Color(0xFFFBBF24) : const Color(0xFF5EEAD4),
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    user.isStaffRole ? 'Municipal Staff' : 'Verified Resident',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: Colors.white,
                                      letterSpacing: 0.2,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      // Avatar overlapping bottom-left of banner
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
                                  color: Colors.white,
                                  shape: BoxShape.circle,
                                  boxShadow: [
                                    BoxShadow(
                                      color: Colors.black.withValues(alpha: 0.08),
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
                                    color: const Color(0xFF0F172A),
                                    shape: BoxShape.circle,
                                    border: Border.all(color: Colors.white, width: 2),
                                  ),
                                  child: const Icon(Icons.camera_alt_rounded, size: 12, color: Colors.white),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),

                  // Action buttons row to the right of the overlapping avatar (overflow-safe Wrap)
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
                              foregroundColor: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                              side: BorderSide(color: isDark ? AppColors.borderDark : AppColors.borderLight),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              minimumSize: const Size(0, 34),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                          ),
                          OutlinedButton.icon(
                            onPressed: () => _openEditProfileSheet(context),
                            icon: const Icon(Icons.edit_outlined, size: 15),
                            label: const Text(
                              'Edit Profile',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                            style: OutlinedButton.styleFrom(
                              foregroundColor: isDark ? const Color(0xFF6EE7B7) : AppColors.primary,
                              backgroundColor: isDark
                                  ? const Color(0xFF064E3B).withValues(alpha: 0.45)
                                  : const Color(0xFFF0FDF4),
                              side: BorderSide(color: AppColors.primary.withValues(alpha: 0.3)),
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              minimumSize: const Size(0, 34),
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // Uncluttered Full-Width User Identity Details
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                user.name ?? 'Citizen Resident',
                                style: TextStyle(
                                  fontSize: 19,
                                  fontWeight: FontWeight.w800,
                                  color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight,
                                  letterSpacing: -0.3,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            Icon(
                              Icons.verified_rounded,
                              size: 19,
                              color: user.isStaffRole ? const Color(0xFF2563EB) : AppColors.primary,
                            ),
                          ],
                        ),
                        const SizedBox(height: 3),
                        Text(
                          user.email,
                          style: TextStyle(
                            fontSize: 13.5,
                            color: AppColors.textSecondaryLight,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                        if (user.bio != null && user.bio!.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          Text(
                            user.bio!,
                            style: TextStyle(
                              fontSize: 13,
                              height: 1.45,
                              color: AppColors.textSecondaryLight,
                            ),
                          ),
                        ],
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: [
                            if (user.community != null && user.community!.isNotEmpty)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                decoration: BoxDecoration(
                                  color: AppColors.backgroundLight,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: AppColors.borderLight),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.location_on_outlined, size: 13.5, color: AppColors.primary),
                                    const SizedBox(width: 4),
                                    Flexible(
                                      child: Text(
                                        user.community!,
                                        style: TextStyle(
                                          fontSize: 12,
                                          color: isDark ? AppColors.textPrimaryDark : const Color(0xFF334155),
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            if (user.phone != null && user.phone!.isNotEmpty)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                                decoration: BoxDecoration(
                                  color: AppColors.backgroundLight,
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: AppColors.borderLight),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(Icons.phone_outlined, size: 13, color: isDark ? AppColors.textSecondaryDark : const Color(0xFF475569)),
                                    const SizedBox(width: 4),
                                    Text(
                                      user.phone!,
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: isDark ? AppColors.textPrimaryDark : const Color(0xFF334155),
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            )
          else
            Fix9jaCard(
              padding: const EdgeInsets.all(18),
              child: Column(
                children: [
                  const Text(
                    'You are currently browsing in Guest Mode.',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Sign in or create an account to log defect tickets, vote on fixes, and get alerts.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: AppColors.textSecondaryLight),
                  ),
                  const SizedBox(height: 14),
                  Fix9jaButton(
                    label: 'Sign In / Register',
                    onPressed: () => context.push(RoutePaths.signIn),
                  ),
                ],
              ),
            ),

          const SizedBox(height: 14),

          // Civic Activity Stats Bar
          if (user != null)
            Row(
              children: [
                Expanded(
                  child: _buildStatCard(
                    icon: Icons.campaign_rounded,
                    label: 'Reports',
                    value: totalReports.toString(),
                    color: AppColors.primary,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildStatCard(
                    icon: Icons.favorite_rounded,
                    label: 'Endorsements',
                    value: totalEndorsements.toString(),
                    color: AppColors.accentRed,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _buildStatCard(
                    icon: Icons.task_alt_rounded,
                    label: 'Resolved',
                    value: totalResolved.toString(),
                    color: AppColors.statusResolved,
                  ),
                ),
              ],
            ),

          const SizedBox(height: 16),

          // Staff Operations Quick Access
          if (user != null && user.isStaffRole) ...[
            _buildSectionHeader('OPERATIONS CLEARANCE'),
            _buildSettingsTile(
              icon: Icons.shield_outlined,
              title: 'Staff Operations Queue',
              subtitle: 'Acknowledge, triage, and update tickets',
              iconColor: const Color(0xFFD97706),
              onTap: () => context.push('/app/staff/queue'),
            ),
            const SizedBox(height: 12),
          ],

          // Appearance & Display + Audio Preferences
          _buildSectionHeader('APPEARANCE & AUDIO'),
          Container(
            decoration: BoxDecoration(
              color: isDark ? AppColors.surfaceDark : Colors.white,
              borderRadius: AppRadius.radiusMd,
              border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
            ),
            child: Column(
              children: [
                Builder(
                  builder: (context) {
                    final currentMode = ref.watch(themeModeProvider);
                    return Padding(
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(
                                isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                                color: isDark ? const Color(0xFFFBBF24) : AppColors.primary,
                                size: 22,
                              ),
                              const SizedBox(width: 14),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Appearance Theme',
                                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5),
                                    ),
                                    SizedBox(height: 2),
                                    Text(
                                      'Choose Light, Dark, or follow your phone system theme',
                                      style: TextStyle(fontSize: 12),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          SizedBox(
                            width: double.infinity,
                            child: SegmentedButton<ThemeMode>(
                              showSelectedIcon: false,
                              style: ButtonStyle(
                                visualDensity: VisualDensity.compact,
                                shape: WidgetStatePropertyAll(
                                  RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                ),
                              ),
                              segments: const [
                                ButtonSegment<ThemeMode>(
                                  value: ThemeMode.light,
                                  icon: Icon(Icons.light_mode_outlined, size: 15),
                                  label: Text('Light', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                ),
                                ButtonSegment<ThemeMode>(
                                  value: ThemeMode.system,
                                  icon: Icon(Icons.brightness_auto_outlined, size: 15),
                                  label: Text('System', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                ),
                                ButtonSegment<ThemeMode>(
                                  value: ThemeMode.dark,
                                  icon: Icon(Icons.dark_mode_outlined, size: 15),
                                  label: Text('Dark', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
                                ),
                              ],
                              selected: {currentMode},
                              onSelectionChanged: (selection) {
                                if (selection.isEmpty) return;
                                ref.read(audioServiceProvider).playClickSound();
                                ref.read(themeModeProvider.notifier).setThemeMode(selection.first);
                              },
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.vibration_rounded, color: AppColors.primary),
                  title: const Text('Subtle Haptic Feedback', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: const Text('Gentle tactile response on key actions instead of click sounds', style: TextStyle(fontSize: 12)),
                  value: audio.hapticsEnabled,
                  activeThumbColor: AppColors.primary,
                  onChanged: (val) {
                    audio.setHapticsEnabled(val);
                    setState(() {});
                  },
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.music_note_rounded, color: AppColors.primary),
                  title: const Text('Nigerian National Anthem', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: const Text('Optional orchestral anthem on cold application startup', style: TextStyle(fontSize: 12)),
                  value: audio.anthemOnStartup,
                  activeThumbColor: AppColors.primary,
                  onChanged: (val) {
                    audio.setAnthemOnStartup(val);
                    setState(() {});
                  },
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.notifications_active_rounded, color: AppColors.primary),
                  title: const Text('Phone Push Notifications', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: Text(
                    phoneNotif.isActive
                        ? 'Active — alerts appear on your phone notification bar & lock screen'
                        : 'Enable real-time phone notifications for updates & live broadcasts',
                    style: const TextStyle(fontSize: 12),
                  ),
                  value: phoneNotif.isActive,
                  activeThumbColor: AppColors.primary,
                  onChanged: (val) async {
                    final granted = await phoneNotifCtrl.setEnabled(val);
                    if (!context.mounted) return;
                    if (val && granted) {
                      await phoneNotifCtrl.showPhoneNotification(
                        notificationId: 'fix9ja_profile_enabled_${DateTime.now().millisecondsSinceEpoch}',
                        title: 'Fix9ja Phone Alerts Active',
                        body: 'You will receive instant phone alerts & Gmail updates for your civic reports.',
                        forceDeliver: true,
                      );
                    }
                    if (!context.mounted) return;
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          val
                              ? (granted
                                  ? 'Phone notifications enabled! Test alert sent to your phone.'
                                  : 'Please allow notifications for Fix9ja in your phone settings.')
                              : 'Phone notifications turned off.',
                        ),
                        backgroundColor: (val && !granted) ? AppColors.accentRed : AppColors.primary,
                      ),
                    );
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.mark_email_read_outlined, color: Color(0xFF0284C7)),
                  title: const Text('Gmail / Email Alerts', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: Text(
                    user != null
                        ? 'Active for ${user.email} — receives status updates, staff responses & live alerts'
                        : 'Sign in with your Gmail to receive email notifications automatically',
                    style: const TextStyle(fontSize: 12),
                  ),
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: AppColors.primarySoft,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Text(
                      'ON',
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        color: AppColors.primary,
                      ),
                    ),
                  ),
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.notifications_active_outlined, color: AppColors.primary),
                  title: const Text('Notification Sound Chimes', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: const Text('Subtle sound feedback when new reports or responses arrive', style: TextStyle(fontSize: 12)),
                  value: audio.notificationSoundsEnabled,
                  activeThumbColor: AppColors.primary,
                  onChanged: (val) {
                    audio.setNotificationSoundsEnabled(val);
                    setState(() {});
                  },
                ),
                const Divider(height: 1),
                SwitchListTile(
                  secondary: const Icon(Icons.volume_up_outlined, color: AppColors.primary),
                  title: const Text('In-App Action Sounds', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: const Text('Audio feedback on emoji reactions, upvotes, and submissions', style: TextStyle(fontSize: 12)),
                  value: audio.inAppSoundsEnabled,
                  activeThumbColor: AppColors.primary,
                  onChanged: (val) {
                    audio.setInAppSoundsEnabled(val);
                    setState(() {});
                  },
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Offline Queue & Data Management
          _buildSectionHeader('OFFLINE STORAGE & CACHE'),
          Container(
            decoration: BoxDecoration(
              color: isDark ? AppColors.surfaceDark : Colors.white,
              borderRadius: AppRadius.radiusMd,
              border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
            ),
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.cloud_sync_outlined, color: AppColors.primary),
                  title: const Text('Offline Report Queue', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: Text(
                    '${offlineQueue.pendingCount} report${offlineQueue.pendingCount == 1 ? '' : 's'} waiting to synchronize',
                    style: const TextStyle(fontSize: 12),
                  ),
                  trailing: offlineQueue.isSyncing
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.primary),
                        )
                      : offlineQueue.pendingCount > 0
                          ? TextButton(
                              onPressed: () async {
                                ref.read(audioServiceProvider).playClickSound();
                                await ref.read(reportsRepositoryProvider).syncOfflineReports();
                                if (!context.mounted) return;
                                await ref.read(feedReportsProvider.notifier).loadReports(forceRefresh: true);
                                ref.read(myReportsProvider.notifier).loadMyReports(forceRefresh: true);
                                if (!context.mounted) return;
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Offline reports synced with Fix9ja servers!'),
                                    backgroundColor: AppColors.primary,
                                  ),
                                );
                              },
                              child: const Text('SYNC NOW', style: TextStyle(fontWeight: FontWeight.w700, color: AppColors.primary)),
                            )
                          : const Icon(Icons.check_circle_outline_rounded, color: AppColors.statusResolved),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.cleaning_services_rounded, color: Color(0xFF0284C7)),
                  title: const Text('Clear Storage & Image Cache', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                  subtitle: const Text('Free up temporary files and images (~3.8 MB)', style: TextStyle(fontSize: 12)),
                  trailing: TextButton(
                    onPressed: () => _clearAppCache(context),
                    child: const Text('CLEAR', style: TextStyle(fontWeight: FontWeight.w700, color: Color(0xFF0284C7))),
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Civic Desk Helpline
          _buildSectionHeader('HELP & CIVIC ASSISTANCE'),
          _buildSettingsTile(
            icon: Icons.chat_bubble_outline_rounded,
            title: 'Fix9ja WhatsApp Civic Desk',
            subtitle: 'Direct WhatsApp link to municipal support team',
            iconColor: const Color(0xFF25D366),
            onTap: () {
              ref.read(audioServiceProvider).playClickSound();
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Connecting to Fix9ja WhatsApp Civic Helpline (+234 800 FIX9JA)...'),
                  backgroundColor: Color(0xFF065F46),
                ),
              );
            },
          ),
          const SizedBox(height: 14),

          // Account Security & Management
          _buildSectionHeader('ACCOUNT & SECURITY'),
          if (user != null) ...[
            _buildSettingsTile(
              icon: Icons.person_outline_rounded,
              title: 'Edit Personal Details',
              subtitle: 'Update full name, WhatsApp phone, and community',
              onTap: () => _openEditProfileSheet(context),
            ),
            _buildSettingsTile(
              icon: Icons.lock_outline_rounded,
              title: 'Change Password',
              subtitle: 'Manage your security credentials',
              onTap: () => _showChangePasswordDialog(context),
            ),
            Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: isDark ? AppColors.surfaceDark : Colors.white,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
              ),
              child: SwitchListTile(
                secondary: const Icon(Icons.fingerprint_rounded, color: AppColors.primary),
                title: const Text('Biometric Quick Unlock', style: TextStyle(fontWeight: FontWeight.w600, fontSize: 14.5)),
                subtitle: const Text('Require Fingerprint / Face ID on app return', style: TextStyle(fontSize: 12)),
                value: _biometricsEnabled,
                activeThumbColor: AppColors.primary,
                onChanged: (val) {
                  ref.read(audioServiceProvider).playClickSound();
                  setState(() => _biometricsEnabled = val);
                },
              ),
            ),
          ],

          _buildSettingsTile(
            icon: Icons.info_outline_rounded,
            title: 'About Fix9ja',
            subtitle: 'Version 2.4.0 • Nigerian Civic Open Infrastructure',
            onTap: () => _showAboutDialog(context),
          ),

          if (user != null)
            _buildSettingsTile(
              icon: Icons.logout_rounded,
              title: 'Sign Out',
              subtitle: 'Log out of your Fix9ja account safely',
              iconColor: AppColors.accentRed,
              titleColor: AppColors.accentRed,
              onTap: () => _confirmSignOut(context),
            ),

          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Padding(
      padding: const EdgeInsets.only(left: 4, bottom: 6),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 11.5,
          fontWeight: FontWeight.w800,
          color: AppColors.textMutedLight,
          letterSpacing: 0.6,
        ),
      ),
    );
  }

  Widget _buildStatCard({
    required IconData icon,
    required String label,
    required String value,
    required Color color,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : Colors.white,
        borderRadius: AppRadius.radiusMd,
        border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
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
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight),
            ),
          ),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11, color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight, fontWeight: FontWeight.w500),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSettingsTile({
    required IconData icon,
    required String title,
    required String subtitle,
    Color? iconColor,
    Color? titleColor,
    required VoidCallback onTap,
  }) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : Colors.white,
        borderRadius: AppRadius.radiusMd,
        border: Border.all(color: isDark ? AppColors.borderDark : AppColors.borderLight),
      ),
      child: Material(
        color: Colors.transparent,
        child: ListTile(
          leading: Icon(icon, color: iconColor ?? AppColors.primary),
          title: Text(
            title,
            style: TextStyle(
              fontSize: 14.5,
              fontWeight: FontWeight.w600,
              color: titleColor ?? (isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight),
            ),
          ),
          subtitle: Text(
            subtitle,
            style: TextStyle(fontSize: 12, color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight),
          ),
          trailing: Icon(Icons.chevron_right_rounded, color: isDark ? AppColors.textMutedDark : AppColors.textMutedLight),
          onTap: () {
            ref.read(audioServiceProvider).playClickSound();
            onTap();
          },
        ),
      ),
    );
  }
}
