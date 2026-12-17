/** Sticky header: mobile menu toggle and a compact state once the page scrolls. */
const DESKTOP = window.matchMedia('(min-width: 68em)');

export default function initHeader(header) {
  const toggle = header.querySelector('.nav-toggle');
  const nav = header.querySelector('#site-nav');
  const label = header.querySelector('.nav-toggle__label');

  const setOpen = (open, { focusToggle = false } = {}) => {
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'Close' : 'Menu';
    if (open) {
      nav.querySelector('a')?.focus();
    } else if (focusToggle) {
      toggle.focus();
    }
  };

  toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.classList.contains('is-open')) setOpen(false, { focusToggle: true });
  });

  document.addEventListener('click', (event) => {
    if (header.classList.contains('is-open') && !header.contains(event.target)) setOpen(false);
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });

  DESKTOP.addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });

  // Compact header after the first scroll
  let ticking = false;
  const update = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 24);
    ticking = false;
  };
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  update();
}
