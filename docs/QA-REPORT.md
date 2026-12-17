# QA report: The Delhi Public School Nizamabad website

| | |
| --- | --- |
| **Build tested** | Static site v1.0.0 (`dist/` from `npm run build`) |
| **Date** | 17 December 2026 |
| **Result** | **185 of 185 automated checks passed.** 16 defects found during QA, all fixed and re-tested. |
| **Browser engine** | Chromium 153 (Playwright), Windows 11 |
| **Viewports** | 320, 390, 768, 1024, 1280, 1440, 1920 px wide |
| **Re-run** | `npm test` (see README) |

## 1. Summary

All 7 pages and the 404 page build without errors. Every internal link and anchor resolves. Pages load with
no console errors and no broken images, nothing scrolls sideways from 320 to 1920 px, and every interactive
feature works with mouse, touch and keyboard. An axe-core WCAG 2.1 AA audit reports **zero violations**
on every page at both mobile and desktop sizes, including with dialogs open and with form errors showing.

Before the site goes live, the school needs to confirm the content listed in [section 7](#7-content-the-school-must-confirm-before-launch),
and choose where enquiry forms are delivered ([section 8](#8-known-limitations)).

## 2. Results by area

| Area | Checks | Passed | What was verified |
| --- | ---: | ---: | --- |
| Build and SEO | 54 | 54 | All pages and support files built; sitemap (7 URLs, 404 excluded); robots.txt; web manifest; one `<h1>` per page and no skipped heading levels; unique titles; meta description and title lengths; canonical, Open Graph and `robots` tags; School JSON-LD parses; every image has `alt`, `width` and `height`; every form control has a label; `target="_blank"` links use `rel="noopener"`; old SVG logo fully removed; image and CSS size budgets |
| Page health | 14 | 14 | 7 pages × mobile and desktop: no console errors, no failed requests, every image loads after scrolling |
| Responsive layout | 49 | 49 | 7 pages × 7 widths: no horizontal scrolling |
| Navigation | 12 | 12 | Active page marked with `aria-current`; all menu links return 200; mobile menu opens, closes on Escape, outside click and link click, returns focus; desktop menu always visible; sticky header compacts on scroll; skip link |
| Admissions pop-up | 3 | 3 | Opens on the home page after 1.5 s; closes with ×, Escape, "Maybe later" and backdrop; does not reappear in the same session; "Register your interest" goes to the form; absent on other pages |
| Academics tabs | 5 | 5 | Click, Arrow keys (with wrap), Home and End; one tab in the tab order; deep links `#pre-primary`, `#primary`, `#middle`, `#secondary` open the right stage |
| Gallery | 3 | 3 | Five filters show the correct counts; lightbox opens, previous and next, arrow keys wrap, Escape closes and returns focus to the photo; close button on mobile |
| FAQs | 1 | 1 | Opens and closes; only one answer open at a time |
| Enquiry form | 16 | 16 | Empty submit flags all 5 required fields and focuses the first; errors clear as they are fixed; 8 phone formats (4 valid, 4 invalid); email and date of birth rules; without an endpoint, WhatsApp and email buttons contain every detail and a `DPSN-2728-XXXX` reference; with an endpoint, success resets the form and the JSON payload is correct; on server failure, details are kept and fallbacks are offered; honeypot drops bot submissions. Tested on both Admissions and Contact pages |
| Other | 6 | 6 | Poster download is a real JPEG; facility tags jump to the right section; unknown URLs return HTTP 404 with a working page; footer year is current; content remains usable with JavaScript turned off |
| Accessibility | 22 | 22 | axe-core WCAG 2.0/2.1 A and AA plus best practice on 8 pages × 2 viewports, with dialogs open, and with form errors; visible keyboard focus on every focusable element of 4 key pages |
| **Total** | **185** | **185** | |

## 3. Defects found and fixed during QA

| # | Severity | Defect | Fix | Found by |
| ---: | --- | --- | --- | --- |
| 1 | High | Mobile menu button had no accessible name below 480 px, so screen readers announced only "button" | Added `aria-label="Main menu"` | axe audit |
| 2 | High | Admissions page scrolled sideways by 65 px on 320 px phones (long email address in the side panel) | Grid columns set to `minmax(0, 1fr)`; long links wrap | Overflow test |
| 3 | High | Home page scrolled sideways on 320 and 390 px phones (decorative yellow block behind the photo) | Section clips its own overflow | Overflow test |
| 4 | Medium | Top contact bar sat outside any page landmark (all pages) | Marked as a labelled region | axe audit |
| 5 | Medium | Two `<aside>` landmarks nested inside a section on Admissions | Changed to plain containers | axe audit |
| 6 | Medium | Home page meta description was 215 characters and would be cut off in Google results | Rewritten to 161 characters | SEO test |
| 7 | Medium | Crest PNG was 316 KB | Palette-compressed to 53 KB; About page uses a 56 KB WebP | Size budget |
| 8 | Medium | Contact page jumped from one `<h2>` to another inside a list (heading order) | Contact labels changed to `<h3>` | Code review |
| 9 | Low | Email address showed in the phone-sized top bar (CSS specificity) | Selector corrected | Visual review |
| 10 | Low | Spacing utilities were overridden by the list reset; "How to apply" steps touched the intro text | Utilities made authoritative | Visual review |
| 11 | Low | Vision and mission cards were squeezed side by side in a half-width column | Stacked | Visual review |
| 12 | Low | Value icons misaligned with one-line descriptions | Grid rows fixed | Visual review |
| 13 | Low | On phones, the hero's yellow stripe ran behind the outline phone button | Stripes kept inside the photo block | Visual review |
| 14 | Low | "2027–28" and the reference number broke across two lines | Non-breaking join and `nowrap` | Visual review |
| 15 | Low | Lightbox image had no `width`/`height` | Added | Static test |
| 16 | Low | 404 meta description too short (49 characters) | Expanded | SEO test |

## 4. Accessibility

- **axe-core 4.10, WCAG 2.1 AA + best practice: 0 violations** on all pages, mobile and desktop.
- Keyboard: skip link, visible focus ring on every control, tabs follow the WAI-ARIA pattern, dialogs use
  native `<dialog>` (focus is held inside and returned on close), Escape closes menu and dialogs.
- Forms: every field has a visible label, required and optional are written out, errors are tied to fields
  with `aria-describedby` and `aria-invalid`, and the result message is announced (`role="status"` or `alert`).
- Motion: the one entrance animation is switched off for visitors who prefer reduced motion.
- Colour: text contrast passes AA throughout (checked by axe).

## 5. Performance

Measured on the local server after scrolling each page so that every lazy image loads.

| Page | Site assets | HTML | Requests | DOM ready | Load |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home | 515 KB | 31 KB | 14 | 320 ms | 732 ms |
| About | 378 KB | 27 KB | 8 | 349 ms | 717 ms |
| Academics | 183 KB | 32 KB | 8 | 383 ms | 749 ms |
| Facilities | 544 KB | 31 KB | 12 | 292 ms | 654 ms |
| Campus life | 546 KB | 30 KB | 15 | 294 ms | 682 ms |
| Admissions | 425 KB | 34 KB | 9 | 294 ms | 800 ms |
| Contact | 329 KB | 26 KB | 9 | 293 ms | 1,528 ms (Google Map) |

- The original artwork (4.0 MB) was converted to WebP at the sizes each layout needs: 1.6 MB for every image on the site combined, and no page loads more than about 550 KB.
- One 41 KB CSS file and a 1.4 KB JavaScript loader; feature code loads only on the pages that use it.
- Images below the fold load lazily; every image has dimensions, so the layout does not jump.
- Figures above are local-network timings; real-world timings depend on the host. A CDN host
  (Netlify, Cloudflare Pages) is recommended.

## 6. Screenshots

Full-page captures at desktop (1440 px, shown at half size) and mobile (390 px) are in
[`qa-screenshots/`](qa-screenshots/).

| State | File |
| --- | --- |
| Admissions pop-up, desktop and mobile | `state-desktop-promo-popup.jpg`, `state-mobile-promo-popup.jpg` |
| Mobile menu open | `state-mobile-menu-open.jpg` |
| Form with validation errors | `state-form-validation-errors.jpg` |
| Form after a valid submission | `state-form-submitted.jpg` |
| Gallery lightbox on a phone | `state-mobile-lightbox.jpg` |
| Academics, deep link to Middle school | `state-desktop-academics-tab.jpg` |
| 404 page | `state-desktop-404.jpg` |

## 7. Content the school must confirm before launch

The design and functions are complete. The items below were written as sensible drafts and must be checked
by the school, because parents will rely on them.

| Item | Where | Current text | Action |
| --- | --- | --- | --- |
| Phone numbers | `site.json` | +91 98765 43210 / 43211 (as printed on the poster) | Confirm they are real; these follow a common sample pattern |
| Email and domain | `site.json` | admissions@dpsnizamabad.edu.in, www.dpsnizamabad.edu.in | Confirm the mailbox exists and the domain is registered |
| Street address and map | `site.json`, Contact | City only (Nizamabad, Telangana) | Supply full address and map pin |
| Office hours | `site.json` | Monday to Saturday, 9:00 am to 4:00 pm | Confirm |
| Board of affiliation, subjects, streams | Academics | General wording; note says it will be confirmed in the prospectus | Supply board (e.g. CBSE) and subject lists |
| Age eligibility | Admissions | Indicative table, as on 31 March 2027 | Confirm the cut-off date and ages |
| Documents checklist | Admissions | 10 common documents | Confirm |
| Admission process | Home, Admissions | Interaction for Nursery–I; assessment from Grade II | Confirm |
| Principal's message | About | Unsigned draft ("The Principal") | Supply approved message, name and photo |
| Facility details | Facilities | e.g. "female attendant on every bus", coached golf, skating instructor, science labs, library, health room | Confirm each claim |
| Clubs and events | Campus life | Typical clubs and festivals | Confirm |
| Social media | Footer | None shown | Supply links if wanted |
| Logo artwork | Site-wide | Crest cut from the 1024 px poster: sharp up to about 120 px wide | Supply the original vector (SVG/AI/PDF) for print and large displays |

## 8. Known limitations

1. **Enquiry delivery.** The site is static. Until `formEndpoint` in `site.json` is set to a form service or
   CRM webhook, parents complete their enquiry by WhatsApp or email (one tap, pre-filled). This was tested
   and works, but a form service gives the school a single inbox and records.
2. **Map.** The Google Map is a third-party embed showing the city centre until a precise address is supplied.
   It was excluded from the accessibility audit because it is Google's content.
3. **Photos.** The campus photos supplied with the project are used throughout. Real event photos can be added
   to the gallery by placing them in `assets-source/` and running `npm run images`.
4. **Browsers.** Automated tests ran in Chromium. The code uses only features supported by current Chrome,
   Edge, Firefox and Safari; a manual pass on an iPhone (Safari) and an Android phone is recommended before launch.
