#!/usr/bin/env python3
"""Smoke-test built guard-space UI with Playwright (Chromium + WebKit)."""
from __future__ import annotations

import os
import subprocess
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist" / "guard-space"


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(DIST), **kwargs)


def serve():
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    port = httpd.server_address[1]
    thread = Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, f"http://127.0.0.1:{port}/"


def main() -> int:
    if not DIST.joinpath("index.html").is_file():
        print("Missing dist/guard-space — run node scripts/build-guard-space.mjs first", file=sys.stderr)
        return 1

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("Install playwright: python3 -m pip install playwright && playwright install chromium webkit", file=sys.stderr)
        return 1

    httpd, base = serve()
    failures = []

    with sync_playwright() as p:
        for browser_name in ("chromium", "webkit"):
            browser = p.chromium.launch() if browser_name == "chromium" else p.webkit.launch()
            for width, label in ((1280, "desktop"), (375, "mobile")):
                context = browser.new_context(viewport={"width": width, "height": 800})
                page = context.new_page()
                page.goto(base)
                page.get_by_role("tab", name="Missing intent (EP-2 source)").click()
                page.get_by_role("button", name="Run check").click()
                page.wait_for_selector("text=QUARANTINE", timeout=10000)
                if not page.locator(".status-QUARANTINE").count():
                    failures.append(f"{browser_name}/{label}: missing quarantine state")
                shot_dir = Path(os.environ.get("CURSOR_ARTIFACTS", "/opt/cursor/artifacts"))
                shot_dir.mkdir(parents=True, exist_ok=True)
                if browser_name == "chromium" and label == "desktop":
                    page.screenshot(path=str(shot_dir / "guard-space-missing-intent-quarantine.png"))
                if browser_name == "chromium" and label == "mobile":
                    page.get_by_role("tab", name="Valid core intent (EP-2)").click()
                    page.get_by_role("button", name="Run check").click()
                    page.wait_for_selector("text=PASS", timeout=10000)
                    page.screenshot(path=str(shot_dir / "guard-space-valid-core-pass-mobile.png"))
                page.set_viewport_size({"width": width, "height": 1200})
                context.close()
            browser.close()

    httpd.shutdown()
    if failures:
        for f in failures:
            print("FAIL", f, file=sys.stderr)
        return 1
    print("Browser smoke OK (Chromium + WebKit, desktop + mobile widths)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())