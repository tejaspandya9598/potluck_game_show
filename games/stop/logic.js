'use strict';
/* Right Stop: the stopwatch shows for 5 seconds and hides. Everyone stops it once, as close to the target as they can.
 *
 * Time is measured on each phone from the shared start. The laptop keeps its own count too (elapsed), checks every phone against it,
 * and uses its own when they disagree. After the stopwatch hides, nothing sent to a phone or the big screen says how long it has been. */
const BANDS = [[30, 45], [46, 65], [66, 90]]; const TOP = [60, 40, 20]; const LAST = [-30, -20, -10]; // from last place up
const LEAD = 3; const SHOWN = 5; const AFTER = 20; const SLACK = 2000; const GRACE = 400; // the core ends a clock 400 ms late
const people = (ctx) => ctx.teams.flatMap((t) => ctx.playersOf(t.id));
const has = (g, id) => Object.hasOwn(g.stops, id);
const NOISES = ['pop', 'clink', 'tick', 'whoosh', 'buzz', 'drum', 'bank'];

// What each place is worth: 60, 40, 20 from the top, and the last one, two or three lose.
function worth(n) { const losers = Math.min(3, Math.floor((n - 1) / 2)); return Array.from({ length: n }, (_, i) => (n - 1 - i < losers ? LAST[n - 1 - i] : TOP[i] || 0)); }
// Closest first. Times and gaps are in hundredths of a second, as shown, so two people who look equally close are equal.
function rank(rows, target) {
  const list = rows.map((r) => { const cs = r.ms === null ? null : Math.round(r.ms / 10); return { id: r.id, team: r.team, cs, off: cs === null ? null : Math.abs(cs - target * 100) }; }).sort((a, b) => (a.off ?? Infinity) - (b.off ?? Infinity));
  const pay = worth(list.length);
  return list.map((r) => { const places = list.map((x, i) => (x.off === r.off ? i : -1)).filter((i) => i >= 0); const share = places.reduce((n, i) => n + pay[i], 0) / places.length;
    return { ...r, place: places[0] + 1, ties: places.length, points: r.off === null ? Math.min(0, share) : share }; }); // never stopping can’t win points
}

module.exports = {
  id: 'stop', name: 'Right Stop', silent: false, size: 'mini', minPlayers: 4, worth, rank,
  settings: { rounds: { label: 'Targets', unit: 'target', value: 3, min: 1, max: 9 } },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, bands: ctx.shuffle([0, 1, 2]), past: [], run: 0, line: null, look: 0, auto: 0, done: false }; this.nextRound(ctx, g); return g; },
  nextRound(ctx, g) {
    const [lo, hi] = ctx.demo ? [10, 10] : BANDS[g.round < 3 ? g.bands[g.round] : Math.floor(ctx.rand() * 3)]; let target; do target = lo + Math.floor(ctx.rand() * (hi - lo + 1)); while (g.past.includes(target));
    g.past.push(target); Object.assign(g, { step: 'target', sub: null, i: g.round, target, shown: ctx.demo ? 3 : SHOWN, startAt: null, stops: {}, rows: null, teams: null, length: 0 }); g.round += 1; ctx.timer.clear(); ctx.fx('reveal');
  },

  // ---------- counting ----------
  start(ctx, g) { g.run += 1; Object.assign(g, { step: 'count', sub: 'open', startAt: ctx.now + LEAD * 1000, stops: {}, rows: null, teams: null }); this.stretch(ctx, g, -LEAD * 1000, LEAD + g.shown); ctx.fx('whoosh'); },
  // The count is cut into stretches of uneven length, one for each distraction, so a stretch says nothing about the whole.
  stretch(ctx, g, from, secs) { Object.assign(g, { from, secs, due: ctx.now + secs * 1000 }); ctx.timer.start('count', secs, { hidden: true }); },
  // Milliseconds since the start by the laptop's own count. It follows the clock, so pausing and Undo don't upset it.
  elapsed: (ctx, g) => { const left = ctx.timer.left(); return g.from + g.secs * 1000 - (left || -Math.max(0, Math.min(GRACE, ctx.now - g.due))); },
  distract(ctx, g) {
    const rest = ((g.target + AFTER) * 1000 - g.from - GRACE) / 1000; if (rest < 0.2) return this.close(ctx, g);
    const secs = ctx.rand() < 0.25 ? 1.6 + ctx.rand() * 1.4 : 3 + ctx.rand() * 5.5; const last = g.line; const look = g.look;
    g.line = ctx.deal('distractions', (_, i) => i !== last); do g.look = 100 + Math.floor(ctx.rand() * 900); while (g.look % 8 === look % 8); // never the same picture twice in a row
    this.stretch(ctx, g, g.from, Math.round((rest - secs < 1.5 ? rest : secs) * 1000) / 1000); if (ctx.rand() < 0.5) ctx.fx(ctx.pick(NOISES));
  },
  close(ctx, g) { Object.assign(g, { step: 'closed', sub: null, line: null, auto: ctx.now }); ctx.timer.clear(); ctx.fx('time'); },
  everyone: (ctx, g) => people(ctx).every((p) => has(g, p.id)),

  // ---------- the reveal ----------
  reveal(ctx, g) {
    const rows = rank(people(ctx).map((p) => ({ id: p.id, team: p.team, ms: has(g, p.id) ? g.stops[p.id] : null })), g.target); const gap = Math.min(0.8, 7 / rows.length); let at = 3.6; // the stopwatch runs again first
    rows.slice().reverse().forEach((r, k, all) => { const best = k && r.off !== null && r.place === 1 && all[k - 1].place !== 1; at += k ? (best ? gap + 0.9 : gap) : 0; r.at = Math.round(at * 100) / 100; });
    Object.assign(g, { step: 'reveal', rows, length: Math.round((at + 2) * 100) / 100 }); ctx.timer.start('show', g.length, { hidden: true }); ctx.fx('spin');
  },
  score(ctx, g) {
    g.step = 'scores'; g.teams = {}; ctx.timer.clear(); ctx.teams.forEach((t) => { const mine = g.rows.filter((r) => r.team === t.id).map((r) => r.points); g.teams[t.id] = mine.length ? ctx.award(t.id, ctx.fair.average(mine), 'Right Stop: ' + g.target + ' seconds') : 0; }); ctx.fx('fanfare');
  },

  host(ctx, g, type) {
    if (type === 'AGAIN') { if (g.step !== 'count' && g.step !== 'closed') ctx.fail('That button does nothing right now.'); return this.start(ctx, g); }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (ctx.now - g.auto < 600) return; // it moved on by itself just as the host tapped, so don't skip a step
    if (g.step === 'target') return this.start(ctx, g); if (g.step === 'closed') return this.reveal(ctx, g); if (g.step === 'reveal') return this.score(ctx, g);
    if (g.step === 'count') { if (g.sub === 'hide') this.close(ctx, g); return; } // while the stopwatch shows there is nothing to skip to
    if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true;
  },
  player(ctx, g, id, type, p) {
    if (type !== 'STOP') ctx.fail('That button does nothing right now.'); if (g.step === 'target') ctx.fail('Wait for the stopwatch to start.'); if (g.step !== 'count') ctx.fail('Too late, this round is over.');
    if (g.sub === 'open') ctx.fail('Not yet! Wait until the stopwatch hides.'); if (has(g, id)) ctx.fail('You’ve already stopped. One go each.');
    const ours = this.elapsed(ctx, g); const theirs = typeof p.ms === 'number' && Number.isFinite(p.ms) ? p.ms : null; g.stops[id] = Math.max(0, Math.round(theirs !== null && Math.abs(theirs - ours) <= SLACK ? theirs : ours));
    if (this.everyone(ctx, g)) this.close(ctx, g);
  },
  timeUp(ctx, g, key) {
    if (key === 'show' && g.step === 'reveal') return this.score(ctx, g); if (key !== 'count' || g.step !== 'count') return;
    const late = ctx.now - g.due; g.from += g.secs * 1000 + (late >= 0 && late < 1000 ? late : GRACE); if (g.sub === 'open') { g.sub = 'hide'; g.auto = ctx.now; } // much later than that means the clock was paused
    if (this.everyone(ctx, g)) return this.close(ctx, g); this.distract(ctx, g);
  },

  screen(ctx, g) {
    const out = { step: g.step, sub: g.sub, i: g.i, round: g.round, rounds: g.rounds, target: g.target, shown: g.shown, run: g.run };
    if (g.step === 'count') return g.sub === 'open' ? { ...out, start: g.startAt } : { ...out, line: ctx.content.distractions[g.line], look: g.look };
    if (g.step === 'closed') return { ...out, all: this.everyone(ctx, g) };
    if (g.step === 'reveal') return { ...out, length: g.length, rows: g.rows.map(({ points, ...r }) => r) };
    return g.step === 'scores' ? { ...out, length: g.length, rows: g.rows.map((r) => ({ ...r, points: Math.round(r.points) })), teams: g.teams } : out;
  },
  hostView(ctx, g) {
    const last = g.round >= g.rounds; const v = this.screen(ctx, g); const key = g.sub || g.step;
    const say = { target: [`The target is ${g.target} seconds.`, 'Watches off, clocks covered. The stopwatch shows for ' + g.shown + ' seconds, and then you’re on your own.'], open: ['Count along!'], hide: ['Now put them off. Sing, shout numbers, ask daft questions.'], closed: [v.all ? 'That’s everyone! Nobody knows how they did.' : 'Time’s up! Anyone who didn’t stop counts as last.', 'Who was closest to ' + g.target + ' seconds?'], reveal: ['Farthest first, closest last.'], scores: ['Each team gets the average of its players.'] }[key];
    return { ...v, say, stopped: g.step === 'count' ? Object.keys(g.stops) : [], players: people(ctx).map((p) => p.id), next: { target: 'Start the stopwatch', open: 'The stopwatch is showing', hide: 'End the round now', closed: 'Show who was closest', reveal: 'Skip to the points', scores: last ? 'Finish the game' : 'Next target' }[key] };
  },
  phone(ctx, g, id) {
    const out = { step: g.step, sub: g.sub, i: g.i, round: g.round, rounds: g.rounds, target: g.target, shown: g.shown, run: g.run };
    if (g.step === 'count') return g.sub === 'open' ? { ...out, start: g.startAt } : { ...out, mine: has(g, id) };
    if (g.step === 'closed') return { ...out, mine: has(g, id), all: this.everyone(ctx, g) }; if (g.step !== 'scores') return out;
    const r = g.rows.find((x) => x.id === id); return { ...out, of: g.rows.length, me: r ? { cs: r.cs, off: r.off, place: r.place, ties: r.ties, points: Math.round(r.points) } : null, team: g.teams[ctx.teamOf(id)] ?? 0 };
  },
  secrets(ctx, g) {
    if (g.step !== 'count' && g.step !== 'closed') return []; const out = Object.values(g.stops).map(String); if (g.step === 'closed' || g.sub === 'hide') out.push(String(g.startAt), '"start"', '"stops"', '"stopped"'); return out;
  },
  bot(ctx, g, id) {
    if (g.step !== 'count' || g.sub !== 'hide' || has(g, id)) return null; const now = this.elapsed(ctx, g); const near = now > g.target * 1000 - 9000;
    return ctx.rand() < (near ? 0.5 : 0.1) ? { type: 'STOP', payload: { ms: Math.round(now + (ctx.rand() - 0.5) * 900) } } : null;
  },
  hostBot: (ctx, g) => (g.step === 'closed' && g.run === 2 && g.i === 0 && ctx.rand() < 0.3 ? { type: 'AGAIN' } : { type: 'NEXT' }),
  finished: (g) => g.done,
};
