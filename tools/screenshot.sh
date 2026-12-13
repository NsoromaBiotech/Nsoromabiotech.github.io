#!/usr/bin/env bash
# Screenshot a page from the local preview server with headless Chrome.
# Usage: tools/screenshot.sh <site-path> <out.png> [width=1440] [height=5000]
# Requires a server: python3 -m http.server 8765 (run from the repo root)
# Motion is reduced so scroll-reveal content is visible in the capture.
set -euo pipefail
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
URL="http://localhost:${PORT:-8765}$1"
"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-prefers-reduced-motion \
  --window-size="${3:-1440},${4:-5000}" --virtual-time-budget=5000 \
  --screenshot="$2" "$URL" >/dev/null 2>&1
echo "saved $2 ($URL)"
