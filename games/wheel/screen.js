(() => {
  'use strict';
  const { T, bulbs, flakes, hills, person, INK, SNOW, LAMP } = Film;
  // The same wheel as in the film.
  const WEDGES = [5, 10, 'BUST', 15, 5, 20, 10, 'PASS', 5, 30, 10, 15]; const FILL = { 5: '#2f7a78', 10: '#d18a2a', 15: '#7a3a52', 20: '#c5452f', 30: '#f2b843', BUST: '#1c242c', PASS: '#c9d7de' };
  const pt = (r, deg) => `${(r * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(-r * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;
  const face = `<svg class="wh-face" viewBox="-210 -210 420 420"><circle r="208" fill="${SNOW}"/>${WEDGES.map((w, i) => `<path d="M0 0L${pt(198, i * 30 - 15)}A198 198 0 0 1 ${pt(198, i * 30 + 15)}Z" fill="${FILL[w]}"/><g transform="rotate(${i * 30})">${T(0, -138, w, typeof w === 'number' ? 54 : 34, { fill: w === 30 || w === 'PASS' ? INK : SNOW })}</g>`).join('')}${WEDGES.map((_, i) => `<circle r="7" fill="${INK}" transform="rotate(${i * 30 + 15}) translate(0 -201)"/>`).join('')}<circle r="46" fill="${SNOW}"/><circle r="30" fill="#c5452f"/></svg>`;
  // The night seen through the hole in the room's card, with snow on the ground.
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / ((Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5) ** 0.2); const q = 1 + 0.012 * Math.cos(t * 34); d += (i ? 'L' : 'M') + (704 + 684 * sq * q * Math.cos(t)).toFixed(1) + ' ' + (346 + 334.8 * sq * q * Math.sin(t)).toFixed(1); } return d + 'Z'; })();
  const night = `<svg viewBox="0 0 1408 710"><path d="${hole}" fill="#2b3f63"/>${Array.from({ length: 9 }, (_, i) => `<path d="M704 -300L${-240 + i * 236} 720H${-122 + i * 236}Z" fill="#324a74"/>`).join('')}${bulbs(40, 30, 1368, 30, 21, 14)}<g transform="translate(-96 0)">${flakes(26, 13, { y0: 0, y1: 660 })}</g><g transform="translate(-96 -62)">${hills(700, 40, '#b9cbd6', 5)}</g></svg>`;
  const ground = `<svg viewBox="0 0 1408 710"><g transform="translate(-96 -62)">${hills(724, 26, '#dfe8ea', 8)}</g></svg>`; const shade = `<svg viewBox="0 0 1408 710"><path d="${hole}" fill="none" stroke="#040c16" stroke-opacity=".42" stroke-width="22" transform="translate(5 8)"/></svg>`;
  const seal = '<svg class="wh-seal" viewBox="0 0 44 34" aria-label="Secret answer locked in"><path d="M2 2H42V32H2Z" fill="#f5f6f3"/><path d="M2 2L22 19L42 2" fill="none" stroke="#26303a" stroke-width="3"/><circle cx="22" cy="20" r="7" fill="#c5452f"/></svg>';
  function tiles(v) {
    const long = Math.max(...v.rows.map((r) => r.length)); const n = v.rows.length; const h = Math.min(n > 3 ? 78 : n > 2 ? 102 : 116, ((1256 - (long - 1) * 8) / long) * 1.28); let k = 0; let hit = 0; const letter = v.last && v.last.letter;
    return `<div class="wh-board" data-k="b${v.round}" style="--h:${h.toFixed(1)}px;--w:${(h / 1.28).toFixed(1)}px">${v.rows.map((row, r) => `<div data-k="r${r}">${[...row].map((c, i) => { if (c === ' ') return `<span data-k="s${i}"></span>`; const on = c !== '_'; const late = v.step === 'solved' ? k * 0.05 : c === letter ? hit++ * 0.28 : 0; k += 1; return `<div class="tl ${on ? 'on' : ''}" data-k="t${i}" style="--i:${k};--d:${late.toFixed(2)}s"><b>${on ? esc(c) : ''}</b><i></i></div>`; }).join('')}</div>`).join('')}</div>`;
  }
  const nth = (app, v) => app.team(v.team).players.findIndex((p) => p.id === v.player); const stamp = (text, cls = '') => `<div class="wh-stamp ${cls}" data-k="stamp">${text}</div>`;
  // Whoever is at the wheel: what just happened, and what to do now.
  function card(v, app) {
    const t = app.team(v.team); const who = app.esc(app.player(v.player).name); const l = v.last; const o = v.over; const left = v.most - v.picks; let big = who; let small = ''; let cls = '';
    const gain = l && (l.vowel ? `<b class="pts neg">−${v.cost}</b> for ${l.count > 1 ? l.count + ' ' + app.esc(l.letter) + '’s' : app.esc(l.letter)}` : `${l.count} x ${l.each} = <b class="pts pos">+${l.gain}</b>`);
    if (v.sub === 'over') { cls = 'bad'; big = { bust: 'BUST!', pass: 'PASS', miss: 'No ' + app.esc(o.letter || '') + '!', wrong: 'Not it!', time: 'Time’s up', passed: 'Turn over' }[o.why]; small = o.why === 'bust' && o.lost ? `${o.lost} points wiped` : o.cost ? `That cost ${o.cost}` : v.next ? `${app.esc(app.team(v.next).name)} are next` : 'That was the last turn'; }
    else if (v.sub === 'solve') small = v.late ? 'Time’s up! One answer now' : 'says it out loud'; else if (v.sub === 'spin') small = 'Round it goes…'; else if (v.sub === 'letter') { big = `<em>${v.value}</em> each`; small = `${who}, pick a consonant`; }
    else if (v.sub === 'last') { if (l) big = gain; small = l ? `${who}, solve it or pass` : 'Solve it now, or pass'; } else { if (l) big = gain; small = l ? `${who}, go again` : 'Spin the wheel!'; }
    const pips = `<div class="wh-pips"><span>${v.demo ? 'Demo: one pick' : 'Picks'}</span>${Array.from({ length: v.most }, (_, k) => { const out = v.sub === 'over' && k === v.picks - (o.why === 'miss' ? 1 : 0) && ['miss', 'bust', 'pass', 'time'].includes(o.why); return `<i class="${out ? 'no' : k < v.picks ? 'ok' : ''}" data-k="${k}">${out ? Mark(false) : k < v.picks ? Mark(true) : k + 1}</i>`; }).join('')}</div>`;
    return `<div class="wh-card t-${t.color} ${cls}" data-k="card${v.i}"><h3 data-fit>${app.esc(t.name)}</h3><div class="wh-now" data-k="${v.sub}${v.picks}"><b class="wh-line" data-fit>${big}</b><p data-fit>${small}</p></div>${pips}</div>`;
  }
  const purse = (v, app) => `<div class="wh-purse n${v.pots.length}" data-k="purse"><h4>This puzzle</h4>${v.pots.map((p) => { const t = app.team(p.team); return `<div class="t-${t.color} ${p.team === v.team ? 'up' : ''}" data-k="p${p.team}"><span data-fit>${app.esc(t.name)}</span>${p.locked ? seal : ''}<b>${p.pot}</b></div>`; }).join('')}</div>`;
  function ending(v, app) {
    const r = v.result; const said = (x) => (x.right ? 'Got it!' : r.rivals.length > 3 && x.text.length > 32 ? x.text.slice(0, 31) + '…' : x.text); const rivals = r.rivals.map((x, i) => `<div class="wh-riv t-${app.team(x.team).color}" data-k="v${x.team}" style="--i:${i}"><span data-fit>${app.esc(app.team(x.team).name)}</span><q data-fit>${app.esc(said(x))}</q>${Mark(x.right)}<b>${x.right ? '+' + v.rival : '0'}</b></div>`).join('');
    const none = r.team ? '<p class="wh-none">Everyone else: 0</p>' : '<p class="wh-none">No secret answers this time</p>';
    return `<div class="wh-end ${r.team ? '' : 'nobody'}" data-k="end">${r.team ? `<div class="wh-win">${UI.chip(app.team(r.team))}<h1 data-fit>${app.esc(app.player(r.player).name)} got it!</h1><div class="wh-sum">${r.pot} + ${r.bonus} = <b>+${r.total}</b></div></div>` : '<div class="wh-win"><h1>Nobody got it</h1><p>So here’s the answer</p></div>'}<div class="wh-rivs n${r.rivals.length}">${rivals ? '<h4>Their secret answers</h4>' + rivals : none}</div></div>`;
  }
  // Whoever is solving stands up in the middle of the stage.
  function solver(v, app) {
    const won = v.step === 'solved' && v.result.team; const team = won ? v.result.team : v.team; const id = won ? v.result.player : v.player; const t = app.team(team); const i = t.players.findIndex((p) => p.id === id); const sad = v.sub === 'over';
    return `<div class="wh-hero" data-k="hero${v.i}"><svg viewBox="-150 -130 300 345">${person(t.color, i, won ? { mood: 'grin', pose: 'cheer' } : sad ? { mood: 'sad', pose: 'shrug', brow: 'worry' } : { mood: 'talk', pose: 'point', look: 1 })}</svg>${won || sad ? '' : `<div class="wh-says">It’s<i>.</i><i>.</i><i>.</i></div>`}</div>`;
  }
  // Speeds up quickly, then friction wins. Ends at exactly 1.
  const A = 0.07; const P = 1.75; const area = (u) => (u < A ? (u * u) / (2 * A) : A / 2 + ((1 - A) / (P + 1)) * (1 - ((1 - u) / (1 - A)) ** (P + 1))); const ease = (u) => area(Math.min(1, Math.max(0, u))) / area(1); let frame = 0; let lastTick = 0;
  function run(el, v, app) {
    cancelAnimationFrame(frame); const disc = el.querySelector('.wh-face'); const nib = el.querySelector('.wh-nib svg'); if (!disc) return; const turn = (a) => { disc.style.transform = `rotate(${a}deg)`; }; nib.style.transform = ''; if (!v.spin) { turn(v.angle); return; }
    const { from, to, secs } = v.spin; let peg = null; let kick = 0; let then = performance.now();
    (function step(now) { // follows the show's clock, so a pause or a late screen still agrees with the laptop
      const t = app.game && app.game.timer; const gone = t && t.key === 'spin' ? t.secs * 1000 - Math.max(0, t.paused ? t.left : t.endsAt - Net.now()) : secs * 1000; const a = from + (to - from) * ease(gone / (secs * 1000)); turn(a);
      const p = Math.floor((a + 15) / 30); if (peg !== null && p !== peg) { kick = Math.min(26, 12 + (now - lastTick) / 14); if (now - lastTick > 42) { Sfx.play('tick'); lastTick = now; } } peg = p; kick *= Math.exp(-Math.max(0, now - then) / 70); then = now; nib.style.transform = `rotate(${kick.toFixed(1)}deg)`; if (disc.isConnected && gone < secs * 1000) frame = requestAnimationFrame(step); else nib.style.transform = '';
    })(performance.now());
  }
  Screen.game('wheel', {
    html(v, app) {
      if (['spin', 'over'].includes(v.sub) && app.game.timer) app.game.timer.hidden = true; const o = v.over; const high = v.sub === 'spin' || (o && ['bust', 'pass'].includes(o.why)); const hero = v.sub === 'solve' || (o && o.why === 'wrong') || (v.step === 'solved' && v.result.team); const down = hero || v.step === 'solved';
      return `<div class="wh ${high ? 'high' : ''} ${down ? 'down' : ''}"><div class="wh-in" data-k="in"><div class="wh-sky" data-k="sky" data-keep>${night}</div><div class="wh-wheel" data-k="wheel"><div class="wh-stand"></div><div class="wh-shade"></div><div data-k="disc" data-keep>${face}</div><div class="wh-nib" data-k="nib" data-keep><svg viewBox="-28 -8 56 78"><path d="M-24 0H24L0 64Z" fill="${LAMP}"/></svg></div></div>${hero ? solver(v, app) : ''}<div class="wh-sky" data-k="ground" data-keep>${ground}</div></div><div class="wh-sky" data-k="shade" data-keep>${shade}</div>
        <div class="wh-head" data-k="head${v.round}"><span>${v.demo ? 'Practice puzzle' : `Puzzle ${v.round} of ${v.rounds}`}</span><h2 data-fit>${app.esc(v.category)}</h2>${v.gone.length ? `<span class="gone" data-k="gone">Not there: <b>${v.gone.map(app.esc).join(' ')}</b></span>` : ''}</div>${tiles(v)}${o && o.why === 'bust' ? stamp('BUST!') : o && o.why === 'pass' ? stamp('PASS', 'pass') : ''}${v.step === 'solved' ? ending(v, app) : card(v, app) + purse(v, app)}</div>`;
    },
    after(el, v, before, app) {
      run(el, v, app); if (!before || !before.rows || before.round !== v.round || before.demo !== v.demo) return; let n = 0; let k = 0; // a sound for every tile that turns
      v.rows.forEach((row, r) => [...row].forEach((c, i) => { if (c === ' ') return; const at = k++; if (before.rows[r] && before.rows[r][i] === '_' && c !== '_') { if (v.step !== 'solved' || n % 3 === 0) setTimeout(() => Sfx.play('pop'), v.step === 'solved' ? at * 50 : n * 280); n += 1; } }));
    },
  });
})();
