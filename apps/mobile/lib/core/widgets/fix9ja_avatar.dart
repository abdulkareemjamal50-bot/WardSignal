import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import '../config/app_config.dart';
import '../constants/app_colors.dart';

class Fix9jaAvatar extends StatelessWidget {
  final String? avatar;
  final String? name;
  final double radius;
  final bool showVerifiedBadge;
  final VoidCallback? onTap;

  const Fix9jaAvatar({
    super.key,
    this.avatar,
    this.name,
    this.radius = 20,
    this.showVerifiedBadge = false,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    Widget avatarWidget;

    if (avatar != null && avatar!.isNotEmpty) {
      final trimmed = avatar!.trim();

      if (trimmed.startsWith('data:image')) {
        try {
          final base64String = trimmed.split(',').last;
          final Uint8List bytes = base64Decode(base64String);
          avatarWidget = CircleAvatar(
            radius: radius,
            backgroundImage: MemoryImage(bytes),
            backgroundColor: AppColors.primarySoft,
          );
        } catch (_) {
          avatarWidget = _buildInitials();
        }
      } else if (trimmed.startsWith('file://') || File(trimmed).existsSync()) {
        try {
          final cleanPath = trimmed.startsWith('file://') ? trimmed.replaceFirst('file://', '') : trimmed;
          final file = File(cleanPath);
          if (file.existsSync()) {
            avatarWidget = CircleAvatar(
              radius: radius,
              backgroundImage: FileImage(file),
              backgroundColor: AppColors.primarySoft,
            );
          } else {
            avatarWidget = _buildInitials();
          }
        } catch (_) {
          avatarWidget = _buildInitials();
        }
      } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        avatarWidget = CachedNetworkImage(
          imageUrl: trimmed,
          imageBuilder: (context, imageProvider) => CircleAvatar(
            radius: radius,
            backgroundImage: imageProvider,
          ),
          placeholder: (context, url) => CircleAvatar(
            radius: radius,
            backgroundColor: AppColors.primarySoft,
            child: SizedBox(
              width: radius,
              height: radius,
              child: const CircularProgressIndicator(strokeWidth: 2, color: AppColors.primary),
            ),
          ),
          errorWidget: (context, url, error) => _buildInitials(),
        );
      } else if (trimmed.startsWith('/media/')) {
        final fullUrl = '${AppConfig.apiBaseUrl}$trimmed';
        avatarWidget = CachedNetworkImage(
          imageUrl: fullUrl,
          imageBuilder: (context, imageProvider) => CircleAvatar(
            radius: radius,
            backgroundImage: imageProvider,
          ),
          placeholder: (context, url) => CircleAvatar(
            radius: radius,
            backgroundColor: AppColors.primarySoft,
            child: SizedBox(
              width: radius,
              height: radius,
              child: const CircularProgressIndicator(strokeWidth: 2, color: AppColors.primary),
            ),
          ),
          errorWidget: (context, url, error) => _buildInitials(),
        );
      } else if (trimmed.startsWith('assets/')) {
        avatarWidget = CircleAvatar(
          radius: radius,
          backgroundImage: AssetImage(trimmed),
          backgroundColor: AppColors.primarySoft,
        );
      } else {
        avatarWidget = _buildInitials();
      }
    } else {
      avatarWidget = _buildInitials();
    }

    if (onTap != null) {
      avatarWidget = GestureDetector(onTap: onTap, child: avatarWidget);
    }

    if (!showVerifiedBadge) {
      return avatarWidget;
    }

    return Stack(
      clipBehavior: Clip.none,
      children: [
        avatarWidget,
        Positioned(
          bottom: -2,
          right: -2,
          child: Container(
            padding: const EdgeInsets.all(2),
            decoration: const BoxDecoration(
              color: Colors.white,
              shape: BoxShape.circle,
            ),
            child: Icon(
              Icons.verified_rounded,
              size: radius * 0.7,
              color: AppColors.primary,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildInitials() {
    String initial = 'C';
    if (name != null && name!.trim().isNotEmpty) {
      initial = name!.trim()[0].toUpperCase();
    }
    return CircleAvatar(
      radius: radius,
      backgroundColor: AppColors.primarySoft,
      child: Text(
        initial,
        style: TextStyle(
          fontSize: radius * 0.9,
          fontWeight: FontWeight.w800,
          color: AppColors.primary,
        ),
      ),
    );
  }
}
