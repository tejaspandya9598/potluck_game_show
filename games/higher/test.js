'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const { playing } = require('../../tests/helpers.js'); const logic = require('./logic.js');
// Our own facts, so these tests never depend on the real ones. The line is always 100. Every level has as many answers above it as below.
const make = (n, level, up) => ({ topic: 'Topic ' + n, q: `How many of thing ${n}? Higher or lower than 100?`, line: 100, value: up ? 7000 + n : 41 + n, unit: 'things', reveal: 'Because of reason ' + n, level, source: 'https://example.com/' + n, checked: '2026-12-24' });
const CONTENT = { facts: Array.from({ length: 18 }, (_, n) => make(n, (n % 3) + 1, n % 6 < 3)), demo: { facts: [make(90, 1, true), make(91, 2, false)] } };
function start(sizes = [2, 2, 3], set = {}, opts, facts = CONTENT.facts) {
  const s = playing('higher', sizes, (x) => { x.core.content.higher = structuredClone({ ...CONTENT, facts }); Object.entries(set).forEach(([key, value]) => x.do('GAME_SETTING', { game: 'higher', key, value })); }, opts);
  s.fact = () => (opts && opts.stage === 'demo' ? CONTENT.demo.facts : facts)[s.g.fact]; s.right = () => (s.fact().value > s.fact().line ? 'higher' : 'lower'); s.wrong = () => (s.right() === 'higher' ? 'lower' : 'higher');
  s.next = () => { s.wait(1); s.do('NEXT'); return s; }; s.stage = () => s.show.game.stage;
  // votes, by team: 'pp' both play, 'ss' both sit, 'ps' one of each, 'p' only one chooses, '' nobody does
  s.vote = (votes) => { Object.entries(votes).forEach(([t, v]) => [...v].forEach((c, k) => s.play(s.g.up[t][k], 'VOTE', { value: c === 'p' ? 'play' : 'sit' }))); if (s.g.step === 'vote') s.wait(13); assert.equal(s.g.step, 'choices'); return s; };
  // answers, by team: 'rr' both right, 'rw' one of each, 'ww' both wrong, '-' that player doesn't answer
  s.answer = (answers) => { Object.entries(answers).forEach(([t, v]) => [...v].forEach((c, k) => { if (c !== '-') s.play(s.g.up[t][k], 'GUESS', { value: c === 'r' ? s.right() : s.wrong() }); })); if (s.g.step === 'ask') s.wait(21); assert.equal(s.g.step, 'truth'); return s; };
  s.turn = (votes, answers = {}) => { s.vote(votes).next(); s.answer(answers).next(); assert.equal(s.g.step, 'result'); return s; };
  s.sit = (n) => { for (let i = 0; i < n; i++) { s.turn(NONE); s.next(); } return s; }; s.last = () => { s.wait(1); s.do('LAST'); return s; };
  return s;
}
const ALL = { 1: 'pp', 2: 'pp', 3: 'pp' }; const NONE = { 1: 'ss', 2: 'ss', 3: 'ss' };

test('five rounds worth 40, 60, 80, 100 and 120', () => { const s = start(); const worth = []; for (let i = 0; i < 5; i++) { worth.push(s.screen.worth); assert.equal(s.screen.round, i + 1); assert.equal(s.screen.rounds, 5); s.turn(NONE); s.next(); } assert.deepEqual(worth, [40, 60, 80, 100, 120]); assert.equal(s.stage(), 'results'); });
test('extra rounds are worth 120 each, and can be asked for from the results', () => {
  const s = start(); s.do('ROUNDS', { to: 6 }); s.sit(5); assert.equal(s.screen.worth, 120); s.turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); assert.deepEqual(s.gained, { 1: 120, 2: -30, 3: -120 }); s.next(); assert.equal(s.stage(), 'results');
  s.do('MORE'); assert.equal(s.stage(), 'play'); assert.equal(s.screen.round, 7); assert.equal(s.screen.worth, 120); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rr' }); assert.deepEqual(s.gained, { 1: 240, 2: 90, 3: 0 }); s.next(); assert.equal(s.stage(), 'results');
});
test('rounds can be taken away while playing, down to the one being played', () => { const s = start(); s.sit(1); s.do('ROUNDS', { to: 2 }); assert.throws(() => s.do('ROUNDS', { to: 1 }), /already/); s.turn(NONE); assert.match(s.host.next, /finish/i); s.next(); assert.equal(s.stage(), 'results'); });
test('it never promises more rounds than it has facts, and never repeats one', () => {
  const few = CONTENT.facts.slice(0, 4); const s = start([2, 2], { rounds: 9 }, undefined, few); assert.equal(s.g.rounds, 4); const seen = []; for (let i = 0; i < 4; i++) { seen.push(s.g.fact); if (i < 3) { s.turn({ 1: 'ss', 2: 'ss' }); s.next(); } }
  assert.equal(new Set(seen).size, 4); assert.throws(() => s.do('ROUNDS', { to: 5 }), /questions/); s.turn({ 1: 'pp', 2: 'pp' }, { 1: 'rr', 2: 'rr' }); assert.equal(s.host.canLast, false); assert.throws(() => s.do('LAST'), /every question/); s.next(); assert.throws(() => s.do('MORE'), /questions/);
});
test('the host can change the points: round 1, the extra each round, and round 5 is still the top', () => { const s = start([2, 2, 3], { rounds: 6, first: 100, step: 0 }); assert.equal(s.screen.worth, 100); const t = start([2, 2, 3], { rounds: 6, first: 60, step: 40 }); const worth = []; for (let i = 0; i < 6; i++) { worth.push(t.screen.worth); t.turn(NONE); t.next(); } assert.deepEqual(worth, [60, 100, 140, 180, 220, 220]); });

test('two are up from every team in any line-up with a pair or a trio, and bigger teams take turns', () => {
  for (const sizes of [[2, 2, 3], [2, 2, 2, 2], [3, 3, 3, 4], [3, 3, 3], [2, 9], [3, 3, 3, 3, 3, 3]]) {
    const s = start(sizes, { rounds: 9 }); const ups = {}; for (let i = 0; i < 9; i++) { Object.entries(s.g.up).forEach(([t, x]) => { assert.equal(x.length, 2); assert.equal(new Set(x).size, 2); x.forEach((p) => { assert.ok(s.team(Number(t)).includes(p)); ups[p] = (ups[p] || 0) + 1; }); }); s.wait(13); s.next(); s.wait(21); s.next(); s.next(); }
    sizes.forEach((n, t) => { const mine = s.team(t + 1).map((p) => ups[p] || 0); assert.ok(Math.max(...mine) - Math.min(...mine) <= 1, `${sizes}: ${mine}`); });
  }
  assert.ok(Object.values(start([4, 5]).g.up).every((x) => x.length === 4));
});
test('in a trio, nobody rests twice in a row', () => { const s = start([2, 2, 3]); let was = null; for (let i = 0; i < 5; i++) { const rest = s.team(3).find((p) => !s.g.up[3].includes(p)); assert.notEqual(rest, was); was = rest; s.turn(NONE); s.next(); } });
test('someone who is away is never up, and a round doesn’t wait for them', () => {
  const s = start([2, 2, 3]); const gone = s.g.up[3][0]; s.do('PLAYER_AWAY', { player: gone, away: true }); assert.ok(!s.host.waitFor.includes(gone)); s.play(s.g.up[1][0], 'VOTE', { value: 'play' }); s.play(s.g.up[1][1], 'VOTE', { value: 'play' }); s.play(s.g.up[2][0], 'VOTE', { value: 'sit' }); s.play(s.g.up[2][1], 'VOTE', { value: 'sit' });
  const left = s.g.up[3].find((p) => p !== gone); s.play(left, 'VOTE', { value: 'play' }); assert.equal(s.g.step, 'choices'); assert.equal(s.g.teams[3].play, true); s.next(); s.answer({ 1: 'rr' }); s.next(); assert.equal(s.g.result[3].how, 'lose'); s.next(); for (let i = 0; i < 3; i++) { assert.ok(!s.g.up[3].includes(gone)); s.turn(NONE); s.next(); }
});
test('if everybody who is up leaves, a teammate steps in', () => { const s = start([2, 2, 3]); const [a, b] = s.g.up[3]; const c = s.team(3).find((p) => ![a, b].includes(p)); assert.throws(() => s.play(c, 'VOTE', { value: 'play' }), /resting/); [a, b].forEach((player) => s.do('PLAYER_AWAY', { player, away: true })); s.play(c, 'VOTE', { value: 'play' }); assert.deepEqual(s.screen.teams[2].up.map((x) => x.id), [c]); });

test('while choosing, everyone sees the topic, and nobody but the host sees the question', () => { const s = start(); const f = s.fact(); const seen = JSON.stringify([s.screen, ...s.players.map(s.phone)]); assert.ok(seen.includes(f.topic)); [f.q, f.reveal, '"value"', '"dir"', '"line"', '"level"'].forEach((x) => assert.ok(!seen.includes(x), x)); assert.equal(s.host.q, f.q); assert.equal(s.host.dir, s.right()); assert.equal(s.host.source, f.source); });
test('only players who are up choose, and everybody else can’t', () => { const s = start([2, 2, 3]); const rest = s.team(3).find((p) => !s.g.up[3].includes(p)); assert.throws(() => s.play(rest, 'VOTE', { value: 'play' }), /resting/); assert.equal(s.phone(rest).up, false); assert.deepEqual(s.phone(rest).mates, s.g.up[3]); });
test('a tie sits out, and so does a team that doesn’t choose', () => {
  const s = start([2, 2, 2, 3]); s.vote({ 1: 'ps', 2: 'p', 3: '', 4: 'pp' }); assert.deepEqual(Object.values(s.g.teams).map((t) => t.play), [false, false, false, true]); assert.deepEqual(s.screen.teams.map((t) => t.split), [true, true, false, false]);
  const t = start([4, 4]); t.vote({ 1: 'ppps', 2: 'ppss' }); assert.deepEqual([t.g.teams[1].play, t.g.teams[2].play], [true, false]);
});
test('choices stay secret until all of them are shown together', () => { const s = start([2, 2, 3]); const p = s.g.up[1][0]; s.play(p, 'VOTE', { value: 'play' }); const others = JSON.stringify([s.screen, ...s.players.filter((x) => x !== p).map(s.phone)]); assert.ok(!/"play"|"sit"|"pick"/.test(others)); assert.equal(s.phone(p).mine, 'play'); assert.deepEqual(s.screen.teams.flatMap((t) => t.up).filter((x) => x.on).map((x) => x.id), [p]); s.vote({ 2: 'ps' }); assert.equal(s.screen.teams[0].up[0].pick, 'play'); assert.equal(s.screen.teams[1].up[1].pick, 'sit'); });
test('choosing ends when everyone is in, or after 12 seconds', () => { const s = start([2, 2]); s.vote({ 1: 'pp', 2: 'ps' }); assert.equal(s.g.step, 'choices'); const t = start([2, 2]); t.wait(11); assert.equal(t.g.step, 'vote'); t.wait(2); assert.equal(t.g.step, 'choices'); });
test('a player can change their mind until it closes', () => { const s = start([2, 2]); const p = s.g.up[1][0]; s.play(p, 'VOTE', { value: 'play' }); s.play(p, 'VOTE', { value: 'sit' }); assert.equal(s.g.votes[p], 'sit'); s.vote({ 1: 'pp', 2: 'pp' }); assert.throws(() => s.play(p, 'VOTE', { value: 'sit' }), /Too late/); s.next(); s.play(p, 'GUESS', { value: 'higher' }); s.play(p, 'GUESS', { value: 'lower' }); assert.equal(s.g.guesses[p], 'lower'); });

test('more right than wrong wins it all, a tie loses a quarter, more wrong loses it all', () => { const s = start(); s.sit(3); s.turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); assert.deepEqual(s.gained, { 1: 100, 2: -25, 3: -100 }); assert.deepEqual(s.screen.teams.map((t) => [t.how, t.delta, t.total]), [['win', 100, 100], ['tie', -25, -25], ['lose', -100, -100]]); });
test('each round’s wins and losses', () => { const s = start([2, 2, 3]); const got = []; for (let i = 0; i < 5; i++) { s.turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); got.push(s.screen.teams.map((t) => t.delta)); s.next(); } assert.deepEqual(got, [[40, -10, -40], [60, -15, -60], [80, -20, -80], [100, -25, -100], [120, -30, -120]]); });
test('the game score can go below zero, and keeps going', () => { const s = start(); s.turn(ALL, { 1: 'ww', 2: 'rw', 3: 'rr' }); s.next(); s.turn(ALL, { 1: 'ww', 2: 'ww', 3: 'ww' }); assert.deepEqual(s.gained, { 1: -100, 2: -70, 3: -20 }); assert.equal(s.phone(s.team(1)[0]).score, -100); s.next(); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rr' }); assert.deepEqual(s.gained, { 1: -20, 2: 10, 3: 60 }); });
test('teams of four go by votes: three right wins, two of each is a tie', () => { const s = start([4, 4]); s.turn({ 1: 'pppp', 2: 'pppp' }, { 1: 'rrrw', 2: 'rrww' }); assert.deepEqual(s.gained, { 1: 40, 2: -10 }); s.next(); s.turn({ 1: 'pppp', 2: 'ppps' }, { 1: 'rwww', 2: 'rrrr' }); assert.deepEqual(s.gained, { 1: -20, 2: 50 }); });
test('not answering counts as wrong, so staying quiet never helps', () => { const s = start(); s.turn(ALL, { 1: 'r-', 2: '--', 3: 'rr' }); assert.deepEqual(s.gained, { 1: -10, 2: -40, 3: 40 }); });
test('sitting out wins and loses nothing', () => { const s = start(); s.turn({ 1: 'ss', 2: 'pp', 3: 'ps' }, { 2: 'rr' }); assert.deepEqual(s.gained, { 1: 0, 2: 40, 3: 0 }); assert.equal(s.show.ledger.length, 1); });

test('people resting or sitting out can guess for fun, it never counts, and nobody waits for them', () => {
  const s = start([2, 2, 3]); const rest = s.team(3).find((p) => !s.g.up[3].includes(p)); const out = s.g.up[1][0]; s.vote({ 1: 'ss', 2: 'pp', 3: 'pp' }).next(); assert.deepEqual([rest, out, s.g.up[2][0]].map((p) => s.phone(p).counts), [false, false, true]);
  s.play(rest, 'GUESS', { value: s.wrong() }); s.play(out, 'GUESS', { value: s.right() }); s.answer({ 2: 'rr', 3: 'rr' }).next(); assert.deepEqual(s.gained, { 1: 0, 2: 40, 3: 40 }); assert.equal(s.phone(out).ok, true); assert.equal(s.phone(rest).ok, false);
});
test('if every team sits out, everyone guesses for fun and nothing changes', () => { const s = start([2, 2]); s.vote({ 1: 'ss', 2: 'ps' }).next(); assert.equal(s.g.step, 'ask'); assert.equal(s.host.waitFor.length, 4); s.players.forEach((p) => s.play(p, 'GUESS', { value: 'higher' })); assert.equal(s.g.step, 'truth'); s.next(); assert.deepEqual(s.gained, { 1: 0, 2: 0 }); });
test('answers close after 20 seconds, and stay secret until the points', () => {
  const s = start([2, 2]); s.vote({ 1: 'pp', 2: 'pp' }).next(); const p = s.g.up[1][0]; s.play(p, 'GUESS', { value: 'higher' }); const others = () => JSON.stringify([s.screen, ...s.players.filter((x) => x !== p).map(s.phone)]); assert.ok(!/"higher"|"lower"|"value"/.test(others())); assert.ok(!others().includes(s.fact().reveal));
  s.wait(19); assert.equal(s.g.step, 'ask'); s.wait(2); assert.equal(s.g.step, 'truth'); assert.equal(s.screen.value, s.fact().value); assert.equal(s.screen.dir, s.right()); assert.deepEqual(s.gained, { 1: 0, 2: 0 }); s.players.forEach((x) => assert.ok(!('ok' in s.phone(x)) && !('dir' in s.phone(x)))); s.next(); assert.equal(s.screen.teams[0].up[0].said, 'higher');
});

const five = (s, answers) => { s.sit(0); s.turn(ALL, answers); for (let i = 0; i < 4; i++) { s.next(); s.turn(NONE); } return s; };
test('the last question comes only after the last round, and only if the host asks for it', () => { const s = start(); assert.throws(() => s.do('LAST'), /last round/); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rr' }); assert.throws(() => s.do('LAST'), /last round/); assert.equal(s.host.canLast, false); const t = five(start(), { 1: 'rr', 2: 'rr', 3: 'rr' }); assert.equal(t.host.canLast, true); assert.match(t.host.next, /finish/i); t.next(); assert.equal(t.stage(), 'results'); assert.deepEqual(t.gained, { 1: 40, 2: 40, 3: 40 }); });
test('last question: right adds half the game score, a tie changes nothing, wrong takes half', () => {
  const s = five(start(), { 1: 'rr', 2: 'rr', 3: 'rr' }).last(); assert.equal(s.screen.last, true); assert.equal(s.screen.round, 5); assert.equal(s.screen.teams[0].stake, 20); s.turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); assert.deepEqual(s.gained, { 1: 60, 2: 40, 3: 20 }); s.next(); assert.equal(s.stage(), 'results');
});
test('last question: half is rounded to the nearest 5, and sitting out keeps everything', () => { const s = start([2, 2, 3], { rounds: 2 }); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rw' }); s.next(); s.turn(ALL, { 1: 'rw', 2: 'rr', 3: 'rr' }); assert.deepEqual(s.gained, { 1: 25, 2: 100, 3: 50 }); s.last(); s.turn({ 1: 'pp', 2: 'ss', 3: 'ps' }, { 1: 'ww' }); assert.deepEqual(s.gained, { 1: 10, 2: 100, 3: 50 }); });
test('last question: a team at zero or below only plays along', () => {
  const s = start([2, 2, 3], { rounds: 1 }); s.turn({ 1: 'pp', 2: 'pp', 3: 'ss' }, { 1: 'rr', 2: 'ww' }); s.last(); [2, 3].forEach((t) => { const p = s.g.up[t][0]; assert.equal(s.phone(p).idle, true); assert.throws(() => s.play(p, 'VOTE', { value: 'play' }), /nothing to risk/); }); assert.deepEqual(s.host.waitFor, s.g.up[1]);
  s.vote({ 1: 'pp' }).next(); const p = s.g.up[2][0]; assert.equal(s.phone(p).counts, false); s.play(p, 'GUESS', { value: s.right() }); s.answer({ 1: 'rr' }).next(); assert.deepEqual(s.gained, { 1: 60, 2: -40, 3: 0 });
});
test('with nobody above zero there is no last question', () => { const s = start([2, 2, 3], { rounds: 1 }); s.turn(NONE); assert.equal(s.host.canLast, false); assert.throws(() => s.do('LAST'), /winnings/); s.next(); assert.equal(s.stage(), 'results'); });
test('one more round still works after the last question, on top of what it did, and the last question isn’t asked twice', () => {
  const s = start([2, 2, 3], { rounds: 1 }); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rr' }); s.last().turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); s.next(); assert.equal(s.stage(), 'results'); assert.deepEqual(s.gained, { 1: 60, 2: 40, 3: 20 });
  s.do('MORE'); assert.equal(s.stage(), 'play'); assert.equal(s.screen.last, false); assert.equal(s.screen.round, 2); assert.equal(s.screen.worth, 60); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'ww' }); assert.deepEqual(s.gained, { 1: 120, 2: 100, 3: -40 }); assert.equal(s.host.canLast, false); assert.throws(() => s.do('LAST'), /already been asked/); s.next(); assert.equal(s.stage(), 'results');
});
test('skipping the last question by mistake can be put right with one more round, and rounds added during it are played', () => { const s = start([2, 2, 3], { rounds: 1 }); s.turn(ALL, { 1: 'rr', 2: 'rr', 3: 'rr' }); s.next(); s.do('MORE'); s.turn(NONE); assert.equal(s.host.canLast, true); s.last(); s.do('ROUNDS', { to: 3 }); s.turn(NONE); assert.match(s.host.next, /Round 3/); s.next(); assert.equal(s.screen.round, 3); assert.equal(s.screen.last, false); });

test('higher and lower come up as if by tossing a coin: evenly, in every round, whatever came before', () => {
  const real = require('../../content/higher.json').facts; const up = Array(6).fill(0); let same = 0; let pairs = 0; const after = { n: 0, up: 0 }; const N = 500;
  for (let seed = 1; seed <= N; seed++) {
    const s = start([2, 2], {}, { seed: seed * 7919 }, real); const run = []; for (let i = 0; i < 6; i++) { run.push(real[s.g.fact].value > real[s.g.fact].line); if (i < 5) { s.g.step = 'result'; s.g.rounds = 9; s.do('NEXT'); } }
    run.forEach((x, i) => { up[i] += x; if (i) { pairs += 1; same += x === run[i - 1]; } if (i > 2 && run[i - 1] === run[i - 2] && run[i - 2] === run[i - 3]) { after.n += 1; after.up += x === run[i - 1]; } });
  }
  up.forEach((n, i) => assert.ok(Math.abs(n / N - 0.5) < 0.08, `round ${i + 1}: higher ${n} times out of ${N}`)); assert.ok(Math.abs(same / pairs - 0.5) < 0.05, `same as the last one: ${same} of ${pairs}`); assert.ok(Math.abs(after.up / after.n - 0.5) < 0.12, `after three alike: ${after.up} of ${after.n}`);
});
test('easy, medium and hard are mixed, in no fixed order, and no topic comes twice', () => {
  const twins = [...CONTENT.facts, ...CONTENT.facts.map((f, i) => ({ ...f, q: 'Again: ' + f.q, topic: i % 2 ? f.topic.toUpperCase() : f.topic }))]; const orders = new Set();
  for (let seed = 1; seed < 30; seed++) { const s = start([2, 2], { rounds: 6 }, { seed }, twins); const got = []; for (let i = 0; i < 6; i++) { got.push(twins[s.g.fact]); if (i < 5) { s.turn({ 1: 'ss', 2: 'ss' }); s.next(); } } [0, 3].forEach((k) => assert.deepEqual(got.slice(k, k + 3).map((f) => f.level).sort(), [1, 2, 3])); assert.equal(new Set(got.map((f) => f.topic.toLowerCase())).size, 6); orders.add(got.map((f) => f.level).join()); } assert.ok(orders.size > 8);
});
test('numbers read well', () => { const f = logic.fmt; assert.deepEqual([f(1141, 'times'), f(58.6, 'hours'), f(1995, 'year'), f(12, '$'), f(40, '%'), f(1e6, 'lights'), f(601736, 'lights'), f(80, 'million bacteria')], ['1,141 times', '58.6 hours', '1995', '$12', '40%', '1 million lights', '601,736 lights', '80 million bacteria']); });

test('a tap that arrives just as the game moves on by itself doesn’t skip a step', () => { const s = start([2, 2]); s.vote({ 1: 'pp', 2: 'pp' }); s.do('NEXT'); assert.equal(s.g.step, 'choices'); s.next(); assert.equal(s.g.step, 'ask'); s.answer({ 1: 'rr', 2: 'rr' }); s.do('NEXT'); assert.equal(s.g.step, 'truth'); });
test('nobody taps anything: the game still finishes, and nobody gains or loses', () => { const s = start(); for (let i = 0; i < 5; i++) { s.wait(13); assert.equal(s.g.step, 'choices'); s.next(); s.wait(21); s.next(); s.next(); } assert.equal(s.stage(), 'results'); assert.deepEqual(s.gained, { 1: 0, 2: 0, 3: 0 }); });
test('Undo works at every step, last question included', () => {
  const s = start([2, 2, 3], { rounds: 1 }); const now = () => structuredClone({ g: s.g, ledger: s.show.ledger, used: s.show.used, seed: s.show.seed, clock: s.show.game.timer && s.show.game.timer.key }); const back = (act) => { s.wait(1); const was = now(); act(); s.undo(); assert.deepEqual(now(), was); act(); };
  const step = () => back(() => s.do('NEXT')); const play = () => s.g.up[1].forEach((p) => s.play(p, 'VOTE', { value: 'play' }));
  play(); step(); step(); s.answer({ 1: 'rr' }); step(); assert.equal(s.gained[1], 40); back(() => s.do('LAST')); play(); assert.equal(s.g.step, 'choices'); step(); s.answer({ 1: 'rr' }); step(); assert.equal(s.gained[1], 60); step(); assert.equal(s.stage(), 'results'); back(() => s.do('MORE'));
});
test('the demo is one round and nothing counts', () => { const s = start([2, 2, 3], {}, { stage: 'demo' }); assert.ok(s.g.fact < 2); s.turn(ALL, { 1: 'rr', 2: 'rw', 3: 'ww' }); assert.deepEqual(s.show.game.demoScore, { 1: 40, 2: -10, 3: -40 }); assert.throws(() => s.do('LAST'), /demo/); s.next(); assert.equal(s.stage(), 'demoEnd'); assert.equal(s.show.ledger.length, 0); });
test('junk from a phone is refused', () => { const s = start([2, 2]); const p = s.g.up[1][0]; [undefined, null, 'x', 5, {}, [], '__proto__'].forEach((value) => assert.throws(() => s.play(p, 'VOTE', { value }), { name: 'Error' })); assert.throws(() => s.play(p, 'GUESS', { value: 'higher' }), /Wait/); ['toString', 'LAST', 'NEXT', '__proto__'].forEach((type) => assert.throws(() => s.play(p, type, {}), /nothing/)); s.vote({ 1: 'pp', 2: 'pp' }).next(); assert.throws(() => s.play(p, 'GUESS', { value: 'sideways' }), /Pick/); s.answer({ 1: 'rr', 2: 'rr' }); assert.throws(() => s.play(p, 'GUESS', { value: 'higher' }), /Too late/); assert.throws(() => s.do('SKIP_AHEAD'), /nothing/); });
