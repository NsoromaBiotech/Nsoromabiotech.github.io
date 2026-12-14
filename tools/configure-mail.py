#!/usr/bin/env python3
"""Save local SMTP credentials without echoing the password or adding it to Git."""
import getpass
import os
import secrets
from pathlib import Path

root = Path(__file__).resolve().parent.parent
target = root / "backend" / ".env"
if target.exists():
    raise SystemExit("Local backend configuration already exists. Edit it privately instead of overwriting it.")
password = getpass.getpass("Gmail App Password (hidden): ").replace(" ", "").strip()
if not password:
    raise SystemExit("No credential saved.")
settings = {
    "NSOROMA_DEBUG": "true",
    "NSOROMA_SECRET_KEY": secrets.token_urlsafe(64),
    "NSOROMA_ALLOWED_HOSTS": "127.0.0.1,localhost",
    "NSOROMA_PUBLIC_SITE_URL": "http://127.0.0.1:8766",
    "NSOROMA_ALLOWED_ORIGINS": "http://127.0.0.1:8766,http://localhost:8766,https://nsoromabiotech.github.io",
    "NSOROMA_NOTIFY_EMAIL": "justiceoheneamofa@gmail.com",
    "FLUX_EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
    "FLUX_EMAIL_HOST": "smtp.gmail.com",
    "FLUX_EMAIL_PORT": "465",
    "FLUX_EMAIL_SSL": "true",
    "FLUX_EMAIL_TLS": "false",
    "FLUX_EMAIL_USER": "justiceoheneamofa@gmail.com",
    "FLUX_EMAIL_PASSWORD": password,
    "FLUX_FROM_EMAIL": "justiceoheneamofa@gmail.com",
    "NSOROMA_MAIL_INLINE_DELIVERY": "false",
}
fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
with os.fdopen(fd, "w") as handle:
    handle.write("# Private local configuration. Never commit or publish this file.\n")
    for key, value in settings.items():
        handle.write(f"{key}='{value}'\n")
print("Local Gmail configuration saved with private file permissions. The credential was not printed.")
