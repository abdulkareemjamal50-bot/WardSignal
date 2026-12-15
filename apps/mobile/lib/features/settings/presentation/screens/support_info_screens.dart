import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/app_config.dart';
import '../../../../core/constants/app_colors.dart';
import '../../../../core/constants/app_radius.dart';
import '../../../../core/routing/route_paths.dart';
import '../../../../core/services/audio_service_provider.dart';
import '../../../../core/services/whatsapp_contact_service.dart';

/// Help Center screen opened from the Hamburger Navigation Drawer.
class HelpCenterScreen extends ConsumerWidget {
  const HelpCenterScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor =
        isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('Help Center'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [Color(0xFF064E3B), AppColors.primary],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: AppRadius.radiusLg,
              ),
              child: const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'How can we help?',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 19,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  SizedBox(height: 6),
                  Text(
                    'Learn how to report community infrastructure defects, track repairs, and connect with Fix9ja civic support.',
                    style: TextStyle(
                      color: Color(0xFFD1FAE5),
                      fontSize: 13,
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            _GuideCard(
              icon: Icons.add_a_photo_outlined,
              title: 'Reporting an Infrastructure Issue',
              body:
                  'Tap the green + button on the bottom navigation bar. Add photos, a video, a voice note, or start a live broadcast, then let GPS tag your real neighborhood name and submit.',
              cardColor: cardColor,
              borderColor: borderColor,
              textPrimary: textPrimary,
              textSecondary: textSecondary,
            ),
            _GuideCard(
              icon: Icons.track_changes_rounded,
              title: 'Tracking Repair Progress',
              body:
                  'Open My Reports or tap any post to follow its live status: Awaiting Crew → Work Underway → Fixed & Verified. You receive alerts whenever a municipal team responds.',
              cardColor: cardColor,
              borderColor: borderColor,
              textPrimary: textPrimary,
              textSecondary: textSecondary,
            ),
            _GuideCard(
              icon: Icons.wifi_off_rounded,
              title: 'Offline Reporting & Auto-Sync',
              body:
                  'If your connection drops while submitting, Fix9ja saves your report safely on device and automatically syncs it once you are back online.',
              cardColor: cardColor,
              borderColor: borderColor,
              textPrimary: textPrimary,
              textSecondary: textSecondary,
            ),
            const SizedBox(height: 8),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.quiz_outlined,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Frequently Asked Questions (FAQ)',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.faq);
                    },
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.support_agent_rounded,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Contact Support',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.contactSupport);
                    },
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.chat_bubble_outline_rounded,
                      color: Color(0xFF25D366),
                    ),
                    title: Text(
                      'Fix9ja WhatsApp Support Desk',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      WhatsAppContactService.openFix9jaWhatsAppSupport(context);
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Interactive Frequently Asked Questions screen.
class FaqScreen extends StatelessWidget {
  const FaqScreen({super.key});

  static const List<(String, String)> _faqs = [
    (
      'How do I report a pothole, broken streetlight, or flooding?',
      'Tap the center green + button in the bottom bar, pick your issue category, capture a photo, video, voice note, or live stream, confirm your location, and tap Submit Report.'
    ),
    (
      'Can I use voice notes instead of typing?',
      'Yes! In Create Report, tap Record Voice Note to explain the issue in English, Pidgin, Yoruba, Hausa, or Igbo. Your voice note plays directly on the community feed.'
    ),
    (
      'What happens after I end a Live Broadcast?',
      'Your broadcast is automatically closed from Live status and saved permanently as a playable Replay post on the community feed so neighbors and agencies can still review the evidence.'
    ),
    (
      'Who can delete posts or moderate comments?',
      'You can always delete your own posts and comments. Platform-wide moderation (removing abusive content, issuing hate-speech warnings, or removing accounts) is strictly restricted to Fix9ja Administrators.'
    ),
    (
      'How does Fix9ja protect my personal contact info?',
      'Your phone number and private account information are protected under the Nigeria Data Protection Act (NDPA) and are never displayed publicly on the community feed.'
    ),
    (
      'What if I have poor internet connectivity?',
      'Fix9ja queues unsent reports locally on your phone and automatically syncs them to the server once connectivity returns. You can also trigger manual sync in Settings.'
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor =
        isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('Frequently Asked Questions'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView.separated(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          itemCount: _faqs.length,
          separatorBuilder: (_, __) => const SizedBox(height: 10),
          itemBuilder: (context, index) {
            final item = _faqs[index];
            return Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              clipBehavior: Clip.antiAlias,
              child: ExpansionTile(
                shape: const Border(),
                collapsedShape: const Border(),
                tilePadding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                iconColor: AppColors.primary,
                collapsedIconColor: textSecondary,
                title: Text(
                  item.$1,
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: textPrimary,
                  ),
                ),
                children: [
                  Text(
                    item.$2,
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.5,
                      color: textSecondary,
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Contact Support screen with direct WhatsApp Desk & copyable email/helpline.
class ContactSupportScreen extends ConsumerWidget {
  const ContactSupportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor =
        isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('Contact Support'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Fix9ja Civic Support Team',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: textPrimary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Need help with a report, account issue, or civic escalation? Reach our support desk via WhatsApp or email.',
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.48,
                      color: textSecondary,
                    ),
                  ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () {
                        ref.read(audioServiceProvider).playClickSound();
                        WhatsAppContactService.openFix9jaWhatsAppSupport(
                          context,
                        );
                      },
                      icon: const Icon(Icons.chat_bubble_rounded, size: 18),
                      label: const Text(
                        'Chat on Fix9ja WhatsApp Support Desk',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF25D366),
                        foregroundColor: Colors.white,
                        elevation: 0,
                        padding: const EdgeInsets.symmetric(vertical: 13),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.email_outlined,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Support Email',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      'support@fix9ja.org',
                      style: TextStyle(fontSize: 13, color: textSecondary),
                    ),
                    trailing: IconButton(
                      tooltip: 'Copy support email',
                      icon: const Icon(Icons.copy_rounded, size: 19),
                      onPressed: () async {
                        await Clipboard.setData(
                          const ClipboardData(text: 'support@fix9ja.org'),
                        );
                        if (!context.mounted) return;
                        ScaffoldMessenger.of(context).showSnackBar(
                          const SnackBar(
                            content: Text('Support email copied to clipboard'),
                            backgroundColor: AppColors.primary,
                          ),
                        );
                      },
                    ),
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.schedule_rounded,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Support Hours',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      'Monday – Saturday, 8:00 AM – 6:00 PM (WAT)',
                      style: TextStyle(fontSize: 12.5, color: textSecondary),
                    ),
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.language_rounded,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Fix9ja Web Portal',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                        color: textPrimary,
                      ),
                    ),
                    subtitle: Text(
                      AppConfig.webAppUrl,
                      style: TextStyle(fontSize: 12.5, color: textSecondary),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Dedicated About Fix9ja screen.
class AboutFix9jaScreen extends ConsumerWidget {
  const AboutFix9jaScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor =
        isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: const Text('About Fix9ja'),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            Container(
              padding: const EdgeInsets.all(22),
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusLg,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  Image.asset(
                    Theme.of(context).brightness == Brightness.dark
                        ? 'assets/images/fix9ja_dark_icon.png'
                        : 'assets/images/fix9ja_icon.png',
                    width: 60,
                    height: 60,
                    fit: BoxFit.contain,
                    semanticLabel: 'Fix9ja',
                    errorBuilder: (_, __, ___) => const Icon(
                      Icons.campaign_rounded,
                      size: 52,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    'Fix9ja',
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Building better communities together',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Version ${AppConfig.appVersion} • Production Release',
                    style: TextStyle(fontSize: 12, color: textSecondary),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Fix9ja is Nigeria’s community infrastructure reporting and public works tracking platform. '
                    'Citizens can document road damage, flooding, power outages, water leaks, and sanitation hazards using photos, videos, live broadcasts, or voice notes — and follow verified municipal resolution progress in real time.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13.5,
                      height: 1.55,
                      color: textSecondary,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Container(
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.privacy_tip_outlined,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Privacy Policy',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.privacyPolicy);
                    },
                  ),
                  Divider(height: 1, color: borderColor),
                  ListTile(
                    leading: const Icon(
                      Icons.description_outlined,
                      color: AppColors.primary,
                    ),
                    title: Text(
                      'Terms and Conditions',
                      style: TextStyle(
                        fontWeight: FontWeight.w600,
                        fontSize: 14.5,
                        color: textPrimary,
                      ),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () {
                      ref.read(audioServiceProvider).playClickSound();
                      context.push(RoutePaths.terms);
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Reader screen for Fix9ja Privacy Policy and Terms & Conditions.
class LegalDocumentScreen extends StatelessWidget {
  final bool isPrivacyPolicy;

  const LegalDocumentScreen({
    super.key,
    required this.isPrivacyPolicy,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor =
        isDark ? AppColors.backgroundDark : AppColors.backgroundLight;
    final cardColor = isDark ? AppColors.surfaceDark : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary =
        isDark ? AppColors.textPrimaryDark : AppColors.textPrimaryLight;
    final textSecondary =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final sections = isPrivacyPolicy
        ? const [
            (
              '1. Information We Collect',
              'Fix9ja collects account details you provide (name, email, optional phone number, community/LGA, and avatar) together with civic reports, media uploads, and location coordinates you submit.'
            ),
            (
              '2. How Your Data Is Used',
              'Submitted defect evidence and neighborhood names are displayed on the public civic feed and shared with assigned municipal maintenance teams to coordinate infrastructure repairs and send you status notifications.'
            ),
            (
              '3. NDPA Protection & Privacy Controls',
              'In line with the Nigeria Data Protection Act (NDPA), your private email address and phone number are never shown publicly on the community feed. You can edit your profile or delete your own posts and comments at any time.'
            ),
            (
              '4. Location & Camera Permissions',
              'GPS, microphone, and camera permissions are requested only when you choose to tag an incident location, record a voice note, or capture photo/video/live evidence.'
            ),
          ]
        : const [
            (
              '1. Purpose of Fix9ja',
              'Fix9ja is a civic infrastructure reporting platform designed to help Nigerian residents report public works issues and track municipal maintenance transparently.'
            ),
            (
              '2. Community Guidelines & Anti-Hate Speech',
              'Users must post accurate, respectful civic reports. Hate speech, harassment, defamatory remarks, spam, and fabricated emergency alerts are strictly prohibited and may result in official Administrator warnings or account removal.'
            ),
            (
              '3. Content Ownership & Moderation',
              'You retain responsibility for media and comments you post. Fix9ja Administrators reserve the right to remove policy-violating content to keep the community safe and constructive.'
            ),
            (
              '4. Service Availability',
              'Fix9ja works with local public works teams and communities to surface infrastructure issues, though repair timelines remain the responsibility of the relevant municipal authority.'
            ),
          ];

    return Scaffold(
      backgroundColor: bgColor,
      appBar: AppBar(
        title: Text(
          isPrivacyPolicy ? 'Privacy Policy' : 'Terms and Conditions',
        ),
        backgroundColor: cardColor,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: borderColor),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: cardColor,
                borderRadius: AppRadius.radiusMd,
                border: Border.all(color: borderColor),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    isPrivacyPolicy
                        ? 'Fix9ja Privacy Policy (NDPA)'
                        : 'Fix9ja Terms and Conditions',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Last updated: December 2026',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(height: 16),
                  ...sections.map(
                    (s) => Padding(
                      padding: const EdgeInsets.only(bottom: 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            s.$1,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: textPrimary,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            s.$2,
                            style: TextStyle(
                              fontSize: 13,
                              height: 1.5,
                              color: textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _GuideCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String body;
  final Color cardColor;
  final Color borderColor;
  final Color textPrimary;
  final Color textSecondary;

  const _GuideCard({
    required this.icon,
    required this.title,
    required this.body,
    required this.cardColor,
    required this.borderColor,
    required this.textPrimary,
    required this.textSecondary,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: AppRadius.radiusMd,
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: AppColors.primary.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 20, color: AppColors.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  body,
                  style: TextStyle(
                    fontSize: 13,
                    height: 1.48,
                    color: textSecondary,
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
