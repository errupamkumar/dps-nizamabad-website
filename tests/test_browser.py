"""Functional tests in a real browser (Chromium via Playwright)."""
import re
import urllib.error
import urllib.request
from urllib.parse import unquote

import pytest
from playwright.sync_api import expect

from conftest import PAGES, VIEWPORTS, scroll_through

EXTERNAL_OK = ("google.com/maps", "maps.google")


# ---------------------------------------------------------------- every page

@pytest.mark.parametrize("viewport", VIEWPORTS)
@pytest.mark.parametrize("path", PAGES)
def test_page_loads_cleanly(make_page, path, viewport):
    page = make_page(path, viewport)
    scroll_through(page)
    assert page.console_errors == [], f"Console errors on {path}: {page.console_errors}"
    local_failures = [u for u in page.failed_requests if not any(x in u for x in EXTERNAL_OK)]
    assert local_failures == [], f"Failed requests on {path}: {local_failures}"
    broken = page.evaluate(
        "[...document.images].filter(i => !i.closest('dialog:not([open])') && !i.matches('.hero__slide:not(.is-active, .is-ready)')).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.currentSrc || i.src)"
    )
    assert broken == [], f"Images failed to load on {path}: {broken}"


@pytest.mark.parametrize("width", [320, 390, 768, 1024, 1280, 1440, 1920])
@pytest.mark.parametrize("path", PAGES)
def test_no_horizontal_overflow(browser, base_url, path, width):
    ctx = browser.new_context(viewport={"width": width, "height": 900})
    page = ctx.new_page()
    page.add_init_script("window.DPS_DISABLE_PROMO = true")
    page.goto(f"{base_url}/{path}", wait_until="networkidle")
    overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    ctx.close()
    assert overflow <= 0, f"{path} scrolls sideways by {overflow}px at {width}px wide"


@pytest.mark.parametrize("path,label", [
    ("index.html", "Home"), ("about.html", "About"), ("academics.html", "Academics"),
    ("facilities.html", "Facilities"), ("campus-life.html", "Campus life"),
    ("admissions.html", "Admissions"), ("contact.html", "Contact"),
])
def test_current_page_is_marked_in_navigation(make_page, path, label):
    page = make_page(path)
    current = page.locator('.nav__link[aria-current="page"]')
    expect(current).to_have_count(1)
    expect(current).to_have_text(label)


def test_every_nav_link_navigates(make_page, base_url):
    page = make_page("index.html")
    hrefs = page.eval_on_selector_all(".nav__link", "els => els.map(e => e.getAttribute('href'))")
    assert len(hrefs) == 7
    for href in hrefs:
        with urllib.request.urlopen(f"{base_url}/{href}") as res:
            assert res.status == 200


# ---------------------------------------------------------------- header

def test_mobile_menu_opens_closes_and_traps_nothing(make_page):
    page = make_page("index.html", "mobile")
    toggle = page.locator(".nav-toggle")
    nav = page.locator("#site-nav")
    expect(nav).to_be_hidden()
    expect(toggle).to_have_attribute("aria-expanded", "false")

    toggle.click()
    expect(toggle).to_have_attribute("aria-expanded", "true")
    expect(nav).to_be_visible()
    expect(page.locator(".nav__link").first).to_be_focused()

    page.keyboard.press("Escape")
    expect(toggle).to_have_attribute("aria-expanded", "false")
    expect(nav).to_be_hidden()
    expect(toggle).to_be_focused()

    # Clicking outside closes it too
    toggle.click()
    page.mouse.click(200, 700)
    expect(nav).to_be_hidden()


def test_mobile_menu_link_navigates(make_page):
    page = make_page("index.html", "mobile")
    page.locator(".nav-toggle").click()
    page.locator(".nav__link", has_text="Academics").click()
    page.wait_for_url(re.compile(r"academics\.html$"))
    expect(page.locator("h1")).to_contain_text("Academics")


def test_desktop_shows_nav_without_toggle(make_page):
    page = make_page("index.html", "desktop")
    expect(page.locator(".nav-toggle")).to_be_hidden()
    expect(page.locator("#site-nav")).to_be_visible()


def test_header_compacts_on_scroll(make_page):
    page = make_page("about.html")
    header = page.locator(".site-header")
    expect(header).not_to_have_class(re.compile("is-scrolled"))
    page.mouse.wheel(0, 600)
    expect(header).to_have_class(re.compile("is-scrolled"))
    box = header.bounding_box()
    assert box["y"] == 0, "header should stick to the top"


def test_skip_link_moves_focus_to_main(make_page):
    page = make_page("about.html")
    page.keyboard.press("Tab")
    skip = page.locator(".skip-link")
    expect(skip).to_be_focused()
    expect(skip).to_be_in_viewport()
    page.keyboard.press("Enter")
    assert page.evaluate("location.hash") == "#main"


# ---------------------------------------------------------------- promo pop-up

def test_promo_shows_on_every_home_visit(make_page):
    page = make_page("index.html", promo=True)
    dialog = page.locator("dialog.promo")
    expect(dialog).to_be_visible(timeout=4000)
    page.wait_for_function("document.querySelector('.promo__poster').naturalWidth > 0")
    expect(page.locator(".promo__close")).to_be_visible()
    page.locator(".promo__close").click()
    expect(dialog).to_be_hidden()

    page.reload()
    expect(dialog).to_be_visible(timeout=4000)


def test_promo_reopens_from_corner_button(make_page):
    page = make_page("index.html", promo=True)
    dialog = page.locator("dialog.promo")
    launcher = page.get_by_role("button", name=re.compile("Admissions 2027"))
    expect(dialog).to_be_visible(timeout=4000)
    page.get_by_role("button", name="Maybe later").click()
    expect(dialog).to_be_hidden()
    expect(launcher).to_be_visible()
    launcher.click()
    expect(dialog).to_be_visible()
    page.mouse.click(5, 5)  # backdrop closes it
    expect(dialog).to_be_hidden()
    expect(launcher).to_be_focused()


def test_promo_corner_button_available_when_auto_open_is_off(make_page):
    page = make_page("index.html")  # automatic opening disabled for tests
    page.wait_for_timeout(1600)
    expect(page.locator("dialog.promo")).to_be_hidden()
    page.get_by_role("button", name=re.compile("Admissions 2027")).click()
    expect(page.locator("dialog.promo")).to_be_visible()


def test_promo_closes_with_escape_and_cta_goes_to_form(make_page):
    page = make_page("index.html", promo=True)
    dialog = page.locator("dialog.promo")
    expect(dialog).to_be_visible(timeout=4000)
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()

    page2 = make_page("index.html", promo=True)
    expect(page2.locator("dialog.promo")).to_be_visible(timeout=4000)
    page2.locator("[data-close-link]").click()
    page2.wait_for_url(re.compile(r"admissions\.html#enquiry$"))
    expect(page2.locator("form#enquiry")).to_be_visible()


def test_promo_only_on_home_page(make_page):
    page = make_page("about.html", promo=True)
    page.wait_for_timeout(2000)
    assert page.locator("dialog").count() == 0


# ---------------------------------------------------------------- academics tabs

def test_tabs_click_and_keyboard(make_page):
    page = make_page("academics.html")
    tabs = page.locator('[role="tab"]')
    expect(tabs).to_have_count(4)
    expect(page.locator("#pre-primary")).to_be_visible()
    expect(page.locator("#primary")).to_be_hidden()

    tabs.nth(2).click()
    expect(tabs.nth(2)).to_have_attribute("aria-selected", "true")
    expect(page.locator("#middle")).to_be_visible()
    expect(page.locator("#pre-primary")).to_be_hidden()

    page.keyboard.press("ArrowRight")
    expect(tabs.nth(3)).to_be_focused()
    expect(page.locator("#secondary")).to_be_visible()
    page.keyboard.press("ArrowRight")  # wraps
    expect(tabs.nth(0)).to_be_focused()
    page.keyboard.press("End")
    expect(tabs.nth(3)).to_have_attribute("aria-selected", "true")
    page.keyboard.press("Home")
    expect(tabs.nth(0)).to_have_attribute("aria-selected", "true")
    # Only the active tab is in the tab order
    assert page.eval_on_selector_all('[role="tab"]', "els => els.filter(e => e.tabIndex === 0).length") == 1


@pytest.mark.parametrize("stage", ["pre-primary", "primary", "middle", "secondary"])
def test_deep_link_opens_stage(make_page, stage):
    page = make_page(f"academics.html#{stage}")
    expect(page.locator(f"#{stage}")).to_be_visible()
    expect(page.locator(f'[aria-controls="{stage}"]')).to_have_attribute("aria-selected", "true")


# ---------------------------------------------------------------- gallery

def test_gallery_filters(make_page):
    page = make_page("campus-life.html")
    items = page.locator(".gallery__item:visible")
    expect(items).to_have_count(15)
    for label, count in [("Sport", 3), ("Classrooms and labs", 3), ("Arts and music", 1), ("Campus", 8), ("All photos", 15)]:
        page.get_by_role("button", name=label, exact=True).click()
        expect(items).to_have_count(count)
        expect(page.get_by_role("button", name=label, exact=True)).to_have_attribute("aria-pressed", "true")
    expect(page.locator("[data-gallery-status]")).to_have_text("Showing 15 of 15 photos")


def test_lightbox_navigation_and_focus_return(make_page):
    page = make_page("campus-life.html")
    page.get_by_role("button", name="Sport", exact=True).click()
    opener = page.locator(".gallery__item:visible .gallery__open").first
    opener.click()
    lightbox = page.locator("dialog.lightbox")
    expect(lightbox).to_be_visible()
    expect(page.locator(".lightbox__counter")).to_have_text("1 of 3")
    expect(page.locator(".lightbox__caption")).to_have_text("Football on the main field")
    page.wait_for_function("document.querySelector('.lightbox__img').naturalWidth > 0")

    page.locator("[data-next]").click()
    expect(page.locator(".lightbox__counter")).to_have_text("2 of 3")
    expect(page.locator(".lightbox__caption")).to_have_text("Putting practice on the mini golf course")
    page.keyboard.press("ArrowLeft")
    expect(page.locator(".lightbox__counter")).to_have_text("1 of 3")
    page.keyboard.press("ArrowLeft")  # wraps backwards
    expect(page.locator(".lightbox__counter")).to_have_text("3 of 3")
    page.keyboard.press("ArrowRight")  # wraps forwards
    expect(page.locator(".lightbox__counter")).to_have_text("1 of 3")

    page.keyboard.press("Escape")
    expect(lightbox).to_be_hidden()
    expect(opener).to_be_focused()


def test_lightbox_close_button(make_page):
    page = make_page("campus-life.html", "mobile")
    page.locator(".gallery__open").first.click()
    expect(page.locator("dialog.lightbox")).to_be_visible()
    page.get_by_role("button", name="Close photo viewer").click()
    expect(page.locator("dialog.lightbox")).to_be_hidden()


# ---------------------------------------------------------------- FAQ

def test_faq_accordion_is_exclusive(make_page):
    page = make_page("admissions.html")
    items = page.locator(".faq__item")
    expect(items).to_have_count(6)
    items.nth(0).locator("summary").click()
    expect(items.nth(0)).to_have_attribute("open", "")
    expect(items.nth(0).locator(".faq__a")).to_be_visible()
    items.nth(2).locator("summary").click()
    expect(items.nth(2)).to_have_attribute("open", "")
    expect(items.nth(0)).not_to_have_attribute("open", "")


# ---------------------------------------------------------------- enquiry form

def fill_valid(form, phone="98765 43210"):
    form.locator('[name="parentName"]').fill("Anita Reddy")
    form.locator('[name="phone"]').fill(phone)
    form.locator('[name="email"]').fill("anita@example.com")
    form.locator('[name="childName"]').fill("Arjun")
    form.locator('[name="grade"]').select_option("Grade III")
    form.locator('[name="consent"]').check()


@pytest.mark.parametrize("path,form_id", [("admissions.html", "enquiry"), ("contact.html", "contact-enquiry")])
def test_form_blocks_empty_submit(make_page, path, form_id):
    page = make_page(path)
    form = page.locator(f"form#{form_id}")
    form.locator("[data-submit]").click()
    invalid = form.locator('[aria-invalid="true"]')
    expect(invalid).to_have_count(5)  # parent, phone, child, grade, consent
    expect(form.locator('[name="parentName"]')).to_be_focused()
    expect(form.locator(f"#{form_id}-phone-error")).to_have_text("Enter a mobile number so we can call you back.")
    expect(form.locator("[data-result]")).to_be_hidden()


def test_form_live_revalidation_clears_errors(make_page):
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    form.locator("[data-submit]").click()
    name = form.locator('[name="parentName"]')
    expect(name).to_have_attribute("aria-invalid", "true")
    name.fill("Anita Reddy")
    expect(name).to_have_attribute("aria-invalid", "false")
    expect(form.locator("#enquiry-parent-error")).to_be_hidden()


@pytest.mark.parametrize("phone,ok", [
    ("98765 43210", True), ("+91 98765 43210", True), ("09876543210", True), ("919876543210", True),
    ("12345", False), ("5876543210", False), ("98765-4321", False), ("abcdefghij", False),
])
def test_phone_validation(make_page, phone, ok):
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    fill_valid(form, phone)
    form.locator("[data-submit]").click()
    expect(form.locator('[name="phone"]')).to_have_attribute("aria-invalid", "false" if ok else "true")


def test_email_and_dob_validation(make_page):
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    fill_valid(form)
    form.locator('[name="email"]').fill("not-an-email")
    form.locator('[name="dob"]').fill("1999-01-01")
    form.locator("[data-submit]").click()
    expect(form.locator('[name="email"]')).to_have_attribute("aria-invalid", "true")
    expect(form.locator('[name="dob"]')).to_have_attribute("aria-invalid", "true")
    form.locator('[name="email"]').fill("")
    form.locator('[name="dob"]').fill("2021-06-15")
    form.locator("[data-submit]").click()
    expect(form.locator("[data-result]")).to_be_visible()


def test_form_without_endpoint_offers_whatsapp_and_email(make_page):
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    fill_valid(form)
    form.locator('[name="message"]').fill("Interested in transport from Armoor Road.")
    form.locator("[data-submit]").click()
    result = form.locator("[data-result]")
    expect(result).to_be_visible()
    expect(result).to_be_focused()
    expect(result).to_contain_text("One last step")
    ref = result.locator(".enquiry__ref").inner_text()
    assert re.fullmatch(r"DPSN-2728-[A-Z0-9]{4}", ref)

    wa = unquote(result.locator('[data-action="whatsapp"]').get_attribute("href"))
    assert wa.startswith("https://wa.me/919876543210?text=")
    for expected in [ref, "Anita Reddy", "+91 9876543210", "Arjun", "Grade III", "Armoor Road"]:
        assert expected in wa
    assert result.locator('[data-action="whatsapp"]').get_attribute("rel") == "noopener"

    mail = unquote(result.locator('[data-action="email"]').get_attribute("href"))
    assert mail.startswith("mailto:admissions@dpsnizamabad.edu.in?subject=Admission enquiry " + ref)


def test_form_with_endpoint_success(make_page):
    page = make_page("admissions.html")
    received = []
    page.route("**/fake-endpoint", lambda route: (received.append(route.request.post_data_json),
                                                 route.fulfill(status=200, body="{}")))
    page.evaluate("document.querySelector('form#enquiry').dataset.endpoint = '/fake-endpoint'")
    form = page.locator("form#enquiry")
    fill_valid(form)
    form.locator("[data-submit]").click()
    expect(form.locator("[data-result]")).to_contain_text("Enquiry sent")
    assert received and received[0]["parentName"] == "Anita Reddy"
    assert received[0]["phone"] == "9876543210" and received[0]["consent"] is True
    assert "company" not in received[0]
    expect(form.locator('[name="parentName"]')).to_have_value("")  # form reset


def test_form_with_endpoint_failure_keeps_details(make_page):
    page = make_page("contact.html")
    page.route("**/fake-endpoint", lambda route: route.fulfill(status=500, body="error"))
    page.evaluate("document.querySelector('form#contact-enquiry').dataset.endpoint = '/fake-endpoint'")
    form = page.locator("form#contact-enquiry")
    fill_valid(form)
    form.locator("[data-submit]").click()
    result = form.locator("[data-result]")
    expect(result).to_contain_text("Your enquiry was not sent")
    expect(result).to_have_attribute("role", "alert")
    expect(result.locator('[data-action="whatsapp"]')).to_be_visible()
    expect(form.locator('[name="parentName"]')).to_have_value("Anita Reddy")
    expect(form.locator("[data-submit]")).to_be_enabled()


def test_honeypot_submission_is_dropped(make_page):
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    fill_valid(form)
    page.evaluate("document.querySelector('#enquiry-company').value = 'spam co'")
    form.locator("[data-submit]").click()
    expect(form.locator("[data-result]")).to_be_hidden()


# ---------------------------------------------------------------- misc

def test_poster_download_link(make_page, base_url):
    page = make_page("admissions.html")
    link = page.get_by_role("link", name="Download the poster")
    assert link.get_attribute("download")
    with urllib.request.urlopen(f"{base_url}/{link.get_attribute('href')}") as res:
        assert res.headers["Content-Type"] == "image/jpeg"


def test_facility_chips_jump_to_sections(make_page):
    page = make_page("index.html")
    page.locator(".hero .chip", has_text="Skating rink").click()
    page.wait_for_url(re.compile(r"facilities\.html#skating$"))
    expect(page.locator("#skating")).to_be_in_viewport()


def test_unknown_url_serves_404_page(base_url, browser):
    with pytest.raises(urllib.error.HTTPError) as err:
        urllib.request.urlopen(f"{base_url}/no/such/page")
    assert err.value.code == 404
    ctx = browser.new_context()
    page = ctx.new_page()
    page.goto(f"{base_url}/no/such/page", wait_until="networkidle")
    expect(page.locator("h1")).to_have_text("This page is not here")
    # Root-relative assets still load from a nested path
    assert page.evaluate("getComputedStyle(document.body).fontFamily").startswith('Mukta')
    page.get_by_role("link", name="Go to the home page").click()
    page.wait_for_url(re.compile(r"/index\.html$"))
    ctx.close()


def test_footer_year_is_current(make_page):
    page = make_page("index.html")
    year = page.evaluate("new Date().getFullYear()")
    expect(page.locator("[data-year]")).to_have_text(str(year))


def test_works_without_javascript(browser, base_url):
    """Content must stay usable if JS fails: all stage panels and FAQ answers are reachable."""
    ctx = browser.new_context(java_script_enabled=False)
    page = ctx.new_page()
    page.goto(f"{base_url}/academics.html")
    for stage in ["pre-primary", "primary", "middle", "secondary"]:
        expect(page.locator(f"#{stage}")).to_be_visible()
    page.goto(f"{base_url}/admissions.html")
    page.locator(".faq__item summary").first.click()
    expect(page.locator(".faq__a").first).to_be_visible()
    page.goto(f"{base_url}/campus-life.html")
    expect(page.locator(".gallery__item")).to_have_count(15)
    ctx.close()


# ---------------------------------------------------------------- campus photos, facilities list, map

def test_home_hero_campus_slideshow(make_page):
    for device in ("desktop", "mobile"):
        page = make_page("index.html", device)
        expect(page.locator("h1")).to_have_text("Give your child the perfect start to a bright and successful future")
        expect(page.locator(".hero .hero__plate, .hero .ribbon")).to_have_count(0)  # admissions notice lives in the pop-up only
        expect(page.locator(".hero__slide")).to_have_count(5)
        page.wait_for_function("document.querySelector('.hero__slide.is-active').naturalWidth > 0")
        assert "campus-atrium" in page.locator(".hero__slide.is-active").evaluate("el => el.currentSrc")
        expect(page.locator(".hero__actions").get_by_role("link", name="Admission enquiry")).to_have_attribute("href", "admissions.html#enquiry")
        expect(page.locator(".hero__actions a[href^='tel:']")).to_be_visible()


def test_hero_slideshow_controls(make_page):
    page = make_page("index.html")  # reduced motion: starts paused
    pause = page.locator(".hero__pause")
    expect(pause).to_have_attribute("aria-label", "Play slideshow")
    dots = page.locator(".hero__dot")
    expect(dots).to_have_count(5)
    expect(dots.nth(0)).to_have_attribute("aria-current", "true")
    dots.nth(2).click()
    expect(page.locator(".hero__slide.is-active")).to_have_attribute("data-label", "The tree-lined walkway")
    expect(dots.nth(2)).to_have_attribute("aria-current", "true")
    expect(dots.nth(0)).not_to_have_attribute("aria-current", "true")
    pause.click()
    expect(pause).to_have_attribute("aria-label", "Pause slideshow")


def test_hero_slideshow_autoplays_and_pauses(make_page):
    page = make_page("index.html", reduced_motion=False)
    active = page.locator(".hero__slide.is-active")
    expect(active).to_have_attribute("data-label", "The central atrium")
    expect(active).to_have_attribute("data-label", "The main building and football field", timeout=9000)
    page.locator(".hero__pause").click()
    expect(page.locator(".hero__pause")).to_have_attribute("aria-label", "Play slideshow")
    page.wait_for_timeout(6800)
    expect(active).to_have_attribute("data-label", "The main building and football field")


@pytest.mark.parametrize("path", ["index.html", "facilities.html"])
def test_facility_list_has_all_eleven(make_page, path):
    page = make_page(path)
    items = page.locator(".amenities__item")
    expect(items).to_have_count(11)
    for name in ("Spacious, well-ventilated classrooms", "Modern teaching aids", "Computer labs with internet",
                 "Library", "Infirmary", "Playgrounds, indoor games and mini golf", "Arts, crafts, dance and music",
                 "Audio-visual room", "Transport throughout Nizamabad", "Skating rink", "Aerobics"):
        expect(page.locator(".amenities__title", has_text=name)).to_have_count(1)
    for icon in page.locator(".amenities__icon use").all():
        href = icon.get_attribute("href")
        assert page.locator(href).count() == 1, f"missing icon {href}"


def test_facility_card_whole_card_is_clickable(make_page):
    page = make_page("facilities.html")
    card = page.locator(".amenities__item", has=page.locator(".amenities__title", has_text="Skating rink"))
    card.scroll_into_view_if_needed()
    box = card.bounding_box()
    page.mouse.click(box["x"] + 12, box["y"] + box["height"] - 12)  # bottom-left corner, away from the title
    expect(page).to_have_url(re.compile(r"facilities\.html#skating$"))


def test_photo_band_text_readable_over_photo(make_page):
    page = make_page("index.html")
    band = page.locator(".photo-band")
    band.scroll_into_view_if_needed()
    page.wait_for_function("document.querySelector('.photo-band__bg').naturalWidth > 0")
    overlay = band.evaluate("el => getComputedStyle(el, '::before').backgroundImage")
    assert "linear-gradient" in overlay


def test_contact_map_points_to_campus(make_page):
    page = make_page("contact.html")
    frame = page.locator(".location__map iframe")
    frame.scroll_into_view_if_needed()
    expect(frame).to_have_attribute("src", re.compile("google"))
    src = frame.get_attribute("src")
    assert "18.631877899169922" in src and "78.17317199707031" in src and "output=embed" in src
    directions = page.locator(".find-us").get_by_role("link", name=re.compile("Get directions"))
    assert "destination=18.631877899169922" in directions.get_attribute("href")
    expect(page.locator(".find-us").get_by_role("link", name=re.compile("Open in Google Maps"))).to_have_attribute("target", "_blank")


def test_home_shows_campus_map(make_page):
    page = make_page("index.html")
    frame = page.locator(".location__map iframe")
    frame.scroll_into_view_if_needed()
    expect(frame).to_be_visible()
    expect(frame).to_have_attribute("src", re.compile("18.631877899169922"))
    assert frame.bounding_box()["height"] >= 300


def test_club_cards(make_page):
    page = make_page("campus-life.html")
    cards = page.locator(".club-card")
    expect(cards).to_have_count(6)
    for card in cards.all():
        icon = card.locator(".club-card__icon").bounding_box()
        box = card.bounding_box()
        assert abs((icon["x"] + icon["width"] / 2) - (box["x"] + box["width"] / 2)) < 2, "icon is centred"
        assert icon["y"] < card.locator(".club-card__title").bounding_box()["y"], "icon sits above the title"


def test_footer_social_links_and_credit(make_page):
    page = make_page("contact.html")
    footer = page.locator("footer")
    for name in ("Facebook", "Instagram", "YouTube"):
        link = footer.get_by_role("link", name=re.compile(name))
        expect(link).to_have_attribute("target", "_blank")
        expect(link.locator("use")).to_have_attribute("href", f"#i-{name.lower()}")
    credit = footer.get_by_role("link", name=re.compile("SRM ECO Tech"))
    expect(credit).to_have_attribute("href", "https://srmecotech.com/")
    expect(footer.locator(".site-footer__bottom")).to_contain_text("Powered by SRM ECO Tech")


@pytest.mark.parametrize("viewport", ["desktop", "mobile"])
def test_corner_button_does_not_cover_slideshow_controls(make_page, viewport):
    page = make_page("index.html", viewport)
    launcher = page.locator(".promo-launch").bounding_box()
    for el in page.locator(".hero__pause, .hero__dot").all():
        if not el.is_visible():
            continue
        box = el.bounding_box()
        overlap = not (box["x"] + box["width"] <= launcher["x"] or launcher["x"] + launcher["width"] <= box["x"]
                       or box["y"] + box["height"] <= launcher["y"] or launcher["y"] + launcher["height"] <= box["y"])
        assert not overlap, "the Admissions button covers a slideshow control"


# ---------------------------------------------------------------- journeys, contact steps, brand logos

def test_footer_has_brand_logos_and_no_contact_strip(make_page):
    page = make_page("contact.html")  # the one page that shows all four logos
    expect(page.locator(".contact-strip")).to_have_count(0)
    for name, colour in {"facebook": "#0866ff", "instagram": "#ig-gradient", "youtube": "#f00", "whatsapp": "#25d366"}.items():
        assert colour in page.locator(f"#i-{name}").evaluate("e => e.innerHTML"), f"{name} logo lost its brand colour"


def test_teaching_journey_lights_up_on_scroll(make_page):
    page = make_page("about.html", reduced_motion=False)
    journey = page.locator(".journey")
    expect(journey.locator(".journey__step")).to_have_count(4)
    expect(journey.locator(".is-on")).to_have_count(0)
    start = page.locator("[data-bus]").get_attribute("transform")
    journey.evaluate("e => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - 150, behavior: 'instant' })")
    expect(journey.locator(".is-on")).to_have_count(4)
    assert page.locator("[data-bus]").get_attribute("transform") != start, "the bus moved"


def test_teaching_journey_is_complete_with_reduced_motion(make_page):
    page = make_page("about.html")
    expect(page.locator(".journey.is-live")).to_have_count(0)


def test_next_stop_link_opens_stage_and_keeps_focus(make_page):
    page = make_page("academics.html")
    page.locator("#pre-primary .stage__next").click()
    expect(page.locator("#primary")).to_be_visible()
    expect(page.locator("#pre-primary")).to_be_hidden()
    expect(page.locator("#tab-primary")).to_be_focused()
    assert page.url.endswith("#primary")


@pytest.mark.parametrize("now,expected", [
    ("2026-12-21T04:30:00Z", "Open now, until 4:00 pm"),             # Monday 10:00 in India
    ("2026-12-21T03:00:00Z", "Closed now, opens today at 9:00 am"),  # Monday 08:30
    ("2026-12-21T10:30:00Z", "Closed now, opens tomorrow at 9:00 am"),  # Monday 16:00
    ("2026-12-19T12:00:00Z", "Closed now, opens on Monday at 9:00 am"),  # Saturday 17:30
])
def test_office_status_uses_school_time(browser, base_url, now, expected):
    ctx = browser.new_context(timezone_id="America/New_York")
    page = ctx.new_page()
    page.clock.set_fixed_time(now)
    page.goto(f"{base_url}/contact.html", wait_until="domcontentloaded")
    expect(page.locator("[data-hours]")).to_have_text(expected)
    ctx.close()


def test_copy_email_button(make_page):
    page = make_page("contact.html")
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    button = page.locator("[data-copy]")
    button.click()
    expect(button).to_have_text("Copied")
    assert page.evaluate("navigator.clipboard.readText()") == "admissions@dpsnizamabad.edu.in"


# ---------------------------------------------------------------- speed

@pytest.mark.parametrize("path", PAGES)
def test_first_view_is_light_and_first_party(browser, base_url, path):
    """Opening a page must not wait on other websites or download what is not needed yet."""
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    page.add_init_script("window.DPS_DISABLE_PROMO = true")
    sizes = {}
    page.on("response", lambda r: sizes.__setitem__(r.url, int(r.headers.get("content-length") or 0) or len(r.body())))
    page.goto(f"{base_url}/{path}", wait_until="networkidle")
    outside = [u for u in sizes if not u.startswith(base_url)]
    assert outside == [], f"{path} waits for other sites: {outside}"
    total = sum(sizes.values()) // 1024
    ctx.close()
    assert total < 750, f"{path} downloads {total} KB (uncompressed) before any scrolling"


def test_slideshow_fetches_photos_as_needed(make_page):
    page = make_page("index.html")  # reduced motion: paused
    fetched = "performance.getEntriesByType('resource').filter(e => /campus-(atrium|field|walkway|entrance|grounds)/.test(e.name)).length"
    assert page.evaluate(fetched) == 1
    page.locator(".hero__dot").nth(2).click()
    expect(page.locator(".hero__slide.is-active")).to_have_attribute("data-label", "The tree-lined walkway")
    assert page.evaluate(fetched) == 2


def test_every_icon_added_by_the_form_exists(make_page):
    """The build drops unused icons, so the ones the form adds later must survive."""
    page = make_page("admissions.html")
    form = page.locator("form#enquiry")
    fill_valid(form)
    form.locator("[data-submit]").click()
    result = form.locator("[data-result]")
    expect(result).to_be_visible()
    assert result.locator("use").count() >= 2
    for use in result.locator("use").all():
        assert page.locator(use.get_attribute("href")).count() == 1, f"missing icon {use.get_attribute('href')}"
