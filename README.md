<<<<<<< HEAD
# The Delhi Public School Nizamabad — Official Website

Responsive, bilingual (English / हिन्दी), light-and-dark-theme web experience for **The Delhi Public School Nizamabad** (*Under the AEGIS of Delhi Public Secondary Education Organization — D.P.S.E*).

## Features

- **Authentic Brand Palette & Theme Modes**:
  - **Light Mode**: DPS Forest Green (`#006B38`), Deep Navy (`#1B2452`), Golden Yellow (`#F7D117`), Crisp White (`#FFFFFF`), and Soft Sky (`#F2F6FC`).
  - **Dark Mode**: Deep Midnight Slate (`#090E1A`), Luminous Emerald (`#10B981`), and Gold (`#FACC15`) with `localStorage` persistence and system preference detection.
- **Full Bilingual Support (English & हिन्दी)**:
  - Instant header language switcher (`dps_lang` persisted in `localStorage`) translating navigation, hero copy, stats, facilities, academic wings, testimonials, FAQs, form labels/placeholders, validation messages, and submission confirmations.
- **Interactive Background Carousels**:
  - **Hero Background Carousel**: Full-bleed crossfading campus photographs with subtle Ken Burns zoom, synchronized slide preview card, animated 6-second progress bar, dot indicators, prev/next controls, and pause-on-hover.
  - **Testimonials Background Carousel**: Crossfading atmospheric campus backdrop behind parent testimonials with manual and automatic cycling.
- **Interactive Modules**:
  - Auto-rotating campus notice ticker bar.
  - Filterable campus facilities grid (`All`, `Sports & Outdoors`, `STEM & Classrooms`, `Arts & Transport`) with detailed modal inspection.
  - Academic Wings stage switcher (`Pre-Primary`, `Primary`, `Middle`, `Secondary`).
  - Campus Life gallery with full-screen prev/next Lightbox and keyboard (`Escape`, `ArrowLeft`, `ArrowRight`) navigation.
  - Quick Admission FAQs accordion and 2027-28 Admission Enquiry form with validation and bilingual confirmation reference ID (`DPSNZB-2027-XXXX`).

## Project Structure

```text
dps-nizamabad/
├── index.html
├── README.md
└── assets/
    ├── app.js
    ├── i18n.js
    ├── styles.css
    └── img/
        ├── admissions-promo.jpg
        ├── logo.svg
        ├── campus-hero.jpg
        ├── modern-classroom.jpg
        ├── smart-labs.jpg
        └── sports-golf.jpg
```

## Running Locally

Because `index.html` loads local scripts and images cleanly over HTTP, serve the directory with any static web server:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8765/index.html` in your browser.
=======
# dps-nizamabad-website
Static website for The Delhi Public School Nizamabad (D.P.S.E) - Admissions Open 2027-28
>>>>>>> 0e53c55a2d39610a4a5d175a42daf25fb462ac32
