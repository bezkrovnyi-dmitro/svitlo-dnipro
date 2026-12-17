// Локальний перегляд сайту: node scripts/serve.mjs  →  http://localhost:8080
// Також віддає /api/streets, /api/houses, /api/group — так само, як Cloudflare Worker
// (worker/address-proxy.js), щоб пошук за адресою працював і локально.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = +process.env.PORT || 8080;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const YASNO = 'https://app.yasno.ua/api/blackout-service/public/shutdowns/addresses/v2';
const cache = new Map();

async function api(path, p) {
  const dso = p.get('dso');
  if (!['301', '303'].includes(dso)) return [400, { error: 'dso' }];
  const num = k => (/^\d{1,9}$/.test(p.get(k) || '') ? p.get(k) : null);
  const q = (p.get('q') || '').slice(0, 60);
  const base = `regionId=3&cityId=6&dsoId=${dso}`;
  let url;
  if (path === '/streets') { if (q.trim().length < 2) return [200, []]; url = `${YASNO}/streets?${base}&query=${encodeURIComponent(q)}`; }
  else if (path === '/houses' && num('street')) url = `${YASNO}/houses?${base}&streetId=${num('street')}&query=${encodeURIComponent(q)}`;
  else if (path === '/group' && num('street') && num('house')) url = `${YASNO}/group?${base}&streetId=${num('street')}&houseId=${num('house')}`;
  else return [404, { error: 'not found' }];
  if (cache.has(url)) return cache.get(url);
  const r = await fetch(url, { headers: { accept: 'application/json' } });
  const out = [r.status, await r.json().catch(() => ({}))];
  if (r.ok) cache.set(url, out);
  return out;
}

createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    try {
      const [status, body] = await api(p.slice(4), u.searchParams);
      res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
    } catch (e) { res.writeHead(502).end(JSON.stringify({ error: e.message })); }
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(normalize(ROOT))) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
