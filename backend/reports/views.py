import time
import hashlib
import logging
import uuid
import json
import os
import re
import io
import math
import base64
import subprocess
import urllib.request
import urllib.parse
from datetime import timedelta
from PIL import Image

logger = logging.getLogger(__name__)
import tempfile
from django.http import HttpResponse, HttpResponseRedirect, StreamingHttpResponse
from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny
from django.db.models import Case, Count, F, Prefetch, Q, TextField, Value, When
from django.db.models.functions import Substr
from django.conf import settings
from .models import (
    Department, Category, Report, GeoLocation, ReportImage,
    ReportStatusHistory, InternalNote, PublicResponse, ReportComment, ReportReaction,
    ModerationFlag,
)
from .video_storage import (
    VideoStorageError,
    create_signed_or_proxy_supabase_stream,
    delete_stored_replay,
    upload_and_verify_replay,
)
from core.models import User, StaffProfile, AuditLog
from core.media_cache import REPORT_MEDIA_CACHE, etag_matches
from core.permissions import IsAuthenticatedCustom, IsStaffOrAdmin, IsAdminUserRole
from core.authentication import WardSignalJWTAuthentication
from core.views import avatar_summary_expression, notify_users, resolve_user_avatar_url


def safe_get_by_uuid(model_cls, raw_id):
    if not raw_id:
        return None
    try:
        valid_uuid = uuid.UUID(str(raw_id).strip())
        return model_cls.objects.filter(id=valid_uuid).first()
    except Exception:
        return None


def resolve_category_smart(category_id):
    cat = safe_get_by_uuid(Category, category_id)
    if cat:
        return cat
    lower = str(category_id or '').lower()
    if 'road' in lower or 'pothole' in lower or 'crater' in lower:
        cat = Category.objects.filter(name__icontains='Road').first()
    elif 'drain' in lower or 'flood' in lower or 'culvert' in lower:
        cat = Category.objects.filter(name__icontains='Drain').first()
    elif 'light' in lower or 'power' in lower or 'signal' in lower or 'electric' in lower:
        cat = Category.objects.filter(name__icontains='Light').first()
    elif 'waste' in lower or 'trash' in lower or 'sanitation' in lower or 'refuse' in lower:
        cat = Category.objects.filter(name__icontains='Waste').first()
    elif 'water' in lower or 'pipe' in lower or 'leak' in lower:
        cat = Category.objects.filter(name__icontains='Water').first()
    elif 'public' in lower or 'park' in lower or 'other' in lower or 'facility' in lower:
        cat = Category.objects.filter(name__icontains='Public').first()
    return cat or Category.objects.first()

# In-memory live room registries (same as Express backend)
LIVE_ROOM_VIEWERS = {}
LIVE_ROOM_FRAMES = {}


def resolve_media_url(url, request=None):
    if not url or not isinstance(url, str):
        return url
    trimmed = url.strip()
    # Fix legacy WebM recordings that were saved with a data:video/mp4 prefix
    if trimmed.startswith('data:video/mp4;base64,GkXf'):
        return 'data:video/webm;base64,' + trimmed[len('data:video/mp4;base64,'):]
    if trimmed.startswith('/media/'):
        if request is not None:
            try:
                return f"{request.scheme}://{request.get_host()}{trimmed}"
            except Exception:
                pass
        return f"http://localhost:8000{trimmed}"
    return trimmed


def _build_stream_endpoint_url(path, request=None):
    if request is not None:
        try:
            scheme = request.META.get('HTTP_X_FORWARDED_PROTO') or request.scheme
            return f"{scheme}://{request.get_host()}{path}"
        except Exception:
            pass
    return path


def _detect_video_mime(video_bytes):
    if not video_bytes:
        return 'video/mp4'
    if video_bytes[:4] == b'\x1a\x45\xdf\xa3':
        return 'video/webm'
    return 'video/mp4'


def _detect_audio_mime(audio_bytes, header_hint=''):
    hint = (header_hint or '').lower()
    if audio_bytes[:4] == b'RIFF':
        return 'audio/wav'
    if audio_bytes[:4] == b'OggS':
        return 'audio/ogg'
    if audio_bytes[:4] == b'\x1a\x45\xdf\xa3':
        return 'audio/webm'
    if len(audio_bytes) >= 8 and audio_bytes[4:8] == b'ftyp':
        return 'audio/mp4'
    if 'webm' in hint:
        return 'audio/webm'
    if 'wav' in hint:
        return 'audio/wav'
    if 'ogg' in hint:
        return 'audio/ogg'
    if 'mp4' in hint or 'm4a' in hint:
        return 'audio/mp4'
    return 'audio/mpeg'


def _serve_bytes_with_range(request, raw_bytes, content_type):
    total_len = len(raw_bytes)
    range_header = request.META.get('HTTP_RANGE', '').strip()
    if range_header.startswith('bytes='):
        try:
            range_spec = range_header.replace('bytes=', '').split(',')[0].strip()
            start_s, end_s = range_spec.split('-', 1)
            start = int(start_s) if start_s else 0
            end = int(end_s) if end_s else total_len - 1
            start = max(0, min(start, total_len - 1))
            end = max(start, min(end, total_len - 1))
            chunk = raw_bytes[start:end + 1]
            resp = HttpResponse(chunk, status=206, content_type=content_type)
            resp['Content-Range'] = f'bytes {start}-{end}/{total_len}'
            resp['Content-Length'] = str(len(chunk))
            resp['Accept-Ranges'] = 'bytes'
            resp['Cache-Control'] = 'public, max-age=3600'
            resp['Access-Control-Allow-Origin'] = '*'
            return resp
        except Exception:
            pass

    resp = HttpResponse(raw_bytes, status=200, content_type=content_type)
    resp['Content-Length'] = str(total_len)
    resp['Accept-Ranges'] = 'bytes'
    resp['Cache-Control'] = 'public, max-age=3600'
    resp['Access-Control-Allow-Origin'] = '*'
    return resp


def _finalize_video_bytes_with_optional_ffmpeg(report_id, raw_segments_bytes, existing_images=None):
    """
    Combines multi-segment recordings (e.g. camera flip) and applies faststart MP4
    remux + poster extraction when FFmpeg is available, working strictly in a
    temporary directory and cleaning up immediately. Never fabricates dummy video.
    Returns (final_bytes, detected_mime, updated_images_list).
    """
    images_out = list(existing_images) if isinstance(existing_images, list) else []
    valid_segments = [seg for seg in (raw_segments_bytes or []) if seg and len(seg) >= 32]
    if not valid_segments:
        return None, None, images_out

    final_bytes = valid_segments[-1]
    detected_mime = _detect_video_mime(final_bytes)

    try:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        ff = None

    if not ff:
        return final_bytes, detected_mime, images_out

    with tempfile.TemporaryDirectory(prefix=f"fix9ja_vid_{report_id}_") as tmp_dir:
        final_path = os.path.join(tmp_dir, f"live_{report_id}.mp4")
        try:
            if len(valid_segments) > 1:
                seg_paths = []
                for idx, seg_bytes in enumerate(valid_segments):
                    seg_mime = _detect_video_mime(seg_bytes)
                    ext = 'webm' if seg_mime == 'video/webm' else 'mp4'
                    sp = os.path.join(tmp_dir, f"seg_{idx}.{ext}")
                    with open(sp, 'wb') as sf:
                        sf.write(seg_bytes)
                    seg_paths.append(sp)
                concat_txt = os.path.join(tmp_dir, 'concat.txt')
                with open(concat_txt, 'w', encoding='utf-8') as cf:
                    for sp in seg_paths:
                        safe_p = sp.replace('\\', '/')
                        cf.write(f"file '{safe_p}'\n")
                subprocess.run(
                    [
                        ff, '-y', '-f', 'concat', '-safe', '0', '-i', concat_txt,
                        '-vf', "scale='min(720,iw)':-2",
                        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast',
                        '-crf', '27', '-maxrate', '1200k', '-bufsize', '2400k',
                        '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart',
                        final_path,
                    ],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=75,
                )
            else:
                ext = 'webm' if detected_mime == 'video/webm' else 'mp4'
                raw_path = os.path.join(tmp_dir, f"raw.{ext}")
                with open(raw_path, 'wb') as rf:
                    rf.write(final_bytes)
                # Transcode WebM or oversized (>6 MB) recordings to compact 720p faststart MP4
                # to preserve free-tier egress and guarantee fast byte-range seeking on mobile/web.
                if detected_mime == 'video/webm' or len(final_bytes) > 6 * 1024 * 1024:
                    res = subprocess.run(
                        [
                            ff, '-y', '-i', raw_path,
                            '-vf', "scale='min(720,iw)':-2",
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast',
                            '-crf', '27', '-maxrate', '1200k', '-bufsize', '2400k',
                            '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart',
                            final_path,
                        ],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=60,
                    )
                    if res.returncode != 0 or not os.path.exists(final_path) or os.path.getsize(final_path) == 0:
                        if detected_mime != 'video/webm':
                            os.replace(raw_path, final_path)
                else:
                    res = subprocess.run(
                        [
                            ff, '-y', '-i', raw_path,
                            '-c', 'copy', '-movflags', '+faststart',
                            final_path,
                        ],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=25,
                    )
                    if res.returncode != 0 or not os.path.exists(final_path) or os.path.getsize(final_path) == 0:
                        os.replace(raw_path, final_path)

            if os.path.exists(final_path) and os.path.getsize(final_path) >= 32:
                with open(final_path, 'rb') as vf:
                    final_bytes = vf.read()
                detected_mime = _detect_video_mime(final_bytes)

                if not images_out:
                    poster_path = os.path.join(tmp_dir, 'poster.jpg')
                    subprocess.run(
                        [
                            ff, '-y', '-ss', '0.2', '-i', final_path,
                            '-frames:v', '1', '-q:v', '3',
                            poster_path,
                        ],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=15,
                    )
                    if os.path.exists(poster_path) and os.path.getsize(poster_path) > 0:
                        with open(poster_path, 'rb') as pf:
                            b64_poster = base64.b64encode(pf.read()).decode('ascii')
                        images_out.append(f"data:image/jpeg;base64,{b64_poster}")
        except Exception as ff_err:
            logger.warning("Optional FFmpeg processing skipped for %s: %s", report_id, ff_err)

    return final_bytes, detected_mime, images_out


def _extract_raw_video_segments(uploaded_files=None, raw_video_url=None, video_segments=None):
    """Extracts raw binary video segment(s) from multipart files or legacy data:video URIs."""
    segments_bytes = []
    content_type_hint = 'video/mp4'

    for f_obj in (uploaded_files or []):
        try:
            raw_b = f_obj.read()
            if raw_b:
                segments_bytes.append(raw_b)
                ctype = getattr(f_obj, 'content_type', None)
                if ctype and ctype.startswith('video/'):
                    content_type_hint = ctype
        except Exception as exc:
            logger.warning("Failed reading uploaded video segment: %s", exc)

    if not segments_bytes and isinstance(video_segments, list):
        for seg_uri in video_segments:
            if isinstance(seg_uri, str) and seg_uri.strip().startswith('data:video/') and ',' in seg_uri:
                header, b64_part = seg_uri.strip().split(',', 1)
                if 'webm' in header.lower():
                    content_type_hint = 'video/webm'
                try:
                    decoded = base64.b64decode(b64_part)
                    if decoded:
                        segments_bytes.append(decoded)
                except Exception:
                    pass

    if not segments_bytes and isinstance(raw_video_url, str) and raw_video_url.strip().startswith('data:video/') and ',' in raw_video_url:
        header, b64_part = raw_video_url.strip().split(',', 1)
        if 'webm' in header.lower():
            content_type_hint = 'video/webm'
        try:
            decoded = base64.b64decode(b64_part)
            if decoded:
                segments_bytes.append(decoded)
        except Exception:
            pass

    return segments_bytes, content_type_hint


def _store_verified_replay_on_report(
    report,
    *,
    uploaded_files=None,
    raw_video_url=None,
    video_segments=None,
    existing_images=None,
    duration_seconds=None,
):
    """
    Processes uploaded recording(s), uploads to persistent object storage
    (Supabase Storage / Cloudinary; local dev only when not IS_PRODUCTION),
    verifies reachability, and updates the Report record ONLY upon verification.
    Raises VideoStorageError if upload/verification fails (never fakes SAVED).
    Returns updated images list.
    """
    images_out = list(existing_images) if isinstance(existing_images, list) else []

    segments_bytes, ctype_hint = _extract_raw_video_segments(
        uploaded_files=uploaded_files,
        raw_video_url=raw_video_url,
        video_segments=video_segments,
    )

    if segments_bytes:
        final_bytes, detected_mime, images_out = _finalize_video_bytes_with_optional_ffmpeg(
            str(report.id),
            segments_bytes,
            existing_images=images_out,
        )
        if not final_bytes:
            raise VideoStorageError('Recorded video is empty or could not be finalized.')

        stored = upload_and_verify_replay(
            str(report.id),
            final_bytes,
            content_type=detected_mime or ctype_hint,
        )
        report.video_url = stored.public_url
        report.video_storage_provider = stored.provider
        report.video_storage_key = stored.storage_key
        report.video_size_bytes = stored.size_bytes
        report.video_mime_type = stored.content_type
        report.replay_status = 'SAVED'
        report.replay_error = None
        if duration_seconds is not None:
            try:
                report.video_duration_seconds = max(0, int(duration_seconds))
            except (TypeError, ValueError):
                pass
        elif getattr(stored, 'duration_seconds', None) is not None:
            report.video_duration_seconds = stored.duration_seconds
        return images_out

    # External already-hosted HTTPS replay URL (never accept unverified /media/videos/ paths in production)
    trimmed_url = raw_video_url.strip() if isinstance(raw_video_url, str) else ''
    if trimmed_url.startswith(('http://', 'https://')) and '/media/videos/' not in trimmed_url:
        report.video_url = trimmed_url
        report.video_storage_provider = report.video_storage_provider or 'external'
        report.video_mime_type = 'video/webm' if trimmed_url.lower().endswith('.webm') else 'video/mp4'
        report.replay_status = 'SAVED'
        report.replay_error = None
        if duration_seconds is not None:
            try:
                report.video_duration_seconds = max(0, int(duration_seconds))
            except (TypeError, ValueError):
                pass
        elif getattr(stored, 'duration_seconds', None) is not None:
            report.video_duration_seconds = stored.duration_seconds
        return images_out

    return images_out


def persist_video_and_extract_poster(report_id, raw_video_url, existing_images, video_segments=None):
    """
    Backward-compatible helper retained for any internal callers.
    Routes through persistent storage verification instead of Render's ephemeral disk.
    """
    images_out = list(existing_images) if isinstance(existing_images, list) else []
    segments_bytes, ctype_hint = _extract_raw_video_segments(
        raw_video_url=raw_video_url,
        video_segments=video_segments,
    )
    if segments_bytes:
        final_bytes, detected_mime, images_out = _finalize_video_bytes_with_optional_ffmpeg(
            str(report_id),
            segments_bytes,
            existing_images=images_out,
        )
        if final_bytes:
            stored = upload_and_verify_replay(
                str(report_id),
                final_bytes,
                content_type=detected_mime or ctype_hint,
            )
            return stored.public_url, images_out
    trimmed = raw_video_url.strip() if isinstance(raw_video_url, str) else ''
    return (trimmed or None), images_out


def get_optional_auth_user(request):
    try:
        req_u = getattr(request, 'user', None)
        if req_u and getattr(req_u, 'is_authenticated', False):
            return req_u
    except Exception:
        pass
    try:
        authenticator = WardSignalJWTAuthentication()
        auth_res = authenticator.authenticate(request)
        if auth_res:
            return auth_res[0]
    except Exception:
        pass
    return None

def log_audit_event(user_id, action, target_id=None, payload=None):
    try:
        AuditLog.objects.create(
            user_id=user_id if user_id and User.objects.filter(id=user_id).exists() else None,
            action=action,
            target_id=str(target_id) if target_id else None,
            payload=payload if isinstance(payload, str) else json.dumps(payload) if payload else None
        )
    except Exception as e:
        logger.warning("Error logging audit: %s", e)

def _resolve_real_user_name(user_obj, fallback_str=None):
    """
    Returns the authenticated user's authoritative display name from the database,
    never falling back to dummy placeholder names like 'Chidi Okafor'.
    """
    dummy_names = {
        'Community Guest',
        'Community Resident',
        'Verified Resident',
        'Citizen',
        'Citizen Resident',
        'Community Neighbor',
        'Anonymous Resident',
        'Fix9ja User',
        'John Doe',
        'Chidi Okafor',
    }
    if user_obj is not None:
        raw_name = (getattr(user_obj, 'name', None) or '').strip()
        if raw_name and raw_name not in dummy_names:
            return raw_name
        raw_email = (getattr(user_obj, 'email', None) or '').strip()
        if raw_email and '@' in raw_email:
            local_part = raw_email.split('@')[0]
            local_part = re.sub(r'\.?test\d+', '', local_part, flags=re.IGNORECASE)
            local_part = re.sub(r'\d+$', '', local_part)
            local_part = local_part.replace('.', ' ').replace('_', ' ').replace('-', ' ').strip()
            if local_part:
                return local_part.title()
            return raw_email.split('@')[0]
    if fallback_str and isinstance(fallback_str, str) and fallback_str.strip() and fallback_str.strip() not in dummy_names:
        return fallback_str.strip()
    return 'Resident'


def _is_staff_or_admin_user(user_obj) -> bool:
    return bool(
        user_obj
        and getattr(user_obj, 'is_authenticated', False)
        and (
            getattr(user_obj, 'role', None) in ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']
            or bool(getattr(user_obj, 'is_superuser', False))
        )
    )


def serialize_comment_obj(c, report_id, request=None, auth_user=None, is_staff_viewer=False):
    c_user = getattr(c, 'user', None)
    raw_avatar = None
    if c_user is not None:
        if hasattr(c, 'comment_user_avatar_summary'):
            raw_avatar = getattr(c, 'comment_user_avatar_summary', None)
        elif hasattr(c_user, 'avatar_summary'):
            raw_avatar = getattr(c_user, 'avatar_summary', None)
        else:
            raw_avatar = getattr(c_user, 'avatar', None)
    if not raw_avatar:
        if hasattr(c, 'user_avatar_summary'):
            raw_avatar = getattr(c, 'user_avatar_summary', None)
        else:
            raw_avatar = getattr(c, 'user_avatar', None)
    resolved_avatar = resolve_user_avatar_url(c_user, raw_avatar, request=request)
    can_view_email = bool(
        c_user
        and (
            is_staff_viewer
            or (auth_user is not None and c.user_id and str(auth_user.id) == str(c.user_id))
        )
    )
    return {
        'id': str(c.id),
        'reportId': str(report_id),
        'userId': str(c.user_id) if c.user_id else None,
        'userName': _resolve_real_user_name(c_user, c.user_name),
        'userEmail': c_user.email if can_view_email else None,
        'userAvatar': resolved_avatar,
        'content': c.content,
        'createdAt': c.created_at.isoformat() if c.created_at else None,
    }


_RAW_GPS_LABEL_RE = re.compile(
    r'^(?:gps\s*pin(?:point)?\s*[:(]?\s*-?\d+\.\d+\s*,\s*-?\d+\.\d+\)?|-?\d+\.\d+\s*,\s*-?\d+\.\d+)$',
    re.IGNORECASE,
)

_REVERSE_GEOCODE_CACHE = {}

_NIGERIAN_AREA_ANCHORS = [
    ('Command, Alimosho, Lagos State', 6.6496, 3.3137),
    ('Ipaja, Alimosho, Lagos State', 6.6152, 3.2750),
    ('Agege, Lagos State', 6.6154, 3.3238),
    ('Ogba, Ikeja, Lagos State', 6.6317, 3.3411),
    ('Ikeja, Lagos State', 6.6018, 3.3515),
    ('Oshodi, Lagos State', 6.5569, 3.3490),
    ('Yaba, Lagos State', 6.5158, 3.3792),
    ('Surulere, Lagos State', 6.4969, 3.3563),
    ('Victoria Island, Lagos State', 6.4281, 3.4219),
    ('Ikoyi, Lagos State', 6.4549, 3.4346),
    ('Lekki, Lagos State', 6.4474, 3.4723),
    ('Festac Town, Lagos State', 6.4664, 3.2835),
    ('Ikorodu, Lagos State', 6.6194, 3.5105),
    ('Apapa, Lagos State', 6.4488, 3.3590),
    ('Badagry, Lagos State', 6.4316, 2.8876),
    ('Epe, Lagos State', 6.5841, 3.9834),
    ('Wuse, Abuja (FCT)', 9.0765, 7.4760),
    ('Garki, Abuja (FCT)', 9.0331, 7.4913),
    ('Gwarinpa, Abuja (FCT)', 9.1099, 7.4042),
    ('Kubwa, Abuja (FCT)', 9.1538, 7.3220),
    ('Abuja (FCT)', 9.0765, 7.3986),
    ('Port Harcourt, Rivers State', 4.8156, 7.0498),
    ('Kano, Kano State', 12.0022, 8.5920),
    ('Ibadan, Oyo State', 7.3775, 3.9470),
    ('Enugu, Enugu State', 6.4474, 7.5100),
    ('Kaduna, Kaduna State', 10.5105, 7.4165),
    ('Benin City, Edo State', 6.3350, 5.6037),
    ('Warri, Delta State', 5.5544, 5.7932),
    ('Asaba, Delta State', 6.1982, 6.7319),
    ('Abeokuta, Ogun State', 7.1475, 3.3619),
    ('Sango Ota, Ogun State', 6.6887, 3.2320),
    ('Awka, Anambra State', 6.2209, 7.0722),
    ('Onitsha, Anambra State', 6.1498, 6.7857),
    ('Uyo, Akwa Ibom State', 5.0377, 7.9128),
    ('Jos, Plateau State', 9.8965, 8.8583),
    ('Ilorin, Kwara State', 8.4799, 4.5418),
    ('Owerri, Imo State', 5.4836, 7.0333),
]


def _is_raw_gps_label(value):
    if not value or not isinstance(value, str):
        return False
    return bool(_RAW_GPS_LABEL_RE.match(value.strip()))


def _nearest_nigerian_area(lat, lng):
    best_name = 'Nigeria Community'
    best_dist = float('inf')
    for name, a_lat, a_lng in _NIGERIAN_AREA_ANCHORS:
        d = math.hypot(lat - a_lat, lng - a_lng)
        if d < best_dist:
            best_dist = d
            best_name = name
    return best_name


def reverse_geocode_coords(lat, lng):
    """Resolve GPS (lat, lng) into a real human-readable location name — never raw coordinates."""
    try:
        lat_f = float(lat)
        lng_f = float(lng)
    except Exception:
        return 'Nigeria Community'

    cache_key = (round(lat_f, 3), round(lng_f, 3))
    if cache_key in _REVERSE_GEOCODE_CACHE:
        return _REVERSE_GEOCODE_CACHE[cache_key]

    resolved = None

    # 1. Try OpenStreetMap Nominatim for exact street / neighbourhood / suburb / LGA / state
    try:
        qs = urllib.parse.urlencode({
            'format': 'jsonv2',
            'lat': f'{lat_f:.6f}',
            'lon': f'{lng_f:.6f}',
            'zoom': '16',
            'addressdetails': '1',
        })
        req = urllib.request.Request(
            f'https://nominatim.openstreetmap.org/reverse?{qs}',
            headers={'User-Agent': 'Fix9jaCivicPlatform/2.0 (contact@fix9ja.org)'},
        )
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            payload = json.loads(resp.read().decode('utf-8'))
            addr = payload.get('address') or {}
            road = addr.get('road') or addr.get('neighbourhood') or addr.get('quarter')
            suburb = addr.get('suburb') or addr.get('town') or addr.get('village') or addr.get('city_district')
            city = addr.get('city') or addr.get('county') or addr.get('state_district')
            state = addr.get('state')
            parts = []
            for p in (road, suburb, city, state):
                if p and isinstance(p, str):
                    clean_p = p.strip()
                    if clean_p and clean_p.lower() not in [x.lower() for x in parts]:
                        parts.append(clean_p)
            if parts:
                resolved = ', '.join(parts[:3])
    except Exception:
        pass

    # 2. Fallback to BigDataCloud free reverse geocode API
    if not resolved:
        try:
            qs = urllib.parse.urlencode({
                'latitude': f'{lat_f:.6f}',
                'longitude': f'{lng_f:.6f}',
                'localityLanguage': 'en',
            })
            req = urllib.request.Request(
                f'https://api.bigdatacloud.net/data/reverse-geocode-client?{qs}',
                headers={'User-Agent': 'Fix9jaCivicPlatform/2.0'},
            )
            with urllib.request.urlopen(req, timeout=3.5) as resp:
                payload = json.loads(resp.read().decode('utf-8'))
                parts = []
                for p in (payload.get('locality'), payload.get('city'), payload.get('principalSubdivision')):
                    if p and isinstance(p, str):
                        clean_p = p.strip()
                        if clean_p and clean_p.lower() not in [x.lower() for x in parts]:
                            parts.append(clean_p)
                if parts:
                    resolved = ', '.join(parts[:3])
        except Exception:
            pass

    # 3. Deterministic offline fallback (never returns raw GPS coordinates)
    if not resolved or _is_raw_gps_label(resolved):
        resolved = _nearest_nigerian_area(lat_f, lng_f)

    if len(_REVERSE_GEOCODE_CACHE) > 2000:
        _REVERSE_GEOCODE_CACHE.clear()
    _REVERSE_GEOCODE_CACHE[cache_key] = resolved
    return resolved


_DB_DATA_IMAGE_SENTINEL = '__DB_DATA_IMAGE__'
_UNSET = object()


def _resolve_report_image_url(report_id, img_obj, request=None, is_detail=False):
    raw_url = getattr(img_obj, 'url_summary', None)
    if raw_url is None:
        raw_url = getattr(img_obj, 'url', None)

    if isinstance(raw_url, str):
        trimmed = raw_url.strip()
        if trimmed == _DB_DATA_IMAGE_SENTINEL or trimmed.startswith('data:image/'):
            if request is not None:
                suffix = '' if is_detail else '?variant=feed'
                return _build_stream_endpoint_url(
                    f"/api/reports/{report_id}/images/{img_obj.id}/{suffix}",
                    request,
                )
            if trimmed == _DB_DATA_IMAGE_SENTINEL:
                return getattr(img_obj, 'url', '')
            return trimmed
        return resolve_media_url(trimmed, request)
    return resolve_media_url(raw_url, request)


def serialize_report(
    report,
    is_detail=False,
    request=None,
    auth_user=_UNSET,
    support_counts=None,
    user_supported_ids=None,
):
    loc = getattr(report, 'location', None)
    latitude = loc.latitude if loc else None
    longitude = loc.longitude if loc else None
    public_area = loc.public_area if loc else None

    if (not public_area or _is_raw_gps_label(public_area)) and latitude is not None and longitude is not None:
        resolved_area = reverse_geocode_coords(latitude, longitude)
        if resolved_area:
            public_area = resolved_area
            if loc and loc.id:
                try:
                    GeoLocation.objects.filter(id=loc.id).update(public_area=resolved_area)
                except Exception:
                    pass

    images_objs = list(report.images.all())
    image_urls = [
        _resolve_report_image_url(report.id, img, request=request, is_detail=is_detail)
        for img in images_objs
    ]
    images_list = [
        {'id': str(img.id), 'url': url, 'reportId': str(report.id)}
        for img, url in zip(images_objs, image_urls)
    ]
    cover_image = image_urls[0] if image_urls else None

    if auth_user is _UNSET:
        auth_user = None
        if request is not None:
            req_u = getattr(request, 'user', None)
            if req_u and getattr(req_u, 'is_authenticated', False):
                auth_user = req_u
            else:
                auth_user = get_optional_auth_user(request)

    is_staff_viewer = _is_staff_or_admin_user(auth_user)

    # Use prefetched collections sorted in Python to avoid N+1 DB queries
    comments_objs = sorted(
        list(report.comments.all()),
        key=lambda c: c.created_at.timestamp() if c.created_at else 0.0,
    )
    comments_list = [
        serialize_comment_obj(
            c,
            report.id,
            request=request,
            auth_user=auth_user,
            is_staff_viewer=is_staff_viewer,
        )
        for c in comments_objs
    ]

    reactions_objs = list(report.reactions.all())
    reaction_counts = {}
    for rx in reactions_objs:
        reaction_counts[rx.reaction_type] = reaction_counts.get(rx.reaction_type, 0) + 1
    total_reactions = len(reactions_objs)

    report_id_str = str(report.id)
    if support_counts is not None:
        audit_support_count = support_counts.get(report_id_str, 0)
    else:
        audit_support_count = AuditLog.objects.filter(
            target_id=report_id_str,
            action='REPORT_SUPPORTED',
        ).count()
    love_count = reaction_counts.get('LOVE', 0)
    support_count = max(audit_support_count, love_count, total_reactions)

    user_reaction = None
    has_supported = False
    if auth_user:
        for rx in reactions_objs:
            if rx.user_id == auth_user.id:
                user_reaction = rx.reaction_type
                break
        if user_reaction:
            has_supported = True
        elif user_supported_ids is not None:
            has_supported = report_id_str in user_supported_ids
        else:
            has_supported = AuditLog.objects.filter(
                user_id=auth_user.id,
                target_id=report_id_str,
                action='REPORT_SUPPORTED',
            ).exists()

    staff_profile = report.assigned_staff
    staff_user = staff_profile.user if staff_profile else None

    reporter_display_name = _resolve_real_user_name(report.reporter)
    raw_reporter_avatar = getattr(report, 'reporter_avatar_summary', _UNSET)
    if raw_reporter_avatar is _UNSET:
        raw_reporter_avatar = report.reporter.avatar if report.reporter else None
    reporter_avatar = (
        resolve_user_avatar_url(report.reporter, raw_reporter_avatar, request=request)
        if report.reporter
        else None
    )

    raw_vid_val = getattr(report, 'video_url_summary', _UNSET)
    if raw_vid_val is _UNSET:
        raw_vid_val = report.video_url
    raw_vid = (raw_vid_val or '').strip() if isinstance(raw_vid_val, str) else ''

    stored_replay_status = getattr(report, 'replay_status', None) or 'NONE'
    stored_provider = getattr(report, 'video_storage_provider', None)
    stored_key = getattr(report, 'video_storage_key', None)
    replay_error = getattr(report, 'replay_error', None)
    resolved_video_url = None
    video_mime = getattr(report, 'video_mime_type', None)

    legacy_media_rel = None
    if raw_vid.startswith('/media/'):
        legacy_media_rel = raw_vid[len('/media/'):].lstrip('/')
    elif raw_vid.startswith(('http://', 'https://')):
        parsed_path = urllib.parse.urlparse(raw_vid).path or ''
        if parsed_path.startswith('/media/videos/'):
            legacy_media_rel = parsed_path[len('/media/'):].lstrip('/')

    if raw_vid.startswith('data:video/'):
        resolved_video_url = _build_stream_endpoint_url(f"/api/reports/{report.id}/video/", request)
        video_mime = video_mime or (
            'video/webm'
            if ('webm' in raw_vid[:32].lower() or raw_vid.startswith('data:video/mp4;base64,GkXf'))
            else 'video/mp4'
        )
    elif raw_vid.startswith('/api/reports/'):
        resolved_video_url = _build_stream_endpoint_url(raw_vid, request)
        video_mime = video_mime or 'video/mp4'
    elif legacy_media_rel is not None:
        # Check if legacy ephemeral /media/videos/ file (relative OR full Render URL)
        # actually exists on disk; never advertise a missing 404 file as a playable replay.
        disk_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, legacy_media_rel))
        media_root = os.path.abspath(settings.MEDIA_ROOT)
        if disk_path.startswith(media_root) and os.path.isfile(disk_path) and os.path.getsize(disk_path) > 0:
            resolved_video_url = resolve_media_url(f"/media/{legacy_media_rel}", request)
            video_mime = video_mime or ('video/webm' if legacy_media_rel.lower().endswith('.webm') else 'video/mp4')
        else:
            resolved_video_url = None
            stored_replay_status = 'FAILED'
            replay_error = replay_error or (
                'This older replay video is unavailable because it was recorded before persistent cloud storage was enabled.'
            )
    elif raw_vid.startswith(('http://', 'https://')):
        resolved_video_url = raw_vid
        video_mime = video_mime or ('video/webm' if raw_vid.lower().endswith('.webm') else 'video/mp4')

    if report.is_live:
        effective_replay_status = 'RECORDING'
    elif stored_replay_status == 'PROCESSING':
        effective_replay_status = 'PROCESSING'
    elif resolved_video_url:
        effective_replay_status = 'SAVED'
    elif stored_replay_status == 'FAILED':
        effective_replay_status = 'FAILED'
    else:
        effective_replay_status = 'NONE'

    has_replay = bool(resolved_video_url and not report.is_live and effective_replay_status == 'SAVED')

    raw_aud_val = getattr(report, 'audio_url_summary', _UNSET)
    if raw_aud_val is _UNSET:
        raw_aud_val = report.audio_url
    raw_aud = (raw_aud_val or '').strip() if isinstance(raw_aud_val, str) else ''
    if raw_aud.startswith('data:audio/'):
        resolved_audio_url = _build_stream_endpoint_url(f"/api/reports/{report.id}/audio/", request)
    else:
        resolved_audio_url = resolve_media_url(raw_aud_val, request)

    history_objs = sorted(
        list(report.history.all()),
        key=lambda h: h.timestamp.timestamp() if h.timestamp else 0.0,
    )
    public_response_objs = sorted(
        list(report.public_responses.all()),
        key=lambda pr: pr.created_at.timestamp() if pr.created_at else 0.0,
    )
    internal_note_objs = (
        sorted(
            list(report.internal_notes.all()),
            key=lambda n: n.created_at.timestamp() if n.created_at else 0.0,
        )
        if is_staff_viewer
        else []
    )

    data = {
        'id': report_id_str,
        'title': report.title,
        'description': report.description,
        'severity': report.severity,
        'status': report.status,
        'createdAt': report.created_at.isoformat() if report.created_at else None,
        'updatedAt': report.updated_at.isoformat() if report.updated_at else None,
        'created_at': report.created_at.isoformat() if report.created_at else None,
        'updated_at': report.updated_at.isoformat() if report.updated_at else None,
        'reporterId': str(report.reporter_id),
        'categoryId': str(report.category_id),
        'departmentId': str(report.department_id) if report.department_id else None,
        'assignedStaffId': str(report.assigned_staff_id) if report.assigned_staff_id else None,
        'videoUrl': resolved_video_url,
        'videoMimeType': video_mime,
        'hasReplay': has_replay,
        'replayStatus': effective_replay_status,
        'replayError': replay_error,
        'videoStorageProvider': stored_provider,
        'videoStorageKey': stored_key,
        'videoSizeBytes': getattr(report, 'video_size_bytes', None),
        'videoDurationSeconds': getattr(report, 'video_duration_seconds', None),
        'peakViewers': getattr(report, 'peak_viewers', 0) or 0,
        'liveEndedAt': report.live_ended_at.isoformat() if getattr(report, 'live_ended_at', None) else None,
        'audioUrl': resolved_audio_url,
        'isLive': 1 if report.is_live else 0,
        'categoryName': report.category.name if report.category else None,
        'departmentName': report.department.name if report.department else None,
        'reporterName': reporter_display_name,
        'reporterEmail': (
            report.reporter.email
            if (
                report.reporter
                and (
                    is_staff_viewer
                    or (auth_user is not None and str(auth_user.id) == str(report.reporter_id))
                )
            )
            else None
        ),
        'reporterAvatar': reporter_avatar,
        'assignedStaffUserId': str(staff_user.id) if staff_user else None,
        'assignedStaffPosition': staff_profile.position if staff_profile else None,
        'assignedStaffName': staff_user.name if staff_user else None,
        'assignedStaffEmail': staff_user.email if (staff_user and is_staff_viewer) else None,
        'latitude': latitude,
        'longitude': longitude,
        'publicArea': public_area,
        'coverImage': cover_image,
        'images': images_list,
        'imageUrls': image_urls,
        'comments': comments_list,
        'commentsCount': len(comments_list),
        'reactions': reaction_counts,
        'reactionsCount': total_reactions,
        'userReaction': user_reaction,
        'supportCount': support_count,
        'hasSupported': has_supported,
        'history': [
            {
                'id': str(h.id),
                'status': h.status,
                'changedById': str(h.changed_by_id),
                'changedByName': h.changed_by.name if h.changed_by else None,
                'changedByRole': h.changed_by.role if h.changed_by else None,
                'note': h.note,
                'timestamp': h.timestamp.isoformat() if h.timestamp else None,
                'reportId': report_id_str
            }
            for h in history_objs
        ],
        'publicResponses': [
            {
                'id': str(pr.id),
                'content': pr.content,
                'authorId': str(pr.author_id),
                'authorName': pr.author.name if pr.author else None,
                'authorRole': pr.author.role if pr.author else None,
                'createdAt': pr.created_at.isoformat() if pr.created_at else None,
                'reportId': report_id_str
            }
            for pr in public_response_objs
        ],
        'internalNotes': [
            {
                'id': str(n.id),
                'content': n.content,
                'authorId': str(n.author_id),
                'authorName': n.author.name if n.author else None,
                'authorRole': n.author.role if n.author else None,
                'createdAt': n.created_at.isoformat() if n.created_at else None,
                'reportId': report_id_str
            }
            for n in internal_note_objs
        ]
    }

    if is_detail:
        data['location'] = {
            'id': str(loc.id) if loc else None,
            'latitude': latitude,
            'longitude': longitude,
            'publicArea': public_area,
            'reportId': report_id_str
        } if loc else None

    return data

# Live broadcast staleness reconciliation (keeps DB `is_live` strictly accurate
# even if a broadcaster's phone crashes, closes the app, or loses connectivity).
LIVE_IDLE_TIMEOUT_MINUTES = 10
_LAST_LIVE_RECONCILE_AT = 0.0
_LAST_LIVE_HEARTBEAT_DB_TOUCH: dict[str, float] = {}


def _reconcile_stale_live_broadcasts(force: bool = False) -> int:
    """
    Reconciles stale/invalid `is_live=True` records in PostgreSQL without
    deleting any historical report or replay video:
      1. Any report that already has a saved `video_url` is a completed replay
         and must never remain `is_live=True`.
      2. Any `is_live=True` report with no activity/heartbeat (`updated_at`)
         for more than LIVE_IDLE_TIMEOUT_MINUTES is closed cleanly.
    """
    global _LAST_LIVE_RECONCILE_AT
    now_ts = time.time()
    if not force and (now_ts - _LAST_LIVE_RECONCILE_AT) < 15.0:
        return 0
    _LAST_LIVE_RECONCILE_AT = now_ts

    try:
        now_dt = timezone.now()
        cutoff = now_dt - timedelta(minutes=LIVE_IDLE_TIMEOUT_MINUTES)
        stale_qs = Report.objects.filter(is_live=True).filter(
            (Q(video_url__isnull=False) & ~Q(video_url=''))
            | Q(updated_at__lt=cutoff)
        )
        stale_rows = list(stale_qs.values('id', 'video_url', 'replay_status'))
        updated = 0
        if stale_rows:
            with_video_ids = [
                r['id'] for r in stale_rows
                if r.get('video_url') and str(r['video_url']).strip()
            ]
            abandoned_ids = [
                r['id'] for r in stale_rows
                if not (r.get('video_url') and str(r['video_url']).strip())
            ]
            if with_video_ids:
                updated += Report.objects.filter(id__in=with_video_ids, is_live=True).update(
                    is_live=False,
                    live_ended_at=now_dt,
                )
            if abandoned_ids:
                updated += Report.objects.filter(id__in=abandoned_ids, is_live=True).update(
                    is_live=False,
                    live_ended_at=now_dt,
                    replay_status='FAILED',
                    replay_error='Broadcast ended unexpectedly before the replay video could finish uploading.',
                )
            for row in stale_rows:
                rid = str(row['id'])
                LIVE_ROOM_VIEWERS.pop(rid, None)
                LIVE_ROOM_FRAMES.pop(rid, None)
                _LAST_LIVE_HEARTBEAT_DB_TOUCH.pop(rid, None)
            if updated:
                logger.info("Reconciled %d stale live broadcast(s) to is_live=False.", updated)

        # Also fail broadcasts stuck in PROCESSING > 15 minutes with no verified video_url
        processing_cutoff = now_dt - timedelta(minutes=15)
        Report.objects.filter(
            replay_status='PROCESSING',
            updated_at__lt=processing_cutoff,
        ).filter(
            Q(video_url__isnull=True) | Q(video_url='')
        ).update(
            is_live=False,
            replay_status='FAILED',
            replay_error='Replay processing timed out before video upload completed.',
        )
        return updated
    except Exception as exc:
        logger.warning("Stale live reconciliation skipped: %s", exc)
        return 0


def _lightweight_images_queryset():
    return ReportImage.objects.annotate(
        url_summary=Case(
            When(url__startswith='data:image/', then=Value(_DB_DATA_IMAGE_SENTINEL)),
            default=F('url'),
            output_field=TextField(),
        )
    ).defer('url')


def _lightweight_comments_queryset():
    return (
        ReportComment.objects.select_related('user')
        .annotate(
            comment_user_avatar_summary=avatar_summary_expression('user__avatar'),
            user_avatar_summary=avatar_summary_expression('user_avatar'),
        )
        .defer('user__avatar', 'user_avatar')
    )


def _lightweight_reports_queryset(include_staff_notes=False, include_history=True):
    """
    Constructs a Report queryset that NEVER transfers multi-megabyte base64
    `video_url`, `audio_url`, `ReportImage.url`, `User.avatar`, or
    `ReportComment.user_avatar` blobs over Supabase PostgreSQL egress.
    """
    prefetch_targets = [
        Prefetch('images', queryset=_lightweight_images_queryset()),
        Prefetch('comments', queryset=_lightweight_comments_queryset()),
        'reactions',
    ]
    if include_history:
        prefetch_targets.extend([
            Prefetch(
                'history',
                queryset=ReportStatusHistory.objects.select_related('changed_by').defer('changed_by__avatar'),
            ),
            Prefetch(
                'public_responses',
                queryset=PublicResponse.objects.select_related('author').defer('author__avatar'),
            ),
        ])
    if include_staff_notes:
        prefetch_targets.append(
            Prefetch(
                'internal_notes',
                queryset=InternalNote.objects.select_related('author').defer('author__avatar'),
            )
        )

    return (
        Report.objects.select_related(
            'category', 'department', 'reporter', 'assigned_staff', 'assigned_staff__user', 'location'
        )
        .annotate(
            reporter_avatar_summary=avatar_summary_expression('reporter__avatar'),
            video_url_summary=Case(
                When(video_url__startswith='data:video/', then=Substr('video_url', 1, 48)),
                default=F('video_url'),
                output_field=TextField(),
            ),
            audio_url_summary=Case(
                When(audio_url__startswith='data:audio/', then=Substr('audio_url', 1, 48)),
                default=F('audio_url'),
                output_field=TextField(),
            ),
        )
        .defer('video_url', 'audio_url', 'reporter__avatar', 'assigned_staff__user__avatar')
        .prefetch_related(*prefetch_targets)
    )


def _optimize_report_photo_data_uri(raw_img):
    """
    Compresses newly uploaded base64 report photos (max 1280px, JPEG quality 78)
    before saving to PostgreSQL so phone camera photos do not bloat DB storage
    or future egress. Leaves URLs and non-data strings untouched.
    """
    if not raw_img or not isinstance(raw_img, str):
        return raw_img
    trimmed = raw_img.strip()
    if not trimmed.startswith('data:image/') or ',' not in trimmed:
        return trimmed
    try:
        _, b64_part = trimmed.split(',', 1)
        raw_bytes = base64.b64decode(b64_part)
        if len(raw_bytes) <= 90 * 1024:
            return trimmed
        im = Image.open(io.BytesIO(raw_bytes))
        if im.mode not in ('RGB', 'L'):
            im = im.convert('RGB')
        max_dim = 1280
        if max(im.size) > max_dim:
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, format='JPEG', quality=78, optimize=True)
        optimized = buf.getvalue()
        if optimized and len(optimized) < len(raw_bytes):
            return 'data:image/jpeg;base64,' + base64.b64encode(optimized).decode('ascii')
    except Exception as exc:
        logger.warning("Report photo optimize fallback: %s", exc)
    return trimmed


class ReportListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticatedCustom()]
        return [AllowAny()]

    def get(self, request):
        _reconcile_stale_live_broadcasts()
        reporter_id = request.query_params.get('reporterId')
        reporter_email = request.query_params.get('reporterEmail')
        status_param = request.query_params.get('status')
        category_id = request.query_params.get('categoryId')
        department_id = request.query_params.get('departmentId')
        search = request.query_params.get('search')

        try:
            raw_limit = int(request.query_params.get('limit', 20))
        except (TypeError, ValueError):
            raw_limit = 20
        try:
            raw_offset = int(request.query_params.get('offset', 0))
        except (TypeError, ValueError):
            raw_offset = 0
        limit = max(1, min(raw_limit, 50))
        offset = max(0, raw_offset)

        auth_user = get_optional_auth_user(request)
        is_staff_viewer = bool(
            auth_user and getattr(auth_user, 'role', None) in ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']
        )

        qs = _lightweight_reports_queryset(include_staff_notes=is_staff_viewer)

        if reporter_id or reporter_email:
            effective_email = None
            if reporter_email and isinstance(reporter_email, str) and reporter_email.strip():
                candidate_email = reporter_email.strip().lower()
                if is_staff_viewer or (
                    auth_user and (getattr(auth_user, 'email', '') or '').strip().lower() == candidate_email
                ):
                    effective_email = candidate_email
            elif reporter_id and auth_user and str(auth_user.id) == str(reporter_id).strip():
                effective_email = (getattr(auth_user, 'email', '') or '').strip().lower() or None

            reporter_q = Q()
            if reporter_id:
                try:
                    valid_rep_uuid = uuid.UUID(str(reporter_id).strip())
                    reporter_q |= Q(reporter_id=valid_rep_uuid)
                except Exception:
                    pass
            if effective_email:
                reporter_q |= Q(reporter__email__iexact=effective_email)
            if reporter_q:
                qs = qs.filter(reporter_q)
            elif reporter_email:
                # Unauthorized email-only filter must never leak another user's reports
                qs = qs.none()
        if status_param:
            qs = qs.filter(status=status_param)
        if category_id:
            cat_obj = safe_get_by_uuid(Category, category_id)
            cat_label = (cat_obj.name if cat_obj else str(category_id)).lower()
            keyword = ''
            if 'waste' in cat_label or 'sanitation' in cat_label:
                keyword = 'Waste'
            elif 'road' in cat_label or 'pothole' in cat_label:
                keyword = 'Road'
            elif 'drain' in cat_label or 'flood' in cat_label:
                keyword = 'Drain'
            elif 'light' in cat_label or 'power' in cat_label or 'signal' in cat_label:
                keyword = 'Light'
            elif 'water' in cat_label or 'pipe' in cat_label:
                keyword = 'Water'
            elif 'public' in cat_label or 'park' in cat_label:
                keyword = 'Public'

            if cat_obj and keyword:
                qs = qs.filter(Q(category_id=cat_obj.id) | Q(category__name__icontains=keyword))
            elif cat_obj:
                qs = qs.filter(category_id=cat_obj.id)
            elif keyword:
                qs = qs.filter(category__name__icontains=keyword)

        if department_id:
            qs = qs.filter(department_id=department_id)
        if search:
            qs = qs.filter(
                Q(title__icontains=search) |
                Q(description__icontains=search) |
                Q(location__public_area__icontains=search)
            )

        total = qs.count()
        reports = list(qs.order_by('-created_at')[offset:offset + limit])

        report_ids = [str(r.id) for r in reports]
        support_counts = {}
        user_supported_ids = set()
        if report_ids:
            for row in (
                AuditLog.objects.filter(target_id__in=report_ids, action='REPORT_SUPPORTED')
                .values('target_id')
                .annotate(c=Count('id'))
            ):
                support_counts[row['target_id']] = row['c']
            if auth_user:
                user_supported_ids = set(
                    AuditLog.objects.filter(
                        user_id=auth_user.id,
                        target_id__in=report_ids,
                        action='REPORT_SUPPORTED',
                    ).values_list('target_id', flat=True)
                )

        items = [
            serialize_report(
                r,
                is_detail=False,
                request=request,
                auth_user=auth_user,
                support_counts=support_counts,
                user_supported_ids=user_supported_ids,
            )
            for r in reports
        ]
        return Response({
            'items': items,
            'total': total,
            'limit': limit,
            'offset': offset,
            'hasMore': (offset + len(items)) < total,
        })

    def post(self, request):
        data = request.data
        title = data.get('title')
        description = data.get('description')
        severity = data.get('severity')
        category_id = data.get('categoryId')
        latitude = data.get('latitude')
        longitude = data.get('longitude')
        public_area = data.get('publicArea')
        images = data.get('images', [])
        if isinstance(images, str):
            try:
                images = json.loads(images)
            except Exception:
                images = [images] if images.strip() else []
        elif not isinstance(images, list):
            images = list(images) if images else []

        uploaded_video_files = []
        if hasattr(request, 'FILES') and request.FILES:
            for file_key in request.FILES:
                for up_file in request.FILES.getlist(file_key):
                    ctype = getattr(up_file, 'content_type', '') or ''
                    fname = (getattr(up_file, 'name', '') or '').lower()
                    if ctype.startswith('image/'):
                        b64_img = base64.b64encode(up_file.read()).decode('ascii')
                        images.append(f"data:{ctype};base64,{b64_img}")
                    elif ctype.startswith('video/') or fname.endswith(('.mp4', '.webm', '.mov')):
                        uploaded_video_files.append(up_file)
        video_url = data.get('videoUrl')
        audio_url = data.get('audioUrl')
        # If a final video file or videoUrl is supplied on creation, treat as an ordinary video report (not active live)
        has_final_video = bool(uploaded_video_files) or bool(
            video_url and isinstance(video_url, str) and video_url.strip()
        )
        raw_is_live = data.get('isLive')
        if isinstance(raw_is_live, str):
            parsed_is_live = raw_is_live.strip().lower() in ('true', '1', 'yes', 'on')
        else:
            parsed_is_live = bool(raw_is_live)
        is_live = parsed_is_live and not has_final_video

        if not title or not isinstance(title, str) or not title.strip():
            return Response({'error': 'Title is required'}, status=status.HTTP_400_BAD_REQUEST)
        has_audio_note = bool(audio_url and isinstance(audio_url, str) and audio_url.strip())
        if not description or not isinstance(description, str) or not description.strip():
            if has_audio_note:
                area_text = public_area.strip() if isinstance(public_area, str) and public_area.strip() else 'Nigeria'
                description = f"Resident voice note report submitted from {area_text}. Tap play to listen."
            else:
                return Response({'error': 'Description is required'}, status=status.HTTP_400_BAD_REQUEST)
        if not category_id:
            return Response({'error': 'Category is required'}, status=status.HTTP_400_BAD_REQUEST)

        valid_severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
        report_severity = severity if severity in valid_severities else ('CRITICAL' if is_live else 'MEDIUM')

        # Ensure reporter's exact registered name is persisted on the User record
        reporter_user = request.user
        incoming_reporter_name = (
            data.get('reporterName')
            or request.headers.get('X-User-Name')
            or getattr(reporter_user, 'name', None)
        )
        if incoming_reporter_name and isinstance(incoming_reporter_name, str) and incoming_reporter_name.strip():
            clean_rname = incoming_reporter_name.strip()
            if clean_rname not in ('Community Resident', 'Community Guest') and reporter_user.name != clean_rname:
                reporter_user.name = clean_rname
                reporter_user.save(update_fields=['name'])

        # Resolve category safely (handles both UUIDs and semantic slugs like 'cat-roads', 'cat-drainage')
        category = resolve_category_smart(category_id)

        client_report_id = data.get('id')
        existing_restored = safe_get_by_uuid(Report, client_report_id) if client_report_id else None
        if existing_restored:
            full_report = serialize_report(existing_restored, is_detail=True, request=request)
            return Response({
                'message': 'Report already exists',
                'reportId': str(existing_restored.id),
                'report': full_report
            }, status=status.HTTP_200_OK)

        create_kwargs = dict(
            title=title.strip(),
            description=description.strip(),
            severity=report_severity,
            status='SUBMITTED',
            reporter=reporter_user,
            category=category,
            video_url=None,
            audio_url=audio_url.strip() if audio_url and isinstance(audio_url, str) else None,
            is_live=is_live,
            replay_status='RECORDING' if is_live else 'NONE',
        )
        if client_report_id:
            try:
                create_kwargs['id'] = uuid.UUID(str(client_report_id).strip())
            except Exception:
                pass

        # If this user is starting a new live broadcast, immediately close any
        # previous active live owned by the same user so one user can never have
        # multiple or stale LIVE indicators simultaneously.
        if is_live:
            prev_live_rows = list(
                Report.objects.filter(reporter=reporter_user, is_live=True)
                .values('id', 'video_url')
            )
            if prev_live_rows:
                now_dt = timezone.now()
                prev_ids = [r['id'] for r in prev_live_rows]
                prev_no_vid = [r['id'] for r in prev_live_rows if not (r.get('video_url') and str(r['video_url']).strip())]
                Report.objects.filter(id__in=prev_ids).update(is_live=False, live_ended_at=now_dt)
                if prev_no_vid:
                    Report.objects.filter(id__in=prev_no_vid).update(
                        replay_status='FAILED',
                        replay_error='Superseded by a newer live broadcast before replay finished saving.',
                    )
                for pid in prev_ids:
                    pid_str = str(pid)
                    LIVE_ROOM_VIEWERS.pop(pid_str, None)
                    LIVE_ROOM_FRAMES.pop(pid_str, None)
                    _LAST_LIVE_HEARTBEAT_DB_TOUCH.pop(pid_str, None)

        report = Report.objects.create(**create_kwargs)

        final_images = list(images) if isinstance(images, list) else []
        if uploaded_video_files or (video_url and isinstance(video_url, str) and video_url.strip()):
            try:
                final_images = _store_verified_replay_on_report(
                    report,
                    uploaded_files=uploaded_video_files,
                    raw_video_url=video_url,
                    existing_images=final_images,
                    duration_seconds=data.get('durationSeconds'),
                )
                report.save(update_fields=[
                    'video_url', 'video_storage_provider', 'video_storage_key',
                    'video_size_bytes', 'video_duration_seconds', 'video_mime_type',
                    'replay_status', 'replay_error',
                ])
            except VideoStorageError as vid_err:
                err_msg = str(vid_err)
                err_lower = err_msg.lower()
                is_unavailable = (
                    'not configured' in err_lower
                    or 'temporarily unavailable' in err_lower
                    or 'quota' in err_lower
                    or 'failed to upload' in err_lower
                )
                try:
                    report.delete()
                except Exception:
                    pass
                return Response(
                    {
                        'error': err_msg,
                        'code': 'VIDEO_STORAGE_UNAVAILABLE' if is_unavailable else 'INVALID_VIDEO_UPLOAD',
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE if is_unavailable else status.HTTP_400_BAD_REQUEST,
                )

        lat_val = float(latitude) if latitude is not None and str(latitude).strip() != '' else 9.0765
        lng_val = float(longitude) if longitude is not None and str(longitude).strip() != '' else 7.3986
        raw_public_area = public_area.strip() if public_area and isinstance(public_area, str) else ''
        if not raw_public_area or _is_raw_gps_label(raw_public_area):
            resolved_public_area = reverse_geocode_coords(lat_val, lng_val)
        else:
            resolved_public_area = raw_public_area
        GeoLocation.objects.create(
            report=report,
            latitude=lat_val,
            longitude=lng_val,
            public_area=resolved_public_area
        )

        if isinstance(final_images, list):
            for img in final_images:
                if img and isinstance(img, str):
                    ReportImage.objects.create(report=report, url=_optimize_report_photo_data_uri(img))

        ReportStatusHistory.objects.create(
            report=report,
            status='SUBMITTED',
            changed_by=request.user,
            note='Citizen community signal submitted on Fix9ja'
        )

        log_audit_event(
            request.user.id,
            'REPORT_CREATED',
            str(report.id),
            {'title': report.title, 'categoryId': str(category.id), 'isLive': is_live}
        )

        # Notify all staff and administrators of new incoming report or live stream
        broadcaster_name = _resolve_real_user_name(request.user)
        area_label = resolved_public_area or 'Nigeria Community'
        staff_recipients = User.objects.filter(
            role__in=['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']
        ).exclude(id=request.user.id)

        if is_live:
            notify_users(
                staff_recipients,
                'NEW_REPORT',
                f"LIVE BROADCAST: {broadcaster_name} is live in {area_label}",
                f"{broadcaster_name} started a live incident broadcast: '{report.title}'. Tap to watch live and dispatch response.",
                report=report,
                actor=request.user
            )
            # Also notify all other registered residents so their Mobile App and Web App pop up the live broadcast alert
            resident_recipients = User.objects.filter(role='RESIDENT').exclude(id=request.user.id)
            notify_users(
                resident_recipients,
                'NEW_REPORT',
                f"{broadcaster_name} is LIVE in {area_label}",
                f"Watch '{report.title}' live now on Fix9ja or view the saved replay on the community feed.",
                report=report,
                actor=request.user
            )
        else:
            notify_users(
                staff_recipients,
                'NEW_REPORT',
                f"New Civic Report: {report.title}",
                f"{broadcaster_name} submitted a report in {area_label}. Reference #{str(report.id)[:8]}.",
                report=report,
                actor=request.user
            )

        # Notify reporter of confirmation
        notify_users(
            [request.user],
            'NEW_REPORT',
            "Live Broadcast Started on Fix9ja" if is_live else "Report Submitted to Fix9ja",
            f"Your {'live broadcast' if is_live else 'report'} '{report.title}' is now active on the Fix9ja community feed. Reference #{str(report.id)[:8]}.",
            report=report
        )

        full_report = serialize_report(report, is_detail=True, request=request)
        return Response({
            'message': 'Report submitted successfully',
            'reportId': str(report.id),
            'report': full_report
        }, status=status.HTTP_201_CREATED)

class ReportDetailDeleteView(APIView):
    def get_permissions(self):
        if self.request.method == 'DELETE':
            return [IsAuthenticatedCustom()]
        return [AllowAny()]

    def get(self, request, id):
        try:
            valid_uuid = uuid.UUID(str(id).strip())
            auth_user = get_optional_auth_user(request)
            is_staff_viewer = bool(
                auth_user and getattr(auth_user, 'role', None) in ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']
            )
            report = _lightweight_reports_queryset(include_staff_notes=is_staff_viewer).filter(id=valid_uuid).first()
        except Exception:
            report = None
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'report': serialize_report(report, is_detail=True, request=request, auth_user=auth_user)})

    def delete(self, request, id):
        try:
            report = Report.objects.only('id', 'reporter_id', 'video_storage_provider', 'video_storage_key').filter(id=id).first()
        except Exception:
            report = None
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_owner = bool(report.reporter_id and str(report.reporter_id) == str(user.id))
        is_admin = user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(user, 'is_superuser', False))
        if not (is_owner or is_admin):
            return Response({'error': 'Only the post author or an Administrator can delete this post.'}, status=status.HTTP_403_FORBIDDEN)

        report_id_str = str(report.id)
        storage_provider = getattr(report, 'video_storage_provider', None)
        storage_key = getattr(report, 'video_storage_key', None)
        LIVE_ROOM_VIEWERS.pop(report_id_str, None)
        LIVE_ROOM_FRAMES.pop(report_id_str, None)
        _LAST_LIVE_HEARTBEAT_DB_TOUCH.pop(report_id_str, None)
        REPORT_MEDIA_CACHE.invalidate_prefix(f"img:{report_id_str}:")
        REPORT_MEDIA_CACHE.invalidate_prefix(f"aud:{report_id_str}")
        REPORT_MEDIA_CACHE.invalidate_prefix(f"vid:{report_id_str}")
        report.delete()
        delete_stored_replay(storage_provider, storage_key)

        log_audit_event(user.id, 'REPORT_DELETED', report_id_str, {'deletedBy': str(user.id), 'role': user.role})
        return Response({'message': 'Report deleted successfully', 'reportId': report_id_str})

class CheckAreaReportsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        public_area = request.query_params.get('publicArea', '')
        title = request.query_params.get('title', '')
        category_id = request.query_params.get('categoryId')
        lat = request.query_params.get('latitude')
        lng = request.query_params.get('longitude')

        lat_val = float(lat) if lat else None
        lng_val = float(lng) if lng else None

        reports = (
            _lightweight_reports_queryset(include_staff_notes=False)
            .exclude(status='REJECTED')
            .order_by('-created_at')[:60]
        )

        ignore_area = {'the', 'and', 'near', 'opposite', 'street', 'road', 'nigeria', 'community', 'area', 'ward'}
        area_words = [w for w in ''.join(c if c.isalnum() else ' ' for c in public_area.lower()).split() if len(w) >= 3 and w not in ignore_area]
        title_words = [w for w in ''.join(c if c.isalnum() else ' ' for c in title.lower()).split() if len(w) >= 4]

        matched = []
        for rep in reports:
            loc = getattr(rep, 'location', None)
            rep_area = (loc.public_area.lower() if loc and loc.public_area else '')
            rep_title = rep.title.lower()

            gps_near = False
            if lat_val is not None and lng_val is not None and loc and loc.latitude is not None and loc.longitude is not None:
                if abs(lat_val - loc.latitude) < 0.016 and abs(lng_val - loc.longitude) < 0.016:
                    gps_near = True

            direct_area = bool(public_area and rep_area and (public_area.lower() in rep_area or rep_area in public_area.lower()))
            area_match = any(w in rep_area or w in rep_title for w in area_words) if area_words else False
            title_match = any(w in rep_title for w in title_words) if title_words else False
            same_cat = not category_id or str(rep.category_id) == str(category_id)

            if direct_area or gps_near or (area_match and (same_cat or title_match)) or (same_cat and title_match and not area_words):
                item = serialize_report(rep, is_detail=False, request=request)
                item['workHasBegun'] = rep.status in ['ASSIGNED', 'IN_PROGRESS']
                item['isAcknowledged'] = rep.status in ['ACKNOWLEDGED', 'INFO_REQUESTED']
                item['isResolved'] = rep.status in ['RESOLVED', 'CLOSED']

                if rep.status == 'IN_PROGRESS':
                    item['workStatusSummary'] = f"Work Has Begun on Site — {item.get('assignedStaffName') or item.get('departmentName') or 'Municipal Crew'} is actively working on repairs."
                elif rep.status == 'ASSIGNED':
                    item['workStatusSummary'] = f"Work Assigned & Dispatched — Assigned to {item.get('assignedStaffName') or item.get('departmentName') or 'Field Operations'}."
                elif item['isAcknowledged']:
                    item['workStatusSummary'] = "Acknowledged by Agency — Under Engineering Review prior to physical work."
                elif item['isResolved']:
                    item['workStatusSummary'] = "Work Completed & Resolved — Repairs verified by municipal team."
                else:
                    item['workStatusSummary'] = "Reported & Logged — Awaiting Field Crew Dispatch (Work Not Yet Started)"

                matched.append(item)

        return Response({'similarReports': matched[:6]})

def _get_lightweight_live_report(raw_id):
    if not raw_id:
        return None
    try:
        valid_uuid = uuid.UUID(str(raw_id).strip())
    except Exception:
        return None
    return (
        Report.objects.select_related('category', 'department', 'reporter', 'location')
        .annotate(
            reporter_avatar_summary=avatar_summary_expression('reporter__avatar'),
            video_url_summary=Case(
                When(video_url__startswith='data:video/', then=Substr('video_url', 1, 48)),
                default=F('video_url'),
                output_field=TextField(),
            ),
            audio_url_summary=Case(
                When(audio_url__startswith='data:audio/', then=Substr('audio_url', 1, 48)),
                default=F('audio_url'),
                output_field=TextField(),
            ),
        )
        .defer('video_url', 'audio_url', 'reporter__avatar')
        .prefetch_related(
            Prefetch('images', queryset=_lightweight_images_queryset()),
            Prefetch('comments', queryset=_lightweight_comments_queryset()),
            'reactions',
        )
        .filter(id=valid_uuid)
        .first()
    )


def _serialize_live_report_compact(report, request=None):
    """
    Lightweight live-room report payload used by LiveStateView (polled every ~2.5s).
    Never queries history, public_responses, internal_notes, AuditLog, or raw
    base64 blobs from Supabase PostgreSQL.
    """
    loc = getattr(report, 'location', None)
    public_area = loc.public_area if loc else None
    images_objs = list(report.images.all())
    image_urls = [
        _resolve_report_image_url(report.id, img, request=request, is_detail=False)
        for img in images_objs
    ]
    cover_image = image_urls[0] if image_urls else None

    auth_user = get_optional_auth_user(request) if request is not None else None
    is_staff_viewer = _is_staff_or_admin_user(auth_user)
    comments_objs = sorted(
        list(report.comments.all()),
        key=lambda c: c.created_at.timestamp() if c.created_at else 0.0,
    )
    comments_list = [
        serialize_comment_obj(
            c,
            report.id,
            request=request,
            auth_user=auth_user,
            is_staff_viewer=is_staff_viewer,
        )
        for c in comments_objs
    ]

    reactions_objs = list(report.reactions.all())
    reaction_counts = {}
    for rx in reactions_objs:
        reaction_counts[rx.reaction_type] = reaction_counts.get(rx.reaction_type, 0) + 1
    total_reactions = len(reactions_objs)

    raw_vid_val = getattr(report, 'video_url_summary', _UNSET)
    if raw_vid_val is _UNSET:
        raw_vid_val = report.video_url
    raw_vid = (raw_vid_val or '').strip() if isinstance(raw_vid_val, str) else ''

    stored_replay_status = getattr(report, 'replay_status', None) or 'NONE'
    replay_error = getattr(report, 'replay_error', None)
    resolved_video_url = None

    legacy_media_rel = None
    if raw_vid.startswith('/media/'):
        legacy_media_rel = raw_vid[len('/media/'):].lstrip('/')
    elif raw_vid.startswith(('http://', 'https://')):
        parsed_path = urllib.parse.urlparse(raw_vid).path or ''
        if parsed_path.startswith('/media/videos/'):
            legacy_media_rel = parsed_path[len('/media/'):].lstrip('/')

    if raw_vid.startswith('data:video/'):
        resolved_video_url = _build_stream_endpoint_url(f"/api/reports/{report.id}/video/", request)
    elif raw_vid.startswith('/api/reports/'):
        resolved_video_url = _build_stream_endpoint_url(raw_vid, request)
    elif legacy_media_rel is not None:
        disk_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, legacy_media_rel))
        media_root = os.path.abspath(settings.MEDIA_ROOT)
        if disk_path.startswith(media_root) and os.path.isfile(disk_path) and os.path.getsize(disk_path) > 0:
            resolved_video_url = resolve_media_url(f"/media/{legacy_media_rel}", request)
        else:
            resolved_video_url = None
            stored_replay_status = 'FAILED'
            replay_error = replay_error or (
                'This older replay video is unavailable because it was recorded before persistent cloud storage was enabled.'
            )
    elif raw_vid.startswith(('http://', 'https://')):
        resolved_video_url = raw_vid

    if report.is_live:
        effective_replay_status = 'RECORDING'
    elif stored_replay_status == 'PROCESSING':
        effective_replay_status = 'PROCESSING'
    elif resolved_video_url:
        effective_replay_status = 'SAVED'
    elif stored_replay_status == 'FAILED':
        effective_replay_status = 'FAILED'
    else:
        effective_replay_status = 'NONE'

    has_replay = bool(resolved_video_url and not report.is_live and effective_replay_status == 'SAVED')
    raw_reporter_avatar = getattr(report, 'reporter_avatar_summary', None)
    reporter_avatar = (
        resolve_user_avatar_url(report.reporter, raw_reporter_avatar, request=request)
        if report.reporter
        else None
    )

    return {
        'id': str(report.id),
        'title': report.title,
        'description': report.description,
        'status': report.status,
        'isLive': bool(report.is_live),
        'replayStatus': effective_replay_status,
        'replayError': replay_error,
        'hasReplay': has_replay,
        'videoUrl': resolved_video_url,
        'videoSizeBytes': getattr(report, 'video_size_bytes', None),
        'videoDurationSeconds': getattr(report, 'video_duration_seconds', None),
        'peakViewers': getattr(report, 'peak_viewers', 0) or 0,
        'liveEndedAt': report.live_ended_at.isoformat() if getattr(report, 'live_ended_at', None) else None,
        'reporterId': str(report.reporter_id) if report.reporter_id else None,
        'reporterName': _resolve_real_user_name(report.reporter),
        'reporterAvatar': reporter_avatar,
        'publicArea': public_area,
        'coverImage': cover_image,
        'imageUrls': image_urls,
        'comments': comments_list,
        'commentsCount': len(comments_list),
        'reactions': reaction_counts,
        'reactionsCount': total_reactions,
    }


class LiveAlertsView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        _reconcile_stale_live_broadcasts(force=True)
        live_reports = (
            _lightweight_reports_queryset(include_staff_notes=False, include_history=False)
            .filter(
                is_live=True,
                status__in=['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS'],
            )
            .order_by('-created_at')[:10]
        )

        alerts = [
            _serialize_live_report_compact(r, request=request)
            for r in live_reports
        ]
        return Response({'alerts': alerts, 'count': len(alerts)})

class LiveJoinView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, id):
        report = _get_lightweight_live_report(id)
        if not report:
            return Response({'error': 'Live broadcast not found'}, status=status.HTTP_404_NOT_FOUND)

        viewer_name = request.data.get('viewerName')
        viewer_avatar = request.data.get('viewerAvatar')
        guest_id = request.data.get('guestId')
        auth_user = get_optional_auth_user(request)

        viewer_id = guest_id or f"guest-{uuid.uuid4().hex[:6]}"
        resolved_name = viewer_name.strip() if isinstance(viewer_name, str) and viewer_name.strip() else 'Community Neighbor'
        resolved_avatar = viewer_avatar
        resolved_role = 'RESIDENT'

        if auth_user:
            viewer_id = str(auth_user.id)
            resolved_role = auth_user.role or 'RESIDENT'
            resolved_name = _resolve_real_user_name(auth_user)
            resolved_avatar = resolve_user_avatar_url(auth_user, None, request=request) or resolved_avatar

        rep_id = str(report.id)
        if rep_id not in LIVE_ROOM_VIEWERS:
            LIVE_ROOM_VIEWERS[rep_id] = {}

        # Only register active viewers while the broadcast is live, and do not count the broadcaster as a viewer
        if report.is_live and str(viewer_id) != str(report.reporter_id):
            LIVE_ROOM_VIEWERS[rep_id][viewer_id] = {
                'id': viewer_id,
                'name': resolved_name,
                'avatar': resolved_avatar,
                'role': resolved_role,
                'joinedAt': LIVE_ROOM_VIEWERS[rep_id].get(viewer_id, {}).get('joinedAt', time.time()),
                'lastSeen': time.time(),
            }

        state = self.build_room_state(report, request=request)
        return Response(state)

    def build_room_state(self, report, request=None):
        rep_id = str(report.id)
        room = LIVE_ROOM_VIEWERS.get(rep_id, {})
        now = time.time()
        broadcaster_id = str(report.reporter_id)
        # Purge inactive/ghost viewers older than 18 seconds & exclude broadcaster
        active_room = {
            vid: v for vid, v in room.items()
            if (now - v.get('lastSeen', v.get('joinedAt', 0))) < 18 and str(vid) != broadcaster_id
        } if report.is_live else {}
        LIVE_ROOM_VIEWERS[rep_id] = active_room
        viewers_list = list(active_room.values())
        current_count = len(viewers_list)
        if report.is_live and current_count > (getattr(report, 'peak_viewers', 0) or 0):
            report.peak_viewers = current_count
            try:
                Report.objects.filter(id=report.id, peak_viewers__lt=current_count).update(peak_viewers=current_count)
            except Exception:
                pass

        frame_info = LIVE_ROOM_FRAMES.get(rep_id)
        frame_age = (now - frame_info['time']) if frame_info else 9999
        has_fresh_frame = bool(report.is_live and frame_info and frame_age < 30)
        stream_healthy = bool(report.is_live and frame_info and frame_age < 8)
        frame_data = frame_info['frame'] if has_fresh_frame else None
        live_seq = frame_info.get('seq', 0) if frame_info else 0

        rep_data = _serialize_live_report_compact(report, request=request)
        return {
            'report': rep_data,
            'isLive': bool(report.is_live),
            'replayStatus': rep_data.get('replayStatus', 'NONE'),
            'replayError': rep_data.get('replayError'),
            'hasReplay': rep_data.get('hasReplay', False),
            'viewersCount': current_count,
            'peakViewers': rep_data.get('peakViewers', 0),
            'viewers': viewers_list,
            'comments': rep_data.get('comments', []),
            'reactions': rep_data.get('reactions', {}),
            'reactionsCount': rep_data.get('reactionsCount', 0),
            'liveSeq': live_seq,
            'streamHealthy': stream_healthy,
            'liveFrameUrl': _build_stream_endpoint_url(f"/api/reports/{rep_id}/live-frame/", request) if has_fresh_frame else None,
            'liveStreamUrl': _build_stream_endpoint_url(f"/api/reports/{rep_id}/live-stream/", request) if report.is_live else None,
            'liveFrame': frame_data,
        }

class LiveStateView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, id):
        report = _get_lightweight_live_report(id)
        if not report:
            return Response({'error': 'Live broadcast not found'}, status=status.HTTP_404_NOT_FOUND)

        rep_id = str(report.id)
        room = LIVE_ROOM_VIEWERS.get(rep_id, {})
        now = time.time()
        broadcaster_id = str(report.reporter_id)

        # Update heartbeat for active viewer (excluding broadcaster)
        auth_user = get_optional_auth_user(request)
        current_viewer_id = request.query_params.get('viewerId') or request.query_params.get('guestId')
        if auth_user:
            current_viewer_id = str(auth_user.id)
        if report.is_live and current_viewer_id and str(current_viewer_id) != broadcaster_id and current_viewer_id in room:
            room[current_viewer_id]['lastSeen'] = now

        # Purge stale ghost viewers
        active_room = {
            vid: v for vid, v in room.items()
            if (now - v.get('lastSeen', v.get('joinedAt', 0))) < 18 and str(vid) != broadcaster_id
        } if report.is_live else {}
        LIVE_ROOM_VIEWERS[rep_id] = active_room
        viewers_list = list(active_room.values())
        current_count = len(viewers_list)
        if report.is_live and current_count > (getattr(report, 'peak_viewers', 0) or 0):
            report.peak_viewers = current_count
            try:
                Report.objects.filter(id=report.id, peak_viewers__lt=current_count).update(peak_viewers=current_count)
            except Exception:
                pass

        frame_info = LIVE_ROOM_FRAMES.get(rep_id)
        frame_age = (now - frame_info['time']) if frame_info else 9999
        has_fresh_frame = bool(report.is_live and frame_info and frame_age < 30)
        stream_healthy = bool(report.is_live and frame_info and frame_age < 8)
        live_seq = frame_info.get('seq', 0) if frame_info else 0
        # Allow lightweight mode (`omitFrame=1`) so mobile/web clients using binary/MJPEG stream skip base64 overhead
        omit_frame = request.query_params.get('omitFrame') in ('1', 'true')
        frame_data = None if omit_frame else (frame_info['frame'] if has_fresh_frame else None)

        rep_data = _serialize_live_report_compact(report, request=request)
        return Response({
            'report': rep_data,
            'isLive': bool(report.is_live),
            'replayStatus': rep_data.get('replayStatus', 'NONE'),
            'replayError': rep_data.get('replayError'),
            'hasReplay': rep_data.get('hasReplay', False),
            'viewersCount': current_count,
            'peakViewers': rep_data.get('peakViewers', 0),
            'viewers': viewers_list,
            'comments': rep_data.get('comments', []),
            'reactions': rep_data.get('reactions', {}),
            'reactionsCount': rep_data.get('reactionsCount', 0),
            'liveSeq': live_seq,
            'streamHealthy': stream_healthy,
            'liveFrameUrl': _build_stream_endpoint_url(f"/api/reports/{rep_id}/live-frame/", request) if has_fresh_frame else None,
            'liveStreamUrl': _build_stream_endpoint_url(f"/api/reports/{rep_id}/live-stream/", request) if report.is_live else None,
            'liveFrame': frame_data,
        })

class LiveLeaveView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, id):
        viewer_id = request.data.get('viewerId') or request.data.get('guestId')
        auth_user = get_optional_auth_user(request)
        if auth_user:
            viewer_id = str(auth_user.id)
        rep_id = str(id)
        if rep_id in LIVE_ROOM_VIEWERS and viewer_id:
            LIVE_ROOM_VIEWERS[rep_id].pop(viewer_id, None)
        return Response({'ok': True})

class LiveFrameView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, id):
        rep_id = str(id)
        frame_info = LIVE_ROOM_FRAMES.get(rep_id)
        if not frame_info or (time.time() - frame_info.get('time', 0)) > 30:
            return HttpResponse(status=204)
        jpeg_bytes = frame_info.get('jpeg_bytes')
        if not jpeg_bytes:
            return HttpResponse(status=204)
        current_seq = int(frame_info.get('seq', 0))
        etag = f'"frame-{current_seq}"'

        # Deduplicate polling: if client already has this sequence number, return 304 (0 bytes)
        after_seq_raw = request.query_params.get('afterSeq')
        if after_seq_raw is not None:
            try:
                if current_seq <= int(after_seq_raw):
                    resp_304 = HttpResponse(status=304)
                    resp_304['ETag'] = etag
                    resp_304['X-Live-Seq'] = str(current_seq)
                    resp_304['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
                    resp_304['Access-Control-Allow-Origin'] = '*'
                    return resp_304
            except (TypeError, ValueError):
                pass
        if etag_matches(request.META.get('HTTP_IF_NONE_MATCH'), etag):
            resp_304 = HttpResponse(status=304)
            resp_304['ETag'] = etag
            resp_304['X-Live-Seq'] = str(current_seq)
            resp_304['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
            resp_304['Access-Control-Allow-Origin'] = '*'
            return resp_304

        resp = HttpResponse(jpeg_bytes, content_type='image/jpeg')
        resp['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        resp['ETag'] = etag
        resp['X-Live-Seq'] = str(current_seq)
        resp['Access-Control-Allow-Origin'] = '*'
        return resp

    def post(self, request, id):
        frame_data_url = request.data.get('frameDataUrl')
        if frame_data_url and isinstance(frame_data_url, str) and frame_data_url.startswith('data:image/'):
            rep_id = str(id)
            prev_seq = LIVE_ROOM_FRAMES.get(rep_id, {}).get('seq', 0)
            jpeg_bytes = None
            compact_data_url = frame_data_url
            try:
                _, b64_part = frame_data_url.split(',', 1)
                raw_bytes = base64.b64decode(b64_part)
                im = Image.open(io.BytesIO(raw_bytes)).convert('RGB')
                if im.width > 480:
                    ratio = 480.0 / float(im.width)
                    im = im.resize((480, max(1, int(im.height * ratio))), Image.Resampling.BILINEAR)
                buf = io.BytesIO()
                im.save(buf, format='JPEG', quality=55, optimize=True)
                jpeg_bytes = buf.getvalue()
                compact_data_url = 'data:image/jpeg;base64,' + base64.b64encode(jpeg_bytes).decode('ascii')
            except Exception:
                try:
                    _, b64_part = frame_data_url.split(',', 1)
                    jpeg_bytes = base64.b64decode(b64_part)
                except Exception:
                    jpeg_bytes = None

            now_ts = time.time()
            LIVE_ROOM_FRAMES[rep_id] = {
                'frame': compact_data_url,
                'jpeg_bytes': jpeg_bytes,
                'seq': prev_seq + 1,
                'time': now_ts,
            }
            # Touch DB updated_at at most once every 25s so active streams never expire
            last_touch = _LAST_LIVE_HEARTBEAT_DB_TOUCH.get(rep_id, 0.0)
            if (now_ts - last_touch) >= 25.0:
                _LAST_LIVE_HEARTBEAT_DB_TOUCH[rep_id] = now_ts
                try:
                    Report.objects.filter(id=rep_id, is_live=True).update(updated_at=timezone.now())
                except Exception:
                    pass
            return Response({'ok': True, 'seq': prev_seq + 1})
        return Response({'ok': False}, status=status.HTTP_400_BAD_REQUEST)


class LiveStreamView(APIView):
    """
    Real HTTP multipart/x-mixed-replace MJPEG live stream for web viewers.
    Delivers continuous live frames smoothly without JSON polling overhead.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, id):
        rep_id = str(id)

        def frame_generator():
            last_seq = -1
            started_at = time.time()
            # Cap single HTTP stream lifetime at 40s so Render gunicorn workers stay healthy
            # (browser img element automatically reconnects smoothly if still live)
            while (time.time() - started_at) < 40:
                info = LIVE_ROOM_FRAMES.get(rep_id)
                if info and info.get('jpeg_bytes') and info.get('seq', 0) != last_seq:
                    last_seq = info.get('seq', 0)
                    chunk = info['jpeg_bytes']
                    yield (
                        b'--frame\r\n'
                        b'Content-Type: image/jpeg\r\n'
                        b'Content-Length: ' + str(len(chunk)).encode('ascii') + b'\r\n\r\n'
                        + chunk + b'\r\n'
                    )
                else:
                    # Stop early if broadcast ended and room was cleaned up
                    if info is None and (time.time() - started_at) > 3:
                        break
                    time.sleep(0.18)

        resp = StreamingHttpResponse(
            frame_generator(),
            content_type='multipart/x-mixed-replace; boundary=frame'
        )
        resp['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
        resp['X-Accel-Buffering'] = 'no'
        resp['Access-Control-Allow-Origin'] = '*'
        return resp


class ReportVideoStreamView(APIView):
    """
    Durable HTTP Range-capable video streaming endpoint for saved live replays
    and uploaded videos.
    - Persistent object storage (Supabase Storage / Cloudinary): redirects (302)
      or proxies private Supabase buckets with full HTTP 206 Range forwarding.
    - Local dev storage (`local_dev`): streams from storage_key with HTTP 206 Range.
    - Legacy PostgreSQL `data:video/...` rows: decodes and serves with HTTP 206 Range.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def _resolve_local_or_legacy_bytes(self, report):
        raw = (report.video_url or '').strip()
        provider = getattr(report, 'video_storage_provider', None)
        storage_key = getattr(report, 'video_storage_key', None)

        # 1. Local dev storage key (non-production)
        if provider == 'local_dev' and storage_key:
            full_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, storage_key))
            media_root = os.path.abspath(settings.MEDIA_ROOT)
            if full_path.startswith(media_root) and os.path.isfile(full_path):
                with open(full_path, 'rb') as f:
                    return f.read()

        # 2. Legacy PostgreSQL data:video/... rows
        if raw.startswith('data:video/') and ',' in raw:
            try:
                _, b64_part = raw.split(',', 1)
                return base64.b64decode(b64_part)
            except Exception:
                return None

        # 3. Legacy /media/ path (only if file actually exists)
        if raw.startswith('/media/'):
            rel = raw[len('/media/'):].lstrip('/')
            full_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, rel))
            media_root = os.path.abspath(settings.MEDIA_ROOT)
            if full_path.startswith(media_root) and os.path.isfile(full_path):
                with open(full_path, 'rb') as f:
                    return f.read()

        return None

    def head(self, request, id):
        resp = self.get(request, id)
        if isinstance(resp, HttpResponse) and not isinstance(resp, HttpResponseRedirect):
            resp.content = b''
        return resp

    def get(self, request, id):
        try:
            valid_uuid = uuid.UUID(str(id).strip())
        except Exception:
            return HttpResponse(status=404)

        report = (
            Report.objects.only(
                'id', 'video_url', 'video_storage_provider', 'video_storage_key', 'video_mime_type'
            )
            .filter(id=valid_uuid)
            .first()
        )
        if not report or (not report.video_url and not getattr(report, 'video_storage_key', None)):
            return HttpResponse(status=404)

        raw = (report.video_url or '').strip()
        provider = getattr(report, 'video_storage_provider', None)
        storage_key = getattr(report, 'video_storage_key', None)

        # External persistent object-storage public URL (Supabase public bucket / Cloudinary)
        if raw.startswith(('http://', 'https://')) and '/media/videos/' not in raw:
            resp = HttpResponseRedirect(raw)
            resp['Access-Control-Allow-Origin'] = '*'
            resp['Cache-Control'] = 'public, max-age=86400'
            return resp

        # Private Supabase bucket authenticated range proxy
        if provider == 'supabase' and storage_key:
            upstream = create_signed_or_proxy_supabase_stream(
                storage_key,
                range_header=request.META.get('HTTP_RANGE', '').strip(),
            )
            if upstream is not None and upstream.status_code in (200, 206):
                stream_resp = StreamingHttpResponse(
                    upstream.iter_content(chunk_size=65536),
                    status=upstream.status_code,
                    content_type=upstream.headers.get('Content-Type') or report.video_mime_type or 'video/mp4',
                )
                for h in ('Content-Length', 'Content-Range', 'Accept-Ranges', 'ETag'):
                    if upstream.headers.get(h):
                        stream_resp[h] = upstream.headers[h]
                stream_resp['Accept-Ranges'] = stream_resp.get('Accept-Ranges', 'bytes')
                stream_resp['Access-Control-Allow-Origin'] = '*'
                stream_resp['Cache-Control'] = 'public, max-age=86400'
                return stream_resp
            return HttpResponse(status=404)

        cache_key = f"vid:{valid_uuid}"
        cached = REPORT_MEDIA_CACHE.get(cache_key)
        if cached is not None:
            video_bytes, mime, _ = cached
        else:
            video_bytes = self._resolve_local_or_legacy_bytes(report)
            if not video_bytes:
                return HttpResponse(status=404)
            mime = report.video_mime_type or _detect_video_mime(video_bytes)
            REPORT_MEDIA_CACHE.set(cache_key, video_bytes, mime, '')

        return _serve_bytes_with_range(request, video_bytes, mime)


class ReportAudioStreamView(APIView):
    """
    Durable HTTP Range-capable audio streaming endpoint for civic voice reports,
    backed by bounded in-memory LRU caching + ETag/304 conditional responses so
    voice notes never repeatedly pull base64 audio from Supabase PostgreSQL.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def head(self, request, id):
        resp = self.get(request, id)
        if isinstance(resp, HttpResponse) and not isinstance(resp, HttpResponseRedirect):
            resp.content = b''
        return resp

    def get(self, request, id):
        try:
            valid_uuid = uuid.UUID(str(id).strip())
        except Exception:
            return HttpResponse(status=404)

        cache_key = f"aud:{valid_uuid}"
        cached = REPORT_MEDIA_CACHE.get(cache_key)
        if cached is not None:
            audio_bytes, mime, etag = cached
        else:
            report = Report.objects.only('id', 'audio_url').filter(id=valid_uuid).first()
            if not report or not report.audio_url:
                return HttpResponse(status=404)

            raw = report.audio_url.strip()
            if raw.startswith(('http://', 'https://')) and '/api/reports/' not in raw:
                resp = HttpResponseRedirect(raw)
                resp['Access-Control-Allow-Origin'] = '*'
                resp['Cache-Control'] = 'public, max-age=86400'
                return resp

            audio_bytes = None
            header_hint = ''

            if raw.startswith('data:audio/') and ',' in raw:
                try:
                    header_hint, b64_part = raw.split(',', 1)
                    audio_bytes = base64.b64decode(b64_part)
                except Exception:
                    return HttpResponse(status=404)
            elif raw.startswith('/media/'):
                rel = raw[len('/media/'):].lstrip('/')
                disk_path = os.path.join(settings.MEDIA_ROOT, rel)
                if os.path.exists(disk_path):
                    with open(disk_path, 'rb') as f:
                        audio_bytes = f.read()

            if not audio_bytes:
                return HttpResponse(status=404)

            mime = _detect_audio_mime(audio_bytes, header_hint)
            etag = f'"{hashlib.md5(audio_bytes).hexdigest()}"'
            REPORT_MEDIA_CACHE.set(cache_key, audio_bytes, mime, etag)

        cache_control = 'public, max-age=604800, immutable'
        if etag and not request.META.get('HTTP_RANGE') and etag_matches(request.META.get('HTTP_IF_NONE_MATCH'), etag):
            resp_304 = HttpResponse(status=304)
            resp_304['ETag'] = etag
            resp_304['Cache-Control'] = cache_control
            resp_304['Accept-Ranges'] = 'bytes'
            resp_304['Access-Control-Allow-Origin'] = '*'
            return resp_304

        resp = _serve_bytes_with_range(request, audio_bytes, mime)
        resp['Cache-Control'] = cache_control
        if etag:
            resp['ETag'] = etag
        return resp


class ReportImageStreamView(APIView):
    """
    Durable PostgreSQL-backed binary image endpoint for report photos.
    Backed by bounded server-side LRU caching + ETag + immutable Cache-Control
    headers so each report image is pulled from Supabase PostgreSQL at most once
    per Render worker lifetime.
    """
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, id, image_id):
        try:
            rep_uuid = uuid.UUID(str(id).strip())
            img_uuid = uuid.UUID(str(image_id).strip())
        except Exception:
            return HttpResponse(status=404)

        variant = (request.query_params.get('variant') or '').strip().lower()
        cache_key = f"img:{rep_uuid}:{img_uuid}:{variant or 'full'}"
        cached = REPORT_MEDIA_CACHE.get(cache_key)

        if cached is not None:
            img_bytes, content_type, etag = cached
        else:
            img_obj = ReportImage.objects.only('id', 'report_id', 'url').filter(
                id=img_uuid,
                report_id=rep_uuid,
            ).first()
            if not img_obj or not img_obj.url:
                return HttpResponse(status=404)

            raw = img_obj.url.strip()
            img_bytes = None
            content_type = 'image/jpeg'

            if raw.startswith('data:image/') and ',' in raw:
                try:
                    header, b64_part = raw.split(',', 1)
                    mime_candidate = header[5:].split(';', 1)[0].strip().lower()
                    if mime_candidate.startswith('image/'):
                        content_type = mime_candidate
                    img_bytes = base64.b64decode(b64_part)
                except Exception:
                    return HttpResponse(status=404)
            elif raw.startswith('/media/'):
                rel = raw[len('/media/'):].lstrip('/')
                disk_path = os.path.join(settings.MEDIA_ROOT, rel)
                if os.path.exists(disk_path):
                    with open(disk_path, 'rb') as f:
                        img_bytes = f.read()
                    lower_p = disk_path.lower()
                    if lower_p.endswith('.png'):
                        content_type = 'image/png'
                    elif lower_p.endswith('.webp'):
                        content_type = 'image/webp'

            if not img_bytes:
                return HttpResponse(status=404)

            if variant in ('feed', 'thumb'):
                target_dim = 360 if variant == 'thumb' else 800
                target_quality = 68 if variant == 'thumb' else 72
                size_threshold = 20 * 1024 if variant == 'thumb' else 45 * 1024
                if len(img_bytes) > size_threshold:
                    try:
                        im = Image.open(io.BytesIO(img_bytes))
                        if im.mode not in ('RGB', 'L'):
                            im = im.convert('RGB')
                        if max(im.size) > target_dim:
                            im.thumbnail((target_dim, target_dim), Image.Resampling.LANCZOS)
                        buf = io.BytesIO()
                        im.save(buf, format='JPEG', quality=target_quality, optimize=True)
                        optimized = buf.getvalue()
                        if optimized and len(optimized) < len(img_bytes):
                            img_bytes = optimized
                            content_type = 'image/jpeg'
                    except Exception as opt_err:
                        logger.warning("Feed image optimize fallback: %s", opt_err)

            etag = f'"{hashlib.md5(img_bytes).hexdigest()}"'
            REPORT_MEDIA_CACHE.set(cache_key, img_bytes, content_type, etag)

        cache_control = 'public, max-age=604800, immutable'
        if etag_matches(request.META.get('HTTP_IF_NONE_MATCH'), etag):
            resp = HttpResponse(status=304)
            resp['ETag'] = etag
            resp['Cache-Control'] = cache_control
            resp['Access-Control-Allow-Origin'] = '*'
            return resp

        resp = HttpResponse(img_bytes, status=200, content_type=content_type)
        resp['Content-Length'] = str(len(img_bytes))
        resp['ETag'] = etag
        resp['Cache-Control'] = cache_control
        resp['Access-Control-Allow-Origin'] = '*'
        return resp


def _end_live_broadcast_atomically(report, *, actor, expecting_replay=False):
    """
    Immediately terminates an active live broadcast (`is_live=False`), captures
    peak viewer count, clears in-memory live room/frames, marks live alerts read,
    and optionally places the report into `replay_status='PROCESSING'` while the
    recorded MP4 is being finalized and uploaded.
    Safe and idempotent on duplicate end-live requests.
    """
    rep_id = str(report.id)
    now_dt = timezone.now()
    active_viewers = len(LIVE_ROOM_VIEWERS.get(rep_id, {}))
    peak = max(getattr(report, 'peak_viewers', 0) or 0, active_viewers)

    update_fields = {
        'is_live': False,
        'live_ended_at': now_dt,
        'peak_viewers': peak,
    }
    if expecting_replay and getattr(report, 'replay_status', 'NONE') != 'SAVED':
        update_fields['replay_status'] = 'PROCESSING'
        update_fields['replay_error'] = None

    updated_rows = Report.objects.filter(id=report.id, is_live=True).update(**update_fields)
    transitioned = updated_rows > 0

    report.is_live = False
    report.live_ended_at = report.live_ended_at or now_dt
    report.peak_viewers = peak
    if expecting_replay and report.replay_status != 'SAVED':
        report.replay_status = 'PROCESSING'
        report.replay_error = None
        if not transitioned:
            Report.objects.filter(id=report.id).exclude(replay_status='SAVED').update(
                replay_status='PROCESSING',
                replay_error=None,
            )

    LIVE_ROOM_FRAMES.pop(rep_id, None)
    LIVE_ROOM_VIEWERS.pop(rep_id, None)
    _LAST_LIVE_HEARTBEAT_DB_TOUCH.pop(rep_id, None)

    try:
        from core.models import Notification
        Notification.objects.filter(
            report=report,
            is_read=False,
            title__icontains='LIVE',
        ).update(is_read=True)
    except Exception:
        pass

    if transitioned:
        log_audit_event(
            actor.id,
            'LIVE_BROADCAST_ENDED',
            rep_id,
            {
                'endedBy': str(actor.id),
                'role': actor.role,
                'expectingReplay': bool(expecting_replay),
                'peakViewers': peak,
            },
        )
    return transitioned


def _notify_replay_saved(report, actor):
    """Sends a single idempotent notification ONLY after a replay MP4 is verified in persistent storage."""
    if report.replay_status != 'SAVED' or not report.video_url:
        return
    try:
        broadcaster_name = _resolve_real_user_name(report.reporter)
        loc = getattr(report, 'location', None)
        area_label = (loc.public_area if loc and loc.public_area else None) or 'Nigeria Community'
        staff_recipients = User.objects.filter(
            role__in=['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN']
        ).exclude(id=report.reporter_id)
        resident_recipients = User.objects.filter(role='RESIDENT').exclude(id=report.reporter_id)
        notify_users(
            staff_recipients,
            'NEW_REPORT',
            f"Live Ended & Saved: {broadcaster_name} ({area_label})",
            f"{broadcaster_name} ended their live broadcast '{report.title}'. Watch the saved replay.",
            report=report,
            actor=actor,
        )
        notify_users(
            resident_recipients,
            'NEW_REPORT',
            f"Live Ended: {broadcaster_name}",
            f"{broadcaster_name} ended their live broadcast '{report.title}'. Watch the replay on the feed.",
            report=report,
            actor=actor,
        )
    except Exception:
        pass


class LiveEndView(APIView):
    """
    Immediately ends an active live broadcast (`is_live=False`), removes it from
    all active LIVE feeds/badges, preserves comments/reactions/peak viewers, and
    sets `replayStatus='PROCESSING'` if a recording upload is about to follow.
    Idempotent on duplicate requests.
    """
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Live broadcast not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_owner = bool(report.reporter_id and str(report.reporter_id) == str(user.id))
        is_admin = user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(user, 'is_superuser', False))
        if not (is_owner or is_admin):
            return Response(
                {'error': 'Only the broadcaster or an Administrator can end this live session.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        expecting_replay = bool(request.data.get('expectingReplay', False))
        duration_seconds = request.data.get('durationSeconds')
        if duration_seconds is not None:
            try:
                report.video_duration_seconds = max(0, int(duration_seconds))
                report.save(update_fields=['video_duration_seconds'])
            except (TypeError, ValueError):
                pass

        transitioned = _end_live_broadcast_atomically(
            report,
            actor=user,
            expecting_replay=expecting_replay,
        )

        # If ended explicitly without a replay upload expected and no video saved yet
        if not expecting_replay and report.replay_status in ('RECORDING', 'NONE') and not report.video_url:
            report.replay_status = 'FAILED'
            report.replay_error = 'No replay video was recorded for this broadcast.'
            report.save(update_fields=['replay_status', 'replay_error'])

        report.refresh_from_db()
        return Response({
            'message': 'Live broadcast ended' if transitioned else 'Live broadcast already ended',
            'alreadyEnded': not transitioned,
            'replayStatus': report.replay_status,
            'report': serialize_report(report, is_detail=True, request=request),
        })


class ReportReplayUploadView(APIView):
    """
    Multipart binary upload endpoint for completed live broadcast recordings.
    Streams binary MP4/WebM segment(s) directly into persistent object storage
    (Supabase Storage / Cloudinary), verifies reachability via HTTP HEAD, and
    ONLY marks `replayStatus='SAVED'` after verified storage confirmation.
    """
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Live broadcast not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_owner = bool(report.reporter_id and str(report.reporter_id) == str(user.id))
        is_admin = user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(user, 'is_superuser', False))
        if not (is_owner or is_admin):
            return Response(
                {'error': 'Only the broadcaster or an Administrator can upload this replay.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Ensure live state is immediately closed and marked PROCESSING while uploading
        _end_live_broadcast_atomically(report, actor=user, expecting_replay=True)

        # Enforce strictly ONE verified replay per completed broadcast (idempotent on client retries)
        if (
            report.replay_status == 'SAVED'
            and report.video_url
            and getattr(report, 'video_storage_key', None)
            and not request.data.get('forceReplace')
        ):
            refreshed = _lightweight_reports_queryset().filter(id=report.id).first() or report
            return Response({
                'message': 'Live replay already uploaded and verified in persistent storage',
                'alreadySaved': True,
                'replayStatus': 'SAVED',
                'report': serialize_report(refreshed, is_detail=True, request=request),
            }, status=status.HTTP_200_OK)

        uploaded_video_files = []
        uploaded_posters = []
        if hasattr(request, 'FILES') and request.FILES:
            for key in ('video', 'file', 'segments', 'segments[]'):
                for up_file in request.FILES.getlist(key):
                    uploaded_video_files.append(up_file)
            if not uploaded_video_files:
                for key in request.FILES:
                    for up_file in request.FILES.getlist(key):
                        ctype = getattr(up_file, 'content_type', '') or ''
                        fname = (getattr(up_file, 'name', '') or '').lower()
                        if ctype.startswith('image/') or fname.endswith(('.jpg', '.jpeg', '.png', '.webp')):
                            b64_img = base64.b64encode(up_file.read()).decode('ascii')
                            uploaded_posters.append(f"data:{ctype or 'image/jpeg'};base64,{b64_img}")
                        else:
                            uploaded_video_files.append(up_file)
            for poster_file in request.FILES.getlist('poster'):
                ctype = getattr(poster_file, 'content_type', '') or 'image/jpeg'
                b64_img = base64.b64encode(poster_file.read()).decode('ascii')
                uploaded_posters.append(f"data:{ctype};base64,{b64_img}")

        raw_video_url = request.data.get('videoUrl')
        video_segments = request.data.get('videoSegments')
        duration_seconds = request.data.get('durationSeconds')
        title = request.data.get('title')
        description = request.data.get('description')

        if title and isinstance(title, str) and title.strip():
            report.title = title.strip()
        if description and isinstance(description, str) and description.strip():
            report.description = description.strip()

        if not uploaded_video_files and not raw_video_url and not video_segments:
            report.replay_status = 'FAILED'
            report.replay_error = 'No recorded video file was received.'
            report.save(update_fields=['is_live', 'title', 'description', 'replay_status', 'replay_error'])
            return Response(
                {
                    'error': 'No recorded video file was received.',
                    'replayStatus': 'FAILED',
                    'report': serialize_report(report, is_detail=True, request=request),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            final_images = _store_verified_replay_on_report(
                report,
                uploaded_files=uploaded_video_files,
                raw_video_url=raw_video_url,
                video_segments=video_segments if isinstance(video_segments, list) else None,
                existing_images=uploaded_posters,
                duration_seconds=duration_seconds,
            )
            if report.replay_status != 'SAVED' or not report.video_url:
                raise VideoStorageError('Replay video could not be verified in persistent storage.')

            report.save()

            for img_url in final_images:
                if img_url and isinstance(img_url, str) and not ReportImage.objects.filter(report=report, url=img_url).exists():
                    ReportImage.objects.create(report=report, url=img_url)

            log_audit_event(
                user.id,
                'LIVE_REPLAY_SAVED',
                str(report.id),
                {
                    'provider': report.video_storage_provider,
                    'storageKey': report.video_storage_key,
                    'sizeBytes': report.video_size_bytes,
                    'durationSeconds': report.video_duration_seconds,
                },
            )
            _notify_replay_saved(report, user)

            return Response({
                'message': 'Live replay uploaded and verified in persistent storage',
                'replayStatus': 'SAVED',
                'report': serialize_report(report, is_detail=True, request=request),
            }, status=status.HTTP_200_OK)
        except VideoStorageError as exc:
            report.replay_status = 'FAILED'
            report.replay_error = str(exc)
            report.save(update_fields=['is_live', 'title', 'description', 'replay_status', 'replay_error'])
            err_lower = str(exc).lower()
            http_status = (
                status.HTTP_503_SERVICE_UNAVAILABLE
                if (
                    'not configured' in err_lower
                    or 'failed to upload' in err_lower
                    or 'verification failed' in err_lower
                    or 'temporarily unavailable' in err_lower
                    or 'quota' in err_lower
                )
                else status.HTTP_400_BAD_REQUEST
            )
            return Response(
                {
                    'error': str(exc),
                    'replayStatus': 'FAILED',
                    'report': serialize_report(report, is_detail=True, request=request),
                },
                status=http_status,
            )


class LiveMediaPatchView(APIView):
    """
    Backward-compatible live media & metadata update endpoint used by installed
    clients and summary metadata saves. Routes any video upload through the same
    verified persistent object-storage pipeline as ReportReplayUploadView.
    """
    permission_classes = [IsAuthenticatedCustom]

    def patch(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Live broadcast not found'}, status=status.HTTP_404_NOT_FOUND)

        # Enforce broadcaster ownership or Admin clearance (Staff cannot moderate others' live sessions)
        user = request.user
        is_owner = bool(report.reporter_id and str(report.reporter_id) == str(user.id))
        is_admin = user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(user, 'is_superuser', False))
        if not (is_owner or is_admin):
            return Response(
                {'error': 'Only the broadcaster or an Administrator can manage this live session.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        video_url = request.data.get('videoUrl')
        video_segments = request.data.get('videoSegments')
        images = request.data.get('images')
        title = request.data.get('title')
        description = request.data.get('description')
        is_live_param = request.data.get('isLive')
        duration_seconds = request.data.get('durationSeconds')

        uploaded_video_files = []
        if hasattr(request, 'FILES') and request.FILES:
            for key in request.FILES:
                for up_file in request.FILES.getlist(key):
                    uploaded_video_files.append(up_file)

        if title and isinstance(title, str) and title.strip():
            report.title = title.strip()
        if description and isinstance(description, str) and description.strip():
            report.description = description.strip()

        has_incoming_video = bool(
            uploaded_video_files
            or (isinstance(video_url, str) and video_url.strip())
            or (isinstance(video_segments, list) and any(isinstance(s, str) and s.strip() for s in video_segments))
        )

        if is_live_param is not None:
            next_is_live = bool(is_live_param)
            if not next_is_live:
                _end_live_broadcast_atomically(
                    report,
                    actor=user,
                    expecting_replay=has_incoming_video,
                )
            else:
                report.is_live = True
                if report.replay_status == 'NONE':
                    report.replay_status = 'RECORDING'

        final_images = list(images) if isinstance(images, list) else []
        if has_incoming_video:
            try:
                final_images = _store_verified_replay_on_report(
                    report,
                    uploaded_files=uploaded_video_files,
                    raw_video_url=video_url,
                    video_segments=video_segments if isinstance(video_segments, list) else None,
                    existing_images=final_images,
                    duration_seconds=duration_seconds,
                )
            except VideoStorageError as exc:
                report.replay_status = 'FAILED'
                report.replay_error = str(exc)
                report.save()
                return Response(
                    {
                        'error': str(exc),
                        'replayStatus': 'FAILED',
                        'report': serialize_report(report, is_detail=True, request=request),
                    },
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                    if (
                        'not configured' in str(exc).lower()
                        or 'temporarily unavailable' in str(exc).lower()
                        or 'quota' in str(exc).lower()
                    )
                    else status.HTTP_400_BAD_REQUEST,
                )

        report.save()

        if report.replay_status == 'SAVED' and report.video_url and not report.is_live:
            _notify_replay_saved(report, user)

        if isinstance(final_images, list):
            for img_url in final_images:
                if img_url and isinstance(img_url, str) and not ReportImage.objects.filter(report=report, url=img_url).exists():
                    ReportImage.objects.create(report=report, url=img_url)

        return Response({
            'message': 'Live broadcast media updated and saved',
            'replayStatus': report.replay_status,
            'report': serialize_report(report, is_detail=True, request=request),
        })

class ReportCommentsView(APIView):
    def get_permissions(self):
        if self.request.method == 'POST':
            return [IsAuthenticatedCustom()]
        return [AllowAny()]

    def get(self, request, id):
        try:
            valid_uuid = uuid.UUID(str(id).strip())
        except Exception:
            return Response({'comments': []})
        if not Report.objects.filter(id=valid_uuid).exists():
            return Response({'comments': []})
        auth_user = get_optional_auth_user(request)
        is_staff_viewer = _is_staff_or_admin_user(auth_user)
        comments_qs = _lightweight_comments_queryset().filter(report_id=valid_uuid).order_by('created_at')
        comments = [
            serialize_comment_obj(
                c,
                valid_uuid,
                request=request,
                auth_user=auth_user,
                is_staff_viewer=is_staff_viewer,
            )
            for c in comments_qs
        ]
        return Response({'comments': comments, 'commentsCount': len(comments)})

    def post(self, request, id):
        content = request.data.get('content')
        user_name = request.data.get('userName')

        if not content or not isinstance(content, str) or not content.strip():
            return Response({'error': 'Comment text is required'}, status=status.HTTP_400_BAD_REQUEST)

        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        auth_user = request.user
        is_staff_viewer = _is_staff_or_admin_user(auth_user)
        resolved_name = _resolve_real_user_name(auth_user, user_name)
        raw_user_avatar = (
            getattr(auth_user, 'avatar_summary', None)
            if hasattr(auth_user, 'avatar_summary')
            else auth_user.avatar
        )
        # Never duplicate base64 avatar blobs onto every comment row (resolved via /api/users/<id>/avatar/)
        resolved_avatar = (
            None
            if isinstance(raw_user_avatar, str) and (
                raw_user_avatar.strip().startswith('data:image/')
                or raw_user_avatar.strip().startswith('__DB_AVATAR__:')
            )
            else raw_user_avatar
        )

        comment = ReportComment.objects.create(
            report=report,
            user=auth_user,
            user_name=resolved_name,
            user_avatar=resolved_avatar,
            content=content.strip()
        )

        # Notify reporter if someone else comments
        if report.reporter and auth_user.id != report.reporter_id:
            notify_users(
                [report.reporter],
                'COMMENT',
                f"{resolved_name} commented on your post",
                f"\"{content.strip()[:140]}\" — on '{report.title}'",
                report=report,
                actor=auth_user
            )

        all_comments = _lightweight_comments_queryset().filter(report=report).order_by('created_at')
        comments_list = [
            serialize_comment_obj(
                c,
                report.id,
                request=request,
                auth_user=auth_user,
                is_staff_viewer=is_staff_viewer,
            )
            for c in all_comments
        ]
        comment_data = serialize_comment_obj(
            comment,
            report.id,
            request=request,
            auth_user=auth_user,
            is_staff_viewer=is_staff_viewer,
        )

        return Response({
            'message': 'Comment posted',
            'comment': comment_data,
            'comments': comments_list,
            'commentsCount': len(comments_list)
        }, status=status.HTTP_201_CREATED)

class ReportCommentDeleteView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def _serialized_comments(self, report_id, request, user):
        is_staff_viewer = _is_staff_or_admin_user(user)
        all_comments = _lightweight_comments_queryset().filter(report_id=report_id).order_by('created_at')
        return [
            serialize_comment_obj(
                c,
                report_id,
                request=request,
                auth_user=user,
                is_staff_viewer=is_staff_viewer,
            )
            for c in all_comments
        ]

    def patch(self, request, id, comment_id):
        comment = ReportComment.objects.filter(id=comment_id, report_id=id).first()
        if not comment:
            return Response({'error': 'Comment not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_comment_owner = bool(comment.user_id and str(comment.user_id) == str(user.id))
        if not is_comment_owner:
            return Response(
                {'error': 'Only the comment author can edit this comment.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        content = (request.data.get('content') or '').strip()
        if not content:
            return Response({'error': 'Comment content is required'}, status=status.HTTP_400_BAD_REQUEST)

        comment.content = content
        comment.save(update_fields=['content'])

        comments_list = self._serialized_comments(id, request, user)
        updated_comment = next((c for c in comments_list if c['id'] == str(comment.id)), None)
        return Response({
            'message': 'Comment updated successfully',
            'comment': updated_comment,
            'comments': comments_list,
            'commentsCount': len(comments_list),
        })

    def put(self, request, id, comment_id):
        return self.patch(request, id, comment_id)

    def delete(self, request, id, comment_id):
        comment = ReportComment.objects.filter(id=comment_id, report_id=id).first()
        if not comment:
            return Response({'error': 'Comment not found'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        is_comment_owner = bool(comment.user_id and str(comment.user_id) == str(user.id))
        is_admin = user.role in ['ADMIN', 'SUPERADMIN'] or bool(getattr(user, 'is_superuser', False))
        if not (is_comment_owner or is_admin):
            return Response({'error': 'Only the comment author or an Administrator can delete this comment.'}, status=status.HTTP_403_FORBIDDEN)

        comment.delete()

        comments_list = self._serialized_comments(id, request, user)
        return Response({
            'message': 'Comment deleted successfully',
            'comments': comments_list,
            'commentsCount': len(comments_list)
        })

class ReportReactView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        raw_reaction = str(request.data.get('reactionType') or 'LOVE').strip()
        reaction_type = raw_reaction[:50] if raw_reaction else 'LOVE'

        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        user_obj = request.user

        existing_same = ReportReaction.objects.filter(
            report=report,
            user=user_obj,
            reaction_type=reaction_type
        ).first()
        if existing_same:
            ReportReaction.objects.filter(report=report, user=user_obj).delete()
            AuditLog.objects.filter(
                user_id=user_obj.id,
                target_id=str(report.id),
                action='REPORT_SUPPORTED'
            ).delete()
            active = False
            user_reaction = None
        else:
            ReportReaction.objects.filter(report=report, user=user_obj).delete()
            ReportReaction.objects.create(report=report, user=user_obj, reaction_type=reaction_type)
            if not AuditLog.objects.filter(user_id=user_obj.id, target_id=str(report.id), action='REPORT_SUPPORTED').exists():
                log_audit_event(user_obj.id, 'REPORT_SUPPORTED', str(report.id), {'userId': str(user_obj.id), 'reactionType': reaction_type})
            active = True
            user_reaction = reaction_type

            if report.reporter and user_obj.id != report.reporter_id:
                actor_name = _resolve_real_user_name(user_obj)
                is_like = reaction_type.upper() in ('LOVE', 'LIKE', 'SUPPORT', 'ENDORSE')
                notif_title = (
                    f"{actor_name} liked your post"
                    if is_like
                    else f"{actor_name} reacted to your post"
                )
                notif_msg = (
                    f"{actor_name} liked '{report.title}'."
                    if is_like
                    else f"{actor_name} reacted ({reaction_type.title()}) to '{report.title}'."
                )
                notify_users(
                    [report.reporter],
                    'REACTION',
                    notif_title,
                    notif_msg,
                    report=report,
                    actor=user_obj
                )

        reactions_map = {}
        total = 0
        for r in report.reactions.values('reaction_type').annotate(count=Count('id')):
            reactions_map[r['reaction_type']] = r['count']
            total += r['count']

        audit_supports = AuditLog.objects.filter(target_id=str(report.id), action='REPORT_SUPPORTED').count()
        support_count = max(audit_supports, reactions_map.get('LOVE', 0), total)

        return Response({
            'active': active,
            'reactionType': reaction_type,
            'userReaction': user_reaction,
            'reactions': reactions_map,
            'reactionsCount': total,
            'totalReactions': total,
            'supportCount': support_count,
            'supported': active,
        })

    def delete(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        auth_user = request.user
        ReportReaction.objects.filter(report=report, user=auth_user).delete()
        AuditLog.objects.filter(user_id=auth_user.id, target_id=str(report.id), action='REPORT_SUPPORTED').delete()

        reactions_map = {}
        total = 0
        for r in report.reactions.values('reaction_type').annotate(count=Count('id')):
            reactions_map[r['reaction_type']] = r['count']
            total += r['count']

        audit_supports = AuditLog.objects.filter(target_id=str(report.id), action='REPORT_SUPPORTED').count()
        support_count = max(audit_supports, reactions_map.get('LOVE', 0), total)

        return Response({
            'active': False,
            'userReaction': None,
            'reactions': reactions_map,
            'reactionsCount': total,
            'totalReactions': total,
            'supportCount': support_count,
            'supported': False,
        })

class ReportStatusUpdateView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def patch(self, request, id):
        new_status = request.data.get('status')
        new_severity = request.data.get('severity')
        note = request.data.get('note')

        report = Report.objects.filter(id=id).first()
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        valid_statuses = [c[0] for c in Report.STATUS_CHOICES]
        valid_severities = [c[0] for c in Report.SEVERITY_CHOICES]

        if new_status and new_status not in valid_statuses:
            return Response({'error': f"Invalid status. Valid values: {', '.join(valid_statuses)}"}, status=status.HTTP_400_BAD_REQUEST)
        if new_severity and new_severity not in valid_severities:
            return Response({'error': f"Invalid priority. Valid values: {', '.join(valid_severities)}"}, status=status.HTTP_400_BAD_REQUEST)
        if not new_status and not new_severity:
            return Response({'error': 'Provide status or severity to update.'}, status=status.HTTP_400_BAD_REQUEST)

        if new_status:
            report.status = new_status
        if new_severity:
            report.severity = new_severity
        report.save()

        if new_status:
            ReportStatusHistory.objects.create(
                report=report,
                status=new_status,
                changed_by=request.user,
                note=note.strip() if note else None
            )
            log_audit_event(request.user.id, 'STATUS_UPDATED', str(report.id), {'newStatus': new_status, 'note': note})
            notify_users(
                [report.reporter],
                'STATUS_UPDATE',
                f"Status Update: {new_status.replace('_', ' ').title()}",
                f"Your report '{report.title}' was updated to {new_status.replace('_', ' ').title()}.{f' Note: {note}' if note else ''}",
                report=report,
                actor=request.user
            )
        elif new_severity:
            log_audit_event(request.user.id, 'PRIORITY_UPDATED', str(report.id), {'newPriority': new_severity})

        return Response({
            'message': 'Report updated successfully',
            'report': serialize_report(report, is_detail=True, request=request)
        })

    def post(self, request, id):
        return self.patch(request, id)

    def put(self, request, id):
        return self.patch(request, id)


class ReportVerifyFixView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        report = Report.objects.filter(id=id).first()
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        is_fixed = bool(request.data.get('fixed'))
        note = (request.data.get('note') or '').strip()

        if is_fixed:
            ReportStatusHistory.objects.create(
                report=report,
                status=report.status,
                changed_by=request.user,
                note=f"Resident confirmed issue is fixed.{f' {note}' if note else ''}"
            )
            log_audit_event(request.user.id, 'FIX_VERIFIED_YES', str(report.id), {'note': note})
            return Response({
                'message': 'Thank you for confirming the issue is fixed.',
                'report': serialize_report(report, is_detail=True, request=request)
            })
        else:
            report.status = 'REOPENED'
            report.save()
            ReportStatusHistory.objects.create(
                report=report,
                status='REOPENED',
                changed_by=request.user,
                note=f"Resident reported issue still needs attention.{f' {note}' if note else ''}"
            )
            log_audit_event(request.user.id, 'REPORT_REOPENED', str(report.id), {'note': note})
            staff_users = list(User.objects.filter(role__in=['STAFF', 'SUPERVISOR', 'ADMIN', 'SUPERADMIN']))
            notify_users(
                staff_users,
                'REPORT_REOPENED',
                'Report Reopened by Resident',
                f"'{report.title}' was reopened because the resident reported it still needs attention.",
                report=report,
                actor=request.user
            )
            return Response({
                'message': 'Report has been reopened for staff review.',
                'report': serialize_report(report, is_detail=True, request=request)
            })


class ReportAssignView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def patch(self, request, id):
        assigned_staff_id = request.data.get('assignedStaffId')
        department_id = request.data.get('departmentId')

        report = Report.objects.filter(id=id).first()
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        if assigned_staff_id is not None:
            # Check if StaffProfile id or User id
            staff_prof = StaffProfile.objects.filter(id=assigned_staff_id).first()
            if not staff_prof:
                staff_prof = StaffProfile.objects.filter(user_id=assigned_staff_id).first()
            report.assigned_staff = staff_prof

        if department_id is not None:
            dept = Department.objects.filter(id=department_id).first()
            report.department = dept

        report.save()

        log_audit_event(
            request.user.id,
            'REPORT_ASSIGNED',
            str(report.id),
            {'assignedStaffId': assigned_staff_id, 'departmentId': department_id}
        )

        # Notify assigned staff member
        if assigned_staff_id and report.assigned_staff and report.assigned_staff.user:
            notify_users(
                [report.assigned_staff.user],
                'ASSIGNED',
                f"Ticket Assignment: {report.title}",
                f"You have been assigned to handle report #{str(report.id)[:8]}.",
                report=report,
                actor=request.user
            )

        return Response({
            'message': 'Report assignment updated',
            'report': serialize_report(report, is_detail=True, request=request)
        })

    def put(self, request, id):
        return self.patch(request, id)

    def post(self, request, id):
        return self.patch(request, id)

class ReportNotesView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request, id):
        notes_qs = InternalNote.objects.filter(report_id=id).order_by('created_at')
        notes = [
            {
                'id': str(n.id),
                'content': n.content,
                'authorId': str(n.author_id),
                'authorName': n.author.name if n.author else None,
                'authorRole': n.author.role if n.author else None,
                'createdAt': n.created_at.isoformat() if n.created_at else None,
                'reportId': str(id)
            }
            for n in notes_qs
        ]
        return Response({'notes': notes})

    def post(self, request, id):
        content = request.data.get('content')
        if not content or not isinstance(content, str) or not content.strip():
            return Response({'error': 'Content is required'}, status=status.HTTP_400_BAD_REQUEST)

        report = Report.objects.filter(id=id).first()
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        note = InternalNote.objects.create(
            report=report,
            author=request.user,
            content=content.strip()
        )

        log_audit_event(request.user.id, 'INTERNAL_NOTE_ADDED', str(id), {'noteId': str(note.id)})

        notes_qs = InternalNote.objects.filter(report=report).order_by('created_at')
        notes = [
            {
                'id': str(n.id),
                'content': n.content,
                'authorId': str(n.author_id),
                'authorName': n.author.name if n.author else None,
                'authorRole': n.author.role if n.author else None,
                'createdAt': n.created_at.isoformat() if n.created_at else None,
                'reportId': str(id)
            }
            for n in notes_qs
        ]

        return Response({
            'message': 'Internal note added',
            'noteId': str(note.id),
            'notes': notes
        }, status=status.HTTP_201_CREATED)

class ReportPublicResponseView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def post(self, request, id):
        content = request.data.get('content')
        if not content or not isinstance(content, str) or not content.strip():
            return Response({'error': 'Response content is required'}, status=status.HTTP_400_BAD_REQUEST)

        report = Report.objects.filter(id=id).first()
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        resp = PublicResponse.objects.create(
            report=report,
            author=request.user,
            content=content.strip()
        )

        log_audit_event(request.user.id, 'PUBLIC_RESPONSE_ADDED', str(id), {'respId': str(resp.id)})

        # Notify reporter of official response
        notify_users(
            [report.reporter],
            'PUBLIC_RESPONSE',
            f"Official Response: {report.title}",
            f"{request.user.name or 'Agency Officer'}: {content.strip()[:140]}",
            report=report,
            actor=request.user
        )

        updated = serialize_report(report, is_detail=True, request=request)
        return Response({
            'message': 'Public response published',
            'respId': str(resp.id),
            'publicResponses': updated.get('publicResponses', [])
        }, status=status.HTTP_201_CREATED)

class ReportSupportView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        existing = AuditLog.objects.filter(
            user_id=request.user.id,
            target_id=str(report.id),
            action='REPORT_SUPPORTED'
        )
        if not existing.exists():
            log_audit_event(request.user.id, 'REPORT_SUPPORTED', str(report.id), {'userId': str(request.user.id)})

        if not ReportReaction.objects.filter(report=report, user=request.user).exists():
            ReportReaction.objects.create(report=report, user=request.user, reaction_type='LOVE')
            if report.reporter and request.user.id != report.reporter_id:
                actor_name = _resolve_real_user_name(request.user)
                notify_users(
                    [report.reporter],
                    'REACTION',
                    f"{actor_name} liked your post",
                    f"{actor_name} supported '{report.title}'.",
                    report=report,
                    actor=request.user
                )

        reactions_map = {}
        total_rx = 0
        for r in report.reactions.values('reaction_type').annotate(count=Count('id')):
            reactions_map[r['reaction_type']] = r['count']
            total_rx += r['count']

        audit_supports = AuditLog.objects.filter(target_id=str(report.id), action='REPORT_SUPPORTED').count()
        support_count = max(audit_supports, reactions_map.get('LOVE', 0), total_rx)

        return Response({
            'message': 'Community support recorded',
            'reportId': str(report.id),
            'supported': True,
            'supportCount': support_count,
            'reactions': reactions_map,
            'reactionsCount': total_rx,
            'userReaction': 'LOVE',
        })

class ReportMergeView(APIView):
    permission_classes = [IsAdminUserRole]

    def post(self, request, id):
        target_id = request.data.get('targetReportId')
        if not target_id:
            return Response({'error': 'targetReportId is required'}, status=status.HTTP_400_BAD_REQUEST)

        source = Report.objects.filter(id=id).first()
        target = Report.objects.filter(id=target_id).first()
        if not source or not target:
            return Response({'error': 'Source or Target report not found'}, status=status.HTTP_404_NOT_FOUND)

        source.status = 'CLOSED'
        source.save()

        ReportStatusHistory.objects.create(
            report=source,
            status='CLOSED',
            changed_by=request.user,
            note=f"Consolidated as duplicate into Primary Incident #{str(target.id)[:8]}"
        )

        log_audit_event(request.user.id, 'REPORT_MERGED', str(id), {'targetReportId': str(target.id)})

        return Response({
            'message': f"Report #{str(id)[:8]} consolidated into #{str(target.id)[:8]}",
            'sourceReportId': str(id),
            'targetReportId': str(target.id)
        })

class ReverseGeocodeView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        lat = request.query_params.get('lat') or request.query_params.get('latitude')
        lng = request.query_params.get('lng') or request.query_params.get('longitude')
        if lat is None or lng is None:
            return Response({'error': 'lat and lng query parameters are required'}, status=status.HTTP_400_BAD_REQUEST)
        location_name = reverse_geocode_coords(lat, lng)
        return Response({'locationName': location_name})


class ReportFlagView(APIView):
    permission_classes = [IsAuthenticatedCustom]

    def post(self, request, id):
        report = safe_get_by_uuid(Report, id)
        if not report:
            return Response({'error': 'Report not found'}, status=status.HTTP_404_NOT_FOUND)

        raw_cat = str(request.data.get('category') or 'OTHER').strip().upper()
        valid_categories = {'HATE_SPEECH', 'FRAUD', 'HARASSMENT', 'SPAM', 'OTHER'}
        category = raw_cat if raw_cat in valid_categories else 'OTHER'
        reason = str(request.data.get('reason') or '').strip() or f'Reported for {category.replace("_", " ").title()}'
        comment_id = request.data.get('commentId')

        comment_obj = None
        if comment_id:
            comment_obj = ReportComment.objects.filter(id=comment_id, report=report).first()
            if not comment_obj:
                return Response({'error': 'Comment not found on this report'}, status=status.HTTP_404_NOT_FOUND)

        target_user = comment_obj.user if comment_obj else report.reporter
        flag = ModerationFlag.objects.create(
            report=report,
            comment=comment_obj,
            reported_by=request.user,
            target_user=target_user,
            category=category,
            reason=reason,
            status='OPEN',
        )

        # Notify Administrators ONLY (never Staff/Agency) about moderation flags
        admin_recipients = User.objects.filter(role__in=['ADMIN', 'SUPERADMIN']).exclude(id=request.user.id)
        if admin_recipients.exists():
            item_label = 'comment' if comment_obj else 'post'
            notify_users(
                admin_recipients,
                'MODERATION_FLAG',
                f"Moderation Alert: {category.replace('_', ' ').title()} Reported",
                f"{_resolve_real_user_name(request.user)} reported a {item_label} on '{report.title}' ({category}): {reason[:160]}",
                report=report,
                actor=request.user,
            )

        log_audit_event(
            request.user.id,
            'REPORT_FLAGGED',
            str(report.id),
            {
                'flagId': str(flag.id),
                'category': category,
                'reason': reason,
                'commentId': str(comment_obj.id) if comment_obj else None,
            },
        )
        return Response(
            {
                'message': 'Submitted to Admin moderation queue for review',
                'reportId': str(report.id),
                'flagId': str(flag.id),
                'category': category,
            },
            status=status.HTTP_201_CREATED,
        )


class ModerationFlagsAdminView(APIView):
    """Admin-only moderation queue for reviewing user-reported hate speech, fraud, and abuse."""
    permission_classes = [IsAdminUserRole]

    def get(self, request):
        status_filter = str(request.query_params.get('status') or '').strip().upper()
        qs = ModerationFlag.objects.select_related(
            'report', 'comment', 'reported_by', 'target_user', 'reviewed_by'
        ).order_by('-created_at')
        if status_filter in ('OPEN', 'RESOLVED', 'DISMISSED'):
            qs = qs.filter(status=status_filter)

        items = []
        for f in qs[:100]:
            items.append({
                'id': str(f.id),
                'reportId': str(f.report_id),
                'reportTitle': f.report.title if f.report else '',
                'commentId': str(f.comment_id) if f.comment_id else None,
                'commentContent': f.comment.content if f.comment else None,
                'category': f.category,
                'reason': f.reason,
                'status': f.status,
                'reportedById': str(f.reported_by_id),
                'reportedByName': _resolve_real_user_name(f.reported_by) if f.reported_by else 'Resident',
                'reportedByEmail': f.reported_by.email if f.reported_by else None,
                'targetUserId': str(f.target_user_id) if f.target_user_id else None,
                'targetUserName': _resolve_real_user_name(f.target_user) if f.target_user else None,
                'targetUserEmail': f.target_user.email if f.target_user else None,
                'reviewNote': f.review_note,
                'reviewedByName': _resolve_real_user_name(f.reviewed_by) if f.reviewed_by else None,
                'createdAt': f.created_at.isoformat() if f.created_at else None,
                'reviewedAt': f.reviewed_at.isoformat() if f.reviewed_at else None,
            })

        return Response({'flags': items, 'total': len(items)})

    def patch(self, request, flag_id):
        flag = ModerationFlag.objects.filter(id=flag_id).first()
        if not flag:
            return Response({'error': 'Moderation flag not found'}, status=status.HTTP_404_NOT_FOUND)

        next_status = str(request.data.get('status') or 'RESOLVED').strip().upper()
        if next_status not in ('OPEN', 'RESOLVED', 'DISMISSED'):
            return Response({'error': 'Invalid status'}, status=status.HTTP_400_BAD_REQUEST)

        flag.status = next_status
        flag.reviewed_by = request.user
        flag.review_note = str(request.data.get('reviewNote') or '').strip() or flag.review_note
        flag.reviewed_at = timezone.now()
        flag.save(update_fields=['status', 'reviewed_by', 'review_note', 'reviewed_at'])

        log_audit_event(
            request.user.id,
            'MODERATION_FLAG_UPDATED',
            str(flag.id),
            {'status': next_status, 'reportId': str(flag.report_id)},
        )
        return Response({'message': f'Moderation flag marked as {next_status}', 'status': flag.status})
