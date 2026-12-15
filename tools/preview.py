#!/usr/bin/env python3
"""Serve the static site locally and refresh open pages when site files change."""

import argparse
import hashlib
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
PREFIX = "/__nsoroma_preview/"
SKIP = {"tools", "node_modules", "test-results", "playwright-report", "backend", "functions"}
EXTENSIONS = {".html", ".css", ".js", ".mjs", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".json", ".webmanifest"}


def revision():
    digest = hashlib.blake2b(digest_size=12)
    for directory, folders, files in os.walk(ROOT):
        folders[:] = sorted(n for n in folders if not n.startswith(".") and n not in SKIP)
        for name in sorted(files):
            path = Path(directory) / name
            if name.startswith(".") or path.suffix.lower() not in EXTENSIONS:
                continue
            try:
                stat = path.stat()
                digest.update(f"{path.relative_to(ROOT)}:{stat.st_size}:{stat.st_mtime_ns}".encode())
            except FileNotFoundError:
                pass  # An editor may replace a file during this scan.
    return digest.hexdigest()


CLIENT = r"""(() => {
  const initial = document.currentScript.dataset.revision;
  let checking = false;
  async function check() {
    if (checking || document.hidden) return;
    checking = true;
    try {
      const response = await fetch('/__nsoroma_preview/status', {cache: 'no-store'});
      if (response.ok && (await response.json()).revision !== initial) location.reload();
    } catch (_) { /* Reconnect automatically when the local server returns. */ }
    finally { checking = false; }
  }
  setInterval(check, 1000);
  document.addEventListener('visibilitychange', check);
})();"""


class PreviewHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def respond(self, body, content_type, status=200):
        data = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def public_path(self):
        path = Path(self.translate_path(urlsplit(self.path).path)).resolve()
        try:
            parts = path.relative_to(ROOT).parts
        except ValueError:
            return None
        if any(part.startswith(".") for part in parts) or (parts and parts[0] in {"backend", "functions", "tools", "node_modules"}) or (len(parts) == 1 and path.name in {"package.json", "package-lock.json", "firebase.json", "firestore.rules", "firestore.indexes.json", "render.yaml"}):
            return None
        return path

    def proxy_api(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length > 32768:
            self.respond(json.dumps({"error": "The message is too long."}), "application/json", 413)
            return
        headers = {name: self.headers[name] for name in ("Content-Type", "Origin", "Idempotency-Key") if name in self.headers}
        base = os.getenv("NSOROMA_API_PROXY_URL", "http://127.0.0.1:5001/demo-nsoromabiotech/europe-west1/api")
        request = Request(base.rstrip("/") + self.path, data=self.rfile.read(length) if length else None, headers=headers, method=self.command)
        try:
            result = urlopen(request, timeout=40)
        except HTTPError as error:
            result = error
        except (URLError, TimeoutError):
            self.respond(json.dumps({"error": "Online submission is temporarily unavailable. Please email justiceoheneamofa@gmail.com."}), "application/json", 503)
            return
        with result:
            body = result.read()
            self.send_response(result.code)
            for header in ("Content-Type", "Access-Control-Allow-Origin", "Access-Control-Allow-Methods", "Access-Control-Allow-Headers", "Access-Control-Max-Age", "Vary"):
                if header in result.headers:
                    self.send_header(header, result.headers[header])
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    def do_POST(self):
        if urlsplit(self.path).path.startswith("/api/"):
            self.proxy_api()
        else:
            self.send_error(404)

    def do_OPTIONS(self):
        self.do_POST()

    def do_HEAD(self):
        if self.public_path() is None:
            self.send_error(404)
            return
        super().do_HEAD()

    def do_GET(self):
        url_path = urlsplit(self.path).path
        if url_path.startswith("/api/"):
            self.proxy_api()
            return
        path = self.public_path()
        if path is None:
            self.send_error(404)
            return
        if url_path == PREFIX + "status":
            self.respond(json.dumps({"revision": revision()}), "application/json")
            return
        if url_path == PREFIX + "client.js":
            self.respond(CLIENT, "text/javascript; charset=utf-8")
            return
        if path.is_dir():
            path = path / "index.html"
        if path.is_file() and path.suffix.lower() == ".html":
            html = path.read_text(encoding="utf-8")
            script = f'<script src="{PREFIX}client.js" data-revision="{revision()}"></script>'
            html = html.replace("</body>", script + "\n</body>") if "</body>" in html else html + script
            self.respond(html, "text/html; charset=utf-8")
            return
        super().do_GET()

    def log_message(self, format, *args):
        if not urlsplit(self.path).path.startswith(PREFIX):
            super().log_message(format, *args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), PreviewHandler)
    except OSError as error:
        parser.exit(1, f"Cannot start preview on port {args.port}: {error}\nTry --port 8767.\n")
    print(f"\nNsoroma Biotech live preview: http://127.0.0.1:{args.port}/", flush=True)
    print("Saved HTML, CSS, JavaScript and image changes refresh open pages automatically.", flush=True)
    print("Keep this process running while previewing. Press Ctrl+C to stop.\n", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
