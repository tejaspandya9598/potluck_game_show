(() => {
  const ms = (v) => Net.now() - v.at; const FONT = '"Londrina Solid"'; const OPENING = 650;
  // The library from the film, seen through the hole in the paper frame.
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / Math.pow(Math.abs(Math.cos(t)) ** 5 + Math.abs(Math.sin(t)) ** 5, 0.2); const q = 0.9 * sq * (1 + 0.012 * Math.cos(t * 34)); d += (i ? 'L' : 'M') + (800 + 760 * q * Math.cos(t)).toFixed(1) + ' ' + (408 + 372 * q * Math.sin(t)).toFixed(1); } return d + 'Z'; })();
  const library = (dim) => `<svg class="fl-set" data-k="set${dim}" data-keep viewBox="0 0 1600 900"><clipPath id="flhole${dim}"><path d="${hole}"/></clipPath><g clip-path="url(#flhole${dim})">${Film.films.flip.set({})}<rect width="1600" height="900" fill="#14202f" opacity="${dim}"/><path d="${hole}" transform="translate(4 8)" fill="none" stroke="#060c14" stroke-opacity=".42" stroke-width="46"/></g></svg>`;

  // ---------- while everybody flips ----------
  // The big book has a rhythm of its own, made up here. It knows nothing about the real one, so it can't give anything away.
  let tv = null; let loop = 0;
  function flip(el, v) {
    if (!tv || tv.run !== v.run) tv = { run: v.run, t0: performance.now() + 1300, next: 0, leaves: [], mood: Math.random() * 6, shut: 0 }; const canvas = el.querySelector('.fl-big'); cancelAnimationFrame(loop); if (!canvas) return; if (v.sub === 'closing' && !tv.shut) tv.shut = performance.now(); if (v.sub !== 'closing') tv.shut = 0;
    (function step(now = performance.now()) {
      if (!canvas.isConnected) return; const t = now - tv.t0; if (t > 700 && t > tv.next && !tv.shut) { tv.mood += 0.25 + Math.random() * 0.5; const gap = 170 + 240 * (1 + Math.sin(tv.mood)) * (0.7 + Math.random() * 0.6); tv.leaves.push({ at: now, dur: Math.max(330, Math.min(640, gap * 1.3)) }); tv.next = t + gap; }
      tv.leaves = tv.leaves.filter((l) => now - l.at < l.dur); const open = tv.shut ? 1 - FlipArt.ease((now - tv.shut) / 420) : FlipArt.ease(t / 700);
      FlipArt.paint(canvas, { color: v.color, title: v.title, font: FONT, open, leaves: tv.shut ? [] : tv.leaves.map((l) => FlipArt.ease((now - l.at) / l.dur)), lost: Math.max(0, Math.min(1, (t - 900) / 400)) }); loop = requestAnimationFrame(step);
    })();
  }
  const flipping = (v, app) => { const all = app.teams.flatMap((t) => t.players.filter((p) => v.all.includes(p.id)).map((p) => ({ ...p, color: t.color, on: v.in.includes(p.id) })));
    return library(0.12) + `<canvas class="fl-big" data-k="b${v.run}" data-keep></canvas><div class="fl-ask" data-k="a${v.run}"><div class="fl-card"><span>Book ${v.round} of ${v.rounds}</span><h2 data-fit>${app.esc(v.title)}</h2><div class="fl-goal">Stop on page<b>${v.target}</b></div><p>${v.sub === 'closing' ? 'Time’s up! Books shut.' : 'Open the book on your phone. One go only!'}</p></div>${all.length > 9 ? `<div class="fl-count">${v.in.length} of ${all.length} have stopped</div>` : UI.people(all)}</div>`; };

  // ---------- the reveal ----------
  // How much of the show was over when this page first drew it, so that a reload doesn't start it again.
  let seen = { at: 0, ms: 0, heard: 0 }; const lag = (v) => { if (seen.at !== v.at || !document.querySelector(`.gm.g-flip [data-k="r${v.run}"]`)) seen = { at: v.at, ms: Math.max(0, ms(v)), heard: Math.max(0, ms(v)) }; return seen.ms; };
  const off = (r) => (r.shut ? 'Fell shut' : r.off === 0 ? 'Spot on!' : Math.abs(r.off) + (r.off > 0 ? ' over' : ' short')); const pages = (n) => n.toLocaleString('en-US') + (n === 1 ? ' page' : ' pages');
  function reveal(v, app) {
    const gone = lag(v); const when = (t) => `--t:${((t - gone) / 1000).toFixed(2)}s`; const rows = v.rows.map((r, i) => ({ ...r, i })).sort((a, b) => a.team - b.team || app.team(a.team).players.findIndex((p) => p.id === a.id) - app.team(a.team).players.findIndex((p) => p.id === b.id)); const n = rows.length; const lines = n <= 4 ? 1 : n <= 10 ? 2 : 3; const per = Math.ceil(n / lines);
    const h = [330, 212, 134][lines - 1]; const w = Math.min(1408 / per - 16, (h * 540) / 420); const cell = Math.min(1408 / per - 16, Math.max(w, 330));
    return library(0.42) + `<div class="fl-top"><h2>Page ${v.target}</h2><span>${app.esc(v.title)}</span></div>
      <div class="fl-grid n${lines}" style="--w:${w.toFixed(0)}px;--h:${(w * 420 / 540).toFixed(0)}px;--cell:${cell.toFixed(0)}px;--all:${(per * (cell + 16)).toFixed(0)}px">${rows.map((r) => { const p = app.player(r.id); const t = v.show.turns[r.turn]; return `<div class="fl-one t-${p.team.color} ${r.best ? 'best' : ''}" data-k="g${r.id}" style="${when(t + 760)}"><canvas data-keep data-i="${r.i}"></canvas>${r.best ? `<i class="fl-star">Closest!</i>` : ''}<div class="fl-tag"><span data-fit>${app.esc(p.name)}</span><b data-loose>?</b><b class="is ${r.shut ? 'none' : ''}" data-fit>${off(r)}</b></div></div>`; }).join('')}</div>
      <div class="fl-avg n${v.table.length}" style="${when(v.show.end - 200)}"><span>${v.round < v.rounds ? 'Average miss so far' : 'Final average miss'}</span>${v.table.map((r) => `<div class="t-${app.team(r.team).color} ${r.miss === v.table[0].miss ? 'top' : ''}" data-k="a${r.team}"><em data-fit>${app.esc(app.team(r.team).name)}</em><b data-fit>${pages(r.miss)}</b></div>`).join('')}</div>`;
  }
  // Opens each book at its page when its turn comes.
  function books(el, v, app) {
    cancelAnimationFrame(loop); const all = [...el.querySelectorAll('.fl-one canvas')].map((canvas) => { const r = v.rows[canvas.dataset.i]; return { canvas, r, at: v.show.turns[r.turn], color: Film.TEAM[app.team(r.team).color], done: -1 }; }); if (!all.length) return;
    const last = v.show.turns.at(-1); const cues = [...v.show.turns.flatMap((t, k) => (k < v.show.turns.length - 1 ? [[t, 'whoosh'], [t + 760, 'lock']] : [[t, 'whoosh'], [t + 760, v.rows.some((r) => r.best) ? 'right' : 'wrong']])), ...(v.show.turns.length > 1 ? [[last - 1250, 'drum']] : [])];
    (function step() {
      if (!all[0].canvas.isConnected) return; const now = ms(v); cues.forEach(([at, name]) => { if (at > seen.heard && at <= now) Sfx.play(name); }); seen.heard = Math.max(seen.heard, now);
      all.forEach((b) => { const t = now - b.at; const state = t < 0 ? 0 : t < 1100 ? t : 1100; if (b.done === state && b.w === b.canvas.clientWidth) return; b.done = state; b.w = b.canvas.clientWidth; FlipArt.paint(b.canvas, { color: b.color, title: v.title, font: FONT, open: FlipArt.ease(t / OPENING), leaves: [0, 1, 2].map((k) => FlipArt.ease((t - 220 - k * 120) / 420)).filter((u) => u > 0 && u < 1), read: b.r.page / v.pages, number: t > 720 ? b.r.page : '', big: true }); });
      if (now < v.show.end + 1200) loop = requestAnimationFrame(step);
    })();
  }
  Screen.game('flip', {
    html(v, app) { if (v.sub === 'closing' && app.game.timer) app.game.timer.hidden = true; return v.step === 'flip' ? flipping(v, app) : `<div class="fl-show" data-k="r${v.run}">${reveal(v, app)}</div>`; },
    after(el, v, before, app) { if (v.step === 'flip') flip(el, v); else books(el, v, app); },
  });
  document.fonts.load('900 40px ' + FONT).catch(() => {});
})();
