"""Shared fixtures: build the site once, serve dist/ on a free port, share one browser."""
import os
import socket
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"

PAGES = [
    "index.html",
    "about.html",
    "academics.html",
    "facilities.html",
    "campus-life.html",
    "admissions.html",
    "contact.html",
]

VIEWPORTS = {
    "mobile": {"width": 390, "height": 844},
    "desktop": {"width": 1440, "height": 900},
}


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def built_site() -> Path:
    subprocess.run(["node", "scripts/build.mjs", "--quiet"], cwd=ROOT, check=True)
    return DIST


@pytest.fixture(scope="session")
def base_url(built_site):
    port = _free_port()
    env = {**os.environ, "PORT": str(port)}
    proc = subprocess.Popen(["node", "scripts/serve.mjs"], cwd=ROOT, env=env,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    url = f"http://127.0.0.1:{port}"
    for _ in range(50):
        try:
            urllib.request.urlopen(url + "/index.html", timeout=1)
            break
        except Exception:
            time.sleep(0.1)
    else:
        proc.kill()
        raise RuntimeError("Static server did not start")
    yield url
    proc.kill()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def make_page(browser, base_url):
    """Factory: open a fresh page. promo=False suppresses the admissions pop-up."""
    contexts = []

    def _make(path="index.html", viewport="desktop", promo=False, reduced_motion=True):
        ctx = browser.new_context(
            viewport=VIEWPORTS[viewport],
            reduced_motion="reduce" if reduced_motion else "no-preference",
            has_touch=viewport == "mobile",
        )
        contexts.append(ctx)
        page = ctx.new_page()
        page.console_errors = []
        page.failed_requests = []
        page.on("console", lambda m: page.console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page.console_errors.append(str(e)))
        page.on("requestfailed", lambda r: page.failed_requests.append(r.url))
        if not promo:
            page.add_init_script("window.DPS_DISABLE_PROMO = true")
        page.goto(f"{base_url}/{path}", wait_until="networkidle")
        page.wait_for_function("document.documentElement.dataset.ready === 'true'")
        return page

    yield _make
    for ctx in contexts:
        ctx.close()


def scroll_through(page):
    """Scroll to the bottom in steps so lazy images load."""
    page.evaluate(
        """async () => {
            const step = window.innerHeight * 0.8;
            for (let y = 0; y < document.body.scrollHeight; y += step) {
                window.scrollTo(0, y);
                await new Promise(r => setTimeout(r, 60));
            }
            window.scrollTo(0, 0);
        }"""
    )
    # The embedded Google map keeps fetching tiles, so "network idle" may never arrive
    # on pages that show it. Wait for our own images instead.
    try:
        page.wait_for_load_state("networkidle", timeout=8000)
    except Exception:
        pass
    page.wait_for_function(
        "[...document.images].filter(i => i.getClientRects().length && (i.loading !== 'lazy' || i.getBoundingClientRect().top < innerHeight)).every(i => i.complete)",
        timeout=15000,
    )
