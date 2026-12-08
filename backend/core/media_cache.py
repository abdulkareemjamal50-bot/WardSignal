"""
Bounded thread-safe in-memory LRU cache for immutable / versioned binary media
served from PostgreSQL (report photos, user avatars, voice notes, small legacy videos).

Prevents repeated Supabase PostgreSQL egress when multiple users or devices
request the same image/avatar/audio within a Render worker's lifetime while
keeping worker RAM usage strictly bounded.
"""

from collections import OrderedDict
import threading


class BoundedBinaryLRUCache:
    def __init__(self, max_total_bytes: int = 16 * 1024 * 1024, max_item_bytes: int = 2 * 1024 * 1024):
        self._max_total_bytes = max(1024 * 1024, int(max_total_bytes))
        self._max_item_bytes = max(64 * 1024, int(max_item_bytes))
        self._lock = threading.Lock()
        self._store: OrderedDict[str, tuple[bytes, str, str]] = OrderedDict()
        self._total_bytes = 0

    def get(self, key: str):
        with self._lock:
            entry = self._store.get(key)
            if entry is None:
                return None
            self._store.move_to_end(key)
            return entry

    def set(self, key: str, payload: bytes, content_type: str, etag: str) -> None:
        if not payload or len(payload) > self._max_item_bytes:
            return
        with self._lock:
            old = self._store.pop(key, None)
            if old is not None:
                self._total_bytes -= len(old[0])

            self._store[key] = (payload, content_type, etag)
            self._total_bytes += len(payload)
            self._store.move_to_end(key)

            while self._total_bytes > self._max_total_bytes and self._store:
                _, evicted = self._store.popitem(last=False)
                self._total_bytes -= len(evicted[0])

    def invalidate_prefix(self, prefix: str) -> None:
        with self._lock:
            keys = [k for k in self._store.keys() if k.startswith(prefix)]
            for k in keys:
                old = self._store.pop(k, None)
                if old is not None:
                    self._total_bytes -= len(old[0])

    def clear(self) -> None:
        with self._lock:
            self._store.clear()
            self._total_bytes = 0


# Shared bounded caches sized safely for Render 512 MB instances (20 MB total ceiling)
AVATAR_MEDIA_CACHE = BoundedBinaryLRUCache(max_total_bytes=4 * 1024 * 1024, max_item_bytes=512 * 1024)
REPORT_MEDIA_CACHE = BoundedBinaryLRUCache(max_total_bytes=16 * 1024 * 1024, max_item_bytes=3 * 1024 * 1024)
