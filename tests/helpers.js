'use strict';
/* Opens a real game in a real show, ready to play, for testing its rules.
 *   const s = playing('jeopardy', [2, 2, 3]);
 *   s.do(type, payload)  a host button     s.play(playerId, type, payload)  a phone     s.wait(seconds)  let time pass
 *   s.g  game state   s.screen  s.host  s.phone(id)  views   s.team(n)  player ids   s.gained  points from this game */
const path = require('path'); const { makeCore } = require('../engine/core.js'); const { makeStore } = require('../engine/store.js'); const { loadGames } = require('../engine/games.js');
const ROOT = path.join(__dirname, '..');
function open(id, sizes = [2, 2, 3], before, { seed = 7, stage = 'play' } = {}) {
  const loaded = loadGames(ROOT, [id]); if (!loaded.games[id]) throw new Error(loaded.problems.join() || id + ' is not installed'); const core = makeCore(loaded); let now = 1_700_000_000_000; const store = makeStore(core, { seed });
  const s = { core, store, get show() { return store.show; }, get g() { return store.show.game && store.show.game.g; }, get now() { return now; }, do: (type, p) => { now += 50; store.host(type, p, undefined, now); return s; }, play: (pid, type, p = {}) => { now += 20; store.player(pid, type, p, now); return s; }, undo: () => { now += 50; store.undo(undefined, now); return s; },
    wait: (secs) => { now += secs * 1000; for (let i = 0; i < 50 && store.tick(now); i++); return s; }, team: (n) => store.show.players.filter((p) => p.team === n).map((p) => p.id), get players() { return store.show.players.map((p) => p.id); }, get screen() { return core.views.screen(store.show, now).game.view; }, get host() { return core.views.host(store.show, now).game.host; }, phone: (pid) => core.views.player(store.show, pid, now).game.view,
    get gained() { const o = {}; store.show.teams.forEach((t) => { o[t.id] = 0; }); store.show.ledger.filter((e) => e.game === id).forEach((e) => { o[e.team] += e.delta; }); return o; } };
  s.do('SPLIT', { names: Array.from({ length: sizes.reduce((a, b) => a + b) }, (_, i) => 'Player' + (i + 1)), teams: sizes.length, shuffle: false }); let k = 0; const ids = s.players; sizes.forEach((n, t) => { for (let i = 0; i < n; i++) s.do('PLAYER_MOVE', { player: ids[k++], team: t + 1 }); }); s.do('START'); if (before) before(s);
  if (id === loaded.finale) s.do('OPEN_FINALE'); else s.do('OPEN_DOOR', { n: 1 }); for (let i = 0; i < 40 && store.show.game.stage !== stage; i++) s.do(['demo', 'demoIntro'].includes(store.show.game.stage) && stage !== 'demo' ? 'SKIP' : 'NEXT'); return s;
}
module.exports = { playing: open, open, ROOT };
