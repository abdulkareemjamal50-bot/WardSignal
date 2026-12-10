import jwt
import os
import uuid
from django.conf import settings
from django.db.models import Case, F, TextField, Value, When
from django.db.models.functions import Concat, Substr
from rest_framework import authentication
from rest_framework import exceptions
from django.contrib.auth import get_user_model

JWT_SECRET = os.environ.get('JWT_SECRET', 'wardsignal-secret')
_DB_AVATAR_PREFIX = '__DB_AVATAR__:'


def _auth_user_queryset(User):
    """
    Loads the authenticated user WITHOUT transferring base64 `core_user.avatar`
    blobs over Supabase PostgreSQL egress on every authenticated API request.
    """
    return User.objects.annotate(
        avatar_summary=Case(
            When(
                avatar__startswith='data:image/',
                then=Concat(Value(_DB_AVATAR_PREFIX), Substr('avatar', 1, 64)),
            ),
            default=F('avatar'),
            output_field=TextField(),
        )
    ).defer('avatar')


def generate_jwt_token(user_or_id, role=None, email=None, name=None):
    """
    Generate JWT token carrying { userId, role, email, name } so sessions survive
    even across ephemeral container redeploys.
    """
    if hasattr(user_or_id, 'id'):
        uid = str(user_or_id.id)
        user_role = getattr(user_or_id, 'role', 'RESIDENT')
        user_email = getattr(user_or_id, 'email', None)
        user_name = getattr(user_or_id, 'name', None)
    else:
        uid = str(user_or_id)
        user_role = role or 'RESIDENT'
        user_email = email
        user_name = name

    payload = {
        'userId': uid,
        'role': user_role,
    }
    if user_email:
        payload['email'] = user_email
    if user_name:
        payload['name'] = user_name

    token = jwt.encode(payload, JWT_SECRET, algorithm='HS256')
    return token if isinstance(token, str) else token.decode('utf-8')


def _resolve_verified_jwt_user(payload):
    """
    Resolves an existing active User strictly from a cryptographically verified
    JWT payload. Never reads unverified headers/body fields and never auto-creates
    users or elevates roles.
    """
    if not isinstance(payload, dict):
        return None

    User = get_user_model()
    user_qs = _auth_user_queryset(User)

    user = None
    user_id = payload.get('userId')
    if user_id:
        try:
            valid_uuid = uuid.UUID(str(user_id).strip())
            user = user_qs.filter(id=valid_uuid).first()
        except Exception:
            user = None

    if not user:
        email = payload.get('email')
        if email and isinstance(email, str) and '@' in email:
            user = user_qs.filter(email__iexact=email.strip()).first()

    if not user or not getattr(user, 'is_active', True):
        return None

    return user


class WardSignalJWTAuthentication(authentication.BaseAuthentication):
    """
    Strict HS256 JWT Authentication for WardSignal / Fix9ja.
    Requires a cryptographically valid `Authorization: Bearer <token>` signed
    with JWT_SECRET. Rejects missing, tampered, unsigned, or forged tokens
    (returning None so AllowAny endpoints still serve public reads while
    authenticated/staff/admin endpoints strictly reject the request).
    """
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return None

        token = auth_header[7:].strip()
        if not token or token in ('null', 'undefined'):
            return None

        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        except jwt.InvalidTokenError:
            return None

        user = _resolve_verified_jwt_user(payload)
        if not user:
            return None

        return (user, token)
