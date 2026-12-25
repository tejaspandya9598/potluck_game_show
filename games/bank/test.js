'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const { playing } = require('../../tests/helpers.js'); const { LEVELS, worth } = require('./logic.js');
const none = (n = 3) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 0]));
function start(sizes, opts = {}, before = null) {
  const s = playing('bank', sizes, before, opts); s.go = () => { s.do('NEXT'); return s; }; s.up = () => s.screen.up; s.bank = () => s.play(s.up(), 'BANK'); s.guess = (team, value, k = 0) => s.play(s.team(team)[k], 'GUESS', { value });
  s.right = (n = 1) => { for (let i = 0; i < n; i++) { s.wait(1); s.do('RIGHT', { i: s.g.i }); } return s; }; s.wrong = () => { s.wait(1); return s.do('WRONG', { i: s.g.i }); }; s.level = () => s.core.content.bank.questions[s.g.q].level; return s;
}
const answers = (s) => s.players.map((p) => JSON.stringify(s.phone(p)));

// ---------- the ladder ----------
test('right answers in a row climb 10, 25, 50, 100, 150, 225, 300, then 100 more each time', () => { const s = start().go(); const seen = []; for (let i = 0; i < 10; i++) { s.right(); seen.push(s.screen.worth); } assert.deepEqual(seen, [10, 25, 50, 100, 150, 225, 300, 400, 500, 600]); assert.equal(worth(0), 0); });
test('banking saves the points and starts the ladder again', () => { const s = start().go(); s.right(4).bank(); assert.equal(s.screen.bank, 100); assert.equal(s.screen.worth, 0); s.right(2).bank(); assert.equal(s.screen.bank, 125); s.right(1); assert.equal(s.screen.worth, 10); assert.deepEqual(s.gained, none()); });
test('a wrong answer and a pass drop only what isn’t banked', () => { for (const miss of ['WRONG', 'PASS']) { const s = start().go(); s.right(3).bank(); s.right(5); s.do(miss); assert.equal(s.screen.worth, 0); assert.equal(s.screen.bank, 50); assert.equal(s.screen.ev.amount, 150); s.right(1); assert.equal(s.screen.worth, 10); } });
test('the end of the clock drops what isn’t banked, and the team scores what it banked', () => { const s = start().go(); s.right(4).bank(); s.right(3); s.wait(121); assert.equal(s.g.step, 'bell'); s.do('NEXT'); assert.equal(s.g.step, 'total'); assert.equal(s.screen.bank, 100); assert.equal(s.screen.lost, 50); assert.deepEqual(s.gained, { 1: 100, 2: 0, 3: 0 }); });

// ---------- turns ----------
test('two minutes a team, and the same for every team size', () => { const s = start([2, 2, 3]); const secs = []; for (let t = 0; t < 3; t++) { s.go(); secs.push(s.show.game.timer.secs); s.wait(119); assert.equal(s.g.step, 'quiz'); s.wait(2); assert.equal(s.g.step, 'bell'); s.do('NEXT'); s.do('NEXT'); } assert.deepEqual(secs, [120, 120, 120]); });
test('last place goes first, and a round is a turn for every team', () => { const s = start([2, 2, 3], {}, (x) => { x.do('POINTS', { team: 2, delta: -100 }); x.do('POINTS', { team: 1, delta: 50 }); }); const seen = []; while (s.show.game.stage === 'play') { seen.push(s.screen.team); s.go(); s.wait(121); s.do('NEXT'); s.do('NEXT'); } assert.deepEqual(seen, [2, 3, 1]); assert.equal(s.show.game.stage, 'results'); });
test('teammates take turns, whether they are right or wrong', () => { const s = start([2, 2, 3], {}, (x) => x.do('POINTS', { team: 3, delta: -100 })).go(); const seen = []; for (let i = 0; i < 7; i++) { seen.push(s.up()); if (i % 3) s.right(); else s.wrong(); } const t = s.team(3); assert.deepEqual(seen, [t[0], t[1], t[2], t[0], t[1], t[2], t[0]]); });
test('banking doesn’t pass the turn: the same player still has to answer', () => { const s = start().go(); s.right(2); const who = s.up(); const q = s.host.q; s.bank(); assert.equal(s.up(), who); assert.equal(s.host.q, q); });
test('every team gets the same order of levels, and no question comes up twice', () => {
  const s = start([2, 2, 3]); const seen = []; const used = []; for (let t = 0; t < 3; t++) { s.go(); const row = []; for (let i = 0; i < 24; i++) { row.push(s.level()); used.push(s.g.q); if (i % 4 === t) s.wrong(); else s.right(); } seen.push(row.join('')); s.do('END'); s.do('NEXT'); s.do('NEXT'); }
  assert.equal(seen[0], seen[1]); assert.equal(seen[1], seen[2]); assert.equal(seen[0], Array.from({ length: 24 }, (_, i) => LEVELS[i % LEVELS.length]).join('')); assert.equal(new Set(used).size, used.length); assert.deepEqual([1, 2, 3].map((l) => LEVELS.filter((x) => x === l).length), [7, 7, 3]);
});

// ---------- the Bank button ----------
test('only the player who is up can bank, and only until their question is judged', () => {
  const s = start().go(); const [a, b] = s.team(1); assert.throws(() => s.play(a, 'BANK'), /nothing to bank/); s.right(3); assert.equal(s.up(), b); assert.throws(() => s.play(a, 'BANK'), /question now/); assert.throws(() => s.play(s.team(2)[0], 'BANK'), /question now/); assert.equal(s.phone(b).me, true); assert.equal(s.phone(a).me, false);
  s.right(); assert.throws(() => s.play(b, 'BANK'), /question now/); assert.equal(s.screen.bank, 0); s.play(a, 'BANK'); assert.equal(s.screen.bank, 100); assert.throws(() => s.play(a, 'BANK'), /nothing to bank/); assert.equal(s.screen.bank, 100);
});
test('no banking before the clock starts or after it ends', () => { const s = start(); assert.throws(() => s.play(s.up(), 'BANK'), /started/); s.go(); s.right(3); const who = s.up(); s.wait(121); assert.throws(() => s.play(who, 'BANK'), /Too late/); s.do('NEXT'); assert.throws(() => s.play(who, 'BANK'), /Too late/); assert.deepEqual(s.gained, none()); });
test('the host can bank for a player whose phone has died', () => { const s = start().go(); assert.throws(() => s.do('BANK'), /nothing to bank/); s.right(3); s.do('BANK'); assert.equal(s.screen.bank, 50); });

// ---------- judging ----------
test('the next question is there at once, and a second tap for the last one is refused', () => { const s = start().go(); const old = s.g.i; const q = s.host.q; s.do('RIGHT', { i: old }); assert.notEqual(s.host.q, q); assert.throws(() => s.do('RIGHT', { i: old }), /already been judged/); assert.equal(s.screen.worth, 10); });
test('Next can’t end a turn by accident, but End this turn can', () => { const s = start().go(); s.right(2); assert.throws(() => s.do('NEXT'), /Right, Wrong or Pass/); s.do('END'); assert.equal(s.g.step, 'bell'); assert.throws(() => s.do('END'), /No clock/); });
test('there is no vote and no way to knock anyone out', () => { const s = start().go(); assert.throws(() => s.play(s.team(1)[0], 'VOTE', { value: s.team(1)[1] }), /nothing/); });

// ---------- the bell ----------
test('at the bell an answer doesn’t count unless the host gives it', () => {
  const s = start().go(); s.right(3).bank(); s.right(3); s.wait(121); assert.equal(s.g.step, 'bell'); assert.throws(() => s.do('RIGHT', { i: s.g.i }), /beat the bell/); assert.equal(s.host.after, 100); s.wait(1); s.do('GIVE'); assert.equal(s.screen.bank, 150); assert.equal(s.screen.lost, 0); assert.equal(s.gained[1], 150);
  const b = start().go(); b.right(3); b.wait(121); b.do('NEXT'); assert.equal(b.gained[1], 0); assert.throws(() => b.do('GIVE'), /time is up/);
});
test('a tap that lands just as the bell rings can’t give the answer by accident', () => { const s = start().go(); s.right(3); s.do('END'); assert.throws(() => s.do('GIVE'), /just ran out/); s.wait(1); s.do('GIVE'); assert.equal(s.gained[1], 100); });
test('the question stays on the iPad at the bell, so the host can decide', () => { const s = start().go(); const { q, a } = s.host; s.wait(121); assert.equal(s.host.q, q); assert.equal(s.host.a, a); });

// ---------- guesses ----------
test('the closest rival guess wins 25', () => { const s = start(); s.guess(2, 90); s.guess(3, 300); s.go(); s.right(4).bank(); s.wait(121); s.do('NEXT'); assert.deepEqual(s.gained, { 1: 100, 2: 25, 3: 0 }); assert.deepEqual(s.screen.rows.map((r) => [r.team, r.off, r.won]), [[2, 10, true], [3, 200, false]]); });
test('ties for closest all win, over or under', () => { const s = start([2, 2, 2, 2]); s.guess(2, 90); s.guess(3, 110); s.guess(4, 111); s.go(); s.right(4).bank(); s.wait(121); s.do('NEXT'); assert.deepEqual(s.gained, { 1: 100, 2: 25, 3: 25, 4: 0 }); });
test('with two teams the one rival must be within 50', () => { for (const [n, won] of [[50, 25], [150, 25], [49, 0], [151, 0]]) { const s = start([4, 3]); s.guess(2, n); s.go(); s.right(4).bank(); s.wait(121); s.do('NEXT'); assert.equal(s.gained[2], won, String(n)); } });
test('with three teams there is no limit, and a team that didn’t guess can’t win', () => { const s = start(); s.guess(3, 5000); s.go(); s.wait(121); s.do('NEXT'); assert.deepEqual(s.gained, { 1: 0, 2: 0, 3: 25 }); const b = start(); b.go(); b.wait(121); b.do('NEXT'); assert.deepEqual(b.gained, none()); });
test('one guess for each rival team, locked in before the clock starts', () => {
  const s = start([2, 2, 3]); assert.throws(() => s.guess(1, 50), /your own team/); for (const v of ['50', null, -5, 1.5, NaN, {}, [], undefined, 1e6]) assert.throws(() => s.guess(2, v), /whole number/); s.guess(2, 0); assert.throws(() => s.guess(2, 80, 1), /Player3 already locked in 0/); assert.equal(s.phone(s.team(2)[1]).mine, 0); assert.deepEqual(s.screen.locked, [2]);
  s.go(); assert.throws(() => s.guess(3, 80), /closed/);
});

// ---------- secrets ----------
test('nobody but the host sees a question, an answer, or another team’s guess', () => {
  const peek = (n) => { const s = start([2, 2, 3]); s.guess(2, n); const at = () => JSON.stringify([s.screen, ...[...s.team(1), ...s.team(3)].map(s.phone)]); const seen = [at()]; s.go(); s.right(2); assert.ok(s.host.q && s.host.a); assert.ok(!JSON.stringify([s.screen, answers(s)]).includes(s.host.q)); assert.ok(!('a' in s.screen) && !('q' in s.screen) && s.players.every((p) => !('a' in s.phone(p)) && !('q' in s.phone(p)))); seen.push(at()); s.wait(121); seen.push(at()); return seen; };
  assert.deepEqual(peek(777), peek(13));
});
test('after a miss the big screen says what it was', () => { const s = start().go(); const { a } = s.host; s.right(); assert.ok(!('was' in s.screen.ev)); const b = s.host.a; s.wrong(); assert.equal(s.screen.ev.was, b); assert.notEqual(a, undefined); });

// ---------- people, rounds, undo ----------
test('someone who goes away is skipped, even when it’s their question', () => { const s = start([2, 2, 3], {}, (x) => x.do('POINTS', { team: 3, delta: -100 })).go(); const [a, b, c] = s.team(3); s.right(); assert.equal(s.up(), b); s.do('PLAYER_AWAY', { player: b, away: true }); assert.equal(s.up(), c); s.play(c, 'BANK'); s.right(); assert.equal(s.up(), a); s.right(); assert.equal(s.up(), c); s.do('PLAYER_AWAY', { player: b, away: false }); s.right(); assert.equal(s.up(), a); s.right(); assert.equal(s.up(), b); });
test('a pair with one person away still plays', () => { const s = start().go(); const [a, b] = s.team(1); s.do('PLAYER_AWAY', { player: b, away: true }); s.right(3); assert.equal(s.up(), a); s.bank(); assert.equal(s.screen.bank, 50); });
test('one more round is a new turn for every team, last place first again, with new questions', () => {
  const s = start([2, 2, 3]); const used = new Set(); const round = (hits) => { for (let t = 0; t < 3; t++) { s.go(); used.add(s.g.q); for (let k = 0; k < (hits[s.screen.team] || 0); k++) { s.right(); used.add(s.g.q); } if (s.screen.worth) s.bank(); s.wait(121); s.do('NEXT'); s.do('NEXT'); } }; round({ 1: 3 }); assert.equal(s.show.game.stage, 'results'); assert.equal(s.gained[1], 50);
  s.do('MORE'); assert.equal(s.g.step, 'guess'); assert.equal(s.g.round, 2); assert.deepEqual(s.g.order, [2, 3, 1]); round({ 2: 2 }); assert.deepEqual(s.gained, { 1: 50, 2: 25, 3: 0 }); assert.equal(used.size, 3 + 3 + 3 + 2);
});
test('rounds stop where the questions would run out', () => { const s = start([2, 2, 3]); s.do('ROUNDS', { to: 2 }); assert.equal(s.g.rounds, 2); const six = start([3, 3, 3, 3, 3, 3]); assert.throws(() => six.do('ROUNDS', { to: 2 }), /questions/); s.do('ROUNDS', { to: 1 }); s.go(); s.wait(121); s.do('NEXT'); s.do('NEXT'); assert.equal(s.show.game.stage, 'play'); });
test('Undo takes back a wrong tap and gives back its time', () => { const s = start().go(); s.right(4); const { q } = s.host; const left = s.show.game.timer.endsAt - s.now; s.do('WRONG', { i: s.g.i }); s.wait(5); s.undo(); assert.equal(s.screen.worth, 100); assert.equal(s.host.q, q); assert.ok(Math.abs(s.show.game.timer.endsAt - s.now - left) < 200); });
test('Undo at the total goes back to the bell and takes the points back', () => { const s = start(); s.guess(2, 100); s.go(); s.right(4).bank(); s.wait(121); s.do('NEXT'); assert.deepEqual(s.gained, { 1: 100, 2: 25, 3: 0 }); s.undo(); assert.equal(s.g.step, 'bell'); assert.deepEqual(s.gained, none()); s.wait(1); s.do('GIVE'); assert.equal(s.gained[1], 110); });

test('the demo is 45 seconds, one player from each team, and counts for nothing', () => {
  const s = start([2, 2, 3], { stage: 'demo' }); assert.equal(s.g.step, 'ready'); s.go(); assert.equal(s.show.game.timer.secs, 45); const seen = []; for (let i = 0; i < 4; i++) { seen.push(s.up()); assert.equal(s.level(), 1); s.right(); } const one = [1, 2, 3].map((t) => s.team(t)[0]); assert.deepEqual(seen, [...one, one[0]]); s.bank(); s.right(2); s.bank();
  s.wait(46); assert.equal(s.g.step, 'bell'); s.do('NEXT'); assert.deepEqual(s.show.game.demoScore, { 1: 25, 2: 100 }); assert.deepEqual(s.gained, none()); s.do('NEXT'); assert.equal(s.show.game.stage, 'demoEnd');
});
