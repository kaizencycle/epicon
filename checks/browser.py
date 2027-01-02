#!/usr/bin/env python3
"""Smoke-test built guard-space UI with Playwright (Chromium + WebKit)."""
from __future__ import annotations

import os
import sys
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


def prepare_page(context, base: str):
    page = context.new_page()
    page.on("dialog", lambda dialog: dialog.accept())
    page.goto(base)
    return page


def smoke_quarantine(page) -> None:
    page.get_by_role("tab", name="Missing intent (EP-2 source)").click()
    page.get_by_role("button", name="Run check").click()
    page.locator("#verdict-pill .status-QUARANTINE[data-verdict-status='QUARANTINE']").wait_for(timeout=15000)


def smoke_pass(page) -> None:
    page.get_by_role("tab", name="Valid core intent (EP-2)").click()
    page.get_by_role("button", name="Run check").click()
    page.locator("#verdict-pill .status-PASS[data-verdict-status='PASS']").wait_for(timeout=15000)


def smoke_initial_tab_selected(page) -> None:
    your = page.get_by_role("tab", name="Your PR")
    if your.get_attribute("aria-selected") != "true":
        raise AssertionError('Your PR tab must have aria-selected="true" on first load')


def smoke_draft_isolation(page) -> None:
    page.get_by_role("tab", name="Valid core intent (EP-2)").click()
    page.get_by_role("button", name="Run check").click()
    page.locator("#verdict-pill .status-PASS").wait_for(timeout=15000)
    page.get_by_role("tab", name="Your PR").click()
    if page.locator("#verdict-section").is_visible():
        raise AssertionError("verdict visible after switching to Your PR without rerun")


def main() -> int:
    if not DIST.joinpath("index.html").is_file():
        print("Missing dist/guard-space — run node scripts/build-guard-space.mjs first", file=sys.stderr)
        return 1

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print(
            "Install playwright: python3 -m pip install playwright && playwright install chromium webkit",
            file=sys.stderr,
        )
        return 1

    httpd, base = serve()
    failures = []
    shot_dir = Path(os.environ.get("CURSOR_ARTIFACTS", "/opt/cursor/artifacts"))
    shot_dir.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        for browser_name in ("chromium", "webkit"):
            browser = p.chromium.launch() if browser_name == "chromium" else p.webkit.launch()
            for width, label in ((1280, "desktop"), (375, "mobile")):
                context = browser.new_context(viewport={"width": width, "height": 900})
                try:
                    page = prepare_page(context, base)
                    smoke_initial_tab_selected(page)
                    smoke_quarantine(page)
                    page = prepare_page(context, base)
                    smoke_pass(page)
                    if browser_name == "chromium" and label == "desktop":
                        page = prepare_page(context, base)
                        try:
                            smoke_draft_isolation(page)
                        except AssertionError as exc:
                            failures.append(f"{browser_name}/{label}: {exc}")
                        page = prepare_page(context, base)
                        smoke_quarantine(page)
                        page.screenshot(path=str(shot_dir / "guard-space-missing-intent-quarantine.png"))
                    if browser_name == "chromium" and label == "mobile":
                        page = prepare_page(context, base)
                        smoke_pass(page)
                        page.screenshot(path=str(shot_dir / "guard-space-valid-core-pass-mobile.png"))
                except Exception as exc:  # noqa: BLE001
                    failures.append(f"{browser_name}/{label}: {exc}")
                finally:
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