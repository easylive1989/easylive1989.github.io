// The blog's stage machinery, between its pages.
//
// 關於我 is 推進山水: the words fade off the plaster, leaving the ink landscape, whose four layers push in to the about page's
// view (Landscape.astro, `near`); the about page opens on exactly that frame and fades its words in. It starts from any link
// to the about page (the card beside the words, ProfileCard.astro). Leaving the about page for any other page of the blog
// (the blog's name in the masthead, say) pulls the camera back the same way.
//
// The masthead stays on the screen through all of it (desk.css pins it above the veils).
//
// The page that starts a transition leaves a note in sessionStorage ('desk-arrive'); DeskLayout's head reads it before the
// next page paints and sets html[data-arrive], so that page begins where the transition left off. Modified clicks, middle
// clicks and reduced motion get plain navigation.
//
// The next page is fetched while the stage moves (prefetch below), from the moment its link is pointed at, so that when the
// layers come to rest it is already here and its words come in at once instead of after a trip to the server.

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ZOOM_MS = 1300; // the layers pushing in (desk.css .zoom-fx svg)
const VEIL_MS = 150; // the veil part way up before the layers start to move (they glide under the rest of its fade)

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const page = () => document.querySelector('.desk-page');
const go = (href, arrive, land) => {
  try {
    sessionStorage.setItem('desk-arrive', arrive);
    if (land) sessionStorage.setItem(DRIFT, JSON.stringify({ at: Date.now(), times: driftOf(land) }));
  } catch {}
  location.href = href;
};

// The clouds, fog, rain and stars drift on CSS animations, which start over on every page and in the transition's copy
// of the landscape: so the copy picks them up where the page had them, and the next page where the copy left them,
// instead of the clouds jumping back. Elements are matched by their order in the landscape, leaving out the canvases
// (inkPainting.js puts those in), which the two pages share.
const DRIFT = 'desk-drift';
const drifting = (land) => [...land.querySelectorAll('*')].filter((el) => el.tagName !== 'CANVAS');
/** Each element's running animations' current times, by its place in the landscape. */
function driftOf(land) {
  return drifting(land).map((el) => el.getAnimations().filter((a) => a.animationName).map((a) => [a.animationName, a.currentTime]));
}
/** Set the landscape's animations to the given times, `late` ms on. */
function setDrift(land, times, late = 0) {
  drifting(land).forEach((el, i) => {
    const want = times[i];
    if (!want?.length) return;
    el.getAnimations().forEach((a) => {
      const t = want.find(([name]) => name === a.animationName)?.[1];
      if (typeof t === 'number') a.currentTime = t + late;
    });
  });
}
const plainClick = (e) => e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;
let busy = false;

/** Ask the browser for the page at `href` ahead of time, once, so the navigation that follows reads it from the cache. */
const fetched = new Set();
function prefetch(href) {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin || url.href === location.href || fetched.has(url.href)) return;
  fetched.add(url.href);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.as = 'document';
  link.href = url.href;
  document.head.append(link);
}
/** A copy of the landscape over a plaster veil, its layers gliding to the other view; then the next page. */
async function zoomTo(href, near) {
  busy = true;
  prefetch(href);
  const land = page()?.querySelector('.ink-land');
  const fx = document.createElement('div');
  fx.className = 'zoom-fx';
  fx.setAttribute('aria-hidden', 'true');
  if (land) {
    const copy = land.cloneNode(true);
    // the 落墨 canvases (inkBleed.js) are cloned blank: paint the copies from the originals
    const from = land.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((c, i) => { c.width = from[i].width; c.height = from[i].height; c.getContext('2d').drawImage(from[i], 0, 0); });
    fx.append(copy);
  }
  document.body.append(fx);
  fx.getBoundingClientRect();
  const copy = fx.querySelector('.ink-land');
  if (land && copy) setDrift(copy, driftOf(land));
  fx.classList.add('is-on');
  await wait(VEIL_MS);
  copy?.classList.toggle('is-near', near);
  await wait(ZOOM_MS + 50);
  go(href, 'zoom', copy);
}

/** Back here from the back/forward cache with the veil still up: glide the layers back and lift it. */
async function unzoom(fx) {
  const copy = fx.querySelector('.ink-land');
  const near = !!page()?.querySelector('.ink-land.is-near');
  copy?.classList.toggle('is-near', near);
  await wait(ZOOM_MS);
  fx.classList.remove('is-on');
  await wait(400);
  fx.remove();
  busy = false;
}

// A link to the about page or the blog's name pointed at (a mouse over it, a finger down on it, the keyboard on it) is
// probably the next page: fetch it now.
const warm = (e) => {
  const a = e.target.closest?.('a[data-about], .blog-brand');
  if (a?.href) prefetch(a.href);
};
document.addEventListener('pointerover', warm, { passive: true });
document.addEventListener('pointerdown', warm, { passive: true });
document.addEventListener('focusin', warm);

const ABOUT = new URL('/about/', location.href).pathname;
const isAbout = (url) => url.pathname === ABOUT;

document.addEventListener('click', (e) => {
  if (busy) { if (e.target.closest('a')) e.preventDefault(); return; }
  if (reduce.matches || plainClick(e)) return;
  const a = e.target.closest('a[href]');
  if (!a || !page() || a.target === '_blank') return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.hash && url.pathname === location.pathname) return;
  const onAbout = !!page().querySelector('.ink-land.is-near');
  if (isAbout(url) && !onAbout) {
    e.preventDefault();
    zoomTo(a.href, true);
  } else if (onAbout && !isAbout(url)) {
    e.preventDefault();
    zoomTo(a.href, false);
  }
});

// The fade-ins (desk.css) end by themselves; if this page never gets to paint them (a tab left in the
// background), dropping the note shows the page as it is anyway.
const arrive = document.documentElement.getAttribute('data-arrive');
if (arrive === 'zoom') setTimeout(() => document.documentElement.removeAttribute('data-arrive'), 1600);
try {
  const drift = JSON.parse(sessionStorage.getItem(DRIFT) || 'null');
  sessionStorage.removeItem(DRIFT);
  const land = page()?.querySelector('.ink-land');
  if (arrive === 'zoom' && drift && land) setDrift(land, drift.times, Date.now() - drift.at);
} catch {}

// Back from the about page out of the back/forward cache: whatever was mid-air finishes in reverse.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  try { sessionStorage.removeItem('desk-arrive'); } catch {}
  document.documentElement.removeAttribute('data-arrive');
  const zoom = document.querySelector('.zoom-fx');
  if (zoom) unzoom(zoom);
  else busy = false;
});
