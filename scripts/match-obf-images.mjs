#!/usr/bin/env node
/* Match catalog products to Open Beauty Facts (ODbL) front photos. No AI, no scraping of shops.
   Usage: node scripts/match-obf-images.mjs [--apply] [--limit N]
   Writes scripts/out/obf-matches.json for review. --apply writes only status "match" rows into public/catalog.json.
   A "match" needs: same brand, name words overlap, AND the same pack size. Anything weaker is "review" (never applied). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(ROOT, 'public', 'catalog.json');
const OK_HOST = /^https:\/\/images\.openbeautyfacts\.org\//i;
const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9%+.\s]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = new Set(['the', 'and', 'with', 'for', 'of', 'face', 'skin', 'by']);
const words = (s) => norm(s).split(' ').filter((w) => w && !STOP.has(w));

export function parseSize(s) {
  const m = norm(s).match(/(\d+(?:\.\d+)?)\s*(ml|g|gm|gram|grams|l|kg)\b/);
  if (!m) return null;
  let n = parseFloat(m[1]), u = m[2];
  if (u === 'gm' || u === 'gram' || u === 'grams') u = 'g';
  if (u === 'l') { n *= 1000; u = 'ml'; }
  if (u === 'kg') { n *= 1000; u = 'g'; }
  return { n, u };
}
const sameSize = (a, b) => a && b && a.u === b.u && Math.abs(a.n - b.n) < 0.5;

export function judge(p, c) {
  const reasons = [];
  if (!c || !c.code || !OK_HOST.test(c.image_front_url || '')) return { status: 'reject', reasons: ['no OBF front image'] };
  const pb = norm(p.brand).replace(/^the /, ''), cb = norm(c.brands).replace(/^the /, '');
  const brandOk = pb && cb && (cb.split(',').some((x) => x.trim().replace(/^the /, '') === pb) || cb.includes(pb) || pb.includes(cb));
  if (!brandOk) return { status: 'reject', reasons: ['brand differs'] };
  const want = words(p.name).filter((w) => !words(p.brand).includes(w));
  const have = new Set(words(c.product_name));
  const hit = want.filter((w) => have.has(w)).length;
  const overlap = want.length ? hit / want.length : 0;
  if (overlap < 0.6) return { status: 'reject', reasons: ['name overlap ' + Math.round(overlap * 100) + '%'] };
  const ps = parseSize(p.size), cs = parseSize(c.quantity);
  if (ps && cs && !sameSize(ps, cs)) return { status: 'reject', reasons: ['pack size differs (' + p.size + ' vs ' + c.quantity + ')'] };
  if (!ps || !cs) reasons.push('size not confirmable');
  return { status: reasons.length ? 'review' : 'match', reasons, overlap };
}

async function search(p) {
  const q = [p.brand, p.name].join(' ');
  const url = 'https://world.openbeautyfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,brands,quantity,image_front_url&search_terms=' + encodeURIComponent(q);
  const r = await fetch(url, { headers: { 'User-Agent': 'GNCare-catalog/1.0 (https://gn-care.vercel.app)' } });
  if (!r.ok) throw new Error('OBF ' + r.status);
  return (await r.json()).products || [];
}

async function main() {
  const apply = process.argv.includes('--apply');
  const li = process.argv.indexOf('--limit');
  const limit = li > -1 ? +process.argv[li + 1] : Infinity;
  const raw = JSON.parse(fs.readFileSync(CATALOG, 'utf8'));
  const list = Array.isArray(raw) ? raw : raw.products;
  const today = new Date().toISOString().slice(0, 10);
  const out = [];
  let n = 0;
  for (const p of list) {
    if (p.image || n >= limit) continue;
    n++;
    let best = null;
    try {
      for (const c of await search(p)) {
        const j = judge(p, c);
        if (j.status === 'reject') continue;
        if (!best || (j.status === 'match' && best.status !== 'match') || (j.status === best.status && j.overlap > best.overlap)) best = { ...j, code: c.code, image: c.image_front_url, obfName: c.product_name, obfSize: c.quantity };
      }
    } catch (e) { out.push({ id: p.id, status: 'error', error: String(e.message || e) }); continue; }
    out.push(best ? { id: p.id, brand: p.brand, name: p.name, size: p.size || null, ...best } : { id: p.id, brand: p.brand, name: p.name, status: 'none' });
    await new Promise((r) => setTimeout(r, 1200));
  }
  fs.mkdirSync(path.join(ROOT, 'scripts', 'out'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'scripts', 'out', 'obf-matches.json'), JSON.stringify(out, null, 2));
  const counts = out.reduce((a, x) => (a[x.status] = (a[x.status] || 0) + 1, a), {});
  console.log('OBF matching:', JSON.stringify(counts));
  if (!apply) return;
  let changed = 0;
  for (const m of out) {
    if (m.status !== 'match') continue;
    const p = list.find((x) => x.id === m.id);
    p.image = m.image; p.imagePage = 'https://world.openbeautyfacts.org/product/' + m.code;
    p.imageSource = 'Open Beauty Facts'; p.imageLicense = 'ODbL'; p.imageCheckedOn = today;
    p.imageAlt = p.imageAlt || (p.brand + ' ' + p.name);
    changed++;
  }
  fs.writeFileSync(CATALOG, JSON.stringify(raw, null, 2) + '\n');
  console.log('Applied', changed, 'verified photos to catalog.json');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
