// Checks every page in a build: the blog's name ends its title (the home page, 所有文章, is titled with the name alone), the
// masthead has no tabs, and the home page and every article lead to 關於我 through the card beside the words
// (ProfileCard.astro). /archive/ is only a redirect to the home page and is skipped.
// Run after `npm run build`: node scripts/check-blog-nav.mjs [dist]
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const dist = process.argv[2] ?? 'dist';
const { site } = parse(fs.readFileSync('site.config.yaml', 'utf8'));

// the pages that must carry the card: the home page and the articles (a category's own page holds no article)
const needsCard = (rel) => rel === 'index.html' || (/^[^/]+\/[^/]+\/index\.html$/.test(rel) && !rel.startsWith('notes/'));

const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'index.html') pages.push(path.relative(dist, p).split(path.sep).join('/'));
  }
})(dist);

const problems = [];
const titleOf = (html) => html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
let checked = 0;
for (const rel of pages) {
  if (rel === 'archive/index.html') continue; // the redirect to the home page
  checked++;
  const html = fs.readFileSync(path.join(dist, rel), 'utf8');
  const title = titleOf(html);
  const titleOk = rel === 'index.html' ? title === site.blogTitle : title.endsWith(` | ${site.blogTitle}`);
  if (!titleOk) problems.push(`${rel}: title "${title}"`);
  if (/class="[^"]*\bblog-tabs\b/.test(html)) problems.push(`${rel}: the masthead still has its tabs`);
  if (needsCard(rel) && !/class="[^"]*\bpf-card\b[^"]*"[^>]*href="\/about\/"|href="\/about\/"[^>]*class="[^"]*\bpf-card\b/.test(html)) problems.push(`${rel}: no card leading to 關於我`);
  if (/class="[^"]*\b(desk-hud|crumbs)\b/.test(html)) problems.push(`${rel}: still has the old HUD or crumbs`);
}
const archive = path.join(dist, 'archive/index.html');
if (!fs.existsSync(archive) || !/http-equiv="refresh"[^>]*url=\//i.test(fs.readFileSync(archive, 'utf8'))) {
  problems.push('archive/index.html: expected a redirect to the home page');
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`ok: ${checked} pages`);
