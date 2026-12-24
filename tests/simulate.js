'use strict';
/* Robots play whole games: node tests/simulate.js [game ...]   Checks every step for crashes, dead ends, leaks and wrong sums. */
const { open, ROOT } = require('./helpers.js'); const { loadGames } = require('../engine/games.js'); const assert = require('node:assert/strict');
const LINEUPS = [[2, 2, 3], [2, 2, 2, 2], [3, 3, 3], [3, 3, 3, 4], [4, 3], [3, 3, 3, 3, 3, 3]]; const all = loadGames(ROOT); const want = process.argv.slice(2).filter((x) => !x.startsWith('-')); const ids = want.length ? want : [...all.order, all.finale].filter((id) => all.games[id]); const RUNS = Number((process.argv.find((x) => x.startsWith('--runs=')) || '--runs=6').slice(7));
if (all.problems.length) { console.error(all.problems); process.exit(1); }
function freeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; }
let bad = 0;
for (const id of ids) {
  const mod = all.games[id]; let steps = 0; const seen = new Set(); const totals = [];
  for (const sizes of LINEUPS) for (let run = 0; run < RUNS; run++) {
    let x = 97 * (run + 1) + sizes.length; const rnd = () => { x = (x * 48271) % 2147483647; return x / 2147483647; }; let s = null; let last = '';
    try {
      s = open(id, sizes, null, { seed: 31 * run + sizes.length, stage: 'demo' }); let n = 0;
      const check = () => {
        const show = freeze(s.show); const G = show.game; assert.equal(JSON.stringify(JSON.parse(JSON.stringify(show))), JSON.stringify(show), 'state must be plain JSON'); const scr = s.core.views.screen(show, s.now); s.core.views.host(show, s.now); const views = [['screen', scr], ...show.players.map((p) => [p.name, s.core.views.player(show, p.id, s.now)])];
        scr.teams.forEach((t) => { const sum = 1000 + show.ledger.filter((e) => e.team === t.id).reduce((a, e) => a + e.delta, 0); assert.equal(t.score, sum); assert.equal(sum % 5, 0); });
        if (G && G.g && mod.secrets) { const hidden = mod.secrets(ctxOf(s), G.g); views.forEach(([who, v]) => { const text = JSON.stringify(v.game.view); (Array.isArray(hidden) ? hidden : []).forEach((h) => { const item = typeof h === 'object' ? h : { text: h }; if (item.except && item.except.includes(who === 'screen' ? 'screen' : show.players.find((p) => p.name === who).id)) return; assert.ok(!text.toLowerCase().includes(String(item.text).toLowerCase()), `${who} can see "${item.text}" at ${G.g.step}`); }); }); }
        if (G) seen.add(G.stage + (G.g ? ':' + G.g.step : ''));
      };
      while (s.show.game && s.show.game.stage !== 'results') {
        if (++n > 4000) throw new Error('never ends'); steps += 1; const G = s.show.game; last = G.stage + ':' + (G.g ? G.g.step : ''); const live = G.stage === 'demo' || G.stage === 'play'; const r = rnd();
        try {
          if (live && r < 0.62) { const p = s.show.players[Math.floor(rnd() * s.show.players.length)]; const b = s.core.bot(s.show, p.id, s.now); if (b) { last += ' ' + b.type; s.play(p.id, b.type, b.payload || {}); } }
          else if (live && r < 0.7) s.wait(rnd() < 0.5 ? 3 : 45); else if (r < 0.73 && s.store.canUndo && n > 12 && rnd() < 0.5) s.undo(); else if (live && r < 0.8) { const h = mod.hostBot ? s.core.hostBot(s.show, s.now) : null; const a = h || { type: 'NEXT' }; last += ' host ' + a.type; s.do(a.type, a.payload || {}); }
          else if (live && r < 0.81) s.play(s.show.players[0].id, 'NONSENSE', { value: '<b>' }); else if (!live || r > 0.93) s.do('NEXT');
        } catch (e) { if (e.constructor.name !== 'Refusal' && e.code !== 'stale' && e.code !== 'empty') throw e; }
        check();
      }
      totals.push(...Object.values(s.gained));
    } catch (e) { bad += 1; console.log(`FAIL ${id} teams ${sizes.join('/')} run ${run} at ${last}\n  ${String(e.stack).split('\n').slice(0, 4).join('\n  ')}`); if (bad > 6) process.exit(1); }
  }
  totals.sort((a, b) => a - b); console.log(`${id}: ${steps} steps, points per team ${totals[0]} to ${totals.at(-1)}, middle ${totals[totals.length >> 1]}. Steps seen: ${[...seen].join(', ')}`);
}
function ctxOf(s) { return s.core.contextFor(s.show, s.now); }
console.log(bad ? bad + ' failures' : 'All simulated games finished cleanly.'); process.exit(bad ? 1 : 0);
