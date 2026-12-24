'use strict';
/* Jeopardy: pick a question, buzz, answer out loud. The first wrong answer costs its value; the second team gets a free try. */
const VALUES = [25, 50, 75, 100]; const MAX_TEAMS = 2;
const cell = (ctx, g) => ctx.content.categories[g.at.c].questions[g.at.r];
const worth = (g) => VALUES[g.at.r] * (g.at.c + '-' + g.at.r === g.double ? 2 : 1);
const total = (ctx) => ctx.content.categories.reduce((n, c) => n + c.questions.length, 0);
// The team that should be answering: the first buzz not judged yet.
const active = (g) => g.buzzes.find((b) => !g.judged.some((j) => j.team === b.team)) || null;

module.exports = {
  id: 'jeopardy', name: 'Jeopardy', silent: false, size: 'big', minPlayers: 4,
  settings: { buzz: { label: 'Seconds to buzz', value: 20, min: 5, max: 60, step: 5 }, answer: { label: 'Seconds to answer', value: 12, min: 5, max: 60, step: 1 } },
  init(ctx) {
    const cells = ctx.content.categories.flatMap((c, i) => c.questions.map((_, r) => i + '-' + r));
    return { step: 'board', i: 0, used: [], double: ctx.demo ? null : ctx.pick(cells), picker: ctx.fair.lastFirst(ctx)[0], at: null, up: {}, buzzes: [], judged: [], late: false, done: false };
  },
  host(ctx, g, type, p) {
    if (type === 'PICK') return this.pick(ctx, g, p);
    if (type === 'PICKER') { if (g.step !== 'board' || !ctx.team(p.team)) ctx.fail('Pick a team while the board is up.'); g.picker = Number(p.team); return; }
    if (type === 'RIGHT' || type === 'WRONG') return this.judge(ctx, g, type === 'RIGHT');
    if (type === 'END') { if (g.step !== 'board') ctx.fail('Finish this question first.'); g.done = true; return; }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'board') ctx.fail('Tap a question on the board.');
    if (g.step === 'clue') return this.reveal(ctx, g);
    g.used.push(g.at.c + '-' + g.at.r); g.at = null; g.i += 1; g.step = 'board'; if (g.used.length >= total(ctx)) g.done = true; else ctx.fx('whoosh');
  },
  pick(ctx, g, p) {
    const c = Number(p.c); const r = Number(p.r); if (g.step !== 'board') ctx.fail('Finish this question first.');
    if (!ctx.content.categories[c] || !ctx.content.categories[c].questions[r]) ctx.fail('Tap a question on the board.'); if (g.used.includes(c + '-' + r)) ctx.fail('That one has been played.');
    Object.assign(g, { step: 'clue', at: { c, r }, up: ctx.fair.sameNumberUp(ctx, g.i), buzzes: [], judged: [], late: false }); ctx.timer.start('buzz', ctx.settings.buzz); ctx.fx(c + '-' + r === g.double ? 'fanfare' : 'reveal');
  },
  judge(ctx, g, right) {
    const now = g.step === 'clue' && active(g); if (!now) ctx.fail('Nobody has buzzed yet.');
    const first = g.judged.length === 0; g.judged.push({ team: now.team, right }); g.late = false; const why = 'Jeopardy: ' + ctx.content.categories[g.at.c].name + ' ' + VALUES[g.at.r];
    if (right) { ctx.award(now.team, worth(g), why); g.picker = now.team; this.reveal(ctx, g, true); return; }
    if (first) ctx.award(now.team, -worth(g), why + ', wrong'); if (g.judged.length >= Math.min(MAX_TEAMS, ctx.teams.length)) { this.reveal(ctx, g); ctx.fx('wrong'); return; }
    ctx.fx('wrong'); ctx.timer.start(active(g) ? 'answer' : 'buzz', active(g) ? ctx.settings.answer : 10);
  },
  reveal(ctx, g, right) { g.step = 'answer'; ctx.timer.clear(); ctx.fx(right ? 'right' : 'reveal'); },
  player(ctx, g, id, type, p) {
    const team = ctx.teamOf(id);
    if (type === 'PICK') { if (team !== g.picker) ctx.fail('It’s ' + ctx.team(g.picker).name + '’s pick.'); return this.pick(ctx, g, p); }
    if (type !== 'BUZZ') ctx.fail('That button does nothing right now.'); if (g.step !== 'clue') ctx.fail('Too late.');
    if (!(g.up[team] || []).includes(id)) ctx.fail('You’re resting this one.'); if (g.buzzes.some((b) => b.team === team)) ctx.fail('Your team already buzzed.'); if (g.buzzes.length >= MAX_TEAMS) ctx.fail('Two teams beat you to it.');
    const idle = !active(g); g.buzzes.push({ team, player: id }); if (idle) { ctx.timer.start('answer', ctx.settings.answer); ctx.fx('buzz'); }
  },
  timeUp(ctx, g, key) { if (key === 'buzz' && !active(g)) this.reveal(ctx, g); else g.late = true; }, // out of time to answer: the host decides
  screen(ctx, g) {
    const board = ctx.content.categories.map((c, i) => ({ name: c.name, cells: c.questions.map((_, r) => ({ value: VALUES[r], used: g.used.includes(i + '-' + r) })) })); if (g.step === 'board') return { step: 'board', i: g.i, board, picker: g.picker };
    const q = cell(ctx, g); const out = { step: g.step, i: g.i, category: ctx.content.categories[g.at.c].name, value: worth(g), double: worth(g) !== VALUES[g.at.r], q: q.q, buzzed: g.buzzes.length > 0, waiting: !!active(g), wrong: g.judged.filter((j) => !j.right).map((j) => j.team) };
    if (g.step === 'answer') Object.assign(out, { a: q.a, note: q.note || '', winner: (g.judged.find((j) => j.right) || {}).team || null }); return out;
  },
  hostView(ctx, g) {
    if (g.step === 'board') return { ...this.screen(ctx, g), double: g.double, say: [ctx.team(g.picker).name + ', pick a category and a value.'], next: 'Tap a question' };
    const q = cell(ctx, g); const now = active(g); return { ...this.screen(ctx, g), a: q.a, note: q.note || '', buzzes: g.buzzes, judged: g.judged, now, late: g.late, resting: ctx.players.filter((p) => !(g.up[p.team] || []).includes(p.id)).map((p) => p.id), say: g.step === 'clue' ? [q.q] : [], next: g.step === 'clue' ? 'Show the answer' : g.used.length + 1 >= total(ctx) ? 'Finish the game' : 'Back to the board' };
  },
  phone(ctx, g, id) {
    const team = ctx.teamOf(id); if (g.step === 'board') return { step: 'board', pick: team === g.picker, picker: g.picker, board: team === g.picker ? this.screen(ctx, g).board : null };
    const mine = g.buzzes.find((b) => b.team === team); return { step: g.step, resting: !(g.up[team] || []).includes(id), mine: !!mine && mine.player === id, team: !!mine, full: g.buzzes.length >= MAX_TEAMS && !mine, value: worth(g), result: (g.judged.find((j) => j.team === team) || {}).right ?? null };
  },
  scoring(ctx) { return [{ label: 'Right answer', points: '+25 to +100' }, { label: 'First team to get it wrong', points: '−25 to −100' }, { label: 'Second team gets it wrong', points: 0 }, ...(ctx.demo ? [] : [{ label: 'One hidden question', points: 'Double' }])]; },
  secrets(ctx, g) { return g.step === 'clue' ? [cell(ctx, g).a] : []; },
  bot(ctx, g, id) { if (g.step === 'board') return ctx.teamOf(id) === g.picker ? this.hostBot(ctx, g) : null; return g.step === 'clue' && (g.up[ctx.teamOf(id)] || []).includes(id) && !g.buzzes.some((b) => b.team === ctx.teamOf(id)) && g.buzzes.length < MAX_TEAMS ? { type: 'BUZZ', payload: {} } : null; },
  hostBot(ctx, g) { if (g.step === 'board') { const free = ctx.content.categories.flatMap((c, i) => c.questions.map((_, r) => ({ c: i, r }))).filter((x) => !g.used.includes(x.c + '-' + x.r)); return { type: 'PICK', payload: ctx.pick(free) }; } return g.step === 'clue' && active(g) ? { type: ctx.rand() < 0.6 ? 'RIGHT' : 'WRONG' } : { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
