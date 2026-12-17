"""
Persistent video object-storage adapter for Fix9ja live broadcast replays.

Supports:
1. Supabase Storage (recommended default — matches Fix9ja's Supabase PostgreSQL stack,
   native HTTP 206 byte-range seeking via CDN, zero extra Python SDK dependencies).
2. Cloudinary (optional fallback if CLOUDINARY_* credentials are configured instead).
3. Local development disk storage ONLY when IS_PRODUCTION is False (local dev / tests).

In production (`IS_PRODUCTION=True`), this module NEVER falls back to Render's
ephemeral filesystem and NEVER marks an unverified video as saved.
"""

from dataclasses import dataclass
import hashlib
import logging
import os
import time
import urllib.parse
import requests
from django.conf import settings

logger = logging.getLogger(__name__)


class VideoStorageError(Exception):
    """Raised when persistent video upload or verification fails."""


@dataclass(frozen=True)
class StoredVideoResult:
    provider: str
    storage_key: str
    public_url: str
    size_bytes: int
    content_type: str
    verified: bool
    duration_seconds: int | None = None
    video_format: str | None = None
    resource_type: str | None = None


def _get_supabase_config() -> tuple[str, str, str, bool]:
    base_url = (getattr(settings, 'SUPABASE_URL', '') or os.environ.get('SUPABASE_URL', '')).strip().rstrip('/')
    service_key = (
        getattr(settings, 'SUPABASE_SERVICE_ROLE_KEY', '')
        or os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
    ).strip()
    bucket = (
        getattr(settings, 'SUPABASE_VIDEO_BUCKET', '')
        or os.environ.get('SUPABASE_VIDEO_BUCKET', '')
        or 'fix9ja-replays'
    ).strip()
    is_public = str(
        getattr(settings, 'SUPABASE_STORAGE_PUBLIC', os.environ.get('SUPABASE_STORAGE_PUBLIC', 'true'))
    ).lower() != 'false'
    return base_url, service_key, bucket, is_public


def _get_cloudinary_config() -> tuple[str, str, str, str]:
    cloud_name = (
        getattr(settings, 'CLOUDINARY_CLOUD_NAME', '')
        or os.environ.get('CLOUDINARY_CLOUD_NAME', '')
    ).strip()
    api_key = (
        getattr(settings, 'CLOUDINARY_API_KEY', '')
        or os.environ.get('CLOUDINARY_API_KEY', '')
    ).strip()
    api_secret = (
        getattr(settings, 'CLOUDINARY_API_SECRET', '')
        or os.environ.get('CLOUDINARY_API_SECRET', '')
    ).strip()
    if not (cloud_name and api_key and api_secret):
        cloudinary_url = os.environ.get('CLOUDINARY_URL', '').strip()
        if cloudinary_url.startswith('cloudinary://'):
            try:
                parsed = urllib.parse.urlparse(cloudinary_url)
                cloud_name = cloud_name or (parsed.hostname or '').strip()
                api_key = api_key or urllib.parse.unquote(parsed.username or '').strip()
                api_secret = api_secret or urllib.parse.unquote(parsed.password or '').strip()
            except Exception:
                pass
    folder = (
        getattr(settings, 'CLOUDINARY_VIDEO_FOLDER', '')
        or os.environ.get('CLOUDINARY_VIDEO_FOLDER', '')
        or 'fix9ja/replays'
    ).strip().strip('/')
    return cloud_name, api_key, api_secret, folder



def get_active_storage_provider() -> str | None:
    """Returns 'cloudinary', 'supabase', 'local_dev', or None."""

    cn, ck, cs, _ = _get_cloudinary_config()
    if cn and ck and cs:
        return 'cloudinary'

    sb_url, sb_key, _, _ = _get_supabase_config()
    if sb_url and sb_key:
        return 'supabase'

    if not getattr(settings, 'IS_PRODUCTION', False):
        return 'local_dev'

    return None



def validate_video_bytes(video_bytes: bytes, content_type: str = 'video/mp4') -> str:
    """
    Validates that the uploaded bytes represent a real non-empty video file
    (MP4/ISO-BMFF or WebM/EBML) and returns the normalized MIME type.
    Never accepts empty or HTML/JSON dummy payloads.
    """
    if not video_bytes or len(video_bytes) < 32:
        raise VideoStorageError('Recorded video file is empty or too short to be playable.')

    max_bytes = int(getattr(settings, 'MAX_REPLAY_VIDEO_BYTES', 100 * 1024 * 1024))
    if len(video_bytes) > max_bytes:
        raise VideoStorageError(
            f'Recorded video exceeds maximum allowed size ({max_bytes // (1024 * 1024)} MB).'
        )

    head = video_bytes[:64]
    # WebM / Matroska EBML header
    if head[:4] == b'\x1a\x45\xdf\xa3':
        return 'video/webm'

    # ISO-BMFF / MP4 / MOV container (`ftyp` box normally at offset 4, or within first 32 bytes)
    if b'ftyp' in head[:32] or b'moov' in head[:32] or b'mdat' in head[:32]:
        return 'video/mp4'

    # Reject obvious non-video payloads (HTML, JSON, plain text)
    stripped_start = head.lstrip()[:16].lower()
    if stripped_start.startswith((b'<!doctype', b'<html', b'{', b'[', b'error')):
        raise VideoStorageError('Uploaded payload is not a valid video recording.')

    normalized = (content_type or 'video/mp4').split(';', 1)[0].strip().lower()
    if normalized in ('video/mp4', 'video/webm', 'video/quicktime'):
        return 'video/mp4' if normalized == 'video/quicktime' else normalized

    raise VideoStorageError('Unsupported or invalid video container format. MP4 or WebM is required.')


def verify_remote_video_url(url: str, expected_min_bytes: int = 32, headers: dict | None = None) -> bool:
    """
    Verifies that an uploaded video object is actually reachable and non-empty
    via HTTP HEAD (with Range fallback if HEAD is unsupported).
    """
    if not url or not url.startswith(('http://', 'https://')):
        return False

    req_headers = dict(headers or {})
    try:
        head_resp = requests.head(url, headers=req_headers, timeout=15, allow_redirects=True)
        if head_resp.status_code in (200, 206):
            cl = head_resp.headers.get('Content-Length')
            if cl is None or int(cl) >= expected_min_bytes:
                return True
        if head_resp.status_code in (400, 403, 405):
            # Fallback to 1-byte Range GET if provider restricts HEAD
            range_headers = {**req_headers, 'Range': 'bytes=0-31'}
            get_resp = requests.get(url, headers=range_headers, timeout=15, stream=True)
            try:
                if get_resp.status_code in (200, 206):
                    chunk = next(get_resp.iter_content(chunk_size=64), b'')
                    return len(chunk) > 0
            finally:
                get_resp.close()
    except Exception as exc:
        logger.warning('Remote video verification failed for %s: %s', url, exc)
    return False


def _upload_to_supabase(
    report_id: str,
    video_bytes: bytes,
    content_type: str,
) -> StoredVideoResult:
    sb_url, sb_key, bucket, is_public = _get_supabase_config()
    ext = 'webm' if content_type == 'video/webm' else 'mp4'
    # Deterministic single key per completed broadcast ensures strictly ONE replay object
    # per report in fix9ja-replays and clean Smart CDN caching across devices/restarts.
    storage_key = f'replays/{report_id}/replay.{ext}'

    encoded_key = '/'.join(urllib.parse.quote(part, safe='') for part in storage_key.split('/'))
    upload_url = f'{sb_url}/storage/v1/object/{urllib.parse.quote(bucket, safe="")}/{encoded_key}'

    headers = {
        'Authorization': f'Bearer {sb_key}',
        'apikey': sb_key,
        'Content-Type': content_type,
        'x-upsert': 'true',
        # Exact Supabase Storage REST API header format for Smart CDN edge caching (1 year)
        'Cache-Control': 'max-age=31536000',
    }

    resp = None
    last_exc = None
    for attempt in range(2):
        try:
            resp = requests.post(upload_url, headers=headers, data=video_bytes, timeout=120)
            if resp.status_code in (200, 201) or resp.status_code < 500:
                break
        except requests.RequestException as exc:
            last_exc = exc
        if attempt == 0:
            time.sleep(1.0)

    if resp is None:
        raise VideoStorageError(f'Failed to upload replay to Supabase Storage: {last_exc}') from last_exc

    if resp.status_code not in (200, 201):
        detail = ''
        try:
            payload = resp.json()
            detail = payload.get('message') or payload.get('error') or ''
        except Exception:
            detail = (resp.text or '')[:180]
        if resp.status_code == 402 or 'exceed_egress_quota' in detail.lower():
            raise VideoStorageError(
                'Live replay and video storage are temporarily unavailable while cloud storage quota '
                'is being restored. Please submit a photo or voice report instead.'
            )
        raise VideoStorageError(
            f'Supabase Storage rejected replay upload (HTTP {resp.status_code}): {detail}'.strip()
        )

    if is_public:
        public_url = f'{sb_url}/storage/v1/object/public/{urllib.parse.quote(bucket, safe="")}/{encoded_key}'
        verified = verify_remote_video_url(public_url, expected_min_bytes=min(len(video_bytes), 32))
    else:
        # Private bucket: verify with service key and store authenticated URL/proxy path
        auth_obj_url = f'{sb_url}/storage/v1/object/authenticated/{urllib.parse.quote(bucket, safe="")}/{encoded_key}'
        verified = verify_remote_video_url(
            auth_obj_url,
            expected_min_bytes=min(len(video_bytes), 32),
            headers={'Authorization': f'Bearer {sb_key}', 'apikey': sb_key},
        )
        public_url = f'/api/reports/{report_id}/video/'

    if not verified:
        raise VideoStorageError(
            'Replay upload completed but storage verification failed. Please retry upload.'
        )

    return StoredVideoResult(
        provider='supabase',
        storage_key=storage_key,
        public_url=public_url,
        size_bytes=len(video_bytes),
        content_type=content_type,
        verified=True,
    )


def _upload_to_cloudinary(
    report_id: str,
    video_bytes: bytes,
    content_type: str,
) -> StoredVideoResult:
    cloud_name, api_key, api_secret, folder = _get_cloudinary_config()
    ts = int(time.time())
    public_id = f'live_{report_id}_{ts}'
    ext = 'webm' if content_type == 'video/webm' else 'mp4'

    # Incoming Cloudinary transformation caps resolution at 720p and applies eco
    # compression so stored videos use minimal Cloudinary storage & bandwidth.
    incoming_transformation = os.environ.get(
        'CLOUDINARY_VIDEO_TRANSFORMATION',
        'c_limit,w_1280,h_720,q_auto:eco,vc_auto',
    ).strip()

    sign_params: dict[str, str] = {
        'overwrite': 'true',
        'public_id': public_id,
        'timestamp': str(ts),
    }
    if folder:
        sign_params['folder'] = folder
    if incoming_transformation:
        sign_params['transformation'] = incoming_transformation

    # Signed Cloudinary video upload (SHA-1 signature over sorted params + api_secret)
    sign_str = '&'.join(f'{k}={v}' for k, v in sorted(sign_params.items())) + api_secret
    signature = hashlib.sha1(sign_str.encode('utf-8')).hexdigest()

    upload_url = f'https://api.cloudinary.com/v1_1/{cloud_name}/video/upload'
    form_data = {
        **sign_params,
        'api_key': api_key,
        'signature': signature,
    }

    resp = None
    last_exc = None
    for attempt in range(2):
        try:
            resp = requests.post(
                upload_url,
                data=form_data,
                files={'file': (f'{public_id}.{ext}', video_bytes, content_type)},
                timeout=120,
            )
            if resp.status_code in (200, 201) or resp.status_code < 500:
                break
        except requests.RequestException as exc:
            last_exc = exc
        if attempt == 0:
            time.sleep(1.0)

    if resp is None:
        raise VideoStorageError(f'Failed to upload replay to Cloudinary: {last_exc}') from last_exc

    if resp.status_code not in (200, 201):
        detail = ''
        try:
            err_payload = resp.json()
            err_obj = err_payload.get('error')
            if isinstance(err_obj, dict):
                detail = err_obj.get('message') or ''
            elif isinstance(err_obj, str):
                detail = err_obj
        except Exception:
            detail = (resp.text or '')[:180]
        raise VideoStorageError(
            f'Cloudinary rejected replay upload (HTTP {resp.status_code}): {detail}'.strip()
        )

    payload = resp.json()
    secure_url = (payload.get('secure_url') or '').strip()
    storage_key = (payload.get('public_id') or (f'{folder}/{public_id}' if folder else public_id)).strip()
    fmt = (payload.get('format') or ext).strip().lower()
    resource_type = (payload.get('resource_type') or 'video').strip().lower()
    try:
        reported_bytes = int(payload.get('bytes') or len(video_bytes))
    except (TypeError, ValueError):
        reported_bytes = len(video_bytes)
    duration_val = payload.get('duration')
    parsed_duration: int | None = None
    if duration_val is not None:
        try:
            parsed_duration = max(0, int(round(float(duration_val))))
        except (TypeError, ValueError):
            parsed_duration = None

    if not secure_url or not verify_remote_video_url(secure_url, expected_min_bytes=min(len(video_bytes), 32)):
        raise VideoStorageError('Cloudinary upload could not be verified.')

    resolved_mime = f'video/{fmt}' if fmt in ('mp4', 'webm') else content_type
    return StoredVideoResult(
        provider='cloudinary',
        storage_key=storage_key,
        public_url=secure_url,
        size_bytes=reported_bytes,
        content_type=resolved_mime,
        verified=True,
        duration_seconds=parsed_duration,
        video_format=fmt,
        resource_type=resource_type,
    )


def _upload_to_local_dev(
    report_id: str,
    video_bytes: bytes,
    content_type: str,
) -> StoredVideoResult:
    ext = 'webm' if content_type == 'video/webm' else 'mp4'
    ts = int(time.time())
    storage_key = f'replays/{report_id}/live_{report_id}_{ts}.{ext}'
    full_path = os.path.join(settings.MEDIA_ROOT, storage_key)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, 'wb') as f:
        f.write(video_bytes)

    if not os.path.exists(full_path) or os.path.getsize(full_path) != len(video_bytes):
        raise VideoStorageError('Local development replay file verification failed.')

    return StoredVideoResult(
        provider='local_dev',
        storage_key=storage_key,
        public_url=f'/api/reports/{report_id}/video/',
        size_bytes=len(video_bytes),
        content_type=content_type,
        verified=True,
    )


def upload_and_verify_replay(
    report_id: str,
    video_bytes: bytes,
    content_type: str = 'video/mp4',
) -> StoredVideoResult:
    """
    Validates, uploads, and verifies a completed live broadcast recording in
    persistent object storage. Raises VideoStorageError on any failure.
    """
    verified_mime = validate_video_bytes(video_bytes, content_type=content_type)
    provider = get_active_storage_provider()

    if provider == 'supabase':
        return _upload_to_supabase(str(report_id), video_bytes, verified_mime)
    if provider == 'cloudinary':
        return _upload_to_cloudinary(str(report_id), video_bytes, verified_mime)
    if provider == 'local_dev':
        return _upload_to_local_dev(str(report_id), video_bytes, verified_mime)

    raise VideoStorageError(
        'Persistent video storage is not configured on the server. '
        'Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or Cloudinary credentials) in Render.'
    )


def create_signed_or_proxy_supabase_stream(storage_key: str, range_header: str = ''):
    """
    Fetches a private Supabase Storage object with HTTP Range forwarding so
    private-bucket replays can still stream with HTTP 206 seeking via Django.
    """
    sb_url, sb_key, bucket, _ = _get_supabase_config()
    if not sb_url or not sb_key or not storage_key:
        return None
    encoded_key = '/'.join(urllib.parse.quote(part, safe='') for part in storage_key.split('/'))
    url = f'{sb_url}/storage/v1/object/authenticated/{urllib.parse.quote(bucket, safe="")}/{encoded_key}'
    headers = {
        'Authorization': f'Bearer {sb_key}',
        'apikey': sb_key,
    }
    if range_header:
        headers['Range'] = range_header
    return requests.get(url, headers=headers, stream=True, timeout=30)


def delete_stored_replay(provider: str | None, storage_key: str | None) -> None:
    """Best-effort cleanup when a report is explicitly deleted by its author or admin."""
    if not provider or not storage_key:
        return
    try:
        if provider == 'supabase':
            sb_url, sb_key, bucket, _ = _get_supabase_config()
            if sb_url and sb_key:
                encoded_key = '/'.join(urllib.parse.quote(p, safe='') for p in storage_key.split('/'))
                requests.delete(
                    f'{sb_url}/storage/v1/object/{urllib.parse.quote(bucket, safe="")}/{encoded_key}',
                    headers={'Authorization': f'Bearer {sb_key}', 'apikey': sb_key},
                    timeout=15,
                )
        elif provider == 'cloudinary':
            cn, ck, cs, _ = _get_cloudinary_config()
            if cn and ck and cs:
                ts = int(time.time())
                sign_str = f'invalidate=true&public_id={storage_key}&timestamp={ts}{cs}'
                signature = hashlib.sha1(sign_str.encode('utf-8')).hexdigest()
                requests.post(
                    f'https://api.cloudinary.com/v1_1/{cn}/video/destroy',
                    data={
                        'public_id': storage_key,
                        'invalidate': 'true',
                        'timestamp': str(ts),
                        'api_key': ck,
                        'signature': signature,
                    },
                    timeout=15,
                )
        elif provider == 'local_dev':
            full_path = os.path.abspath(os.path.join(settings.MEDIA_ROOT, storage_key))
            media_root = os.path.abspath(settings.MEDIA_ROOT)
            if full_path.startswith(media_root) and os.path.exists(full_path):
                os.remove(full_path)
    except Exception as exc:
        logger.warning('Best-effort replay storage delete skipped for %s: %s', storage_key, exc)
