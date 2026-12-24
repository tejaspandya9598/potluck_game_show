'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fair = require('../engine/fair.js');

const roster = (sizes) => sizes.flatMap((n, t) => Array.from({ length: n }, (_, i) => ({ id: `p${t + 1}${i}`, team: t + 1 })));
const ctx = (sizes, scores = {}) => {
  const players = roster(sizes);
  return { teams: sizes.map((_, i) => ({ id: i + 1, score: scores[i + 1] || 0 })), players, playersOf: (t) => players.filter((p) => p.team === t) };
};
const LINEUPS = [[2, 2, 3], [2, 2, 2, 2], [3, 3, 3], [3, 3, 3, 4], [4, 3], [3, 3, 3, 3, 3, 3], [2, 6], [2, 2]];

test('split makes the most even teams', () => {
  const sizes = (n, t) => fair.split(Array.from({ length: n }, (_, i) => 'n' + i), t).map((x) => x.length);
  assert.deepEqual(sizes(7, 3), [3, 2, 2]);
  assert.deepEqual(sizes(8, 4), [2, 2, 2, 2]);
  assert.deepEqual(sizes(9, 3), [3, 3, 3]);
  assert.deepEqual(sizes(13, 4), [4, 3, 3, 3]);
});

test('seating uses everyone once and keeps teammates apart', () => {
  for (const s of LINEUPS) {
    const players = roster(s); const order = fair.seating(players);
    assert.deepEqual([...order].sort(), players.map((p) => p.id).sort());
    const between = fair.peopleBetween(order, players);
    if ([[2, 2, 3], [2, 2, 2, 2], [3, 3, 3], [3, 3, 3, 4]].some((x) => String(x) === String(s))) assert.ok(between >= 2, `${s}: ${between}`);
    if (String(s) === '4,3') assert.equal(between, 1);
  }
  assert.equal(fair.seating(roster([3, 3, 3, 3, 3, 3])).length, 18);
});

test('rounding is to the nearest 5 and works below zero', () => {
  assert.deepEqual([33, 12.5, -33.3, 0, 2, -2].map(fair.round5), [35, 15, -35, 0, 0, 0]);
  assert.ok(!Object.is(fair.round5(-1), -0));
});

test('average of nothing is 0', () => { assert.equal(fair.average([]), 0); assert.equal(fair.average([50, -25]), 12.5); });

test('teammate pairs: share that match, blanks never match', () => {
  const eq = (a, b) => a === b;
  assert.equal(fair.pairShare(['a', 'a'], eq), 1);
  assert.equal(fair.pairShare(['a', 'b'], eq), 0);
  assert.equal(fair.pairShare(['a', 'a', 'b'], eq), 1 / 3);
  assert.equal(fair.pairShare([null, null], eq), 0);
  assert.equal(fair.pairShare(['a'], eq), 0);
});

test('the same number from each team is up, and turns stay even', () => {
  for (const s of LINEUPS) for (const even of [true, false]) {
    const c = ctx(s); const count = {}; const min = Math.min(...s); const want = even ? min - (min % 2) : min;
    for (let turn = 0; turn < 12; turn++) {
      const up = fair.sameNumberUp(c, turn, { even });
      for (const t of c.teams) { assert.equal(up[t.id].length, want); assert.equal(new Set(up[t.id]).size, want); up[t.id].forEach((id) => { count[id] = (count[id] || 0) + 1; }); }
      for (const t of c.teams) { const n = c.playersOf(t.id).map((p) => count[p.id] || 0); assert.ok(Math.max(...n) - Math.min(...n) <= 1, `${s} turn ${turn}: ${n}`); }
    }
  }
});

test('one player at a time rotates through the team', () => {
  const c = ctx([2, 3]);
  assert.deepEqual([0, 1, 2, 3].map((t) => fair.upNext(c, 2, t)), ['p20', 'p21', 'p22', 'p20']);
});

test('ranking spreads points evenly and shares ties', () => {
  assert.deepEqual(fair.spread(ctx([2, 2, 2, 2]), { 1: 5, 2: 9, 3: 9, 4: 40 }, 100), { 1: 100, 2: 50, 3: 50, 4: 0 });
  assert.deepEqual(fair.spread(ctx([2, 2, 3]), { 1: 3, 2: 1, 3: 2 }, 100), { 1: 0, 2: 100, 3: 50 });
  assert.deepEqual(fair.spread(ctx([2, 2]), { 1: 4, 2: 4 }, 100), { 1: 50, 2: 50 });
  assert.deepEqual(fair.spread(ctx([2, 2, 2]), { 1: null, 2: 1, 3: 2 }, 100), { 1: 0, 2: 100, 3: 50 }, 'a team with no answer comes last');
});

test('last place first', () => { assert.deepEqual(fair.lastFirst(ctx([2, 2, 2], { 1: 900, 2: 1200, 3: 850 })), [3, 1, 2]); });

test('a house-rule penalty shrinks as teams grow', () => { assert.deepEqual([2, 3, 4, 5].map(fair.slip), [-25, -15, -15, -10]); });
