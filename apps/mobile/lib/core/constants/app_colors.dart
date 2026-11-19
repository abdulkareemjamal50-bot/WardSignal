import 'package:flutter/material.dart';

/// Fix9ja Brand & Civic Infrastructure Design Tokens
/// Based directly on Figma Mobile Specs (MOB-01 to MOB-32) and Fix9ja Web Design System
abstract class AppColors {
  // Brand Greens (Fix9ja Nigeria Emerald Palette)
  static const Color primary = Color(0xFF008751); // Official Fix9ja Green
  static const Color primaryDark = Color(0xFF00683E);
  static const Color primaryDeep = Color(0xFF147A52);
  static const Color primaryLight = Color(0xFF10B981);
  static const Color primarySoft = Color(0xFFEAF8EF); // Mint tint for badges & pills
  static const Color primarySubtle = Color(0xFFF0FDF4);

  // Secondary Accents & States
  static const Color accentAmber = Color(0xFFF59E0B);
  static const Color accentAmberLight = Color(0xFFFEF3C7);
  static const Color accentBlue = Color(0xFF3B82F6);
  static const Color accentBlueLight = Color(0xFFEFF6FF);
  static const Color accentRed = Color(0xFFEF4444);
  static const Color accentRedLight = Color(0xFFFEE2E2);

  // Status Colors for Civic Reports
  static const Color statusSubmitted = Color(0xFFF59E0B);
  static const Color statusUnderReview = Color(0xFF3B82F6);
  static const Color statusInProgress = Color(0xFF10B981);
  static const Color statusResolved = Color(0xFF059669);
  static const Color statusRejected = Color(0xFF6B7280);

  // Neutral Colors (Light Theme)
  static const Color backgroundLight = Color(0xFFF8FAFC);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color surfaceMutedLight = Color(0xFFF1F5F9);
  static const Color borderLight = Color(0xFFE2E8F0);
  static const Color textPrimaryLight = Color(0xFF0F172A);
  static const Color textSecondaryLight = Color(0xFF475569);
  static const Color textMutedLight = Color(0xFF94A3B8);

  // Neutral Colors (Dark Theme)
  static const Color backgroundDark = Color(0xFF0B130E);
  static const Color surfaceDark = Color(0xFF13221B);
  static const Color surfaceMutedDark = Color(0xFF1C2E26);
  static const Color borderDark = Color(0xFF263D33);
  static const Color textPrimaryDark = Color(0xFFF8FAFC);
  static const Color textSecondaryDark = Color(0xFF94A3B8);
  static const Color textMutedDark = Color(0xFF64748B);

  // Overlay / Utility
  static const Color overlayDark = Color(0x99000000);
  static const Color shimmerBase = Color(0xFFE2E8F0);
  static const Color shimmerHighlight = Color(0xFFF8FAFC);
  static const Color shimmerBaseDark = Color(0xFF1E293B);
  static const Color shimmerHighlightDark = Color(0xFF334155);
}
