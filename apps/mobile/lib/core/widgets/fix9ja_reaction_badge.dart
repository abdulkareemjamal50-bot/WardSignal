import 'package:flutter/material.dart';

/// Fix9ja Professional 3D-Gradient Vector Reaction Medallion for Flutter Mobile
/// Replaces flat OS text emojis with high-contrast 3D-gradient vector reaction badges.
class Fix9jaReactionBadge extends StatelessWidget {
  final String type;
  final double size;
  final bool showBorder;
  final Color? borderColor;

  const Fix9jaReactionBadge({
    super.key,
    required this.type,
    this.size = 24,
    this.showBorder = false,
    this.borderColor,
  });

  static String normalize(String? raw) {
    final val = (raw ?? '').trim().toUpperCase();
    if (val == 'LIKE' || val == '👍' || val == 'ENDORSE') return 'LIKE';
    if (val == 'FIRE' || val == '🔥' || val == 'URGENT') return 'FIRE';
    if (val == 'CLAP' || val == '👏' || val == 'COMMEND' || val == 'BRAVO' || val == '🙌' || val == '🇳🇬') {
      return 'CLAP';
    }
    if (val == 'BULB' || val == '💡' || val == 'INSIGHT') return 'BULB';
    if (val == 'ALERT' || val == '🚨' || val == 'CRITICAL' || val == '⚠️') return 'ALERT';
    return 'LOVE';
  }

  static String labelFor(String? raw) {
    switch (normalize(raw)) {
      case 'LIKE':
        return 'Endorse';
      case 'FIRE':
        return 'Urgent';
      case 'CLAP':
        return 'Commend';
      case 'BULB':
        return 'Insight';
      case 'ALERT':
        return 'Critical';
      case 'LOVE':
      default:
        return 'Support';
    }
  }

  static Color colorFor(String? raw) {
    switch (normalize(raw)) {
      case 'LIKE':
        return const Color(0xFF008751);
      case 'FIRE':
        return const Color(0xFFEA580C);
      case 'CLAP':
        return const Color(0xFF2563EB);
      case 'BULB':
        return const Color(0xFFD97706);
      case 'ALERT':
        return const Color(0xFFDC2626);
      case 'LOVE':
      default:
        return const Color(0xFFE11D48);
    }
  }

  static List<Color> _gradientFor(String kind) {
    switch (kind) {
      case 'LIKE':
        return const [Color(0xFF34D399), Color(0xFF008751), Color(0xFF065F46)];
      case 'FIRE':
        return const [Color(0xFFFCD34D), Color(0xFFF97316), Color(0xFFC2410C)];
      case 'CLAP':
        return const [Color(0xFF60A5FA), Color(0xFF2563EB), Color(0xFF1D4ED8)];
      case 'BULB':
        return const [Color(0xFFFDE047), Color(0xFFF59E0B), Color(0xFFB45309)];
      case 'ALERT':
        return const [Color(0xFFF87171), Color(0xFFDC2626), Color(0xFF991B1B)];
      case 'LOVE':
      default:
        return const [Color(0xFFFF6B8B), Color(0xFFF43F5E), Color(0xFFBE123C)];
    }
  }

  static IconData _iconFor(String kind) {
    switch (kind) {
      case 'LIKE':
        return Icons.thumb_up_alt_rounded;
      case 'FIRE':
        return Icons.local_fire_department_rounded;
      case 'CLAP':
        return Icons.workspace_premium_rounded;
      case 'BULB':
        return Icons.lightbulb_rounded;
      case 'ALERT':
        return Icons.warning_rounded;
      case 'LOVE':
      default:
        return Icons.favorite_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final kind = normalize(type);
    final colors = _gradientFor(kind);
    final iconData = _iconFor(kind);

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          center: const Alignment(-0.35, -0.45),
          radius: 1.05,
          colors: colors,
          stops: const [0.0, 0.55, 1.0],
        ),
        border: showBorder
            ? Border.all(
                color: borderColor ?? Colors.white,
                width: size * 0.08,
              )
            : null,
        boxShadow: [
          BoxShadow(
            color: colors[1].withValues(alpha: 0.28),
            blurRadius: size * 0.25,
            offset: Offset(0, size * 0.08),
          ),
        ],
      ),
      child: Stack(
        alignment: Alignment.center,
        children: [
          // Glossy Top Highlight Specular Arc
          Positioned(
            top: size * 0.08,
            child: Container(
              width: size * 0.56,
              height: size * 0.22,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(size),
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.white.withValues(alpha: 0.38),
                    Colors.white.withValues(alpha: 0.0),
                  ],
                ),
              ),
            ),
          ),
          Icon(
            iconData,
            size: size * 0.58,
            color: Colors.white,
          ),
        ],
      ),
    );
  }
}
