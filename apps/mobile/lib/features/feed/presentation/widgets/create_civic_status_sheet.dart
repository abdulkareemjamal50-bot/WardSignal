import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../auth/presentation/controllers/auth_controller.dart';
import '../controllers/civic_stories_controller.dart';

class CreateCivicStatusSheet extends ConsumerStatefulWidget {
  const CreateCivicStatusSheet({super.key});

  @override
  ConsumerState<CreateCivicStatusSheet> createState() => _CreateCivicStatusSheetState();
}

class _CreateCivicStatusSheetState extends ConsumerState<CreateCivicStatusSheet> {
  final TextEditingController _textController = TextEditingController();
  final TextEditingController _locationController = TextEditingController();
  String _selectedGradient = 'fix9ja';
  String? _photoDataUri;
  bool _isPhotoTab = false;

  final List<Map<String, dynamic>> _gradients = [
    {
      'id': 'fix9ja',
      'name': 'Fix9ja Green',
      'gradient': const LinearGradient(
        colors: [Color(0xFF059669), Color(0xFF008751), Color(0xFF064E3B)],
      ),
    },
    {
      'id': 'sunset',
      'name': 'Sunset',
      'gradient': const LinearGradient(
        colors: [Color(0xFFF43F5E), Color(0xFFDB2777), Color(0xFFF59E0B)],
      ),
    },
    {
      'id': 'indigo',
      'name': 'Indigo',
      'gradient': const LinearGradient(
        colors: [Color(0xFF4F46E5), Color(0xFF7E22CE), Color(0xFF0F172A)],
      ),
    },
    {
      'id': 'cyan',
      'name': 'Cyan',
      'gradient': const LinearGradient(
        colors: [Color(0xFF06B6D4), Color(0xFF2563EB), Color(0xFF312E81)],
      ),
    },
    {
      'id': 'amber',
      'name': 'Amber',
      'gradient': const LinearGradient(
        colors: [Color(0xFFF59E0B), Color(0xFFEA580C), Color(0xFFB91C1C)],
      ),
    },
  ];

  @override
  void initState() {
    super.initState();
    final user = ref.read(authNotifierProvider).user;
    _locationController.text = user?.community ?? 'Ikeja Community, Lagos';
  }

  @override
  void dispose() {
    _textController.dispose();
    _locationController.dispose();
    super.dispose();
  }

  Future<void> _pickImage(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(source: source, maxWidth: 1200, imageQuality: 85);
      if (picked != null) {
        final bytes = await picked.readAsBytes();
        setState(() {
          _photoDataUri = 'data:image/jpeg;base64,${base64Encode(bytes)}';
          _isPhotoTab = true;
        });
      }
    } catch (_) {}
  }

  void _submitStatus() {
    final user = ref.read(authNotifierProvider).user;
    final text = _textController.text.trim();
    final location = _locationController.text.trim().isEmpty ? 'Nigeria Community' : _locationController.text.trim();

    if (!_isPhotoTab && text.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter your status message')),
      );
      return;
    }

    if (_isPhotoTab && _photoDataUri == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select or capture a photo')),
      );
      return;
    }

    ref.read(civicStoriesProvider.notifier).addStory(
          userId: user?.id ?? 'user-current',
          userName: user?.name ?? 'Citizen',
          userAvatar: user?.avatar,
          location: location,
          type: _isPhotoTab ? 'photo' : 'text',
          content: _isPhotoTab ? _photoDataUri! : text,
          bgGradient: _isPhotoTab ? null : _selectedGradient,
        );

    ref.read(audioServiceProvider).playSuccessSound();
    Navigator.pop(context);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Your 24-Hour Civic Status is now live!'),
        backgroundColor: AppColors.primary,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: MediaQuery.of(context).size.height * 0.82,
      padding: EdgeInsets.only(
        top: 16,
        left: 20,
        right: 20,
        bottom: MediaQuery.of(context).viewInsets.bottom + 16,
      ),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Row(
                children: [
                  Icon(Icons.amp_stories_rounded, color: AppColors.primary, size: 22),
                  SizedBox(width: 8),
                  Text(
                    'Create Community Status',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
              IconButton(
                icon: const Icon(Icons.close_rounded),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Segmented selector: Text Status vs Photo Status
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: AppColors.surfaceMutedLight,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: () => setState(() => _isPhotoTab = false),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: BoxDecoration(
                        color: !_isPhotoTab ? AppColors.surfaceLight : Colors.transparent,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: !_isPhotoTab
                            ? [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 4)]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.text_fields_rounded,
                            size: 16,
                            color: !_isPhotoTab ? AppColors.primary : AppColors.textMutedLight,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            'Text Status',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: !_isPhotoTab ? FontWeight.w800 : FontWeight.w600,
                              color: !_isPhotoTab ? AppColors.primary : AppColors.textSecondaryLight,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: InkWell(
                    onTap: () => setState(() => _isPhotoTab = true),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: BoxDecoration(
                        color: _isPhotoTab ? AppColors.surfaceLight : Colors.transparent,
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: _isPhotoTab
                            ? [BoxShadow(color: Colors.black.withValues(alpha: 0.05), blurRadius: 4)]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.camera_alt_outlined,
                            size: 16,
                            color: _isPhotoTab ? AppColors.primary : AppColors.textMutedLight,
                          ),
                          const SizedBox(width: 6),
                          Text(
                            'Photo / Live Shot',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: _isPhotoTab ? FontWeight.w800 : FontWeight.w600,
                              color: _isPhotoTab ? AppColors.primary : AppColors.textSecondaryLight,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Content Area
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (!_isPhotoTab) ...[
                    // Text Status Live Preview Box
                    Container(
                      height: 160,
                      width: double.infinity,
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        gradient: _gradients.firstWhere((g) => g['id'] == _selectedGradient)['gradient'] as Gradient,
                        borderRadius: AppRadius.radiusLg,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.15),
                            blurRadius: 8,
                            offset: const Offset(0, 4),
                          ),
                        ],
                      ),
                      child: Center(
                        child: Text(
                          _textController.text.isEmpty
                              ? 'Type your civic update below (e.g. Drainage cleared in our street)...'
                              : _textController.text,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            fontStyle: _textController.text.isEmpty ? FontStyle.italic : FontStyle.normal,
                          ),
                          maxLines: 4,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Gradient Color Options
                    Text(
                      'Background Theme:',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppColors.textSecondaryLight),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: _gradients.map((g) {
                        final isSel = g['id'] == _selectedGradient;
                        return Padding(
                          padding: const EdgeInsets.only(right: 10),
                          child: InkWell(
                            onTap: () => setState(() => _selectedGradient = g['id'] as String),
                            borderRadius: BorderRadius.circular(20),
                            child: Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                gradient: g['gradient'] as Gradient,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: isSel ? AppColors.primaryDark : Colors.transparent,
                                  width: 2.5,
                                ),
                              ),
                              child: isSel
                                  ? const Icon(Icons.check_rounded, color: Colors.white, size: 18)
                                  : null,
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 14),

                    // Text Input Field
                    TextField(
                      controller: _textController,
                      onChanged: (_) => setState(() {}),
                      maxLines: 3,
                      maxLength: 140,
                      decoration: InputDecoration(
                        hintText: 'Share a quick civic notice or infrastructure alert...',
                        filled: true,
                        fillColor: AppColors.surfaceMutedLight,
                        border: OutlineInputBorder(
                          borderRadius: AppRadius.radiusMd,
                          borderSide: BorderSide(color: Colors.grey.shade200),
                        ),
                      ),
                    ),
                  ] else ...[
                    // Photo Selection Area
                    if (_photoDataUri != null)
                      Stack(
                        children: [
                          ClipRRect(
                            borderRadius: AppRadius.radiusLg,
                            child: Image.memory(
                              base64Decode(_photoDataUri!.split(',').last),
                              height: 180,
                              width: double.infinity,
                              fit: BoxFit.cover,
                            ),
                          ),
                          Positioned(
                            top: 8,
                            right: 8,
                            child: CircleAvatar(
                              backgroundColor: Colors.black54,
                              child: IconButton(
                                icon: const Icon(Icons.close_rounded, color: Colors.white, size: 18),
                                onPressed: () => setState(() => _photoDataUri = null),
                              ),
                            ),
                          ),
                        ],
                      )
                    else
                      Container(
                        height: 180,
                        width: double.infinity,
                        decoration: BoxDecoration(
                          color: AppColors.surfaceMutedLight,
                          borderRadius: AppRadius.radiusLg,
                          border: Border.all(color: Colors.grey.shade300, style: BorderStyle.solid),
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.add_photo_alternate_outlined, size: 44, color: AppColors.primary),
                            const SizedBox(height: 8),
                            const Text(
                              'Attach Defect Photo or Work Proof',
                              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                            ),
                            const SizedBox(height: 12),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                ElevatedButton.icon(
                                  onPressed: () => _pickImage(ImageSource.camera),
                                  icon: const Icon(Icons.camera_alt_outlined, size: 16),
                                  label: const Text('Camera'),
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: AppColors.primary,
                                    foregroundColor: Colors.white,
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                OutlinedButton.icon(
                                  onPressed: () => _pickImage(ImageSource.gallery),
                                  icon: const Icon(Icons.photo_library_outlined, size: 16),
                                  label: const Text('Gallery'),
                                  style: OutlinedButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                  ],

                  const SizedBox(height: 12),

                  // Location Tag
                  TextField(
                    controller: _locationController,
                    decoration: InputDecoration(
                      labelText: 'Community / Neighborhood Location',
                      prefixIcon: const Icon(Icons.location_on_outlined, color: AppColors.primary, size: 20),
                      filled: true,
                      fillColor: AppColors.surfaceMutedLight,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                      border: OutlineInputBorder(
                        borderRadius: AppRadius.radiusMd,
                        borderSide: BorderSide(color: Colors.grey.shade200),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Submit Action Button
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            height: 48,
            child: ElevatedButton.icon(
              onPressed: _submitStatus,
              icon: const Icon(Icons.send_rounded, size: 18),
              label: const Text(
                'Post 24-Hour Civic Status',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: Colors.white,
                shape: const RoundedRectangleBorder(borderRadius: AppRadius.radiusMd),
              ),
            ),
          ),
        ],
      ),
    );
  }
}