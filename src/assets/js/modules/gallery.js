/**
 * Filterable photo gallery with a <dialog> lightbox.
 * Markup: [data-module="gallery"] containing
 *   .filters__btn[data-filter]           (filter buttons, "all" shows everything)
 *   .gallery__item[data-category]        (items; space-separated categories)
 *     button.gallery__open[data-full][data-caption] > img
 *   dialog.lightbox                       (viewer)
 */
export default function initGallery(root) {
  const buttons = [...root.querySelectorAll('[data-filter]')];
  const items = [...root.querySelectorAll('.gallery__item')];
  const status = root.querySelector('[data-gallery-status]');
  const dialog = root.querySelector('.lightbox');
  const img = dialog.querySelector('.lightbox__img');
  const caption = dialog.querySelector('.lightbox__caption');
  const counter = dialog.querySelector('.lightbox__counter');

  let visible = items;
  let current = 0;
  let opener = null;

  /* Filtering */
  const applyFilter = (filter) => {
    buttons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter)));
    items.forEach((item) => {
      item.hidden = filter !== 'all' && !item.dataset.category.split(' ').includes(filter);
    });
    visible = items.filter((item) => !item.hidden);
    if (status) status.textContent = `Showing ${visible.length} of ${items.length} photos`;
  };

  buttons.forEach((btn) => btn.addEventListener('click', () => applyFilter(btn.dataset.filter)));

  /* Lightbox */
  const show = (index) => {
    current = (index + visible.length) % visible.length;
    const trigger = visible[current].querySelector('.gallery__open');
    img.src = trigger.dataset.full;
    img.alt = trigger.querySelector('img').alt;
    caption.textContent = trigger.dataset.caption;
    counter.textContent = `${current + 1} of ${visible.length}`;
  };

  root.querySelector('.gallery').addEventListener('click', (event) => {
    const trigger = event.target.closest('.gallery__open');
    if (!trigger) return;
    opener = trigger;
    show(visible.indexOf(trigger.closest('.gallery__item')));
    dialog.showModal();
  });

  dialog.querySelector('[data-prev]').addEventListener('click', () => show(current - 1));
  dialog.querySelector('[data-next]').addEventListener('click', () => show(current + 1));
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') show(current + 1);
    if (event.key === 'ArrowLeft') show(current - 1);
  });

  // Click on the dark area around the photo closes the viewer
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.classList.contains('lightbox__figure')) dialog.close();
  });

  // Swipe left / right on touch screens
  let startX = null;
  dialog.addEventListener('touchstart', (event) => { startX = event.touches[0].clientX; }, { passive: true });
  dialog.addEventListener('touchend', (event) => {
    if (startX === null) return;
    const delta = event.changedTouches[0].clientX - startX;
    if (Math.abs(delta) > 50) show(current + (delta < 0 ? 1 : -1));
    startX = null;
  });

  dialog.addEventListener('close', () => opener?.focus());

  applyFilter('all');
}
