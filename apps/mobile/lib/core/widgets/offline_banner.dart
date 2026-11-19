import 'package:flutter/material.dart';
import '../constants/app_colors.dart';

class OfflineBanner extends StatelessWidget {
  final bool isOffline;
  final int pendingCount;
  final VoidCallback? onSyncTap;

  const OfflineBanner({
    super.key,
    required this.isOffline,
    this.pendingCount = 0,
    this.onSyncTap,
  });

  @override
  Widget build(BuildContext context) {
    if (!isOffline && pendingCount == 0) {
      return const SizedBox.shrink();
    }

    final isOnlyPending = !isOffline && pendingCount > 0;
    final bg = isOnlyPending ? AppColors.accentAmberLight : const Color(0xFFFEF2F2);
    final border = isOnlyPending ? AppColors.accentAmber : AppColors.accentRed;
    final fg = isOnlyPending ? const Color(0xFF92400E) : const Color(0xFF991B1B);
    final icon = isOnlyPending ? Icons.sync_rounded : Icons.cloud_off_rounded;
    final text = isOnlyPending
        ? '$pendingCount report${pendingCount > 1 ? 's' : ''} queued offline. Ready to sync.'
        : 'You are offline. Reports will be saved locally.';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: bg,
        border: Border(bottom: BorderSide(color: border.withValues(alpha: 0.3))),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: fg),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: TextStyle(
                color: fg,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          if (isOnlyPending && onSyncTap != null)
            InkWell(
              onTap: onSyncTap,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                child: Text(
                  'SYNC NOW',
                  style: TextStyle(
                    color: fg,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    decoration: TextDecoration.underline,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
