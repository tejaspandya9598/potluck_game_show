(() => {
  // The start this phone was given, and the truest reading of the laptop's clock. A message can arrive late but never early, so the highest offset heard is the best one.
  let mark = null; let first = null; let view = null; let running = false; const clock = () => Date.now() + mark.off;
  const dial = (inner) => `<svg class="sdial" viewBox="-120 -150 240 272" aria-hidden="true"><rect x="-14" y="-146" width="28" height="30" fill="#cf8829"/><rect x="-27" y="-150" width="54" height="17" rx="4" fill="#cf8829"/><circle r="118" fill="#cf8829"/><circle r="101" fill="#f5f6f3"/>${Array.from({ length: 12 }, (_, i) => `<rect x="-3" y="-95" width="6" height="${i % 3 ? 11 : 18}" fill="#26303a" transform="rotate(${i * 30})"/>`).join('')}${inner}</svg>`;
  const covered = dial('<path d="M-119 -119H119V96Q99 116 79 96T40 96T0 96T-40 96T-79 96T-119 96Z" fill="#26303a"/><path d="M-119 -62H119M-119 -8H119M-119 46H119" stroke="#f5f6f3" stroke-width="9" opacity=".8"/><text y="40" text-anchor="middle" font-size="128" fill="#f2b843">?</text>');
  const open = dial('<g class="shand"><path d="M-4 15L-3 -80L0 -88L3 -80L4 15Z" fill="#c5452f"/></g><circle r="8" fill="#26303a"/><text class="snum" y="62" text-anchor="middle" font-size="48" fill="#26303a">0</text>');
  const secs = (cs) => (cs / 100).toFixed(2);
  const place = (n) => (n === 1 ? 'Closest' : n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') + ' closest');

  // Draws the stopwatch while it shows, then covers it, all by this phone's own clock.
  function run() {
    const el = document.querySelector('.body.g-stop .sopen'); if (!el || !mark) { running = false; return; } requestAnimationFrame(run); const t = (clock() - mark.start) / 1000; const num = el.querySelector('.snum'); const over = t >= mark.shown;
    const text = t < 0 ? String(Math.min(3, Math.ceil(-t))) : String(Math.floor(t)); if (num.textContent !== text) num.textContent = text; el.querySelector('.shand').style.transform = `rotate(${Math.max(0, t) * 6}deg)`; el.classList.toggle('ready', t < 0); el.classList.toggle('over', over);
  }
  // The moment the finger lands is what counts, so the time is written on the button before it is sent. If the message gets lost, the same time goes again.
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.body.g-stop [data-act="STOP"]'); if (!b || b.disabled) return; const own = mark && mark.run === view.run;
    if (!first || first.run !== view.run || first.i !== view.i) first = { run: view.run, i: view.i, ms: own ? Math.round(clock() - mark.start) : null }; const it = first; b.dataset.v = JSON.stringify(it.ms === null ? {} : { ms: it.ms }); let waits = 0; let sends = 0;
    const again = () => { const now = document.querySelector('.body.g-stop [data-act="STOP"]'); if (first !== it || view.step !== 'count' || view.mine || !now || waits > 24 || sends > 2) return; if (now.classList.contains('on') || now.classList.contains('busy')) { waits += 1; return void setTimeout(again, 400); } sends += 1; window.Phone.send('STOP', it.ms === null ? {} : { ms: it.ms }, now).then(() => setTimeout(again, 700)); }; setTimeout(again, 700);
  }, true);

  Phone.game('stop', {
    html(v, app) {
      view = v; const T = app.s.game.timer; if (T) T.hidden = true; // a time bar would give the time away
      if (v.start) { if (!mark || mark.run !== v.run || mark.start !== v.start) mark = { run: v.run, start: v.start, shown: v.shown, off: window.Net.offset }; } if (mark) mark.off = Math.max(mark.off, window.Net.offset);
      const goal = `<div class="sgoal"><small>Stop at</small><b>${v.target}</b><small>seconds</small></div>`; const small = `<div class="ssmall">Stop at <b>${v.target}</b> seconds</div>`;
      if (v.step === 'target') return { body: goal + Kit.say('Hide your watch. You get one tap.'), foot: v.rounds > 1 ? `Target ${v.round} of ${v.rounds}` : 'Get ready' };
      if (v.step === 'count' && v.sub === 'open') return { body: `${small}<div class="sopen" data-keep data-k="so${v.run}">${open}<div class="scov">${covered}</div></div>${Kit.buzzer('STOP', 'STOP', 'dead')}`, foot: `It hides after ${v.shown} seconds` };
      if (v.step === 'count') return { body: `${small}<div class="shid">${covered}</div>${Kit.buzzer('STOP', 'STOP', v.mine ? 'on' : 'live')}`, foot: v.mine ? 'Stopped! Keep a straight face' : 'Keep counting. You get one tap' };
      if (v.step === 'closed') return { body: `<div class="shid">${covered}</div>` + (v.mine ? Kit.big(v.all ? 'Everyone has stopped' : 'Time’s up') + Kit.say('Were you close? Watch the big screen.') : Kit.big('Time’s up!') + Kit.say('You didn’t stop, so you count as last this time.')), foot: 'Here comes the answer' };
      if (v.step === 'reveal') return { body: `<div class="shid">${covered}</div>` + Kit.look() + Kit.say('Farthest first, closest last.'), foot: `The target was ${v.target} seconds` };
      const m = v.me; const sign = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'); if (!m) return Kit.look();
      const gap = m.off === null ? 'You never stopped' : m.off === 0 ? 'Bang on. Are you a clock?' : `${secs(m.off)} seconds ${m.cs < v.target * 100 ? 'early' : 'late'}`;
      return { body: `${m.off === null ? '' : `<div class="smine"><small>You stopped at</small><b>${secs(m.cs)}</b></div>`}${Kit.head(gap)}<div class="spts ${m.points > 0 ? 'up' : m.points < 0 ? 'down' : ''}">${sign(m.points)}</div>${Kit.say(m.off === null ? 'That counts as last.' : (m.ties > 1 ? 'Tied: ' + place(m.place).toLowerCase() : place(m.place)) + ` of ${v.of}`)}`, foot: `Your team’s average: ${sign(v.team)}` };
    },
    after(el, v) { if (v.step === 'count' && v.sub === 'open' && !running) { running = true; run(); } },
  });
})();
