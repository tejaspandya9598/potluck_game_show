'use strict';
// The smallest possible game: one question at a time, everyone answers, right is worth 50 averaged across the team.
module.exports = {
  id: 'echo', name: 'Echo', silent: false, size: 'mini', minPlayers: 4,
  settings: { questions: { label: 'Questions', value: (ctx) => ctx.content.items.length, min: 1, max: 9, step: 1 } },
  init(ctx) { ctx.timer.start('answer', 10); return { step: 'ask', i: 0, answers: {}, done: false }; },
  host(ctx, g, type) {
    if (type !== 'NEXT') ctx.fail('Unknown button.');
    if (g.step === 'ask') return this.reveal(ctx, g);
    g.i += 1;
    if (g.i >= ctx.settings.questions) { g.done = true; return; }
    g.step = 'ask'; g.answers = {}; ctx.timer.start('answer', 10);
  },
  reveal(ctx, g) {
    ctx.timer.clear(); g.step = 'reveal'; ctx.fx('reveal');
    ctx.teams.forEach((t) => ctx.award(t.id, ctx.fair.average(ctx.playersOf(t.id).map((p) => (g.answers[p.id] === ctx.content.items[g.i] ? 50 : 0))), 'Echo'));
  },
  player(ctx, g, id, type, p) {
    if (g.step !== 'ask') ctx.fail('Too late.');
    if (id in g.answers) ctx.fail('Already locked in.');
    g.answers[id] = ctx.text(p.value, 20) || ctx.fail('Type something first.');
  },
  timeUp(ctx, g) { if (g.step === 'ask') this.reveal(ctx, g); },
  screen(ctx, g) { return { step: g.step, i: g.i, count: Object.keys(g.answers).length, answer: g.step === 'reveal' ? ctx.content.items[g.i] : null }; },
  hostView(ctx, g) { return { step: g.step, answer: ctx.content.items[g.i], say: ['Read it out.'], next: g.step === 'ask' ? 'Reveal' : 'Next question' }; },
  phone(ctx, g, id) { return { step: g.step, mine: g.answers[id] ?? null }; },
  scoring() { return [{ label: 'Right', points: 50 }]; },
  bot(ctx, g, id) { return g.step === 'ask' && !(id in g.answers) ? { type: 'ANSWER', payload: { value: 'yes' } } : null; },
  finished(g) { return g.done; },
};
