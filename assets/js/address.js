/* Пошук черги за адресою: вулиця → будинок → черга.
   Запити йдуть через проксі CONFIG.addrApi (Cloudflare Worker або локальний serve.mjs) до YASNO,
   одразу для обох операторів (ДТЕК ДнЕМ — 301, ЦЕК — 303). */
'use strict';
(function () {
  const API = (window.CONFIG && window.CONFIG.addrApi) || '';
  const DSO = { 301: 'dnem', 303: 'cek' };
  const $ = s => document.querySelector(s);
  const street = $('#street'), sList = $('#streetList'), house = $('#house'), hList = $('#houseList'), hint = $('#addrHint');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const setHint = (t, bad) => { hint.textContent = t; hint.classList.toggle('bad', !!bad); };
  const opName = op => ({ dnem: 'ДТЕК ДнЕМ', cek: 'ЦЕК' }[op]);

  if (!API) { // проксі ще не налаштовано — показуємо вибір черги вручну
    $('#addrForm').hidden = true; $('#noAddr').hidden = false;
    addEventListener('load', () => window.toggleManual && window.toggleManual(true));
    return;
  }

  const get = async (path, params) => {
    const r = await fetch(`${API}/${path}?` + new URLSearchParams(params), { headers: { accept: 'application/json' } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  };
  // «вулиця Яворницького» → «Яворницького»: YASNO шукає за частиною назви
  const TYPES = /^(вулиця|вул\.?|проспект|просп\.?|пр-т\.?|пр\.|провулок|пров\.?|площа|пл\.?|бульвар|бульв\.?|б-р|узвіз|шосе|набережна|наб\.?|тупик|проїзд|майдан|житловий масив|ж\/м|ж-м|мкр\.?|мікрорайон)\s+/i;
  // тип вулиці буває і на початку («вулиця Усенка»), і в кінці («Європейська вулиця» — так пише OpenStreetMap)
  const TYPES_END = /\s+(вулиця|вул\.?|проспект|просп\.?|провулок|пров\.?|площа|пл\.?|бульвар|узвіз|шосе|набережна|тупик|проїзд|майдан|дорога)$/i;
  // YASNO пише апостроф як ’, а OpenStreetMap і клавіатури — як ʼ або '
  const apos = s => s.replace(/['`ʼ‘]/g, '’');
  const core = s => apos(s.trim().replace(/\s+/g, ' ').replace(TYPES, '').replace(TYPES_END, ''));
  const norm = s => s.toLowerCase().replace(/[’'`ʼ]/g, '').replace(/\s+/g, ' ').trim();

  /* ── список підказок із керуванням з клавіатури ── */
  function listbox(input, list, onPick) {
    let items = [], act = -1;
    const show = (arr, render) => {
      items = arr; act = -1;
      list.innerHTML = arr.map((x, i) => `<li role="option" id="${list.id}-${i}" data-i="${i}">${render(x)}</li>`).join('');
      list.hidden = !arr.length;
      input.setAttribute('aria-expanded', String(!!arr.length));
    };
    const hide = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
    const mark = i => { act = i; [...list.children].forEach((li, k) => li.classList.toggle('act', k === i)); if (i >= 0) { input.setAttribute('aria-activedescendant', `${list.id}-${i}`); list.children[i].scrollIntoView({ block: 'nearest' }); } };
    input.addEventListener('keydown', e => {
      if (list.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(items.length - 1, act + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, act - 1)); }
      else if (e.key === 'Enter') { e.preventDefault(); onPick(items[act >= 0 ? act : 0]); hide(); }
      else if (e.key === 'Escape') hide();
    });
    list.addEventListener('mousedown', e => e.preventDefault()); // не втрачати фокус
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { onPick(items[+li.dataset.i]); hide(); } });
    input.addEventListener('blur', () => setTimeout(hide, 150));
    return { show, hide, get items() { return items; } };
  }

  /* ── вулиці ── */
  let chosen = null; // {name, refs:[{dso, id}]}
  let sSeq = 0, sTimer = 0;
  const sBox = listbox(street, sList, pickStreet);

  async function searchStreets(text) {
    const seq = ++sSeq;
    const q = core(text);
    // номер черги замість адреси: «9.1»
    const m = text.trim().match(/^(\d{1,2})[.,](\d)$/);
    if (m) {
      const qk = `${+m[1]}.${m[2]}`, S = window.SKYQUEUES || [];
      const opts = ['dnem', 'cek'].filter(op => S.some(x => x.id === `${op}:${qk}`)).map(op => ({ queue: true, op, qk, name: `Черга ${qk} · ${opName(op)}` }));
      sBox.show(opts, x => `<b>${esc(x.name)}</b>`);
      setHint(opts.length ? 'Оберіть оператора вашої черги.' : 'Такої черги немає в графіку.', !opts.length);
      return;
    }
    if (q.length < 2) { sBox.hide(); return; }
    setHint('Шукаємо…');
    try {
      const res = await Promise.all(Object.keys(DSO).map(dso => get('streets', { dso, q }).then(a => (a || []).map(x => ({ ...x, dso })))));
      if (seq !== sSeq) return;
      const by = new Map();
      for (const x of res.flat()) {
        const k = norm(x.value);
        if (!by.has(k)) by.set(k, { name: x.value.trim(), refs: [] });
        by.get(k).refs.push({ dso: x.dso, id: x.id });
      }
      const nq = norm(q);
      const arr = [...by.values()].sort((a, b) => {
        const sa = norm(core(a.name)).startsWith(nq) ? 0 : 1, sb = norm(core(b.name)).startsWith(nq) ? 0 : 1;
        return sa - sb || /^ріг/i.test(a.name) - /^ріг/i.test(b.name) || a.name.localeCompare(b.name, 'uk');
      }).slice(0, 14);
      sBox.show(arr, x => esc(x.name));
      setHint(arr.length ? 'Оберіть вулицю зі списку.' : 'Не знайшли такої вулиці. Спробуйте коротше (частину назви) або стару назву.', !arr.length);
      return arr;
    } catch (e) {
      if (seq === sSeq) setHint('Не вдалося зв’язатися з пошуком. Спробуйте ще раз або оберіть чергу вручну.', true);
    }
  }
  street.addEventListener('input', () => {
    chosen = null; $('#houseWrap').hidden = true; house.value = '';
    clearTimeout(sTimer); sTimer = setTimeout(() => searchStreets(street.value), 280);
  });
  street.addEventListener('focus', () => { if (!chosen && sBox.items.length) sList.hidden = false; });

  function pickStreet(x) {
    if (!x) return;
    if (x.queue) { street.value = ''; window.showAnswer(x.op, x.qk, ''); setHint('Почніть вводити назву вулиці — можна й стару. Потім оберіть будинок.'); return; }
    chosen = x; street.value = x.name;
    $('#houseWrap').hidden = false; house.value = '';
    setHint('Тепер введіть номер будинку.');
    house.focus();
    searchHouses('');
  }

  /* ── будинки ── */
  let hSeq = 0, hTimer = 0;
  const hBox = listbox(house, hList, pickHouse);
  const natural = (a, b) => a.value.localeCompare(b.value, 'uk', { numeric: true });

  async function searchHouses(text) {
    if (!chosen) return;
    const seq = ++hSeq, q = text.trim();
    try {
      const res = await Promise.all(chosen.refs.map(r => get('houses', { dso: r.dso, street: r.id, q }).then(a => (a || []).map(h => ({ ...h, dso: r.dso, street: r.id })))));
      if (seq !== hSeq) return;
      const seen = new Set();
      const arr = res.flat().filter(h => { const k = h.dso + '|' + h.value; if (seen.has(k)) return false; seen.add(k); return true; });
      // спершу точний збіг і ті, що починаються з введеного
      const nq = q.toLowerCase();
      arr.sort((a, b) => (a.value.toLowerCase() === nq ? 0 : a.value.toLowerCase().startsWith(nq) ? 1 : 2) - (b.value.toLowerCase() === nq ? 0 : b.value.toLowerCase().startsWith(nq) ? 1 : 2) || natural(a, b));
      const twoOps = new Set(arr.map(h => h.dso)).size > 1;
      hBox.show(arr.slice(0, 30), h => esc(h.value) + (twoOps ? ` <small>${opName(DSO[h.dso])}</small>` : ''));
      if (q && !arr.length) setHint('Такого номера немає у списку. Перевірте номер або спробуйте без літери чи корпусу.', true);
      else if (q || arr.length) setHint('Оберіть будинок зі списку.');
      return arr;
    } catch (e) {
      if (seq === hSeq) setHint('Не вдалося зв’язатися з пошуком. Спробуйте ще раз.', true);
    }
  }
  house.addEventListener('input', () => { clearTimeout(hTimer); hTimer = setTimeout(() => searchHouses(house.value), 220); });
  house.addEventListener('focus', () => { if (hBox.items.length) hList.hidden = false; });

  async function pickHouse(h) {
    if (!h || !chosen) return;
    house.value = h.value;
    setHint('Визначаємо чергу…');
    try {
      const g = await get('group', { dso: h.dso, street: h.street, house: h.id });
      if (!g || g.group == null) { setHint('Для цього будинку оператор не вказав черги.', true); return; }
      const op = DSO[h.dso], qk = `${g.group}.${g.subgroup ?? 1}`;
      const ok = (window.SKYQUEUES || []).some(x => x.id === `${op}:${qk}`);
      if (!ok) { setHint(`Оператор вказав чергу ${qk}, але її немає в поточному графіку.`, true); return; }
      setHint(`Знайшли: ${opName(op)}, черга ${qk}.`);
      window.showAnswer(op, qk, `${chosen.name}, ${h.value}`);
    } catch (e) { setHint('Не вдалося визначити чергу. Спробуйте ще раз.', true); }
  }

  // тип вулиці одним словом: щоб «проспект Яворницького» не сплутати з «провулком Яворницького»
  const kind = s => {
    const m = s.trim().match(TYPES) || s.trim().match(TYPES_END);
    const t = m ? m[1].toLowerCase() : 'вул';
    return t.startsWith('пров') ? 'пров' : /^(просп|пр-т|пр\.)/.test(t) ? 'просп' : t.startsWith('пл') ? 'пл'
      : /^(бул|б-р)/.test(t) ? 'бул' : t.startsWith('наб') ? 'наб' : t.startsWith('вул') ? 'вул' : t;
  };
  function bestStreet(arr, road) {
    const want = norm(core(road)), ww = want.split(' '), wk = kind(road);
    const score = x => {
      if (/^ріг/i.test(x.name)) return -1;
      const c = norm(core(x.name));
      const t = kind(x.name) === wk ? 0.5 : 0;
      if (c === want) return 3 + t;
      if (c.endsWith(' ' + want) || want.endsWith(' ' + c)) return 2 + t; // «Усенка» ↔ «Павла Усенка»
      return ww.every(w => c.split(' ').includes(w)) ? 1 + t : 0;
    };
    const sc = arr.map(x => [score(x), x]).sort((a, b) => b[0] - a[0]);
    if (!sc.length || sc[0][0] < 1) return null;
    return sc.filter(x => x[0] === sc[0][0]).length === 1 ? sc[0][1] : null;
  }

  /* ── «Знайти мою адресу» за GPS ── */
  const gps = $('#gps');
  if (!navigator.geolocation) gps.hidden = true;
  gps.addEventListener('click', () => {
    setHint('Визначаємо, де ви…');
    gps.disabled = true;
    const fail = t => { gps.disabled = false; setHint(t, true); };
    const ask = high => navigator.geolocation.getCurrentPosition(async pos => {
      try {
        const { latitude: lat, longitude: lon } = pos.coords;
        setHint('Шукаємо адресу за координатами…');
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=uk`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json(), a = j.address || {};
        const city = a.city || a.town || a.village || '';
        if (city && !/дніпро/i.test(city)) return fail(`Схоже, ви зараз не в Дніпрі (${city}). Введіть адресу вручну.`);
        const road = a.road || a.pedestrian || a.residential || a.footway || '';
        if (!road) return fail('Поруч не знайшли вулиці. Введіть адресу вручну.');
        const found = road + (a.house_number ? ', ' + a.house_number : '');
        // спершу повна назва, потім найдовше слово з неї
        const words = core(road).split(' ').sort((x, y) => y.length - x.length);
        let arr = [], q = core(road);
        street.value = q; arr = (await searchStreets(q)) || [];
        if (!arr.length && words[0] && words[0] !== q) { q = words[0]; street.value = q; arr = (await searchStreets(q)) || []; }
        const hit = bestStreet(arr, road);
        if (!hit) {
          gps.disabled = false;
          if (arr.length) { street.focus(); setHint(`Ваша адреса: ${found}. Оберіть свою вулицю зі списку.`); }
          else setHint(`Ваша адреса: ${found}. Такої вулиці немає у списку оператора — спробуйте ввести стару назву.`, true);
          return;
        }
        sBox.hide(); pickStreet(hit);
        if (a.house_number) {
          house.value = a.house_number;
          const hs = (await searchHouses(a.house_number)) || [];
          const hn = String(a.house_number).toLowerCase().replace(/\s+/g, '');
          const exact = hs.filter(h => h.value.toLowerCase().replace(/\s+/g, '') === hn);
          if (exact.length === 1) { hBox.hide(); pickHouse(exact[0]); }
          else { house.focus(); setHint(`Ваша адреса: ${found}. Оберіть будинок (або свій ввід) зі списку.`); }
        } else { house.focus(); setHint(`Знайшли вулицю: ${hit.name}. Уведіть номер будинку.`); }
        gps.disabled = false;
      } catch (e) { fail('Не вдалося визначити адресу за координатами. Введіть її вручну.'); }
    }, err => {
      // без GPS (комп’ютер) точний режим часто не встигає — пробуємо ще раз звичайним
      if (high && err.code !== 1) { ask(false); return; }
      fail(err.code === 1 ? 'Браузер не дозволив доступ до місцезнаходження. Дозвольте його в налаштуваннях сайту (значок 🔒 біля адреси) і спробуйте ще раз.'
        : err.code === 2 ? 'Не вдалося визначити місцезнаходження. Перевірте, чи ввімкнено службу розташування на пристрої (у Windows: Параметри → Конфіденційність → Розташування).'
        : 'Місцезнаходження визначається задовго. Спробуйте ще раз або введіть адресу вручну.');
    }, { enableHighAccuracy: high, timeout: high ? 10000 : 20000, maximumAge: 300000 });
    ask(true);
  });
})();
