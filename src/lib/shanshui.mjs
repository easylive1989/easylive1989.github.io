/**
 * 山水 painted stroke by stroke, the way an ink painting is built up: pale washes for the far peaks, then the main massif
 * with its craggy ridges, hemp-fibre texture strokes (披麻皴) running down the slopes, darker ink where the rock turns away
 * from the light, moss dots (苔點) along the ridges and little pines on top, mist left as bare silk between the tiers, and
 * in front a dark rock with an old tree leaning out over the water and a few boats.
 *
 * Everything is drawn in the landscape's viewBox (1440 x 520) with a seeded random, so every visit paints the same picture.
 * paintLayer(ctx, layer, opts) draws one of the three sheets (far, mid, near) into a 2D canvas context whose transform
 * already maps the viewBox onto the canvas.
 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 1D value noise, smooth, in [-1, 1] */
function noise1(seed) {
  const r = rng(seed);
  const v = Array.from({ length: 512 }, () => r() * 2 - 1);
  return (x) => {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f);
    return v[i & 511] * (1 - u) + v[(i + 1) & 511] * u;
  };
}
function fbm1(seed) {
  const ns = [0, 1, 2, 3, 4].map((k) => noise1(seed + k * 101));
  return (x) => ns.reduce((s, n, k) => s + n(x * 2 ** k) / 2 ** k, 0) / 1.9;
}

const ink = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/** a brush stroke along points: thick in the middle, thin at both ends, the width wandering, a soft bleed around it */
function stroke(ctx, pts, w, color, alpha, r, bleed = 0.35, taper = 'both') {
  if (pts.length < 2) return;
  const n = pts.length;
  const left = [];
  const right = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[Math.min(n - 1, i + 1)];
    const o = pts[Math.max(0, i - 1)];
    let dx = q[0] - o[0];
    let dy = q[1] - o[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const t = i / (n - 1);
    const press = taper === 'end' ? 1 - 0.75 * t ** 1.5 : Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.95)) ** 0.6;
    const hw = (w / 2) * press * (0.75 + 0.5 * r());
    left.push([p[0] - dy * hw, p[1] + dx * hw]);
    right.push([p[0] + dy * hw, p[1] - dx * hw]);
  }
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const p of left) ctx.lineTo(p[0], p[1]);
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
  };
  if (bleed > 0) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink(color, alpha * bleed * 0.35);
    ctx.lineWidth = Math.min(2.5, 0.6 + w * 0.25);
    shape();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = ink(color, alpha);
  shape();
  ctx.fill();
}

/** a soft blot of ink: a wash laid with the side of the brush */
function blot(ctx, x, y, rx, ry, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, 1);
  g.addColorStop(0, ink(color, alpha));
  g.addColorStop(0.6, ink(color, alpha * 0.55));
  g.addColorStop(1, ink(color, 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.translate(-x, -y);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A mountain: a ridge made of peaks (x, height above base, width) and craggy noise, from x0 to x1, standing on y = base.
 * Returns its ridge as a function y(x) and as points.
 */
function mountain(seed, x0, x1, base, peaks, crag) {
  const n = fbm1(seed);
  const n2 = fbm1(seed + 7);
  const y = (x) => {
    let h = 0;
    for (const [px, ph, pw, pe = 2.4] of peaks) {
      const d = Math.abs(x - px) / pw;
      h = Math.max(h, ph * Math.exp(-(d ** pe) * 1.6) * (1 + 0.12 * n2(x / 60)));
    }
    // ridges break into steps and crags, more so the higher they are
    const c = crag * Math.min(1, h / 50) * (0.35 + h / 300) * (n(x / 38) + 0.45 * Math.abs(n2(x / 9)));
    return base - Math.max(0, h + c);
  };
  const pts = [];
  for (let x = x0; x <= x1; x += 2) pts.push([x, y(x)]);
  return { y, pts, x0, x1, base };
}

/** the ridge line itself, laid in one long wavering stroke with breaks where the brush ran dry */
function ridgeLine(ctx, m, color, alpha, w, r) {
  let seg = [];
  for (const p of m.pts) {
    if (p[1] > m.base - 4) {
      if (seg.length > 3) stroke(ctx, seg, w, color, alpha, r);
      seg = [];
      continue;
    }
    seg.push([p[0] + (r() - 0.5) * 0.6, p[1] + (r() - 0.5) * 0.6]);
    if (seg.length > 12 + r() * 30) {
      stroke(ctx, seg, w * (0.7 + r() * 0.6), color, alpha * (0.6 + 0.4 * r()), r);
      seg = [seg[seg.length - 1]];
    }
  }
  if (seg.length > 3) stroke(ctx, seg, w, color, alpha, r);
}

/** the body of the mountain: a wash that is darkest under the ridge and fades down into the mist */
let silk = null;
function wash(ctx, m, color, alpha, depth) {
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(m.pts[0][0], m.base);
    for (const p of m.pts) ctx.lineTo(p[0], p[1]);
    ctx.lineTo(m.pts[m.pts.length - 1][0], m.base);
    ctx.closePath();
  };
  const top = Math.min(...m.pts.map((p) => p[1]));
  ctx.save();
  if (silk) {
    // the silk under the ink, so a nearer mountain hides the one behind it
    const u = ctx.createLinearGradient(0, top, 0, m.base);
    u.addColorStop(0, ink(silk, 0.92));
    u.addColorStop(0.7, ink(silk, 0.8));
    u.addColorStop(1, ink(silk, 0));
    ctx.fillStyle = u;
    outline();
    ctx.fill();
  }
  outline();
  ctx.clip();
  // an even wash over the whole mountain, paler towards its foot
  const g = ctx.createLinearGradient(0, top, 0, m.base);
  g.addColorStop(0, ink(color, alpha * 0.45));
  g.addColorStop(1, ink(color, 0));
  ctx.fillStyle = g;
  outline();
  ctx.fill();
  // and the ink gathered under the ridge, wherever the ridge goes: the ridge's line, softened, its shadow cast below it.
  // (a shadow is blurred in canvas pixels, whatever the transform: draw the line far off the canvas and keep its shadow)
  const T = ctx.getTransform();
  const k = Math.hypot(T.a, T.b) || 1;
  const off = 4000;
  ctx.shadowColor = ink(color, 1);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = off;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const [dy, a, w, blur] of [[depth * 0.05, 0.5, depth * 0.12, depth * 0.08], [depth * 0.2, 0.3, depth * 0.25, depth * 0.18], [depth * 0.45, 0.16, depth * 0.35, depth * 0.3]]) {
    ctx.shadowBlur = blur * k;
    ctx.globalAlpha = a * alpha;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = w;
    // only where the ridge stands up from the foot, or the shading would draw a line along the foot
    ctx.beginPath();
    let pen = false;
    for (const p of m.pts) {
      if (p[1] > m.base - 12) { pen = false; continue; }
      if (pen) ctx.lineTo(p[0], p[1] + dy - off / k);
      else ctx.moveTo(p[0], p[1] + dy - off / k);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 披麻皴: strokes that follow the fall of the slope, packed near the ridge and on the side turned from the light,
 * thinning out down the mountain; and on the steepest faces short downward 斧劈 cuts.
 */
function texture(ctx, m, color, alpha, count, reach, r, w = 1.1) {
  const slope = (x) => (m.y(x + 3) - m.y(x - 3)) / 6;
  for (let i = 0; i < count; i++) {
    const x = m.x0 + r() * (m.x1 - m.x0);
    const top = m.y(x);
    if (top > m.base - 10) continue;
    const d = (r() ** 1.8) * Math.min(reach, m.base - top);
    const s = slope(x);
    // the shaded side: slopes falling to the right
    const shade = s > 0 ? 1 : 0.45;
    if (r() > shade) continue;
    const dir = s > 0 ? 1 : -1;
    const len = 6 + r() * 16;
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const xx = x + dir * t * len * 0.8;
      const yy = m.y(xx) + d + t * len * (0.25 + Math.min(1.2, Math.abs(s)) * 0.5) + Math.sin(t * 3.5 + i) * 1.6;
      pts.push([xx, yy]);
    }
    const fade = 1 - d / (reach * 1.05);
    stroke(ctx, pts, w * (0.6 + r() * 0.9), color, alpha * fade * (0.5 + 0.5 * r()), r, 0.5);
    // a cut down the face where it is steep
    if (Math.abs(s) > 0.9 && r() < 0.35) {
      const cx = x + (r() - 0.5) * 6;
      const cy = top + d * 0.6;
      const L = 6 + r() * 16;
      stroke(ctx, [[cx, cy], [cx + dir * L * 0.25, cy + L * 0.5], [cx + dir * L * 0.4, cy + L]], 2 + r() * 2, color, alpha * fade * 0.7, r, 0.4);
    }
  }
}

/**
 * The rock folds inside a massif: smaller crags stacked down its face, each with its own ridge line and texture, so the
 * mountain reads as boulders piled on boulders rather than one sheet.
 */
function folds(ctx, m, seed, count, color, alpha, r) {
  for (let i = 0; i < count; i++) {
    const cx = m.x0 + (0.12 + 0.76 * r()) * (m.x1 - m.x0);
    const top = m.y(cx);
    const room = m.base - top;
    if (room < 60) continue;
    const drop = room * (0.18 + 0.45 * r());
    const h = room * (0.2 + 0.25 * r());
    const w = h * (0.9 + r() * 0.8);
    const base = top + drop + h;
    const f = mountain(seed + i * 13, cx - w * 1.3, cx + w * 1.3, base, [[cx, h, w * 0.55], [cx + w * 0.45 * (r() - 0.5), h * 0.7, w * 0.4]], 10);
    // only where it lies inside the massif
    const pts = f.pts.filter((p) => p[1] > m.y(p[0]) + 6);
    if (pts.length < 10) continue;
    const g = { ...f, pts };
    wash(ctx, g, color, alpha * 0.25, h * 0.8);
    texture(ctx, { ...f, x0: pts[0][0], x1: pts[pts.length - 1][0] }, color, alpha * 0.55, Math.round(w * 2.2), h * 0.7, r, 1);
    ridgeLine(ctx, g, color, alpha * 0.75, 1.8, r);
    moss(ctx, { ...f, x0: pts[0][0], x1: pts[pts.length - 1][0] }, color, alpha * 0.8, Math.round(w / 10), r);
  }
}

/** 苔點: moss dots, clustered along the ridge */
function moss(ctx, m, color, alpha, count, r) {
  for (let i = 0; i < count; i++) {
    const x = m.x0 + r() * (m.x1 - m.x0);
    const y = m.y(x);
    if (y > m.base - 14) continue;
    const k = 1 + Math.floor(r() * 4);
    for (let j = 0; j < k; j++) {
      const dx = (r() - 0.5) * 10;
      const yy = m.y(x + dx) + 1 + r() * 6;
      const rx = 0.6 + r() * 1.1;
      ctx.fillStyle = ink(color, alpha * (0.6 + 0.4 * r()));
      ctx.beginPath();
      ctx.ellipse(x + dx, yy, rx * 1.8, rx * 0.8, (r() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** a little pine on a ridge: a trunk and its tiers of needles as flat dark strokes */
function littlePine(ctx, x, y, h, color, alpha, r) {
  stroke(ctx, [[x, y + 2], [x + (r() - 0.5) * 2, y - h * 0.5], [x + (r() - 0.5) * 3, y - h]], Math.max(1, h * 0.09), color, alpha, r, 0.3);
  const tiers = 3 + Math.floor(r() * 3);
  for (let i = 0; i < tiers; i++) {
    const ty = y - h * (0.3 + (0.7 * i) / tiers);
    const span = h * (0.55 - (0.35 * i) / tiers) * (0.8 + r() * 0.4);
    const lean = (r() - 0.4) * span * 0.3;
    stroke(ctx, [[x - span + lean, ty + 1], [x + lean * 0.5, ty - 1.5], [x + span * 0.8 + lean, ty + 0.5]], h * 0.12 + 1, color, alpha * 0.95, r, 0.4);
  }
}

/** an old tree: a gnarled trunk, limbs twisting out and down, and its leaves as clumps of dots over a pale wash */
function oldTree(ctx, x, y, size, lean, color, alpha, r) {
  const tips = [];
  const branch = (bx, by, ang, len, wid, depth) => {
    const pts = [[bx, by]];
    let a = ang;
    let px = bx;
    let py = by;
    const steps = 7;
    const bend = (r() - 0.5) * 0.35;
    for (let i = 1; i <= steps; i++) {
      a += bend + (r() - 0.5) * 0.45;
      px += Math.cos(a) * (len / steps);
      py += Math.sin(a) * (len / steps);
      pts.push([px, py]);
    }
    stroke(ctx, pts, wid, color, alpha, r, 0.4, 'end');
    // the bark: knots and cracks along a thick limb
    if (wid > 4) {
      for (let i = 0; i < wid; i++) {
        const j = 1 + Math.floor(r() * (pts.length - 2));
        const p = pts[j];
        stroke(ctx, [[p[0] - 1.5, p[1] - 1], [p[0] + (r() - 0.5) * 2, p[1] + 2 + r() * 4]], 1.2 + r(), [245, 240, 228], 0.35, r, 0);
      }
    }
    if (depth >= 5 || len < 5) {
      tips.push([px, py, depth]);
      return;
    }
    // side twigs and limbs: they reach out level, and the old ones droop
    const kids = depth < 2 ? 3 : 2;
    for (let k = 0; k < kids; k++) {
      const side = k % 2 ? 1 : -1;
      const na = a + side * (0.35 + r() * 0.6) + (r() - 0.5) * 0.3;
      const level = na + (Math.sin(na) < -0.5 ? 0.25 * side : 0);
      branch(pts[Math.max(2, steps - k * 2)][0], pts[Math.max(2, steps - k * 2)][1], level, len * (0.6 + r() * 0.25), Math.max(0.7, wid * 0.58), depth + 1);
    }
  };
  branch(x, y, -Math.PI / 2 + lean, size * 0.34, size * 0.085, 0);
  // the foliage: a pale wash, then clumps of dark dots
  for (const [tx, ty] of tips) if (r() < 0.6) blot(ctx, tx, ty, size * 0.07, size * 0.04, color, alpha * 0.12);
  for (const [tx, ty] of tips) {
    if (r() < 0.2) continue;
    const n = 8 + Math.floor(r() * 12);
    for (let i = 0; i < n; i++) {
      const dx = (r() - 0.5) * size * 0.1;
      const dy = (r() - 0.65) * size * 0.05;
      ctx.fillStyle = ink(color, alpha * (0.45 + 0.55 * r()));
      ctx.beginPath();
      ctx.ellipse(tx + dx, ty + dy, 1 + r() * 1.4, 0.6 + r() * 0.8, (r() - 0.5) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** a rock: a heavy outline, the face cut with strokes, dark at its foot */
function rock(ctx, x, y, w, h, color, alpha, r, seed) {
  const m = mountain(seed, x - w / 2, x + w / 2, y, [[x - w * 0.1, h, w * 0.32], [x + w * 0.22, h * 0.7, w * 0.25]], 6);
  wash(ctx, m, color, alpha * 0.55, h * 1.2);
  texture(ctx, m, color, alpha * 0.9, Math.round(w * 0.5), h, r, 1.6);
  ridgeLine(ctx, m, color, alpha, 3.2, r);
  moss(ctx, m, color, alpha, Math.round(w / 12), r);
  blot(ctx, x, y - 2, w * 0.5, 8, color, alpha * 0.5);
}

/** a boat: a dark hull, a little figure, sometimes a pole */
function boat(ctx, x, y, s, color, alpha, r) {
  stroke(ctx, [[x - 12 * s, y - 2 * s], [x - 4 * s, y + 1.5 * s], [x + 8 * s, y + 1 * s], [x + 14 * s, y - 2.5 * s]], 3 * s, color, alpha, r, 0.3);
  stroke(ctx, [[x - 6 * s, y - 2 * s], [x + 6 * s, y - 2 * s]], 1.6 * s, color, alpha * 0.7, r, 0.2);
  if (s > 0.6) {
    blot(ctx, x + 2 * s, y - 6 * s, 1.8 * s, 3.2 * s, color, alpha);
    if (r() < 0.6) stroke(ctx, [[x + 4 * s, y - 9 * s], [x + 14 * s, y + 8 * s]], 0.9 * s, color, alpha * 0.8, r, 0);
  }
  stroke(ctx, [[x - 16 * s, y + 3.5 * s], [x + 18 * s, y + 3.5 * s]], 0.8, color, alpha * 0.25, r, 0);
}

/** cut soft bands of mist out of what is painted so far: bare silk drifting across the mountain */
function mist(ctx, bands) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (const [x0, x1, y, h, a] of bands) {
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    const gx = ctx.createLinearGradient(x0, 0, x1, 0);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse((x0 + x1) / 2, y, (x1 - x0) / 2, h, 0, 0, Math.PI * 2);
    ctx.fill();
    void gx;
  }
  ctx.restore();
}

/** fade the whole sheet out below y0..y1: its foot goes into the mist, as the page's words begin */
function foot(ctx, y0, y1) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = g;
  ctx.fillRect(-400, y0, 2400, 1000);
  ctx.restore();
}

export const LAYERS = ['far', 'mid', 'near'];

/**
 * Paint one sheet. opts.ink is the ink's colour [r, g, b] (it changes with the time of day); opts.tone scales how dark.
 */
export function paintLayer(ctx, layer, { ink: color = [38, 34, 30], tone = 1, paper = null } = {}) {
  silk = paper;
  const A = (a) => Math.min(1, a * tone);
  if (layer === 'far') {
    const r = rng(11);
    // the farthest peaks, a pale wash with hardly a line
    const far = mountain(3, 380, 1560, 360, [[720, 120, 110], [900, 190, 120], [1080, 150, 130], [1250, 215, 120], [1440, 170, 150]], 22);
    wash(ctx, far, color, A(0.16), 170);
    ridgeLine(ctx, far, color, A(0.12), 1.4, r);
    texture(ctx, far, color, A(0.08), 160, 40, r, 0.9);
    // the low hills on the left, behind the 小書齋
    const left = mountain(5, -80, 660, 420, [[120, 60, 160], [370, 85, 170], [580, 40, 110]], 10);
    wash(ctx, left, color, A(0.1), 80);
    ridgeLine(ctx, left, color, A(0.1), 1.2, r);
    // the far shore and the boats on the open water
    for (const [x, y, s] of [[330, 394, 0.7], [430, 386, 0.55], [530, 400, 0.8], [620, 382, 0.5], [250, 404, 0.9]]) boat(ctx, x, y, s, color, A(0.45), r);
    mist(ctx, [[600, 1500, 320, 30, 0.6]]);
    foot(ctx, 330, 440);
    return;
  }
  if (layer === 'mid') {
    const r = rng(23);
    // the main massif on the right: a high craggy summit, shoulders stepping down to the left
    const back = mountain(13, 800, 1560, 430, [[1190, 340, 140, 1.6], [1330, 290, 110, 3], [1030, 240, 120, 2.8], [1460, 270, 140, 3.2]], 34);
    wash(ctx, back, color, A(0.3), 170);
    folds(ctx, back, 300, 9, color, A(0.6), r);
    texture(ctx, back, color, A(0.5), 1100, 110, r, 1.1);
    ridgeLine(ctx, back, color, A(0.7), 2.4, r);
    moss(ctx, back, color, A(0.8), 70, r);
    for (const x of [1150, 1172, 1196, 1290, 1312, 1050, 1068]) littlePine(ctx, x, back.y(x) + 2, 9 + r() * 7, color, A(0.85), r);
    mist(ctx, [[880, 1480, 300, 26, 0.75], [980, 1500, 372, 22, 0.6]]);
    const front = mountain(17, 660, 1280, 470, [[870, 190, 100, 3], [990, 150, 80, 2.2], [1120, 175, 100, 3.4], [760, 110, 80, 2.6]], 30);
    wash(ctx, front, color, A(0.32), 140);
    folds(ctx, front, 500, 7, color, A(0.65), r);
    texture(ctx, front, color, A(0.6), 900, 100, r, 1.2);
    ridgeLine(ctx, front, color, A(0.8), 2.6, r);
    moss(ctx, front, color, A(0.85), 55, r);
    for (const x of [850, 866, 955, 1098, 1112]) littlePine(ctx, x, front.y(x) + 2, 10 + r() * 6, color, A(0.85), r);
    mist(ctx, [[700, 1300, 410, 26, 0.7]]);
    foot(ctx, 380, 480);
    return;
  }
  // near: the dark rock at the bottom right, the old tree leaning out from it over the water
  const r = rng(37);
  rock(ctx, 1320, 520, 260, 90, color, A(0.85), r, 41);
  rock(ctx, 1150, 520, 160, 50, color, A(0.75), r, 43);
  oldTree(ctx, 1300, 466, 170, -0.85, color, A(0.95), r);
  oldTree(ctx, 1395, 472, 120, -0.25, color, A(0.85), r);
  boat(ctx, 980, 470, 0.9, color, A(0.75), r);
  foot(ctx, 470, 520);
}

/**
 * 小書齋, in the same brush as the hills (drawn in the study's own box, 340 x 210; Landscape.astro records it as SVG):
 * a bank of rock at the water's edge under the grove, cut with texture strokes and moss dots; on it the study, its posts and
 * back wall in line, a round window, the scholar at his book, under a thatched roof laid in short strokes down its slope;
 * the landing running out from the bank, a skiff tied by it, and a few strokes of water.
 * Returns the bank's outline, for the wash under its strokes.
 */
export function paintStudy(ctx, color = [38, 34, 30]) {
  const r = rng(61);
  // the bank: low rocks from under the grove to past the study
  const bank = mountain(71, 18, 250, 150, [[70, 22, 46, 2.6], [150, 26, 60, 3.2], [222, 12, 30, 2.4]], 5);
  // a pale wash over the rock, then its strokes
  ctx.fillStyle = `rgba(${color.join(',')},0.14)`;
  ctx.beginPath();
  ctx.moveTo(bank.pts[0][0], bank.base);
  for (const p of bank.pts) ctx.lineTo(p[0], Math.min(p[1], bank.base));
  ctx.lineTo(bank.x1, bank.base);
  ctx.closePath();
  ctx.fill();
  texture(ctx, bank, color, 0.8, 190, 20, r, 1.2);
  ridgeLine(ctx, bank, color, 0.9, 2.4, r);
  moss(ctx, bank, color, 0.9, 18, r);
  const stone = mountain(73, 236, 290, 156, [[256, 10, 16, 2.4], [276, 6, 12, 2]], 3);
  texture(ctx, stone, color, 0.5, 30, 9, r, 1);
  ridgeLine(ctx, stone, color, 0.7, 1.8, r);
  // the study: posts, the sill, the back wall's edge, a round window, the scholar
  const line = (pts, w, a) => stroke(ctx, pts, w, color, a, r, 0.3);
  line([[129, 97], [128.6, 112], [129.2, 127]], 2.4, 0.85);
  line([[191, 97], [191.4, 112], [190.8, 127]], 2.4, 0.85);
  line([[122, 127], [160, 128], [198, 126.5]], 2.2, 0.8);
  line([[134, 100], [134.4, 126]], 1, 0.35);
  ctx.strokeStyle = `rgba(${color.join(',')},0.6)`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(145, 110, 7, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = `rgba(${color.join(',')},0.85)`;
  ctx.beginPath();
  ctx.ellipse(172, 106.5, 2.6, 2.9, 0, 0, Math.PI * 2);
  ctx.fill();
  line([[167, 121], [168.5, 113], [172, 110.5], [175.5, 113], [178, 121]], 4.6, 0.6);
  line([[160, 117.5], [168, 117.5]], 1.2, 0.7); // the book on its desk
  // the thatched roof: its eaves turned up at the ends, the thatch in short strokes down the slope, a heavy ridge
  const eave = (x) => 99 - 3 * Math.exp(-(((x - 110) / 5) ** 2)) - 3 * Math.exp(-(((x - 212) / 5) ** 2));
  const ridge = [[126, 90], [140, 78], [150, 75], [172, 75], [182, 78], [196, 90]];
  const roofTop = (x) => {
    if (x <= 126) return 99 - ((x - 110) / 16) * 9;
    if (x >= 196) return 90 + ((x - 196) / 16) * 9;
    for (let i = 0; i < ridge.length - 1; i++) {
      const [x0, y0] = ridge[i];
      const [x1, y1] = ridge[i + 1];
      if (x >= x0 && x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
    return 76;
  };
  ctx.layer?.();
  ctx.fillStyle = 'rgba(var(--study-paper),1)';
  ctx.beginPath();
  ctx.moveTo(110, eave(110));
  for (let x = 110; x <= 212; x += 2) ctx.lineTo(x, roofTop(x));
  for (let x = 212; x >= 110; x -= 2) ctx.lineTo(x, eave(x) + 1);
  ctx.closePath();
  ctx.fill();
  ctx.layer?.();
  for (let i = 0; i < 70; i++) {
    const x = 114 + r() * 94;
    const y0 = roofTop(x) + 1 + r() * 3;
    const y1 = eave(x) - r() * 3;
    if (y1 - y0 < 4) continue;
    const lean = (x - 161) * 0.06;
    stroke(ctx, [[x, y0], [x + lean * 0.5, (y0 + y1) / 2], [x + lean, y1]], 0.9 + r() * 0.7, color, 0.25 + r() * 0.35, r, 0);
  }
  line([[108, eave(110) - 3], [116, 97], [126, 90], [140, 78], [150, 75], [172, 75], [182, 78], [196, 90], [205, 97], [214, eave(212) - 3]], 2.8, 0.9);
  line([[146, 76], [161, 74.5], [176, 76]], 3.2, 0.9);
  line([[110, eave(110)], [140, 100.5], [180, 100.5], [212, eave(212)]], 2.4, 0.85);
  // the landing, out over the water on its posts, and the skiff tied by it
  line([[198, 161], [240, 160.5], [282, 161.5]], 2.4, 0.7);
  for (const x of [214, 238, 262, 280]) line([[x, 161], [x + 0.5, 170 + r() * 3]], 1.6, 0.6);
  stroke(ctx, [[262, 176], [272, 180.5], [290, 180.5], [310, 174.5]], 3.6, color, 0.7, r, 0.3);
  stroke(ctx, [[268, 174], [302, 173.5]], 1.3, color, 0.45, r, 0.2);
  // the water
  for (const [x, y, l] of [[30, 184, 70], [130, 190, 56], [210, 186, 80], [80, 199, 60], [180, 203, 70], [300, 190, 30]]) {
    stroke(ctx, [[x, y], [x + l / 2, y + (r() - 0.5)], [x + l, y]], 1.1, color, 0.18, r, 0);
  }
  return bank;
}

/**
 * A stand-in for a canvas 2D context that writes what is drawn on it as SVG paths: fills and strokes of the same colour and
 * opacity are joined into one path each. Ink is drawn in currentColor, so the SVG takes its colour from CSS.
 */
export function svgRecorder() {
  const groups = new Map();
  let d = '';
  let layer = 0;
  const f = (n) => +n.toFixed(1);
  const add = (kind, style, width) => {
    if (!d) return;
    const m = /rgba\((var\([^)]*\)|[\d.,\s]+?),\s*([\d.]+)\)/.exec(style) || [];
    const isInk = m[1] && !m[1].startsWith('var');
    const colour = isInk ? 'currentColor' : m[1] ? `rgb(${m[1]})` : style;
    const alpha = Math.round((m[2] ? +m[2] : 1) * 20) / 20;
    if (alpha <= 0) return;
    const key = `${layer}|${kind}|${colour}|${alpha}|${width ?? ''}`;
    groups.set(key, (groups.get(key) || '') + d);
  };
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    /** what is drawn after this lies over what came before (within a layer, paths of one style are joined) */
    layer() { layer++; },
    save() {},
    restore() {},
    beginPath() { d = ''; },
    moveTo(x, y) { d += `M${f(x)} ${f(y)}`; },
    lineTo(x, y) { d += `L${f(x)} ${f(y)}`; },
    closePath() { d += 'Z'; },
    ellipse(x, y, rx, ry, rot, a0, a1) {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const p = (a) => [x + rx * Math.cos(a) * c - ry * Math.sin(a) * s, y + rx * Math.cos(a) * s + ry * Math.sin(a) * c];
      const [ax, ay] = p(0);
      const [bx, by] = p(Math.PI);
      const deg = f((rot * 180) / Math.PI);
      d += `M${f(ax)} ${f(ay)}A${f(rx)} ${f(ry)} ${deg} 1 1 ${f(bx)} ${f(by)}A${f(rx)} ${f(ry)} ${deg} 1 1 ${f(ax)} ${f(ay)}Z`;
      void a0, a1;
    },
    fill() { add('fill', ctx.fillStyle); },
    stroke() { add('stroke', ctx.strokeStyle, f(ctx.lineWidth)); },
  };
  const paths = () =>
    [...groups].map(([key, path]) => {
      const [, kind, colour, alpha, width] = key.split('|');
      return kind === 'fill'
        ? { d: path, fill: colour, 'fill-opacity': alpha }
        : { d: path, fill: 'none', stroke: colour, 'stroke-opacity': alpha, 'stroke-width': width, 'stroke-linejoin': 'round' };
    });
  return { ctx, paths };
}
