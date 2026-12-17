// Cloudflare Worker: пошук черги за адресою в м. Дніпро через YASNO.
// YASNO не дозволяє запити з браузера (немає CORS), тому сайт ходить сюди.
// Дозволені лише три запити й тільки для м. Дніпро:
//   /streets?dso=301&q=Поля
//   /houses?dso=301&street=1089&q=1
//   /group?dso=301&street=1089&house=69034
// Розгортання: dash.cloudflare.com → Workers & Pages → Create → вставити цей файл → Deploy.

const API = 'https://app.yasno.ua/api/blackout-service/public/shutdowns/addresses/v2';
const REGION = 3, CITY = 6, DSOS = ['301', '303'];
const ALLOWED_ORIGINS = ['https://bezkrovnyi-dmitro.github.io', 'http://localhost:8080'];

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get('origin') || '';
    const cors = {
      'access-control-allow-origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'access-control-allow-methods': 'GET, OPTIONS',
      vary: 'origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const u = new URL(req.url), p = u.searchParams;
    const dso = p.get('dso');
    if (!DSOS.includes(dso)) return json({ error: 'dso' }, 400, cors);
    const num = k => /^\d{1,9}$/.test(p.get(k) || '') ? p.get(k) : null;
    const q = (p.get('q') || '').slice(0, 60);

    let target;
    const base = `regionId=${REGION}&cityId=${CITY}&dsoId=${dso}`;
    if (u.pathname === '/streets') {
      if (q.trim().length < 2) return json([], 200, cors);
      target = `${API}/streets?${base}&query=${encodeURIComponent(q)}`;
    } else if (u.pathname === '/houses' && num('street')) {
      target = `${API}/houses?${base}&streetId=${num('street')}&query=${encodeURIComponent(q)}`;
    } else if (u.pathname === '/group' && num('street') && num('house')) {
      target = `${API}/group?${base}&streetId=${num('street')}&houseId=${num('house')}`;
    } else return json({ error: 'not found' }, 404, cors);

    // кеш на 6 годин: адреси змінюються рідко, а YASNO не варто навантажувати
    const cache = caches.default, key = new Request(target);
    let res = await cache.match(key);
    if (!res) {
      const r = await fetch(target, { headers: { accept: 'application/json' } });
      res = new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=21600' } });
      if (r.ok) ctx.waitUntil(cache.put(key, res.clone()));
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
    return out;
  },
};

const json = (v, status, headers) => new Response(JSON.stringify(v), { status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } });
