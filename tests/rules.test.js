'use strict';
// House rules that every game shares: rounds, people who don't drink, people who step away, and playing a game again.
const test = require('node:test'); const assert = require('node:assert/strict'); const { makeCore } = require('../engine/core.js'); const { makeStore } = require('../engine/store.js'); const fair = require('../engine/fair.js'); const echo = require('./fixture-game.js');
const core = makeCore({ games: { echo, last: { ...echo, id: 'last', size: 'finale' } }, order: ['echo'], finale: 'last', content: { echo: { items: ['yes', 'no'], pile: ['a', 'b', 'c'] }, last: { items: ['yes'] } } }); const T = 1_000_000;
const guests = (n, dry = 2) => Array.from({ length: n }, (_, i) => ({ name: 'P' + (i + 1), drinks: i >= dry }));
function setup(n = 7, teams = 3, dry = 2, seed = 7) { const s = makeStore(core, { seed }); s.do = (type, p) => s.host(type, p, undefined, T); s.do('SPLIT', { names: guests(n, dry), teams }); s.of = (t) => s.show.players.filter((p) => p.team === t); return s; }
const play = (s) => { s.do('START'); s.do('OPEN_DOOR', { n: 1 }); while (s.show.game.stage !== 'play') s.do('NEXT'); return s; }; const rounds = (s) => core.views.host(s.show, T).game.rounds;

test('people who don’t drink are always split up, one of them in the biggest team', () => {
  for (let seed = 1; seed < 60; seed++) { const s = setup(7, 3, 2, seed); const dry = s.show.players.filter((p) => p.noVodka); assert.equal(dry.length, 2); assert.notEqual(dry[0].team, dry[1].team); const big = [1, 2, 3].find((t) => s.of(t).length === 3); assert.ok(dry.some((p) => p.team === big)); assert.deepEqual([1, 2, 3].map((t) => s.of(t).length).sort(), [2, 2, 3]); }
  const orders = new Set(Array.from({ length: 12 }, (_, i) => setup(7, 3, 2, i + 1).show.players.map((p) => p.name).join())); assert.ok(orders.size > 6, 'the draw is random');
});
test('no move, new player or change can put two of them together', () => {
  const s = setup(); const [a, b] = s.show.players.filter((p) => p.noVodka); assert.throws(() => s.do('PLAYER_MOVE', { player: a.id, team: b.team }), /can’t share a team/); const mate = s.of(a.team).find((p) => !p.noVodka); assert.throws(() => s.do('PLAYER_VODKA', { player: mate.id, no: true }), /can’t share/);
  assert.throws(() => s.do('PLAYER_ADD', { name: 'New', team: a.team, drinks: false }), /can’t share/); assert.throws(() => s.do('PLAYER_ADD', { name: 'New' }), /drink/); s.do('PLAYER_ADD', { name: 'New', drinks: false }); const c = s.show.players.at(-1); assert.ok(![a.team, b.team].includes(c.team)); s.do('PLAYER_MOVE', { player: mate.id, team: b.team });
});
test('with more of them than teams they are spread evenly', () => { const g = fair.spreadOut(['a', 'b', 'c', 'd'], ['e', 'f', 'g'], 3); assert.deepEqual(g.map((t) => t.length), [3, 2, 2]); assert.deepEqual(g.map((t) => t.filter((x) => 'abcd'.includes(x)).length).sort(), [1, 1, 2]); });

test('rounds can be set before a game and changed while it runs, but not below the round being played', () => {
  const s = setup(); s.do('START'); s.do('OPEN_DOOR', { n: 1 }); assert.deepEqual(rounds(s), { now: 0, total: 2, min: 1, max: 9, unit: 'question', over: false }); s.do('ROUNDS', { to: 3 }); while (s.show.game.stage !== 'play') s.do('NEXT'); assert.equal(rounds(s).total, 3);
  s.do('NEXT'); s.do('NEXT'); assert.equal(rounds(s).now, 2); assert.throws(() => s.do('ROUNDS', { to: 1 }), /already/); assert.throws(() => s.do('ROUNDS', { to: 5 }), /questions/); s.do('ROUNDS', { to: 2 }); s.do('NEXT'); s.do('NEXT'); assert.equal(s.show.game.stage, 'results');
});
test('one more round carries on from the results, and its points are added', () => {
  const s = play(setup()); const all = () => s.show.players.forEach((p) => s.player(p.id, 'ANSWER', { value: 'yes' }, T)); all(); s.do('NEXT'); s.do('NEXT'); s.do('NEXT'); s.do('NEXT'); assert.equal(s.show.game.stage, 'results'); const before = core.views.screen(s.show, T).teams.map((t) => t.score); assert.throws(() => s.do('ROUNDS', { to: 3 }), /One more round/);
  s.do('MORE'); assert.equal(s.show.game.stage, 'play'); assert.equal(rounds(s).now, 3); all(); s.do('NEXT'); s.do('NEXT'); assert.equal(s.show.game.stage, 'results'); assert.deepEqual(core.views.screen(s.show, T).teams.map((t) => t.score), before.map((n) => n + 50)); s.do('MORE'); s.do('NEXT'); s.do('NEXT'); assert.throws(() => s.do('MORE'), /questions/); s.undo(undefined, T);
});
test('a finished game can be played again, and leaving the second go keeps the first', () => {
  const s = play(setup()); s.show.players.forEach((p) => s.player(p.id, 'ANSWER', { value: 'yes' }, T)); while (s.show.game) s.do('NEXT'); const first = core.views.screen(s.show, T).teams.map((t) => t.score); assert.throws(() => s.do('OPEN_DOOR', { n: 1 }), /already/); s.do('OPEN_DOOR', { n: 1, again: true }); assert.equal(s.show.game.stage, 'ready'); s.do('NEXT'); s.show.players.forEach((p) => s.player(p.id, 'ANSWER', { value: 'yes' }, T)); s.do('NEXT');
  while (s.show.game.stage !== 'results') s.do('NEXT'); assert.deepEqual(Object.values(core.views.screen(s.show, T).game.gained), [50, 50, 50]); s.do('LEAVE_GAME'); assert.deepEqual(core.views.screen(s.show, T).teams.map((t) => t.score), first);
});
test('someone who is away is left out of their team’s average', () => {
  const s = play(setup()); const [a, b] = s.of(1); s.do('PLAYER_AWAY', { player: a.id, away: true }); s.of(1).filter((p) => p.id !== a.id).forEach((p) => s.player(p.id, 'ANSWER', { value: 'yes' }, T)); s.do('NEXT'); assert.equal(core.views.screen(s.show, T).teams[0].score, 1050); assert.ok(b);
  s.of(1).slice(1, -1).forEach((p) => s.do('PLAYER_AWAY', { player: p.id, away: true })); assert.throws(() => s.do('PLAYER_AWAY', { player: s.of(1).at(-1).id, away: true }), /has to stay/);
});
test('the host’s name costs a player once per game, talking costs every time, a shown role costs 50', () => {
  const s = play(setup()); const p = s.of(2)[0].id; s.do('SLIP', { player: p, kind: 'name' }); assert.throws(() => s.do('SLIP', { player: p, kind: 'name' }), /already/); s.do('SLIP', { player: p, kind: 'talk' }); s.do('SLIP', { player: p, kind: 'talk' }); const n = s.show.ledger.length; s.do('SLIP', { player: p, kind: 'role' }); assert.equal(s.show.ledger.at(-1).delta, -50); assert.equal(n, 3); while (s.show.game) s.do('NEXT'); s.do('SLIP', { player: p, kind: 'name' });
});
test('questions don’t come up twice until they run out', () => {
  let got = []; const peek = { ...echo, id: 'echo', init(ctx) { got.push(ctx.content.pile[ctx.deal('pile')], ctx.content.pile[ctx.deal('pile')]); return echo.init.call(echo, ctx); } }; const c = makeCore({ games: { echo: peek, last: echo }, order: ['echo'], finale: 'last', content: { echo: { items: ['yes'], pile: ['a', 'b', 'c'] }, last: {} } }); const s = makeStore(c, { seed: 3 }); const go = (t, p) => s.host(t, p, undefined, T); go('SPLIT', { names: guests(4), teams: 2 }); go('START'); go('OPEN_DOOR', { n: 1 }); while (s.show.game.stage !== 'ready') go('NEXT'); got = []; go('NEXT'); while (s.show.game) go('NEXT'); go('OPEN_DOOR', { n: 1, again: true }); go('NEXT'); assert.equal(new Set(got.slice(0, 3)).size, 3); assert.equal(got.length, 4);
});
test('a host tap made just as a phone moved the game on is refused, not a skipped step', () => {
  const quick = { ...echo, player(ctx, g, id, type, p) { echo.player.call(this, ctx, g, id, type, p); if (ctx.active.every((x) => x.id in g.answers)) this.reveal(ctx, g); } }; const c = makeCore({ games: { echo: quick, last: echo }, order: ['echo'], finale: 'last', content: { echo: { items: ['yes', 'no'] }, last: {} } }); const s = makeStore(c, { seed: 3 }); const go = (t, p, r) => s.host(t, p, r, T); go('SPLIT', { names: guests(4), teams: 2 }); go('START'); go('OPEN_DOOR', { n: 1 }); while (s.show.game.stage !== 'play') go('NEXT');
  const seen = s.hostRev; const all = s.show.players.map((p) => p.id); all.slice(0, 3).forEach((id) => s.player(id, 'ANSWER', { value: 'yes' }, T)); assert.equal(s.hostRev, seen, 'ordinary answers don’t get in the host’s way'); s.player(all[3], 'ANSWER', { value: 'yes' }, T); assert.equal(s.show.game.g.step, 'reveal'); assert.throws(() => go('NEXT', {}, seen), /just changed/); assert.equal(s.show.game.g.step, 'reveal');
});
