// 剪紙: the landscape's sheets of paper (Landscape.astro) drift a few pixels, each at its own slow pace, and lean with the
// pointer, the nearer sheets the more, so the scene reads as a stack of paper with depth. Each layer's CSS `translate` is
// set every frame; the zoom between pages (deskFx.js) uses `transform`, so the two never fight. Only while the landscape is
// on the screen and the tab is showing; reduced motion gets the still scene.

const land = document.querySelector('.desk-page .ink-land');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

// depth: how far a sheet leans with the pointer (px at the edge of the screen); drift: how far and how slowly it wanders
const LAYERS = [
  ['.l-far', 4, 3, 23],
  ['.l-cloud', 6, 14, 31],
  ['.l-sun', 5, 2, 29],
  ['.l-mid', 10, 4, 19],
  ['.l-study', 12, 2, 17],
  ['.l-near', 18, 5, 15],
  ['.l-pine', 20, 5, 15],
];

if (land && !reduce.matches) {
  const layers = LAYERS.map(([sel, depth, drift, period]) => ({ el: land.querySelector(sel), depth, drift, period, phase: Math.random() * Math.PI * 2 }))
    .filter((l) => l.el);
  let px = 0, py = 0; // the pointer, -1..1 from the centre of the screen
  let ex = 0, ey = 0; // eased toward it
  let shown = true;
  let raf = 0;

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    px = (e.clientX / innerWidth) * 2 - 1;
    py = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  const frame = (t) => {
    raf = 0;
    ex += (px - ex) * 0.05;
    ey += (py - ey) * 0.05;
    const s = t / 1000;
    for (const l of layers) {
      const a = (s / l.period) * Math.PI * 2 + l.phase;
      const x = Math.sin(a) * l.drift - ex * l.depth;
      const y = Math.sin(a * 0.7) * l.drift * 0.25 - ey * l.depth * 0.4;
      l.el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    }
    tick();
  };
  const tick = () => { if (shown && !document.hidden && !raf) raf = requestAnimationFrame(frame); };

  new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; tick(); }).observe(land);
  document.addEventListener('visibilitychange', tick);
  tick();
}
