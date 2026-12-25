(() => {
  const { at, person, hills, moon, flakes, bulbs, INK, SNOW, LAMP } = Film;
  const GROUND = 600; const PITCH = 78; const TOP = 5; // the climber never stands higher than rung TOP: above that, the ladder slides down past them
  const X = 640; const label = (x, y, s, size, fill = SNOW, a = 'middle') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${a}" class="bk-t">${s}</text>`;
  // The room's window, so the picture sits behind its cut edge.
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const q = 0.9 * Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2) * (1 + 0.012 * Math.cos(t * 34)); d += (i ? 'L' : 'M') + (704 + 760 * q * c).toFixed(1) + ' ' + (346 + 372 * q * s).toFixed(1); } return d + 'Z'; })();
  const pane = (x, y) => `<rect x="${x}" y="${y}" width="58" height="84" fill="#8a4d12"/><rect x="${x + 5}" y="${y + 5}" width="48" height="74" fill="#ffcf62"/><path d="M${x + 29} ${y}V${y + 84}M${x} ${y + 42}H${x + 58}" stroke="#7d2c1e" stroke-width="6"/>`;
  const house = `<g class="f-sh1"><path d="M400 640V236L${X} 66L880 236V640Z" fill="#b2432e"/></g><g class="f-sh1"><path d="M352 256L${X} 38L928 256L902 288L${X} 90L378 288Z" fill="${SNOW}"/></g>${[[416, 320], [806, 320], [416, 470], [806, 470]].map(([x, y]) => pane(x, y)).join('')}`;
  const pig = `<g class="f-sh1"><path d="M-96 -10Q-96 -84 0 -84Q78 -84 92 -36L118 -30V10L88 20Q74 48 52 56V84H22V62H-34V84H-64V52Q-96 34 -96 -10Z" fill="#d98f98"/></g><path d="M40 -76L70 -108L78 -62Z" fill="#c77a85"/><circle cx="62" cy="-26" r="7" fill="${INK}"/><rect x="-34" y="-90" width="56" height="10" fill="#8d4a55"/><path d="M-96 -20Q-124 -26 -116 -48" fill="none" stroke="#d98f98" stroke-width="9" stroke-linecap="round"/>`;
  const seat = (p) => Math.max(0, p.team.players ? p.team.players.findIndex((x) => x.id === p.id) : 0);
  const figure = (app, id, look) => { const p = app.player(id); return person(p.team.color, seat(p), look); };
  const height = (rung) => Math.min(rung, TOP) * PITCH;

  function ladder(v) {
    const n = v.steps.length; const slide = Math.max(0, v.rung - TOP) * PITCH; const top = GROUND - n * PITCH - 40;
    return `<g class="bk-slide" data-k="lad" style="transform:translateY(${slide}px)"><g class="f-sh1"><path d="M${X - 134} 2400V${top}H${X - 112}V2400ZM${X + 112} 2400V${top}H${X + 134}V2400Z" fill="#8a5a38"/></g>${v.steps.map((w, i) => { const y = GROUND - (i + 1) * PITCH; const on = i < v.rung; return `<g data-k="r${i}" class="bk-rung ${on ? 'on' : ''} ${i + 1 === v.rung ? 'now' : ''}"><rect x="${X - 150}" y="${y - 25}" width="300" height="54" fill="rgba(4,12,22,.3)" transform="translate(4 7)"/><rect class="wood" x="${X - 150}" y="${y - 25}" width="300" height="54"/>${label(X - 74, y + 19, w, 50, INK)}</g>`; }).join('')}</g>`;
  }
  // The one who is up stands on the ladder. After a miss a new climber walks in, and the old one falls.
  function climber(v, app) {
    const look = v.step === 'bell' ? { mood: 'oh', pose: 'up', brow: 'worry' } : v.rung >= 6 ? { mood: 'oh', pose: 'up', brow: 'worry' } : v.rung >= 3 ? { mood: 'grin', pose: 'up' } : v.rung ? { mood: 'smile', pose: 'up' } : { mood: 'smile', pose: 'down' };
    const up = `<g class="bk-climb" data-k="cl${v.turn}-${v.round}-${v.misses}" style="transform:translateY(${-height(v.rung)}px)"><g class="${v.misses ? 'bk-enter' : ''}">${at(X + 62, GROUND - 122, figure(app, v.up, look), 0.55)}</g></g>`;
    const e = v.ev; if (!e || (e.kind !== 'wrong' && e.kind !== 'pass') || !e.from) return up;
    return up + `<g data-k="fall${v.turn}-${e.k}" style="transform:translateY(${-height(e.from)}px)"><g class="bk-fall" style="--h:${height(e.from) + 260}px">${at(X + 62, GROUND - 122, figure(app, e.who, { mood: 'oh', pose: 'cheer', brow: 'worry', bob: false }), 0.55)}</g></g>`;
  }
  const scene = (inside, front = '', back = moon(1010, 96, 46), home = house) => `<svg class="bk-scene" viewBox="0 0 1408 710"><defs><clipPath id="bk-hole"><path d="${hole}"/></clipPath></defs><g clip-path="url(#bk-hole)"><rect width="1408" height="710" fill="#2b4d70"/>${back}${flakes(34, 7, { y0: -20, y1: 640 })}${hills(560, 110, '#4a6d8c', 5)}${home}${inside}${hills(616, 26, '#dfe8ea', 11)}${front}<path class="f-sh2" fill-rule="evenodd" d="M-200 -200H1700V1000H-200Z${hole}"/></g></svg>`;
  const piggy = (v, s = 1) => `<g data-k="pig${v.ev && (v.ev.kind === 'bank' || v.ev.kind === 'give') ? v.ev.k : 0}" class="${v.ev && v.ev.kind === 'bank' ? 'bk-jolt' : ''}">${at(214, 566, pig, s)}</g>`;
  // Points on their way to the pig, or gone for good.
  function moment(v) {
    const e = v.ev; if (!e || v.step !== 'quiz') return ''; const y = GROUND - height(e.from) - 30;
    if (e.kind === 'bank') return `<g data-k="fly${v.turn}-${e.k}"><g class="bk-fly" style="--x:${214 - X}px;--y:${470 - y}px">${at(X, y, label(0, 0, e.amount, 110, LAMP))}</g></g>`;
    return '';
  }
  const slip = (v, app) => {
    const e = v.ev; if (!e) return `<div class="bk-slip idle" data-k="s0">Right answers climb. Bank to keep them.</div>`; const who = app.esc(app.player(e.who).name); const k = `data-k="s${v.turn}-${e.k}"`;
    if (e.kind === 'bank') return `<div class="bk-slip good" ${k}>${Mark(true)}<span data-fit>${who} banked ${e.amount}</span></div>`;
    if (e.kind === 'right') return `<div class="bk-slip good" ${k}>${Mark(true)}<span data-fit>${who} got it</span></div>`;
    return `<div class="bk-slip bad" ${k}>${Mark(false)}<span data-fit>It was ${app.esc(e.was)}</span></div>`;
  };
  const gone = (v) => { const e = v.ev; return v.step === 'quiz' && e && (e.kind === 'wrong' || e.kind === 'pass') && e.amount ? `<div class="bk-gone" data-k="g${v.turn}-${e.k}"><b>${e.amount} gone!</b></div>` : ''; };
  const safe = (v) => `<div class="bk-safe" data-k="safe"><h3>Banked</h3><b data-k="b${v.bank}" class="${v.bank ? 'bk-bump' : ''}">${v.bank.toLocaleString('en-US')}</b></div>`;
  const crowd = (ids, app) => `<ol class="bk-line n${Math.min(ids.length, 9)}">${ids.map((id, i) => `<li data-k="l${id}" style="--i:${i}"><i>${i + 1}</i><span data-fit>${app.esc(app.player(id).name)}</span></li>`).join('')}</ol>`;

  function before(v, app) { // guesses are going in
    const demo = v.step === 'ready'; const t = demo ? null : app.team(v.team);
    const ask = demo ? `<div class="bk-ask" data-k="ask"><h2>Practice climb</h2><p>One player from each team. ${v.seconds} seconds, and nothing counts.</p></div>` : `<div class="bk-ask" data-k="ask"><h2>Rivals: what will they bank?</h2><p>${v.within ? `Get within ${v.within} to win 25.` : 'One guess for each team. The closest wins 25.'}</p><div class="bk-in">${v.rivals.map((id) => { const r = app.team(id); const on = v.locked.includes(id); return `<div class="bk-r t-${r.color} ${on ? 'on' : ''}" data-k="r${id}"><span data-fit>${app.esc(r.name)}</span>${on ? Mark(true) : '<i>…</i>'}</div>`; }).join('')}</div></div>`;
    return `${scene(ladder(v) + climber(v, app))}${ask}<div class="bk-crew ${t ? 't-' + t.color : ''}" data-k="crew"><h3 data-fit>${t ? app.esc(t.name) : 'Climbing'}</h3>${crowd(v.line, app)}</div>`;
  }
  function during(v, app) {
    const p = app.player(v.up); const t = p.team; const bell = v.step === 'bell'; const next = app.player(v.then);
    return `${scene(ladder(v) + climber(v, app), piggy(v) + moment(v))}${safe(v)}
      <div class="bk-who t-${t.color}" data-k="who"><h3 data-fit>${app.esc(t.name)}</h3><b data-fit data-k="w${v.up}">${app.esc(p.name)}</b><span data-fit>${bell ? 'was answering' : v.then === v.up ? 'is up again next' : 'is up. Then ' + app.esc(next.name)}</span></div>
      <div class="bk-risk ${v.worth ? 'hot' : ''}" data-k="risk"><b data-k="k${v.worth}">${v.worth.toLocaleString('en-US')}</b><span>${v.worth ? 'not banked yet' : 'on the ladder'}</span></div>
      ${bell ? `<div class="bk-bell ${v.rung > 2 ? 'low' : ''}" data-k="bell"><h2>Time’s up!</h2><p>Did they beat the bell?<br>${app.esc(app.s.hostName)} decides.</p></div>` : slip(v, app) + gone(v)}`;
  }
  function done(v, app) {
    const t = v.team ? app.team(v.team) : null; const pay = v.rows.length ? v.rows : null; const off = (r) => (r.off === null ? 'No guess' : r.off === 0 ? 'Spot on!' : r.off.toLocaleString('en-US') + ' off');
    const right = pay ? `<h2>${pay.length > 1 ? 'What the rivals guessed' : 'Within ' + v.within + ' wins 25'}</h2>${pay.map((r, i) => { const x = app.team(r.team); return `<div class="bk-row t-${x.color} ${r.won ? 'won' : ''}" data-k="rw${r.team}" style="--i:${pay.length - 1 - i}"><span data-fit>${app.esc(x.name)}</span><b>${r.guess === null ? '–' : r.guess.toLocaleString('en-US')}</b><em>${off(r)}</em>${r.won ? '<u>+25</u>' : '<i></i>'}</div>`; }).join('')}`
      : `<h2>Who banked it</h2>${v.banks.map((r, i) => { const x = app.team(r.team); return `<div class="bk-row t-${x.color}" data-k="rw${r.team}" style="--i:${i}"><span data-fit>${app.esc(x.name)}</span><b>${r.amount}</b><em>banked</em><i></i></div>`; }).join('')}`;
    return `${scene('', `<g class="${v.bank ? 'bk-feast' : ''}" data-k="pigend">${at(330, 548, pig, 1.3)}</g>`, moon(120, 150, 50), Film.tree(590, 640, 1.2) + Film.tree(1290, 650, 1.5) + Film.tree(1160, 640, 1))}<div class="bk-total ${t ? 't-' + t.color : ''}" data-k="tot"><h3 data-fit>${t ? app.esc(t.name) : 'Together'} banked</h3><b data-keep data-k="count" data-to="${v.bank}"></b><p>${v.lost ? `${v.lost} more went with the bell` : v.bank ? `${v.right} right out of ${v.asked}` : 'The pig goes hungry'}</p></div><div class="bk-rows ${pay ? 'late' : ''} n${(pay || v.banks).length}" data-k="rows">${right}</div>`;
  }
  Screen.game('bank', {
    html: (v, app) => (v.step === 'guess' || v.step === 'ready' ? before(v, app) : v.step === 'total' ? done(v, app) : during(v, app)),
    after(el) { // the total rolls up, once
      const e = el.querySelector('[data-to]'); if (!e || e.__to === e.dataset.to) return; e.__to = e.dataset.to; const to = Number(e.dataset.to); const t0 = performance.now(); const time = to ? 1500 : 1;
      (function go(t) { if (!e.isConnected || Number(e.dataset.to) !== to) return; const k = Math.min(1, Math.max(0, (t - t0) / time)); e.textContent = (Math.round((to * (1 - Math.pow(1 - k, 2.4))) / 5) * 5).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(go); })(t0);
    },
  });
})();
