// Yesterday's page views from GoatCounter, sent to Discord: how many, against the day before, the pages read most and
// where readers came from. Run each morning by .github/workflows/goatcounter-daily.yml.
// "Yesterday" is a day in Taipei (UTC+8), 00:00 to 24:00 there.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://paulchwu.goatcounter.com';
const TOP = 5;
const TZ_HOURS = 8;
const DAY_MS = 24 * 3600 * 1000;

/** The start of the Taipei day `daysAgo` days before the one `now` falls in, as a UTC instant. */
export function taipeiDayStart(now, daysAgo) {
  const local = new Date(now.getTime() + TZ_HOURS * 3600 * 1000);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - TZ_HOURS * 3600 * 1000;
  return new Date(midnight - daysAgo * DAY_MS);
}

/** 2026-11-26 for the Taipei day that starts at this instant. */
const dayLabel = (start) => new Date(start.getTime() + TZ_HOURS * 3600 * 1000).toISOString().slice(0, 10);

const iso = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

const get = (token, url) =>
  fetch(url, { headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` } });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// GoatCounter now and then answers a stats request with 404 {"error":"not found"} although the key and the request are
// fine: it happened on the runs where the key had not been used for over a day (GoatCounter records a key's last use
// at most once a day, on the first request after that), and the same request asked again a few minutes later worked.
// So a 404 or a 5xx is asked again a few times before it counts as a failure.
const RETRIES = 3;
const RETRY_MS = 10_000;

async function api(token, page, start, end, extra = {}) {
  const q = new URLSearchParams({ start: iso(start), end: iso(end), ...extra });
  const url = `/api/v0/stats/${page}?${q}`;
  for (let attempt = 1; ; attempt++) {
    const res = await get(token, `${SITE}${url}`);
    if (res.ok) return res.json();
    const message = `GoatCounter ${url}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`;
    if (attempt > RETRIES || !(res.status === 404 || res.status === 429 || res.status >= 500)) {
      throw new Error(attempt > 1 ? `${message}（試了 ${attempt} 次）` : message);
    }
    console.warn(`${message}; asking again in ${(RETRY_MS * attempt) / 1000}s`);
    await sleep(RETRY_MS * attempt);
  }
}

/** Whether the key itself works, for an error message: only the status, never the account's details. */
async function checkToken(token) {
  try {
    const res = await get(token, `${SITE}/api/v0/me`);
    if (res.ok) return 'API key 本身可用（/api/v0/me 回 200）';
    return `API key 檢查：/api/v0/me 回 HTTP ${res.status} ${(await res.text()).slice(0, 200)}`;
  } catch (err) {
    return `API key 檢查失敗：${err.message}`;
  }
}

/** A call the report can do without: its failure is logged and the section left out. */
async function optional(promise, fallback) {
  try {
    return await promise;
  } catch (err) {
    console.warn(err.message);
    return fallback;
  }
}

/** The Discord message, from what GoatCounter answered. */
export function formatReport({ day, total, previous, hits, refs }) {
  const diff = total - previous;
  const trend = previous === 0 ? '' : `（前一天 ${previous}，${diff >= 0 ? '+' : ''}${diff}）`;
  const lines = [`📊 **${day} 瀏覽數：${total}**${trend}`];
  const pages = hits.filter((h) => !h.event && h.count > 0).slice(0, TOP);
  if (pages.length) {
    lines.push('', '**讀最多的頁面**');
    for (const h of pages) lines.push(`- ${h.title || h.path}（${h.count}）`);
  }
  const from = refs.filter((r) => r.count > 0).slice(0, TOP);
  if (from.length) {
    lines.push('', '**從哪裡來**');
    for (const r of from) lines.push(`- ${r.name || '直接開啟'}（${r.count}）`);
  }
  return lines.join('\n');
}

async function discord(message) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) {
    console.log(message);
    return;
  }
  const res = await fetch(hook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content: message.slice(0, 1900) }),
  });
  if (!res.ok) throw new Error(`Discord: HTTP ${res.status}`);
}

async function main() {
  const token = process.env.GOATCOUNTER_TOKEN;
  if (!token) throw new Error('GOATCOUNTER_TOKEN is not set');
  const now = new Date();
  const start = taipeiDayStart(now, 1);
  const end = taipeiDayStart(now, 0);
  const before = taipeiDayStart(now, 2);

  // a first request that only uses the key, so the once-a-day bookkeeping on it happens before the stats are asked for
  await checkToken(token);

  let total;
  try {
    total = await api(token, 'total', start, end);
  } catch (err) {
    throw new Error(`${err.message}\n${await checkToken(token)}`);
  }
  const previous = await optional(api(token, 'total', before, start), { total: 0 });
  const hits = await optional(api(token, 'hits', start, end, { limit: String(TOP * 2) }), { hits: [] });
  const refs = await optional(api(token, 'toprefs', start, end, { limit: String(TOP) }), { stats: [] });

  await discord(
    formatReport({
      day: dayLabel(start),
      total: total.total ?? 0,
      previous: previous.total ?? 0,
      hits: hits.hits ?? [],
      refs: refs.stats ?? [],
    }),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(async (err) => {
    console.error(err.message);
    try {
      await discord(`❌ **GoatCounter 每日報告失敗**\n${err.message}`);
    } catch {}
    process.exit(1);
  });
}
