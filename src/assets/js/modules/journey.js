/**
 * Lights up the stops of a journey as the visitor scrolls to them.
 * Markup: .journey with .journey__step children. If it holds an SVG with [data-road]
 * and [data-bus], and that road is showing, the bus drives along it and lights each
 * stop as it passes. Movement only goes forwards, and is skipped for reduced motion.
 */
const START = 0.9; // top of the journey, as a share of the viewport height, when the bus sets off
const END = 0.3; // ...and when it reaches the last stop
const ROAD_WIDTH = 1200; // the SVG's viewBox width

export default function initJourney(root) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const steps = [...root.querySelectorAll('.journey__step')];
  const road = root.querySelector('[data-road]');
  const bus = root.querySelector('[data-bus]');
  const length = road ? road.getTotalLength() : 0;
  const from = length * 0.03;
  const to = length * 0.955;
  let target = 0;
  let position = 0;
  let frame = 0;

  root.classList.add('is-live');

  const roadShowing = () => Boolean(road && road.getClientRects().length);

  const placeBus = () => {
    const at = from + (to - from) * position;
    const point = road.getPointAtLength(at);
    const ahead = road.getPointAtLength(at + 4);
    const angle = (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) / Math.PI;
    bus.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle})`);
    steps.forEach((step, i) => {
      if (point.x >= ((i + 0.5) / steps.length) * ROAD_WIDTH - 30) step.classList.add('is-on');
    });
  };

  const drive = () => {
    const gap = target - position;
    position = gap < 0.001 ? target : position + gap * 0.06;
    placeBus();
    frame = position < target ? requestAnimationFrame(drive) : 0;
  };

  const update = () => {
    const height = window.innerHeight;
    if (roadShowing()) {
      const top = root.getBoundingClientRect().top / height;
      target = Math.max(target, Math.min(1, (START - top) / (START - END)));
      if (!frame && position < target) frame = requestAnimationFrame(drive);
    } else {
      for (const step of steps) {
        if (step.getBoundingClientRect().top < height * 0.8) step.classList.add('is-on');
      }
    }
  };

  if (roadShowing()) placeBus();
  update();
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
}
