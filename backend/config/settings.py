"""
Django settings for WardSignal / Fix9ja backend.
"""

from pathlib import Path
import os
import dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load .env file for local development
dotenv.load_dotenv(BASE_DIR / '.env')

IS_PRODUCTION = (
    os.environ.get('RENDER', '').lower() == 'true'
    or os.environ.get('DJANGO_ENV', '').lower() == 'production'
)

SECRET_KEY = os.environ.get(
    'SECRET_KEY',
    'django-insecure-wardsignal-fix9ja-civic-net-2026-secret-key-prod-ready',
)

if 'DEBUG' in os.environ:
    DEBUG = os.environ.get('DEBUG', '').lower() == 'true'
else:
    DEBUG = not IS_PRODUCTION

ALLOWED_HOSTS = [
    h.strip()
    for h in os.environ.get('ALLOWED_HOSTS', 'localhost,127.0.0.1,0.0.0.0,fix9ja-mobile.onrender.com').split(',')
    if h.strip()
]
RENDER_EXTERNAL_HOSTNAME = os.environ.get('RENDER_EXTERNAL_HOSTNAME')
if RENDER_EXTERNAL_HOSTNAME and RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

# Support REST client requests without trailing slash
APPEND_SLASH = False

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third-party
    'corsheaders',
    'rest_framework',
    # Local Apps
    'core',
    'reports',
    'meta',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'config.middleware.SelectiveGZipMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# Database Configuration:
# - Production (Render / DJANGO_ENV=production): PostgreSQL via DATABASE_URL is strictly required.
# - Development: Uses DATABASE_URL if provided, otherwise local SQLite (db.sqlite3).
from django.core.exceptions import ImproperlyConfigured

DATABASE_URL = os.environ.get('DATABASE_URL', '').strip()
ALLOW_SQLITE_IN_PROD = os.environ.get('ALLOW_SQLITE_IN_PROD', '').lower() == 'true'

if IS_PRODUCTION and not DATABASE_URL and not ALLOW_SQLITE_IN_PROD:
    raise ImproperlyConfigured(
        'Production deployment requires DATABASE_URL pointing to a persistent PostgreSQL database. '
        'Refusing to silently fall back to ephemeral SQLite in production.'
    )

if DATABASE_URL:
    import dj_database_url
    parsed_db = dj_database_url.config(
        default=DATABASE_URL,
        conn_max_age=600,
        conn_health_checks=True,
        ssl_require=IS_PRODUCTION and not DATABASE_URL.startswith('sqlite'),
    )
    if IS_PRODUCTION and not ALLOW_SQLITE_IN_PROD and 'sqlite' in parsed_db.get('ENGINE', '').lower():
        raise ImproperlyConfigured(
            'Production DATABASE_URL must point to PostgreSQL, not SQLite.'
        )
    DATABASES = {'default': parsed_db}
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

AUTH_USER_MODEL = 'core.User'

PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
    'core.hashers.NodeScryptPasswordHasher',
    'django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher',
    'django.contrib.auth.hashers.Argon2PasswordHasher',
    'django.contrib.auth.hashers.BCryptSHA256PasswordHasher',
    'django.contrib.auth.hashers.ScryptPasswordHasher',
]

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {
            'min_length': 6,
        },
    },
]

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'core.authentication.WardSignalJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.AllowAny',
    ),
    'DEFAULT_PARSER_CLASSES': (
        'rest_framework.parsers.JSONParser',
        'rest_framework.parsers.FormParser',
        'rest_framework.parsers.MultiPartParser',
    ),
}

# CORS & CSRF Configuration
_default_cors = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'https://fix9ja-web.onrender.com',
    'https://fix9ja.onrender.com',
    'https://fix9ja-mobile.onrender.com',
    'https://fiks9ja.netlify.app',
]
_env_cors = [
    o.strip().rstrip('/')
    for o in os.environ.get('CORS_ALLOWED_ORIGINS', '').split(',')
    if o.strip()
]
# Always merge _default_cors with _env_cors so https://fix9ja-web.onrender.com is explicitly allowed
# even if CORS_ALLOWED_ORIGINS is customized in environment variables.
CORS_ALLOWED_ORIGINS = list(dict.fromkeys(_default_cors + _env_cors))
CORS_ALLOW_ALL_ORIGINS = (
    os.environ.get('CORS_ALLOW_ALL_ORIGINS', '').lower() == 'true'
    if IS_PRODUCTION
    else True
)
CORS_ALLOW_CREDENTIALS = True
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^http://localhost:\d+$',
    r'^http://127\.0\.0\.1:\d+$',
    r'^https://[a-zA-Z0-9-]+\.onrender\.com$',
    r'^https://[a-zA-Z0-9-]+(?:--[a-zA-Z0-9-]+)?\.netlify\.app$',
]
CORS_ALLOW_METHODS = [
    'DELETE',
    'GET',
    'OPTIONS',
    'PATCH',
    'POST',
    'PUT',
]
CORS_ALLOW_HEADERS = [
    'accept',
    'accept-encoding',
    'authorization',
    'content-type',
    'dnt',
    'origin',
    'user-agent',
    'x-csrftoken',
    'x-requested-with',
    'x-user-email',
    'x-user-name',
    'x-user-role',
    'x-user-id',
]

CSRF_TRUSTED_ORIGINS = [
    'https://fix9ja-mobile.onrender.com',
    'https://fix9ja-web.onrender.com',
    'https://fix9ja.onrender.com',
    'https://fiks9ja.netlify.app',
]

# HTTPS / Proxy security headers in production
if IS_PRODUCTION:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Africa/Lagos'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DATA_UPLOAD_MAX_MEMORY_SIZE = 104857600
FILE_UPLOAD_MAX_MEMORY_SIZE = 104857600

# Email / Gmail SMTP Notification Configuration
# Set EMAIL_HOST_USER (your Gmail address) and EMAIL_HOST_PASSWORD (16-char Gmail App Password)
# in Render environment variables to enable live Gmail delivery for all Fix9ja alerts.
EMAIL_HOST = os.environ.get('EMAIL_HOST', 'smtp.gmail.com').strip()
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'true').lower() == 'true'
EMAIL_USE_SSL = os.environ.get('EMAIL_USE_SSL', 'false').lower() == 'true'
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '').strip()
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '').strip()
EMAIL_TIMEOUT = int(os.environ.get('EMAIL_TIMEOUT', '15'))
DEFAULT_FROM_EMAIL = (
    os.environ.get('DEFAULT_FROM_EMAIL', '').strip()
    or (f"Fix9ja Civic Alerts <{EMAIL_HOST_USER}>" if EMAIL_HOST_USER else 'Fix9ja Civic Alerts <no-reply@fix9ja.org>')
)
EMAIL_BACKEND = os.environ.get(
    'EMAIL_BACKEND',
    'django.core.mail.backends.smtp.EmailBackend'
    if (EMAIL_HOST_USER and EMAIL_HOST_PASSWORD)
    else 'django.core.mail.backends.console.EmailBackend',
)
FRONTEND_WEB_URL = os.environ.get('FRONTEND_WEB_URL', 'https://fix9ja-web.onrender.com').rstrip('/')

# Firebase Authentication & Cloud Messaging (FCM v1)
FIREBASE_PROJECT_ID = os.environ.get('FIREBASE_PROJECT_ID', 'fix9ja-f451b').strip()
FIREBASE_SERVICE_ACCOUNT_JSON = os.environ.get('FIREBASE_SERVICE_ACCOUNT_JSON', '').strip()

# Persistent Object Storage for Live Broadcast Replays (Supabase Storage primary, Cloudinary optional)
SUPABASE_URL = os.environ.get('SUPABASE_URL', '').strip().rstrip('/')
SUPABASE_SERVICE_ROLE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '').strip()
SUPABASE_VIDEO_BUCKET = os.environ.get('SUPABASE_VIDEO_BUCKET', 'fix9ja-replays').strip()
SUPABASE_STORAGE_PUBLIC = os.environ.get('SUPABASE_STORAGE_PUBLIC', 'true').lower() != 'false'

CLOUDINARY_CLOUD_NAME = os.environ.get('CLOUDINARY_CLOUD_NAME', '').strip()
CLOUDINARY_API_KEY = os.environ.get('CLOUDINARY_API_KEY', '').strip()
CLOUDINARY_API_SECRET = os.environ.get('CLOUDINARY_API_SECRET', '').strip()
CLOUDINARY_VIDEO_FOLDER = os.environ.get('CLOUDINARY_VIDEO_FOLDER', 'fix9ja/replays').strip()

MAX_REPLAY_VIDEO_BYTES = int(os.environ.get('MAX_REPLAY_VIDEO_BYTES', str(100 * 1024 * 1024)))

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
