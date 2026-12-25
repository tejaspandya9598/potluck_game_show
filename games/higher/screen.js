/* Higher or Lower: the film's mountains. The people who are up stand in the snow, and a balloon carries the real number over or under the line. */
(() => {
  // Everything is placed on the full 1600 by 900 stage, like the film, and shows through the hole in the room.
  const HOLE = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const k = 0.9 * (1 + 0.012 * Math.cos(t * 34)) / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 0.2); d += `${i ? 'L' : 'M'}${(800 + 760 * k * c).toFixed(1)} ${(408 + 372 * k * s).toFixed(1)}`; } return d + 'Z'; })();
  const pic = (inner, cls = '') => `<svg class="hpic ${cls}" viewBox="0 0 1600 900">${inner}</svg>`;
  let back = ''; let snow = '';
  const paint = () => {
    if (back) return; const rim = [44, 26, 12].map((w) => `<path d="${HOLE}" fill="none" stroke="#08121e" stroke-opacity=".16" stroke-width="${w}"/>`).join('');
    back = `<div class="film hset" data-k="set" data-keep>${pic(`<defs><clipPath id="hhole"><path d="${HOLE}"/></clipPath></defs><g clip-path="url(#hhole)">${Film.films.higher.set()}</g>`)}</div>`;
    snow = `<div class="film hset" data-k="snow" data-keep>${pic(`<g clip-path="url(#hhole)">${Film.hills(716, 34, '#eef3f4', 11)}${rim}</g>`)}</div>`;
  };
  const GO = '#2f7a54'; const STOP = '#b3372a';
  const arrow = (up) => `<svg viewBox="-112 -128 224 252"><path d="${up ? 'M0 -120L104 -8H46V110H-46V-8H-104Z' : 'M0 120L104 8H46V-110H-46V8H-104Z'}" fill="${up ? GO : STOP}"/></svg>`;
  const balloon = () => `<svg viewBox="-150 -140 300 420">${Film.at(0, 186, Film.person('red', 0, { mood: 'oh', brow: 'up', pose: 'none', hat: 0 }), 0.42)}<path d="M-32 138L-30 222M32 138L30 222" stroke="#6b4630" stroke-width="5"/><path d="M-40 218H40L34 272H-34Z" fill="#8a5a38"/><path d="M-39 230H39M-37 244H37M-35 258H35" stroke="#6b4630" stroke-width="4"/><path d="M0 -132C82 -132 130 -78 130 -10C130 60 64 108 36 144H-36C-64 108 -130 60 -130 -10C-130 -78 -82 -132 0 -132Z" fill="#c5452f"/><path d="M0 -132C-34 -110 -92 -70 -88 -6C-84 56 -44 108 -24 144H-36C-64 108 -130 60 -130 -10C-130 -78 -82 -132 0 -132ZM0 -132C34 -110 92 -70 88 -6C84 56 44 108 24 144H36C64 108 130 60 130 -10C130 -78 82 -132 0 -132Z" fill="#f5f6f3"/><path d="M0 -132C-18 -110 -46 -62 -44 -4C-42 58 -20 108 -12 144H12C20 108 42 58 44 -4C46 -62 18 -110 0 -132Z" fill="#f5f6f3"/><path d="M-38 134H38V150H-38Z" fill="#7f2517"/></svg>`;

  const seat = (app, id) => app.teams.flatMap((t) => t.players).findIndex((p) => p.id === id);
  const head = (v) => `<div class="htag"><b>${v.last ? 'The last question' : `Round ${v.round} of ${v.rounds}`}</b><b class="w">${v.last ? '± half' : v.worth + ' points'}</b></div>`;
  // The people who are up, team by team in the order of the score tags. draw(team, k) says what goes over them and how each looks.
  function crowd(v, app, draw) {
    const room = 1296 / v.teams.length;
    return `<div class="hcrowd n${v.teams.length}">${v.teams.map((t, k) => {
      const color = app.team(t.id).color; const w = Math.floor(Math.min(166, (room - 22) / t.up.length)); const d = draw(t, k);
      return `<section class="t-${color} ${d.cls || ''}" data-k="g${t.id}" style="--w:${w}px;--g:${Math.floor(room - 12)}px;--i:${k}"><div class="hover">${d.over || ''}</div><div class="hrow">${t.up.map((x) => { const i = seat(app, x.id); const look = d.look(x); return `<div class="hp" data-k="${x.id}"><div class="hsign">${d.sign(x)}</div><svg class="hman" data-k="${v.step}" viewBox="-130 -124 260 336">${look.length > 1 ? Film.turn(look[2], Film.person(color, i, look[0]), Film.person(color, i, look[1])) : Film.person(color, i, look[0])}</svg><span class="hname" data-fit>${app.esc(app.player(x.id).name)}</span></div>`; }).join('')}</div></section>`;
    }).join('')}</div>`;
  }
  const CALM = { mood: 'flat', pose: 'down' }; const HAPPY = { mood: 'grin', pose: 'up', brow: 'up' }; const GLUM = { mood: 'sad', pose: 'shrug', brow: 'worry' };
  const topic = (v, app) => `<div class="htopic ${v.step} ${v.last ? 'end' : ''}" data-k="t${v.i}"><small>The topic</small><b data-fit>${app.esc(v.topic)}</b></div>`;
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');

  const STEPS = {
    vote: (v, app) => topic(v, app) + (v.last ? '' : `<div class="hline" data-k="ask"><span><b>Play</b> for ${v.worth}, or <b>sit out</b>?</span></div>`) + crowd(v, app, (t) => ({ cls: t.idle ? 'idle' : '', over: t.idle ? '<i class="hnote">Just for fun</i>' : v.last ? `<i class="hnote risk">Risk <b>${t.stake}</b>?</i>` : '', sign: (x) => (t.idle ? '' : `<i class="hin ${x.on ? 'on' : ''}">${x.on ? Mark(true) : '?'}</i>`), look: (x) => [x.on ? { mood: 'smile', pose: 'down' } : { mood: 'shifty', pose: 'think', brow: 'one' }] })),
    choices: (v, app) => topic(v, app) + crowd(v, app, (t, k) => {
      const d = 0.7 + k * 0.6; const word = t.idle ? 'Just for fun' : t.play ? 'Playing!' : 'Sitting out';
      return { over: `<em class="hstamp ${t.play ? 'go' : ''}" data-loose style="--d:${d + 0.25}s"><u>${word}</u></em>`, sign: (x) => (t.idle ? '' : `<i class="hpick ${x.pick || 'none'}" style="--d:${d}s">${{ play: 'Play', sit: 'Sit out' }[x.pick] || 'No pick'}</i>`), look: () => [CALM, t.play ? HAPPY : t.split ? { mood: 'oh', pose: 'shrug', brow: 'up' } : { mood: 'smile', pose: 'hold' }, d + 0.2] };
    }),
    ask: (v, app) => question(v, app), truth: (v, app) => question(v, app),
    result: (v, app) => `<div class="hans" data-k="ans"><small>${app.esc(v.topic)}</small><b data-fit>${app.esc(v.valueText)}</b><u class="${v.dir}">${v.dir === 'higher' ? 'Higher' : 'Lower'} than ${app.esc(v.lineText)}</u></div>` + crowd(v, app, (t, k) => {
      const d = 0.4 + k * 0.5; const word = !t.play ? (t.idle ? 'Just for fun' : v.last ? 'Kept it all' : 'Sat out') : { win: t.up.length === 2 ? 'Both right' : 'More right', tie: t.up.length === 2 ? 'One each' : 'Half right', lose: t.up.length === 2 ? 'Both wrong' : 'More wrong' }[t.how];
      return { cls: t.play ? t.how : 'out', over: `<b class="hpts ${t.delta > 0 ? 'pos' : t.delta < 0 ? 'neg' : ''}" style="--d:${d + 0.35}s">${signed(t.delta)}</b><i class="hnote">${v.teams.length > 4 ? '' : word + ' · '}${signed(t.total).replace('+', '')} so far</i>`, sign: (x) => (t.play ? `<i class="htick ${x.ok ? 'ok' : ''}" style="--d:${d}s">${Mark(x.ok)}</i>` : ''), look: (x) => (t.play ? [CALM, x.ok ? HAPPY : GLUM, d] : [{ mood: 'smile', pose: 'hold' }]) };
    }),
  };
  function question(v, app) {
    const done = v.step === 'truth'; const up = v.teams.filter((t) => t.play).flatMap((t) => t.up.map((x) => ({ id: x.id, name: app.player(x.id).name, color: app.team(t.id).color, on: x.on })));
    const side = (way) => `<div class="harrow ${way} ${done ? (v.dir === way ? 'yes' : 'no') : ''}">${arrow(way === 'higher')}<b>${way === 'higher' ? 'Higher' : 'Lower'}</b>${done && v.dir === way ? `<i>${Mark(true)}</i>` : ''}</div>`;
    return `<div class="hq" data-k="q${v.i}"><div class="card" data-fit>${app.esc(v.q)}</div></div><div class="harrows" data-k="ar">${side('higher')}${side('lower')}</div>`
      + (done ? `<div class="hfact" data-k="fact"><span data-fit>${app.esc(v.reveal)}</span></div>` : `<div class="hwho" data-k="who">${up.length ? '<b>Answering now</b>' + UI.people(up) : '<b>Nobody’s playing, so guess it for fun!</b>'}</div>`);
  }
  const air = (v, app) => (v.step === 'ask' || v.step === 'truth' ? `<div class="hair" data-k="air${v.i}"><div class="hrope"></div><div class="hmark"><small>The line</small><b data-fit>${app.esc(v.lineText)}</b></div><div class="hsky" style="clip-path:path('${HOLE}')"><div class="hfly" data-k="fly" data-keep><div class="hsway">${balloon()}<div class="hnum"><b>?</b><small></small></div></div></div></div></div>` : '');

  // The balloon: a wobble while the drum rolls, then up or down to where the number belongs.
  const FLIGHT = 2100; const DRUM = 1120;
  function fly(el, v, before) {
    const b = el.querySelector('.hfly'); if (!b || !v.unit) return; const num = b.querySelector('.hnum b'); const word = b.querySelector('.hnum small'); if (word.textContent !== v.unit.word) word.textContent = v.unit.word; word.style.fontSize = Math.min(34, 400 / Math.max(1, v.unit.word.length)) + 'px';
    const say = (t) => { if (num.textContent !== t) { num.textContent = t; num.style.fontSize = Math.min(92, 430 / t.length) + 'px'; } }; const put = (y, r) => { b.style.transform = `translateY(${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg)`; };
    if (v.step !== 'truth') { b.__run = null; say('?'); put(0, 0); return; } if (b.__run === v.i) return; b.__run = v.i;
    const year = /^years?$/i.test(v.unit.word) && v.value >= 1000; const whole = Number.isInteger(v.value); const show = (n) => v.unit.pre + (year ? String(Math.round(n)) : (whole ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString('en-US')) + v.unit.post; const last = v.unit.pre + (year ? v.value : v.value.toLocaleString('en-US', { maximumFractionDigits: 2 })) + v.unit.post;
    const far = Math.min(1, Math.abs(Math.log((v.value + 1e-6) / (v.line + 1e-6))) / 1.2); const end = v.dir === 'higher' ? -(104 + 50 * far) : 120 + 60 * far; const t0 = performance.now();
    if (!before || before.step !== 'ask' || before.i !== v.i) { say(last); put(end, 0); return; }
    (function go() {
      if (b.__run !== v.i || !b.isConnected) return; const t = performance.now() - t0; const shake = Math.sin(t / 88) * 34 * Math.min(1, t / 300); if (t >= FLIGHT) { say(last); put(end, 0); window.Sfx.play('reveal'); return; }
      if (t < DRUM) { say(show(v.line * (1 - shake / 300))); put(shake, shake / 7); } else { const k = (t - DRUM) / (FLIGHT - DRUM); const u = k - 1; const e = 1 + 2.4 * u * u * u + 1.4 * u * u; say(show(v.line + (v.value - v.line) * Math.min(1, k * 1.05))); put(end * e, (1 - k) * (v.dir === 'higher' ? -7 : 7)); }
      requestAnimationFrame(go);
    })();
  }
  Screen.game('higher', {
    html(v, app) { paint(); return `<div class="hs" data-k="hs">${back}${air(v, app)}${snow}${head(v)}${STEPS[v.step](v, app)}</div>`; },
    after(el, v, before) { fly(el, v, before); },
  });
})();
