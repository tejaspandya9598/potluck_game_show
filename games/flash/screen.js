(() => {
  const { at, person, bulbs, SNOW } = Film; const BLINK = 0.2; // seconds of empty board before every number
  const chalk = (n) => (n < 0 ? '−' + -n : '+' + n);
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const q = 0.9 * Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2) * (1 + 0.012 * Math.cos(t * 34)); d += (i ? 'L' : 'M') + (704 + 760 * q * c).toFixed(1) + ' ' + (346 + 372 * q * s).toFixed(1); } return d + 'Z'; })();
  // A classroom with one big blackboard, behind the cut edge of the room.
  const board = (kids = '') => `<svg class="fl-scene" viewBox="0 0 1408 710"><defs><clipPath id="fl-hole"><path d="${hole}"/></clipPath></defs><g clip-path="url(#fl-hole)"><rect width="1408" height="710" fill="#c99a5b"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 140} 0V710" stroke="#bb8c4e" stroke-width="5"/>`).join('')}<g class="f-sh2"><rect x="66" y="34" width="1276" height="594" fill="#8a5a38"/></g><rect x="90" y="58" width="1228" height="546" fill="#26453c"/><path d="M130 548Q330 500 470 556M1010 100Q1140 74 1280 116" stroke="#305347" stroke-width="26" stroke-linecap="round" fill="none"/><g class="f-sh1"><rect x="250" y="618" width="908" height="20" fill="#6d4429"/></g><rect x="330" y="608" width="60" height="12" fill="${SNOW}"/><rect x="410" y="608" width="40" height="12" fill="#f2b843"/><rect x="940" y="596" width="90" height="24" fill="#3a4754"/>${bulbs(66, 34, 1342, 34, 17, 26)}<g data-k="kids">${kids}</g><path class="f-sh2" fill-rule="evenodd" d="M-200 -200H1700V1000H-200Z${hole}"/></g></svg>`;
  const cast = (app, a, b) => { const T = app.teams; return at(176, 470, person(T[0].color, 0, { bob: false, look: 1, ...a }), 0.92) + at(1232, 470, person(T[1].color, 1, { bob: false, look: -1, ...b }), 0.92); };

  // ---------- the numbers: drawn from the show's own clock, many times a second ----------
  let live = null; // { box, view, app, shown }
  const beat = (v, secs) => { const t = secs - v.lead; if (t < 0) return 'w' + Math.max(0, Math.min(2, Math.floor((secs / v.lead) * 3))); const k = Math.floor(t / v.pace); return k < v.nums.length && t - k * v.pace >= BLINK ? 'n' + k : 'blank' + Math.min(k, v.nums.length); };
  function roll() {
    if (!live || !live.box.isConnected) { live = null; return; } requestAnimationFrame(roll); const t = live.timer; const v = live.view; if (!t) return;
    const left = Math.max(0, t.paused ? t.left : t.endsAt - window.Net.now()); let now = t.paused ? 'paused' : beat(v, t.secs - left / 1000);
    // A slow moment may skip the empty board. Then it is put back, so two numbers never run together.
    if (now[0] === 'n' && String(live.shown)[0] === 'n' && now !== live.shown) { now = 'blank' + now.slice(1); live.until = performance.now() + BLINK * 600; } else if (now[0] === 'n' && performance.now() < (live.until || 0)) return;
    if (now === live.shown) return; live.shown = now;
    const [num, dots] = [live.box.children[1], live.box.children[0]]; const k = now[0] === 'n' ? Number(now.slice(1)) : -1;
    num.innerHTML = k >= 0 ? `<b class="${v.nums[k] < 0 ? 'minus' : ''}">${chalk(v.nums[k])}</b>` : now[0] === 'w' ? `<i>${['Ready…', 'Steady…', 'Go!'][now[1]]}</i>` : now === 'paused' ? '<i>Paused</i>' : '';
    const done = k >= 0 ? k + 1 : now.startsWith('blank') ? Number(now.slice(5)) : now === 'paused' ? null : 0; if (done !== null) [...dots.children].forEach((d, i) => { d.className = i < done ? 'on' : ''; }); if (k >= 0) window.Sfx.play('pop'); else if (now[0] === 'w') window.Sfx.play('tick');
  }

  const paceWord = (p) => (p >= 1.8 ? 'Brisk' : p >= 1.3 ? 'Quick' : 'Yikes');
  function reveal(v, app) {
    const most = Math.max(...v.teams.map((t) => t.rows.length)); const tight = v.teams.length > 4; const size = most <= 3 ? 'few' : most <= 5 ? 'some' : 'many'; const total = `<div class="fl-sum ${size === 'many' ? 'slim' : ''}" data-k="sum"><span data-fit>${v.nums.map((n, i) => `<em class="${n < 0 ? 'minus' : ''}">${i ? chalk(n) : n}</em>`).join(' ')}</span><b>It was ${v.total}</b></div>`;
    return `${board()}${total}<div class="fl-cols ${size} ${tight ? 'tight' : ''}" style="--n:${v.teams.length}">${v.teams.map((x, c) => { const t = app.team(x.team); return `<div class="fl-col t-${t.color}" data-k="t${t.id}" style="--i:${c}"><h3 data-fit>${app.esc(t.name)}</h3>${x.rows.map((r) => `<div class="fl-row ${r.points === 50 ? 'top' : r.points > 0 ? 'near' : 'off'}"><span data-fit>${app.esc(app.player(r.id).name)}</span><b>${r.answer === null ? '–' : r.answer}</b>${Mark(r.points > 0)}</div>`).join('')}<div class="fl-pts">${UI.points(x.points)}</div></div>`; }).join('')}</div>`;
  }
  Screen.game('flash', {
    html(v, app) {
      if (v.step === 'flash' && app.game.timer) app.game.timer.hidden = true; // no countdown over the numbers
      if (v.step === 'ready') return `${board(cast(app, { mood: 'flat', brow: 'cross', pose: 'think' }, { mood: 'smile', pose: 'up' }))}<div class="fl-ready" data-k="rd${v.round}"><h2>Round ${v.round}</h2><p>${v.count} numbers, <b>${v.pace} seconds</b> each</p><em>${paceWord(v.pace)}</em></div>`;
      if (v.step === 'flash') return `${board(cast(app, { mood: 'flat', brow: 'cross', pose: 'think' }, { mood: 'oh', pose: 'think', brow: 'worry' }))}<div class="fl-live" data-k="live${v.i}" data-keep><div class="fl-dots">${'<u></u>'.repeat(v.count)}</div><div class="fl-num"></div></div>`;
      if (v.step === 'answer') { const all = app.teams.flatMap((t) => t.players.map((p) => ({ ...p, color: t.color, on: v.locked.includes(p.id) }))).filter((p) => !v.away.includes(p.id)); return `${board()}<div class="fl-ask" data-k="ask${v.i}"><h2>What’s the total?</h2><p>Type it on your phone. No talking!</p>${UI.people(all)}</div>`; }
      return reveal(v, app);
    },
    after(el, v, was, app) {
      const box = el.querySelector('.fl-live'); if (!box || v.step !== 'flash') { live = null; return; } const same = live && live.box === box; const start = !live; live = { box, view: v, timer: app.game.timer, shown: same ? live.shown : null, until: same ? live.until : 0 }; if (start) requestAnimationFrame(roll);
    },
  });
})();
