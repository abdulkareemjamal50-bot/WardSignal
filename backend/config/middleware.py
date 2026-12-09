"""
Custom GZipMiddleware that compresses JSON/HTML/text API responses while
never re-compressing already-compressed binary media (`audio/*`, `video/*`,
`image/*`). Prevents `Content-Encoding: gzip` from mutating `Content-Length`
and breaking Android MediaPlayer / ExoPlayer byte-range streaming.
"""

from django.middleware.gzip import GZipMiddleware


class SelectiveGZipMiddleware(GZipMiddleware):
    _SKIP_CONTENT_TYPE_PREFIXES = (
        'audio/',
        'video/',
        'image/',
    )

    def process_response(self, request, response):
        content_type = (response.get('Content-Type') or '').split(';', 1)[0].strip().lower()
        if content_type.startswith(self._SKIP_CONTENT_TYPE_PREFIXES):
            return response
        return super().process_response(request, response)
