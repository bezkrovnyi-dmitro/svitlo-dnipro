// Збирає графіки відключень для м. Дніпро з публічного API YASNO
// і записує їх у data/schedule.json (сайт читає цей файл).
// Запуск: node scripts/fetch-schedule.mjs
import { writeFile, readFile, mkdir } from 'node:fs/promises';

const API = 'https://app.yasno.ua/api/blackout-service/public/shutdowns';
const REGION = 3; // Дніпро
const OPERATORS = [
  { key: 'dnem', dso: 301, name: 'ДТЕК Дніпровські електромережі', short: 'ДТЕК ДнЕМ' },
  { key: 'cek', dso: 303, name: 'Центральна енергетична компанія', short: 'ЦЕК' },
];
const OUT = new URL('../data/schedule.json', import.meta.url);

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'svitlo-dnipro/1.0' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (attempt >= 3) throw new Error(`${url}: ${e.message}`);
      await new Promise(res => setTimeout(res, 2000 * attempt));
    }
  }
}

// Залишаємо тільки проміжки без світла: [початок, кінець, тип] у хвилинах від півночі.
const day = d => d && {
  date: String(d.date || '').slice(0, 10),
  status: d.status || 'Unknown',
  off: (d.slots || []).filter(s => s.type !== 'NotPlanned').map(s => [s.start, s.end, s.type]),
};

const sortKey = k => k.split('.').map(Number).reduce((a, n) => a * 100 + n, 0);

const out = { source: 'https://yasno.ua', operators: {} };
let failed = 0;
for (const op of OPERATORS) {
  try {
    const raw = await getJson(`${API}/regions/${REGION}/dsos/${op.dso}/planned-outages`);
    const queues = {};
    let updated = '';
    for (const k of Object.keys(raw).sort((a, b) => sortKey(a) - sortKey(b))) {
      const q = raw[k];
      queues[k] = { today: day(q.today), tomorrow: day(q.tomorrow) };
      if (q.updatedOn > updated) updated = q.updatedOn;
    }
    out.operators[op.key] = { name: op.name, short: op.short, dso: op.dso, updated, queues };
  } catch (e) {
    failed++;
    console.error(`[${op.short}]`, e.message);
  }
}

// Якщо джерело недоступне — не затираємо останні добрі дані.
if (failed === OPERATORS.length) {
  console.error('Жодного оператора не отримано, файл не змінено.');
  process.exit(1);
}
if (failed) {
  try {
    const prev = JSON.parse(await readFile(OUT, 'utf8'));
    for (const op of OPERATORS) if (!out.operators[op.key] && prev.operators?.[op.key]) out.operators[op.key] = { ...prev.operators[op.key], stale: true };
  } catch {}
}

await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(OUT, JSON.stringify(out) + '\n');
console.log('OK:', Object.entries(out.operators).map(([k, v]) => `${k}=${Object.keys(v.queues).length}`).join(' '));
