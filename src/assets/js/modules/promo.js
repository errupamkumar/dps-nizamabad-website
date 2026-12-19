/**
 * Admissions poster pop-up on the home page.
 *
 * The home page carries the admissions notice only in this pop-up, so it opens on
 * every visit to the home page, a moment after the page settles. Once closed, the
 * "Admissions" button in the corner opens it again.
 *
 * Automated tests can set window.DPS_DISABLE_PROMO = true before load to stop the
 * automatic opening; the corner button still works.
 */
const DELAY_MS = 1200;

export default function initPromo(dialog) {
  if (typeof dialog.showModal !== 'function') return;

  const launcher = document.querySelector('[data-promo-open]');
  const poster = dialog.querySelector('.promo__poster');
  // Fetch the poster once the page itself has loaded, so it never slows the page down
  const fetchPoster = () => { if (poster) poster.loading = 'eager'; };
  if (document.readyState === 'complete') fetchPoster();
  else window.addEventListener('load', fetchPoster, { once: true });

  const open = () => {
    if (dialog.open) return;
    dialog.showModal();
  };
  const close = () => dialog.close();

  dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', close));
  dialog.querySelector('[data-close-link]')?.addEventListener('click', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close(); // click on the backdrop
  });
  // The corner button stays in place (inert under the modal) so the browser can
  // return keyboard focus to it when the pop-up closes.
  if (launcher) {
    launcher.addEventListener('click', open);
    launcher.hidden = false;
  }

  if (window.DPS_DISABLE_PROMO) return;

  const openWhenFree = () => {
    // Do not interrupt someone already using a dialog or the mobile menu
    if (document.querySelector('dialog[open], .site-header.is-open')) return;
    open();
  };
  window.setTimeout(() => {
    // Never open on an empty frame: on a slow connection, wait for the poster
    if (!poster || poster.complete) openWhenFree();
    else {
      poster.addEventListener('load', openWhenFree, { once: true });
      poster.addEventListener('error', openWhenFree, { once: true });
    }
  }, DELAY_MS);
}
