/* Світло Дніпро: графік, мої адреси, відповідь, усі черги */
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
const validQ = (op, qk) => !!(S && S.operators[op] && S.operators[op].queues[qk]);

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

/* стан черги зараз: {off, maybe, until, from, left, unknown} */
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
  return s.unknown ? null : { off: !!s.off };
};

/* ───────── смуга доби ───────── */
function bar(d, nowMin) {
  if (!hasPlan(d)) return `<div class="bar none"></div>`;
  const seg = d.off.map(([a, b, t]) => `<i class="${t === 'Definite' ? '' : 'maybe'}" style="left:${(a / 14.4).toFixed(3)}%;width:${((b - a) / 14.4).toFixed(3)}%" title="${hhmm(a)}–${endStr(b)}"></i>`).join('');
  const now = nowMin != null ? `<span class="now" style="left:${(nowMin / 14.4).toFixed(2)}%"></span>` : '';
  return `<div class="bar">${seg}${now}</div>`;
}
const ticks = () => `<div class="ticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>`;
const ivList = (d, nowMin) => `<ul class="ivs">${d.off.map(([a, b, t]) =>
  `<li class="${t === 'Definite' ? '' : 'maybe'}${nowMin != null && b <= nowMin ? ' past' : ''}">${hhmm(a)}–${endStr(b)}</li>`).join('')}</ul>`;

/* ───────── збережені адреси ───────── */
const places = {
  all() {
    let a = [];
    const raw = store.get('my-places');
    try { a = JSON.parse(raw || '[]'); } catch (e) {}
    // перший візит: адреса за замовчуванням (якщо її прибрати, зберігається порожній список і вона не повертається)
    const def = (window.CONFIG || {}).defaultPlace;
    if (raw == null && !store.get('my-queue') && def) { a = [{ op: def.op, qk: def.qk, label: def.label || '' }]; store.set('my-places', JSON.stringify(a)); }
    const old = store.get('my-queue'); // перенос зі старої версії (одна черга)
    if (old) {
      const [op, qk] = old.split(':');
      if (!a.some(p => p.op === op && p.qk === qk)) a.unshift({ op, qk, label: '' });
      store.set('my-queue', null); store.set('my-places', JSON.stringify(a));
    }
    return a.filter(p => p && OPS.includes(p.op));
  },
  save(a) { store.set('my-places', JSON.stringify(a)); },
  has(p) { return this.all().some(x => x.op === p.op && x.qk === p.qk && (x.label || '') === (p.label || '')); },
  add(p) { const a = this.all(); if (!this.has(p)) { a.push({ op: p.op, qk: p.qk, label: p.label || '' }); this.save(a); } },
  remove(i) { const a = this.all(); a.splice(i, 1); this.save(a); },
};

/* картка графіка для місця {op, qk, label} */
/* контакти конкретного будинку з CONFIG.contacts (за підписом «вул. Моніторна, 10») */
const lc = s => String(s || '').toLowerCase().replace(/[’'`ʼ]/g, '').replace(/\s+/g, ' ').trim();
const fmtTel = t => t.replace(/^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/, '+380 $1 $2 $3 $4');
function contactsFor(label) {
  const m = lc(label).match(/^(.*),\s*([^,]+)$/); if (!m) return [];
  const words = m[1].split(' '), house = m[2].replace(/\s+/g, '');
  return ((window.CONFIG || {}).contacts || []).filter(x =>
    lc(x.house).replace(/\s+/g, '') === house && lc(x.street).split(' ').every(w => words.includes(w)));
}
function placeCard(p, mode, idx) {
  const k = kyiv(), s = stateNow(p.op, p.qk);
  const dT = dayFor(p.op, p.qk, k.date), dM = dayFor(p.op, p.qk, k.tomorrow);
  const title = p.label ? esc(p.label) : `Черга ${esc(p.qk)}`;
  const sub = `${esc(opShort(p.op))} · черга <b>${esc(p.qk)}</b>`;
  let st;
  if (!validQ(p.op, p.qk)) st = `<div class="st on"><span class="ico">❔</span><div><b>Черги немає в графіку</b><span class="sub">Можливо, оператор змінив нумерацію. Знайдіть адресу ще раз.</span></div></div>`;
  else if (s.unknown) st = `<div class="st on"><span class="ico">❔</span><div><b>Графіка немає</b><span class="sub">${esc(statusText(dT))}</span></div></div>`;
  else if (s.off) st = `<div class="st off"><span class="ico">🕯️</span><div><b>Світла немає</b><span class="sub">за графіком до ${endStr(s.until)}</span><div class="left">ще ${dur(s.left)}</div></div></div>`;
  else st = `<div class="st on"><span class="ico">💡</span><div><b>Світло є</b><span class="sub">${s.from != null ? 'наступне відключення ' + (s.from >= 1440 ? 'завтра о ' + hhmm(s.from - 1440) : 'о ' + hhmm(s.from)) : 'відключень за графіком більше немає'}</span>${s.left != null ? `<div class="left">ще ${dur(s.left)}${s.maybe ? ' · можливе відключення' : ''}</div>` : ''}</div></div>`;
  const block = (t, d, nowMin) => `<div class="dayblk"><h3>${t}</h3>${bar(d, nowMin)}${ticks()}${hasPlan(d) ? (d.off.length ? ivList(d, nowMin) : '<p class="note">Відключень не заплановано.</p>') : `<p class="note">${esc(statusText(d))}</p>`}</div>`;
  const acts = mode === 'mine'
    ? `<button type="button" class="lnk rm" data-act="remove" data-i="${idx}">Прибрати</button>`
    : (places.has(p) ? `<span class="saved">✓ Збережено</span>` : `<button type="button" class="btn sm" data-act="save">📌 Запам’ятати</button>`) +
      `<button type="button" class="x" data-act="close" aria-label="Закрити">✕</button>`;
  return `<div class="card place${mode === 'ans' ? ' ans' : ''}">
    <div class="myhead"><div><h2 class="ptitle">${title}</h2><span class="who">${sub}</span></div><div class="acts">${acts}</div></div>
    ${st}
    ${contactsFor(p.label).map(x => `<a class="pcontact" href="tel:${esc(x.phone)}"><span class="ico">🔧</span><span><span class="r">${esc(x.role)}</span><b>${esc(fmtTel(x.phone))}</b></span><span class="call">Подзвонити</span></a>`).join('')}
    ${block('Сьогодні, ' + dayName(k.date), dT, k.min)}
    ${block('Завтра, ' + dayName(k.tomorrow), dM, null)}
    <p class="pfoot"><button type="button" class="lnk" data-act="share" data-q="${p.op}:${esc(p.qk)}">📤 Надіслати графік сусідам</button></p></div>`;
}

function renderMine() {
  const el = $('#mine'); if (!el || !S) return;
  const a = places.all();
  el.innerHTML = a.length ? `<div class="secth"><h2>Мої адреси</h2><span class="muted">${a.length} ${a.length === 1 ? 'адреса' : a.length < 5 ? 'адреси' : 'адрес'}</span></div><div class="mgrid${a.length === 1 ? ' one' : ''}">` + a.map((p, i) => placeCard(p, 'mine', i)).join('') + '</div>' : '';
  $('#fwh').textContent = a.length ? 'Додати ще адресу' : 'Знайдіть свою чергу';
  renderHq();
}
$('#mine').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act === 'remove') { places.remove(+b.dataset.i); renderMine(); renderAns(); renderAll(); window.skyReal && window.skyReal(); }
  if (b.dataset.act === 'share') window.shareQueue && window.shareQueue(b.dataset.q);
});

/* ───────── відповідь на пошук ───────── */
let answer = null; // {op, qk, label}
window.showAnswer = (op, qk, label) => {
  answer = { op, qk, label: label || '' };
  setTab('home');
  renderAns();
  requestAnimationFrame(() => $('#ans').scrollIntoView({ behavior: 'smooth', block: 'start' }));
};
function renderAns() {
  const el = $('#ans'); if (!el) return;
  el.innerHTML = answer && S ? placeCard(answer, 'ans') : '';
}
$('#ans').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.act === 'save') { places.add(answer); renderMine(); renderAns(); renderAll(); }
  if (b.dataset.act === 'close') { answer = null; renderAns(); }
  if (b.dataset.act === 'share') window.shareQueue && window.shareQueue(b.dataset.q);
});

/* ───────── вибір черги вручну ───────── */
let pickOp = 'dnem';
function renderManual() {
  const el = $('#manual'); if (!el || !S || el.hidden) return;
  const ops = OPS.filter(o => S.operators[o]).map(o => `<button type="button" data-op="${o}" aria-selected="${o === pickOp}">${esc(opShort(o))}</button>`).join('');
  const grid = queuesOf(pickOp).map(qk => {
    const s = stateNow(pickOp, qk);
    return `<button type="button" data-q="${qk}" title="${s.unknown ? '' : s.off ? 'зараз немає світла' : 'зараз є світло'}">${qk}<span class="dot${s.unknown || s.off ? '' : ' lit'}"></span></button>`;
  }).join('');
  el.innerHTML = `<p class="hint" style="margin-top:14px">Оберіть оператора, потім номер черги:</p><div class="seg wide">${ops}</div><div class="qgrid">${grid}</div>`;
}
$('#manual').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.op) { pickOp = b.dataset.op; renderManual(); }
  else if (b.dataset.q) window.showAnswer(pickOp, b.dataset.q, '');
});
window.toggleManual = force => { const m = $('#manual'); m.hidden = force != null ? !force : !m.hidden; renderManual(); };
$('#manualBtn').addEventListener('click', () => window.toggleManual());

/* кнопка-статус у шапці */
function renderHq() {
  const hq = $('#hq'), p = places.all()[0]; if (!hq) return;
  if (!p || !validQ(p.op, p.qk)) { hq.hidden = true; return; }
  const s = stateNow(p.op, p.qk);
  if (s.unknown) { hq.hidden = true; return; }
  hq.hidden = false; hq.className = 'hq ' + (s.off ? 'off' : 'on');
  hq.innerHTML = `<span class="n">${esc(p.qk)}</span><span><b>${s.off ? 'Світла немає до ' + endStr(s.until) : s.from != null ? 'Світло є до ' + endStr(s.from) : 'Світло є'}</b>${esc(p.label || opShort(p.op) + ' · ваша черга')}</span><span class="ar" aria-hidden="true">›</span>`;
}
$('#hq').addEventListener('click', () => { setTab('home'); requestAnimationFrame(() => $('#mine').scrollIntoView({ behavior: 'smooth', block: 'start' })); });

/* ───────── усі черги: картки ───────── */
let allOp = null, allDay = 'today';
const same = (op, a, b) => JSON.stringify(S.operators[op].queues[a]) === JSON.stringify(S.operators[op].queues[b]);
/* черги оператора, згруповані за основним номером; підчерги з однаковим графіком — в одній картці */
function groupsOf(op) {
  const by = new Map();
  for (const qk of queuesOf(op)) { const n = qk.split('.')[0]; if (!by.has(n)) by.set(n, []); by.get(n).push(qk); }
  const out = [];
  for (const [n, subs] of by) {
    if (subs.every(q => same(op, subs[0], q))) out.push({ n, subs });
    else subs.forEach(q => out.push({ n: q, subs: [q] }));
  }
  return out;
}
const fromStr = m => (m >= 1440 ? 'завтра о ' + hhmm(m - 1440) : 'о ' + hhmm(m));
function qCard(op, g, date, nowMin, mineSet) {
  const qk = g.subs[0], d = dayFor(op, qk, date), today = nowMin != null;
  const mine = g.subs.some(q => mineSet.has(op + ':' + q));
  let cls, head, sub;
  if (!hasPlan(d)) { cls = 'none'; head = 'Графіка немає'; sub = statusText(d); }
  else if (today) {
    const s = stateNow(op, qk);
    if (s.off) { cls = 'off'; head = 'Зараз світла немає'; sub = 'за графіком до ' + endStr(s.until); }
    else if (s.maybe) { cls = 'on'; head = 'Можливе відключення'; sub = 'до ' + endStr(s.until); }
    else { cls = 'on'; head = 'Зараз світло є'; sub = s.from != null ? 'наступне відключення ' + fromStr(s.from) : 'відключень більше немає'; }
  } else {
    const tot = d.off.filter(x => x[2] === 'Definite').reduce((a, x) => a + x[1] - x[0], 0);
    cls = 'on'; head = d.off.length ? 'Без світла ' + dur(tot) : 'Без відключень'; sub = d.off.length ? 'відключень: ' + d.off.length : 'за графіком';
  }
  const chips = hasPlan(d) && d.off.length
    ? `<p class="qlbl">${today ? 'Відключення сьогодні:' : 'Відключення завтра:'}</p><div class="qiv">${d.off.map(([a, b, t]) => `<span class="${t === 'Definite' ? '' : 'maybe'}${today && b <= nowMin ? ' past' : ''}"><small>з</small> ${hhmm(a)} <small>до</small> ${endStr(b)}</span>`).join('')}</div>`
    : '';
  const big = g.subs.length > 1 || op === 'cek' ? esc(g.n) : esc(qk);
  return `<article class="qc ${cls}${mine ? ' mine' : ''}">
    <div class="qh"><span class="qn"><b>${big}</b><small>черга</small></span><div><b class="qs">${esc(head)}</b><span>${esc(sub)}</span></div></div>
    ${bar(d, nowMin)}${ticks()}
    ${chips}
    <div class="qsubs"><span>${g.subs.length > 1 ? 'Підчерги' : 'Черга'}</span>${g.subs.map(q => `<button type="button" data-q="${op}:${q}" title="Показати графік черги ${q}">${esc(q)}</button>`).join('')}${mine ? '<em>📍 ваша адреса</em>' : ''}</div>
  </article>`;
}
function renderAll() {
  if (!S) return;
  const k = kyiv(), mine = places.all(), mineSet = new Set(mine.map(p => p.op + ':' + p.qk));
  if (!allOp) allOp = (mine[0] && mine[0].op) || 'dnem';
  $('#allOp').innerHTML = OPS.filter(o => S.operators[o]).map(o => `<button type="button" data-op="${o}" aria-selected="${o === allOp}">${esc(opShort(o))}</button>`).join('');
  $('#allDay').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.v === allDay)));
  const date = allDay === 'today' ? k.date : k.tomorrow, nowMin = allDay === 'today' ? k.min : null;
  $('#allTitle').textContent = 'Усі черги ' + (allDay === 'today' ? 'сьогодні' : 'завтра');
  const dn = dayName(date); $('#allDate').textContent = dn[0].toUpperCase() + dn.slice(1) + ' · ' + opShort(allOp);
  const up = S.operators[allOp] && S.operators[allOp].updated;
  $('#allChecked').textContent = up ? '✓ Оператор оновив графік ' + new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(up)) : '';
  const gs = groupsOf(allOp);
  $('#allBody').innerHTML = gs.some(g => hasPlan(dayFor(allOp, g.subs[0], date)))
    ? gs.map(g => qCard(allOp, g, date, nowMin, mineSet)).join('')
    : `<div class="wait">${esc(statusText(dayFor(allOp, gs[0] && gs[0].subs[0], date)))}</div>`;
}
$('#allOp').addEventListener('click', e => { const b = e.target.closest('button[data-op]'); if (b) { allOp = b.dataset.op; renderAll(); } });
$('#allDay').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { allDay = b.dataset.v; renderAll(); } });
$('#allBody').addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (b) { const [o, q] = b.dataset.q.split(':'); window.showAnswer(o, q, ''); } });

/* ───────── світло не за графіком (аварійні відключення за даними YASNO) ─────────
   Показується, лише коли хоч в одного оператора на сьогодні статус EmergencyShutdowns.
   Для перевірки вигляду: ?test-emerg */
const OPTEL = { dnem: ['0800301497', '0 800 301 497'], cek: ['0800300015', '0 800 300 015'] };
function emergOps() {
  if (!S) return [];
  const k = kyiv(), test = /[?&]test-emerg\b/.test(location.search);
  return OPS.filter(o => S.operators[o] && (test && o === 'dnem' ||
    queuesOf(o).some(qk => { const d = dayFor(o, qk, k.date); return d && d.status === 'EmergencyShutdowns'; })));
}
window.emergOps = emergOps;
function renderEmerg() {
  const el = $('#emerg'); if (!el) return;
  const ops = emergOps(), mine = places.all().map(p => p.op);
  el.hidden = !ops.length;
  if (!ops.length) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="emerg" role="alert"><span class="ei" aria-hidden="true">⚡</span>
    <div class="et"><b>Світло не за графіком</b>
      <p>${ops.map(o => esc(opShort(o))).join(' і ')}: діють <b>аварійні відключення</b>. Звичайний графік зараз не діє — світло можуть вимкнути й увімкнути будь-коли.${ops.some(o => mine.includes(o)) ? ' Це стосується і вашої адреси.' : ''}</p>
      <small>Порада: заряджайте все, поки світло є, і не користуйтеся ліфтом.</small></div>
    <div class="ebtns">${ops.map(o => `<a class="ecall" href="tel:${OPTEL[o][0]}"><small>${esc(opShort(o))}</small>📞 ${OPTEL[o][1]}</a>`).join('')}</div></div>`;
}

/* ───────── джерело й час оновлення ───────── */
function renderSrc() {
  const el = $('#src'); if (!el || !S) return;
  const t = iso => iso ? new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : '—';
  const ups = OPS.filter(o => S.operators[o]).map(o => `${esc(opShort(o))}: ${t(S.operators[o].updated)}${S.operators[o].stale ? ' (не вдалося оновити)' : ''}`).join(' · ');
  el.innerHTML = `Дані: <a href="${esc(S.source)}" target="_blank" rel="noopener">YASNO</a> (ДТЕК Дніпровські електромережі, ЦЕК). Графік змінено: ${ups}.`;
  // непомітна позначка під меню: коли востаннє оновлювався графік
  const upd = $('#upd');
  if (upd) {
    const last = OPS.map(o => S.operators[o] && S.operators[o].updated).filter(Boolean).sort().pop();
    const d = last && new Date(last);
    if (d) {
      const k = kyiv(), day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(d);
      const tm = new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }).format(d);
      const when = day === k.date ? 'сьогодні о ' + tm : new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'long' }).format(d) + ' о ' + tm;
      upd.textContent = 'Оператор оновив графік ' + when + (OPS.some(o => S.operators[o] && S.operators[o].stale) ? ' · не вдалося перевірити' : '');
      upd.hidden = false;
    }
  }
}

/* ───────── завантаження ───────── */
let firstLoad = true;
async function load() {
  try {
    const r = await fetch('data/schedule.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    S = await r.json();
  } catch (e) {
    if (!S) $('#mine').innerHTML = '<div class="card loading">Не вдалося завантажити графік. Перевірте інтернет і оновіть сторінку.</div>';
    return;
  }
  if (firstLoad) {
    firstLoad = false;
    // посилання виду ?q=dnem:9.1 одразу показує графік черги
    const qp = new URLSearchParams(location.search).get('q');
    if (qp) { const [o, k] = qp.split(':'); if (validQ(o, k)) answer = { op: o, qk: k, label: '' }; history.replaceState(null, '', location.pathname + location.hash); }
  }
  window.SKYQUEUES = OPS.flatMap(o => queuesOf(o).map(qk => ({ id: `${o}:${qk}`, label: `${opShort(o)} · черга ${qk}` })));
  renderAll(); renderMine(); renderAns(); renderManual(); renderSrc(); renderEmerg();
  window.onSchedule && window.onSchedule();
  window.skyRedraw && window.skyRedraw();
}
const tick = () => {
  if (!S) return;
  renderMine(); renderAll(); renderManual(); renderAns(); window.skyReal && window.skyReal();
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

/* ───────── вкладки під шапкою ───────── */
const TABS = ['home', 'schedule', 'weather', 'city', 'transport', 'horo', 'help', 'tel'];
const OLD = { all: 'schedule', phones: 'tel', fw: 'home', mine: 'home', my: 'home', inst: 'home', trans: 'transport', wx: 'weather', pogoda: 'weather' }; // старі посилання
function goTab(t) {
  t = OLD[t] || t; if (!TABS.includes(t)) t = 'home';
  document.querySelectorAll('.tab').forEach(p => { p.hidden = p.dataset.tab !== t; });
  document.querySelectorAll('#tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.tab === t ? 'page' : 'false'));
  // якщо сторінку прокручено нижче меню — повертаємося до початку вкладки
  const nav = $('#tabs'), y = nav.getBoundingClientRect().top + scrollY;
  if (scrollY > y) scrollTo({ top: y });
  const cur = document.querySelector('#tabs a[aria-current="page"]');
  if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function setTab(t) { if (location.hash.slice(1) !== t) location.hash = t; else goTab(t); }
addEventListener('hashchange', () => goTab(location.hash.slice(1)));
goTab(location.hash.slice(1));
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-focus]'); if (!a) return;
  setTimeout(() => { const el = document.getElementById(a.dataset.focus); if (el && !el.closest('[hidden]')) el.focus(); }, 60);
});
