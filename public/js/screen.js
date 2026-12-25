/* The big screen. Draws whatever the laptop says is happening; games only draw their own middle part. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id); const games = {}; const { esc } = window; let S = null; let last = null; let fxSeen = null; let stampSeen = null; let stampTimer = null; let ticked = null; let curtain = null; let doorTimer = null;
  const signed = (n) => (n > 0 ? '+' + n.toLocaleString('en-US') : n < 0 ? '−' + (-n).toLocaleString('en-US') : '0');
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  const app = { get s() { return S; }, get teams() { return S.teams; }, get game() { return S.game; }, team: (id) => S.teams.find((t) => t.id === Number(id)) || { name: '', color: 'teal', players: [] }, player: (id) => { for (const t of S.teams) { const p = t.players.find((x) => x.id === id); if (p) return { ...p, team: t }; } return { name: '', team: { color: 'teal', name: '' } }; }, esc, signed, list };
  // Pieces shared by all games, so they feel like one show.
  const UI = {
    card: (html, cls = '') => `<div class="card ${cls}" data-fit>${html}</div>`, note: (t, cls = '') => `<div class="note ${cls}">${esc(t)}</div>`, title: (t, cls = '') => `<div class="ttl ${cls}">${esc(t)}</div>`,
    chip: (team, text) => `<span class="chip t-${team.color}">${esc(text ?? team.name)}</span>`,
    options: (opts) => `<div class="opts n${opts.length}">${opts.map((o, i) => `<div class="opt ${o.state || ''}" data-k="o${i}" style="--i:${i}"><b>${esc(o.key ?? 'ABCDEFGHIJ'[i])}</b><span data-fit>${esc(o.label)}</span>${o.state === 'right' ? window.Mark(true) : ''}</div>`).join('')}</div>`,
    // Who has locked in: a name turns solid once it has.
    people: (rows) => `<div class="ppl">${rows.map((r) => `<span class="pn t-${r.color} ${r.on ? 'on' : ''}" data-k="pn-${esc(r.id ?? r.name)}">${esc(r.name)}</span>`).join('')}</div>`,
    columns: (rows) => `<div class="cols n${rows.length}">${rows.map((r) => `<div class="colm t-${r.color} ${r.cls || ''}" data-k="c-${esc(r.id ?? r.name)}"><h3 data-fit>${esc(r.name)}</h3>${r.html}</div>`).join('')}</div>`,
    points: (n) => `<b class="pts ${n < 0 ? 'neg' : n > 0 ? 'pos' : ''}">${signed(n)}</b>`,
  };
  window.UI = UI; window.Screen = { game: (id, g) => { games[id] = g; }, app };

  function fit(root) { // shrink text until it fits its paper
    root.querySelectorAll('[data-fit]').forEach((e) => { const key = e.textContent + '|' + e.clientWidth + 'x' + e.clientHeight; if (!e.clientWidth) return; if (e.__fit === key) { if (e.style.fontSize !== e.__size) e.style.fontSize = e.__size; return; } e.style.fontSize = ''; let size = parseFloat(getComputedStyle(e).fontSize); const floor = Math.max(18, size * 0.4); while (size > floor && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) { size -= Math.max(1, size * 0.05); e.style.fontSize = size + 'px'; } e.__size = e.style.fontSize; e.__fit = e.textContent + '|' + e.clientWidth + 'x' + e.clientHeight; });
  }
  function qr(text) { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }

  function lobby(s) {
    const all = s.teams.flatMap((t) => t.players.map((p) => ({ ...p, color: t.color }))); const inn = all.filter((p) => s.online[p.id]).length;
    return `<div class="lobby"><div class="join"><div class="qr">${s.join ? qr(s.join) : ''}</div><div><h2>Scan to join</h2><p>${esc(s.join.replace('http://', ''))}</p><small>Same Wi-Fi as the laptop</small></div></div>${all.length ? `<div class="names"><h3>${inn === all.length ? 'Everyone’s here' : inn + ' of ' + all.length + ' here'}</h3>${UI.people(all.map((p) => ({ ...p, on: s.online[p.id] })))}</div>` : ''}</div>`;
  }
  function seats(s) { return `<div class="seats"><h2>Take your seats</h2><p>In a row or an arc, facing this screen. No talking until the game ends.</p><div class="row n${s.seating.length > 9 ? 'x' : s.seating.length}">${s.seating.map((p, i) => { const t = app.team(p.team); return `<div class="seat t-${t.color}" data-k="${p.id}" style="--i:${i}"><i>${i + 1}</i>${window.Puppet.person(t.color, i)}<span data-fit>${esc(p.name)}</span></div>`; }).join('')}</div></div>`; }
  function sums(title, sub, got) { const rows = S.teams.map((t) => ({ t, n: got[t.id] || 0 })).sort((a, b) => b.n - a.n); const top = Math.max(1, ...rows.map((r) => Math.abs(r.n))); return `<div class="sums"><h2>${esc(title)}</h2>${sub ? `<p>${esc(sub)}</p>` : ''}${rows.map((r, i) => `<div class="sum t-${r.t.color}" data-k="s${r.t.id}" style="--i:${i};--w:${(Math.abs(r.n) / top) * 100}%"><span data-fit>${esc(r.t.name)}</span><div class="bar ${r.n < 0 ? 'neg' : ''}"><i></i></div>${UI.points(r.n)}</div>`).join('')}</div>`; }
  function winners(s) { const w = s.podium.shown.filter((p) => p.place === 1).map((p) => app.team(p.team).name); return w.length > 1 ? list(w) + ' tie for first!' : w[0] + ' win the Christmas Showdown!'; }
  function step(p, n) { const t = app.team(p.team); return `<div class="stp t-${t.color} ${p.place === 1 ? 'first' : ''}" data-k="p${t.id}" style="--h:${26 + ((n - p.place + 1) / n) * 46}%;order:${n - p.order}"><div class="who">${t.players.map((x, i) => window.Puppet.person(t.color, i)).join('')}</div><div class="blk"><b>${p.place}</b><span data-fit>${esc(t.name)}</span><em>${p.score.toLocaleString('en-US')}</em></div></div>`; }
  const podiumView = (s) => { const { shown, total } = s.podium; const done = shown.length === total; return `<div class="podium"><h2>${esc(!shown.length ? 'The final scores' : done ? winners(s) : 'And then…')}</h2><div class="steps n${total}">${shown.map((p) => step(p, total)).join('')}</div>${done ? '<div class="confetti" data-keep data-k="cf"></div>' : ''}</div>`; };

  function middle(s) {
    const G = s.game; if (s.phase === 'setup') return lobby(s); if (s.phase === 'podium') return podiumView(s);
    if (!G) { const t = app.team(s.picker); return s.doors.some((d) => d.state === 'shut') ? `<div class="pickup t-${t.color}" data-k="pick"><b>${esc(t.name)}</b> pick the next door</div>` : '<div class="pickup t-plum" data-k="fin"><b>Every door is open.</b> One left…</div>'; }
    if (G.stage === 'seating') return seats(s);
    if (G.stage === 'demoIntro') return `<div class="call"><div class="exicon">${window.Icon(G.id)}</div><h1>Demo round</h1><p>Get used to the controls. Nothing counts.</p></div>`;
    if (G.stage === 'demoEnd') return sums('That was the demo', 'You would have scored this. Nothing counted.', G.demoScore);
    if (G.stage === 'ready') return `<div class="call real"><div class="exicon">${window.Icon(G.id)}</div><h1>This one counts</h1><p>${esc(G.name)}</p></div>`;
    if (G.stage === 'results') return sums(G.name, 'Points from this game', G.gained);
    if (G.view) { const g = games[G.id]; return (G.demo || G.stage === 'demo' ? '<div class="demoflag">Demo</div>' : '') + `<div class="gm g-${G.id}">${g ? g.html(G.view, app) : `<pre>${esc(JSON.stringify(G.view, null, 1))}</pre>`}</div>`; }
    return '';
  }
  // The room behind a game: deep cut card in the colour of its house.
  const wave = (n, r, a) => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), 1 / 5); const q = 1 + a * Math.cos(t * n); d += (i ? 'L' : 'M') + (800 + 760 * r * sq * q * Math.cos(t)).toFixed(1) + ' ' + (408 + 372 * r * sq * q * Math.sin(t)).toFixed(1); } return d + 'Z'; };
  const roomArt = `<svg viewBox="0 0 1600 900">${[[0.9, 34, 0.012, 45], [0.95, 26, 0.014, 65], [1, 20, 0.016, 85]].map(([r, n, a, m]) => `<path fill-rule="evenodd" d="M-60 -60H1660V960H-60Z${wave(n, r, a)}" style="fill:color-mix(in srgb,var(--wall) ${m}%,#101c2b)" class="cardy"/>`).join('')}</svg>`;
  function room(s) { const G = s.game; const r = $('room'); if (!r.firstChild) r.innerHTML = roomArt; const plot = G && G.door ? window.Street.plot(G.door) : null; r.style.setProperty('--wall', plot ? window.Street.WALL[plot.c === 'bone' ? 'pine' : plot.c] : '#7a3a52'); }

  function tags(s) {
    const show = s.phase === 'street' || s.phase === 'game'; $('tags').className = show ? 'n' + s.teams.length + (s.game ? ' ingame' : '') : 'off'; if (!show) return;
    window.morph($('tags'), s.teams.map((t, i) => `<div class="tag t-${t.color}" data-k="t${t.id}" style="--r:${[-1.2, 0.8, -0.6, 1, -0.9, 0.7][i]}deg"><svg class="cardy" viewBox="0 0 430 76" preserveAspectRatio="none"><path fill-rule="evenodd" d="M28 0H430V76H28L0 54V22ZM36 28a10 10 0 1 0 .1 0Z" fill="var(--c)"/></svg><b data-fit>${esc(t.name)}</b><em data-keep data-score="${t.score}"></em></div>`).join(''));
    fit($('tags'));
    $('tags').querySelectorAll('em').forEach((e) => { const to = Number(e.dataset.score); if (e.__to === to) return; const from = e.__to ?? to; e.__to = to; const t0 = performance.now(); e.parentNode.classList.remove('up', 'down'); if (from !== to) { void e.offsetWidth; e.parentNode.classList.add(to > from ? 'up' : 'down'); } (function go(t) { if (e.__to !== to) return; const k = Math.min(1, (t - t0) / 900); e.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US'); if (k < 1) requestAnimationFrame(go); })(t0); });
  }
  function clock() {
    const G = S && S.game; const t = G && G.timer; const el = $('clock'); if (!t || t.hidden) { el.className = 'off'; ticked = null; return; }
    const left = Math.max(0, t.paused ? t.left : t.endsAt - window.Net.now()); const sec = Math.ceil(left / 1000); el.className = (t.paused ? 'paused ' : '') + (sec <= 5 ? 'hot' : ''); el.style.setProperty('--p', Math.min(1, left / (t.secs * 1000)));
    const label = t.paused ? 'II' : sec >= 60 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : String(sec); if (el.dataset.l !== label) { el.dataset.l = label; el.innerHTML = `<b>${label}</b>`; }
    if (!t.paused && ticked !== sec) { if (ticked !== null && sec <= 5) window.Sfx.play(sec === 0 ? 'time' : sec % 2 ? 'tick' : 'tock'); ticked = sec; }
  }
  function stamp(s) {
    const p = s.stamp; if (!p) { stampSeen = stampSeen ?? 0; return; } if (stampSeen === null) { stampSeen = p.n; return; } if (p.n <= stampSeen) return; stampSeen = p.n; const t = app.team(p.team);
    const head = { name: 'Wrong name!', talk: 'No talking!', left: 'Eyes on the game!', role: 'That was a secret!' }[p.kind] || p.reason; const sub = { name: `${p.who} forgot to say “${s.hostName}”`, talk: `${p.who} got caught`, left: `${p.who} left the game screen`, role: `${p.who} showed their role` }[p.kind] || t.name;
    $('stamp').innerHTML = `<div class="stp-in ${p.delta > 0 ? 'good' : 'bad'}"><h2>${esc(head)}</h2><p>${esc(sub)}</p><b>${UI.chip(t)} ${UI.points(p.delta)}</b></div>`; $('stamp').className = 'on'; clearTimeout(stampTimer); stampTimer = setTimeout(() => { $('stamp').className = ''; }, 3600);
  }
  function confetti(el) { if (el.firstChild) return; const C = ['#c5452f', '#d18a2a', '#2f7a78', '#f5f6f3', '#7a3a52', '#5b80a0']; for (let i = 0; i < 90; i++) { const d = document.createElement('i'); d.style.cssText = `left:${Math.random() * 100}%;background:${C[i % 6]};width:${10 + Math.random() * 16}px;height:${10 + Math.random() * 16}px;border-radius:${i % 3 ? 0 : 50}%;animation-delay:${-Math.random() * 6}s;animation-duration:${4 + Math.random() * 4}s;--s:${Math.random() * 160 - 80}px`; el.appendChild(d); } }

  function draw() {
    const s = S; const G = s.game; const inside = s.phase === 'podium' || (G && G.stage !== 'door'); const key = G ? G.id + G.at : '';
    document.body.dataset.stage = G ? G.stage : s.phase; window.Street.update(s); room(s);
    clearTimeout(doorTimer); const enter = G && G.stage === 'door'; $('room').className = inside ? 'on' : ''; window.Street.show(!inside || (last && !(last.phase === 'podium' || (last.game && last.game.stage !== 'door')) && !curtain)); if (inside && !curtain) { curtain = setTimeout(() => { curtain = null; if ($('room').className === 'on') window.Street.show(false); }, 700); }
    const play = $('play'); play.className = inside ? 'inside' : 'outside'; tags(s);
    movie(s); if (G && G.stage === 'explain') { if (window.morph(play, '')) play.__html = ''; } else {
      const before = last && last.game && last.game.view; if (window.morph(play, `<div class="mid" data-k="${enter ? 'door' : key + s.phase}">${middle(s)}</div>`)) fit(play); const g = G && games[G.id]; if (g && g.after && G.view) g.after(play, G.view, before || null, app); const cf = play.querySelector('.confetti'); if (cf) confetti(cf);
    }
    stamp(s); if (s.fx && fxSeen !== null && s.fx.n > fxSeen) window.Sfx.play(s.fx.name); fxSeen = Math.max(fxSeen ?? 0, s.fx ? s.fx.n : 0); last = s;
  }
  // The animated rules, with their music. Everything follows the show's clock, so pausing and replaying stay in step.
  let reel = null; let tune = null; let heardTo = 0;
  function movie(s) {
    const G = s.game; const key = G && G.stage === 'explain' && window.Film.films[G.id] ? G.id + '|' + G.explain.startedAt : null; const el = $('film');
    if (key && (!reel || reel.id !== G.id)) { window.Film.wipe(el); reel = { id: G.id, app: { teams: s.teams }, cues: window.Film.cues(G.id, { teams: s.teams }), length: window.Film.lengthOf(G.id, { teams: s.teams }) }; heardTo = 0; hush(); if (!mini) { tune = new Audio('/music/' + G.id + '.m4a'); tune.preload = 'auto'; } }
    if (!key && reel) { reel = null; hush(); el.className = ''; window.Film.wipe(el); } if (key) { el.className = 'on'; reel.at = G.explain; }
  }
  function hush() { const a = tune; tune = null; if (!a) return; const v = a.volume; let k = 0; const t = setInterval(() => { k += 1; a.volume = Math.max(0, v * (1 - k / 10)); if (k >= 10) { clearInterval(t); a.pause(); } }, 50); }
  function roll() {
    if (!reel) return; const { startedAt, pausedAt } = reel.at; const t = Math.max(0, ((pausedAt || window.Net.now()) - startedAt) / 1000); window.Film.draw($('film'), reel.id, reel.app, Math.min(t, reel.length - 0.45), { hold: !!pausedAt });
    if (t < heardTo) heardTo = t; if (!pausedAt && t - heardTo < 1) reel.cues.forEach(([name, at]) => { if (at > heardTo && at <= t) window.Sfx.play(name); }); heardTo = t;
    if (!tune) return; if (pausedAt || t > tune.duration) { if (!tune.paused) tune.pause(); return; } if (Math.abs(tune.currentTime - t) > 0.35 && tune.readyState > 0) tune.currentTime = t; if (tune.paused && window.Sfx.on) tune.play().catch(() => {});
  }
  const mini = location.search === '?mini';
  // Keeps the laptop from dimming or locking while the show is on screen.
  let lock = null; async function stayOn() { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch { lock = null; } }
  document.addEventListener('visibilitychange', () => { if (!$('wake')) stayOn(); });
  function size() { const k = Math.min(innerWidth / 1600, innerHeight / 900); $('stage').style.transform = `translate(${(innerWidth - 1600 * k) / 2}px,${(innerHeight - 900 * k) / 2}px) scale(${k})`; }
  function frame() { requestAnimationFrame(frame); clock(); roll(); }
  addEventListener('DOMContentLoaded', () => {
    window.Street.mount($('street')); addEventListener('resize', size); size();
    if (mini) { document.documentElement.classList.add('mini'); $('wake').remove(); window.Sfx.play = () => {}; }
    else $('wake').onclick = () => { stayOn(); window.Sfx.unlock(); window.Sfx.play('start'); $('wake').remove(); document.documentElement.requestFullscreen?.().catch(() => {}); }; addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') document.documentElement.requestFullscreen?.().catch(() => {}); });
    document.fonts.ready.then(() => { window.Net.connect({ role: 'screen', onState: (s) => { S = s; draw(); } }); requestAnimationFrame(frame); });
  });
})();
