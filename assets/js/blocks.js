/* Решта блоків: аварійне повідомлення, погода, курси, посилка, «додати на екран»,
   калькулятор техніки, «поділитися», телефони. Використовує спільні функції з app.js
   (esc, store, kyiv, stateNow, dayFor, hasPlan, hhmm, endStr, opShort). */
'use strict';
(function () {
  const C = window.CONFIG || {};
  const q1 = s => document.querySelector(s);
  const siteUrl = () => C.site || (location.origin + location.pathname);
  const getJSON = async url => { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };

  /* ── спливна підказка ── */
  const toast = t => {
    let el = q1('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('in'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('in'), 2600);
  };
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); toast('Скопійовано ✓'); }
    catch (e) { prompt('Скопіюйте:', text); }
  };

  /* ── посилання на чат і баночку в шапці (з config.js) ── */
  (function chips() {
    const h = q1('#hchips'); if (!h) return;
    if (C.chat) h.insertAdjacentHTML('beforeend', `<a class="chip" href="${esc(C.chat)}" target="_blank" rel="noopener"><i aria-hidden="true">💬</i>Чат сусідів</a>`);
    if (C.donate) h.insertAdjacentHTML('beforeend', `<a class="chip" href="${esc(C.donate)}" target="_blank" rel="noopener"><i class="beat" aria-hidden="true">💛</i>Підтримати</a>`);
    const d = q1('#don');
    if (d && C.donate) {
      d.hidden = false;
      d.innerHTML = `<p>Сайт можна підтримати — навіть 20&nbsp;₴ допомагають платити за сервери.</p><div class="donb">` +
        [20, 50, 100].map(a => `<a class="btn" href="${esc(C.donate)}?a=${a}" target="_blank" rel="noopener">${a}&nbsp;₴</a>`).join('') + `</div>`;
    }
  })();

  /* ── аварійне повідомлення (data/alert.json: text, until, set) ── */
  (async function alertBox() {
    try {
      const a = await getJSON('data/alert.json?t=' + Date.now());
      if (!a || !a.text || (a.until && new Date(a.until) < new Date())) return;
      const at = a.set ? new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }).format(new Date(a.set)) : '';
      const el = q1('#alert'); el.hidden = false;
      el.innerHTML = `<div class="alertb" role="alert"><span class="ai" aria-hidden="true">⚠️</span><div><b>${esc(a.text)}</b>${at ? `<small>Повідомлення сайту о ${at}</small>` : ''}</div></div>`;
    } catch (e) {}
  })();

  /* ── світла немає не за графіком: оператори і міські служби ── */
  (function sos() {
    const op = q1('#opcall'), cs = q1('#csvc'); if (!op) return;
    const OPC = [
      ['dnem', 'ДТЕК Дніпровські електромережі', '0800301497', '0 800 301 497'],
      ['cek', 'ЦЕК', '0800300015', '0 800 300 015'],
    ];
    const draw = () => {
      const p = places.all()[0], first = p ? p.op : null;
      const arr = first ? [...OPC].sort((a, b) => (b[0] === first) - (a[0] === first)) : OPC;
      op.innerHTML = arr.map(([k, n, tel, show]) => `<a class="callb${k === first ? ' my' : ''}" href="tel:${tel}"><small>${n}${k === first ? ' · ваш оператор' : ''}</small><b>📞 ${show}</b></a>`).join('');
    };
    draw(); setInterval(draw, 60e3);
    document.addEventListener('click', e => { if (e.target.closest('[data-act="save"],[data-act="remove"]')) setTimeout(draw, 50); });
    const CS = [
      ['🏙️', 'Гаряча лінія міськради', 'вода, тепло, ліфти, аварії · цілодобово', 'tel:1530', '1530', 'city'],
      ['🔥', 'Газ — аварійна', 'запах газу, аварії', 'tel:104', '104', 'gas'],
      ['🏠', 'Пункти незламності', 'тепло, зв’язок, зарядити телефон', 'https://nezlamnist.gov.ua/', 'мапа', 'nez'],
    ];
    if (cs) cs.innerHTML = CS.map(([ic, n, d, href, show, c]) => `<a class="srow c-${c}" href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}><span class="ic" aria-hidden="true">${ic}</span><span><b>${n}</b><small>${d}</small></span><span class="nm">${href.startsWith('tel') ? '📞 ' : '🔗 '}${show}</span></a>`).join('');
  })();

  /* ── погода (Open-Meteo, прямо з браузера) ── */
  const WMO = c => c === 0 ? ['☀️', 'Ясно'] : c === 1 ? ['🌤️', 'Переважно ясно'] : c === 2 ? ['⛅', 'Мінлива хмарність'] : c === 3 ? ['☁️', 'Хмарно']
    : c <= 48 ? ['🌫️', 'Туман'] : c <= 57 ? ['🌦️', 'Мряка'] : c <= 67 ? ['🌧️', c >= 66 ? 'Крижаний дощ' : 'Дощ'] : c <= 77 ? ['🌨️', 'Сніг']
    : c <= 82 ? ['🌧️', 'Злива'] : c <= 86 ? ['🌨️', 'Снігопад'] : ['⛈️', 'Гроза'];
  (async function weather() {
    const el = q1('#wxw'); if (!el || !C.city) return;
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${C.city.lat}&longitude=${C.city.lon}` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_gusts_10m,is_day' +
        '&hourly=temperature_2m,weather_code,precipitation_probability,is_day&forecast_hours=27&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=7&timezone=Europe%2FKyiv&wind_speed_unit=ms';
      const w = await getJSON(u), c = w.current, d = w.daily;
      const t = v => (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '') + Math.abs(Math.round(v)) + '°';
      const [ic, txt] = WMO(c.weather_code);
      const icon = c.weather_code <= 1 && !c.is_day ? '🌙' : ic;
      const hm = s => s ? s.slice(11, 16) : '—';
      const dn = i => i === 1 ? 'Завтра' : new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'UTC' }).format(new Date(d.time[i] + 'T12:00:00Z')).replace(/^./, x => x.toUpperCase());
      // попередження
      const icy = d.temperature_2m_min[0] <= 1 && d.temperature_2m_max[0] >= -4 && (d.precipitation_probability_max[0] >= 30 || c.relative_humidity_2m >= 85 || [56, 57, 66, 67, 71, 73, 75, 77, 85, 86].includes(c.weather_code));
      const warn = c.wind_gusts_10m >= 15 ? '💨 Сильний вітер — обережно біля дерев і рекламних щитів'
        : icy ? '🧊 Може бути слизько — обережно на вулиці'
        : c.apparent_temperature <= -12 ? '🥶 Сильний мороз — одягайтеся тепліше'
        : d.temperature_2m_max[0] >= 32 ? '🥵 Спека — пийте воду й уникайте сонця вдень' : '';
      const hrs = (w.hourly && w.hourly.time || []).map((tm, i) => ({ tm, i })).filter((x, k) => k > 0 && k % 3 === 0).slice(0, 8);
      el.hidden = false;
      el.innerHTML = `<div class="card wx">
        <div class="wxtop"><span class="wxi" aria-hidden="true">${icon}</span>
          <div class="wxt"><b>${t(c.temperature_2m)}</b><span>${txt}, відчувається ${t(c.apparent_temperature)}</span></div>
          <div class="wxday"><small>сьогодні</small><b>${t(d.temperature_2m_max[0])}</b><small>${t(d.temperature_2m_min[0])}</small></div></div>
        ${warn ? `<div class="wxwarn">${warn}</div>` : ''}
        <div class="wxdet"><span>🌬️ Вітер <b>${Math.round(c.wind_speed_10m)} м/с</b></span><span>💧 Вологість <b>${c.relative_humidity_2m}%</b></span>
          <span>🌅 Світає <b>${hm(d.sunrise[0])}</b></span><span>🌇 Темніє <b>${hm(d.sunset[0])}</b></span></div>
        <p class="wxlbl">Найближча доба</p>
        <div class="wxh">${hrs.map(({ tm, i }) => { const h = w.hourly, [hi] = WMO(h.weather_code[i]); return `<div><span>${tm.slice(11, 16)}</span><i aria-hidden="true">${h.weather_code[i] <= 1 && !h.is_day[i] ? '🌙' : hi}</i><b>${t(h.temperature_2m[i])}</b>${h.precipitation_probability[i] >= 20 ? `<small>☂${h.precipitation_probability[i]}%</small>` : ''}</div>`; }).join('')}</div>
        <p class="wxlbl">Наступні дні</p>
        <div class="wxd">${d.time.slice(1).map((_, j) => { const i = j + 1, [di] = WMO(d.weather_code[i]); return `<div><span>${dn(i)}</span><i aria-hidden="true">${di}</i><b>${t(d.temperature_2m_max[i])}</b><small>${t(d.temperature_2m_min[i])}</small><small class="pr">☂${d.precipitation_probability_max[i] ?? 0}%</small></div>`; }).join('')}</div>
        <p class="wxsrc">☂ — імовірність дощу чи снігу · Погода в Дніпрі · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a></p></div>`;
    } catch (e) { el.innerHTML = '<div class="card wx"><p>Не вдалося завантажити погоду.</p></div>'; }
  })();

  /* ── курси валют (data/rates.json, оновлює GitHub Actions) ── */
  (async function rates() {
    const el = q1('#fxw'); if (!el) return;
    let r;
    try { r = await getJSON('data/rates.json?t=' + Date.now()); } catch (e) { el.innerHTML = '<div class="card"><p>Не вдалося завантажити курси.</p></div>'; return; }
    const SRC = { privat: ['ПриватБанк', 'готівка у відділеннях'], mono: ['monobank', 'картка'] };
    let src = SRC[store.get('fx-src')] && r[store.get('fx-src')] ? store.get('fx-src') : (r.privat ? 'privat' : 'mono');
    const f = n => n == null ? '—' : n.toFixed(2).replace('.', ',');
    const diff = (a, b) => { if (a == null || b == null) return ''; const x = a - b; if (Math.abs(x) < .005) return ''; return `<small class="${x > 0 ? 'up' : 'dn'}">${x > 0 ? '▲' : '▼'}${f(Math.abs(x))}</small>`; };
    const draw = () => {
      const b = r[src] || {};
      // «Купити» — ціна, за якою банк продає; «Продати» — за якою купує
      const row = (cc, sym, name) => `<div class="fxr"><span class="coin">${sym}</span><span class="fxn">${name}</span><b>${f(b[cc] && b[cc][1])}</b><b>${f(b[cc] && b[cc][0])}</b></div>`;
      el.hidden = false;
      el.innerHTML = `<div class="card fx"><div class="fxh"><header class="ch"><span class="chi c-green" aria-hidden="true">💱</span><div><h2>Курс валют</h2><p>${SRC[src][0]}, ${SRC[src][1]}</p></div></header><div class="seg">${Object.keys(SRC).filter(k => r[k]).map(k => `<button type="button" data-src="${k}" aria-selected="${k === src}">${SRC[k][0]}</button>`).join('')}</div></div>
        <div class="fxr fxhead"><span></span><span></span><span>Купити</span><span>Продати</span></div>
        ${row('usd', '$', 'Долар')}${row('eur', '€', 'Євро')}
        <p class="fxsrc">${r.nbu ? `НБУ на ${esc(r.nbu.date.slice(0, 5))}: $ ${f(r.nbu.usd)} ${diff(r.nbu.usd, r.nbu.usd_prev)} · € ${f(r.nbu.eur)} ${diff(r.nbu.eur, r.nbu.eur_prev)}` : ''}</p></div>`;
    };
    el.addEventListener('click', e => { const b = e.target.closest('[data-src]'); if (b) { src = b.dataset.src; store.set('fx-src', src); draw(); } });
    draw();
  })();

  /* ── де моя посилка ── */
  (function parcel() {
    const f = q1('#trkf'), inp = q1('#ttn'), h = q1('#trkh'); if (!f) return;
    const detect = v => {
      const s = v.replace(/\s+/g, '').toUpperCase();
      if (/^\d{14}$/.test(s)) return ['np', s];
      if (/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(s) || /^\d{13}$/.test(s)) return ['up', s];
      return [null, s];
    };
    const base = 'Нова пошта — 14 цифр, Укрпошта — 13 знаків. Відкриється офіційна сторінка пошти з вашим номером.';
    inp.addEventListener('input', () => {
      const [t] = detect(inp.value);
      h.textContent = t === 'np' ? '📦 Це Нова пошта' : t === 'up' ? '✉️ Це Укрпошта' : base;
      h.classList.remove('bad');
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const [t, s] = detect(inp.value);
      if (!t) { h.textContent = 'Не схоже на номер посилки. ' + base; h.classList.add('bad'); return; }
      const url = t === 'np' ? `https://novaposhta.ua/tracking/?cargo_number=${s}` : `https://track.ukrposhta.ua/tracking_UA.html?barcode=${s}`;
      window.open(url, '_blank', 'noopener');
    });
  })();

  /* ── додати на екран (PWA) ── */
  (function install() {
    const box = q1('#inst'); if (!box) return;
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const no = +store.get('inst-no') || 0;
    if (standalone || Date.now() < no) return;
    let evt = null;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); evt = e; box.hidden = false; });
    if (ios) box.hidden = false;
    q1('#instGo').addEventListener('click', async () => {
      if (evt) { evt.prompt(); const r = await evt.userChoice; if (r.outcome === 'accepted') box.hidden = true; evt = null; }
      else q1('#instIos').hidden = false;
    });
    q1('#instNo').addEventListener('click', () => { store.set('inst-no', String(Date.now() + 60 * 864e5)); box.hidden = true; });
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  })();

  /* ── калькулятор техніки ── */
  (function calc() {
    const el = q1('#calc'), out = q1('#calcres'); if (!el) return;
    const ITEMS = [
      ['💡', 'Світло (LED-лампи)', 30], ['📶', 'Роутер', 15], ['📱', 'Зарядка телефону', 10], ['💻', 'Ноутбук', 65],
      ['📺', 'Телевізор', 100], ['🧊', 'Холодильник', 150, 1], ['🔥', 'Газовий котел (насос)', 120, 1], ['🖥️', 'Комп’ютер', 300],
      ['💧', 'Насос (свердловина)', 750, 1], ['🍲', 'Мультиварка', 800], ['📡', 'Мікрохвильовка', 1100], ['♨️', 'Обігрівач', 1500],
      ['🫖', 'Електрочайник', 2000], ['🧺', 'Пральна машина', 2000, 1], ['🚿', 'Бойлер', 2000], ['👔', 'Праска', 2000],
    ];
    const saved = (store.get('calc') || '').split(',').filter(Boolean);
    el.innerHTML = ITEMS.map(([ic, n, w], i) => `<label class="ci"><input type="checkbox" value="${i}"${saved.includes(String(i)) ? ' checked' : ''}><span>${ic} ${n}</span><small>${w >= 1000 ? (w / 1000).toString().replace('.', ',') + ' кВт' : w + ' Вт'}</small></label>`).join('');
    const kw = w => w >= 1000 ? (w / 1000).toFixed(1).replace('.', ',').replace(',0', '') + ' кВт' : w + ' Вт';
    const up = (w, steps) => steps.find(s => s >= w) || Math.ceil(w / 1000) * 1000;
    const show = () => {
      const on = [...el.querySelectorAll('input:checked')].map(x => ITEMS[+x.value]);
      store.set('calc', [...el.querySelectorAll('input:checked')].map(x => x.value).join(',') || null);
      if (!on.length) { out.innerHTML = '<p class="muted">Позначте прилади вище.</p>'; return; }
      const sum = on.reduce((a, x) => a + x[2], 0);
      const motor = Math.max(0, ...on.filter(x => x[3]).map(x => x[2]));
      const need = Math.max(sum * 1.25, sum + motor * 2); // запас + пусковий струм мотора
      const inv = up(need, [300, 500, 600, 800, 1000, 1500, 2000, 2500, 3000, 3600, 4000, 5000, 6000, 8000, 10000]);
      const gen = up(sum * 1.3, [1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 7000, 8000, 10000]);
      const wh4 = Math.ceil(sum * 4 / 0.85 / 100) * 100;
      out.innerHTML = `<div class="cr"><span>Разом</span><b>${kw(sum)}</b></div>
        <div class="cr"><span>Інвертор / зарядна станція</span><b>від ${kw(inv)}</b></div>
        <div class="cr"><span>Ємність батареї на 4 години</span><b>≈ ${wh4 >= 1000 ? (wh4 / 1000).toFixed(1).replace('.', ',') + ' кВт·год' : wh4 + ' Вт·год'}</b></div>
        <div class="cr"><span>Генератор</span><b>від ${kw(gen)}</b></div>
        ${motor ? '<p class="hint">Холодильник, насос і пральна машина на старті беруть у 2–3 рази більше — тому інвертор із запасом.</p>' : ''}
        ${sum > 3680 ? '<p class="hint bad">Понад 3,7 кВт на одну лінію з автоматом 16&nbsp;А — автомат вибиватиме. Вмикайте потужне по черзі.</p>' : ''}`;
    };
    el.addEventListener('change', show); show();
  })();

  /* ── поділитися ── */
  const shareTo = (text, url) => {
    const t = encodeURIComponent(text), u = encodeURIComponent(url);
    return `<a class="sb st" href="https://t.me/share/url?url=${u}&text=${t}" target="_blank" rel="noopener">Telegram</a>
      <a class="sb sv" href="viber://forward?text=${encodeURIComponent(text + ' ' + url)}">Viber</a>
      ${navigator.share ? '<button type="button" class="sb so" data-act="native">Інші програми</button>' : ''}
      <button type="button" class="sb sc" data-act="copy">Скопіювати посилання</button>`;
  };
  (function shareBlock() {
    const el = q1('#shr'); if (!el) return;
    const text = 'Графік відключень світла в Дніпрі за адресою — коли буде світло сьогодні й завтра:';
    el.innerHTML = shareTo(text, siteUrl());
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'copy') copy(siteUrl());
      if (b.dataset.act === 'native') navigator.share({ title: 'Світло Дніпро', text, url: siteUrl() }).catch(() => {});
    });
  })();

  /* графік черги текстом — для «Надіслати сусідам» */
  window.shareQueue = id => {
    const [op, qk] = id.split(':'), k = kyiv();
    const line = (title, d) => !hasPlan(d) ? `${title}: графіка ще немає` : !d.off.length ? `${title}: без відключень` : `${title}: без світла ${d.off.map(([a, b]) => hhmm(a) + '–' + endStr(b)).join(', ')}`;
    const text = `💡 ${opShort(op)}, черга ${qk}\n${line('Сьогодні', dayFor(op, qk, k.date))}\n${line('Завтра', dayFor(op, qk, k.tomorrow))}`;
    const url = siteUrl() + '?q=' + encodeURIComponent(id);
    if (navigator.share) navigator.share({ title: 'Світло Дніпро', text, url }).catch(() => {});
    else copy(text + '\n' + url);
  };

  /* ── корисні телефони ── */
  (function phones() {
    const list = q1('#phgrid'); if (!list) return;
    // [назва, опис, номер для набору, як показати]
    const P = [
      ['🚨 Екстрені', [
        ['Єдиний номер екстреної допомоги', 'якщо не знаєте, куди дзвонити', '112', '112'],
        ['Пожежна, рятувальники (ДСНС)', 'пожежа, завали, обстріли', '101', '101'],
        ['Поліція', '', '102', '102'],
        ['Швидка допомога', '', '103', '103'],
        ['Газова аварійна служба', 'запах газу', '104', '104'],
      ]],
      ['💡 Світло й місто', [
        ['ДТЕК Дніпровські електромережі', 'немає світла, аварії, графіки', '0800301497', '0 800 301 497'],
        ['ЦЕК', 'немає світла, аварії (райони ЦЕК)', '0800300015', '0 800 300 015'],
        ['Гаряча лінія міської ради', 'вода, тепло, ліфти, комунальні аварії · цілодобово', '1530', '1530'],
        ['Пункти незламності', 'адреси на мапі', null, 'nezlamnist.gov.ua', 'https://nezlamnist.gov.ua/'],
      ]],
      ['👵 Пенсія, документи', [
        ['Пенсійний фонд', 'пенсія, субсидія', '0800503753', '0 800 503 753'],
        ['Податкова', 'ІПН, декларації, ФОП', '0800501007', '0 800 501 007'],
        ['Центр зайнятості', 'пошук роботи, виплати', '0800219730', '0 800 219 730'],
        ['МОЗ', 'ліки, лікар, лікарні', '0800505201', '0 800 505 201'],
        ['Пошук зниклих (НІБ)', 'зниклі безвісти, полонені', '1648', '1648'],
      ]],
      ['📦 Пошта, поїзди', [
        ['Нова пошта', 'посилки, цілодобово', '0800500609', '0 800 500 609'],
        ['Укрпошта', 'пенсія, посилки, перекази', '0800300545', '0 800 300 545'],
        ['Укрзалізниця', 'поїзди, квитки', '0800503111', '0 800 503 111'],
      ]],
      ['🏦 Банки', [
        ['ПриватБанк', 'з мобільного безкоштовно', '3700', '3700'],
        ['Ощадбанк', 'безкоштовно', '0800210800', '0 800 210 800'],
      ]],
      ['📱 Зв’язок', [
        ['Київстар', 'або 466 з Київстару', '0800300466', '0 800 300 466'],
        ['Vodafone', 'або 111 з Vodafone', '0800400111', '0 800 400 111'],
        ['lifecell', 'або 5433 з lifecell', '0800205433', '0 800 20 54 33'],
        ['Укртелеком', 'домашній телефон, інтернет', '0800506800', '0 800 506 800'],
      ]],
    ];
    list.innerHTML = P.map(([t, items]) => `<div class="card phcard"><h3>${t}</h3>${items.map(([n, d, tel, show, href]) =>
      `<a class="ph" href="${href || 'tel:' + tel}"${href ? ' target="_blank" rel="noopener"' : ''}><span><b>${n}</b>${d ? `<small>${d}</small>` : ''}</span><span class="nm">${show}</span></a>`).join('')}</div>`).join('');
  })();

  /* ── нагору ── */
  const tt = q1('#totop'); if (tt) tt.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
})();
