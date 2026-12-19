/**
 * 落墨: the landscape's hills laid in wet ink that spreads into the paper (WebGL). Each sheet of the landscape (far hills,
 * steep peaks, near rock with its pine) gets a canvas. Its shapes come from the SVG's own paths, drawn into a mask; then a
 * small simulation runs on the GPU: ink and water are laid down from the ridges downwards, the water runs out along the
 * paper's fibres carrying ink with it, dries, and leaves the ink fixed where it stopped, a little darker at the edge where
 * it dried. The first page of a visit shows it happening (a few seconds); after that, and with reduced motion, the
 * simulation is run to its end at once, so every page shows the same finished painting.
 * Without WebGL nothing happens: the SVG sheets, with their ink filters, stay as they are.
 */

const LAYERS = [
  // which svg, which of its groups hold the shapes, when its ink is laid (s), how far up the mist fade starts and ends (viewBox y)
  { svg: '.l-far', start: 0.0, fade: [250, 420] },
  { svg: '.l-mid', start: 0.7, fade: [330, 490] },
  { svg: '.l-near', start: 1.4, fade: [420, 505], extra: '.l-pine' },
];
const VB = { w: 1440, h: 520 };
const SIM = 0.75; // simulation pixels per CSS pixel
const SEEN = 'ink-bleed-seen';

const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }`;

// the paper: how readily water runs through each spot. Long fibres in every direction, over a cloudy pulp.
const PAPER = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform vec2 res; ${NOISE}
void main() {
  vec2 x = uv * res;
  float pulp = fbm(x * 0.035);
  float f1 = fbm(vec2(x.x * 0.6 + x.y * 0.15, x.y * 0.05 - x.x * 0.02));
  float f2 = fbm(vec2(x.y * 0.6 - x.x * 0.2, x.x * 0.05 + 7.0));
  float fib = smoothstep(0.55, 0.8, max(f1, f2));
  float grain = hash(x);
  o = vec4(clamp(0.15 + 0.6 * pulp * pulp + 0.6 * fib, 0.05, 1.0), grain, fbm(x * 0.012 + 3.0), fbm(x * 0.02 + 11.0));
}`;

// one step: lay ink and water, let the water run and dry, the ink going with it towards where it dries, and staying there
const STEP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D S, M, P; uniform vec2 px; uniform float t, start;
vec4 at(vec2 d) { return texture(S, uv + d * px); }
float perm(vec2 d) { return texture(P, uv + d * px).r; }
void main() {
  vec4 s = at(vec2(0)); vec4 pp = texture(P, uv);
  // the brush does not follow the outline exactly: its edge wanders
  vec4 m = texture(M, uv + (pp.ba - 0.5) * px * 14.0);
  float ink = s.r, water = s.g, fixd = s.b;
  float pi = pp.r;
  // laid from the ridges downwards (uv.y is 0 at the top: the textures hold the picture top row first)
  float tp = start + uv.y * 2.2 + pp.b * 0.9;
  float lay = step(tp, t) * (1.0 - step(tp + 0.35, t)) * m.r;
  float target = m.r * (0.5 + 0.7 * pp.b);
  ink += lay * max(0.0, target - ink - fixd) * 0.25;
  water = min(1.0, water + lay * m.g * 0.14);
  vec2 d4[4] = vec2[4](vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1));
  float dw = 0.0, dc = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 n = at(d4[i]); float k = min(pi, perm(d4[i]));
    dw += k * (n.g - water);
    // a little spreading where both are wet, and the ink carried along with the water as it runs out
    dc += 0.25 * k * min(1.0, 3.0 * min(n.g, water)) * (n.r - ink);
    dc += 0.4 * k * (max(0.0, n.g - water) * n.r - max(0.0, water - n.g) * ink);
  }
  water += 0.22 * dw;
  ink += dc;
  water = max(0.0, water - 0.0018 - 0.003 * (1.0 - m.r));
  float dry = 1.0 - smoothstep(0.0, 0.05, water);
  float fx = ink * dry * 0.15;
  ink -= fx; fixd += fx;
  o = vec4(max(ink, 0.0), water, min(fixd, 1.5), 1.0);
}`;

// the sheet as seen: the ink's colour, darker where it gathered, faint where thin, into the mist at its foot
const SHOW = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D S, C, P; uniform vec2 px; uniform vec4 map; uniform vec2 fade;
vec2 q; // the picture is held top row first, the screen draws bottom row first
float amt(vec2 d) { vec4 s = texture(S, q + d * px); return s.r + s.b; }
void main() {
  q = vec2(uv.x, 1.0 - uv.y);
  float c = amt(vec2(0));
  float around = 0.0;
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785398; around += amt(vec2(cos(a), sin(a)) * 5.0); }
  around /= 8.0;
  float rim = clamp((c - around) * 1.2, 0.0, 1.0);
  vec3 col = texture(C, q).rgb;
  vec4 pp = texture(P, q);
  float body = smoothstep(0.02, 0.32, c);
  // thin ink is paler, ink that pooled is deeper
  vec3 ink = mix(mix(vec3(1.0), col, 0.6), col, smoothstep(0.15, 0.6, c)) * (1.08 - 0.28 * smoothstep(0.5, 1.3, c)) * (1.0 - 0.25 * rim);
  float a = clamp(body + rim * 0.5, 0.0, 1.0) * (0.93 + 0.07 * pp.g);
  // the canvas pixel's y in the landscape's viewBox
  float y = (q.y * map.w - map.y) / map.x;
  a *= 1.0 - smoothstep(fade.x, fade.y, y);
  o = vec4(ink * a, a);
}`;

function compile(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, 'p');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

function texture(gl, w, h, data) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  return t;
}

function target(gl, w, h) {
  const tex = texture(gl, w, h);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { tex, fb };
}

/** the layer's shapes, drawn from its svg paths into two pictures: where the ink goes (and how wet), and its colour */
function paint(layer, root, w, h, map) {
  const mask = new OffscreenCanvas(w, h);
  const col = new OffscreenCanvas(w, h);
  const mc = mask.getContext('2d');
  const cc = col.getContext('2d');
  mc.fillStyle = '#000';
  mc.fillRect(0, 0, w, h);
  for (const c of [mc, cc]) c.setTransform(map.s * SIM, 0, 0, map.s * SIM, map.tx * SIM, map.ty * SIM);
  const svgs = [root.querySelector(layer.svg), layer.extra && root.querySelector(layer.extra)].filter(Boolean);
  const shapes = svgs.flatMap((svg) => [...svg.querySelectorAll('[data-ink] path')])
    .filter((el) => el.getAttribute('fill') !== 'none')
    .map((el) => ({ path: new Path2D(el.getAttribute('d')), fill: getComputedStyle(el).fill, dry: el.closest('[data-ink]').dataset.ink === 'dry' || el.hasAttribute('data-dry') }));
  // the colour runs on past each shape, so ink that bleeds out keeps it; a small dry shape's colour stays close
  cc.lineJoin = 'round';
  for (const { path, fill, dry } of shapes) {
    cc.strokeStyle = fill;
    cc.lineWidth = dry ? 3 : 40;
    cc.stroke(path);
  }
  for (const { path, fill, dry } of shapes) {
    cc.fillStyle = fill;
    cc.fill(path);
    mc.fillStyle = `rgb(255, ${dry ? 40 : 255}, 0)`;
    mc.fill(path);
  }
  return { mask, col };
}

function start(root) {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') || typeof OffscreenCanvas === 'undefined') return;
  let progs;
  try {
    progs = { paper: compile(gl, VERT, PAPER), step: compile(gl, VERT, STEP), show: compile(gl, VERT, SHOW) };
  } catch (e) {
    console.warn('落墨: no WebGL ink', e);
    return;
  }
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const canvases = LAYERS.map((layer) => {
    const c = document.createElement('canvas');
    c.className = `ink-gl ${layer.svg.slice(1)}`;
    root.querySelector(layer.extra || layer.svg).after(c);
    return c;
  });

  const draw = (prog, fb, w, h, tex, uni) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, w, h);
    gl.useProgram(prog.p);
    let unit = 0;
    for (const [name, t] of Object.entries(tex)) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(prog.u[name], unit++);
    }
    for (const [name, v] of Object.entries(uni)) {
      if (!(name in prog.u)) continue;
      if (typeof v === 'number') gl.uniform1f(prog.u[name], v);
      else if (v.length === 2) gl.uniform2fv(prog.u[name], v);
      else gl.uniform4fv(prog.u[name], v);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let run = 0;
  let state;
  const setup = () => {
    const W = root.clientWidth;
    const H = root.clientHeight;
    const w = Math.max(1, Math.round(W * SIM));
    const h = Math.max(1, Math.round(H * SIM));
    const s = Math.max(W / VB.w, H / VB.h);
    const map = { s, tx: W - VB.w * s, ty: H - VB.h * s };
    probe.width = w;
    probe.height = h;
    const paper = target(gl, w, h);
    draw(progs.paper, paper.fb, w, h, {}, { res: [w, h] });
    const layers = LAYERS.map((layer, i) => {
      const { mask, col } = paint(layer, root, w, h, map);
      const canvas = canvases[i];
      canvas.width = w;
      canvas.height = h;
      return {
        layer,
        ctx: canvas.getContext('2d'),
        mask: texture(gl, 0, 0, mask),
        col: texture(gl, 0, 0, col),
        a: target(gl, w, h),
        b: target(gl, w, h),
      };
    });
    state = { w, h, map, paper, layers, t: 0 };
  };

  const STEPS_PER_FRAME = 5;
  const DT = 1 / 60 / STEPS_PER_FRAME * 3; // the painting takes about a third as long as its simulated time
  const END = 9; // simulated seconds until the last water has dried

  const advance = (steps) => {
    const { w, h, paper, layers } = state;
    for (let k = 0; k < steps; k++) {
      state.t += DT;
      for (const L of layers) {
        draw(progs.step, L.b.fb, w, h, { S: L.a.tex, M: L.mask, P: paper.tex }, { px: [1 / w, 1 / h], t: state.t, start: L.layer.start });
        [L.a, L.b] = [L.b, L.a];
      }
    }
  };

  const show = () => {
    const { w, h, map, paper, layers } = state;
    for (const L of layers) {
      gl.clearColor(0, 0, 0, 0);
      draw(progs.show, null, w, h, { S: L.a.tex, C: L.col, P: paper.tex }, {
        px: [1 / w, 1 / h],
        map: [map.s * SIM, map.ty * SIM, 0, h],
        fade: L.layer.fade,
      });
      L.ctx.clearRect(0, 0, w, h);
      L.ctx.drawImage(probe, 0, 0);
    }
  };

  const go = (animate) => {
    cancelAnimationFrame(run);
    setup();
    root.classList.add('is-ink-gl');
    if (!animate) {
      advance(Math.ceil(END / DT));
      show();
      return;
    }
    const frame = () => {
      advance(STEPS_PER_FRAME);
      show();
      if (state.t < END) run = requestAnimationFrame(frame);
    };
    run = requestAnimationFrame(frame);
  };

  // ?inkdebug: hold still and let a test step it by hand
  if (new URLSearchParams(location.search).has('inkdebug')) {
    setup();
    root.classList.add('is-ink-gl');
    window.__ink = { advance, show, get t() { return state.t; }, DT, END };
    return;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || sessionStorage.getItem(SEEN);
  sessionStorage.setItem(SEEN, '1');
  go(!still || new URLSearchParams(location.search).has('ink'));

  // a new width means a new layout of the hills: paint them again, finished
  let lastW = root.clientWidth;
  new ResizeObserver(() => {
    if (root.clientWidth === lastW) return;
    lastW = root.clientWidth;
    go(false);
  }).observe(root);
  // the time of day changes the inks' colours
  new MutationObserver(() => go(false)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tod'] });
}

const land = document.querySelector('.ink-land');
if (land) start(land);
