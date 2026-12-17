"""Static checks on the built HTML: structure, SEO, accessibility basics, assets."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path

import pytest

from conftest import PAGES

ALL_PAGES = PAGES + ["404.html"]


class Doc(HTMLParser):
    """Collects the bits of a page the checks below need."""

    def __init__(self):
        super().__init__()
        self.tags = []          # (tag, attrs)
        self.headings = []      # (level, text)
        self.title = ""
        self.ld_json = []
        self._stack = []
        self._text = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.tags.append((tag, attrs))
        if tag in ("h1", "h2", "h3", "h4", "h5", "h6", "title") or (tag == "script" and attrs.get("type") == "application/ld+json"):
            self._stack.append(tag)
            self._text = []

    def handle_endtag(self, tag):
        if self._stack and self._stack[-1] == tag:
            self._stack.pop()
            text = " ".join("".join(self._text).split())
            if tag == "title":
                self.title = text
            elif tag == "script":
                self.ld_json.append("".join(self._text))
            else:
                self.headings.append((int(tag[1]), text))

    def handle_data(self, data):
        if self._stack:
            self._text.append(data)


def parse(dist: Path, name: str) -> Doc:
    doc = Doc()
    doc.feed((dist / name).read_text(encoding="utf-8"))
    return doc


def test_all_pages_and_support_files_built(built_site):
    for name in ALL_PAGES + ["sitemap.xml", "robots.txt", "site.webmanifest", "favicon.ico",
                             "apple-touch-icon.png", "assets/css/main.css", "assets/js/main.js"]:
        assert (built_site / name).exists(), f"{name} missing from dist/"


def test_sitemap_lists_every_public_page_and_not_404(built_site):
    xml = (built_site / "sitemap.xml").read_text(encoding="utf-8")
    locs = re.findall(r"<loc>([^<]+)</loc>", xml)
    assert len(locs) == len(PAGES)
    assert not any("404" in loc for loc in locs)
    assert "Sitemap:" in (built_site / "robots.txt").read_text(encoding="utf-8")


def test_manifest_is_valid_json(built_site):
    manifest = json.loads((built_site / "site.webmanifest").read_text(encoding="utf-8"))
    for icon in manifest["icons"]:
        assert (built_site / icon["src"]).exists()


@pytest.mark.parametrize("name", ALL_PAGES)
def test_one_h1_and_no_skipped_heading_levels(built_site, name):
    doc = parse(built_site, name)
    levels = [level for level, _ in doc.headings]
    assert levels.count(1) == 1, f"{name}: expected one <h1>, found {levels.count(1)}"
    for prev, cur in zip(levels, levels[1:]):
        assert cur <= prev + 1, f"{name}: heading jumps from h{prev} to h{cur}"
    assert all(text for _, text in doc.headings), f"{name}: empty heading"


@pytest.mark.parametrize("name", ALL_PAGES)
def test_seo_meta(built_site, name):
    doc = parse(built_site, name)
    metas = {(a.get("name") or a.get("property")): a.get("content") for t, a in doc.tags if t == "meta"}
    html_tag = next(a for t, a in doc.tags if t == "html")
    assert html_tag.get("lang") == "en-IN"
    assert 20 <= len(doc.title) <= 90, f"{name}: title length {len(doc.title)}"
    assert 50 <= len(metas["description"]) <= 200, f"{name}: description length {len(metas['description'])}"
    assert metas["viewport"].startswith("width=device-width")
    assert metas["og:image"].endswith("admissions-poster.jpg")
    assert any(t == "link" and a.get("rel") == "canonical" for t, a in doc.tags)
    expected_robots = "noindex, follow" if name == "404.html" else "index, follow"
    assert metas["robots"] == expected_robots


def test_titles_are_unique(built_site):
    titles = [parse(built_site, n).title for n in PAGES]
    assert len(set(titles)) == len(titles)


@pytest.mark.parametrize("name", ALL_PAGES)
def test_structured_data_is_valid(built_site, name):
    doc = parse(built_site, name)
    assert doc.ld_json, f"{name}: no JSON-LD"
    data = json.loads(doc.ld_json[0])
    assert data["@type"] == "School"
    assert data["address"]["addressLocality"] == "Nizamabad"


@pytest.mark.parametrize("name", ALL_PAGES)
def test_images_have_alt_and_dimensions(built_site, name):
    doc = parse(built_site, name)
    for tag, attrs in doc.tags:
        if tag == "img":
            assert "alt" in attrs, f"{name}: <img src={attrs.get('src')}> has no alt"
            assert attrs.get("width") and attrs.get("height"), f"{name}: {attrs.get('src')} lacks width/height (layout shift)"


@pytest.mark.parametrize("name", ALL_PAGES)
def test_form_controls_have_labels(built_site, name):
    doc = parse(built_site, name)
    label_for = {a.get("for") for t, a in doc.tags if t == "label"}
    for tag, attrs in doc.tags:
        if tag in ("input", "select", "textarea") and attrs.get("type") != "hidden":
            assert attrs.get("id") in label_for or attrs.get("aria-label"), f"{name}: unlabeled {tag} {attrs.get('name')}"


@pytest.mark.parametrize("name", ALL_PAGES)
def test_external_links_are_safe(built_site, name):
    doc = parse(built_site, name)
    for tag, attrs in doc.tags:
        if tag == "a" and attrs.get("target") == "_blank":
            assert "noopener" in (attrs.get("rel") or ""), f"{name}: target=_blank without rel=noopener"


def test_old_svg_logo_is_gone_and_official_crest_is_used(built_site):
    assert not (built_site / "assets/img/logo.svg").exists()
    for name in ALL_PAGES:
        html = (built_site / name).read_text(encoding="utf-8")
        assert "logo.svg" not in html
        assert "assets/img/logo-200.webp" in html


def test_page_weight_budget(built_site):
    """Images must stay web-sized: nothing over 300 KB, CSS under 60 KB."""
    for img in (built_site / "assets/img").iterdir():
        assert img.stat().st_size < 300 * 1024, f"{img.name} is {img.stat().st_size // 1024} KB"
    assert (built_site / "assets/css/main.css").stat().st_size < 60 * 1024
