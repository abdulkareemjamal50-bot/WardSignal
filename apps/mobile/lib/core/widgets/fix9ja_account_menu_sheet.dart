import 'package:flutter/material.dart';
import 'fix9ja_navigation_drawer.dart';

/// Backward-compatible wrapper that forwards to the unified
/// [Fix9jaNavigationDrawer] so there is a single navigation drawer system.
Future<void> showFix9jaAccountMenuSheet(BuildContext context) {
  return openFix9jaNavigationDrawer(context);
}
