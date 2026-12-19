/**
 * The landscape's hills, painted (lib/shanshui.mjs): each sheet of the landscape (far peaks, the main massif, the near rock
 * with its old trees) gets a canvas, painted stroke by stroke in ink, and takes the place of the SVG sheet's shapes
 * (desk.css .is-painted). The ink's colour follows the time of day (desk.css --ink-rgb). On the first page of a visit the
 * sheets come in one after another, far to near, as if laid down; after that they are simply there.
 */
import { LAYERS, paintLayer } from '../lib/shanshui.mjs';

const VB = { w: 1440, h: 520 };
const SEEN = 'ink-painting-seen';

function start(root) {
  const canvases = LAYERS.map((name) => {
    const c = document.createElement('canvas');
    c.className = `ink-paint l-${name}`;
    // each canvas stands where its sheet stood, so the clouds and sun stay between the far peaks and the massif
    const after = { far: '.l-far', mid: '.l-mid', near: '.l-pine' }[name];
    root.querySelector(after).after(c);
    return c;
  });

  const paint = () => {
    const W = root.clientWidth;
    const H = root.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const s = Math.max(W / VB.w, H / VB.h);
    const tx = W - VB.w * s;
    const ty = H - VB.h * s;
    const css = getComputedStyle(root);
    const ink = (css.getPropertyValue('--ink-rgb') || '38 34 30').trim().split(/[\s,]+/).map(Number);
    const tone = parseFloat(css.getPropertyValue('--ink-tone')) || 1;
    const paper = (css.getPropertyValue('--silk-rgb') || '236 230 216').trim().split(/[\s,]+/).map(Number);
    LAYERS.forEach((name, i) => {
      const c = canvases[i];
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(s * dpr, 0, 0, s * dpr, tx * dpr, ty * dpr);
      paintLayer(ctx, name, { ink, tone, paper: name === 'far' ? null : paper });
    });
    root.classList.add('is-painted');
  };

  let first = true;
  try {
    first = !sessionStorage.getItem(SEEN) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    sessionStorage.setItem(SEEN, '1');
  } catch {}
  if (first) root.classList.add('is-laying');
  paint();
  if (first) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-laying')));

  let lastW = root.clientWidth;
  new ResizeObserver(() => {
    if (root.clientWidth === lastW) return;
    lastW = root.clientWidth;
    paint();
  }).observe(root);
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tod'] });
}

const land = document.querySelector('.ink-land');
if (land) start(land);
