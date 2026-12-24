/* Plays a game's animated rules. Scenes run on the show's clock, so pausing, replaying and reloading all stay in step. */
(function () {
  'use strict';
  const games = {}; let at = -1; let shownFor = null;
  const HATS = ['<path d="M24 26Q30 2 58 6Q74 10 76 30L68 26Q60 18 54 26Z" fill="var(--h)"/><circle cx="77" cy="33" r="6" fill="#f5f6f3"/><path d="M22 24H62V33H22Z" fill="#f5f6f3"/>', '<path d="M20 30Q22 6 44 6Q66 6 68 30Z" fill="var(--h)"/><path d="M18 26H70V34H18Z" fill="#f5f6f3"/><circle cx="44" cy="5" r="7" fill="#f5f6f3"/>', '<path d="M28 28L20 4M60 28L68 4M22 12L12 8M66 12L76 8" stroke="#6b4630" stroke-width="6" stroke-linecap="round" fill="none"/>', '<path d="M22 28L30 8L44 22L58 8L66 28Z" fill="#e2a03b"/>'];
  const SKIN = ['#e8b48c', '#8d5a3c', '#c98e63', '#f0c9a4', '#6f4530', '#b87a52'];
  const Puppet = {
    // A paper person from the shoulders up. mood: smile, flat, oh, shifty.
    person: (color, i = 0, { mood = 'smile', cls = '' } = {}) => `<svg class="pup t-${color} ${cls}" viewBox="0 0 88 110" style="--h:var(--c)"><path d="M6 110Q8 76 44 76Q80 76 82 110Z" fill="var(--c)"/><circle cx="44" cy="48" r="25" fill="${SKIN[i % 6]}"/>${HATS[i % 4]}<g class="eyes" fill="#26303a"><circle cx="${mood === 'shifty' ? 39 : 35}" cy="48" r="3.200"/><circle cx="${mood === 'shifty' ? 57 : 53}" cy="48" r="3.200"/></g><path d="${{ smile: 'M34 58Q44 68 54 58', flat: 'M36 61H52', oh: 'M44 60m-5 0a5 6 0 1 0 10 0a5 6 0 1 0 -10 0', shifty: 'M38 62Q46 58 54 62' }[mood]}" fill="none" stroke="#26303a" stroke-width="3.500" stroke-linecap="round"/></svg>`,
    // A phone showing the same printed look players will see.
    phone: (color, inner, cls = '') => `<div class="pph t-${color} ${cls}"><div class="pps">${inner}</div></div>`,
    tap: (delay = 1) => `<svg class="tap" viewBox="0 0 60 80" style="animation-delay:${delay}s"><path d="M20 40V12a7 7 0 0 1 14 0V36L50 40Q56 42 55 50L52 72H22L8 50Q6 42 14 44Z" fill="#f5f6f3" stroke="#26303a" stroke-width="3" stroke-linejoin="round"/></svg>`,
    card: (html, cls = '') => `<div class="pcard ${cls}">${html}</div>`, row: (...x) => `<div class="prow">${x.join('')}</div>`, col: (...x) => `<div class="pcol">${x.join('')}</div>`, points: (n, delay = 1, cls = '') => `<b class="ppts ${String(n).startsWith('−') || n < 0 ? 'neg' : 'pos'} ${cls}" style="animation-delay:${delay}s">${typeof n === 'number' ? (n > 0 ? '+' + n : '−' + -n) : window.esc(n)}</b>`,
    btn: (label, cls = '') => `<div class="pbtn ${cls}">${window.esc(label)}</div>`, late: (html, delay) => `<div class="late" style="animation-delay:${delay}s">${html}</div>`,
  };
  const money = (p) => (typeof p === 'number' ? (p > 0 ? '+' + p : p < 0 ? '−' + -p : '0') : window.esc(p));
  function scenesFor(G) {
    const own = games[G.id] || [{ say: G.name, seconds: 4, art: () => `<div class="exicon">${window.Icon(G.id)}</div>` }];
    const rows = G.scoring || []; return [...own, { say: 'How you score', seconds: Math.max(5, 2 + rows.length * 1.4), art: () => `<div class="exscore n${Math.min(6, rows.length)}">${rows.map((r, i) => `<div class="exrow" style="animation-delay:${0.25 + i * 0.55}s"><span>${window.esc(r.label)}</span><b class="${typeof r.points === 'number' && r.points < 0 ? 'neg' : 'pos'}">${money(r.points)}</b></div>`).join('')}</div>` }];
  }
  const lengthOf = (G) => scenesFor(G).reduce((a, s) => a + s.seconds, 0);
  function sceneAt(G, now) { const all = scenesFor(G); let t = Math.max(0, ((G.explain.pausedAt || now) - G.explain.startedAt) / 1000); for (let i = 0; i < all.length; i++) { if (t < all[i].seconds || i === all.length - 1) return { all, i, t: Math.min(t, all[i].seconds) }; t -= all[i].seconds; } }
  window.Explain = {
    Puppet, game: (id, scenes) => { games[id] = scenes; }, lengthOf, sceneAt,
    draw(el, G, now, app) {
      const key = G.id + '|' + G.explain.startedAt; const { all, i, t } = sceneAt(G, now); const s = all[i];
      if (shownFor !== key || at !== i || !el.querySelector('.explain')) { shownFor = key; at = i; el.innerHTML = `<div class="explain"><div class="exart ${i === all.length - 1 ? 'last' : ''}">${s.art(app)}</div><div class="exsay"><span>${window.esc(typeof s.say === 'function' ? s.say(app) : s.say)}</span></div><div class="exdots">${all.map(() => '<i><b></b></i>').join('')}</div></div>`; el.__html = null; if (t < 0.5) window.Sfx.play('pop'); }
      const box = el.firstChild; box.classList.toggle('paused', !!G.explain.pausedAt); [...box.querySelectorAll('.exdots b')].forEach((b, k) => { b.style.transform = `scaleX(${k < i ? 1 : k > i ? 0 : t / s.seconds})`; });
    },
    clear() { shownFor = null; at = -1; },
  };
})();
