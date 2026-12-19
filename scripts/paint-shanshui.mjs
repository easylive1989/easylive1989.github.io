/**
 * Paints the landscape's ink hills (src/lib/shanshui.mjs) into images, once, so the browser only shows pictures and never
 * paints: public/shanshui/<tod>-<layer>@<1x|2x>.webp, one for each time of day (its ink and silk colours below) and each
 * sheet (far, mid, near), the whole viewBox (1440 x 520) at one and two times. desk.css puts the ones for the time of day
 * on the page. The pictures are committed: run this again only after changing shanshui.mjs or the colours here.
 *
 *   node scripts/paint-shanshui.mjs        (needs the dev dependency @napi-rs/canvas)
 */
import { mkdirSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import sharp from 'sharp';

const { LAYERS, paintLayer } = await import('../src/lib/shanshui.mjs');

// each time of day's ink, how dark it is laid, and the silk under it (the silk hides what stands behind a nearer mountain)
const TODS = {
  dawn: { ink: [40, 40, 36], tone: 1, paper: [236, 230, 214] },
  day: { ink: [38, 35, 31], tone: 1, paper: [236, 231, 219] },
  dusk: { ink: [52, 36, 32], tone: 1.15, paper: [238, 214, 192] },
  night: { ink: [22, 21, 30], tone: 1.3, paper: [112, 108, 118] },
};
const VB = { w: 1440, h: 520 };
const out = new URL('../public/shanshui/', import.meta.url);
mkdirSync(out, { recursive: true });

let total = 0;
for (const [tod, colours] of Object.entries(TODS)) {
  for (const layer of LAYERS) {
    for (const k of [1, 2]) {
      const c = createCanvas(VB.w * k, VB.h * k);
      const ctx = c.getContext('2d');
      ctx.setTransform(k, 0, 0, k, 0, 0);
      paintLayer(ctx, layer, { ...colours, paper: layer === 'far' ? null : colours.paper });
      const file = new URL(`${tod}-${layer}@${k}x.webp`, out);
      const info = await sharp(c.toBuffer('image/png')).webp({ quality: 78, alphaQuality: 80, effort: 6 }).toFile(file.pathname);
      total += info.size;
      console.log(`${tod}-${layer}@${k}x.webp`, Math.round(info.size / 1024), 'KB');
    }
  }
}
console.log('all', Math.round(total / 1024), 'KB');
