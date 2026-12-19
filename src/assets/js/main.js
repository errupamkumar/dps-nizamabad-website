/**
 * Entry point. Each component in the HTML declares the behaviour it needs with
 * data-module="name"; only the modules a page actually uses are downloaded.
 *
 * Add a behaviour: create modules/<name>.js exporting `default function (element)`
 * and register it in MODULES below.
 */
const MODULES = {
  header: () => import('./modules/header.js'),
  tabs: () => import('./modules/tabs.js'),
  gallery: () => import('./modules/gallery.js'),
  'enquiry-form': () => import('./modules/enquiry-form.js'),
  promo: () => import('./modules/promo.js'),
  journey: () => import('./modules/journey.js'),
  contact: () => import('./modules/contact.js'),
  map: () => import('./modules/map.js'),
  'hero-slides': () => import('./modules/hero-slides.js'),
};

document.documentElement.classList.add('js');

async function boot() {
  const jobs = [];
  for (const element of document.querySelectorAll('[data-module]')) {
    for (const name of element.dataset.module.split(/\s+/)) {
      const load = MODULES[name];
      if (!load) {
        console.warn(`[dps] Unknown module "${name}"`);
        continue;
      }
      jobs.push(
        load()
          .then(({ default: init }) => init(element))
          .catch((error) => console.error(`[dps] Module "${name}" failed`, error)),
      );
    }
  }

  for (const node of document.querySelectorAll('[data-year]')) {
    node.textContent = String(new Date().getFullYear());
  }

  await Promise.all(jobs);
  document.documentElement.dataset.ready = 'true';
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
