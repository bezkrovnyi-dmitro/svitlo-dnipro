/* Електрик Андрій: один раз за відвідування вилазить у кутку, вмикає лампочку й каже щось про світло.
   Використовує з app.js: places, stateNow, validQ, endStr, hhmm, kyiv.
   Для перевірки: ?mascot — показати знову. */
'use strict';
(function () {
  const force = /[?&]mascot\b/.test(location.search);
  try { if (!force && sessionStorage.getItem('mascot')) return; sessionStorage.setItem('mascot', '1'); } catch (e) {}

  const SVG = `<svg viewBox="0 0 170 210" aria-hidden="true" focusable="false">
  <defs>
    <pattern id="mPlaid" width="14" height="14" patternUnits="userSpaceOnUse">
      <rect width="14" height="14" fill="#e98a2c"/>
      <rect width="14" height="5" fill="#c8661a" opacity=".55"/>
      <rect width="5" height="14" fill="#c8661a" opacity=".55"/>
      <path d="M0 10h14M10 0v14" stroke="#ffc56b" stroke-width="1"/>
    </pattern>
    <radialGradient id="mGlow"><stop offset=".2" stop-color="#ffe066" stop-opacity=".9"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>
  </defs>
  <!-- рука на поясі -->
  <path d="M124 168 Q146 182 128 204" fill="none" stroke="url(#mPlaid)" stroke-width="17" stroke-linecap="round"/>
  <!-- тулуб -->
  <path d="M34 210 C34 168 54 146 85 146 C116 146 136 168 136 210 Z" fill="url(#mPlaid)"/>
  <!-- комбінезон -->
  <rect x="58" y="172" width="54" height="44" rx="7" fill="#33507e"/>
  <rect x="72" y="182" width="26" height="14" rx="3" fill="#2a4469"/>
  <path d="M62 176 L50 150 M108 176 L120 150" stroke="#33507e" stroke-width="9" stroke-linecap="round"/>
  <circle cx="62" cy="176" r="3.5" fill="#ffd23f"/><circle cx="108" cy="176" r="3.5" fill="#ffd23f"/>
  <!-- шия й голова -->
  <rect x="76" y="126" width="18" height="22" rx="6" fill="#e9ad7d"/>
  <circle cx="54" cy="100" r="7" fill="#f1bd8e"/><circle cx="116" cy="100" r="7" fill="#f1bd8e"/>
  <ellipse cx="85" cy="97" rx="31" ry="35" fill="#f4c595"/>
  <!-- волосся -->
  <g fill="#3a2618">
    <circle cx="60" cy="74" r="13"/><circle cx="72" cy="62" r="14"/><circle cx="87" cy="57" r="15"/><circle cx="102" cy="62" r="14"/>
    <circle cx="113" cy="75" r="12"/><circle cx="55" cy="87" r="9"/><circle cx="116" cy="89" r="8"/><circle cx="80" cy="66" r="10"/><circle cx="95" cy="68" r="9"/>
  </g>
  <!-- борода, вуса, рот -->
  <path d="M55 100 C55 134 70 142 85 142 C100 142 115 134 115 100 C107 116 96 120 85 120 C74 120 63 116 55 100 Z" fill="#5a3a22"/>
  <path d="M73 120 Q85 131 97 120 Z" fill="#8a2f22"/>
  <path d="M68 115 C74 108 81 110 85 113 C89 110 96 108 102 115 C95 118 89 117 85 116 C81 117 75 118 68 115 Z" fill="#46291a"/>
  <!-- ніс, щоки -->
  <ellipse cx="85" cy="106" rx="6" ry="5" fill="#e3a273"/>
  <circle cx="64" cy="108" r="5" fill="#f19a83" opacity=".45"/><circle cx="106" cy="108" r="5" fill="#f19a83" opacity=".45"/>
  <!-- брови, очі, окуляри -->
  <path d="M63 83 Q72 78 79 83 M91 83 Q98 78 107 83" stroke="#3a2618" stroke-width="3.5" stroke-linecap="round" fill="none"/>
  <g class="m-eyes" fill="#2b1a10"><circle cx="71" cy="96" r="3.4"/><circle cx="99" cy="96" r="3.4"/></g>
  <g fill="#ffffff40" stroke="#2a2a2e" stroke-width="3"><circle cx="71" cy="95" r="10.5"/><circle cx="99" cy="95" r="10.5"/></g>
  <path d="M81.5 94 Q85 91 88.5 94" stroke="#2a2a2e" stroke-width="3" fill="none"/>
  <!-- піднята рука з лампочкою -->
  <g class="m-arm">
    <path d="M46 162 Q28 140 27 113" fill="none" stroke="url(#mPlaid)" stroke-width="18" stroke-linecap="round"/>
    <circle class="m-glow" cx="27" cy="78" r="30" fill="url(#mGlow)"/>
    <circle class="m-bulb" cx="27" cy="81" r="12"/>
    <path d="M22 84 Q24 77 27 82 Q30 77 32 84" stroke="#b98200" stroke-width="1.6" fill="none"/>
    <rect x="21" y="91" width="12" height="9" rx="2" fill="#9aa1ae"/>
    <path d="M21 94h12M21 97h12" stroke="#7d8391" stroke-width="1"/>
    <circle cx="27" cy="106" r="9.5" fill="#f4c595"/>
  </g>
</svg>`;

  const box = document.createElement('div');
  box.className = 'mascot';
  box.innerHTML = `<div class="m-bub" role="status"><button type="button" class="m-x" aria-label="Закрити">✕</button><b>Електрик Андрій</b><span class="m-say"></span></div><div class="m-man" title="Натисніть, щоб сховати">${SVG}</div>`;
  document.body.appendChild(box);

  const hello = () => { const h = kyiv().min / 60; return h < 5 ? 'Доброї ночі!' : h < 12 ? 'Доброго ранку!' : h < 18 ? 'Доброго дня!' : 'Доброго вечора!'; };
  // вітається й коротко розповідає про відключення за першою збереженою адресою
  const phrase = () => {
    const hi = hello();
    try {
      const p = places.all()[0];
      if (!p || !validQ(p.op, p.qk)) return `${hi} Додайте свою адресу — і я підкажу, коли в неї відключення.`;
      const s = stateNow(p.op, p.qk);
      const where = p.label ? `За адресою ${p.label} (черга ${p.qk})` : `У черзі ${p.qk}`;
      const at = m => (m > 1440 ? 'завтра о ' + hhmm(m - 1440) : 'о ' + endStr(m));
      if (s.unknown) return `${hi} ${where} графіка відключень на сьогодні поки немає.`;
      if (s.off) return `${hi} ${where} зараз відключення за графіком — до ${endStr(s.until)}.`;
      if (s.maybe) return `${hi} ${where} зараз можливе відключення — до ${endStr(s.until)}.`;
      if (s.from != null) return `${hi} ${where} зараз світло є, наступне відключення ${at(s.from)}.`;
      return `${hi} ${where} зараз світло є, відключень за графіком сьогодні більше немає.`;
    } catch (e) { return `${hi} Тут видно, коли за вашою адресою буде світло.`; }
  };

  let gone = false, tHide;
  const hide = () => {
    if (gone) return; gone = true; clearTimeout(tHide);
    box.classList.remove('in'); box.classList.add('out');
    setTimeout(() => box.remove(), 900);
  };
  box.querySelector('.m-x').addEventListener('click', hide);
  box.querySelector('.m-man').addEventListener('click', hide);

  // чекаємо, поки завантажиться графік (щоб сказати щось про вашу чергу), але не довше 4 с
  const t0 = Date.now();
  (function wait() {
    if (!window.SKYQUEUES && Date.now() - t0 < 4000) return setTimeout(wait, 200);
    box.querySelector('.m-say').textContent = phrase();
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in')));
    tHide = setTimeout(hide, 11000);
  })();
})();
