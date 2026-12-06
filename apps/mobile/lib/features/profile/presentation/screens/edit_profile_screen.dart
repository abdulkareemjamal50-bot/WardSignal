import 'dart:convert';
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/widgets/fix9ja_avatar.dart';
import '../../../../core/widgets/fix9ja_button.dart';
import '../../../../core/widgets/fix9ja_text_field.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';

/// Shared dedicated Edit Profile screen, accessible from both the personal
/// Profile screen and the Hamburger Navigation Drawer.
class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  static const List<String> _nigerianStates = [
    'All Nigeria (Federal)',
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
    'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT (Abuja)', 'Gombe',
    'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos',
    'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
    'Taraba', 'Yobe', 'Zamfara',
  ];

  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _communityController;
  late final TextEditingController _bioController;
  String _selectedState = 'Lagos';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final user = ref.read(authNotifierProvider).user;
    _nameController = TextEditingController(text: user?.name ?? '');
    _phoneController = TextEditingController(text: user?.phone ?? '');
    _communityController =
        TextEditingController(text: user?.community ?? '');
    _bioController = TextEditingController(text: user?.bio ?? '');

    final commLower = (user?.community ?? '').toLowerCase();
    for (final s in _nigerianStates) {
      if (s != 'All Nigeria (Federal)' &&
          commLower.contains(s.toLowerCase().replaceAll(' (abuja)', ''))) {
        _selectedState = s;
        break;
      }
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _communityController.dispose();
    _bioController.dispose();
    super.dispose();
  }

  Future<void> _pickAvatar(ImageSource source) async {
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
            content: Text('Profile photo updated!'),
            backgroundColor: AppColors.primary,
          ),
        );
      } else {
        ref.read(audioServiceProvider).playErrorSound();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              ref.read(authNotifierProvider).errorMessage ??
                  'Could not update photo.',
            ),
            backgroundColor: AppColors.accentRed,
          ),
        );
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Error selecting photo: $e')),
      );
    }
  }

  void _openAvatarOptions(BuildContext context) {
    final user = ref.read(authNotifierProvider).user;
    if (user == null) return;
    ref.read(audioServiceProvider).playClickSound();
    showModalBottomSheet<void>(
      context: context,
      useSafeArea: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: AppColors.primarySoft,
                child: Icon(Icons.camera_alt_rounded,
                    color: AppColors.primary, size: 20),
              ),
              title: const Text('Take Photo with Camera',
                  style: TextStyle(fontWeight: FontWeight.w600)),
              onTap: () {
                Navigator.pop(ctx);
                _pickAvatar(ImageSource.camera);
              },
            ),
            ListTile(
              leading: const CircleAvatar(
                backgroundColor: Color(0xFFEFF6FF),
                child: Icon(Icons.photo_library_rounded,
                    color: Color(0xFF2563EB), size: 20),
              ),
              title: const Text('Choose from Photo Gallery',
                  style: TextStyle(fontWeight: FontWeight.w600)),
              onTap: () {
                Navigator.pop(ctx);
                _pickAvatar(ImageSource.gallery);
              },
            ),
            if (user.avatar != null && user.avatar!.isNotEmpty)
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: Color(0xFFFEE2E2),
                  child: Icon(Icons.delete_outline_rounded,
                      color: AppColors.accentRed, size: 20),
                ),
                title: const Text('Remove Current Picture',
                    style: TextStyle(
                        fontWeight: FontWeight.w600,
                        color: AppColors.accentRed)),
                onTap: () async {
                  final messenger = ScaffoldMessenger.of(context);
                  Navigator.pop(ctx);
                  final ok = await ref
                      .read(authNotifierProvider.notifier)
                      .updateProfile(avatar: '');
                  if (!mounted) return;
                  if (ok) {
                    ref.read(audioServiceProvider).playSuccessSound();
                    messenger.showSnackBar(
                      const SnackBar(content: Text('Profile photo removed.')),
                    );
                  }
                },
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _saveProfile() async {
    final trimmedName = _nameController.text.trim();
    if (trimmedName.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Display name cannot be empty.'),
          backgroundColor: AppColors.accentRed,
        ),
      );
      return;
    }

    setState(() => _saving = true);
    final ok = await ref.read(authNotifierProvider.notifier).updateProfile(
          name: trimmedName,
          phone: _phoneController.text.trim(),
          bio: _bioController.text.trim(),
          community: _communityController.text.trim(),
        );
    if (!mounted) return;
    setState(() => _saving = false);

    if (ok) {
      ref.read(audioServiceProvider).playSuccessSound();
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Profile updated and saved!'),
          backgroundColor: AppColors.primary,
        ),
      );
      if (Navigator.of(context).canPop()) {
        Navigator.of(context).pop();
      }
    } else {
      ref.read(audioServiceProvider).playErrorSound();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            ref.read(authNotifierProvider).errorMessage ??
                'Could not save profile changes.',
          ),
          backgroundColor: AppColors.accentRed,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final user = ref.watch(authNotifierProvider).user;

    final bgColor = isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    if (user == null) {
      return Scaffold(
        backgroundColor: bgColor,
        appBar: AppBar(title: const Text('Edit Profile')),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'Sign in to edit your Fix9ja profile.',
                  style: TextStyle(fontSize: 15, color: textPrimary),
                ),
                const SizedBox(height: 16),
                Fix9jaButton(
                  label: 'Sign In',
                  onPressed: () => context.go(RoutePaths.signIn),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('Edit Profile'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Column(
                  children: [
                    GestureDetector(
                      onTap: () => _openAvatarOptions(context),
                      child: Stack(
                        children: [
                          Fix9jaAvatar(
                            avatar: user.avatar,
                            name: user.name,
                            radius: 42,
                          ),
                          Positioned(
                            bottom: 0,
                            right: 0,
                            child: Container(
                              padding: const EdgeInsets.all(7),
                              decoration: BoxDecoration(
                                color: AppColors.primary,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: cardColor,
                                  width: 2.5,
                                ),
                              ),
                              child: const Icon(
                                Icons.camera_alt_rounded,
                                size: 15,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () => _openAvatarOptions(context),
                      child: const Text(
                        'Change Profile Photo',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: AppColors.primary,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: cardColor,
                  borderRadius: AppRadius.radiusMd,
                  border: Border.all(color: borderColor),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Fix9jaTextField(
                      label: 'Full Display Name',
                      hintText: 'e.g. Abdulkareem Jamal',
                      controller: _nameController,
                      prefixIcon:
                          const Icon(Icons.person_outline_rounded, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'WhatsApp Phone Number',
                      hintText: 'e.g. 0801 234 5678',
                      controller: _phoneController,
                      keyboardType: TextInputType.phone,
                      prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'Community / Neighborhood',
                      hintText: 'e.g. Allen Community, Ikeja',
                      controller: _communityController,
                      prefixIcon:
                          const Icon(Icons.location_city_outlined, size: 20),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'Primary State',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: textPrimary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 2),
                      decoration: BoxDecoration(
                        color: isDark
                            ? AppColors.backgroundDark
                            : AppColors.surfaceLight,
                        borderRadius: AppRadius.radiusMd,
                        border: Border.all(color: borderColor),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String>(
                          value: _selectedState,
                          isExpanded: true,
                          dropdownColor: cardColor,
                          icon: Icon(
                            Icons.keyboard_arrow_down_rounded,
                            color: textSecondary,
                          ),
                          items: _nigerianStates
                              .map(
                                (s) => DropdownMenuItem<String>(
                                  value: s,
                                  child: Text(
                                    s,
                                    style: TextStyle(
                                      fontSize: 14,
                                      color: textPrimary,
                                    ),
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (val) {
                            if (val != null) {
                              setState(() => _selectedState = val);
                            }
                          },
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    Fix9jaTextField(
                      label: 'Civic Bio',
                      hintText:
                          'Share a brief note about your community interests...',
                      controller: _bioController,
                      maxLines: 3,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              Fix9jaButton(
                label: _saving ? 'Saving...' : 'Save Profile Changes',
                isLoading: _saving,
                onPressed: _saving ? null : _saveProfile,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
