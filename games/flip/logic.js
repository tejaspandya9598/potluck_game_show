'use strict';
/* The Page Flip: a book flips by itself on every phone; tap STOP on the target page. One round is one book, and the points come once, at the end.
 * The phone measures how long its book ran and the laptop works out which page that was, so slow Wi-Fi changes nothing. */
const CAP = 60; // pages: the most one miss can count for
const LATE = 2.5; // seconds for the last stops to arrive over the Wi-Fi
const TICK = 100; // ms between the entries of a book's path
const LEAF = 10; // one turning leaf on the screen is ten pages, so the flipping can be counted
const LEAD = 900; // ms before the first book opens in the reveal

// The page after ms. The path holds it for every tenth of a second; phone.js uses the same sum.
const pageAt = (t, ms) => { const x = ms / TICK; const i = Math.floor(x); if (i >= t.path.length - 1) return t.pages; const a = t.path[i]; return Math.min(t.pages, Math.floor(a + (t.path[i + 1] - a) * (x - i) + 1e-6)); };
// A new way through the book: slow, fast, slow again, with soft changes in between, never the same twice. It reaches the target after `secs` seconds.
function flight(ctx, target, pages, secs) {
  const knots = [0.6]; const EVERY = 1500;
  const speed = (ms) => { const x = ms / EVERY; const i = Math.floor(x); while (knots.length < i + 2) knots.push(knots.length % 2 ? 1.2 + ctx.rand() * 0.35 : 0.6 + ctx.rand() * 0.2); const s = x - i; return knots[i] + (knots[i + 1] - knots[i]) * s * s * (3 - 2 * s); };
  const sums = [0]; const grow = () => { const k = sums.length; sums.push(sums[k - 1] + (speed((k - 1) * TICK) + speed(k * TICK)) / 2); };
  const at = Math.round((secs * 1000) / TICK); while (sums.length <= at) grow(); const scale = (target - 0.5) / sums[at];
  while (1 + sums.at(-1) * scale < pages) grow(); return sums.map((s) => Math.round(Math.min(pages, 1 + s * scale) * 100) / 100);
}
const round1 = (n) => Math.round(n * 10) / 10;
const playing = (ctx) => ctx.teams.flatMap((t) => ctx.playersOf(t.id).map((p) => p.id)); // whoever is away is left out
const everyone = (ctx, t) => playing(ctx).every((id) => id in t.got);
const missed = (t, id) => Math.min(CAP, Math.abs((t.got[id] ?? t.pages) - t.target)); // no stop is the last page

module.exports = {
  id: 'flip', name: 'The Page Flip', silent: false, size: 'mini', minPlayers: 4, scoresAtEnd: true, CAP, TICK, LEAF, pageAt, flight,
  settings: { rounds: { label: 'Books', unit: 'book', value: 3, min: 1, max: 18 }, seconds: { label: 'Seconds for each book', value: 24, min: 20, max: 60, step: 2 } },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, step: 'flip', sub: 'open', i: 0, at: 0, tries: [], done: false }; this.nextRound(ctx, g); return g; },
  // Six books with three targets each: after that a book would be an exact repeat.
  mostRounds: (ctx) => ctx.content.books.reduce((n, b) => n + b.targets.length, 0),
  nextRound(ctx, g) {
    const times = (b) => g.tries.filter((t) => t.b === b).length; const least = Math.min(...ctx.content.books.map((_, b) => times(b)));
    const b = ctx.deal('books', (_, i) => times(i) === least); const x = ctx.content.books[b]; const had = g.tries.filter((t) => t.b === b).map((t) => t.target); const fresh = x.targets.filter((n) => !had.includes(n)); const target = ctx.pick(fresh.length ? fresh : x.targets);
    g.round += 1; g.i = g.round - 1; g.step = 'flip'; g.sub = 'open'; g.at = ctx.now;
    // `run` names this book for the phones; `who` is filled in at the reveal.
    g.tries.push({ b, pages: x.pages, target, path: flight(ctx, target, x.pages, ctx.demo ? 5 : 7.5 + ctx.rand() * 1.5), run: ctx.now, got: {}, who: null });
    ctx.timer.start('flip', ctx.settings.seconds);
  },
  // Time is up: books still flipping fall shut, and stops already made get a moment to arrive.
  close(ctx, g) { g.sub = 'closing'; ctx.timer.start('late', LATE); },
  reveal(ctx, g) { g.step = 'reveal'; g.sub = null; g.at = ctx.now; g.tries.at(-1).who = playing(ctx); ctx.timer.clear(); ctx.fx('whoosh'); },
  host(ctx, g, type) {
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'flip') return g.sub === 'open' && !everyone(ctx, g.tries.at(-1)) ? this.close(ctx, g) : this.reveal(ctx, g);
    if (g.round < g.rounds) { ctx.fx('whoosh'); return this.nextRound(ctx, g); }
    const table = this.table(ctx, g); const got = ctx.fair.spread(ctx, Object.fromEntries(table.map((r) => [r.team, r.miss])), 100);
    table.forEach((r) => ctx.award(r.team, got[r.team], `The Page Flip: ${r.miss} pages off on average`)); g.done = true;
  },
  player(ctx, g, id, type, p) {
    if (type !== 'STOP') ctx.fail('That button does nothing right now.');
    const t = g.tries.find((x) => x.run === p.run); if (!t) ctx.fail('That book is back on the shelf.');
    if (p.shut !== true && (typeof p.ms !== 'number' || !Number.isFinite(p.ms) || p.ms < 0 || p.ms > ctx.now - t.run + 1500)) ctx.fail('That stop didn’t make sense. Try again.');
    const page = p.shut === true ? t.pages : pageAt(t, p.ms); if (id in t.got) { if (t.got[id] === page) return; ctx.fail('One go only. You already stopped this one.'); } // the same stop sent twice is no news
    t.got[id] = page; // one that arrives late, after a lost connection, still counts for its own book
    if (g.step === 'flip' && t === g.tries.at(-1)) { ctx.fx('lock'); if (everyone(ctx, t)) this.reveal(ctx, g); }
  },
  timeUp(ctx, g, key) { if (g.step !== 'flip') return; if (key === 'flip' && g.sub === 'open' && !everyone(ctx, g.tries.at(-1))) this.close(ctx, g); else this.reveal(ctx, g); },

  // Each team's average miss over the books shown so far, smallest first. Every book weighs the same, whoever was away for one.
  table(ctx, g) {
    const { average } = ctx.fair;
    return ctx.teams.map((team) => { const each = g.tries.filter((t) => t.who).map((t) => t.who.filter((id) => ctx.teamOf(id) === team.id).map((id) => missed(t, id))).filter((l) => l.length); return { team: team.id, miss: each.length ? round1(average(each.map(average))) : CAP }; }).sort((a, b) => a.miss - b.miss || a.team - b.team);
  },
  // Every book, farthest first, starting with the ones nobody stopped. `turn` is when it opens; equal misses open together.
  rows(ctx, g) {
    const t = g.tries.at(-1); const far = (r) => (r.shut ? 1e6 : Math.abs(r.off)); let turn = -1;
    const all = t.who.map((id) => { const page = t.got[id] ?? t.pages; return { id, team: ctx.teamOf(id), page, shut: page >= t.pages, off: page - t.target, miss: missed(t, id) }; }).sort((a, b) => far(b) - far(a));
    return all.map((r, i) => { if (!i || far(r) !== far(all[i - 1])) turn += 1; const place = 1 + all.filter((x) => far(x) < far(r)).length; return { ...r, turn, place, best: place === 1 && !r.shut }; });
  },
  // The timing of the reveal in ms, shared by every screen: books open one after another, the closest after a pause.
  show(rows) {
    const n = rows.at(-1).turn + 1; const gap = Math.max(380, Math.min(900, 7000 / n)); const turns = Array.from({ length: n }, (_, k) => Math.round(LEAD + k * gap + (k && k === n - 1 ? 900 : 0))); return { turns, end: turns.at(-1) + 1300 };
  },
  base(ctx, g) { const t = g.tries.at(-1); const b = ctx.content.books[t.b]; return { step: g.step, sub: g.sub, i: g.i, round: g.round, rounds: g.rounds, at: g.at, run: t.run, title: b.title, color: b.color, target: t.target }; },
  screen(ctx, g) {
    const v = this.base(ctx, g); if (g.step === 'flip') return { ...v, in: playing(ctx).filter((id) => id in g.tries.at(-1).got), all: playing(ctx) };
    const rows = this.rows(ctx, g); return { ...v, pages: g.tries.at(-1).pages, rows, table: this.table(ctx, g), show: this.show(rows) };
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const last = g.round >= g.rounds; if (g.step === 'flip') return { ...v, say: [`“${v.title}”. Open the book on your phone and stop it on page ${v.target}.`, 'Every leaf that turns is ten pages. The numbers fade early on, so keep counting.'], next: g.sub === 'closing' ? 'Open the books' : 'Shut the books' };
    return { ...v, say: ['Watch the books open, the farthest off first and the closest last.', ...(last ? ['The team with the smallest average miss gets 100 points.'] : [])], next: last ? 'Give out the points' : 'The next book' };
  },
  // A phone needs the path to flip the book. Once it has stopped, it gets neither the path nor the page until everyone's is shown.
  phone(ctx, g, id) {
    const t = g.tries.at(-1); const sent = id in t.got; const v = { ...this.base(ctx, g), sent, away: !playing(ctx).includes(id), runs: g.tries.filter((x) => id in x.got).map((x) => x.run), known: g.tries.map((x) => x.run) };
    if (g.step === 'flip') return sent ? v : { ...v, path: t.path, pages: t.pages, tick: TICK, leaf: LEAF, fade: Math.round(t.target / 3) };
    const rows = this.rows(ctx, g); const r = rows.find((x) => x.id === id); const out = { ...v, pages: t.pages, end: this.show(rows).end, of: rows.length }; if (!r) return { ...out, out: true };
    return { ...out, page: r.page, shut: r.shut, off: r.off, miss: r.miss, place: r.place, best: r.best, average: this.table(ctx, g).find((x) => x.team === r.team).miss };
  },
  secrets(ctx, g) {
    if (g.step !== 'flip') return []; const t = g.tries.at(-1); const still = playing(ctx).concat(ctx.players.map((p) => p.id)).filter((id) => !(id in t.got));
    return ['"rows"', '"page"', '"off"', '"miss"', '"got"', ...Object.entries(t.got).map(([id, page]) => `"${id}":${page}`), { text: '"path"', except: still }, { text: '"fade"', except: still }];
  },
  bot(ctx, g, id) { const t = g.tries.at(-1); if (g.step !== 'flip' || id in t.got || ctx.now - t.run < 1200) return null; const at = t.path.findIndex((x) => x >= t.target) * TICK; return { type: 'STOP', payload: { run: t.run, ms: Math.min(ctx.now - t.run + 1000, Math.round(at * (0.75 + ctx.rand() * 0.45))) } }; },
  hostBot: () => ({ type: 'NEXT' }),
  finished: (g) => g.done,
};
