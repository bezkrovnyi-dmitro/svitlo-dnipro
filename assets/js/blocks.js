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

  /* ── аварійне повідомлення ── */
  (async function alertBox() {
    try {
      const a = await getJSON('data/alert.json?t=' + Date.now());
      if (!a || !a.text || (a.until && new Date(a.until) < new Date())) return;
      const el = q1('#alert'); el.hidden = false;
      el.innerHTML = `<div class="alertb" role="alert"><span aria-hidden="true">⚠️</span><p>${esc(a.text)}</p></div>`;
    } catch (e) {}
  })();

  /* ── погода (Open-Meteo, прямо з браузера) ── */
  const WMO = c => c === 0 ? ['☀️', 'ясно'] : c === 1 ? ['🌤️', 'переважно ясно'] : c === 2 ? ['⛅', 'мінлива хмарність'] : c === 3 ? ['☁️', 'хмарно']
    : c <= 48 ? ['🌫️', 'туман'] : c <= 57 ? ['🌦️', 'мряка'] : c <= 67 ? ['🌧️', c >= 66 ? 'крижаний дощ' : 'дощ'] : c <= 77 ? ['🌨️', 'сніг']
    : c <= 82 ? ['🌧️', 'злива'] : c <= 86 ? ['🌨️', 'снігопад'] : ['⛈️', 'гроза'];
  (async function weather() {
    const el = q1('#wxw'); if (!el || !C.city) return;
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${C.city.lat}&longitude=${C.city.lon}` +
        '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day' +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=4&timezone=Europe%2FKyiv&wind_speed_unit=ms';
      const w = await getJSON(u), c = w.current, d = w.daily;
      const t = v => (Math.round(v) > 0 ? '+' : '') + Math.round(v) + '°';
      const [ic, txt] = WMO(c.weather_code);
      const icon = c.weather_code === 0 && !c.is_day ? '🌙' : ic;
      const dn = i => i === 0 ? 'Сьогодні' : i === 1 ? 'Завтра' : new Intl.DateTimeFormat('uk-UA', { weekday: 'short', timeZone: 'UTC' }).format(new Date(d.time[i] + 'T12:00:00Z'));
      el.hidden = false;
      el.innerHTML = `<div class="card wx"><div class="wxnow"><span class="wxi" aria-hidden="true">${icon}</span><div><b>${t(c.temperature_2m)}</b> <span class="muted">відчувається ${t(c.apparent_temperature)}</span><div>${C.city.name}: ${txt}, вітер ${Math.round(c.wind_speed_10m)} м/с</div></div></div>
        <div class="wxd">${d.time.map((_, i) => { const [di] = WMO(d.weather_code[i]); return `<div><span>${dn(i)}</span><i aria-hidden="true">${di}</i><b>${t(d.temperature_2m_max[i])}</b><small>${t(d.temperature_2m_min[i])}</small>${d.precipitation_probability_max[i] >= 30 ? `<small class="pr">💧${d.precipitation_probability_max[i]}%</small>` : ''}</div>`; }).join('')}</div></div>`;
    } catch (e) {}
  })();

  /* ── курси валют (data/rates.json, оновлює GitHub Actions) ── */
  (async function rates() {
    const el = q1('#fxw'); if (!el) return;
    try {
      const r = await getJSON('data/rates.json?t=' + Date.now());
      const f = n => n == null ? '—' : n.toFixed(2).replace('.', ',');
      const diff = (a, b) => { if (a == null || b == null) return ''; const x = a - b; if (Math.abs(x) < .005) return ''; return `<small class="${x > 0 ? 'up' : 'dn'}">${x > 0 ? '▲' : '▼'}${f(Math.abs(x))}</small>`; };
      const pair = p => p ? `<span class="p"><span>${f(p[0])}</span><i> / </i><span>${f(p[1])}</span></span>` : '—';
      const row = (cc, flag) => `<tr><th>${flag} ${cc.toUpperCase()}</th><td><b>${f(r.nbu && r.nbu[cc])}</b> ${r.nbu ? diff(r.nbu[cc], r.nbu[cc + '_prev']) : ''}</td><td>${pair(r.privat && r.privat[cc])}</td><td>${pair(r.mono && r.mono[cc])}</td></tr>`;
      el.hidden = false;
      el.innerHTML = `<div class="card fx"><h2>Курс валют</h2><div class="fxt"><table><thead><tr><th></th><th>НБУ${r.nbu ? ' на ' + esc(r.nbu.date.slice(0, 5)) : ''}</th><th>ПриватБанк<small>купівля / продаж</small></th><th>monobank<small>купівля / продаж</small></th></tr></thead>
        <tbody>${row('usd', '🇺🇸')}${row('eur', '🇪🇺')}</tbody></table></div></div>`;
    } catch (e) {}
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
    const tabs = q1('#phtabs'), list = q1('#phlist'); if (!tabs) return;
    // [назва, опис, номер для набору, як показати]
    const P = [
      ['💡 Світло', [
        ['ДТЕК Дніпровські електромережі', 'немає світла, аварії, графіки', '0800301497', '0 800 301 497'],
        ['ЦЕК', 'немає світла, аварії (райони ЦЕК)', '0800300015', '0 800 300 015'],
      ]],
      ['🏙️ Місто', [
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
    let cur = 0;
    const draw = () => {
      tabs.innerHTML = P.map(([t], i) => `<button type="button" role="tab" aria-selected="${i === cur}" data-i="${i}">${t}</button>`).join('');
      list.innerHTML = P[cur][1].map(([n, d, tel, show, href]) =>
        `<a class="ph" href="${href || 'tel:' + tel}"${href ? ' target="_blank" rel="noopener"' : ''}><span><b>${n}</b><small>${d}</small></span><span class="nm">${tel ? '📞 ' : '🔗 '}${show}</span></a>`).join('');
    };
    tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { cur = +b.dataset.i; draw(); } });
    draw();
  })();

  /* ── нагору ── */
  const tt = q1('#totop'); if (tt) tt.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
})();
