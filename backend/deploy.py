"""Run the low-volume API and durable mail worker on one persistent server."""
import os
from pathlib import Path
import signal
import subprocess
import sys
import time


def main():
    root = Path(__file__).resolve().parent
    port = int(os.getenv("PORT", "8000"))
    if not 1024 <= port <= 65535:
        raise ValueError("PORT must be between 1024 and 65535.")
    children = []
    stopping = False

    def stop(signum, frame):
        nonlocal stopping
        stopping = True

    for signum in (signal.SIGINT, signal.SIGTERM):
        signal.signal(signum, stop)

    def start(arguments):
        child = subprocess.Popen([sys.executable, *arguments], cwd=root)
        children.append(child)
        return child

    def initialise(arguments):
        child = start(arguments)
        while child.poll() is None and not stopping:
            time.sleep(0.2)
        if stopping:
            return False
        if child.returncode:
            raise RuntimeError("Backend initialisation failed; server was not started.")
        children.remove(child)
        return True

    try:
        # The persistent disk is mounted at runtime, so migrate here, not at build time.
        if not initialise(["manage.py", "check"]):
            return 0
        if not initialise(["manage.py", "migrate", "--noinput"]):
            return 0
        start(["-m", "gunicorn", "nsoroma_backend.wsgi:application", "--bind", f"0.0.0.0:{port}",
               "--workers", "1", "--threads", "2", "--timeout", "60", "--graceful-timeout", "20"])
        start(["manage.py", "deliver_mail", "--loop", "--interval", "5"])
        while not stopping:
            if any(child.poll() is not None for child in children):
                print("An API or mail process stopped; restarting the service is required.", flush=True)
                return 1
            time.sleep(0.25)
        return 0
    finally:
        # If either process fails, terminate its sibling so the host restarts both.
        for child in children:
            if child.poll() is None:
                child.terminate()
        deadline = time.monotonic() + 25
        for child in children:
            try:
                child.wait(timeout=max(0.1, deadline - time.monotonic()))
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


if __name__ == "__main__":
    sys.exit(main())
