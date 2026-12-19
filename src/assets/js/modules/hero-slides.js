/**
 * Home hero slideshow: cross-fades the campus photos behind the welcome message.
 *
 *   div[data-module="hero-slides"]
 *     img.hero__slide[data-label]   (first one has .is-active)
 *     .hero__controls[hidden] > .hero__dots + button.hero__pause
 *
 * Without JavaScript only the first photo shows. Autoplay stops for people who
 * prefer reduced motion, while the tab is hidden, and when the pause button is used.
 */
const INTERVAL = 6000;

export default function heroSlides(root) {
  const slides = [...root.querySelectorAll('.hero__slide')];
  const controls = root.querySelector('.hero__controls');
  const dotsWrap = root.querySelector('.hero__dots');
  const pauseBtn = root.querySelector('.hero__pause');
  if (slides.length < 2 || !controls || !dotsWrap || !pauseBtn) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = Math.max(0, slides.findIndex((s) => s.classList.contains('is-active')));
  let timer = null;
  let paused = reduceMotion.matches;

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'hero__dot';
    dot.setAttribute('aria-label', `Photo ${i + 1} of ${slides.length}: ${slide.dataset.label || 'campus view'}`);
    dot.addEventListener('click', () => {
      show(i);
      restart();
    });
    dotsWrap.append(dot);
    return dot;
  });

  function preload(index) {
    const img = slides[index];
    img.classList.add('is-ready');
    if (img.loading === 'lazy') img.loading = 'eager';
  }

  // The next photo is only fetched while the show is playing, and after the page itself has loaded
  function preloadNext() {
    if (!paused) preload((current + 1) % slides.length);
  }

  function show(index) {
    const next = (index + slides.length) % slides.length;
    const img = slides[next];
    const swap = () => {
      slides[current].classList.remove('is-active');
      dots[current].removeAttribute('aria-current');
      current = next;
      img.classList.add('is-active');
      dots[current].setAttribute('aria-current', 'true');
      preloadNext();
    };
    preload(next);
    // Never fade to a blank frame: wait for the next photo if it is still downloading
    if (img.complete && img.naturalWidth > 0) swap();
    else img.addEventListener('load', swap, { once: true });
  }

  function stop() {
    clearInterval(timer);
    timer = null;
  }

  function start() {
    stop();
    if (!paused && !document.hidden) timer = setInterval(() => show(current + 1), INTERVAL);
  }

  function restart() {
    if (timer) start();
  }

  function setPaused(value) {
    paused = value;
    pauseBtn.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    pauseBtn.toggleAttribute('data-paused', paused);
    if (paused) stop();
    else start();
  }

  pauseBtn.addEventListener('click', () => setPaused(!paused));
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduceMotion.addEventListener?.('change', (event) => setPaused(event.matches));

  dots[current].setAttribute('aria-current', 'true');
  controls.hidden = false;
  setPaused(paused);
  if (document.readyState === 'complete') preloadNext();
  else window.addEventListener('load', preloadNext, { once: true });
}
