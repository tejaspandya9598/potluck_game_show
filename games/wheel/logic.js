'use strict';
/* The Wheel: spin, pick a letter, solve the phrase. One round is one puzzle, and each starts with a different team. Everybody else can type one answer in secret.
 * step puzzle, with sub: turn (spin, buy a vowel or solve), spin, letter (pick a consonant), last (solve it or pass), solve (saying it out loud), over (why the turn ended). Then step solved. */
const WEDGES = [5, 10, 'BUST', 15, 5, 20, 10, 'PASS', 5, 30, 10, 15]; const VOWELS = 'AEIOU'; const VOWEL_COST = 5; const BONUS = 50; const RIVAL = 25; const PICKS = 3; const TURNS = 3; // three turns a team, then the answer is shown
const ROWS = 4; const COLS = 14; const isLetter = (c) => /^[A-Z]$/.test(c); const isVowel = (c) => VOWELS.includes(c);
// Two answers are the same if their letters are, give or take a slip of the thumb in a long one.
const tidy = (s) => String(s).normalize('NFD').toUpperCase().replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
// Letters added, missed, swapped or wrong.
function slips(a, b) { let old = null; let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) { next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (old && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1); } old = row; row = next; } return row[b.length]; }
const matches = (typed, phrase) => { const a = tidy(typed); const b = tidy(phrase); return a === b || slips(a, b) <= (b.length >= 24 ? 2 : b.length >= 12 ? 1 : 0); };
// Fits a phrase on the board: as few rows as possible, as even as possible. Null if it can't fit.
function layout(phrase) {
  const words = String(phrase || '').toUpperCase().trim().split(/\s+/); let best = null;
  const place = (at, rows) => { if (at === words.length) { const longest = Math.max(...rows.map((r) => r.length)); if (!best || rows.length < best.rows.length || (rows.length === best.rows.length && longest < best.longest)) best = { rows, longest }; return; } if (rows.length === ROWS) return; let row = ''; for (let i = at; i < words.length; i++) { row += (row ? ' ' : '') + words[i]; if (row.length > COLS) return; place(i + 1, [...rows, row]); } };
  place(0, []); return best && best.rows;
}
const fits = (p) => /[A-Z]/i.test(p.phrase) && !!layout(p.phrase);
const puzzle = (ctx, g) => ctx.content.puzzles[g.puzzle];
const board = (ctx, g) => (layout(puzzle(ctx, g).phrase) || []).map((row) => [...row].map((c) => (isLetter(c) && !g.called.includes(c) && g.step !== 'solved' ? '_' : c)).join(''));
const hidden = (ctx, g) => [...new Set(puzzle(ctx, g).phrase.toUpperCase())].filter((c) => isLetter(c) && !g.called.includes(c));
const consonantsLeft = (ctx, g) => hidden(ctx, g).some((c) => !isVowel(c));
const pot = (g, team) => g.pots[team] || 0; const following = (g, team) => g.order[(g.order.indexOf(team) + 1) % g.order.length];
const picks = (ctx) => (ctx.demo ? 1 : PICKS); // one pick each in the demo, so every team gets a go in under a minute
// The next teammate round the table who is here, and whoever is at the wheel now. If they step away, the wheel moves on by itself.
function after(ctx, team, id) { const all = ctx.players.filter((p) => p.team === team); const here = ctx.playersOf(team).map((p) => p.id); const k = all.findIndex((p) => p.id === id); for (let i = 1; i <= all.length; i++) { const p = all[(k + i) % all.length]; if (here.includes(p.id)) return p.id; } return here[0]; }
const up = (ctx, g) => { const { team } = g.turn; return ctx.playersOf(team).some((p) => p.id === g.seat[team]) ? g.seat[team] : after(ctx, team, g.seat[team]); };
const canSpin = (ctx, g) => g.sub === 'turn' && consonantsLeft(ctx, g); const canBuy = (ctx, g) => g.sub === 'turn' && hidden(ctx, g).length > 0 && pot(g, g.turn.team) >= VOWEL_COST;
const canPass = (ctx, g) => g.sub === 'last' || (g.sub === 'turn' && !consonantsLeft(ctx, g) && !canBuy(ctx, g));

module.exports = {
  id: 'wheel', name: 'The Wheel', silent: false, size: 'big', minPlayers: 4, WEDGES, layout, matches,
  settings: {
    rounds: { label: 'Puzzles', unit: 'puzzle', value: (ctx) => (ctx.teams.length === 2 ? 4 : ctx.teams.length), min: 1, max: 10 },
    choose: { label: 'Seconds to spin, buy or solve', value: 25, min: 10, max: 90, step: 5 }, letter: { label: 'Seconds to pick a letter', value: 12, min: 5, max: 60, step: 1 }, solve: { label: 'Seconds to solve', value: 12, min: 5, max: 60, step: 1 },
  },
  init(ctx) { if (!(ctx.content.puzzles || []).some(fits)) ctx.fail('The Wheel has no puzzles to play. Leave this game and pick another door.'); const g = { step: 'puzzle', sub: 'turn', i: 0, round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, seen: [], order: ctx.fair.lastFirst(ctx), seat: {}, angle: 0, spins: 0, spin: null, done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: (ctx, g) => Math.max(g.rounds, g.round + ctx.left('puzzles')),
  nextRound(ctx, g) {
    const n = ctx.deal('puzzles', (p, i) => fits(p) && !g.seen.includes(i)); g.seen.push(n); g.round += 1;
    Object.assign(g, { step: 'puzzle', puzzle: n, called: [], pots: {}, guesses: {}, last: null, over: null, result: null, late: false, tries: 0 }); this.turn(ctx, g, g.order[(g.round - 1) % g.order.length], true);
  },
  // The first turn of a puzzle has no clock, so there is time to read the board. After three turns each the answer is shown, so the show always moves on.
  turn(ctx, g, team, first) {
    if (g.tries >= (ctx.demo ? 1 : TURNS) * g.order.length) return this.finish(ctx, g, null); g.tries += 1; g.i += 1;
    g.seat[team] = g.seat[team] ? after(ctx, team, g.seat[team]) : ctx.playersOf(team)[0].id; g.turn = { team, picks: 0 }; g.last = null; g.over = null; this.choose(ctx, g, first);
  },
  choose(ctx, g, first) {
    if (g.turn.picks >= picks(ctx) || !hidden(ctx, g).length) { g.sub = 'last'; ctx.timer.start('last', ctx.settings.solve); return; }
    g.sub = 'turn'; if (first) ctx.timer.clear(); else ctx.timer.start('choose', ctx.settings.choose);
  },
  spin(ctx, g) {
    if (g.sub !== 'turn') ctx.fail(g.sub === 'letter' ? 'Pick a letter first.' : 'You can’t spin right now.'); if (!consonantsLeft(ctx, g)) ctx.fail('Only vowels are left. Buy one or solve it.');
    const wedge = Math.floor(ctx.rand() * WEDGES.length); const size = 360 / WEDGES.length; const rest = ((-wedge * size + (ctx.rand() - 0.5) * size * 0.7) % 360 + 360) % 360; const secs = ctx.demo ? 3.5 : 4.5;
    g.spins += 1; g.spin = { n: g.spins, wedge, from: g.angle, to: g.angle + 360 * (ctx.demo ? 3 : 4) + ((rest - g.angle) % 360 + 360) % 360, secs }; g.last = null; g.sub = 'spin'; ctx.timer.start('spin', secs);
  },
  land(ctx, g) {
    const what = WEDGES[g.spin.wedge]; g.angle = g.spin.to % 360; if (what === 'BUST') { const lost = pot(g, g.turn.team); g.pots[g.turn.team] = 0; return this.end(ctx, g, 'bust', { lost }); } if (what === 'PASS') return this.end(ctx, g, 'pass');
    g.sub = 'letter'; ctx.timer.start('letter', ctx.settings.letter); ctx.fx('reveal');
  },
  letter(ctx, g, value) {
    const L = typeof value === 'string' ? value.toUpperCase() : ''; if (!isLetter(L)) ctx.fail('Tap a letter.'); if (g.sub !== 'turn' && g.sub !== 'letter') ctx.fail('No letters right now.');
    if (g.called.includes(L)) ctx.fail(L + ' is gone. Pick another.'); const vowel = isVowel(L); const { team } = g.turn; if (g.sub === 'letter' && vowel) ctx.fail('Vowels are bought before you spin. Pick a consonant.'); if (g.sub === 'turn' && !vowel) ctx.fail('Spin first, then pick a consonant.');
    if (vowel && pot(g, team) < VOWEL_COST) ctx.fail(`A vowel costs ${VOWEL_COST}. Your team has ${pot(g, team)} in this puzzle.`);
    const count = [...puzzle(ctx, g).phrase.toUpperCase()].filter((c) => c === L).length; const each = vowel ? 0 : WEDGES[g.spin.wedge]; g.called.push(L); g.turn.picks += 1; const gain = vowel ? -VOWEL_COST : each * count; g.pots[team] = pot(g, team) + gain;
    if (!count) return this.end(ctx, g, 'miss', { letter: L, cost: vowel ? VOWEL_COST : 0 }); g.last = { letter: L, count, each, gain, vowel }; ctx.fx('right'); this.choose(ctx, g);
  },
  solve(ctx, g) { if (g.sub !== 'turn' && g.sub !== 'last') ctx.fail(g.sub === 'letter' ? 'Pick your letter first.' : 'You can’t solve right now.'); g.from = g.sub; g.sub = 'solve'; g.late = false; g.last = null; ctx.timer.start('solve', ctx.settings.solve); ctx.fx('drum'); },
  judge(ctx, g, right) { if (g.sub !== 'solve') ctx.fail('Nobody is solving. Tap Solve first.'); if (right) return this.finish(ctx, g, g.turn.team); this.end(ctx, g, 'wrong'); },
  pass(ctx, g) { if (g.sub === 'spin' || g.sub === 'over') ctx.fail('Wait a second.'); this.end(ctx, g, 'passed'); },
  // The turn is over. Everyone sees why, then the next team is up.
  end(ctx, g, why, more) { g.over = { why, ...more }; g.sub = 'over'; g.last = null; ctx.timer.start('over', why === 'bust' ? 3.4 : 2.6); ctx.fx({ bust: 'slip', pass: 'buzz', miss: 'wrong', wrong: 'wrong', time: 'time' }[why] || 'whoosh'); },
  finish(ctx, g, team) {
    const own = team ? pot(g, team) : 0; const { phrase } = puzzle(ctx, g); const name = 'The Wheel, puzzle ' + g.round;
    g.result = { team, player: team ? up(ctx, g) : null, pot: own, bonus: BONUS, total: team ? own + BONUS : 0, rivals: ctx.teams.filter((t) => t.id !== team && g.guesses[t.id]).map((t) => ({ team: t.id, ...g.guesses[t.id], right: matches(g.guesses[t.id].text, phrase) })) };
    g.step = 'solved'; g.sub = null; g.over = null; g.last = null; ctx.timer.clear(); if (team) ctx.award(team, g.result.total, name + ' solved'); g.result.rivals.filter((r) => r.right).forEach((r) => ctx.award(r.team, RIVAL, name + ': right secret answer')); ctx.fx(team ? 'fanfare' : 'end');
  },
  host(ctx, g, type, p) {
    if (g.step === 'solved') { if (type !== 'NEXT') ctx.fail('This puzzle is over.'); if (g.round < g.rounds) { ctx.fx('whoosh'); this.nextRound(ctx, g); } else g.done = true; return; }
    if (type === 'SPIN') return this.spin(ctx, g); if (type === 'LETTER') return this.letter(ctx, g, p.letter); if (type === 'SOLVE') return this.solve(ctx, g); if (type === 'RIGHT' || type === 'WRONG') return this.judge(ctx, g, type === 'RIGHT'); if (type === 'PASS') return this.pass(ctx, g);
    if (type === 'UNSOLVE') { if (g.sub !== 'solve') ctx.fail('Nobody is solving.'); g.sub = g.from; ctx.timer.start(g.from === 'last' ? 'last' : 'choose', g.from === 'last' ? ctx.settings.solve : ctx.settings.choose); return; }
    if (type === 'REVEAL') return this.finish(ctx, g, null); if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.sub === 'turn') return consonantsLeft(ctx, g) ? this.spin(ctx, g) : this.pass(ctx, g); if (g.sub === 'spin') return this.land(ctx, g); if (g.sub === 'letter') return this.end(ctx, g, 'time'); if (g.sub === 'last') return this.pass(ctx, g); if (g.sub === 'solve') return this.judge(ctx, g, false); this.turn(ctx, g, following(g, g.turn.team));
  },
  player(ctx, g, id, type, p) {
    if (g.step !== 'puzzle') ctx.fail('This puzzle is over.'); const team = ctx.teamOf(id);
    if (type === 'GUESS') {
      if (team === g.turn.team) ctx.fail('It’s your team’s turn. Solve it out loud.'); if (g.guesses[team]) ctx.fail('Your team already locked one in.'); if (g.sub === 'solve') ctx.fail('Hands off while somebody is solving.'); if (!hidden(ctx, g).length) ctx.fail('Too late. The whole phrase is showing.');
      const text = ctx.text(p.value, 60); if (!tidy(text)) ctx.fail('Type your answer first.'); g.guesses[team] = { text, by: id }; return;
    }
    if (!['SPIN', 'LETTER', 'SOLVE', 'PASS'].includes(type)) ctx.fail('That button does nothing right now.'); const who = up(ctx, g); if (id !== who) ctx.fail(team === g.turn.team ? ctx.player(who).name + ' is at the wheel this time.' : 'It’s not your turn.');
    if (type === 'SPIN') return this.spin(ctx, g); if (type === 'LETTER') return this.letter(ctx, g, p.letter); if (type === 'SOLVE') return this.solve(ctx, g); if (!canPass(ctx, g)) ctx.fail('You can’t pass yet. ' + (consonantsLeft(ctx, g) ? 'Spin or solve.' : 'Buy a vowel or solve.')); this.pass(ctx, g);
  },
  timeUp(ctx, g, key) {
    if (g.step !== 'puzzle') return; if (key === 'spin' && g.sub === 'spin') return this.land(ctx, g); if (key === 'over' && g.sub === 'over') return this.turn(ctx, g, following(g, g.turn.team)); if (key === 'letter' && g.sub === 'letter') return this.end(ctx, g, 'time');
    if (key === 'last' && g.sub === 'last') return this.end(ctx, g, 'passed'); if (key === 'choose' && g.sub === 'turn') return consonantsLeft(ctx, g) ? this.spin(ctx, g) : this.end(ctx, g, 'time'); if (key === 'solve' && g.sub === 'solve') g.late = true; // the host decides
  },
  base(ctx, g) { return { step: g.step, sub: g.sub, i: g.i, round: g.round, rounds: g.rounds, demo: ctx.demo, category: puzzle(ctx, g).category, rows: board(ctx, g), cost: VOWEL_COST, bonus: BONUS, rival: RIVAL, team: g.turn.team, player: up(ctx, g), picks: g.turn.picks, most: picks(ctx), last: g.last, over: g.over, late: g.late, value: g.sub === 'letter' ? WEDGES[g.spin.wedge] : null }; },
  ending(ctx, g) { return g.tries >= (ctx.demo ? 1 : TURNS) * g.order.length; }, // the last turn of the puzzle
  screen(ctx, g) {
    const text = puzzle(ctx, g).phrase.toUpperCase(); const v = { ...this.base(ctx, g), next: this.ending(ctx, g) ? null : following(g, g.turn.team), pots: ctx.teams.map((t) => ({ team: t.id, pot: pot(g, t.id), locked: !!g.guesses[t.id] })), gone: g.called.filter((c) => !text.includes(c)), angle: g.angle, spin: g.sub === 'spin' ? { from: g.spin.from, to: g.spin.to, secs: g.spin.secs, n: g.spin.n } : null };
    return g.step === 'solved' ? { ...v, result: g.result } : v;
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const who = ctx.player(v.player).name; const team = ctx.team(g.turn.team).name; const on = v.next ? ctx.team(v.next).name : null;
    const say = g.step === 'solved' ? [g.result.team ? `${ctx.player(g.result.player).name} solved it, so ${ctx.team(g.result.team).name} bank ${g.result.total}.` : 'Nobody solved it. That’s the answer.'] : { turn: g.turn.picks === 0 ? [`${who} is up for ${team}. The category is ${v.category}.`] : [`${who} can spin, buy a vowel for ${VOWEL_COST}, or solve.`], spin: ['Round and round it goes.'], letter: [`${who}, pick a consonant. It’s worth ${v.value} for every copy.`], last: [`That’s it for letters. ${who}, solve it now or pass.`], solve: [`${who}, what’s the answer?`], over: [on ? `${on}, you’re next.` : 'That was the last turn, so here’s the answer.'] }[g.sub];
    const go = on ? 'Pass to ' + on : 'Show the answer'; const next = g.step === 'solved' ? (g.round < g.rounds ? 'Next puzzle' : 'Finish the game') : { turn: consonantsLeft(ctx, g) ? 'Spin for ' + who : go, spin: 'Stop the wheel now', letter: 'Out of time: end the turn', last: go, solve: 'Wrong: end the turn', over: on ? on + ' are up' : 'Show the answer' }[g.sub];
    return { ...v, answer: puzzle(ctx, g).phrase, called: g.called, canSpin: canSpin(ctx, g), canBuy: canBuy(ctx, g), guesses: ctx.teams.filter((t) => g.guesses[t.id]).map((t) => ({ team: t.id, ...g.guesses[t.id], right: matches(g.guesses[t.id].text, puzzle(ctx, g).phrase) })), say, next };
  },
  // A phone never learns where the wheel will stop until it has stopped.
  phone(ctx, g, id) {
    const team = ctx.teamOf(id); const v = this.base(ctx, g); const out = { ...v, mine: g.guesses[team] || null, pot: pot(g, team), up: g.step === 'puzzle' && id === v.player, ours: g.turn.team === team, full: !hidden(ctx, g).length };
    if (g.step === 'solved') { const r = g.result; const own = r.rivals.find((x) => x.team === team); return { ...out, answer: puzzle(ctx, g).phrase, result: { team: r.team, player: r.player, pot: r.pot, total: r.total, rival: own ? own.right : null } }; }
    return out.up ? { ...out, called: g.called, canSpin: canSpin(ctx, g), canBuy: canBuy(ctx, g), canPass: canPass(ctx, g) } : out;
  },
  secrets(ctx, g) {
    if (g.step !== 'puzzle') return []; const text = puzzle(ctx, g).phrase; const same = (a, b) => tidy(a) === tidy(b); const typed = (t) => ctx.players.filter((p) => g.guesses[p.team] && same(g.guesses[p.team].text, t)).map((p) => p.id);
    const full = !hidden(ctx, g).length; return [...(full ? [] : [{ text, except: typed(text) }]), ...Object.values(g.guesses).filter((x) => tidy(x.text).length > 6 && !(full && same(x.text, text))).map((x) => ({ text: x.text, except: typed(x.text) })), ...(g.sub === 'spin' ? [{ text: '"to":', except: ['screen'] }, { text: '"wedge"' }, { text: '"angle"', except: ['screen'] }] : [])];
  },
  bot(ctx, g, id) {
    if (g.step !== 'puzzle') return null; const team = ctx.teamOf(id); const left = hidden(ctx, g); const { phrase } = puzzle(ctx, g);
    if (id !== up(ctx, g)) return team !== g.turn.team && !g.guesses[team] && g.sub !== 'solve' && left.length && ctx.rand() < 0.12 ? { type: 'GUESS', payload: { value: ctx.rand() < 0.4 ? phrase.toLowerCase() : 'no idea at all' } } : null;
    if (g.sub === 'letter') { const all = [...'BCDFGHJKLMNPQRSTVWXYZ'].filter((c) => !g.called.includes(c)); const good = left.filter((c) => !isVowel(c)); return { type: 'LETTER', payload: { letter: ctx.pick(ctx.rand() < 0.7 && good.length ? good : all) } }; }
    const sure = left.length * 2 < new Set(phrase).size; if (g.sub === 'last') return { type: ctx.rand() < (sure ? 0.9 : 0.4) ? 'SOLVE' : 'PASS', payload: {} }; if (g.sub !== 'turn') return null; if (sure && ctx.rand() < 0.6) return { type: 'SOLVE', payload: {} };
    const vowels = [...VOWELS].filter((c) => !g.called.includes(c)); if (canBuy(ctx, g) && vowels.length && ctx.rand() < 0.25) return { type: 'LETTER', payload: { letter: ctx.pick(vowels) } }; return { type: canSpin(ctx, g) && ctx.rand() < 0.92 ? 'SPIN' : 'SOLVE', payload: {} };
  },
  hostBot(ctx, g) { if (g.step === 'puzzle' && g.sub === 'solve') return { type: ctx.rand() < 0.5 ? 'RIGHT' : 'WRONG' }; return g.step === 'puzzle' && g.sub === 'turn' && ctx.rand() < 0.2 ? { type: 'SOLVE' } : { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
