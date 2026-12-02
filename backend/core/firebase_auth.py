import re
import threading
import time
import jwt
import requests
from cryptography import x509
from django.conf import settings

FIREBASE_CERTS_URL = (
    'https://www.googleapis.com/robot/v1/metadata/x509/'
    'securetoken@system.gserviceaccount.com'
)

_cert_lock = threading.Lock()
_cached_certs: dict[str, str] = {}
_certs_expires_at: float = 0.0


class FirebaseTokenError(Exception):
    """Raised when a Firebase ID token fails cryptographic or claim verification."""


def _fetch_google_certs(force_refresh: bool = False) -> dict[str, str]:
    global _cached_certs, _certs_expires_at
    now = time.time()
    if not force_refresh and _cached_certs and now < _certs_expires_at:
        return _cached_certs

    with _cert_lock:
        now = time.time()
        if not force_refresh and _cached_certs and now < _certs_expires_at:
            return _cached_certs

        try:
            resp = requests.get(FIREBASE_CERTS_URL, timeout=10)
            resp.raise_for_status()
            certs = resp.json()
            if not isinstance(certs, dict) or not certs:
                raise FirebaseTokenError('Unable to load Firebase public certificates.')

            cache_control = resp.headers.get('Cache-Control', '')
            match = re.search(r'max-age=(\d+)', cache_control)
            max_age = int(match.group(1)) if match else 3600
            _cached_certs = certs
            _certs_expires_at = time.time() + max(60, min(max_age, 21600))
            return _cached_certs
        except FirebaseTokenError:
            raise
        except Exception as exc:
            if _cached_certs:
                return _cached_certs
            raise FirebaseTokenError(f'Failed to retrieve Firebase signing keys: {exc}') from exc


def verify_firebase_id_token(id_token: str) -> dict:
    """
    Cryptographically verifies a Firebase Auth ID token (RS256) against Google's
    official X.509 certificates and validates aud, iss, exp, iat, sub, and email.
    """
    if not id_token or not isinstance(id_token, str) or len(id_token.strip()) < 20:
        raise FirebaseTokenError('A valid Firebase ID token is required.')

    token = id_token.strip()
    project_id = (getattr(settings, 'FIREBASE_PROJECT_ID', '') or 'fix9ja-f451b').strip()

    try:
        header = jwt.get_unverified_header(token)
    except Exception as exc:
        raise FirebaseTokenError('Malformed Firebase token header.') from exc

    if header.get('alg') != 'RS256':
        raise FirebaseTokenError('Unsupported Firebase token signing algorithm.')

    kid = header.get('kid')
    if not kid:
        raise FirebaseTokenError('Missing Firebase token key ID (kid).')

    certs = _fetch_google_certs(force_refresh=False)
    cert_pem = certs.get(kid)
    if not cert_pem:
        certs = _fetch_google_certs(force_refresh=True)
        cert_pem = certs.get(kid)
    if not cert_pem:
        raise FirebaseTokenError('Unrecognized Firebase token signing key.')

    try:
        cert = x509.load_pem_x509_certificate(cert_pem.encode('utf-8'))
        public_key = cert.public_key()
        claims = jwt.decode(
            token,
            key=public_key,
            algorithms=['RS256'],
            audience=project_id,
            issuer=f'https://securetoken.google.com/{project_id}',
            options={
                'require': ['exp', 'iat', 'sub', 'aud', 'iss'],
                'verify_exp': True,
                'verify_iat': True,
            },
            leeway=30,
        )
    except jwt.ExpiredSignatureError as exc:
        raise FirebaseTokenError('Firebase session expired. Please sign in again.') from exc
    except jwt.InvalidAudienceError as exc:
        raise FirebaseTokenError('Firebase token does not belong to the Fix9ja project.') from exc
    except jwt.InvalidIssuerError as exc:
        raise FirebaseTokenError('Invalid Firebase token issuer.') from exc
    except Exception as exc:
        raise FirebaseTokenError('Invalid Firebase authentication token.') from exc

    uid = str(claims.get('sub') or '').strip()
    email = str(claims.get('email') or '').lower().strip()
    if not uid:
        raise FirebaseTokenError('Firebase token missing subject UID.')
    if not email or '@' not in email:
        raise FirebaseTokenError('Google/Firebase account does not provide a valid email address.')

    firebase_info = claims.get('firebase') if isinstance(claims.get('firebase'), dict) else {}
    sign_in_provider = str(firebase_info.get('sign_in_provider') or '')
    email_verified = bool(claims.get('email_verified', False))
    if not email_verified and sign_in_provider != 'google.com':
        raise FirebaseTokenError('Email address must be verified before signing in.')

    return {
        'uid': uid,
        'email': email,
        'name': str(claims.get('name') or '').strip(),
        'picture': str(claims.get('picture') or '').strip(),
        'email_verified': email_verified,
        'provider': sign_in_provider or 'firebase',
    }
