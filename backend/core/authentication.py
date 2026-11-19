import jwt
import os
from django.conf import settings
from rest_framework import authentication
from rest_framework import exceptions
from django.contrib.auth import get_user_model

JWT_SECRET = os.environ.get('JWT_SECRET', 'wardsignal-secret')

def generate_jwt_token(user_or_id, role=None):
    """
    Generate JWT token exactly matching the Node.js payload: { userId, role }
    """
    if hasattr(user_or_id, 'id'):
        uid = str(user_or_id.id)
        user_role = getattr(user_or_id, 'role', 'RESIDENT')
    else:
        uid = str(user_or_id)
        user_role = role or 'RESIDENT'

    payload = {
        'userId': uid,
        'role': user_role,
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm='HS256')
    return token if isinstance(token, str) else token.decode('utf-8')

class WardSignalJWTAuthentication(authentication.BaseAuthentication):
    """
    Custom JWT Authentication for WardSignal / Fix9ja.
    Inspects Authorization: Bearer <token>, verifies signature against JWT_SECRET,
    and returns (user, token).
    """
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return None

        token = auth_header.split(' ')[1]
        try:
            payload = jwt.decode(token, JWT_SECRET, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            raise exceptions.AuthenticationFailed('Token has expired')
        except jwt.InvalidTokenError:
            raise exceptions.AuthenticationFailed('Invalid token')

        user_id = payload.get('userId')
        if not user_id:
            raise exceptions.AuthenticationFailed('Invalid token payload: missing userId')

        User = get_user_model()
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            raise exceptions.AuthenticationFailed('User matching token not found')

        return (user, token)
