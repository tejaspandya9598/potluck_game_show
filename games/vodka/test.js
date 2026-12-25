'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm'); const { playing } = require('../../tests/helpers.js');
const teamOf = (s, id) => s.show.players.find((p) => p.id === id).team; const count = (s, t) => s.g.glasses.filter((d) => teamOf(s, d) === t).length;
const to = (s, step) => { for (let i = 0; i < 80 && s.g.step !== step; i++) s.do('NEXT'); assert.equal(s.g.step, step); return s; }; const over = (s) => s.show.game.stage === 'results';
const voters = (s) => s.players.filter((p) => !s.g.glasses.includes(p) && !s.show.players.find((x) => x.id === p).away);
const dry = (...who) => (x) => who.forEach((i) => x.do('PLAYER_VODKA', { player: x.players[i], no: true })); const set = (key, value) => (x) => x.do('GAME_SETTING', { game: 'vodka', key, value });
const table = (s, drinkers, vodka) => { s.g.glasses = drinkers; s.g.vodka = vodka; return s; }; // seats people exactly, in glass order
const away = (s, id, yes = true) => s.do('PLAYER_AWAY', { player: id, away: yes });
// Plays every round and lists who drank in each.
const rota = (s) => { const out = []; while (!over(s)) { out.push(s.g.glasses.slice()); to(s, 'points'); s.do('NEXT'); } return out; };

test('rounds and glasses for every line-up in the design', () => {
  [[[2, 2, 3], [4, 3]], [[2, 2, 2, 2], [4, 4]], [[3, 3, 3], [3, 3, 3]], [[3, 3, 3, 4], [5, 4, 4]], [[3, 3, 3, 3, 3, 3], [6, 6, 6]], [[2, 2, 5], [5, 4]]].forEach(([sizes, glasses]) => { const s = playing('vodka', sizes); assert.equal(s.g.rounds, Math.min(...sizes), sizes.join()); assert.deepEqual(rota(s).map((r) => r.length), glasses, sizes.join()); });
  const s = playing('vodka', [2, 2, 3], dry(6)); assert.deepEqual(rota(s).map((r) => r.length), [3, 3]); // the trio has somebody who doesn't drink, as tonight
});
test('every team always has a glass, and everyone who drinks gets a turn', () => {
  [[2, 2, 3], [2, 2, 2, 2], [3, 3, 3], [3, 3, 3, 4], [2, 3, 4], [2, 2, 5], [4, 3], [3, 3], [2, 3], [5, 4], [9, 9], [3, 3, 3, 3, 3, 3]].forEach((sizes) => { for (let seed = 1; seed < 4; seed++) { const s = playing('vodka', sizes, null, { seed }); const teams = sizes.map((_, i) => i + 1); const all = s.players; const seen = new Set(); while (!over(s)) { teams.forEach((t) => assert.ok(count(s, t) >= 1)); assert.ok(voters(s).length); s.g.glasses.forEach((d) => seen.add(d)); to(s, 'points'); s.do('NEXT'); } assert.equal(seen.size, all.length, sizes.join()); } });
});
test('with two teams each sends two, with enough rounds for everyone', () => { const s = playing('vodka', [4, 3]); assert.equal(s.g.rounds, 2); [1, 2].forEach((t) => assert.equal(count(s, t), 2)); to(s, 'points'); s.do('NEXT'); [1, 2].forEach((t) => assert.equal(count(s, t), 2)); const p = playing('vodka', [3, 2]); assert.deepEqual([count(p, 1), count(p, 2)], [2, 1]); }); // a pair keeps one back to vote
test('a team with fewer drinkers than rounds sends one again, and people who don’t drink only ever vote', () => {
  for (let seed = 1; seed < 9; seed++) { const s = playing('vodka', [2, 2, 3], dry(0, 5), { seed }); while (!over(s)) { [0, 5].forEach((i) => assert.ok(!s.g.glasses.includes(s.players[i]))); assert.ok(s.g.glasses.includes(s.players[1])); to(s, 'vote'); assert.ok(s.phone(s.players[0]).options.length); s.play(s.players[0], 'VOTE', { value: s.phone(s.players[0]).options[0].id }); to(s, 'points'); s.do('NEXT'); } }
});
test('a repeat goes to someone who only had water, where there’s a choice', () => { for (let seed = 1; seed < 12; seed++) { const s = playing('vodka', [3, 3, 3], set('rounds', 4), { seed }); const had = []; for (let r = 0; r < 3; r++) { had.push(s.g.glasses[s.g.vodka[0] - 1]); to(s, 'points'); s.do('NEXT'); } s.g.glasses.filter((d) => s.team(teamOf(s, d)).some((x) => !had.includes(x))).forEach((d) => assert.ok(!had.includes(d))); } });
test('one vodka a round, two from eight glasses up, and the host can change it', () => {
  const s = playing('vodka', [3, 3, 3, 4]); assert.equal(s.g.vodka.length, 1); const t = playing('vodka', [4, 4, 4, 4], set('rounds', 2)); assert.equal(t.g.glasses.length, 8); assert.equal(t.g.vodka.length, 2); const u = playing('vodka', [2, 2, 3], set('vodkas', 4)); assert.equal(u.g.vodka.length, 3); assert.equal(u.g.glasses.length, 4);
  const seen = new Set(); for (let seed = 1; seed < 40; seed++) seen.add(playing('vodka', [2, 2, 2, 2], null, { seed }).g.vodka[0]); assert.deepEqual([...seen].sort(), [1, 2, 3, 4]);
});
test('no countdown while they drink: only the host moves it on, one person at a time', () => {
  const s = playing('vodka'); s.do('NEXT'); for (let k = 0; k < 4; k++) { assert.equal(s.g.step, 'drink'); assert.equal(s.screen.at, k); assert.equal(s.show.game.timer, null); s.wait(300); assert.equal(s.screen.at, k); assert.equal(s.screen.glasses.filter((x) => x.empty).length, k); assert.equal(s.phone(s.g.glasses[k]).turn, true); s.do('NEXT'); } assert.equal(s.g.step, 'ask');
});
test('30 seconds of questions, then 20 seconds to vote', () => { const s = playing('vodka'); to(s, 'ask'); assert.equal(s.show.game.timer.secs, 30); assert.equal(new Set(s.screen.ideas).size, 5); voters(s).forEach((v) => assert.ok(s.phone(v).idea)); s.wait(31); assert.equal(s.g.step, 'vote'); assert.equal(s.show.game.timer.secs, 20); s.wait(21); assert.equal(s.g.step, 'votes'); });
test('no question comes up twice in a night', () => { const s = playing('vodka', [3, 3, 3]); const seen = []; while (!over(s)) { to(s, 'ask'); seen.push(...s.screen.ideas, ...voters(s).map((v) => s.phone(v).idea)); to(s, 'points'); s.do('NEXT'); } assert.equal(new Set(seen).size, seen.length); });
test('a vote can change until time is up, never for your own team, and never by a drinker', () => {
  const s = playing('vodka'); to(s, 'vote'); const v = voters(s)[0]; const mate = s.g.glasses.find((d) => teamOf(s, d) === teamOf(s, v)); const [a, b] = s.phone(v).options.map((o) => o.id); [mate, '__proto__', ['x'], null, voters(s)[1], 1].forEach((value) => assert.throws(() => s.play(v, 'VOTE', { value }), /another team/)); assert.throws(() => s.play(s.g.glasses[0], 'VOTE', { value: a }), /Drinkers don’t vote/);
  s.play(v, 'VOTE', { value: a }); s.play(v, 'VOTE', { value: a }); s.play(v, 'VOTE', { value: b }); assert.equal(s.phone(v).mine, b); assert.equal(Object.keys(s.g.votes).length, 1); to(s, 'votes'); assert.throws(() => s.play(v, 'VOTE', { value: a }), /closed/); assert.equal(s.g.votes[v], b);
});
test('when everyone here has voted the clock drops to 3 seconds; someone away isn’t waited for', () => { const s = playing('vodka'); to(s, 'vote'); const [gone, ...rest] = voters(s); away(s, gone); rest.forEach((v) => s.play(v, 'VOTE', { value: s.phone(v).options[0].id })); assert.equal(s.show.game.timer.secs, 3); s.wait(4); assert.equal(s.g.step, 'votes'); to(s, 'points'); assert.ok(!(gone in s.g.scores.people)); });

test('three glasses: holding it costs nothing and a void vote gets 50', () => {
  const s = playing('vodka', [2, 2, 2]); const [a, b, c] = [1, 2, 3].map((t) => s.team(t)); table(s, [a[0], b[0], c[0]], [1]); to(s, 'vote'); s.play(a[1], 'VOTE', { value: b[0] }); s.play(b[1], 'VOTE', { value: a[0] }); s.play(c[1], 'VOTE', { value: b[0] }); to(s, 'points');
  // a held it and fooled one of two = 75, and its voter gets the flat 50. b fooled both = 150, and voted right = 150. c fooled nobody and was wrong.
  assert.deepEqual(s.gained, { 1: 125, 2: 300, 3: -50 }); assert.equal(s.show.ledger.filter((e) => e.game === 'vodka').length, 3);
});
test('four glasses: holding it costs 50 and a void vote gets 15', () => {
  const s = playing('vodka', [2, 2, 2, 2]); const [a, b, c, d] = [1, 2, 3, 4].map((t) => s.team(t)); table(s, [a[0], b[0], c[0], d[0]], [1]); to(s, 'vote'); s.play(a[1], 'VOTE', { value: b[0] }); s.play(b[1], 'VOTE', { value: a[0] }); s.play(c[1], 'VOTE', { value: b[0] }); s.play(d[1], 'VOTE', { value: b[0] }); to(s, 'points');
  assert.deepEqual([s.g.scores.people[a[0]].cost, s.g.scores.people[a[1]].pts], [50, 15]); assert.deepEqual(s.gained, { 1: 65, 2: 300, 3: -50, 4: -50 }); // 100 − 50 + 15
});
test('the points match the score rows in the explainer, for 3, 4, 5 and 6 teams', () => {
  let film; const Film = new Proxy({ add: (id, f) => { film = f; } }, { get: (o, k) => (k in o ? o[k] : () => ''), set: () => true }); vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../public/films/vodka.js'), 'utf8'), { Film, Math, Array });
  [3, 4, 5, 6].forEach((n) => { const s = playing('vodka', Array(n).fill(2)); const all = Array.from({ length: n }, (_, i) => s.team(i + 1)); table(s, all.map((t) => t[0]), [1]); to(s, 'vote'); all.slice(1).forEach((t) => s.play(t[1], 'VOTE', { value: all[0][0] })); s.play(all[0][1], 'VOTE', { value: all[1][0] }); to(s, 'points'); const rows = Object.fromEntries(film.score({ teams: all })); const P = s.g.scores.people; const show = (x) => (x < 0 ? '−' : '+') + Math.abs(x);
    assert.equal(rows['Being the one with the vodka'] ?? '−0', '−' + P[all[0][0]].cost); assert.equal(rows['Your own teammate had the vodka'] ?? '+0', '+' + P[all[0][1]].pts); assert.equal(rows['Vote for the right person'], show(P[all[1][1]].pts)); });
  const w = playing('vodka', [2, 2, 2]); const [a, b, c] = [1, 2, 3].map((t) => w.team(t)); table(w, [a[0], b[0], c[0]], [1]); to(w, 'vote'); w.play(b[1], 'VOTE', { value: c[0] }); to(w, 'points'); assert.equal(w.g.scores.people[b[1]].pts, -50); assert.equal(Object.fromEntries(film.score({ teams: [1, 2, 3] }))['Vote for the wrong person'], '−50');
});
test('luck is evened out: with everybody guessing, every seat earns the same on average', () => {
  [[2, 2, 2], [2, 2, 2, 2]].forEach((sizes) => { const s = playing('vodka', sizes); const mine = sizes.map((_, i) => s.team(i + 1)); table(s, mine.map((t) => t[0]), [1]); s.g.step = 'vote'; const n = sizes.length; const options = mine.map((t, i) => mine.filter((_, j) => j !== i).map((x) => x[0])); const sum = Array(n).fill(0); let runs = 0;
    const go = (i, votes) => { if (i === n) { s.g.votes = votes; const r = s.core.games.vodka.results(s.core.contextFor(s.show, s.now), s.g); mine.forEach((t, k) => { sum[k] += r.teams[k + 1].drink + r.teams[k + 1].vote; }); runs += 1; return; } options[i].forEach((d) => go(i + 1, { ...votes, [mine[i][1]]: d })); }; go(0, {}); const avg = sum.map((x) => x / runs); assert.ok(Math.max(...avg) - Math.min(...avg) < 3, avg.join()); });
});
test('drinkers and voters are each averaged in a team, so three don’t beat two', () => {
  const s = playing('vodka', [4, 2, 2]); const [a, b, c] = [1, 2, 3].map((t) => s.team(t)); table(s, [a[0], a[1], b[0], c[0]], [3]); to(s, 'vote'); s.play(a[2], 'VOTE', { value: b[0] }); s.play(a[3], 'VOTE', { value: c[0] }); s.play(b[1], 'VOTE', { value: a[0] }); s.play(c[1], 'VOTE', { value: a[0] }); to(s, 'points');
  // a: drinkers 150 and 0 average 75, voters 150 and −50 average 50. b holds it: fooled 2 of 3 = 100, and its three rival voters chose from 2, 2 and 3 glasses, so it costs 150 × (1 − 2 × 0.444) = 15. Its own voter chose from 3: 15.
  assert.deepEqual([s.gained[1], s.gained[2]], [125, 100]); assert.equal(s.gained[3], 0); // c fooled one of three = 50, and voted wrong
});
test('nobody votes: nobody gains or loses, except a flat amount for a void vote', () => { const s = playing('vodka', [2, 2, 2, 2]); table(s, s.g.glasses, [2]); const t = teamOf(s, s.g.glasses[1]); to(s, 'points'); [1, 2, 3, 4].forEach((x) => assert.equal(s.gained[x], x === t ? 15 : 0)); });

test('the host can hand a glass to a teammate until it has been drunk', () => {
  const s = playing('vodka', [2, 2, 3], dry(6)); const out = s.g.glasses.find((d) => teamOf(s, d) === 1); const mate = s.team(1).find((p) => p !== out); const at = s.g.glasses.indexOf(out); assert.deepEqual(s.host.swaps[out], [mate]); const vodka = s.g.vodka.slice(); s.do('SWAP', { from: out, to: mate }); assert.equal(s.g.glasses[at], mate); assert.deepEqual(s.g.vodka, vodka);
  const three = s.g.glasses.find((d) => teamOf(s, d) === 3); assert.throws(() => s.do('SWAP', { from: mate, to: s.team(2).find((p) => !s.g.glasses.includes(p)) }), /same team/); assert.throws(() => s.do('SWAP', { from: three, to: s.players[6] }), /doesn’t drink/); assert.throws(() => s.do('SWAP', { from: 'x', to: 5 }), /Pick a drinker/); assert.throws(() => s.do('SWAP', {}), /Pick a drinker/);
  s.do('NEXT'); const [first, second] = s.g.glasses; const other = (d) => s.team(teamOf(s, d)).find((p) => !s.g.glasses.includes(p) && p !== s.players[6]); s.do('NEXT'); assert.throws(() => s.do('SWAP', { from: first, to: other(first) }), /empty/); s.do('SWAP', { from: second, to: other(second) }); assert.ok(!s.g.glasses.includes(second)); to(s, 'ask'); assert.throws(() => s.do('SWAP', { from: s.g.glasses[2], to: second }), /empty/);
});
test('somebody leaves before drinking: the host is told, and can deal the glasses again', () => { const s = playing('vodka'); const d = s.g.glasses[0]; away(s, d); assert.deepEqual(s.host.missing, [d]); s.do('DEAL'); assert.ok(!s.g.glasses.includes(d)); assert.deepEqual(s.host.missing, []); assert.equal(s.g.round, 1); s.do('NEXT'); assert.throws(() => s.do('DEAL'), /started/); to(s, 'points'); s.do('NEXT'); assert.equal(s.g.round, 2); });
test('a drinker who steps out after drinking still scores for the team', () => { const s = playing('vodka', [2, 2, 2]); const [a, b, c] = [1, 2, 3].map((t) => s.team(t)); table(s, [a[0], b[0], c[0]], [3]); to(s, 'vote'); [b[1], c[1]].forEach((v) => s.play(v, 'VOTE', { value: a[0] })); away(s, a[0]); to(s, 'points'); assert.equal(s.gained[1], 150); });
test('too few drinkers here is refused in plain words, and never traps the host', () => {
  assert.throws(() => playing('vodka', [2, 2], (x) => { dry(0, 2)(x); away(x, x.players[1]); }), /Two teams need somebody here who drinks/);
  const s = playing('vodka', [2, 2], dry(0, 2)); s.do('ROUNDS', { to: 2 }); to(s, 'points'); away(s, s.players[1]); assert.throws(() => s.do('NEXT'), /tap − next to the rounds/); s.do('ROUNDS', { to: 1 }); s.do('NEXT'); assert.ok(over(s));
});
test('rounds can be added, cut short, and one more played from the results', () => {
  const s = playing('vodka'); s.do('ROUNDS', { to: 3 }); to(s, 'points'); s.do('NEXT'); assert.throws(() => s.do('ROUNDS', { to: 1 }), /already/); s.do('ROUNDS', { to: 2 }); to(s, 'points'); s.do('NEXT'); assert.ok(over(s)); const before = { ...s.gained };
  s.do('MORE'); assert.equal(s.g.round, 3); assert.equal(s.g.step, 'pour'); assert.equal(s.g.glasses.length, 3); assert.deepEqual(s.g.votes, {}); assert.deepEqual(s.gained, before); to(s, 'points'); s.do('NEXT'); assert.ok(over(s));
});
test('Undo at every step goes back one step and the game still finishes', () => { const s = playing('vodka', [3, 3, 3, 4]); let n = 0; while (!over(s) && n++ < 200) { const was = JSON.stringify({ ...s.g }); s.do('NEXT'); s.undo(); assert.equal(JSON.stringify(s.g), was); if (s.g.step === 'vote') voters(s).slice(0, 3).forEach((v) => s.play(v, 'VOTE', { value: s.phone(v).options.at(-1).id })); s.do('NEXT'); } assert.ok(over(s)); });

test('only the host can tell where the vodka is, until the reveal', () => {
  const s = playing('vodka', [3, 3, 3, 4]); const look = () => JSON.stringify([s.screen, ...s.players.map((p) => s.phone(p))]);
  for (let n = 0; n < 40 && s.g.step !== 'vodka'; n++) { const real = s.g.vodka; const seen = look(); s.g.vodka = real.map((x) => (x % s.g.glasses.length) + 1); assert.equal(look(), seen, 'something changes with the glass at ' + s.g.step); const { secret, ...rest } = s.host; s.g.vodka = real; const { secret: mine, ...same } = s.host; assert.deepEqual(rest, same, 'the iPad shows it outside the cover'); assert.deepEqual(mine.vodka, real); if (s.g.step === 'vote') voters(s).slice(0, 3).forEach((v) => s.play(v, 'VOTE', { value: s.phone(v).options[0].id })); s.do('NEXT'); } assert.deepEqual(s.screen.vodka, s.g.vodka);
});
test('nobody can see who voted for whom until the votes are shown', () => { const s = playing('vodka'); to(s, 'vote'); const v = voters(s)[0]; const others = () => JSON.stringify([s.screen, ...s.players.filter((p) => p !== v).map((p) => s.phone(p))]); const [a, b] = s.phone(v).options; s.play(v, 'VOTE', { value: a.id }); const x = others(); s.play(v, 'VOTE', { value: b.id }); assert.equal(others(), x); assert.deepEqual(s.screen.voted, [v]); });
test('the demo is one quick round of water, where only the pretend drinker is told', () => {
  const s = playing('vodka', [2, 2, 3], null, { stage: 'demo' }); assert.equal(s.g.rounds, 1); assert.equal(s.g.glasses.length, 3); const held = s.g.glasses[s.g.vodka[0] - 1]; assert.equal(s.phone(held).pretend, true); s.players.filter((p) => p !== held).forEach((p) => assert.ok(!('pretend' in s.phone(p)))); assert.match(s.host.say.join(' '), /only water/); s.do('NEXT'); s.g.glasses.forEach((d) => assert.equal(s.phone(d).turn, true)); s.do('NEXT'); assert.equal(s.g.step, 'ask'); assert.equal(s.show.game.timer.secs, 12); s.wait(13); assert.equal(s.show.game.timer.secs, 12); to(s, 'points'); s.do('NEXT'); assert.equal(s.show.game.stage, 'demoEnd'); assert.equal(s.show.ledger.length, 0);
});
