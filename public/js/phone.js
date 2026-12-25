/* A player's phone. Shows only what this player may know, and sends one thing at a time. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id); const { esc } = window; const games = {}; let S = null; let before = null; let busy = false; let toastTimer = null; let lastStamp = null; const TOKEN = 'xmas-token';
  let mem = null; const standIn = new URLSearchParams(location.search).get('as'); const token = () => { if (standIn) return standIn; try { return localStorage.getItem(TOKEN) || mem || ''; } catch { return mem || ''; } }; const setToken = (t) => { mem = t; try { if (t) localStorage.setItem(TOKEN, t); else localStorage.removeItem(TOKEN); } catch { /* private mode: memory only */ } };
  const burst = (n, R, r) => { let d = ''; for (let k = 0; k < n * 2; k++) { const q = k % 2 ? r : R, a = (k / (n * 2)) * 6.2832; d += (k ? 'L' : 'M') + (q * Math.sin(a)).toFixed(1) + ' ' + (-q * Math.cos(a)).toFixed(1); } return d + 'Z'; };
  const flake = (r, c, n = 8) => `<svg width="${r * 2.4}" height="${r * 2.4}" viewBox="${-r * 1.2} ${-r * 1.2} ${r * 2.4} ${r * 2.4}">${Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.2832, q = k % 2 ? r * 0.62 : r, x = (q * Math.sin(a)).toFixed(1), y = (-q * Math.cos(a)).toFixed(1); return `<path d="M0 0L${x} ${y}" stroke="${c}" stroke-width="4"/>${k % 2 ? '' : `<circle cx="${x}" cy="${y}" r="5" fill="${c}"/>`}`; }).join('')}</svg>`;
  const deco = `<div class="deco"><div style="position:absolute;left:14px;top:86px">${flake(24, '#f5f6f3')}</div><div style="position:absolute;right:16px;top:76px">${flake(17, '#26303a')}</div></div>`;
  const hill = '<svg viewBox="0 0 390 130" preserveAspectRatio="none"><path d="M-10 26Q110 -10 224 16T410 6V140H-10Z" fill="#c9d7de" transform="translate(-5 -5)"/><path d="M-10 30Q110 -6 224 20T410 10V140H-10Z" fill="#eef3f4"/></svg>';
  const act = (a, v) => `data-act="${esc(a)}"${v === undefined ? '' : ` data-v="${esc(JSON.stringify(v))}"`}`;
  const Kit = {
    act, big: (t) => `<h1>${esc(t)}</h1>`, head: (t) => `<h2>${esc(t)}</h2>`, say: (t) => `<p class="say">${esc(t)}</p>`, small: (t) => `<p class="small">${esc(t)}</p>`, pic: (id) => `<div class="pic">${window.Icon(id)}</div>`,
    // The big misprinted button. state: live, dead or on (pressed).
    buzzer: (label, a, state = 'live', v) => `<button class="buzz ${state}" data-k="buzz" data-now ${state === 'live' ? act(a, v) : 'disabled'} aria-label="${esc(label)}"><svg viewBox="-165 -165 330 330"><circle r="156" fill="#f5f6f3"/><g class="pl a ink"><path d="${burst(18, 160, 135)}" style="fill:var(--burst)"/></g><g class="pl b ink"><circle r="118" style="fill:var(--disc)"/></g><g class="pl b"><text y="${label.length > 5 ? 26 : 39}" font-size="${label.length > 5 ? Math.max(48, 460 / label.length) : 124}" fill="#f5f6f3">${esc(label)}</text></g><g class="pl a"><text y="${label.length > 5 ? 26 : 39}" font-size="${label.length > 5 ? Math.max(48, 460 / label.length) : 124}" fill="#26303a">${esc(label)}</text></g></svg></button>`,
    button: (label, a, v, { cls = '', sub = '', on = false, off = false } = {}) => `<button class="btn ${cls} ${on ? 'on' : ''}" data-k="b-${esc(a)}-${esc(JSON.stringify(v ?? ''))}" ${off ? 'disabled' : act(a, v)}>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}</button>`,
    choices: (opts, a, { chosen, two = false, locked = false } = {}) => `<div class="grid ${two ? 'two' : ''}">${opts.map((o) => Kit.button(o.label, a, { value: o.value }, { sub: o.sub, on: chosen !== undefined && chosen !== null && chosen === o.value, off: locked || o.off, cls: o.cls || '' })).join('')}</div>`,
    // Typing: what's typed survives updates, sleep and reloads. id must be different for every question.
    text: (id, a, { hint = '', max = 40, button = 'Lock it in', value = '' } = {}) => `<div class="stack"><input class="field" data-k="f-${esc(id)}" data-draft="${esc(id)}" maxlength="${max}" placeholder="${esc(hint)}" value="${esc(value)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="send" data-send="s-${esc(id)}"><button class="btn go" id="s-${esc(id)}" ${act(a)} data-from="${esc(id)}">${esc(button)}</button></div>`,
    number: (id, a, { button = 'Lock it in', dot = false, minus = false, before: pre = '', max = 7 } = {}) => `<div class="readout empty" data-k="r-${esc(id)}" data-readout="${esc(id)}" data-pre="${esc(pre)}" data-keep>${esc(pre)}0</div><div class="pad" data-k="p-${esc(id)}" data-pad="${esc(id)}" data-max="${max}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, dot ? '.' : minus ? '−' : '', 0, '⌫'].map((k) => (k === '' ? '<span></span>' : `<button data-key="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`)).join('')}</div><button class="btn go" ${act(a)} data-number="${esc(id)}">${esc(button)}</button>`,
    done: (t = 'Locked in', sub = '', mine = '') => `<div class="tick">${window.Mark(true)}</div><h1>${esc(t)}</h1>${mine !== '' && mine !== null ? `<div class="mine">${esc(mine)}</div>` : ''}${sub ? Kit.say(sub) : ''}`,
    result: (ok, t, sub = '') => `<div class="tick ${ok ? '' : 'no'}">${window.Mark(ok)}</div><h1>${esc(t)}</h1>${sub ? Kit.say(sub) : ''}`,
    rest: (sub = 'You’re up again soon.') => `<h1>Sit this one out</h1>${Kit.say(sub)}`, look: (t = 'Watch the big screen') => `<h1>${esc(t)}</h1>`,
  };
  window.Kit = Kit; const app = { get s() { return S; }, get me() { return S.me; }, get teams() { return S.teams; }, team: (id) => S.teams.find((t) => t.id === Number(id)) || { name: '', players: [] }, player: (id) => S.teams.flatMap((t) => t.players.map((p) => ({ ...p, team: t }))).find((p) => p.id === id) || { name: '', team: { name: '' } }, esc };
  window.Phone = { game: (id, g) => { games[id] = g; }, app, toast, send };

  function toast(t) { const e = $('toast'); e.textContent = t; e.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.className = ''; }, 3000); }
  // Number pads keep their digits here and in the session, so a reload doesn't lose them.
  const num = (id) => { try { return sessionStorage.getItem('num:' + id) || ''; } catch { return Kit.mem?.[id] || ''; } }; const setNum = (id, v) => { try { sessionStorage.setItem('num:' + id, v); } catch { (Kit.mem = Kit.mem || {})[id] = v; } };
  function readouts() { document.querySelectorAll('[data-readout]').forEach((e) => { const v = num(e.dataset.readout); const show = v.replace('-', '−').replace(/\d+/, (d) => Number(d).toLocaleString('en-US')); const t = e.dataset.pre + (v === '' ? '0' : show); if (e.textContent !== t) e.textContent = t; e.classList.toggle('empty', v === ''); }); }
  function key(id, k, max) { let v = num(id); if (k === '⌫') v = v.slice(0, -1); else if (k === '−') v = v.startsWith('-') ? v.slice(1) : '-' + v; else if (k === '.') { if (!v.includes('.')) v = (v || '0') + '.'; } else if (v.replace(/\D/g, '').length < max && !/\.\d\d$/.test(v)) v = (v === '0' ? '' : v) + k; setNum(id, v); readouts(); }

  async function send(type, payload, el) {
    if (busy) return; busy = true; if (el) el.classList.add('busy'); if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(35);
    const r = await window.Net.post('/api/play', { token: token(), key: S.key, type, payload }); busy = false; if (el) el.classList.remove('busy'); if (r.status === 401) { setToken(''); window.Net.reconnect(); } if (!r.ok) toast(r.error || 'Try that again.'); return r;
  }
  async function join(id) { if (busy) return; busy = true; const r = await window.Net.post('/api/join', { player: id, token: token() }); busy = false; if (!r.ok) return toast(r.error); setToken(r.token); awake(); window.Net.reconnect(); }
  // Tells the laptop when this phone is put away or another app is opened while a clock runs.
  function watch() { if (standIn) return; const tell = () => { if (!token()) return; const b = JSON.stringify({ token: token(), hidden: document.hidden }); if (document.hidden && navigator.sendBeacon) navigator.sendBeacon('/api/seen', b); else window.Net.post('/api/seen', { token: token(), hidden: document.hidden }); }; document.addEventListener('visibilitychange', tell); }
  let clip = null; function awake() { if (!clip) { clip = document.createElement('video'); clip.setAttribute('playsinline', ''); clip.loop = true; clip.muted = false; clip.src = window.AWAKE || ''; clip.style.cssText = 'position:fixed;width:1px;height:1px;opacity:.01;left:0;top:0;pointer-events:none'; document.body.appendChild(clip); } if (clip.paused) clip.play().catch(() => {}); }

  function handle(e, now) {
    const pad = e.target.closest('[data-key]'); if (pad && now) { e.preventDefault(); const p = pad.closest('[data-pad]'); key(p.dataset.pad, pad.dataset.key, Number(p.dataset.max)); return; }
    const el = e.target.closest('[data-act],[data-join],[data-leave]'); if (!el || !!el.hasAttribute('data-now') !== now || el.disabled) return; e.preventDefault(); awake();
    if (el.dataset.join) return void join(el.dataset.join); if (el.hasAttribute('data-leave')) return void window.Net.post('/api/leave', { token: token() }).then(() => { setToken(''); window.Net.reconnect(); });
    let payload = el.dataset.v ? JSON.parse(el.dataset.v) : {};
    if (el.dataset.from) { const box = document.querySelector(`[data-draft="${CSS.escape(el.dataset.from)}"]`); const v = box ? box.value.trim() : ''; if (!v) { toast('Type something first.'); box?.focus(); return; } payload = { ...payload, value: v }; }
    if (el.dataset.number) { const v = num(el.dataset.number); if (v === '' || v === '-' ) return toast('Enter a number first.'); payload = { ...payload, value: Number(v) }; }
    if (now) el.classList.add('on'); send(el.dataset.act, payload, el).then((r) => { if (r && !r.ok) el.classList.remove('on'); });
  }

  function joining(s) { if (s.asking) return `<div class="ph"><div class="top"><b>${esc(s.title)}</b></div><div class="body" data-k="ask">${Kit.pic('snow')}<h1>One moment, ${esc(s.asking)}</h1>${Kit.say('That name was used on another phone, so the host has to let you in.')}<button class="btn quiet" data-leave>Not ${esc(s.asking)}? Go back</button></div></div>`;
    const t = token(); return `<div class="ph"><div class="top"><b>${esc(s.title)}</b></div><div class="body join">${s.teams.length ? `<h1>Tap your name</h1>${s.teams.map((x) => `<div class="team t-${x.color}"><h3>${esc(x.name)}</h3><div class="names">${x.players.map((p) => `<button class="btn ${s.online[p.id] ? 'taken' : ''}" data-join="${p.id}">${esc(p.name)}${s.online[p.id] ? '<small>Already in</small>' : ''}</button>`).join('')}</div></div>`).join('')}` : `${Kit.pic('snow')}<h1>Almost ready</h1>${Kit.say('The host is setting up the teams. Your name will show up here.')}`}</div></div>${t ? '' : ''}`; }
  function middle(s) {
    const G = s.game; if (s.phase === 'setup') return { b: `${Kit.pic('snow')}${Kit.big('You’re in!')}${Kit.say('Watch the big screen. The show starts soon.')}<button class="btn quiet" data-leave>Not ${esc(s.me.name)}? Switch</button>`, f: `Call the host “${s.hostName}”` };
    if (s.phase === 'podium') return { b: `${Kit.big('Eyes on the big screen')}${Kit.say('Here come the final scores.')}`, f: 'Thanks for playing!' };
    if (!G) return { b: `${Kit.pic('snow')}${Kit.big('Break time')}${Kit.say('The next game starts when somebody picks a door.')}<button class="btn quiet" data-leave>Not ${esc(s.me.name)}? Switch</button>`, f: `Call the host “${s.hostName}”` };
    if (s.waiting) return { b: `${Kit.big('You’re in from the next game')}${Kit.say('Cheer for ' + s.me.teamName + ' until then.')}`, f: G.name };
    if (G.stage === 'door') return { b: `${Kit.pic(G.id)}${Kit.big(G.name)}`, f: 'Watch the big screen' }; if (G.stage === 'explain') return { b: `${Kit.pic(G.id)}${Kit.big(G.name)}${Kit.say('Watch how it works on the big screen.')}`, f: G.silent ? 'A silent game: no talking to teammates' : 'Talk it over with your team' };
    if (G.stage === 'seating') return { b: `${Kit.big('Find your seat')}${Kit.say('The big screen shows the order. No talking to teammates until the game ends.')}`, f: G.name }; if (G.stage === 'demoIntro') return { b: `${Kit.pic(G.id)}${Kit.big('Demo round')}${Kit.say('Try the buttons. Nothing counts yet.')}`, f: G.name };
    if (G.stage === 'demoEnd') return { b: `${Kit.big('That was the demo')}${Kit.say('Questions? Ask now.')}`, f: G.name }; if (G.stage === 'ready') return { b: `${Kit.pic(G.id)}${Kit.big('This one counts')}`, f: 'Get ready' }; if (G.stage === 'results') return { b: `${Kit.big('All done')}${Kit.say('Scores are on the big screen.')}`, f: G.name };
    const g = games[G.id]; const out = G.view ? (g ? g.html(G.view, app) : `<pre style="font-size:13px;white-space:pre-wrap">${esc(JSON.stringify(G.view))}</pre>`) : ''; return typeof out === 'string' ? { b: out, f: G.stage === 'demo' ? 'Demo: nothing counts' : G.name } : { b: out.body, f: out.foot || G.name };
  }
  function draw() {
    const s = S; if (!s.me) { window.morph($('app'), joining(s)); before = null; return; }
    const m = middle(s); const G = s.game; const kind = G ? G.id + G.stage : s.phase; const paused = G && G.timer && G.timer.paused;
    window.morph($('app'), `<div class="ph t-${s.me.color}" data-k="me"><div class="bar" data-k="bar" data-keep></div><div class="top"><b>${esc(s.me.name)}</b><span>${esc(s.me.teamName)}</span></div>${deco}<div class="body g-${G ? G.id : ''}" data-k="${kind}">${m.b}</div><div class="foot">${hill}<span>${esc(paused ? 'Paused. Hang on.' : m.f)}</span></div></div>`);
    readouts(); const g = G && games[G.id]; if (g && g.after && G.view) g.after($('app').querySelector('.body'), G.view, before, app); before = G ? G.view : null;
    if (s.stamp && lastStamp !== null && s.stamp.n > lastStamp && s.stamp.who === s.me.name) toast(({ name: `It’s “${s.hostName}”!`, talk: 'No talking!', left: 'Stay on the game screen!', role: 'Keep your role secret!' }[s.stamp.kind] || '') + ` ${s.stamp.delta} for your team.`); lastStamp = Math.max(lastStamp ?? 0, s.stamp ? s.stamp.n : 0);
  }
  function bar() { requestAnimationFrame(bar); const t = S && S.game && S.game.timer; const e = document.querySelector('.bar'); if (!e) return; if (!t || t.hidden) { e.style.transform = 'scaleX(0)'; return; } const left = t.paused ? t.left : t.endsAt - window.Net.now(); e.style.transform = `scaleX(${Math.max(0, Math.min(1, left / (t.secs * 1000)))})`; e.classList.toggle('low', left < 5000); }
  addEventListener('DOMContentLoaded', () => {
    document.addEventListener('pointerdown', (e) => handle(e, true)); document.addEventListener('click', (e) => handle(e, false)); document.addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('dblclick', (e) => e.preventDefault());
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.send) { e.preventDefault(); $(e.target.dataset.send)?.click(); } });
    watch(); window.Net.connect({ role: 'play', token, onState: (s) => { S = s; draw(); } }); requestAnimationFrame(bar);
  });
})();
