import os
import mimetypes
from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, HttpResponse, Http404
from django.urls import path, re_path, include
from meta.views import HealthView
from reports.views import ReportListCreateView


def serve_media_with_range(request, path):
    """Serves media files (especially .mp4/.webm live videos) with HTTP 206 Range support for Web & Mobile video players."""
    full_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, path))
    media_root = os.path.abspath(settings.MEDIA_ROOT)
    if not full_path.startswith(media_root) or not os.path.exists(full_path) or not os.path.isfile(full_path):
        raise Http404("Media file not found")

    file_size = os.path.getsize(full_path)
    content_type, _ = mimetypes.guess_type(full_path)
    content_type = content_type or 'application/octet-stream'

    range_header = request.META.get('HTTP_RANGE', '').strip()
    if range_header.startswith('bytes='):
        try:
            range_spec = range_header.split('=')[1]
            start_str, end_str = range_spec.split('-')[0], range_spec.split('-')[1] if '-' in range_spec else ''
            start = int(start_str) if start_str else 0
            end = int(end_str) if end_str else file_size - 1
            end = min(end, file_size - 1)
            length = end - start + 1

            with open(full_path, 'rb') as f:
                f.seek(start)
                data = f.read(length)

            resp = HttpResponse(data, status=206, content_type=content_type)
            resp['Content-Length'] = str(length)
            resp['Content-Range'] = f'bytes {start}-{end}/{file_size}'
            resp['Accept-Ranges'] = 'bytes'
            resp['Access-Control-Allow-Origin'] = '*'
            return resp
        except Exception:
            pass

    resp = FileResponse(open(full_path, 'rb'), content_type=content_type)
    resp['Content-Length'] = str(file_size)
    resp['Accept-Ranges'] = 'bytes'
    resp['Access-Control-Allow-Origin'] = '*'
    return resp


urlpatterns = [
    path('admin/', admin.site.urls),

    # Media files with HTTP 206 Partial Content Range support for MP4/WebM streaming
    re_path(r'^(?:api/)?media/(?P<path>.*)$', serve_media_with_range, name='media-serve'),

    # Health check (/api/health and /health)
    re_path(r'^(?:api/)?health/?$', HealthView.as_view(), name='health-check'),

    # Direct report collection endpoint (/api/reports and /reports with or without trailing slash)
    re_path(r'^(?:api/)?reports/?$', ReportListCreateView.as_view(), name='report-collection'),

    # Sub-routes (/api/reports/... and /reports/...)
    re_path(r'^(?:api/)?reports/', include('reports.urls')),

    # Auth routes (/api/auth/... and /auth/...)
    re_path(r'^(?:api/)?auth/', include('core.urls_auth')),

    # User routes (/api/users/... and /users/...)
    re_path(r'^(?:api/)?users/', include('core.urls_users')),

    # Meta routes (/api/meta/... and /meta/...)
    re_path(r'^(?:api/)?meta/', include('meta.urls')),
]
