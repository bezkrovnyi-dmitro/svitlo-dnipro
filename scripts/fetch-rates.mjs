// Курси валют: НБУ (офіційний, сьогодні й учора), ПриватБанк (готівка у відділеннях), monobank.
// Записує data/rates.json. Запуск: node scripts/fetch-rates.mjs
import { writeFile, readFile } from 'node:fs/promises';

const OUT = new URL('../data/rates.json', import.meta.url);
const get = async url => {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'svitlo-dnipro/1.0' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
};
const round = n => Math.round(n * 10000) / 10000;
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, '');

let prev = {};
try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
const out = { ...prev };

try {
  const nbu = await get('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json');
  const pick = (a, cc) => a.find(x => x.cc === cc);
  const usd = pick(nbu, 'USD'), eur = pick(nbu, 'EUR');
  // попередній робочий день: шукаємо назад, доки курс не відрізнятиметься датою
  const d = new Date(); let y = null;
  for (let i = 1; i <= 5 && !y; i++) {
    d.setUTCDate(d.getUTCDate() - 1);
    const a = await get(`https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json&date=${ymd(d)}`);
    const u = pick(a, 'USD');
    if (u && u.exchangedate !== usd.exchangedate) y = a;
  }
  out.nbu = { date: usd.exchangedate, usd: round(usd.rate), eur: round(eur.rate), usd_prev: y ? round(pick(y, 'USD').rate) : null, eur_prev: y ? round(pick(y, 'EUR').rate) : null };
} catch (e) { console.error('НБУ:', e.message); }

try {
  const p = await get('https://api.privatbank.ua/p24api/pubinfo?json&exchange&coursid=5');
  const f = cc => { const x = p.find(r => r.ccy === cc); return x ? [round(+x.buy), round(+x.sale)] : null; };
  out.privat = { usd: f('USD'), eur: f('EUR') };
} catch (e) { console.error('ПриватБанк:', e.message); }

try {
  const m = await get('https://api.monobank.ua/bank/currency');
  const f = code => { const x = m.find(r => r.currencyCodeA === code && r.currencyCodeB === 980); return x && x.rateBuy ? [round(x.rateBuy), round(x.rateSell)] : null; };
  out.mono = { usd: f(840), eur: f(978) };
} catch (e) { console.error('monobank:', e.message); }

if (!out.nbu && !out.privat && !out.mono) { console.error('Курсів немає, файл не змінено.'); process.exit(1); }
await writeFile(OUT, JSON.stringify(out) + '\n');
console.log('OK', JSON.stringify(out));
