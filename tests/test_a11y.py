"""Automated WCAG 2.1 AA audit with axe-core, plus keyboard focus visibility."""
import pytest

from conftest import PAGES, VIEWPORTS, scroll_through

AXE_URL = "https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js"


def run_axe(page):
    try:
        page.add_script_tag(url=AXE_URL)
    except Exception as exc:  # offline machine
        pytest.skip(f"axe-core could not be loaded: {exc}")
    return page.evaluate(
        """async () => {
            // The map is a third-party Google iframe: leave it out, and do not wait
            // for it to answer axe's cross-frame messages (that can hang the audit).
            const r = await axe.run({ exclude: [['iframe']] }, {
                runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
                iframes: false,
            });
            return r.violations.map(v => ({
                id: v.id, impact: v.impact, help: v.help,
                nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ')),
            }));
        }"""
    )


@pytest.mark.parametrize("viewport", VIEWPORTS)
@pytest.mark.parametrize("path", PAGES + ["404.html"])
def test_no_axe_violations(make_page, path, viewport):
    page = make_page(path, viewport)
    scroll_through(page)
    violations = run_axe(page)
    serious = [v for v in violations if v["impact"] in ("serious", "critical")]
    assert serious == [], f"{path} ({viewport}): {serious}"
    minor = [v for v in violations if v["impact"] not in ("serious", "critical")]
    assert minor == [], f"{path} ({viewport}) minor issues: {minor}"


def test_axe_with_dialogs_open(make_page):
    page = make_page("index.html", promo=True)
    page.wait_for_selector("dialog.promo[open]", timeout=4000)
    serious = [v for v in run_axe(page) if v["impact"] in ("serious", "critical")]
    assert serious == [], serious

    page = make_page("campus-life.html")
    page.locator(".gallery__open").first.click()
    serious = [v for v in run_axe(page) if v["impact"] in ("serious", "critical")]
    assert serious == [], serious


def test_form_errors_pass_axe(make_page):
    page = make_page("admissions.html")
    page.locator("form#enquiry [data-submit]").click()
    serious = [v for v in run_axe(page) if v["impact"] in ("serious", "critical")]
    assert serious == [], serious


@pytest.mark.parametrize("path", ["index.html", "academics.html", "admissions.html", "campus-life.html", "facilities.html", "contact.html"])
def test_every_focusable_element_shows_focus(make_page, path):
    """Tab through the page; each focused element must change visually (outline or box-shadow)."""
    page = make_page(path)
    missing = page.evaluate(
        """() => {
            const sel = 'a[href], button:not([disabled]), input:not([type=hidden]), select, textarea, summary, [tabindex="0"]';
            const els = [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null && !e.closest('[aria-hidden=true]'));
            const bad = [];
            for (const el of els) {
                el.blur();
                const before = getComputedStyle(el);
                // Stretched card links draw their ring on ::after, which covers the whole card
                const b = [before.boxShadow, before.outlineStyle, before.backgroundColor, before.borderColor,
                           getComputedStyle(el, '::after').boxShadow].join('|');
                el.focus({ focusVisible: true });
                if (document.activeElement !== el) continue;
                const after = getComputedStyle(el);
                const a = [after.boxShadow, after.outlineStyle, after.backgroundColor, after.borderColor,
                           getComputedStyle(el, '::after').boxShadow].join('|');
                // .chip shows focus on its label child
                const child = el.querySelector('.chip__label');
                const childFocus = child && getComputedStyle(child).outlineStyle !== 'none';
                if (a === b && !childFocus) bad.push(el.outerHTML.slice(0, 90));
            }
            return bad;
        }"""
    )
    assert missing == [], f"No visible focus style on: {missing}"
