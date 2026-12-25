'use strict';
/* Jeopardy: one team plays at a time. Right wins the value and another pick, up to three in a row; wrong costs half and passes the turn.
 * A round is a whole board of 16. */
const VALUES = [25, 50, 75, 100]; const STREAK = 3;
const boardOf = (ctx, g) => ctx.content.boards[g.board].categories;
const cell = (ctx, g) => boardOf(ctx, g)[g.at.c].questions[g.at.r];
const worth = (g) => VALUES[g.at.r] * (g.at.c + '-' + g.at.r === g.double ? 2 : 1);
const total = (ctx, g) => boardOf(ctx, g).reduce((n, c) => n + c.questions.length, 0);

module.exports = {
  id: 'jeopardy', name: 'Jeopardy', silent: false, size: 'big', minPlayers: 4, VALUES, STREAK,
  settings: { rounds: { label: 'Boards', unit: 'board', value: 1, min: 1, max: 9 }, answer: { label: 'Seconds to answer', value: 30, min: 10, max: 90, step: 5 } },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, i: 0, spoke: {}, done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: (ctx, g) => g.round + ctx.left('boards'),
  nextRound(ctx, g) {
    const board = ctx.deal('boards'); g.round += 1; const cells = ctx.content.boards[board].categories.flatMap((c, i) => c.questions.map((_, r) => i + '-' + r));
    Object.assign(g, { step: 'board', board, used: [], double: ctx.demo ? null : ctx.pick(cells), order: ctx.fair.lastFirst(ctx), turn: 0, run: 0, at: null, who: null, right: null, passing: false, late: false });
  },
  team: (g) => g.order[g.turn % g.order.length],
  host(ctx, g, type, p) {
    if (type === 'PICK') return this.pick(ctx, g, p);
    if (type === 'PICKER') { const k = g.order.indexOf(Number(p.team)); if (g.step !== 'board' || k < 0) ctx.fail('Pick a team while the board is up.'); g.turn = k; g.run = 0; return; }
    if (type === 'RIGHT' || type === 'WRONG') return this.judge(ctx, g, type === 'RIGHT');
    if (type === 'END') { if (g.step !== 'board') ctx.fail('Finish this question first.'); g.done = true; return; }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'board') ctx.fail('Tap a question on the board.'); if (g.step === 'clue') ctx.fail('Was the answer right or wrong?');
    g.used.push(g.at.c + '-' + g.at.r); if (g.passing) { g.turn += 1; g.run = 0; } Object.assign(g, { step: 'board', at: null, who: null, right: null, passing: false, late: false }); g.i += 1;
    if (g.used.length < total(ctx, g)) { ctx.fx('whoosh'); return; } if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true;
  },
  pick(ctx, g, p) {
    const c = Number(p.c); const r = Number(p.r); if (g.step !== 'board') ctx.fail('Finish this question first.'); const cats = boardOf(ctx, g);
    if (!cats[c] || !cats[c].questions[r]) ctx.fail('Tap a question on the board.'); if (g.used.includes(c + '-' + r)) ctx.fail('That one has been played.');
    const team = this.team(g); const n = g.spoke[team] || 0; g.spoke[team] = n + 1; Object.assign(g, { step: 'clue', at: { c, r }, who: ctx.fair.upNext(ctx, team, n), right: null, late: false }); ctx.timer.start('answer', ctx.settings.answer); ctx.fx(c + '-' + r === g.double ? 'fanfare' : 'reveal');
  },
  judge(ctx, g, right) {
    if (g.step !== 'clue') ctx.fail('Pick a question first.'); const team = this.team(g); const why = 'Jeopardy: ' + boardOf(ctx, g)[g.at.c].name + ' ' + VALUES[g.at.r];
    ctx.award(team, right ? worth(g) : -worth(g) / 2, why + (right ? '' : ', wrong')); g.right = right; g.run = right ? g.run + 1 : 0; g.passing = !right || g.run >= STREAK; g.step = 'answer'; ctx.timer.clear(); ctx.fx(right ? 'right' : 'wrong');
  },
  player(ctx, g, id, type, p) {
    if (type !== 'PICK') ctx.fail('That button does nothing right now.'); if (ctx.teamOf(id) !== this.team(g)) ctx.fail('It’s ' + ctx.team(this.team(g)).name + '’s turn.'); return this.pick(ctx, g, p);
  },
  timeUp(ctx, g) { g.late = true; }, // they may have answered on the bell, so the host decides
  screen(ctx, g) {
    const team = this.team(g); const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, team, run: g.run, next: g.order[(g.turn + 1) % g.order.length] };
    if (g.step === 'board') return { ...out, board: boardOf(ctx, g).map((c, i) => ({ name: c.name, cells: c.questions.map((_, r) => ({ value: VALUES[r], used: g.used.includes(i + '-' + r) })) })) };
    const q = cell(ctx, g); const v = { ...out, category: boardOf(ctx, g)[g.at.c].name, value: worth(g), double: worth(g) !== VALUES[g.at.r], q: q.q, who: g.who, late: g.late };
    return g.step === 'answer' ? { ...v, a: q.a, note: q.note || '', right: g.right, points: ctx.fair.round5(g.right ? worth(g) : -worth(g) / 2), passing: g.passing } : v;
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const name = (t) => ctx.team(t).name;
    if (g.step === 'board') return { ...v, double: g.double, say: [g.run ? `${name(v.team)} pick again. That’s ${g.run} in a row, and three is the limit.` : `${name(v.team)}, pick a category and a value.`], next: 'Tap a question' };
    const q = cell(ctx, g); const end = g.used.length + 1 >= total(ctx, g); return { ...v, a: q.a, note: q.note || '', half: ctx.fair.round5(worth(g) / 2), say: g.step === 'clue' ? [`${ctx.player(g.who).name} gives the final answer for ${name(v.team)}.`] : [g.right ? (g.passing ? `Three in a row! ${name(v.next)} are next.` : `${name(v.team)} pick again.`) : `${name(v.next)} are next, with a new question.`], next: g.step === 'clue' ? 'Right or wrong?' : end ? (g.round < g.rounds ? 'The next board' : 'Finish the game') : 'Back to the board' };
  },
  phone(ctx, g, id) {
    const v = this.screen(ctx, g); const ours = ctx.teamOf(id) === v.team; if (g.step === 'board') return { step: 'board', team: v.team, ours, board: ours ? v.board : null };
    return { step: g.step, team: v.team, ours, me: g.who === id, who: g.who, value: v.value, right: g.right, points: v.points ?? null };
  },
  secrets(ctx, g) { return g.step === 'clue' ? [cell(ctx, g).a] : []; },
  bot(ctx, g, id) { return g.step === 'board' && ctx.teamOf(id) === this.team(g) ? this.hostBot(ctx, g) : null; },
  hostBot(ctx, g) { if (g.step === 'clue') return { type: ctx.rand() < 0.6 ? 'RIGHT' : 'WRONG' }; if (g.step !== 'board') return { type: 'NEXT' }; const free = boardOf(ctx, g).flatMap((c, i) => c.questions.map((_, r) => ({ c: i, r }))).filter((x) => !g.used.includes(x.c + '-' + x.r)); return { type: 'PICK', payload: ctx.pick(free) }; },
  finished(g) { return g.done; },
};
