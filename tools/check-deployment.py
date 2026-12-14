"""Exercise production startup, persistence and process recovery without SMTP."""
import json
import os
from pathlib import Path
import secrets
import signal
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid

ROOT = Path(__file__).resolve().parent.parent
ORIGIN = "https://nsoromabiotech.github.io"


def until(check, seconds=20):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if check():
            return
        time.sleep(0.25)
    raise AssertionError("Timed out waiting for the deployment check.")


def children_of(parent):
    rows = subprocess.check_output(["ps", "-ax", "-o", "pid=,ppid=,command="], text=True).splitlines()
    result = []
    for row in rows:
        parts = row.strip().split(None, 2)
        if len(parts) == 3 and int(parts[1]) == parent:
            result.append((int(parts[0]), parts[2]))
    return result


def main():
    with tempfile.TemporaryDirectory(prefix="nsoroma-deploy-") as temporary:
        database = Path(temporary) / "mail.sqlite3"
        with socket.socket() as reserve:
            reserve.bind(("127.0.0.1", 0))
            port = reserve.getsockname()[1]
        env = {**os.environ, "PORT": str(port), "NSOROMA_DEBUG": "false",
               "NSOROMA_SECRET_KEY": secrets.token_urlsafe(64), "DATABASE_URL": f"sqlite:///{database}",
               "RENDER_EXTERNAL_HOSTNAME": "nsoroma-deployment-test.onrender.com",
               "NSOROMA_ALLOWED_HOSTS": "", "NSOROMA_CSRF_TRUSTED_ORIGINS": "",
               "NSOROMA_ALLOWED_ORIGINS": ORIGIN, "NSOROMA_PUBLIC_SITE_URL": ORIGIN,
               "NSOROMA_TRUST_PROXY": "true", "NSOROMA_MAIL_INLINE_DELIVERY": "false",
               "FLUX_EMAIL_BACKEND": "django.core.mail.backends.locmem.EmailBackend",
               "FLUX_FROM_EMAIL": "qa@example.org", "NSOROMA_NOTIFY_EMAIL": "qa@example.org"}
        log = open(Path(temporary) / "process.log", "w+")
        processes = []

        def start():
            process = subprocess.Popen([sys.executable, str(ROOT / "backend/deploy.py")], env=env,
                                       cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
            processes.append(process)
            return process

        def request(path, data=None):
            headers = {"Host": env["RENDER_EXTERNAL_HOSTNAME"], "X-Forwarded-Proto": "https", "Origin": ORIGIN}
            payload = None
            if data is not None:
                headers.update({"Content-Type": "application/json", "Idempotency-Key": str(uuid.uuid4())})
                payload = json.dumps(data).encode()
            with urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}" + path,
                                                              data=payload, headers=headers), timeout=2) as response:
                return json.load(response)

        def healthy():
            try:
                result = request("/api/health/")
                assert result["email_backend"] == "development", "Smoke test must never use SMTP."
                return result["status"] == "ok"
            except (urllib.error.URLError, TimeoutError):
                return False

        def count(sql):
            with sqlite3.connect(database) as connection:
                return connection.execute(sql).fetchone()[0]

        try:
            first = start()
            until(healthy)
            result = request("/api/enquiries/", {"name": "Deployment QA", "email": "qa@example.org",
                "kind": "quote", "message": "Please review this isolated deployment smoke-test enquiry.", "consent": True})
            assert result["email_status"] == "queued"
            until(lambda: count("select count(*) from mailing_delivery where status='sent'") == 2)
            assert count("select count(*) from mailing_enquiry") == 1
            first.terminate()
            assert first.wait(timeout=28) == 0
            print("PASS Production startup, proxy HTTPS, migrations and background delivery (no SMTP).")

            second = start()
            until(healthy)
            assert count("select count(*) from mailing_enquiry") == 1
            assert count("select count(*) from mailing_delivery where status='sent'") == 2
            print("PASS Enquiries and outbox survive a complete service restart.")
            children = children_of(second.pid)
            worker = next(pid for pid, command in children if "deliver_mail" in command)
            os.kill(worker, signal.SIGKILL)
            assert second.wait(timeout=28) == 1
            for pid, _ in children:
                try:
                    os.kill(pid, 0)
                except ProcessLookupError:
                    continue
                raise AssertionError("A sibling process was left running after the worker failed.")
            print("PASS Mail-worker failure stops the API so the host can restart the full service.")
        except Exception:
            log.flush()
            log.seek(0)
            print(log.read()[-5000:], file=sys.stderr)
            raise
        finally:
            for process in processes:
                if process.poll() is None:
                    process.terminate()
                    process.wait(timeout=28)
            log.close()


if __name__ == "__main__":
    main()
