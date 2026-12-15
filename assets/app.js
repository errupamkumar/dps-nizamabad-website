/**
 * The Delhi Public School Nizamabad — Interactive UI, Bilingual i18n, Theme & Carousels
 */
(function () {
  'use strict';

  const STORAGE_KEYS = {
    theme: 'dps_theme',
    lang: 'dps_lang',
    promoDismissed: 'dps_promo_dismissed'
  };

  const TONE_CLASSES = {
    gold: {
      pillIcon: 'text-dps-gold',
      cardIconBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-dps-gold border-amber-200/70 dark:border-amber-800/60',
      badge: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-dps-gold'
    },
    green: {
      pillIcon: 'text-emerald-300',
      cardIconBg: 'bg-dps-greenLight dark:bg-emerald-950/50 text-dps-green dark:text-dps-emerald border-dps-green/15 dark:border-emerald-800/60',
      badge: 'bg-dps-greenLight text-dps-green dark:bg-emerald-950/80 dark:text-dps-emerald'
    }
  };

  const state = {
    lang: localStorage.getItem(STORAGE_KEYS.lang) === 'hi' ? 'hi' : 'en',
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    heroIndex: 0,
    heroPaused: false,
    heroTimer: null,
    tickerIndex: 0,
    tickerTimer: null,
    testimonialIndex: 0,
    testimonialTimer: null,
    facilityFilter: 'all',
    academicWingIndex: 0,
    openFaqIndex: 0,
    lightboxIndex: 0,
    lastSubmittedEnquiry: null
  };

  const $ = (id) => document.getElementById(id);

  function getTranslation() {
    const dict = window.I18N || {};
    return dict[state.lang] || dict.en;
  }

  function resolvePath(obj, path) {
    return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  /* ==========================================================================
     Theme Management (Light / Dark)
     ========================================================================== */
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
    localStorage.setItem(STORAGE_KEYS.theme, state.theme);
    updateThemeLabel();
  }

  function updateThemeLabel() {
    const t = getTranslation();
    const labelEl = $('theme-toggle-text');
    if (labelEl && t?.nav) {
      labelEl.textContent = state.theme === 'dark' ? t.nav.themeLight : t.nav.themeDark;
    }
  }

  /* ==========================================================================
     Static Translation & Form Placeholders
     ========================================================================== */
  function applyStaticTranslations() {
    const t = getTranslation();
    if (!t) return;

    document.documentElement.lang = state.lang;
    if (t.metaTitle) {
      document.title = t.metaTitle;
    }

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const value = resolvePath(t, el.getAttribute('data-i18n'));
      if (typeof value === 'string') {
        el.textContent = value;
      }
    });

    const langLabel = $('lang-toggle-label');
    if (langLabel && t.nav?.langLabel) {
      langLabel.textContent = t.nav.langLabel;
    }

    updateThemeLabel();
    syncFormTranslations(t);
  }

  function syncFormTranslations(t) {
    const labels = t.admissions?.labels;
    if (!labels) return;

    const placeholderMap = {
      'parent-name': labels.parentPh,
      'student-name': labels.studentPh,
      'phone-input': labels.phonePh,
      'email-input': labels.emailPh,
      'notes-input': labels.notesPh
    };

    Object.entries(placeholderMap).forEach(([id, placeholder]) => {
      const input = $(id);
      if (input && placeholder) {
        input.placeholder = placeholder;
      }
    });

    const gradeSelect = $('grade-select');
    if (gradeSelect) {
      const previousValue = gradeSelect.value;
      const defaultOpt = `<option value="">${escapeHtml(labels.gradeDefault)}</option>`;
      const optionsHtml = (labels.grades || [])
        .map((g) => `<option value="${escapeHtml(g.value)}">${escapeHtml(g.label)}</option>`)
        .join('');
      gradeSelect.innerHTML = defaultOpt + optionsHtml;
      if (previousValue) {
        gradeSelect.value = previousValue;
      }
    }

    if (state.lastSubmittedEnquiry) {
      renderEnquirySummary(state.lastSubmittedEnquiry);
    }
  }

  /* ==========================================================================
     Utility Notice Ticker
     ========================================================================== */
  function renderTicker() {
    const t = getTranslation();
    const el = $('notice-ticker');
    const items = t?.utility?.tickerItems || [];
    if (!el || !items.length) return;

    const idx = state.tickerIndex % items.length;
    el.style.opacity = '0';
    setTimeout(() => {
      el.textContent = items[idx];
      el.style.opacity = '1';
    }, 150);
  }

  function startTickerTimer() {
    clearInterval(state.tickerTimer);
    state.tickerTimer = setInterval(() => {
      const items = getTranslation()?.utility?.tickerItems || [];
      if (items.length > 1) {
        state.tickerIndex = (state.tickerIndex + 1) % items.length;
        renderTicker();
      }
    }, 4500);
  }

  /* ==========================================================================
     Hero Background Carousel & Highlights
     ========================================================================== */
  function renderHeroPills() {
    const container = $('hero-pills-grid');
    const pills = getTranslation()?.hero?.pills || [];
    if (!container) return;

    container.innerHTML = pills
      .map((pill) => {
        const tone = TONE_CLASSES[pill.tone] || TONE_CLASSES.green;
        return `
          <div class="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md border border-white/15 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-white">
            <i data-lucide="${escapeHtml(pill.icon)}" class="w-4 h-4 shrink-0 ${tone.pillIcon}"></i>
            <span class="truncate">${escapeHtml(pill.label)}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderHeroCarouselStructure() {
    const bgContainer = $('hero-bg-carousel');
    const previewContainer = $('hero-preview-stack');
    const dotsContainer = $('hero-dots');
    const slides = getTranslation()?.hero?.slides || [];
    if (!bgContainer || !dotsContainer || !slides.length) return;

    bgContainer.innerHTML = slides
      .map(
        (slide, idx) => `
          <div class="hero-slide ${idx === state.heroIndex ? 'is-active' : ''}" data-hero-slide="${idx}">
            <img src="${escapeHtml(slide.image)}" alt="${escapeHtml(slide.title)}" class="w-full h-full object-cover" loading="eager" />
          </div>
        `
      )
      .join('');

    if (previewContainer) {
      previewContainer.innerHTML = slides
        .map(
          (slide, idx) => `
            <img
              src="${escapeHtml(slide.image)}"
              alt="${escapeHtml(slide.title)}"
              data-hero-preview="${idx}"
              loading="eager"
              class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ${
                idx === state.heroIndex ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }"
            />
          `
        )
        .join('');
    }

    dotsContainer.innerHTML = slides
      .map(
        (slide, idx) => `
          <button
            type="button"
            role="tab"
            aria-selected="${idx === state.heroIndex ? 'true' : 'false'}"
            aria-label="${escapeHtml(slide.title)}"
            data-hero-dot="${idx}"
            class="h-2 rounded-full transition-all ${idx === state.heroIndex ? 'w-7 bg-dps-gold' : 'w-2 bg-white/40 hover:bg-white/70'}"
          ></button>
        `
      )
      .join('');

    updateHeroActiveSlide(false);
  }

  function updateHeroActiveSlide(resetProgress = true) {
    const slides = getTranslation()?.hero?.slides || [];
    if (!slides.length) return;

    if (state.heroIndex >= slides.length) {
      state.heroIndex = 0;
    }

    const slide = slides[state.heroIndex];
    document.querySelectorAll('[data-hero-slide]').forEach((el, idx) => {
      el.classList.toggle('is-active', idx === state.heroIndex);
    });

    document.querySelectorAll('[data-hero-preview]').forEach((img, idx) => {
      const active = idx === state.heroIndex;
      img.classList.toggle('opacity-100', active);
      img.classList.toggle('opacity-0', !active);
      img.classList.toggle('pointer-events-none', !active);
    });

    document.querySelectorAll('[data-hero-dot]').forEach((dot, idx) => {
      const active = idx === state.heroIndex;
      dot.setAttribute('aria-selected', String(active));
      dot.className = `h-2 rounded-full transition-all ${
        active ? 'w-7 bg-dps-gold' : 'w-2 bg-white/40 hover:bg-white/70'
      }`;
    });

    const badgeEl = $('hero-slide-badge');
    const counterEl = $('hero-slide-counter');
    const titleEl = $('hero-slide-title');
    const subtitleEl = $('hero-slide-subtitle');

    if (badgeEl) badgeEl.textContent = slide.badge;
    if (counterEl) {
      counterEl.textContent = `${String(state.heroIndex + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    }
    if (titleEl) titleEl.textContent = slide.title;
    if (subtitleEl) subtitleEl.textContent = slide.subtitle;

    if (resetProgress) {
      restartHeroProgressBar();
    }
  }

  function restartHeroProgressBar() {
    const bar = $('hero-progress-bar');
    if (!bar) return;
    bar.classList.remove('slide-progress-active');
    void bar.offsetWidth;
    bar.classList.add('slide-progress-active');
    bar.classList.toggle('slide-progress-paused', state.heroPaused);
  }

  function setHeroSlide(nextIndex) {
    const slides = getTranslation()?.hero?.slides || [];
    if (!slides.length) return;
    state.heroIndex = (nextIndex + slides.length) % slides.length;
    updateHeroActiveSlide(true);
    startHeroTimer();
  }

  function startHeroTimer() {
    clearInterval(state.heroTimer);
    state.heroTimer = setInterval(() => {
      if (!state.heroPaused) {
        setHeroSlide(state.heroIndex + 1);
      }
    }, 6000);
  }

  /* ==========================================================================
     Stats & About Cards
     ========================================================================== */
  function renderStats() {
    const container = $('stats-grid');
    const stats = getTranslation()?.stats || [];
    if (!container) return;

    container.innerHTML = stats
      .map(
        (item) => `
          <div class="flex items-center gap-3.5 p-2 sm:p-3 rounded-xl">
            <div class="w-11 h-11 rounded-xl bg-dps-greenLight dark:bg-emerald-950/60 text-dps-green dark:text-dps-emerald flex items-center justify-center shrink-0">
              <i data-lucide="${escapeHtml(item.icon)}" class="w-5 h-5"></i>
            </div>
            <div>
              <p class="font-serif-display font-extrabold text-xl sm:text-2xl text-dps-navy dark:text-white leading-none">${escapeHtml(item.value)}</p>
              <p class="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">${escapeHtml(item.label)}</p>
            </div>
          </div>
        `
      )
      .join('');
  }

  function renderAboutCards() {
    const container = $('about-cards-grid');
    const cards = getTranslation()?.about?.cards || [];
    if (!container) return;

    container.innerHTML = cards
      .map(
        (card) => `
          <div class="card-elevate p-4 rounded-xl bg-dps-sky/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
            <div class="w-9 h-9 rounded-lg bg-dps-greenLight dark:bg-emerald-950/70 text-dps-green dark:text-dps-emerald flex items-center justify-center">
              <i data-lucide="${escapeHtml(card.icon)}" class="w-4 h-4"></i>
            </div>
            <h3 class="font-bold text-sm text-dps-navy dark:text-white">${escapeHtml(card.title)}</h3>
            <p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(card.desc)}</p>
          </div>
        `
      )
      .join('');
  }

  /* ==========================================================================
     Facilities Filter, Cards & Modal
     ========================================================================== */
  function renderFacilityFilters() {
    const container = $('facility-filters');
    const filters = getTranslation()?.facilities?.filters || [];
    if (!container) return;

    container.innerHTML = filters
      .map((f) => {
        const active = f.id === state.facilityFilter;
        const cls = active
          ? 'bg-dps-green dark:bg-dps-emerald text-white dark:text-slate-950 border-dps-green dark:border-dps-emerald shadow-sm'
          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-dps-green dark:hover:border-dps-emerald';
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${active}"
            data-facility-filter="${escapeHtml(f.id)}"
            class="px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-all ${cls}"
          >
            ${escapeHtml(f.label)}
          </button>
        `;
      })
      .join('');
  }

  function renderFacilitiesGrid() {
    const container = $('facilities-grid');
    const facilities = getTranslation()?.facilities;
    if (!container || !facilities) return;

    const items = (facilities.items || []).filter(
      (item) => state.facilityFilter === 'all' || item.category === state.facilityFilter
    );

    container.innerHTML = items
      .map((item) => {
        const tone = TONE_CLASSES[item.tone] || TONE_CLASSES.green;
        return `
          <article class="card-elevate group bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-xl flex flex-col">
            <div class="relative h-48 overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
              <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-sm ${tone.badge}">
                ${escapeHtml(item.categoryLabel)}
              </span>
            </div>
            <div class="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div class="space-y-2">
                <div class="flex items-center gap-2.5">
                  <span class="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${tone.cardIconBg}">
                    <i data-lucide="${escapeHtml(item.icon)}" class="w-4 h-4"></i>
                  </span>
                  <h3 class="font-serif-display font-bold text-lg text-dps-navy dark:text-white">${escapeHtml(item.title)}</h3>
                </div>
                <p class="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(item.summary)}</p>
              </div>
              <button
                type="button"
                data-open-facility="${escapeHtml(item.id)}"
                class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-dps-green dark:text-dps-emerald hover:underline pt-1 self-start"
              >
                <span>${escapeHtml(facilities.ctaView)}</span>
                <i data-lucide="arrow-right" class="w-4 h-4"></i>
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function openFacilityModal(facilityId) {
    const items = getTranslation()?.facilities?.items || [];
    const item = items.find((entry) => entry.id === facilityId);
    const modal = $('facility-modal');
    if (!item || !modal) return;

    $('modal-img').src = item.image;
    $('modal-img').alt = item.title;
    $('modal-badge').textContent = item.categoryLabel;
    $('modal-title').textContent = item.title;
    $('modal-desc').textContent = item.summary;
    $('modal-points').innerHTML = (item.highlights || [])
      .map(
        (point) => `
          <li class="flex items-start gap-2">
            <i data-lucide="check-circle-2" class="w-4 h-4 text-dps-green dark:text-dps-emerald mt-0.5 shrink-0"></i>
            <span>${escapeHtml(point)}</span>
          </li>
        `
      )
      .join('');

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    refreshIcons();
  }

  function closeFacilityModal() {
    const modal = $('facility-modal');
    if (modal && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  }

  /* ==========================================================================
     Academic Wings Tabs
     ========================================================================== */
  function renderAcademics() {
    const tabsEl = $('academic-tabs');
    const panelEl = $('academic-panel');
    const academics = getTranslation()?.academics;
    if (!tabsEl || !panelEl || !academics?.wings?.length) return;

    if (state.academicWingIndex >= academics.wings.length) {
      state.academicWingIndex = 0;
    }

    tabsEl.innerHTML = academics.wings
      .map((wing, idx) => {
        const active = idx === state.academicWingIndex;
        const cls = active
          ? 'bg-dps-navy dark:bg-dps-emerald text-white dark:text-slate-950 border-dps-navy dark:border-dps-emerald shadow-md'
          : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-dps-green dark:hover:border-dps-emerald';
        return `
          <button
            type="button"
            role="tab"
            aria-selected="${active}"
            data-wing-index="${idx}"
            class="text-left p-3.5 rounded-xl border transition-all ${cls}"
          >
            <p class="font-bold text-sm">${escapeHtml(wing.label)}</p>
            <p class="text-xs opacity-80 mt-0.5">${escapeHtml(wing.grades)}</p>
          </button>
        `;
      })
      .join('');

    const current = academics.wings[state.academicWingIndex];
    panelEl.innerHTML = `
      <div class="grid md:grid-cols-12 gap-6 items-start">
        <div class="md:col-span-7 space-y-3">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-dps-greenLight dark:bg-emerald-950/60 text-dps-green dark:text-dps-emerald text-xs font-bold">
            <i data-lucide="graduation-cap" class="w-4 h-4"></i>
            <span>${escapeHtml(current.grades)}</span>
          </div>
          <h3 class="font-serif-display text-2xl font-bold text-dps-navy dark:text-white">${escapeHtml(current.focus)}</h3>
          <p class="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(current.description)}</p>
        </div>
        <div class="md:col-span-5 bg-dps-sky/60 dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <h4 class="text-xs font-bold uppercase tracking-wider text-dps-navy dark:text-dps-gold">${escapeHtml(academics.pillarsHeading)}</h4>
          <ul class="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
            ${(current.pillars || [])
              .map(
                (p) => `
                  <li class="flex items-start gap-2.5">
                    <i data-lucide="check" class="w-4 h-4 text-dps-green dark:text-dps-emerald mt-0.5 shrink-0"></i>
                    <span>${escapeHtml(p)}</span>
                  </li>
                `
              )
              .join('')}
          </ul>
        </div>
      </div>
    `;
  }

  /* ==========================================================================
     Campus Life Gallery & Lightbox
     ========================================================================== */
  function renderGallery() {
    const container = $('gallery-grid');
    const items = getTranslation()?.gallery?.items || [];
    if (!container) return;

    container.innerHTML = items
      .map(
        (item, idx) => `
          <button
            type="button"
            data-gallery-index="${idx}"
            class="group relative h-64 rounded-2xl overflow-hidden border border-white/10 text-left focus:outline-none focus:ring-2 focus:ring-dps-gold"
          >
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-4 flex flex-col justify-end">
              <span class="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-dps-gold mb-1">
                <i data-lucide="expand" class="w-3.5 h-3.5"></i>
                <span>0${idx + 1}</span>
              </span>
              <h3 class="font-bold text-white text-base leading-snug">${escapeHtml(item.title)}</h3>
              <p class="text-xs text-slate-200 line-clamp-2 mt-1">${escapeHtml(item.caption)}</p>
            </div>
          </button>
        `
      )
      .join('');
  }

  function openLightbox(index) {
    const items = getTranslation()?.gallery?.items || [];
    const modal = $('lightbox-modal');
    if (!items.length || !modal) return;

    state.lightboxIndex = (index + items.length) % items.length;
    const item = items[state.lightboxIndex];
    $('lightbox-img').src = item.image;
    $('lightbox-img').alt = item.title;
    $('lightbox-caption').textContent = `${item.title} — ${item.caption}`;

    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    const modal = $('lightbox-modal');
    if (modal && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
  }

  /* ==========================================================================
     Promotional Admissions Popup Modal
     ========================================================================== */
  function openPromoPopup() {
    const modal = $('promo-popup-modal');
    const reopenBtn = $('reopen-promo-btn');
    if (!modal) return;
    modal.classList.remove('hidden');
    reopenBtn?.classList.add('hidden');
    document.body.style.overflow = 'hidden';
    refreshIcons();
  }

  function closePromoPopup(persistDismissal = true) {
    const modal = $('promo-popup-modal');
    const reopenBtn = $('reopen-promo-btn');
    if (modal && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
      document.body.style.overflow = '';
    }
    reopenBtn?.classList.remove('hidden');
    if (persistDismissal) {
      try {
        sessionStorage.setItem(STORAGE_KEYS.promoDismissed, '1');
      } catch (_) {}
    }
  }

  function handlePromoRegisterAction() {
    closePromoPopup(true);
    const formEl = $('enquiry-form');
    const successEl = $('enquiry-success');
    if (formEl && successEl && formEl.classList.contains('hidden')) {
      state.lastSubmittedEnquiry = null;
      formEl.reset();
      successEl.classList.add('hidden');
      formEl.classList.remove('hidden');
    }
    const targetSection = $('admissions');
    targetSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      $('parent-name')?.focus({ preventScroll: true });
    }, 450);
  }

  function initPromoPopup() {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(STORAGE_KEYS.promoDismissed) === '1';
    } catch (_) {}

    if (dismissed) {
      $('reopen-promo-btn')?.classList.remove('hidden');
      return;
    }

    setTimeout(openPromoPopup, 650);
  }

  /* ==========================================================================
     Secondary Background Carousel: Parent Testimonials
     ========================================================================== */
  function renderTestimonialsBg() {
    const bgEl = $('testimonials-bg-carousel');
    const slides = getTranslation()?.hero?.slides || [];
    if (!bgEl || !slides.length) return;

    bgEl.innerHTML = slides
      .map(
        (slide, idx) => `
          <div class="testimonial-bg-slide ${idx === state.testimonialIndex % slides.length ? 'is-active' : ''}" data-testimonial-bg="${idx}">
            <img src="${escapeHtml(slide.image)}" alt="${escapeHtml(slide.title)}" class="w-full h-full object-cover" loading="eager" />
          </div>
        `
      )
      .join('');
  }

  function renderTestimonials() {
    const items = getTranslation()?.testimonials?.items || [];
    const slides = getTranslation()?.hero?.slides || [];
    if (!items.length) return;

    if (state.testimonialIndex >= items.length) {
      state.testimonialIndex = 0;
    }

    const current = items[state.testimonialIndex];
    const quoteEl = $('testimonial-quote');
    const nameEl = $('testimonial-name');
    const relEl = $('testimonial-relation');
    const dotsEl = $('testimonial-dots');

    if (quoteEl) quoteEl.textContent = `“${current.quote}”`;
    if (nameEl) nameEl.textContent = current.name;
    if (relEl) relEl.textContent = current.relation;

    if (dotsEl) {
      dotsEl.innerHTML = items
        .map(
          (_, idx) => `
            <button
              type="button"
              data-testimonial-dot="${idx}"
              aria-label="Testimonial ${idx + 1}"
              class="h-2 rounded-full transition-all ${idx === state.testimonialIndex ? 'w-7 bg-dps-gold' : 'w-2 bg-white/40 hover:bg-white/75'}"
            ></button>
          `
        )
        .join('');
    }

    if (slides.length) {
      const bgActive = state.testimonialIndex % slides.length;
      document.querySelectorAll('[data-testimonial-bg]').forEach((el, idx) => {
        el.classList.toggle('is-active', idx === bgActive);
      });
    }
  }

  function setTestimonial(nextIndex) {
    const items = getTranslation()?.testimonials?.items || [];
    if (!items.length) return;
    state.testimonialIndex = (nextIndex + items.length) % items.length;
    renderTestimonials();
    startTestimonialTimer();
  }

  function startTestimonialTimer() {
    clearInterval(state.testimonialTimer);
    state.testimonialTimer = setInterval(() => {
      setTestimonial(state.testimonialIndex + 1);
    }, 7000);
  }

  /* ==========================================================================
     Admissions Steps, FAQs, Enquiry Form & Footer Links
     ========================================================================== */
  function renderAdmissionsInfo() {
    const stepsEl = $('admission-steps-list');
    const faqsEl = $('faqs-list');
    const admissions = getTranslation()?.admissions;
    if (!admissions) return;

    if (stepsEl) {
      stepsEl.innerHTML = (admissions.steps || [])
        .map(
          (step, idx) => `
            <div class="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span class="w-8 h-8 rounded-lg bg-dps-green dark:bg-dps-emerald text-white dark:text-slate-950 font-extrabold text-sm flex items-center justify-center shrink-0">
                ${idx + 1}
              </span>
              <div>
                <h3 class="font-bold text-sm text-dps-navy dark:text-white">${escapeHtml(step.title)}</h3>
                <p class="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">${escapeHtml(step.desc)}</p>
              </div>
            </div>
          `
        )
        .join('');
    }

    if (faqsEl) {
      faqsEl.innerHTML = (admissions.faqs || [])
        .map((faq, idx) => {
          const isOpen = idx === state.openFaqIndex;
          return `
            <div class="faq-item ${isOpen ? 'is-open' : ''} rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <button
                type="button"
                data-faq-index="${idx}"
                aria-expanded="${isOpen}"
                class="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left text-xs sm:text-sm font-bold text-dps-navy dark:text-white hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
              >
                <span>${escapeHtml(faq.q)}</span>
                <i data-lucide="chevron-down" class="w-4 h-4 faq-chevron shrink-0 text-dps-green dark:text-dps-emerald"></i>
              </button>
              <div class="faq-answer">
                <div class="faq-answer-inner">
                  <p class="px-4 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">${escapeHtml(faq.a)}</p>
                </div>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  function renderFooterLinks() {
    const listEl = $('footer-links-list');
    const links = getTranslation()?.footer?.links || [];
    if (!listEl) return;

    listEl.innerHTML = links
      .map(
        (link) => `
          <li>
            <a href="${escapeHtml(link.href)}" class="hover:text-dps-gold transition-colors inline-flex items-center gap-1.5">
              <i data-lucide="chevron-right" class="w-3.5 h-3.5 text-dps-gold"></i>
              <span>${escapeHtml(link.label)}</span>
            </a>
          </li>
        `
      )
      .join('');
  }

  function renderEnquirySummary(data) {
    const summaryEl = $('enquiry-summary');
    if (!summaryEl) return;

    if (state.lang === 'hi') {
      summaryEl.innerHTML = `धन्यवाद <strong>${escapeHtml(data.parent)}</strong> जी। छात्र/छात्रा <strong>${escapeHtml(data.student)}</strong> (${escapeHtml(data.grade)}) के लिए आपकी प्राथमिकता पूछताछ संख्या <strong>${escapeHtml(data.refId)}</strong> दर्ज कर ली गई है। हमारी निज़ामाबाद प्रवेश टीम शीघ्र ही <strong>${escapeHtml(data.phone)}</strong> पर संपर्क करेगी।`;
    } else {
      summaryEl.innerHTML = `Thank you, <strong>${escapeHtml(data.parent)}</strong>. Your priority enquiry reference <strong>${escapeHtml(data.refId)}</strong> for <strong>${escapeHtml(data.student)}</strong> (${escapeHtml(data.grade)}) has been logged. Our Nizamabad admissions desk will contact you on <strong>${escapeHtml(data.phone)}</strong> shortly.`;
    }
  }

  function handleEnquirySubmit(event) {
    event.preventDefault();
    const t = getTranslation();
    const labels = t.admissions.labels;
    const errorEl = $('form-error');

    const parent = $('parent-name').value.trim();
    const student = $('student-name').value.trim();
    const grade = $('grade-select').value;
    const phone = $('phone-input').value.trim();
    const email = $('email-input').value.trim();

    const showError = (msg) => {
      errorEl.textContent = msg;
      errorEl.classList.remove('hidden');
    };

    errorEl.classList.add('hidden');

    if (!parent || !student || !grade || !phone || !email) {
      showError(labels.errRequired);
      return;
    }

    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10 || digits.length > 13) {
      showError(labels.errPhone);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError(labels.errEmail);
      return;
    }

    const refNumber = String(Math.floor(1000 + Math.random() * 9000));
    state.lastSubmittedEnquiry = {
      parent,
      student,
      grade,
      phone,
      refId: `DPSNZB-2027-${refNumber}`
    };

    renderEnquirySummary(state.lastSubmittedEnquiry);
    $('enquiry-form').classList.add('hidden');
    $('enquiry-success').classList.remove('hidden');
    refreshIcons();
  }

  /* ==========================================================================
     Full Render Pipeline & Event Wiring
     ========================================================================== */
  function renderAll() {
    applyStaticTranslations();
    renderTicker();
    renderHeroPills();
    renderHeroCarouselStructure();
    renderStats();
    renderAboutCards();
    renderFacilityFilters();
    renderFacilitiesGrid();
    renderAcademics();
    renderGallery();
    renderTestimonialsBg();
    renderTestimonials();
    renderAdmissionsInfo();
    renderFooterLinks();
    refreshIcons();
  }

  function setupScrollSpyAndBackToTop() {
    const sections = ['home', 'about', 'facilities', 'academics', 'gallery', 'admissions']
      .map((id) => $(id))
      .filter(Boolean);
    const navLinks = document.querySelectorAll('[data-nav-link]');
    const scrollTopBtn = $('scroll-top-btn');

    const updateOnScroll = () => {
      const y = window.scrollY;
      if (scrollTopBtn) {
        scrollTopBtn.classList.toggle('hidden', y < 480);
      }

      let currentId = 'home';
      sections.forEach((sec) => {
        if (y >= sec.offsetTop - 160) {
          currentId = sec.id;
        }
      });

      navLinks.forEach((link) => {
        const active = link.getAttribute('data-nav-link') === currentId;
        link.classList.toggle('text-dps-green', active);
        link.classList.toggle('dark:text-dps-emerald', active);
      });
    };

    window.addEventListener('scroll', updateOnScroll, { passive: true });
    updateOnScroll();

    if (scrollTopBtn) {
      scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  function bindEvents() {
    $('theme-toggle-btn')?.addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    $('lang-toggle-btn')?.addEventListener('click', () => {
      state.lang = state.lang === 'en' ? 'hi' : 'en';
      localStorage.setItem(STORAGE_KEYS.lang, state.lang);
      renderAll();
    });

    const mobileMenuBtn = $('mobile-menu-btn');
    const mobileMenu = $('mobile-menu');
    mobileMenuBtn?.addEventListener('click', () => {
      const isHidden = mobileMenu.classList.toggle('hidden');
      mobileMenuBtn.setAttribute('aria-expanded', String(!isHidden));
    });

    document.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu?.classList.add('hidden');
        mobileMenuBtn?.setAttribute('aria-expanded', 'false');
      });
    });

    $('hero-prev-btn')?.addEventListener('click', () => setHeroSlide(state.heroIndex - 1));
    $('hero-next-btn')?.addEventListener('click', () => setHeroSlide(state.heroIndex + 1));
    $('hero-dots')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hero-dot]');
      if (btn) setHeroSlide(Number(btn.dataset.heroDot));
    });

    const heroSection = $('home');
    heroSection?.addEventListener('mouseenter', () => {
      state.heroPaused = true;
      $('hero-progress-bar')?.classList.add('slide-progress-paused');
    });
    heroSection?.addEventListener('mouseleave', () => {
      state.heroPaused = false;
      $('hero-progress-bar')?.classList.remove('slide-progress-paused');
    });

    $('facility-filters')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-facility-filter]');
      if (!btn) return;
      state.facilityFilter = btn.dataset.facilityFilter;
      renderFacilityFilters();
      renderFacilitiesGrid();
      refreshIcons();
    });

    $('facilities-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-facility]');
      if (btn) openFacilityModal(btn.dataset.openFacility);
    });

    $('close-facility-modal')?.addEventListener('click', closeFacilityModal);
    $('modal-enquire-btn')?.addEventListener('click', closeFacilityModal);
    $('facility-modal')?.addEventListener('click', (e) => {
      if (e.target === $('facility-modal')) closeFacilityModal();
    });

    $('academic-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wing-index]');
      if (!btn) return;
      state.academicWingIndex = Number(btn.dataset.wingIndex);
      renderAcademics();
      refreshIcons();
    });

    $('gallery-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-gallery-index]');
      if (btn) openLightbox(Number(btn.dataset.galleryIndex));
    });

    $('close-lightbox')?.addEventListener('click', closeLightbox);
    $('lightbox-prev')?.addEventListener('click', () => openLightbox(state.lightboxIndex - 1));
    $('lightbox-next')?.addEventListener('click', () => openLightbox(state.lightboxIndex + 1));
    $('lightbox-modal')?.addEventListener('click', (e) => {
      if (e.target === $('lightbox-modal')) closeLightbox();
    });

    $('testimonial-prev')?.addEventListener('click', () => setTestimonial(state.testimonialIndex - 1));
    $('testimonial-next')?.addEventListener('click', () => setTestimonial(state.testimonialIndex + 1));
    $('testimonial-dots')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-testimonial-dot]');
      if (btn) setTestimonial(Number(btn.dataset.testimonialDot));
    });

    $('faqs-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-faq-index]');
      if (!btn) return;
      const idx = Number(btn.dataset.faqIndex);
      state.openFaqIndex = state.openFaqIndex === idx ? -1 : idx;
      renderAdmissionsInfo();
      refreshIcons();
    });

    $('enquiry-form')?.addEventListener('submit', handleEnquirySubmit);
    $('reset-enquiry-btn')?.addEventListener('click', () => {
      state.lastSubmittedEnquiry = null;
      $('enquiry-form').reset();
      $('enquiry-success').classList.add('hidden');
      $('enquiry-form').classList.remove('hidden');
    });

    $('hero-promo-btn')?.addEventListener('click', openPromoPopup);
    $('reopen-promo-btn')?.addEventListener('click', openPromoPopup);
    $('close-promo-modal')?.addEventListener('click', () => closePromoPopup(true));
    $('promo-dismiss-btn')?.addEventListener('click', () => closePromoPopup(true));
    $('promo-register-btn')?.addEventListener('click', handlePromoRegisterAction);
    $('promo-popup-modal')?.addEventListener('click', (e) => {
      if (e.target === $('promo-popup-modal')) closePromoPopup(true);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeFacilityModal();
        closeLightbox();
        closePromoPopup(true);
      }
      if (!$('lightbox-modal')?.classList.contains('hidden')) {
        if (e.key === 'ArrowLeft') openLightbox(state.lightboxIndex - 1);
        if (e.key === 'ArrowRight') openLightbox(state.lightboxIndex + 1);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderAll();
    bindEvents();
    setupScrollSpyAndBackToTop();
    startTickerTimer();
    startHeroTimer();
    startTestimonialTimer();
    initPromoPopup();
  });
})();
