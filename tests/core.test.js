'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeStore } = require('../engine/store.js');
const { makeCore } = require('../engine/core.js');
const echo = require('./fixture-game.js');

const quiet = { ...echo, id: 'hush', name: 'Hush', silent: true };
const last = { ...echo, id: 'last', name: 'Last', size: 'finale' };
const content = Object.fromEntries(['echo', 'hush', 'last'].map((id) => [id, { items: ['yes', 'no'], demo: { items: ['yes'] } }]));
const core = makeCore({ games: { echo, hush: quiet, last }, order: ['echo', 'hush'], finale: 'last', content });

let T = 1_000_000;
function show(sizes = [2, 2, 3]) {
  T = 1_000_000; const s = makeStore(core, { seed: 7, now: T });
  s.do = (type, payload) => s.host(type, payload, undefined, T);
  s.door = (id) => s.show.doors.find((d) => d.game === id).n;
  s.teamPlayers = (t) => s.show.players.filter((p) => p.team === t).map((p) => p.id);
  s.scores = () => core.views.screen(s.show, T).teams.map((t) => t.score);
  s.answer = (id, value, at = T) => s.player(id, 'ANSWER', { value }, at);
  const names = Array.from({ length: sizes.reduce((a, b) => a + b) }, (_, i) => 'Player ' + (i + 1));
  s.do('SPLIT', { names, teams: sizes.length, shuffle: false });
  let k = 0; sizes.forEach((n, t) => { for (let i = 0; i < n; i++, k++) s.do('PLAYER_MOVE', { player: s.show.players[k].id, team: t + 1 }); });
  s.do('START'); return s;
}
const toPlay = (s, id = 'echo') => { s.do('OPEN_DOOR', { n: s.door(id) }); while (s.show.game.stage !== 'play') s.do(s.show.game.stage === 'demo' ? 'NEXT' : 'NEXT'); return s; };
const stages = (s, id) => { const seen = []; s.do('OPEN_DOOR', { n: s.door(id) }); while (s.show.game) { if (seen.at(-1) !== s.show.game.stage) seen.push(s.show.game.stage); s.do('NEXT'); } return seen; };

test('every game goes through the same stages, seating only when silent', () => {
  assert.deepEqual(stages(show(), 'echo'), ['door', 'explain', 'demoIntro', 'demo', 'demoEnd', 'ready', 'play', 'results']);
  assert.deepEqual(stages(show(), 'hush'), ['door', 'explain', 'seating', 'demoIntro', 'demo', 'demoEnd', 'ready', 'play', 'results']);
});

test('the host can skip straight past the explainer and demo', () => {
  const s = show(); s.do('OPEN_DOOR', { n: s.door('echo') }); s.do('NEXT'); s.do('SKIP'); assert.equal(s.show.game.stage, 'demoIntro');
  s.do('NEXT'); assert.equal(s.show.game.stage, 'demo'); s.do('SKIP'); assert.equal(s.show.game.stage, 'ready');
});

test('demo points show but never count', () => {
  const s = show(); s.do('OPEN_DOOR', { n: s.door('echo') }); while (s.show.game.stage !== 'demo') s.do('NEXT');
  s.teamPlayers(1).forEach((p) => s.answer(p, 'yes')); s.do('NEXT'); s.do('NEXT');
  assert.equal(s.show.game.stage, 'demoEnd'); assert.equal(core.views.screen(s.show, T).game.demoScore[1], 50);
  assert.deepEqual(s.scores(), [1000, 1000, 1000]); assert.equal(s.show.ledger.length, 0);
});

test('uneven teams get their average', () => {
  const s = toPlay(show()); const [a, b] = [s.teamPlayers(1), s.teamPlayers(3)];
  s.answer(a[0], 'yes'); s.answer(a[1], 'no'); b.forEach((p) => s.answer(p, 'yes')); s.do('NEXT');
  assert.deepEqual(s.scores(), [1025, 1000, 1050]);
});

test('a double-tapped Next moves once', () => {
  const s = toPlay(show()); const rev = s.hostRev; s.host('NEXT', {}, rev, T);
  assert.throws(() => s.host('NEXT', {}, rev, T), (e) => e.code === 'stale'); assert.equal(s.show.game.g.step, 'reveal');
});

test('a phone answering does not make the host’s Next stale', () => {
  const s = toPlay(show()); const rev = s.hostRev; s.answer(s.teamPlayers(1)[0], 'yes'); s.host('NEXT', {}, rev, T); assert.equal(s.show.game.g.step, 'reveal');
});

test('Undo brings back points, answers, stage and the clock', () => {
  const s = toPlay(show()); const p = s.teamPlayers(1)[0]; T += 4000; s.answer(p, 'yes'); s.do('NEXT'); assert.deepEqual(s.scores(), [1025, 1000, 1000]);
  T += 60_000; s.undo(undefined, T);
  assert.deepEqual(s.scores(), [1000, 1000, 1000]); assert.equal(s.show.game.g.step, 'ask'); assert.equal(s.show.game.g.answers[p], 'yes');
  assert.equal(s.show.game.timer.endsAt - T, 6000); assert.equal(s.tick(T), false, 'an old clock must not fire');
});

test('the clock ends a question by itself, once', () => {
  const s = toPlay(show()); assert.equal(s.tick(T + 10_400), false); assert.equal(s.tick(T + 10_401), true); assert.equal(s.show.game.g.step, 'reveal'); assert.equal(s.tick(T + 20_000), false);
});

test('an answer counts up to 400 ms late, and never after that', () => {
  const s = toPlay(show()); const [a, b] = s.teamPlayers(1); s.answer(a, 'yes', T + 10_400);
  assert.throws(() => s.answer(b, 'yes', T + 10_401), /Too late/); assert.equal(s.show.game.g.step, 'reveal'); assert.deepEqual(s.scores(), [1025, 1000, 1000]);
});

test('an answer is counted once', () => { const s = toPlay(show()); const p = s.teamPlayers(1)[0]; s.answer(p, 'yes'); assert.throws(() => s.answer(p, 'no'), /Already/); });

test('pausing stops the clock and refuses answers, resuming keeps the time left', () => {
  const s = toPlay(show()); T += 3000; s.do('PAUSE'); assert.equal(s.tick(T + 99_000), false); assert.throws(() => s.answer(s.teamPlayers(1)[0], 'yes'), /Paused/);
  T += 50_000; s.do('RESUME'); assert.equal(s.show.game.timer.endsAt - T, 7000); s.do('ADD_TIME', { seconds: 10 }); assert.equal(s.show.game.timer.endsAt - T, 17_000);
});

test('odd text is cleaned, limited or politely refused', () => {
  const s = toPlay(show([2, 2, 3])); const [a, b] = s.teamPlayers(1); const [c, d] = s.teamPlayers(2);
  assert.throws(() => s.answer(a, '   '), /Type something/); assert.throws(() => s.answer(a, null), /Type something/);
  s.answer(a, 'x'.repeat(500)); assert.equal(s.show.game.g.answers[a].length, 20);
  s.answer(b, ' <b>hi</b>\n\u202e '); assert.equal(s.show.game.g.answers[b], '<b>hi</b>');
  s.answer(c, '🎄'.repeat(30)); assert.equal([...s.show.game.g.answers[c]].length, 20); assert.throws(() => s.answer(d, { a: 1 }), /Type something/);
});

test('players can move, join and leave between games, and scores stay with the team', () => {
  const s = toPlay(show()); const p = s.teamPlayers(3)[0]; s.teamPlayers(1).forEach((x) => s.answer(x, 'yes'));
  assert.throws(() => s.do('PLAYER_MOVE', { player: p, team: 1 }), /between games/);
  s.do('PLAYER_ADD', { name: 'Late', team: 2, drinks: true }); const late = s.show.players.at(-1).id;
  assert.throws(() => s.answer(late, 'yes'), /next game/); assert.equal(core.views.player(s.show, late, T).waiting, true);
  while (s.show.game) s.do('NEXT');
  s.do('PLAYER_MOVE', { player: p, team: 1 }); assert.deepEqual(s.scores(), [1050, 1000, 1000]);
  toPlay(s, 'hush'); s.answer(late, 'yes'); assert.equal(s.show.game.g.answers[late], 'yes'); assert.equal(s.show.seating.length, 8);
});

test('names are unique, limited and never empty', () => {
  const s = show(); assert.throws(() => s.do('PLAYER_ADD', { name: ' player 1 ', drinks: true }), /already/); assert.throws(() => s.do('PLAYER_ADD', { name: ' ', drinks: true }), /name/);
  for (let i = 0; i < 11; i++) s.do('PLAYER_ADD', { name: 'N' + i, drinks: true }); assert.throws(() => s.do('PLAYER_ADD', { name: 'One too many', drinks: true }), /18/);
});

test('a team of one cannot start a game', () => { const s = show(); s.do('PLAYER_REMOVE', { player: s.teamPlayers(1)[0] }); assert.throws(() => s.do('OPEN_DOOR', { n: 1 }), /at least 2/); });

test('house-rule penalties depend on team size and stamp the screen', () => {
  const s = show([2, 3, 4]); [1, 2, 3].forEach((t) => s.do('SLIP', { player: s.teamPlayers(t)[0], kind: 'name' }));
  assert.deepEqual(s.scores(), [975, 985, 985]); assert.equal(core.views.screen(s.show, T).stamp.delta, -15); s.undo(undefined, T); assert.deepEqual(s.scores(), [975, 985, 1000]);
});

test('last place picks the next door, and the finale waits for the host', () => {
  const s = show(); s.do('POINTS', { team: 2, delta: -50, reason: 'Test' }); const v = core.views.screen(s.show, T);
  assert.equal(v.picker, 2); assert.ok(v.doors.every((d) => !('game' in d)), 'the street never says what is behind a shut door');
  assert.equal(v.finale.state, 'shut'); s.do('OPEN_FINALE'); assert.equal(s.show.game.id, 'last');
});

test('a finished door shows its game and who did best, and stays finished', () => {
  const s = toPlay(show()); s.teamPlayers(2).forEach((p) => s.answer(p, 'yes')); while (s.show.game) s.do('NEXT');
  const d = core.views.screen(s.show, T).doors.find((x) => x.state === 'done'); assert.equal(d.name, 'Echo'); assert.deepEqual(d.best, [2]);
  assert.throws(() => s.do('OPEN_DOOR', { n: d.n }), /already been played/);
});

test('leaving a game early removes its points and shuts the door again', () => {
  const s = toPlay(show()); s.teamPlayers(2).forEach((p) => s.answer(p, 'yes')); s.do('NEXT'); s.do('POINTS', { team: 1, delta: 100, reason: 'Bonus' }); s.do('LEAVE_GAME');
  assert.deepEqual(s.scores(), [1100, 1000, 1000]); assert.equal(s.show.game, null); assert.equal(s.show.doors.every((d) => d.state === 'shut'), true);
});

test('the podium counts up from last place', () => {
  const s = show(); s.do('POINTS', { team: 3, delta: 200, reason: 'x' }); s.do('POINTS', { team: 1, delta: 100, reason: 'x' }); s.do('PODIUM');
  const seen = () => core.views.screen(s.show, T).podium.shown.map((x) => x.team); assert.deepEqual(seen(), []); s.do('NEXT'); s.do('NEXT'); s.do('NEXT'); assert.deepEqual(seen(), [2, 1, 3]);
});

test('actions never change the state they were given, even when refused', () => {
  const s = toPlay(show()); const before = JSON.stringify(s.show); const old = s.show; assert.throws(() => s.do('NONSENSE')); assert.equal(JSON.stringify(s.show), before); s.do('NEXT'); assert.equal(JSON.stringify(old), before);
});
