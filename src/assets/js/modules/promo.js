/**
 * Admissions poster pop-up on the home page.
 * Opens once per browser session, a moment after the page settles.
 */
const STORAGE_KEY = 'dps_promo_seen';
const DELAY_MS = 1500;

function alreadySeen() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1');
  } catch {
    /* storage blocked: the pop-up may show again, which is acceptable */
  }
}

export default function initPromo(dialog) {
  if (typeof dialog.showModal !== 'function' || alreadySeen()) return;

  const close = () => dialog.close();
  dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', close));
  dialog.querySelector('[data-close-link]')?.addEventListener('click', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', markSeen);

  window.setTimeout(() => {
    // Do not interrupt someone already using a dialog or the mobile menu
    if (document.querySelector('dialog[open], .site-header.is-open')) return;
    dialog.showModal();
    markSeen();
  }, DELAY_MS);
}
