/* The book flips entirely on the phone, and the phone times it. A stop is kept until the laptop has it, whatever happens to the Wi-Fi. */
(() => {
  const OPENING = 650; const SHUTTING = 420; const GUARD = 700; const FADE = 700; const FONT = 'Ranchers'; // ms. GUARD: a double tap on Open can't stop the book by accident
  let app = null; let view = null; let root = null; let live = null; let shut = null; let beats = null; let raf = 0; let later = 0; let look = ''; let pushing = false; let again = 0; let wait = 0;

  // What this phone has done: { live: { run, at }, done: { run: { ms } or { shut } } }. One slot per player, so the iPad can stand in for several people.
  const mem = {}; const slot = () => 'flip:' + app.me.id; const read = () => { let x = mem[slot()]; try { x = JSON.parse(localStorage.getItem(slot())) || x; } catch { /* private mode: memory only */ } return x && x.done ? x : { live: null, done: {} }; };
  const write = (x) => { mem[slot()] = x; try { localStorage.setItem(slot(), JSON.stringify(x)); } catch { /* memory only */ } };
  const buzz = (ms) => { if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(ms); }; // iPhones can't
  const timer = () => app.s.game && app.s.game.timer; const paused = () => !!(timer() && timer().paused); const since = () => Net.now() - view.at;
  const mode = () => { if (view.step === 'reveal') return since() < view.end ? 'watch' : 'shown'; if (live) return 'open'; const mine = read().done[view.run]; if (view.sent || mine) return mine && mine.shut ? 'late' : 'sent'; return view.sub !== 'open' ? 'late' : paused() ? 'paused' : 'ready'; };

  // When every leaf lands, in ms: one leaf is ten pages, so the numbers and the ticks teach the rhythm before the numbers go.
  const reach = (page) => { const t = view.path; let i = 1; while (i < t.length - 1 && t[i] < page) i += 1; return (i - 1 + Math.max(0, Math.min(1, (page - t[i - 1]) / (t[i] - t[i - 1] || 1)))) * view.tick; };
  function learn() { const land = []; for (let p = view.leaf; p <= view.pages; p += view.leaf) land.push(reach(p)); beats = { land, dur: land.map((t, k) => Math.max(300, Math.min(620, (t - (k ? land[k - 1] : 0)) * 1.15))), fade: reach(view.fade), end: (view.path.length - 1) * view.tick }; }

  function open() {
    live = { run: view.run, start: performance.now() + OPENING, at: Date.now() + OPENING, landed: 0 }; shut = null; learn(); const x = read(); x.live = { run: live.run, at: live.at }; write(x); buzz(20); kick();
  }
  function finish(ms) { // ms: when it was stopped. null: it ran to its last page
    if (!live) return; const { run } = live; shut = { run, t0: performance.now() }; live = null; const x = read(); x.live = null; x.done[run] = ms === null ? { shut: true } : { ms: Math.round(ms) }; write(x); wait = 0; kick(); push();
  }
  // Sends whatever the laptop doesn't have yet, and keeps trying until it does.
  async function push() {
    clearTimeout(again); if (pushing || !view) return; const x = read(); const run = Object.keys(x.done).map(Number).find((r) => view.known.includes(r) && !view.runs.includes(r)); if (!run) return;
    pushing = true; const r = await Phone.send('STOP', { run, ...x.done[run] }); pushing = false; if (r && r.ok) return;
    if (r && r.status === 400 && !/^Paused/.test(r.error)) return;
    if (r) { if (r.status === 0) Phone.toast('Stopped! Sending it when the Wi-Fi is back.'); else document.getElementById('toast').className = ''; } wait = Math.min(4000, (wait || 200) * 1.7); again = setTimeout(push, r ? wait : 120);
  }

  const WORDS = {
    ready: () => [`Stop on page ${view.target}`, 'Open the book', ''], paused: () => [`Stop on page ${view.target}`, 'Paused', ''], open: () => [`Stop on page ${view.target}`, 'STOP', ''],
    sent: () => ['Stopped!', '', 'Your bookmark is in. The page stays secret until every book opens on the big screen.'], late: () => ['Time’s up', '', 'Your book fell shut on the last page.'], watch: () => ['Eyes up!', '', 'The books are opening on the big screen, the closest one last.'],
    shown: () => {
      if (view.out) return ['Not this one', '', 'You were marked away, so this book doesn’t count for you.']; const n = Math.abs(view.off); const pages = (k) => k + (k === 1 ? ' page' : ' pages');
      return [view.shut ? 'The last page!' : 'Page ' + view.page, '', `<b>${view.off === 0 ? 'Exactly right!' : pages(n) + (view.off > 0 ? ' over' : ' short')}</b>${view.miss < n ? `But a miss never counts for more than ${view.miss}. ` : view.best ? 'The closest of all! ' : `${nth(view.place)} closest of ${view.of}. `}Your team averages ${pages(view.average)} off.`];
    },
  };
  const nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');

  function draw() {
    if (!root || !root.isConnected || !view) return false; const now = performance.now(); const m = mode(); const canvas = root.querySelector('canvas'); const button = root.querySelector('.act');
    const say = m + view.run + (m === 'shown' ? JSON.stringify([view.page, view.place, view.average]) : ''); if (look !== say) { look = say; const [title, label, after] = WORDS[m](); root.className = 'fl ' + m; root.querySelector('h1').textContent = title; button.textContent = label; if (label) button.dataset.act = m === 'open' ? 'STOP' : 'OPEN'; else button.removeAttribute('data-act'); root.querySelector('.after').innerHTML = after; }
    const o = { color: view.color, title: view.title, font: FONT, open: 0 }; let more = false;
    if (m === 'open') {
      const ms = now - live.start; if (ms >= beats.end || (timer() && !timer().paused && Net.now() >= timer().endsAt)) { finish(null); return true; }
      const landed = beats.land.filter((t) => t <= ms).length; if (landed > live.landed) { live.landed = landed; buzz(12); }
      const gone = (ms - beats.fade) / FADE; Object.assign(o, { open: FlipArt.ease((ms + OPENING) / OPENING), leaves: beats.land.map((t, k) => FlipArt.ease((ms - t + beats.dur[k]) / beats.dur[k])).filter((u) => u > 0 && u < 1), read: landed * view.leaf / view.pages, number: ms < 0 ? '' : landed ? landed * view.leaf : 1, faint: Math.max(0, 1 - Math.max(0, gone)), lost: Math.max(0, Math.min(1, gone - 0.6)) }); more = true;
    } else if (m === 'shown' && !view.out) { const t = since() - view.end; Object.assign(o, { open: FlipArt.ease(t / OPENING), leaves: [0, 1, 2, 3].map((k) => FlipArt.ease((t - 260 - k * 110) / 420)).filter((u) => u > 0 && u < 1), read: view.page / view.pages, number: t > 1000 ? view.page : '' }); more = t < 1200; }
    else if (shut && shut.run === view.run && (m === 'sent' || m === 'late')) { const t = (now - shut.t0) / SHUTTING; o.open = 1 - FlipArt.ease(t); more = t < 1; o.ribbon = m === 'sent'; } else { o.ribbon = m === 'sent' || (m === 'watch' && !view.out); if (m === 'watch') { clearTimeout(later); later = setTimeout(kick, view.end - since() + 30); } }
    button.disabled = m === 'paused' || (m === 'open' && now - live.start < GUARD); FlipArt.paint(canvas, o); return more;
  }
  function frame() { raf = 0; if (window.FlipArt && draw()) kick(); } const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  Phone.game('flip', {
    html: (v) => ({ body: `<div class="fl-keep" data-k="f${v.run}" data-keep><div class="fl"><h1></h1><canvas aria-hidden="true"></canvas><button class="act btn" type="button"></button><div class="after"></div></div></div>`, foot: v.away ? 'You’re marked away. Tell the host if you’re back.' : v.step === 'reveal' ? `The target was page ${v.target}` : v.sent || v.sub !== 'open' ? 'Waiting for the other books' : 'One go only. Each leaf is 10 pages, so keep counting!' }),
    after(el, v, before, a) {
      app = a; view = v; const own = el.querySelector('.fl'); if (own !== root) { root = own; look = ''; tidy(); } if (live && (live.run !== v.run || v.sent)) live = null; else if (live && v.sub !== 'open') finish(null); // v.sent: the host stopped it for them
      kick(); push();
    },
  });
  // After a reload, a book that was open has kept flipping. Stops from older books are forgotten.
  function tidy() {
    const x = read(); if (!live && x.live && x.live.run === view.run && view.path && view.sub === 'open' && !(view.run in x.done)) { live = { run: view.run, at: x.live.at, start: performance.now() - (Date.now() - x.live.at), landed: 0 }; learn(); live.landed = beats.land.filter((t) => t <= performance.now() - live.start).length; } else if (!live) x.live = null;
    Object.keys(x.done).forEach((r) => { if (!view.known.includes(Number(r))) delete x.done[r]; }); write(x);
  }

  // This file handles its own button, because every millisecond counts. data-act is only there so that test robots can find it.
  const mine = (e) => { const b = e.target.closest && e.target.closest('.g-flip .act'); return b && root && root.contains(b) ? b : null; };
  function press(e) { if (!view) return; const m = mode(); if (m === 'ready') return open(); if (m !== 'open') return; const now = performance.now(); const ms = (e.timeStamp <= now && e.timeStamp > now - 250 ? e.timeStamp : now) - live.start; if (ms >= GUARD) finish(ms); }
  addEventListener('pointerdown', (e) => { const b = mine(e); if (!b) return; e.preventDefault(); e.stopPropagation(); if (!b.disabled) press(e); }, true);
  addEventListener('click', (e) => { const b = mine(e); if (!b) return; e.preventDefault(); e.stopPropagation(); if (e.detail === 0 && !b.disabled) press(e); }, true); // detail 0: a screen reader or keyboard
  addEventListener('touchstart', (e) => { if (mine(e)) e.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (live) live.start = performance.now() - (Date.now() - live.at); wait = 0; kick(); push(); }); // some phones stop their timer while asleep
  addEventListener('online', () => { wait = 0; push(); }); addEventListener('resize', kick);
  (function art() { const s = document.createElement('script'); s.src = '/games/flip/art.js'; s.onload = kick; s.onerror = () => { s.remove(); setTimeout(art, 1500); }; document.head.append(s); })();
  document.fonts.load('400 40px ' + FONT).then(kick, () => {});
})();
