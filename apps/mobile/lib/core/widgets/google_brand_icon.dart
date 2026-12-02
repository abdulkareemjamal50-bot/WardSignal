import 'dart:math' as math;
import 'package:flutter/material.dart';

/// Official modern Google "G" emblem using exact Google SVG geometry with the
/// updated smooth 4-color brand gradient (Red -> Yellow -> Green -> Blue).
class GoogleBrandIcon extends StatelessWidget {
  final double size;

  const GoogleBrandIcon({
    super.key,
    this.size = 20,
  });

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Google',
      excludeSemantics: true,
      child: SizedBox(
        width: size,
        height: size,
        child: CustomPaint(
          painter: _GoogleBrandIconPainter(),
        ),
      ),
    );
  }
}

class _GoogleBrandIconPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final s = math.min(size.width, size.height);
    final dx = (size.width - s) / 2;
    final dy = (size.height - s) / 2;

    canvas.save();
    canvas.translate(dx, dy);
    canvas.scale(s / 24.0, s / 24.0);

    // Unified Google "G" silhouette in 24x24 viewBox coordinates
    final gPath = Path()
      // Outer blue right & crossbar
      ..moveTo(23.49, 12.27)
      ..cubicTo(23.49, 11.48, 23.42, 10.73, 23.29, 10.0)
      ..lineTo(12.0, 10.0)
      ..lineTo(12.0, 14.51)
      ..lineTo(18.47, 14.51)
      ..cubicTo(18.18, 15.99, 17.33, 17.25, 16.07, 18.09)
      ..cubicTo(15.0, 18.81, 13.62, 19.24, 12.0, 19.24)
      ..cubicTo(8.88, 19.24, 6.23, 17.13, 5.29, 14.29)
      ..cubicTo(5.04, 13.56, 4.91, 12.79, 4.91, 12.0)
      ..cubicTo(4.91, 11.21, 5.05, 10.44, 5.29, 9.71)
      ..cubicTo(6.23, 6.87, 8.88, 4.77, 12.0, 4.77)
      ..cubicTo(13.76, 4.77, 15.34, 5.38, 16.59, 6.56)
      ..lineTo(20.03, 3.12)
      ..cubicTo(17.95, 1.19, 15.24, 0.0, 12.0, 0.0)
      ..cubicTo(7.31, 0.0, 3.25, 2.69, 1.3, 6.62)
      ..cubicTo(0.46, 8.23, 0.0, 10.06, 0.0, 12.0)
      ..cubicTo(0.0, 13.94, 0.46, 15.77, 1.3, 17.38)
      ..cubicTo(3.25, 21.31, 7.31, 24.0, 12.0, 24.0)
      ..cubicTo(15.24, 24.0, 17.95, 22.93, 19.93, 21.09)
      ..cubicTo(22.19, 19.01, 23.49, 15.94, 23.49, 12.27)
      ..close();

    // Updated smooth 4-color Google gradient sweep across the official "G" silhouette
    const rect = Rect.fromLTWH(0, 0, 24, 24);
    const sweep = SweepGradient(
      center: Alignment.center,
      startAngle: 0.0,
      endAngle: math.pi * 2,
      colors: [
        Color(0xFF4285F4), // Right (Blue)
        Color(0xFF4285F4), // Lower-right (Blue)
        Color(0xFF34A853), // Bottom (Green)
        Color(0xFF34A853), // Lower-left (Green)
        Color(0xFFFBBC05), // Left (Yellow)
        Color(0xFFFBBC05), // Upper-left (Yellow)
        Color(0xFFEA4335), // Top (Red)
        Color(0xFFEA4335), // Upper-right (Red)
        Color(0xFF4285F4), // Wrap to Blue
      ],
      stops: [0.0, 0.14, 0.27, 0.39, 0.50, 0.58, 0.72, 0.87, 1.0],
    );

    final paint = Paint()
      ..shader = sweep.createShader(rect)
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;

    canvas.drawPath(gPath, paint);
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
