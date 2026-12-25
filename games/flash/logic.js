'use strict';
/* Flash Math: ten numbers flash past on the big screen, then everyone types the total. Silent.
 * A round is ten numbers. Each round is faster than the last, and extra rounds stay at the fastest speed. */
const COUNT = 10; const LEAD = 3; const TOP = 60; const TAIL = 0.8; // LEAD: seconds of ready, steady, go. TOP: the running total never leaves 0 to TOP. TAIL: seconds after the last number
const sum = (list) => list.reduce((a, b) => a + b, 0);
const pointsFor = (answer, total) => (answer === undefined || answer === null ? -25 : answer === total ? 50 : Math.abs(answer - total) <= 2 ? 25 : -25);
const speed = (ctx, g) => ctx.content.rounds[Math.min(g.round, ctx.content.rounds.length) - 1];
// Ten small numbers with a total worth working out. The same number never comes twice in a row, and the first is never a minus.
function numbers(ctx, { biggest, minuses }) {
  for (let tries = 0; tries < 400; tries++) {
    const minus = new Set(ctx.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, minuses)); const out = []; let at = 0;
    for (let i = 0; i < COUNT; i++) { const n = 1 + Math.floor(ctx.rand() * biggest); const x = minus.has(i) ? -n : n; if (x === out.at(-1) || at + x < 0 || at + x > TOP) break; out.push(x); at += x; }
    if (out.length === COUNT && at >= 12) return out;
  }
  return [4, 3, 5, -2, 6, 1, 4, -3, 2, 5];
}

module.exports = {
  id: 'flash', name: 'Flash Math', silent: true, size: 'mini', minPlayers: 4, numbers, pointsFor,
  settings: { rounds: { label: 'Rounds', unit: 'round', value: 3, min: 1, max: 9 }, seconds: { label: 'Seconds to type the total', value: 12, min: 6, max: 60, step: 2 } },
  init(ctx) { if (!(ctx.content.rounds || []).length) ctx.fail('Flash Math has no rounds. Leave this game and pick another door.'); const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, i: 0, done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: () => 9, // the numbers are made up on the spot, so they never run out
  nextRound(ctx, g) { g.round += 1; g.i += 1; Object.assign(g, { step: 'ready', nums: [], answers: {}, go: 0 }); ctx.timer.clear(); },
  // The show's clock drives the numbers, so pausing, Undo and a reloaded screen all pick up at the right one.
  flash(ctx, g) { const r = speed(ctx, g); g.go += 1; g.i += 1; Object.assign(g, { step: 'flash', nums: numbers(ctx, r), answers: {} }); ctx.timer.start('flash', LEAD + COUNT * r.seconds + TAIL); ctx.fx('whoosh'); },
  ask(ctx, g) { g.step = 'answer'; ctx.timer.start('answer', ctx.settings.seconds); ctx.fx('end'); },
  reveal(ctx, g) {
    g.step = 'reveal'; ctx.timer.clear(); const total = sum(g.nums); let any = false;
    ctx.teams.forEach((t) => { const each = ctx.playersOf(t.id).map((p) => pointsFor(g.answers[p.id], total)); any = any || each.some((x) => x > 0); ctx.award(t.id, ctx.fair.average(each), 'Flash Math, round ' + g.round); }); ctx.fx(any ? 'right' : 'wrong');
  },
  host(ctx, g, type) {
    if (type === 'AGAIN') { if (g.step !== 'flash' && g.step !== 'answer') ctx.fail('You can only do that before the total is shown.'); return this.flash(ctx, g); }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'ready') return this.flash(ctx, g); if (g.step === 'flash') return this.ask(ctx, g); if (g.step === 'answer') return this.reveal(ctx, g);
    if (g.round < g.rounds) { this.nextRound(ctx, g); ctx.fx('whoosh'); } else g.done = true;
  },
  player(ctx, g, id, type, p) {
    if (type !== 'ANSWER') ctx.fail('That button does nothing right now.'); if (g.step !== 'answer') ctx.fail(g.step === 'reveal' ? 'Too late.' : 'Not yet. Watch the big screen.'); if (id in g.answers) ctx.fail('You already locked in ' + g.answers[id] + '.');
    if (typeof p.value !== 'number' || !Number.isInteger(p.value) || Math.abs(p.value) > 9999) ctx.fail('Type a whole number.'); g.answers[id] = p.value; ctx.fx('lock'); if (ctx.active.every((x) => x.id in g.answers)) this.reveal(ctx, g);
  },
  timeUp(ctx, g, key) { if (key === 'flash' && g.step === 'flash') this.ask(ctx, g); else if (key === 'answer' && g.step === 'answer') this.reveal(ctx, g); },

  base(ctx, g) { return { step: g.step, i: g.i, round: g.round, rounds: g.rounds, pace: speed(ctx, g).seconds, count: COUNT }; },
  screen(ctx, g) {
    const v = this.base(ctx, g); if (g.step === 'ready') return v; if (g.step === 'flash') return { ...v, nums: g.nums, lead: LEAD }; if (g.step === 'answer') return { ...v, seconds: ctx.settings.seconds, locked: Object.keys(g.answers), away: ctx.players.filter((p) => !ctx.active.includes(p)).map((p) => p.id) };
    const total = sum(g.nums); return { ...v, nums: g.nums, total, teams: ctx.teams.map((t) => { const rows = ctx.playersOf(t.id).map((p) => ({ id: p.id, answer: g.answers[p.id] ?? null, points: pointsFor(g.answers[p.id], total) })); return { team: t.id, rows, points: ctx.fair.round5(ctx.fair.average(rows.map((r) => r.points))) }; }) };
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const last = g.round >= g.rounds; const right = g.step === 'reveal' ? ctx.active.filter((p) => g.answers[p.id] === v.total).map((p) => p.name) : [];
    return { ...v, nums: g.nums, sum: sum(g.nums), ids: ctx.active.map((p) => p.id), locked: Object.keys(g.answers),
      say: { ready: [g.round === 1 ? `Eyes on the big screen. Ten numbers, ${v.pace} seconds each. Add them up in your head.` : `Round ${g.round}: ${v.pace} seconds each.`, 'Watch for the minus signs. No talking, no counting out loud, no calculators.'], flash: ['Shh. They’re counting.'], answer: [`What’s the total? ${ctx.settings.seconds} seconds, and no talking.`], reveal: [`It was ${v.total}. ${right.length ? 'Spot on: ' + right.join(', ') + '.' : 'Nobody got it exactly.'}`] }[g.step],
      next: { ready: 'Flash the numbers', flash: 'Skip to the answers', answer: 'Show the total', reveal: !last ? `Round ${g.round + 1}` : ctx.demo ? 'Finish the demo' : 'Finish the game' }[g.step] };
  },
  phone(ctx, g, id) {
    const v = { ...this.base(ctx, g), go: g.go }; if (g.step === 'answer') return { ...v, mine: g.answers[id] ?? null }; if (g.step !== 'reveal') return v;
    const total = sum(g.nums); const mine = g.answers[id] ?? null; return { ...v, mine, answer: total, points: pointsFor(mine, total), away: !ctx.active.some((p) => p.id === id) };
  },
  // The numbers are on the big screen and nowhere else, and gone from there once people are typing.
  secrets(ctx, g) { return g.step === 'flash' || g.step === 'answer' ? [{ text: '"nums"', except: g.step === 'flash' ? ['screen'] : [] }, '"total"', '"answer":', '"sum"', '"answers"'] : []; },
  bot(ctx, g, id) { return g.step === 'answer' && !(id in g.answers) ? { type: 'ANSWER', payload: { value: Math.max(0, sum(g.nums) + ctx.pick([0, 0, 0, 1, -2, 5, -9])) } } : null; },
  hostBot(ctx, g) { return g.step === 'answer' && g.go < 2 && ctx.rand() < 0.05 ? { type: 'AGAIN' } : { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
