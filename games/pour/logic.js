'use strict';
/* The Pour: hold to pour, let go on the target, half blind. One round is one glass, and the points come once, at the end.
 * The phone measures how long the thumb was down and the laptop works out how much that was, so slow Wi-Fi changes nothing. */
const CAP = 200; // ml: the most one miss can count for
const LATE = 2.5; // seconds for the last pours to arrive over the Wi-Fi
const SLICES = 240; const STEPS = 50; const RAMP = 300;
const LEAD = 700; const FILL = 3600; // ms: the replay, in which every glass fills at the same speed

// The tap opens over the first 0.3 seconds, then runs at a steady rate. phone.js uses the same sum.
const poured = (t, ms) => Math.min(t.ml, Math.round(ms < RAMP ? (t.flow * ms * ms) / (2 * RAMP * 1000) : (t.flow * (ms - RAMP / 2)) / 1000));
const halfWidth = (shape, h) => { for (let i = 1; i < shape.length; i++) if (h <= shape[i][0]) { const [a, x] = shape[i - 1]; const [b, y] = shape[i]; return x + ((y - x) * (h - a)) / (b - a || 1); } return shape.at(-1)[1]; };
// How high the drink stands at every 2% of the glass. Glasses are round, so a wide part takes longer to fill.
function fillTable(shape) {
  const area = Array.from({ length: SLICES }, (_, i) => halfWidth(shape, (i + 0.5) / SLICES) ** 2); const all = area.reduce((a, b) => a + b, 0); const out = [0]; let sum = 0; let i = 0;
  for (let k = 1; k <= STEPS; k++) { const want = (all * k) / STEPS; while (i < SLICES && sum + area[i] < want - 1e-9) sum += area[i++]; out.push(k === STEPS ? 1 : Math.round(((i + (want - sum) / area[i]) / SLICES) * 1000) / 1000); }
  return out;
}
const round1 = (n) => Math.round(n * 10) / 10;
const playing = (ctx) => ctx.teams.flatMap((t) => ctx.playersOf(t.id).map((p) => p.id)); // whoever is away is left out
const everyone = (ctx, t) => playing(ctx).every((id) => id in t.got);
const missed = (t, id) => Math.min(CAP, Math.abs((t.got[id] ?? 0) - t.target)); // no pour is an empty glass

module.exports = {
  id: 'pour', name: 'The Pour', silent: false, size: 'mini', minPlayers: 4, scoresAtEnd: true, CAP, poured, fillTable,
  settings: { rounds: { label: 'Glasses', unit: 'glass', value: 3, min: 1, max: 18 }, seconds: { label: 'Seconds for each glass', value: 20, min: 12, max: 60, step: 2 } },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, step: 'pour', sub: 'open', i: 0, at: 0, tries: [], done: false }; this.nextRound(ctx, g); return g; },
  // Six glasses with three targets each: after that a pour would be an exact repeat.
  mostRounds: (ctx) => ctx.content.vessels.reduce((n, v) => n + v.targets.length, 0),
  nextRound(ctx, g) {
    const times = (v) => g.tries.filter((t) => t.v === v).length; const least = Math.min(...ctx.content.vessels.map((_, v) => times(v)));
    const v = ctx.deal('vessels', (_, i) => times(i) === least); const x = ctx.content.vessels[v]; const had = g.tries.filter((t) => t.v === v).map((t) => t.target); const fresh = x.targets.filter((n) => !had.includes(n));
    g.round += 1; g.i = g.round - 1; g.step = 'pour'; g.sub = 'open'; g.at = ctx.now;
    // Each glass runs a little faster or slower every time, so nobody can learn it. `run` names this pour for the phones; `who` is filled in at the reveal.
    g.tries.push({ v, ml: x.ml, target: ctx.pick(fresh.length ? fresh : x.targets), flow: Math.round(x.flow * (0.88 + ctx.rand() * 0.24)), run: ctx.now, got: {}, who: null });
    ctx.timer.start('pour', ctx.settings.seconds);
  },
  // Time is up: phones still pouring stop by themselves, and their pours get a moment to arrive.
  close(ctx, g) { g.sub = 'closing'; ctx.timer.start('late', LATE); },
  reveal(ctx, g) { g.step = 'reveal'; g.sub = null; g.at = ctx.now; g.tries.at(-1).who = playing(ctx); ctx.timer.clear(); ctx.fx('whoosh'); },
  host(ctx, g, type) {
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'pour') return g.sub === 'open' && !everyone(ctx, g.tries.at(-1)) ? this.close(ctx, g) : this.reveal(ctx, g);
    if (g.round < g.rounds) { ctx.fx('whoosh'); return this.nextRound(ctx, g); }
    const table = this.table(ctx, g); const got = ctx.fair.spread(ctx, Object.fromEntries(table.map((r) => [r.team, r.miss])), 100);
    table.forEach((r) => ctx.award(r.team, got[r.team], `The Pour: ${r.miss} ml off on average`)); g.done = true;
  },
  player(ctx, g, id, type, p) {
    if (type !== 'POUR') ctx.fail('That button does nothing right now.');
    const t = g.tries.find((x) => x.run === p.run); if (!t) ctx.fail('That glass has been cleared away.');
    if (typeof p.ms !== 'number' || !Number.isFinite(p.ms) || p.ms < 1 || p.ms > ctx.now - t.run + 1500) ctx.fail('That pour didn’t make sense. Try again.');
    const ml = poured(t, p.ms); if (id in t.got) { if (t.got[id] === ml) return; ctx.fail('One go only. Your glass is already poured.'); } // the same pour sent twice is no news
    t.got[id] = ml; // one that arrives late, after a lost connection, still counts for its own glass
    if (g.step === 'pour' && t === g.tries.at(-1)) { ctx.fx('clink'); if (everyone(ctx, t)) this.reveal(ctx, g); }
  },
  timeUp(ctx, g, key) { if (g.step !== 'pour') return; if (key === 'pour' && g.sub === 'open' && !everyone(ctx, g.tries.at(-1))) this.close(ctx, g); else this.reveal(ctx, g); },

  // Each team's average miss over the glasses shown so far, smallest first. Every glass weighs the same, whoever was away for one.
  table(ctx, g) {
    const { average } = ctx.fair;
    return ctx.teams.map((team) => { const each = g.tries.filter((t) => t.who).map((t) => t.who.filter((id) => ctx.teamOf(id) === team.id).map((id) => missed(t, id))).filter((l) => l.length); return { team: team.id, miss: each.length ? round1(average(each.map(average))) : CAP }; }).sort((a, b) => a.miss - b.miss || a.team - b.team);
  },
  // Every glass, farthest first, starting with the empty ones. `turn` is when its verdict lands; equal misses land together.
  rows(ctx, g) {
    const t = g.tries.at(-1); const far = (r) => (r.none ? 1e6 : Math.abs(r.off)); let turn = -1;
    const all = t.who.map((id) => ({ id, team: ctx.teamOf(id), ml: t.got[id] ?? 0, none: !(id in t.got), off: (t.got[id] ?? 0) - t.target, miss: missed(t, id) })).sort((a, b) => far(b) - far(a));
    return all.map((r, i) => { if (!i || far(r) !== far(all[i - 1])) turn += 1; const place = 1 + all.filter((x) => far(x) < far(r)).length; return { ...r, turn, place, best: place === 1 && !r.none }; });
  },
  // The timing of the reveal in ms, shared by every screen: all glasses fill, then the verdicts land, the closest after a pause.
  show(g, rows) {
    const t = g.tries.at(-1); const first = LEAD + (FILL * Math.max(t.target, ...rows.map((r) => r.ml))) / t.ml + 700; const n = rows.at(-1).turn + 1; const gap = Math.max(260, Math.min(750, 5200 / n));
    const turns = Array.from({ length: n }, (_, k) => Math.round(first + k * gap + (k && k === n - 1 ? 900 : 0))); return { lead: LEAD, fill: FILL, turns, end: turns.at(-1) + 800 };
  },
  base(ctx, g) { const t = g.tries.at(-1); const v = ctx.content.vessels[t.v]; return { step: g.step, sub: g.sub, i: g.i, round: g.round, rounds: g.rounds, at: g.at, run: t.run, name: v.name, color: v.color, art: v.art, shape: v.shape, fill: fillTable(v.shape), ml: t.ml, target: t.target }; },
  screen(ctx, g) {
    const v = this.base(ctx, g); if (g.step === 'pour') return { ...v, in: playing(ctx).filter((id) => id in g.tries.at(-1).got), all: playing(ctx) };
    const rows = this.rows(ctx, g); return { ...v, rows, table: this.table(ctx, g), show: this.show(g, rows) };
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const last = g.round >= g.rounds; if (g.step === 'pour') return { ...v, say: [`${v.name}: pour ${v.target} milliliters. Hold your thumb down to pour, and let go to stop.`, 'You get one go. A third of the way up, the level disappears.'], next: g.sub === 'closing' ? 'Show the glasses' : 'Stop the pouring' };
    return { ...v, say: ['Watch the glasses fill. The closest is called last.', ...(last ? ['The team with the smallest average miss gets 100 points.'] : [])], next: last ? 'Give out the points' : 'The next glass' };
  },
  phone(ctx, g, id) {
    const t = g.tries.at(-1); const v = { ...this.base(ctx, g), flow: t.flow, ramp: RAMP, sent: id in t.got, away: !playing(ctx).includes(id), runs: g.tries.filter((x) => id in x.got).map((x) => x.run), known: g.tries.map((x) => x.run) }; if (g.step === 'pour') return v;
    const rows = this.rows(ctx, g); const r = rows.find((x) => x.id === id); const out = { ...v, end: this.show(g, rows).end, of: rows.length }; if (!r) return { ...out, out: true };
    return { ...out, mine: r.ml, none: r.none, off: r.off, miss: r.miss, place: r.place, best: r.best, average: this.table(ctx, g).find((x) => x.team === r.team).miss };
  },
  secrets(ctx, g) { return g.step === 'pour' ? ['"rows"', '"mine"', '"off"', '"miss"', '"got"', ...Object.entries(g.tries.at(-1).got).map(([id, ml]) => `"${id}":${ml}`)] : []; },
  bot(ctx, g, id) { const t = g.tries.at(-1); if (g.step !== 'pour' || id in t.got || ctx.now - t.run < 1200) return null; return { type: 'POUR', payload: { run: t.run, ms: Math.min(ctx.now - t.run + 1000, Math.max(200, Math.round((t.target / t.flow) * 1000 * (0.75 + ctx.rand() * 0.5)))) } }; },
  hostBot: () => ({ type: 'NEXT' }),
  finished: (g) => g.done,
};
