import json
import logging
import sys
import threading
import time
import jwt
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

_token_lock = threading.Lock()
_cached_access_token: str | None = None
_access_token_expires_at: float = 0.0


def _is_test_run() -> bool:
    return 'test' in sys.argv or 'pytest' in sys.argv


def _load_service_account() -> dict | None:
    raw = (getattr(settings, 'FIREBASE_SERVICE_ACCOUNT_JSON', '') or '').strip()
    if not raw:
        return None
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict) and parsed.get('client_email') and parsed.get('private_key'):
            return parsed
    except Exception as exc:
        logger.warning('Invalid FIREBASE_SERVICE_ACCOUNT_JSON format: %s', exc)
    return None


def _get_fcm_access_token(sa: dict) -> str | None:
    global _cached_access_token, _access_token_expires_at
    now = time.time()
    if _cached_access_token and now < _access_token_expires_at - 60:
        return _cached_access_token

    with _token_lock:
        now = time.time()
        if _cached_access_token and now < _access_token_expires_at - 60:
            return _cached_access_token

        try:
            iat = int(now)
            exp = iat + 3600
            token_uri = sa.get('token_uri') or 'https://oauth2.googleapis.com/token'
            assertion = jwt.encode(
                {
                    'iss': sa['client_email'],
                    'scope': 'https://www.googleapis.com/auth/firebase.messaging',
                    'aud': token_uri,
                    'iat': iat,
                    'exp': exp,
                },
                sa['private_key'],
                algorithm='RS256',
            )
            resp = requests.post(
                token_uri,
                data={
                    'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                    'assertion': assertion,
                },
                timeout=10,
            )
            resp.raise_for_status()
            payload = resp.json()
            access_token = payload.get('access_token')
            expires_in = int(payload.get('expires_in') or 3600)
            if access_token:
                _cached_access_token = access_token
                _access_token_expires_at = time.time() + expires_in
                return _cached_access_token
        except Exception as exc:
            logger.warning('Unable to obtain FCM OAuth2 access token: %s', exc)
    return None


def _deliver_fcm_batch(items: list[dict]) -> None:
    sa = _load_service_account()
    if not sa or not items:
        return

    access_token = _get_fcm_access_token(sa)
    if not access_token:
        return

    project_id = sa.get('project_id') or getattr(settings, 'FIREBASE_PROJECT_ID', 'fix9ja-f451b')
    endpoint = f'https://fcm.googleapis.com/v1/projects/{project_id}/messages:send'
    headers = {
        'Authorization': f'Bearer {access_token}',
        'Content-Type': 'application/json',
    }

    stale_tokens = []
    for item in items:
        fcm_token = item.get('token')
        if not fcm_token:
            continue
        body = {
            'message': {
                'token': fcm_token,
                'notification': {
                    'title': item['title'][:120],
                    'body': item['message'][:240],
                },
                'data': {
                    'notificationId': str(item.get('notificationId') or ''),
                    'reportId': str(item.get('reportId') or ''),
                    'type': str(item.get('type') or ''),
                },
                'android': {
                    'priority': 'high',
                    'notification': {
                        'channel_id': 'fix9ja_civic_alerts',
                        'click_action': 'FLUTTER_NOTIFICATION_CLICK',
                    },
                },
            }
        }
        try:
            resp = requests.post(endpoint, headers=headers, json=body, timeout=10)
            if resp.status_code in (400, 404):
                txt = resp.text or ''
                if 'UNREGISTERED' in txt or 'INVALID_ARGUMENT' in txt:
                    stale_tokens.append(fcm_token)
        except Exception as exc:
            logger.warning('FCM push error: %s', exc)

    if stale_tokens:
        try:
            from .models import DeviceToken
            DeviceToken.objects.filter(token__in=stale_tokens).delete()
        except Exception:
            pass


def send_fcm_notifications_async(notifications: list) -> None:
    """
    Sends deduplicated FCM HTTP v1 push notifications asynchronously to
    registered DeviceTokens when FIREBASE_SERVICE_ACCOUNT_JSON is configured.
    """
    if not notifications or _is_test_run():
        return
    if not (getattr(settings, 'FIREBASE_SERVICE_ACCOUNT_JSON', '') or '').strip():
        return

    try:
        from .models import DeviceToken
        recipient_ids = list({n.recipient_id for n in notifications if getattr(n, 'recipient_id', None)})
        if not recipient_ids:
            return
        tokens_by_user: dict[str, list[str]] = {}
        for dt in DeviceToken.objects.filter(user_id__in=recipient_ids):
            tokens_by_user.setdefault(str(dt.user_id), []).append(dt.token)

        items = []
        for n in notifications:
            user_tokens = tokens_by_user.get(str(n.recipient_id), [])
            for tok in user_tokens:
                items.append({
                    'token': tok,
                    'notificationId': str(n.id),
                    'reportId': str(n.report_id) if n.report_id else '',
                    'type': n.type or 'STATUS_UPDATE',
                    'title': n.title or 'Fix9ja Civic Alert',
                    'message': n.message or '',
                })

        if items:
            thread = threading.Thread(target=_deliver_fcm_batch, args=(items,), daemon=True)
            thread.start()
    except Exception as exc:
        logger.warning('FCM batch preparation warning: %s', exc)
