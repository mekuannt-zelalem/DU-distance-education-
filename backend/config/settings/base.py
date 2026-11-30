from pathlib import Path
from decouple import config, Csv

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SECRET_KEY = config("DJANGO_SECRET_KEY", default="dev-only-change-me-before-deployment")
DEBUG = config("DJANGO_DEBUG", default=True, cast=bool)
ALLOWED_HOSTS = config("DJANGO_ALLOWED_HOSTS", default="127.0.0.1,localhost", cast=Csv())
FRONTEND_URL = config("FRONTEND_URL", default="http://localhost:5173")

INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "rest_framework", "corsheaders", "drf_spectacular",
    "apps.accounts", "apps.students", "apps.instructors", "apps.academics", "apps.courses",
    "apps.enrollments", "apps.learning", "apps.assignments", "apps.examinations", "apps.grading",
    "apps.finance", "apps.attendance", "apps.communication", "apps.notifications", "apps.reports",
    "apps.core",
]
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    # Defence-in-depth response headers (OWASP A05 / A03 / A08).
    "apps.core.security.SecurityHeadersMiddleware",
]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [],
    "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.debug", "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages",
    ]},
}]
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DB_ENGINE = config("DB_ENGINE", default="sqlite")
if DB_ENGINE == "postgres":
    DATABASES = {"default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": config("DB_NAME", default="dudem"),
        "USER": config("DB_USER", default="dudem_user"),
        "PASSWORD": config("DB_PASSWORD", default="change-this-local-password"),
        "HOST": config("DB_HOST", default="127.0.0.1"),
        "PORT": config("DB_PORT", default="5432"),
    }}
else:
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": BASE_DIR / "db.sqlite3"}}

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
# Argon2 first for new/changed passwords (OWASP A02). Existing PBKDF2 hashes
# still verify and are transparently upgraded on next login.
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher",
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    "django.contrib.auth.hashers.ScryptPasswordHasher",
]

# Bearer-token policy (OWASP A07): bounded lifetime and a per-user cap so
# logins cannot silently accumulate valid tokens.
AUTH_TOKEN_TTL_DAYS = config("AUTH_TOKEN_TTL_DAYS", default=7, cast=int)
AUTH_TOKEN_MAX_PER_USER = config("AUTH_TOKEN_MAX_PER_USER", default=5, cast=int)
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Africa/Addis_Ababa"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

USE_OBJECT_STORAGE = config("USE_OBJECT_STORAGE", default=False, cast=bool)
if USE_OBJECT_STORAGE:
    AWS_STORAGE_BUCKET_NAME = config("OBJECT_STORAGE_BUCKET", default="du-dems-media")
    AWS_S3_ENDPOINT_URL = config("OBJECT_STORAGE_ENDPOINT_URL", default="") or None
    AWS_S3_REGION_NAME = config("OBJECT_STORAGE_REGION", default="us-east-1")
    AWS_ACCESS_KEY_ID = config("OBJECT_STORAGE_ACCESS_KEY", default="")
    AWS_SECRET_ACCESS_KEY = config("OBJECT_STORAGE_SECRET_KEY", default="")
    AWS_S3_CUSTOM_DOMAIN = config("OBJECT_STORAGE_CUSTOM_DOMAIN", default="") or None
    AWS_S3_FILE_OVERWRITE = False
    AWS_DEFAULT_ACL = None
    AWS_QUERYSTRING_AUTH = True
    STORAGES = {
        "default": {"BACKEND": "storages.backends.s3.S3Storage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
else:
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }

LEARNING_MAX_DOCUMENT_MB = config("LEARNING_MAX_DOCUMENT_MB", default=25, cast=int)
LEARNING_MAX_VIDEO_MB = config("LEARNING_MAX_VIDEO_MB", default=250, cast=int)
LEARNING_MAX_IMAGE_MB = config("LEARNING_MAX_IMAGE_MB", default=10, cast=int)
JITSI_MEET_DOMAIN = config("JITSI_MEET_DOMAIN", default="meet.jit.si")
JITSI_ROOM_PREFIX = config("JITSI_ROOM_PREFIX", default="du-dems")

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = config(
    "CORS_ALLOWED_ORIGINS",
    default="http://localhost:5173,http://127.0.0.1:5173,http://localhost:5175,http://127.0.0.1:5175",
    cast=Csv(),
)
CSRF_TRUSTED_ORIGINS = config(
    "CSRF_TRUSTED_ORIGINS",
    default="http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000",
    cast=Csv(),
)
CORS_ALLOW_CREDENTIALS = True

# --- Security hardening (OWASP A05 Security Misconfiguration) -------------
# Cookies are scoped and not readable cross-site; SameSite mitigates CSRF.
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
# Password-reset tokens are short-lived (default 1 hour instead of 3 days).
PASSWORD_RESET_TIMEOUT = config("PASSWORD_RESET_TIMEOUT", default=3600, cast=int)

# --- Request-size limits (OWASP A05 / A04) --------------------------------
# Reject oversized JSON bodies and form-field flooding. File uploads stream to
# disk above FILE_UPLOAD_MAX_MEMORY_SIZE and are separately size-validated.
DATA_UPLOAD_MAX_MEMORY_SIZE = config("DATA_UPLOAD_MAX_MEMORY_SIZE", default=5 * 1024 * 1024, cast=int)
DATA_UPLOAD_MAX_NUMBER_FIELDS = config("DATA_UPLOAD_MAX_NUMBER_FIELDS", default=1000, cast=int)
FILE_UPLOAD_MAX_MEMORY_SIZE = config("FILE_UPLOAD_MAX_MEMORY_SIZE", default=5 * 1024 * 1024, cast=int)

EMAIL_BACKEND = config("EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = config("EMAIL_HOST", default="localhost")
EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
EMAIL_HOST_USER = config("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = config("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=True, cast=bool)
DEFAULT_FROM_EMAIL = config("DEFAULT_FROM_EMAIL", default="DU-DEMS <noreply@localhost>")

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "apps.accounts.authentication.BearerTokenAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": config("THROTTLE_ANON", default="60/min"),
        "user": config("THROTTLE_USER", default="300/min"),
        "auth": config("THROTTLE_AUTH", default="10/min"),
        # Per-account credential throttle (OWASP A07): slows brute force /
        # credential-stuffing against a single login even from rotating IPs.
        "login": config("THROTTLE_LOGIN", default="5/min"),
    },
}
SPECTACULAR_SETTINGS = {
    "TITLE": "DU-DEMS API",
    "DESCRIPTION": "Dilla University Distance Education Management System API",
    "VERSION": "1.0.0",
    "SERVE_PERMISSIONS": ["rest_framework.permissions.AllowAny"] if DEBUG else ["rest_framework.permissions.IsAdminUser"],
}

# --- Security logging (OWASP A09 Security Logging & Monitoring) -----------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {"format": "[{asctime}] {levelname} {name}: {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "verbose"},
    },
    "loggers": {
        # Application security events: failed logins, blocked SSRF, throttling.
        "dudem.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        # Django's built-in security warnings (suspicious operations, CSRF...).
        "django.security": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
    "root": {"handlers": ["console"], "level": "INFO"},
}
