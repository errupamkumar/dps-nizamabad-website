/**
 * Loads the Google map when the visitor is about to reach it. The browser's own
 * loading="lazy" starts from over 1,000 px away, which made every visit pay for the map.
 * Markup: [data-module="map"] > iframe[data-src]
 */
export default function initMap(root) {
  const frame = root.querySelector('iframe[data-src]');
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    frame.src = frame.dataset.src;
  }, { rootMargin: '300px' });
  observer.observe(root);
}
