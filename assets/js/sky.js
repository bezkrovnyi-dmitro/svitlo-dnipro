/* Шапка: нічне небо, панорама Дніпра і сніг у сезон.
   Кожен будинок належить до однієї з реальних черг (window.SKYQUEUES),
   і його вікна гаснуть, коли за графіком у цієї черги немає світла (window.SKYQ). */
'use strict';

/* Новорічний сезон (1 грудня – 14 січня за київським часом) */
window.XMAS = (() => {
  try {
    const pp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', month: 'numeric', day: 'numeric' }).formatToParts(new Date());
    const g = t => +pp.find(x => x.type === t).value;
    const m = g('month'), d = g('day');
    return m === 12 ? (d >= 25 ? 'xmas' : 'pre') : m === 1 && d <= 14 ? 'ny' : '';
  } catch (e) { return ''; }
})();

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* детермінований «випадок»: однакова панорама при кожному відкритті */
const R = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

/* зорі та місяць */
(function stars() {
  const el = document.getElementById('stars'); if (!el) return;
  const n = innerWidth < 640 ? 28 : 56;
  let h = '<i class="moon" style="left:8%;top:22px"></i>';
  for (let i = 0; i < n; i++) {
    const s = 1 + Math.round(R(i, 21) * 1.4);
    h += `<i style="left:${(R(i, 22) * 100).toFixed(2)}%;top:${(R(i, 23) * 68).toFixed(2)}%;width:${s}px;height:${s}px;--d:${(2.5 + R(i, 24) * 4).toFixed(1)}s;--dl:${(-R(i, 25) * 5).toFixed(1)}s"></i>`;
  }
  el.innerHTML = h;
})();

/* побажання в сезон */
(function wish() {
  const el = document.getElementById('wish'); if (!el || !window.XMAS) return;
  const W = {
    pre: ['❄️ Світла й тепла кожній оселі цієї зими!', '❄️ Тримаймося разом — і зима мине.'],
    xmas: ['🎄 Зі святами! Світла, тепла і спокійних ночей.', '🎄 Хай у кожному вікні Дніпра горить світло.'],
    ny: ['🎆 З Новим роком! Хай світло буде завжди.', '🎄 Щасливого Нового року, Дніпро!'],
  }[window.XMAS];
  el.textContent = W[new Date().getDate() % W.length];
})();

/* типова розкладка черг, поки не прийшли дані */
const defaultQueues = () => {
  const q = [];
  for (let i = 1; i <= 18; i++) q.push({ id: `dnem:${i}.1`, label: `ДТЕК ДнЕМ · черга ${i}.1` });
  for (let i = 1; i <= 6; i++) for (const s of [1, 2]) q.push({ id: `cek:${i}.${s}`, label: `ЦЕК · черга ${i}.${s}` });
  return q;
};

(function sky() {
  const el = document.getElementById('sky'); if (!el) return;
  const B = 88; // лінія берега, нижче — річка

  /* центр панорами: «Парус», електростанція, ліхтар на набережній */
  const LANDMARK = (cx, xmas) => {
    const x = v => (cx + v).toFixed(1);
    const y = v => (B - v).toFixed(1);
    // «Парус»: вежа, чий дах — вітрило. Ліва стіна найвища, дах плавно спадає праворуч.
    const PL = -88, PW = 30, PR = PL + PW, PTOP = 80, PLOW = 54;
    const sail = `C${x(PL + 14)} ${y(PTOP - 1)} ${x(PR - 2)} ${y(PLOW + 16)} ${x(PR)} ${y(PLOW)}`;
    const roofAt = t => PTOP - (PTOP - PLOW) * Math.pow(t, 1.6); // висота даху на частці t ширини
    let parusWin = '', parusLit = '';
    for (let hh = PTOP - 6; hh > 8; hh -= 7) for (let c = 0; c < 4; c++) {
      const wx = PL + 4 + c * 6.5;
      if (hh + 2 > roofAt((wx + 3 - PL) / PW)) continue; // вікно не вилазить за дах
      const d = `M${x(wx)} ${y(hh)}h3v4h-3z`;
      if (R(hh, c + 40) < .08) parusLit += d; else parusWin += d;
    }
    const parus =
      `<g class="parus"><path d="M${x(PL)} ${B}V${y(PTOP)}${sail}V${B}z" fill="#2f3b5a"/>` +
      `<path d="M${x(PL)} ${B}V${y(PTOP)}h3V${B}z" fill="#3c4a72"/>` +
      `<path d="M${x(PL)} ${y(PTOP)}${sail}" fill="none" stroke="#6a7cae" stroke-width="1.1"/>` +
      `<path d="${parusWin}" fill="#1f2840"/><path d="${parusLit}" fill="#ffd23f" opacity=".55"/>` +
      `<rect x="${x(PL - 3)}" y="${y(PTOP + 4)}" width="${PW + 6}" height="${PTOP + 4}" fill="transparent"/></g>`;
    // Електростанція: машинний зал, димар, градирня. Клік — вимикає/вмикає світло всьому місту.
    const plant =
      `<g class="plant">` +
      `<path d="M${x(36)} ${B}C${x(42)} ${y(14)} ${x(40.5)} ${y(25)} ${x(39.5)} ${y(31)}H${x(54.5)}C${x(53.5)} ${y(25)} ${x(52)} ${y(14)} ${x(58)} ${B}z" fill="#4a5880"/>` + // градирня
      `<path d="M${x(39.5)} ${y(31)}h15v1.2h-15z" fill="#5f6f9c"/>` +
      `<path d="M${x(19.5)} ${B}V${y(44)}h4V${B}z" fill="#56668f"/>` + // димар
      `<path d="M${x(19.5)} ${y(40)}h4v2h-4zM${x(19.5)} ${y(33)}h4v2h-4z" fill="#c4505a"/>` +
      `<circle class="avia" cx="${x(21.5)}" cy="${y(45.2)}" r="1.1" fill="#ff5a5a"/>` +
      `<path d="M${x(3)} ${B}V${y(13)}l8-3h22V${B}z" fill="#3e4c74"/>` + // машинний зал
      `<path class="pw" d="M${x(7)} ${y(9)}h3v4h-3zM${x(13)} ${y(9)}h3v4h-3zM${x(25)} ${y(9)}h3v4h-3zM${x(30)} ${y(5)}h-2.6v4h2.6zM${x(7)} ${y(4)}h3v2.6h-3zM${x(13)} ${y(4)}h3v2.6h-3z"/>` +
      `<path class="bolt" d="M${x(20.8)} ${y(12)}l-2.4 4.6h2l-1 3.8 3.6-5h-2.1l1.3-3.4z"/>` +
      `<g class="smoke"><circle cx="${x(21.5)}" cy="${y(48)}" r="2.2"/><circle cx="${x(22.5)}" cy="${y(48)}" r="2.6" style="animation-delay:-1.4s"/><circle cx="${x(20.5)}" cy="${y(48)}" r="2" style="animation-delay:-2.8s"/>` +
      `<circle cx="${x(47)}" cy="${y(34)}" r="3.2" style="animation-delay:-.7s"/><circle cx="${x(46)}" cy="${y(34)}" r="3.6" style="animation-delay:-2.1s"/><circle cx="${x(48)}" cy="${y(34)}" r="3" style="animation-delay:-3.4s"/></g>` +
      `<rect x="${x(1)}" y="${y(52)}" width="60" height="52" fill="transparent"/></g>`;
    const plantSnow = xmas ? `<path d="M${x(3)} ${y(13)}l8-3h22v-1.8h-22l-8 3z" fill="#eef3f8" opacity=".9"/>` : '';
    const parusSnow = xmas ? `<path d="M${x(PL)} ${y(PTOP)}${sail}" fill="none" stroke="#eef3f8" stroke-width="2" opacity=".85"/>` : '';
    // ліхтар на набережній
    const lamp =
      `<path d="M${x(78)} ${B}V${y(30)}" stroke="#4a5677" stroke-width="1.6"/>` +
      `<path d="M${x(78)} ${y(30)}q0-3 5-3" stroke="#4a5677" stroke-width="1.4" fill="none"/>` +
      `<g class="lamp"><circle class="lglow" cx="${x(83.5)}" cy="${y(25.5)}" r="15" fill="url(#gl)"/><circle cx="${x(83.5)}" cy="${y(25.5)}" r="2.8" fill="#ffe680"/>` +
      `<rect x="${x(66)}" y="${y(46)}" width="32" height="46" fill="transparent"/></g>`;
    const ax = (cx + 30).toFixed(1); // станція трохи більша й «стоїть» на березі
    const big = s => `<g transform="translate(${ax} ${B}) scale(1.35) translate(-${ax} -${B})">${s}</g>`;
    return parus + parusSnow + big(plant + plantSnow) + lamp;
  };

  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const vw = Math.max(420, Math.round(W / H * 100)), cx = vw / 2;
    const Q = (window.SKYQUEUES && window.SKYQUEUES.length ? window.SKYQUEUES : defaultQueues());
    const order = Q.map((_, i) => i).sort((a, b) => R(a, 9) - R(b, 9));
    const xmas = !!window.XMAS;
    let houses = '', snow = '', k = 0;

    const add = (idx, left, w) => {
      const q = Q[order[k % Q.length]]; k++;
      let b = '', lit = '', dark = '', wi = 0;
      if (R(idx, 2) < .3) { // приватний будинок з дахом
        const h = 14 + Math.round(R(idx, 3) * 8), t = B - h;
        b += `M${left} ${B}V${t}h${w}V${B}z M${left - 2} ${t}l${w / 2 + 2} -11l${w / 2 + 2} 11z`;
        if (xmas) snow += `M${left - 2} ${t}l${w / 2 + 2} -11l${w / 2 + 2} 11l-3 0l-${w / 2 - 1} -8.4l-${w / 2 - 1} 8.4z`;
        for (const fx of [.26, .6]) {
          const d = `M${Math.round(left + w * fx)} ${t + 4}h5v6h-5z`;
          if (R(idx * 31 + wi++, 5) < .8) lit += d; else dark += d;
        }
      } else { // багатоповерхівка
        const h = 30 + Math.round(R(idx, 3) * 46), t = B - h;
        b += `M${left} ${B}V${t}h${w}V${B}z`;
        if (R(idx, 7) < .25 && w > 34) b += `M${left + 6} ${t}v-6h${w - 12}v6z`; // надбудова
        if (R(idx, 6) < .3) b += `M${left + w * .72} ${t}v-9h1.4v9z`; // антена
        if (xmas) snow += `M${left} ${t}h${w}v2.4h-${w}z`;
        const n = Math.floor((w - 6) / 8), x0 = left + (w - (n * 8 - 4)) / 2;
        for (let y = t + 5; y < B - 6; y += 9) for (let c = 0; c < n; c++) {
          const d = `M${(x0 + c * 8).toFixed(1)} ${y}h4v5h-4z`;
          if (R(idx * 97 + wi++, 5) < .74) lit += d; else dark += d;
        }
      }
      houses += `<g class="hz" data-q="${q.id}" data-x="${left}"><path class="bd" d="${b}"/><path class="wd" d="${dark}"/><path class="w" d="${lit}"/></g>`;
    };

    let x = cx - 108, i = 0;
    while (x > -60) { const w = 24 + Math.round(R(2 * i, 1) * 32); add(2 * i, x - w, w); x -= w + 1 + Math.round(R(2 * i, 4) * 4); i++; }
    x = cx + 108; i = 0;
    while (x < vw + 60) { const w = 24 + Math.round(R(2 * i + 1, 1) * 32); add(2 * i + 1, x, w); x += w + 1 + Math.round(R(2 * i + 1, 4) * 4); i++; }

    let wave = '', wave2 = '';
    for (let w = 0; w < vw; w += 40) { wave += `M${w} ${B + 4}q10 -2.4 20 0t20 0`; wave2 += `M${w + 20} ${B + 8.5}q10 -2 20 0t20 0`; }

    el.innerHTML =
      `<svg viewBox="0 0 ${vw} 100" preserveAspectRatio="xMidYMax meet" focusable="false">` +
      `<defs><radialGradient id="gl"><stop offset="0" stop-color="#ffd23f" stop-opacity=".9"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b3358"/><stop offset="1" stop-color="#132643"/></linearGradient></defs>` +
      `<rect x="0" y="${B}" width="${vw}" height="${100 - B}" fill="url(#river)"/>` +
      houses +
      (xmas ? `<path d="${snow}" fill="#eef3f8" opacity=".9"/>` : '') +
      LANDMARK(cx, xmas) +
      `<path class="wave" d="${wave}" fill="none" stroke="#4f78a8" stroke-width="1.2" opacity=".75"/>` +
      `<path class="wave" d="${wave2}" fill="none" stroke="#3d628f" stroke-width="1" opacity=".6" style="animation-duration:9s"/>` +
      `</svg>`;
    el.appendChild(tip);
    real(true);
  };

  /* підказка над панорамою */
  const tip = document.createElement('div'); tip.className = 'skytip'; tip.hidden = true;
  let tipT = 0;
  const say = (cx, txt) => {
    const r = el.getBoundingClientRect(); tip.textContent = txt; tip.hidden = false;
    const w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(r.width - w - 6, cx - r.left - w / 2)) + 'px';
    clearTimeout(tipT); tipT = setTimeout(() => (tip.hidden = true), 3400);
  };
  const buzz = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };
  const HZ = () => [...el.querySelectorAll('.hz')];

  /* реальний стан черг; після кліків користувача 90 с не втручаємось */
  let touched = 0, busy = 0;
  const info = q => { try { return window.SKYQ ? window.SKYQ(q) : null; } catch (e) { return null; } };
  const real = force => {
    if (!force && (Date.now() - touched < 90e3 || busy)) return;
    for (const g of HZ()) { const s = info(g.dataset.q); g.classList.toggle('off', !!(s && s.off)); }
    const pl = el.querySelector('.plant'); if (pl) pl.classList.remove('down');
  };
  window.skyReal = () => real(true);
  window.skyRedraw = () => { lastW = 0; go(); };

  el.addEventListener('click', e => {
    const G = HZ();
    if (e.target.closest('.lamp')) {
      if (busy) return; busy = 1; touched = Date.now(); buzz();
      say(e.clientX, 'Вимикаємо по черзі… 🔦');
      const byX = [...G].sort((a, b) => a.dataset.x - b.dataset.x), steps = 8, per = Math.ceil(byX.length / steps);
      G.forEach(g => g.classList.remove('off'));
      for (let s = 0; s < steps; s++) setTimeout(() => {
        G.forEach(g => g.classList.remove('off'));
        byX.slice(s * per, (s + 1) * per).forEach(g => g.classList.add('off')); buzz();
      }, s * 300);
      setTimeout(() => { G.forEach(g => g.classList.remove('off')); busy = 0; say(e.clientX, 'Світло всім! 💡 Дніпро тримається 💙💛'); }, steps * 300 + 200);
      return;
    }
    if (e.target.closest('.parus')) { buzz(); say(e.clientX, '«Парус» — йому світло не потрібне 😄'); return; }
    const pl = e.target.closest('.plant');
    if (pl) {
      if (busy) return; touched = Date.now(); buzz();
      const down = !pl.classList.contains('down');
      pl.classList.toggle('down', down);
      // хвиля від станції в обидва боки
      const cx = +pl.getBBox().x, byDist = [...G].sort((a, b) => Math.abs(a.dataset.x - cx) - Math.abs(b.dataset.x - cx));
      busy = 1;
      byDist.forEach((g, i) => setTimeout(() => g.classList.toggle('off', down), i * 35));
      setTimeout(() => { busy = 0; }, byDist.length * 35 + 100);
      say(e.clientX, down ? 'Станцію зупинено — місто без світла 🔌' : 'Станцію запущено — світло всім! ⚡');
      return;
    }
    const h = e.target.closest('.hz');
    if (h && !busy) { touched = Date.now(); buzz(); h.classList.toggle('off'); } // просто клац — без підказок
  });

  let lastW = 0;
  const go = () => { if (el.clientWidth !== lastW) { lastW = el.clientWidth; draw(); } };
  const start = () => {
    go(); setInterval(() => real(), 60e3);
    try { skyChat(el); } catch (e) {}
    if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(el._t); el._t = setTimeout(go, 150); }).observe(el);
  };
  if (document.readyState === 'complete') setTimeout(start, 0); else addEventListener('load', () => setTimeout(start, 0));
})();

/* Сусіди переговорюються над дахами. Коли черзі дають світло за графіком — будинки радіють. */
function skyChat(el) {
  const T = [
    ['Привіт, сусіде! 👋', 'Привіт! Світло є?', 'Є! Ставлю чайник ☕'],
    ['Дали світло! 💡', 'Нарешті! Вмикаю пральку 🧺'],
    ['Павербанк заряджений?', 'Аякже, і ліхтарик теж 🔋'],
    ['Що на вечерю?', 'Вареники! Поки є світло 🥟'],
    ['Вмикаю бойлер!', 'А я духовку', 'Тільки не все разом — автомат виб’є 😄'],
    ['Завтра о котрій вимикають?', 'Глянь на сайті — там твоя черга 😉'],
    ['На набережній гуляли?', 'Так, Дніпро сьогодні гарний 🌊'],
    ['Кіт знову на вашому балконі 🐈', 'Бо в нас тепліше 😄'],
    ['Ліфт працює?', 'Працює, але я пішки — для здоров’я 💪'],
    ['Хліб свіжий привезли 🥖', 'Дякую! Зараз спущуся'],
    ['Як ви там?', 'Тримаємось! Дніпро — фортеця 💙💛'],
    ['Хто цей сайт робить?', 'Небайдужі люди 💛', 'Скажу сусідам про нього!'],
  ];
  const M = [['Доброго ранку! ☀️', 'Доброго! Кава вже є ☕'], ['Ранку! Світло є?', 'Є! Встигну зварити кашу 🥣']];
  const N = [['Добраніч, сусіде 🌙', 'Добраніч! Хай світло буде 💛'], ['Ще не спите?', 'Дочитую книжку при лампі 📖']];
  const D = [['У вас є світло?', 'Немає 🕯️ А у вас?', 'У нас є. Приходьте на чай!'], ['У нас темно 🕯️', 'Тримайтеся! Скоро дадуть 💛'], ['Свічки маєте?', 'Ліхтарик є і павербанк 🔦']];

  let on = 0, vis = 1, inView = 1, tm = [], last = -1, lt = 0; const live = [], prev = {};
  const hr = () => { try { return +new Intl.DateTimeFormat('uk-UA', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Kyiv' }).format(new Date()); } catch (e) { return new Date().getHours(); } };
  const dark = () => el.querySelectorAll('.hz.off').length > el.querySelectorAll('.hz').length / 3;
  const clear = () => { tm.forEach(clearTimeout); tm = []; live.splice(0).forEach(b => { b.classList.remove('in'); setTimeout(() => b.remove(), 400); }); };
  const bubble = (txt, right, dk) => {
    const tip = el.querySelector('.skytip'); if (tip && !tip.hidden) return;
    const W = el.clientWidth; if (!W) return;
    const b = document.createElement('div'); b.className = 'skyb' + (right ? ' r' : '') + (dk ? ' dk' : ''); b.textContent = txt;
    const sp = W > 700 ? .22 : .06; b.style[right ? 'right' : 'left'] = Math.round((.02 + Math.random() * sp) * W) + 'px';
    el.appendChild(b); live.push(b);
    while (live.length > 2) { const o = live.shift(); o.classList.remove('in'); setTimeout(() => o.remove(), 400); }
    requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('in')));
    tm.push(setTimeout(() => { b.classList.remove('in'); setTimeout(() => b.remove(), 400); const i = live.indexOf(b); i >= 0 && live.splice(i, 1); }, 4200 + txt.length * 40));
  };
  const talk = lines => {
    let t = 0; const side = Math.random() < .5;
    lines.forEach((x, i) => { tm.push(setTimeout(() => { if (vis) bubble(x, (i % 2 === 1) !== side, /🕯️|темно|Немає/.test(x)); }, t)); t += 1900 + x.length * 35; });
    return t;
  };
  const pick = () => {
    const h = hr(); let pool = T;
    if (dark() && Math.random() < .5) pool = D;
    else if (h >= 6 && h < 10 && Math.random() < .4) pool = M;
    else if ((h >= 22 || h < 6) && Math.random() < .5) pool = N;
    let i; do { i = Math.floor(Math.random() * pool.length); } while (pool === T && i === last && T.length > 1);
    if (pool === T) last = i; return pool[i];
  };
  const loop = () => { clearTimeout(lt); if (!on) return; const d = vis ? talk(pick()) : 0; lt = setTimeout(loop, d + (vis ? 8000 + Math.random() * 7000 : 3000)); };
  const wake = () => { const was = vis; vis = inView && !document.hidden; if (!vis) clear(); else if (!was) { clearTimeout(lt); lt = setTimeout(loop, 900); } };
  if (window.IntersectionObserver) new IntersectionObserver(e => { inView = e[e.length - 1].isIntersecting; wake(); }).observe(el);
  document.addEventListener('visibilitychange', wake);

  // черзі дали світло за графіком — будинки радіють
  setInterval(() => {
    if (!window.SKYQ || !window.SKYQUEUES) return;
    for (const q of window.SKYQUEUES) {
      let s; try { s = window.SKYQ(q.id); } catch (e) { continue; } if (!s) continue;
      if (prev[q.id] === true && !s.off && vis) { clear(); talk(['Ура, світло дали! 🎉', `Вітаю, ${q.label.replace(/^.*· /, '')}! 💡`]); }
      prev[q.id] = !!s.off;
    }
  }, 60e3);
  on = 1; lt = setTimeout(loop, 2500);
}

/* Сніг у шапці в новорічний сезон */
(function snow() {
  if (!window.XMAS || REDUCED) return;
  const top = document.querySelector('.top'); if (!top) return;
  const c = document.createElement('canvas'); c.className = 'snow'; c.setAttribute('aria-hidden', 'true'); top.prepend(c);
  const x = c.getContext('2d'); let W = 0, H = 0, F = [], run = true, vis = true, raf = 0; const dpr = Math.min(2, devicePixelRatio || 1);
  const size = () => {
    W = top.clientWidth; H = top.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(80, W / 13));
    while (F.length < n) F.push({ x: Math.random() * W, y: Math.random() * H, r: .8 + Math.random() * 1.9, s: .25 + Math.random() * .6, d: Math.random() * 6.28 });
    F.length = n;
  };
  const tick = () => {
    raf = 0; if (!run || !vis) return;
    x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath();
    for (const f of F) {
      f.y += f.s; f.d += .01; f.x += Math.sin(f.d) * .35;
      if (f.y > H + 3) { f.y = -3; f.x = Math.random() * W; }
      if (f.x > W + 3) f.x = -3; if (f.x < -3) f.x = W + 3;
      x.moveTo(f.x + f.r, f.y); x.arc(f.x, f.y, f.r, 0, 6.283);
    }
    x.fill(); raf = requestAnimationFrame(tick);
  };
  const go = () => { if (run && vis && !raf) raf = requestAnimationFrame(tick); };
  new ResizeObserver(size).observe(top); size();
  new IntersectionObserver(es => { vis = es[0].isIntersecting; go(); }).observe(top);
  document.addEventListener('visibilitychange', () => { run = !document.hidden; go(); });
  go();
})();
