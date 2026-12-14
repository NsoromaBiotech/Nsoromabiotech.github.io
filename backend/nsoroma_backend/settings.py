import os
from email.utils import formataddr, parseaddr
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env", override=False)


def flag(name, default=False):
    return os.getenv(name, str(default)).lower() in {"1", "true", "yes", "on"}


def values(name, default=""):
    return [v.strip().rstrip("/") for v in os.getenv(name, default).split(",") if v.strip()]


DEBUG = flag("NSOROMA_DEBUG", False)
SECRET_KEY = os.getenv("NSOROMA_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("Set NSOROMA_SECRET_KEY before production startup.")
    SECRET_KEY = "local-preview-only-change-before-deploying-nsoroma"

ALLOWED_HOSTS = values("NSOROMA_ALLOWED_HOSTS", "127.0.0.1,localhost" if DEBUG else "")
RENDER_EXTERNAL_HOSTNAME = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").strip()
if RENDER_EXTERNAL_HOSTNAME:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)
PUBLIC_SITE_URL = os.getenv("NSOROMA_PUBLIC_SITE_URL", "http://127.0.0.1:8766" if DEBUG else "https://nsoromabiotech.github.io").rstrip("/")
API_ALLOWED_ORIGINS = values("NSOROMA_ALLOWED_ORIGINS", PUBLIC_SITE_URL)
if DEBUG:
    API_ALLOWED_ORIGINS += ["http://127.0.0.1:8766", "http://localhost:8766"]
CSRF_TRUSTED_ORIGINS = values("NSOROMA_CSRF_TRUSTED_ORIGINS")
if RENDER_EXTERNAL_HOSTNAME:
    CSRF_TRUSTED_ORIGINS.append("https://" + RENDER_EXTERNAL_HOSTNAME)
ROOT_URLCONF = "nsoroma_backend.urls"
WSGI_APPLICATION = "nsoroma_backend.wsgi.application"
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "mailing",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "mailing.middleware.PublicApiMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "DIRS": [], "APP_DIRS": True,
              "OPTIONS": {"context_processors": ["django.template.context_processors.request", "django.contrib.auth.context_processors.auth", "django.contrib.messages.context_processors.messages"]}}]
(BASE_DIR / "data").mkdir(exist_ok=True)
DATABASES = {"default": dj_database_url.parse(os.getenv("DATABASE_URL") or f"sqlite:///{BASE_DIR / 'data' / 'db.sqlite3'}", conn_max_age=60)}
if DATABASES["default"]["ENGINE"].endswith("sqlite3"):
    DATABASES["default"]["OPTIONS"] = {"timeout": 20}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 12}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
LANGUAGE_CODE = "en-gb"
TIME_ZONE = "Africa/Accra"
USE_TZ = True
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage"}, "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"}}

EMAIL_HOST = os.getenv("FLUX_EMAIL_HOST", "smtp.gmail.com")
EMAIL_PORT = int(os.getenv("FLUX_EMAIL_PORT", "465"))
EMAIL_USE_SSL = flag("FLUX_EMAIL_SSL", True)
EMAIL_USE_TLS = flag("FLUX_EMAIL_TLS", False)
if EMAIL_USE_SSL and EMAIL_USE_TLS:
    raise ImproperlyConfigured("Choose SSL or STARTTLS, not both.")
EMAIL_HOST_USER = os.getenv("FLUX_EMAIL_USER", "").strip()
EMAIL_HOST_PASSWORD = os.getenv("FLUX_EMAIL_PASSWORD", "").replace(" ", "")
EMAIL_BACKEND = os.getenv("FLUX_EMAIL_BACKEND", "").strip() or (
    "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST_USER and EMAIL_HOST_PASSWORD or not DEBUG
    else "django.core.mail.backends.console.EmailBackend"
)
EMAIL_TIMEOUT = 15
sender = os.getenv("FLUX_FROM_EMAIL", "").strip() or EMAIL_HOST_USER or "justiceoheneamofa@gmail.com"
sender = parseaddr(sender)[1]
DEFAULT_FROM_EMAIL = formataddr(("Nsoroma Biotech", sender))
SERVER_EMAIL = DEFAULT_FROM_EMAIL
NOTIFY_EMAIL = os.getenv("NSOROMA_NOTIFY_EMAIL", "").strip() or EMAIL_HOST_USER or sender
if not DEBUG and EMAIL_BACKEND.endswith("smtp.EmailBackend") and not (EMAIL_HOST_USER and EMAIL_HOST_PASSWORD):
    raise ImproperlyConfigured("Production SMTP requires FLUX_EMAIL_USER and FLUX_EMAIL_PASSWORD.")

API_IP_LIMIT = int(os.getenv("NSOROMA_API_IP_LIMIT", "20"))
API_EMAIL_LIMIT = int(os.getenv("NSOROMA_API_EMAIL_LIMIT", "4"))
MAIL_INLINE_DELIVERY = flag("NSOROMA_MAIL_INLINE_DELIVERY", True)
MAIL_MAX_ATTEMPTS = int(os.getenv("NSOROMA_MAIL_MAX_ATTEMPTS", "8"))
SECURE_SSL_REDIRECT = not DEBUG
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_HSTS_SECONDS = 31536000 if not DEBUG else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = False
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
TRUST_PROXY = flag("NSOROMA_TRUST_PROXY")
if TRUST_PROXY:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
DATA_UPLOAD_MAX_MEMORY_SIZE = 32768
LOGGING = {"version": 1, "disable_existing_loggers": False, "handlers": {"console": {"class": "logging.StreamHandler"}},
           "loggers": {"mailing": {"handlers": ["console"], "level": "INFO", "propagate": False}}}
