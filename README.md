# The Delhi Public School Nizamabad: website

Static website for **The Delhi Public School Nizamabad** (under the aegis of the Delhi Public Secondary
Education Organization, D.P.S.E), built around the 2027–28 admissions campaign.

The visual language comes straight from the admissions poster: forest green and signal yellow, the navy
serif wordmark, the red "registration" ribbon, slanted photo panels and the icon tags for the six
signature facilities. The official D.P.S.E crest is cut from the poster artwork.

## Quick start

Requires **Node.js 18+**. No `npm install` is needed: the build has zero dependencies.

```bash
npm run dev      # build, serve on http://127.0.0.1:8080 and rebuild on every save
npm run build    # production build into dist/
npm run serve    # serve an existing dist/ build
```

Deploy the **`dist/`** folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages, cPanel).
Point the host's 404 page at `404.html`.

## Pages

| Page | File | What it does |
| --- | --- | --- |
| Home | `src/pages/index.html` | Poster-style hero, facility tags, stages, facilities mosaic, admission steps, admissions pop-up |
| About | `src/pages/about.html` | Who we are, vision, mission, crest and motto, values, teaching cycle, Principal's message |
| Academics | `src/pages/academics.html` | Tabbed stages (Pre-primary to Senior secondary), teaching approach, co-curricular |
| Facilities | `src/pages/facilities.html` | The six signature facilities in detail, safety and support |
| Campus life | `src/pages/campus-life.html` | Filterable photo gallery with lightbox, clubs, school-year events |
| Admissions | `src/pages/admissions.html` | Process, age eligibility, documents, FAQs, enquiry form, poster download |
| Contact | `src/pages/contact.html` | Phone, WhatsApp, email, hours, enquiry form, map |
| 404 | `src/pages/404.html` | Friendly not-found page |

## Project structure

```text
dps-nizamabad/
├── assets-source/          Original artwork (poster, campus photos). Not deployed.
├── public/                 Copied as-is to dist/ (favicons, web manifest)
├── scripts/
│   ├── build.mjs           Zero-dependency static site builder + link checker
│   ├── serve.mjs           Local server with --watch rebuilds
│   └── optimize_images.py  Turns assets-source/ into web-ready WebP + favicons
├── src/
│   ├── data/site.json      Single source of truth: name, phones, email, session, nav
│   ├── layouts/base.html   <head>, SEO/Open Graph/JSON-LD, header and footer slots
│   ├── partials/           Reusable blocks: header, footer, page-hero, enquiry-form, cta-band, ...
│   ├── pages/              One file per page
│   └── assets/
│       ├── css/            settings/ → base/ → layout/ → components/ → pages/ (bundled by build)
│       ├── js/main.js      Loads only the modules a page uses (data-module="...")
│       ├── js/modules/     header, tabs, gallery, enquiry-form, promo, journey, contact, map
│       ├── icons.svg       Inline SVG icon sprite
│       └── img/            Optimised images (generated)
├── tests/                  pytest + Playwright QA suite
└── docs/QA-REPORT.md       Latest QA report, with screenshots in docs/qa-screenshots/
```

## Everyday edits

**Change a phone number, email, session or admission status.** Edit `src/data/site.json`. Every page,
the footer, the structured data and the form's WhatsApp/email fallback update on the next build.

**Edit page text.** Open the page in `src/pages/`. Each starts with a header holding its `title` and
meta `description`.

**Add a page.** Create `src/pages/new-page.html` with a `<!--page {...} -->` header, then add it to `nav`
in `site.json` if it belongs in the menu. The sitemap updates automatically.

**Add or replace photos.** Put the original in `assets-source/`, add a line to `PHOTOS` in
`scripts/optimize_images.py`, then run `npm run images` (needs Python with Pillow).
Campus views live in `assets-source/Images/` and are listed in `CAMPUS_VIEWS`; each is cropped
to 16:9 and saved at 640, 1024 and 1600 px wide (`campus-front-1024.webp` and so on).

**Map and directions.** The campus pin comes from `lat`, `lng`, `mapUrl`, `mapEmbed` and
`directionsUrl` in `src/data/site.json`. Change them there and the contact page map, the
footer links and the search-engine data all update.

**Social links and footer credit.** The Facebook, Instagram and YouTube addresses are in
`social` in `src/data/site.json` (they point to the sites' home pages until the school's own
accounts exist). The "Powered by" credit is `poweredBy` in the same file.

The logos are the brand-coloured `i-facebook`, `i-instagram`, `i-youtube` and `i-whatsapp` symbols in
`src/assets/icons.svg`.

**Speed.** Each page carries its own styles and only the icons it uses, fonts are served from
`src/assets/fonts/`, and every photo has a smaller AVIF version, made by `npm run images` and offered by the build
automatically. The build also adds a `?v=` hash to photos, styles and scripts so `vercel.json` can let browsers keep them for a
year. On another host, set the same `Cache-Control` rules. The Google map and the later slideshow
photos load only when needed.

**Office hours.** The wording is `hours` in `src/data/site.json`. The "Open now" line on the contact
page uses `officeHours` next to it (days 0 to 6 from Sunday, 24-hour times), so change both together.
It does not know about holidays.

**Journey sections.** "How we teach" (about) and the contact steps use `components/journey.css` with
`modules/journey.js`. Each stop's icon gesture is set by `journey__disc--wave`, `--write`, `--raise`,
`--care`, `--shake` or `--cheer`. The stage picker on the academics page is `components/tabs.css`.

**Home page slideshow.** The campus photos behind the home page message are the
`hero__slide` images at the top of `src/pages/index.html`; add, remove or reorder them there.
They change every six seconds, pause with the button under them, and stay still for visitors
who have reduced motion turned on.

**Facilities list.** The eleven facilities shown on the home and facilities pages are in
`src/partials/facility-list.html`.

### Template syntax

| Token | Meaning |
| --- | --- |
| `{{site.phone1}}` | Value from `site.json` |
| `{{page.title}}` | Value from the page header |
| `{{> page-hero title="..." image="..."}}` | Include a partial with arguments |
| `{{icon:phone}}` | Inline icon from `icons.svg` |
| `{{root}}` | Path prefix to the site root |

The build **fails** on an unknown variable, a missing partial or icon, a broken internal link, a link to a
missing `#anchor`, or a duplicate `id`, so mistakes never reach the live site.

## Admission enquiry form

The site is static, so the form needs somewhere to send enquiries:

- **With an endpoint (recommended):** set `"formEndpoint"` in `site.json` to a URL that accepts a JSON
  `POST` (Formspree, Getform, a Google Apps Script web app, or the school's CRM). The parent sees
  "Enquiry sent" with a reference number such as `DPSN-2728-K7QX`.
- **Without an endpoint (current setting):** after validation the parent gets one-tap **Send on WhatsApp**
  and **Send by email** buttons with the enquiry already written, addressed to the school.

Validation covers required fields, Indian mobile numbers (`98765 43210`, `+91…`, `0…`), email format,
date of birth range and consent. A hidden honeypot field drops spam bots.

## Quality checks

```bash
pip install pytest playwright && python -m playwright install chromium   # once
npm test
```

185 automated checks: build output, SEO metadata, heading order, alt text, labels, structured data,
image budgets, every page at 2 viewports with no console errors or broken images, no sideways scrolling
from 320 to 1920 px, every interactive feature, keyboard focus, and an axe-core WCAG 2.1 AA audit.
See [docs/QA-REPORT.md](docs/QA-REPORT.md).

## Browser support

Current Chrome, Edge, Firefox and Safari (desktop and mobile). Uses native `<dialog>`, `<details>`,
ES modules and CSS `clip-path`. Without JavaScript, all content remains readable: academic stages
stack, FAQs still open, and the gallery still shows every photo.
