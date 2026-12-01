import 'package:flutter/material.dart';
import '../constants/app_colors.dart';

class OfflineBanner extends StatelessWidget {
  final bool isOffline;
  final int pendingCount;
  final bool isSyncing;
  final VoidCallback? onSyncTap;

  const OfflineBanner({
    super.key,
    required this.isOffline,
    this.pendingCount = 0,
    this.isSyncing = false,
    this.onSyncTap,
  });

  @override
  Widget build(BuildContext context) {
    if (!isOffline && pendingCount == 0 && !isSyncing) {
      return const SizedBox.shrink();
    }

    final isOnlyPending = !isOffline && (pendingCount > 0 || isSyncing);
    final bg = isOnlyPending ? AppColors.accentAmberLight : const Color(0xFFFEF2F2);
    final border = isOnlyPending ? AppColors.accentAmber : AppColors.accentRed;
    final fg = isOnlyPending ? const Color(0xFF92400E) : const Color(0xFF991B1B);
    final icon = isOnlyPending ? Icons.sync_rounded : Icons.cloud_off_rounded;
    final text = isSyncing
        ? 'Syncing queued report${pendingCount > 1 ? 's' : ''}...'
        : isOnlyPending
            ? '$pendingCount report${pendingCount > 1 ? 's' : ''} queued offline. Ready to sync.'
            : 'You are offline. Reports will be saved locally.';

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: bg,
        border: Border(bottom: BorderSide(color: border.withValues(alpha: 0.3))),
      ),
      child: Row(
        children: [
          if (isSyncing)
            SizedBox(
              width: 15,
              height: 15,
              child: CircularProgressIndicator(strokeWidth: 2, color: fg),
            )
          else
            Icon(icon, size: 17, color: fg),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: fg,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          if (isOnlyPending && !isSyncing && onSyncTap != null) ...[
            const SizedBox(width: 6),
            InkWell(
              onTap: onSyncTap,
              borderRadius: BorderRadius.circular(6),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                child: Text(
                  'SYNC NOW',
                  style: TextStyle(
                    color: fg,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    decoration: TextDecoration.underline,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
