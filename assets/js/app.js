/* Світло Дніпро: графік, моя черга, усі черги */
'use strict';

const $ = s => document.querySelector(s);
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} },
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = m => { m = ((m % 1440) + 1440) % 1440; return String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const endStr = m => (m >= 1440 ? (m === 1440 ? '24:00' : 'завтра ' + hhmm(m - 1440)) : hhmm(m));
const dur = m => { const h = m / 60 | 0, mm = m % 60; return (h ? h + ' год' : '') + (h && mm ? ' ' : '') + (mm || !h ? mm + ' хв' : ''); };

/* київський час */
function kyiv() {
  const pp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const g = t => pp.find(x => x.type === t).value;
  const date = `${g('year')}-${g('month')}-${g('day')}`;
  const t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1);
  return { date, tomorrow: t.toISOString().slice(0, 10), min: +g('hour') * 60 + +g('minute') };
}
const dayName = iso => new Intl.DateTimeFormat('uk-UA', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));

const OPS = ['dnem', 'cek'];
let S = null; // дані з data/schedule.json

const opShort = op => (S && S.operators[op] && S.operators[op].short) || { dnem: 'ДТЕК ДнЕМ', cek: 'ЦЕК' }[op];
const queuesOf = op => (S && S.operators[op] ? Object.keys(S.operators[op].queues) : []);

/* графік черги на конкретну дату (сьогодні/завтра за Києвом) */
function dayFor(op, qk, date) {
  const q = S && S.operators[op] && S.operators[op].queues[qk]; if (!q) return null;
  for (const d of [q.today, q.tomorrow]) if (d && d.date === date) return d;
  return null;
}
const hasPlan = d => d && (d.status === 'ScheduleApplies' || d.off.length > 0);
const STATUS = {
  WaitingForSchedule: 'Графік ще не оприлюднили.',
  EmergencyShutdowns: 'Діють аварійні відключення — графік зараз не діє.',
};
const statusText = d => (!d ? 'Графіка на цей день ще немає.' : STATUS[d.status] || (hasPlan(d) ? '' : 'Відключень за графіком не заплановано.'));

/* стан черги зараз: {off, maybe, until, from, unknown} */
function stateNow(op, qk) {
  const k = kyiv(), d = dayFor(op, qk, k.date);
  if (!hasPlan(d)) return { unknown: true };
  const tm = dayFor(op, qk, k.tomorrow);
  // проміжки сьогодні + завтра (зі зсувом на добу), щоб рахувати через північ
  const iv = d.off.map(x => [x[0], x[1], x[2]]).concat(hasPlan(tm) ? tm.off.map(x => [x[0] + 1440, x[1] + 1440, x[2]]) : []);
  const cur = iv.find(x => x[0] <= k.min && k.min < x[1]);
  if (cur) {
    let end = cur[1];
    for (const x of iv) if (x[0] === end && x[2] === cur[2]) end = x[1]; // зшиваємо суміжні
    return { off: cur[2] === 'Definite', maybe: cur[2] !== 'Definite', until: end, left: end - k.min };
  }
  const next = iv.filter(x => x[0] > k.min).sort((a, b) => a[0] - b[0])[0];
  return { off: false, from: next ? next[0] : null, left: next ? next[0] - k.min : null };
}

/* для панорами в шапці */
window.SKYQ = id => {
  if (!S) return null;
  const [op, qk] = id.split(':'); const s = stateNow(op, qk);
  if (s.unknown) return null;
  return { off: !!s.off };
};

/* ───────── смуга доби ───────── */
function bar(d, nowMin, cls = '') {
  if (!hasPlan(d)) return `<div class="bar none ${cls}"></div>`;
  const seg = d.off.map(([a, b, t]) => `<i class="${t === 'Definite' ? '' : 'maybe'}" style="left:${(a / 14.4).toFixed(3)}%;width:${((b - a) / 14.4).toFixed(3)}%" title="${hhmm(a)}–${endStr(b)}"></i>`).join('');
  const now = nowMin != null ? `<span class="now" style="left:${(nowMin / 14.4).toFixed(2)}%"></span>` : '';
  return `<div class="bar ${cls}">${seg}${now}</div>`;
}
const ticks = () => `<div class="ticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`;
const ivList = (d, nowMin) => `<ul class="ivs">${d.off.map(([a, b, t]) =>
  `<li class="${t === 'Definite' ? '' : 'maybe'}${nowMin != null && b <= nowMin ? ' past' : ''}">${hhmm(a)}–${endStr(b)}</li>`).join('')}</ul>`;

/* ───────── моя черга ───────── */
let picking = false, pickOp = null;
const myQ = () => { const v = store.get('my-queue'); if (!v) return null; const [op, qk] = v.split(':'); return S && S.operators[op] && S.operators[op].queues[qk] ? { op, qk } : null; };

function renderPicker() {
  const cur = myQ();
  const op = pickOp || (cur && cur.op) || 'dnem';
  const opsBtns = OPS.filter(o => S.operators[o]).map(o => `<button type="button" data-op="${o}" aria-selected="${o === op}">${esc(opShort(o))}</button>`).join('');
  const grid = queuesOf(op).map(qk => {
    const s = stateNow(op, qk);
    return `<button type="button" data-q="${op}:${qk}" class="${cur && cur.op === op && cur.qk === qk ? 'cur' : ''}" title="${s.unknown ? '' : s.off ? 'зараз немає світла' : 'зараз є світло'}">${qk}<span class="dot${s.unknown || s.off ? '' : ' lit'}"></span></button>`;
  }).join('');
  return `<div class="card pick"><h2>Оберіть свою чергу</h2>
    <p class="muted small" style="margin:0">Спершу оператора, потім номер черги. Ми запам’ятаємо вибір на цьому пристрої.</p>
    <div class="seg wide" data-role="op">${opsBtns}</div>
    <div class="qgrid">${grid}</div>
    <p class="howto">Не знаєте свою чергу? Знайдіть свою адресу на сайті <a href="https://yasno.ua" target="_blank" rel="noopener">YASNO</a> — там вказано і оператора, і чергу.${cur ? ' <button type="button" class="lnk" data-act="cancel">Скасувати</button> · <button type="button" class="lnk rm" data-act="remove">Прибрати мою чергу</button>' : ''}</p></div>`;
}

function renderMine(m) {
  const k = kyiv(), s = stateNow(m.op, m.qk);
  const dT = dayFor(m.op, m.qk, k.date), dM = dayFor(m.op, m.qk, k.tomorrow);
  let st;
  if (s.unknown) st = `<div class="st on"><span class="ico">❔</span><div><b>Графіка немає</b><span class="sub">${esc(statusText(dT))}</span></div></div>`;
  else if (s.off) st = `<div class="st off"><span class="ico">🕯️</span><div><b>Світла немає</b><span class="sub">за графіком до ${endStr(s.until)}</span><div class="left">ще ${dur(s.left)}</div></div></div>`;
  else st = `<div class="st on"><span class="ico">💡</span><div><b>Світло є</b><span class="sub">${s.from != null ? 'наступне відключення ' + (s.from >= 1440 ? 'завтра о ' + hhmm(s.from - 1440) : 'о ' + hhmm(s.from)) : 'відключень за графіком більше немає'}</span>${s.left != null ? `<div class="left">ще ${dur(s.left)}${s.maybe ? ' · можливе відключення' : ''}</div>` : ''}</div></div>`;
  const block = (title, d, nowMin) => `<div class="dayblk"><h3>${title}</h3>${bar(d, nowMin)}${ticks()}${hasPlan(d) ? (d.off.length ? ivList(d, nowMin) : '<p class="note">Відключень не заплановано.</p>') : `<p class="note">${esc(statusText(d))}</p>`}</div>`;
  return `<div class="card"><div class="myhead"><span class="who">${esc(opShort(m.op))} · черга <b>${esc(m.qk)}</b></span><span class="acts"><button type="button" class="lnk" data-act="change">Змінити</button><button type="button" class="lnk rm" data-act="remove">Прибрати</button></span></div>
    ${st}
    ${block('Сьогодні, ' + dayName(k.date), dT, k.min)}
    ${block('Завтра, ' + dayName(k.tomorrow), dM, null)}</div>`;
}

function renderMy() {
  const el = $('#my'); if (!el || !S) return;
  const m = myQ();
  el.innerHTML = !m || picking ? renderPicker() : renderMine(m);
  renderHq();
}

$('#my').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.op) { pickOp = b.dataset.op; renderMy(); return; }
  if (b.dataset.q) { store.set('my-queue', b.dataset.q); picking = false; pickOp = null; renderMy(); renderAll(); return; }
  if (b.dataset.act === 'change') { picking = true; renderMy(); return; }
  if (b.dataset.act === 'cancel') { picking = false; pickOp = null; renderMy(); }
  if (b.dataset.act === 'remove') { store.set('my-queue', null); picking = false; pickOp = null; renderMy(); renderAll(); }
});

/* кнопка-статус у шапці */
function renderHq() {
  const hq = $('#hq'), m = myQ(); if (!hq) return;
  if (!m) { hq.hidden = true; return; }
  const s = stateNow(m.op, m.qk);
  if (s.unknown) { hq.hidden = true; return; }
  hq.hidden = false; hq.className = 'hq ' + (s.off ? 'off' : 'on');
  hq.innerHTML = `<span class="n">${esc(m.qk)}</span><span><b>${s.off ? 'Світла немає до ' + endStr(s.until) : s.from != null ? 'Світло є до ' + endStr(s.from) : 'Світло є'}</b>${esc(opShort(m.op))} · ваша черга</span><span class="ar" aria-hidden="true">›</span>`;
}
$('#hq').addEventListener('click', () => $('#my').scrollIntoView({ behavior: 'smooth', block: 'start' }));

/* ───────── усі черги ───────── */
let allOp = null, allDay = 'today';
function renderAll() {
  if (!S) return;
  const k = kyiv(), m = myQ();
  if (!allOp) allOp = (m && m.op) || 'dnem';
  $('#allOp').innerHTML = OPS.filter(o => S.operators[o]).map(o => `<button type="button" data-op="${o}" aria-selected="${o === allOp}">${esc(opShort(o))}</button>`).join('');
  $('#allDay').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === allDay)));
  const date = allDay === 'today' ? k.date : k.tomorrow, nowMin = allDay === 'today' ? k.min : null;
  const ds = queuesOf(allOp).map(qk => [qk, dayFor(allOp, qk, date)]);
  let h = `<p class="muted small" style="margin:6px 0 4px">${dayName(date)}</p>`;
  if (!ds.some(([, d]) => hasPlan(d))) h += `<div class="wait">${esc(statusText(ds[0] && ds[0][1]))}</div>`;
  else {
    h += ds.map(([qk, d]) => `<div class="row${m && m.op === allOp && m.qk === qk ? ' mine' : ''}"><span class="k">${esc(qk)}</span>${bar(d, nowMin)}</div>`).join('');
    h += `<div class="rowtick"><span></span>${ticks()}</div>`;
  }
  $('#allBody').innerHTML = h;
}
$('#allOp').addEventListener('click', e => { const b = e.target.closest('button[data-op]'); if (b) { allOp = b.dataset.op; renderAll(); } });
$('#allDay').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { allDay = b.dataset.v; renderAll(); } });

/* ───────── джерело й час оновлення ───────── */
function renderSrc() {
  const el = $('#src'); if (!el || !S) return;
  const t = iso => iso ? new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '—';
  const ups = OPS.filter(o => S.operators[o]).map(o => `${esc(opShort(o))}: ${t(S.operators[o].updated)}${S.operators[o].stale ? ' (не вдалося оновити)' : ''}`).join(' · ');
  el.innerHTML = `Дані: <a href="${esc(S.source)}" target="_blank" rel="noopener">YASNO</a> (ДТЕК Дніпровські електромережі, ЦЕК). Графік змінено: ${ups}.`;
}

/* ───────── завантаження ───────── */
async function load() {
  try {
    const r = await fetch('data/schedule.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    S = await r.json();
  } catch (e) {
    if (!S) $('#my').innerHTML = '<div class="card loading">Не вдалося завантажити графік. Перевірте інтернет і оновіть сторінку.</div>';
    return;
  }
  // посилання виду ?q=dnem:9.1 одразу відкриває потрібну чергу
  const qp = new URLSearchParams(location.search).get('q');
  if (qp) { const [o, k] = qp.split(':'); if (S.operators[o] && S.operators[o].queues[k]) store.set('my-queue', `${o}:${k}`); history.replaceState(null, '', location.pathname + location.hash); }
  window.SKYQUEUES = OPS.flatMap(o => queuesOf(o).map(qk => ({ id: `${o}:${qk}`, label: `${opShort(o)} · черга ${qk}` })));
  renderAll(); renderMy(); renderSrc();
  window.skyRedraw && window.skyRedraw();
}
const tick = () => {
  if (!S) return;
  if (!document.activeElement || !$('#my').contains(document.activeElement)) renderMy();
  renderAll(); window.skyReal && window.skyReal();
};

load();
setInterval(tick, 30e3);
setInterval(load, 5 * 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

/* більший шрифт */
(function () {
  const b = $('#fsz'); if (!b) return;
  const set = on => { document.documentElement.classList.toggle('big', on); b.setAttribute('aria-pressed', String(on)); store.set('big', on ? '1' : null); };
  set(store.get('big') === '1');
  b.addEventListener('click', () => set(!document.documentElement.classList.contains('big')));
})();
