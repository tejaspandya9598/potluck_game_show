/* Pouring happens entirely on the phone. A finished pour is kept until the laptop has it, whatever happens to the thumb, the screen or the Wi-Fi. */
(() => {
  const TOO_SHORT = 120; const FROZEN = 1000; const SPOUT = 52; // ms: a tap isn't a pour, and a gap this long means the phone was asleep. SPOUT: where the drink leaves the jug
  const poured = (v, ms) => Math.min(v.ml, Math.round(ms < v.ramp ? (v.flow * ms * ms) / (2 * v.ramp * 1000) : (v.flow * (ms - v.ramp / 2)) / 1000)); // the same sum as logic.js
  const height = (v, ml) => { const x = Math.max(0, Math.min(1, ml / v.ml)) * (v.fill.length - 1); const i = Math.min(v.fill.length - 2, Math.floor(x)); return v.fill[i] + (v.fill[i + 1] - v.fill[i]) * (x - i); };
  const RIM = 100; const tall = (v) => (v.art === 'stem' ? 160 : 224); const yAt = (v, h) => RIM + tall(v) * (1 - h);
  // The glass, the jug above it, the target line, and the curtain that comes down over the level.
  function glass(v) {
    const side = (s) => v.shape.map(([h, w]) => `${120 + s * w} ${yAt(v, h).toFixed(1)}`); const d = 'M' + side(-1).join('L') + 'L' + side(1).reverse().join('L') + 'Z'; const foot = RIM + tall(v); const t = yAt(v, height(v, v.target)); const wide = Math.max(...v.shape.map((s) => s[1])); const flag = v.art === 'handle' ? 236 : 134 + wide;
    const extra = v.art === 'handle' ? `<path d="M184 ${RIM + 52}H204Q222 ${RIM + 52} 222 ${RIM + 72}V${RIM + 128}Q222 ${RIM + 150} 200 ${RIM + 150}H184" fill="none" stroke="#f5f6f3" stroke-width="16"/>` : v.art === 'stem' ? `<path d="M112 ${foot - 4}H128V${foot + 44}Q160 ${foot + 48} 176 ${foot + 64}H64Q80 ${foot + 48} 112 ${foot + 44}Z" fill="#f5f6f3"/>` : '';
    return `<svg viewBox="-6 -22 312 360"><defs><clipPath id="gc"><path d="${d}"/></clipPath></defs><g transform="translate(8 11)" opacity=".34" fill="#141a22" stroke="#141a22" stroke-width="12" stroke-linejoin="round"><path d="${d}"/></g>${extra}<path d="${d}" fill="#f5f6f3" stroke="#f5f6f3" stroke-width="12" stroke-linejoin="round"/><path d="${d}" fill="#c9d7de"/>
      <g clip-path="url(#gc)"><g class="lq"><path d="M-60 0${'q10 -7 20 0t20 0'.repeat(9)}V280H-60Z" fill="${v.color}"/><path d="M-60 0${'q10 -7 20 0t20 0'.repeat(9)}V12H-60Z" fill="#fff" opacity=".35"/></g></g><rect class="st" x="113" y="0" width="14" height="1" fill="${v.color}"/><path d="M${106 - wide} ${t}H${flag}" stroke="#c5452f" stroke-width="6" stroke-dasharray="13 8"/>
      <g class="cu"><path d="M10 ${RIM - 14}H230V${foot + 18}${'q-13.750 -14 -27.500 0'.repeat(8)}Z" fill="#c5452f"/>${[34, 78, 122, 166].map((y) => `<path d="M10 ${RIM + y}H230" stroke="#f5f6f3" stroke-width="13"/>`).join('')}<path d="M4 ${RIM - 22}H236V${RIM - 6}H4Z" fill="#f2b843"/><text x="120" y="${RIM + 144}" font-size="130" fill="#f2b843" text-anchor="middle">?</text></g>
      <g transform="translate(${flag} ${t})"><path d="M0 0L15 -21H72V21H15Z" fill="#141a22" opacity=".34" transform="translate(4 5)"/><path d="M0 0L15 -21H72V21H15Z" fill="#c5452f"/><text x="42" y="11" font-size="31" fill="#f5f6f3" text-anchor="middle">${v.target}</text></g>
      <g class="jug"><path d="M74 20Q112 18 106 50T78 74" fill="none" stroke="#f5f6f3" stroke-width="11"/><path d="M-8 -2L16 8H76L84 92H12L8 26Z" fill="#f5f6f3"/><path d="M15 26L70 26L76 85H19Z" fill="${v.color}"/></g></svg>`;
  }

  let view = null; let app = null; let root = null; let live = null; let look = ''; let raf = 0; let later = 0; let pushing = false; let again = 0; let wait = 0;
  // What this phone has poured: { live: { run, ms }, done: { run: ms } }. One slot per player, so the iPad can stand in for several people.
  const mem = {}; const slot = () => 'pour:' + app.me.id; const read = () => { let x = mem[slot()]; try { x = JSON.parse(localStorage.getItem(slot())) || x; } catch { /* private mode: memory only */ } return x && x.done ? x : { live: null, done: {} }; };
  const write = (x) => { mem[slot()] = x; try { localStorage.setItem(slot(), JSON.stringify(x)); } catch { /* memory only */ } };
  const timer = () => app.s.game && app.s.game.timer; const since = () => Net.now() - view.at;
  const mode = () => (view.step === 'reveal' ? (since() < view.end ? 'watch' : 'shown') : live ? 'pouring' : view.sent || view.run in read().done ? 'sent' : view.sub !== 'open' ? 'late' : timer() && timer().paused ? 'paused' : 'ready');

  function finish(ms) {
    if (!live) return; const { run } = live; live = null; const x = read(); x.live = null; if (ms >= TOO_SHORT) x.done[run] = Math.round(ms); write(x); if (ms < TOO_SHORT) Phone.toast('Press and hold to pour.'); wait = 0; kick(); push();
  }
  // Sends whatever the laptop doesn't have yet, and keeps trying until it does.
  async function push() {
    clearTimeout(again); if (pushing || !view) return; const x = read(); const run = Object.keys(x.done).map(Number).find((r) => view.known.includes(r) && !view.runs.includes(r)); if (!run) return;
    pushing = true; const r = await Phone.send('POUR', { run, ms: x.done[run] }); pushing = false; if (r && r.ok) return;
    if (r && r.status === 400 && !/^Paused/.test(r.error)) return;
    if (r) { if (r.status === 0) Phone.toast('Poured! Sending it when the Wi-Fi is back.'); else document.getElementById('toast').className = ''; } wait = Math.min(4000, (wait || 200) * 1.7); again = setTimeout(push, r ? wait : 120);
  }

  const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
  const WORDS = {
    ready: () => [`Pour ${view.target} ml`, 'Hold to pour', ''], paused: () => [`Pour ${view.target} ml`, 'Paused', ''], pouring: () => [`Pour ${view.target} ml`, 'Let go to stop', ''],
    sent: () => ['Poured!', '', 'No peeking. The curtain lifts on the big screen.'], late: () => ['Time’s up', '', 'An empty glass this time.'], watch: () => ['Eyes up!', '', 'The glasses are filling on the big screen.'],
    shown: () => {
      if (view.out) return ['Not this one', '', 'You were marked away, so this glass doesn’t count for you.']; const n = Math.abs(view.off);
      return [view.none ? 'Empty!' : view.mine + ' ml', '', `<b>${view.off === 0 ? 'Exactly right!' : n + ' ml ' + (view.off > 0 ? 'over' : 'short')}</b>${view.miss < n ? `But a miss never counts for more than ${view.miss}. ` : view.best ? 'The closest of all! ' : `${nth(view.place)} closest of ${view.of}. `}Your team averages ${view.average} ml off.`];
    },
  };
  function level(ml, pouring) {
    const y = yAt(view, height(view, ml)); root.querySelector('.lq').style.transform = `translate(${pouring ? -(performance.now() / 14) % 40 : 0}px,${ml > 0 ? y : 400}px)`; root.querySelector('.st').style.transform = `translate(0,${SPOUT}px) scaleY(${pouring ? y - SPOUT + 6 : 0})`;
  }
  function draw() {
    if (!root || !root.isConnected || !view) return false; const m = mode(); const button = root.querySelector('.act');
    const say = m + view.run + (m === 'shown' ? JSON.stringify([view.mine, view.place, view.average]) : ''); if (look !== say) { look = say; const [title, label, after] = WORDS[m](); root.className = 'pr ' + m; root.querySelector('h1').textContent = title; button.textContent = label; button.disabled = m === 'paused'; root.querySelector('.after').innerHTML = after; }
    if (m === 'pouring') {
      const now = performance.now(); if (now - live.last > FROZEN) { finish(live.last - live.t0); return true; } live.last = now; const ms = now - live.t0; const t = timer(); const ml = poured(view, ms);
      if (ml >= view.ml || (t && !t.paused && t.key === 'pour' && Net.now() >= t.endsAt)) { finish(ms); return true; }
      if (ms - live.saved > 150) { live.saved = ms; const x = read(); x.live = { run: live.run, ms: Math.round(ms) }; write(x); } level(ml, true); if (ml >= view.target / 3) root.classList.add('blind'); return true;
    }
    if (m === 'shown' && !view.out) { const k = Math.min(1, Math.max(0, (since() - view.end - 250) / 900)); level(view.mine * (1 - (1 - k) * (1 - k)), false); return k < 1; }
    if (m === 'watch') { clearTimeout(later); later = setTimeout(kick, view.end - since() + 30); } level(0, false); return false;
  }
  function frame() { raf = 0; if (draw()) kick(); } const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  Phone.game('pour', {
    html: (v) => ({ body: `<div class="po-keep" data-k="p${v.run}" data-keep><div class="pr"><h1></h1><div class="glass">${glass(v)}</div><button class="act btn" type="button"></button><div class="after"></div></div></div>`, foot: v.away ? 'You’re marked away. Tell the host if you’re back.' : v.step === 'reveal' ? `The target was ${v.target} ml` : v.sent || v.sub !== 'open' ? 'Waiting for the others' : 'One go only! ' + v.name }),
    after(el, v, before, a) {
      app = a; view = v; const own = el.querySelector('.pr'); if (own !== root) { root = own; look = ''; if (!live) tidy(); } if (live && live.run !== v.run) live = null; else if (live && (v.sub !== 'open' || v.sent)) quit(); draw(); kick(); push();
    },
  });
  // After a reload: a pour that was cut off counts as far as it got. Pours from older glasses are forgotten.
  function tidy() { const x = read(); if (x.live && x.live.ms >= TOO_SHORT && !(x.live.run in x.done)) x.done[x.live.run] = x.live.ms; x.live = null; Object.keys(x.done).forEach((r) => { if (!view.known.includes(Number(r))) delete x.done[r]; }); write(x); }

  // The thumb. Taking over touchstart keeps the browser from selecting text, showing a magnifier or menu, or scrolling.
  const mine = (e) => { const b = e.target.closest && e.target.closest('.g-pour .act'); return b && root && root.contains(b) && !b.disabled ? b : null; };
  function start(e, b) {
    if (live || !view || e.button > 0 || mode() !== 'ready') return; const now = performance.now(); live = { run: view.run, pointer: e.pointerId, t0: e.timeStamp <= now && e.timeStamp > now - 250 ? e.timeStamp : now, last: now, saved: 0 };
    try { b.setPointerCapture(e.pointerId); } catch { /* the window hears it anyway */ } if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(20); draw(); kick();
  }
  const quit = () => { if (live) finish(Math.min(performance.now(), live.last + 60) - live.t0); }; // something else took over: a call, a dark screen, another app
  const stop = (e) => { if (!live || e.pointerId !== live.pointer) return; const now = performance.now(); if (now - live.last > FROZEN) return quit(); finish((e.timeStamp > live.t0 && e.timeStamp <= now ? e.timeStamp : now) - live.t0); };
  addEventListener('pointerdown', (e) => { const b = mine(e); if (b) { e.preventDefault(); start(e, b); } }, true); addEventListener('pointerup', stop, true); addEventListener('pointercancel', stop, true); addEventListener('lostpointercapture', stop, true);
  const still = { passive: false, capture: true }; addEventListener('touchstart', (e) => { if (mine(e) || live) e.preventDefault(); }, still); addEventListener('touchmove', (e) => { if (live && e.cancelable) e.preventDefault(); }, still);
  const lifted = (e) => { if (live && !e.touches.length) setTimeout(quit, 0); }; addEventListener('touchend', lifted, true); addEventListener('touchcancel', lifted, true); // in case the pointer event never comes
  addEventListener('blur', quit); addEventListener('pagehide', quit); document.addEventListener('visibilitychange', () => { if (document.hidden) quit(); else { wait = 0; kick(); push(); } }); addEventListener('online', () => { wait = 0; push(); });
})();
