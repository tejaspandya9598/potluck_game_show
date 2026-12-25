'use strict';
/* Bank or Bust: each team gets two minutes of quick questions, last place first, with teammates taking turns.
 * Right answers in a row climb the ladder. Only points a player banks are kept. A round is a turn for every team.
 * The demo is one short turn shared by a player from each team; what someone banks goes to their own team. */
const STEPS = [10, 25, 50, 100, 150, 225, 300]; // then 100 more each time
const LEVELS = [1, 2, 1, 2, 3, 1, 2, 1, 2, 1, 3, 2, 1, 2, 1, 2, 3]; // every turn starts here again, so every team climbs through the same mix. 7, 7 and 3 use the list up evenly.
const PER_TURN = 30; // questions to keep ready for one turn
const CLOSEST = 25; const WITHIN = 50; const BIGGEST_GUESS = 9999; const SETTLE = 700; // SETTLE: ms after the bell before an answer can be given
const worth = (rung) => (rung < 1 ? 0 : STEPS[rung - 1] ?? STEPS.at(-1) + 100 * (rung - STEPS.length));
const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));

// Who takes turns, and who is up. Someone marked away is skipped and keeps their place in the order.
const crew = (ctx, g) => (ctx.demo ? ctx.teams.map((t) => ctx.playersOf(t.id)[0].id) : ctx.players.filter((p) => p.team === g.team).map((p) => p.id));
const line = (ctx, g) => (ctx.demo ? crew(ctx, g) : ctx.playersOf(g.team).map((p) => p.id));
function after(ctx, g, id) { const all = crew(ctx, g); const here = line(ctx, g); const k = all.indexOf(id); for (let n = 1; n <= all.length; n++) if (here.includes(all[(k + n) % all.length])) return all[(k + n) % all.length]; return here[0]; }
const upNow = (ctx, g) => (line(ctx, g).includes(g.up) ? g.up : after(ctx, g, g.up));
const rivals = (ctx, g) => (ctx.demo ? [] : ctx.teams.filter((t) => t.id !== g.team));
const banked = (g) => Object.values(g.banks).reduce((a, b) => a + b, 0);
// The closest guess, and every tie, wins. With only one rival, closest would always be them, so they must be within 50.
const limit = (ctx) => (ctx.teams.length > 2 ? null : WITHIN);
function closest(ctx, g) {
  const total = banked(g); const rows = rivals(ctx, g).map((t) => { const x = g.guesses[t.id]; return { team: t.id, guess: x ? x.n : null, off: x ? Math.abs(x.n - total) : null }; });
  const best = Math.min(...rows.filter((r) => r.off !== null).map((r) => r.off)); return rows.map((r) => ({ ...r, won: r.off !== null && r.off === best && (limit(ctx) === null || r.off <= limit(ctx)) })).sort((a, b) => (a.off ?? Infinity) - (b.off ?? Infinity));
}

module.exports = {
  id: 'bank', name: 'Bank or Bust', silent: false, size: 'big', minPlayers: 4, STEPS, LEVELS, worth,
  settings: { rounds: { label: 'Rounds', unit: 'round', value: 1, min: 1, max: 3 }, seconds: { label: 'Seconds for each team', value: (ctx) => (ctx.demo ? 45 : 120), min: 30, max: 240, step: 15 } },
  init(ctx) {
    const enough = Math.floor(ctx.left('questions') / (PER_TURN * ctx.teams.length)); const g = { round: 0, rounds: ctx.demo ? 1 : Math.max(1, Math.min(ctx.settings.rounds, enough)), i: 0, done: false };
    this.nextRound(ctx, g); return g;
  },
  mostRounds(ctx, g) { const still = g.order.length - g.turn - (g.step === 'total' ? 1 : 0); return g.round + Math.max(0, Math.floor((ctx.left('questions') - still * PER_TURN) / (PER_TURN * g.order.length))); },
  nextRound(ctx, g) { g.round += 1; g.order = ctx.demo ? [null] : ctx.fair.lastFirst(ctx); g.turn = 0; this.ready(ctx, g); },
  ready(ctx, g) {
    g.i += 1; Object.assign(g, { step: ctx.demo ? 'ready' : 'guess', team: g.order[g.turn], guesses: {}, banks: {}, rung: 0, asked: 0, right: 0, q: null, ev: null, lost: 0, misses: 0, at: ctx.now });
    const all = crew(ctx, g); g.up = all[(g.round - 1) % all.length]; g.up = upNow(ctx, g); ctx.timer.clear();
  },
  ask(ctx, g) { const level = LEVELS[g.asked % LEVELS.length]; g.q = ctx.deal('questions', (x) => x.level === level); g.i += 1; },
  happened(ctx, g, kind, more) { g.ev = { k: ((g.ev && g.ev.k) || 0) + 1, kind, who: upNow(ctx, g), from: g.rung, ...more }; },

  host(ctx, g, type, p) {
    if (type === 'RIGHT' || type === 'WRONG' || type === 'PASS') return this.judge(ctx, g, type.toLowerCase(), p);
    if (type === 'BANK') return this.bank(ctx, g); // for a player whose phone has died
    if (type === 'END') { if (g.step !== 'quiz') ctx.fail('No clock is running.'); ctx.fx('time'); return this.bell(ctx, g); }
    if (type === 'GIVE') return this.give(ctx, g);
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'guess' || g.step === 'ready') { g.step = 'quiz'; this.ask(ctx, g); ctx.timer.start('turn', ctx.settings.seconds); ctx.fx('start'); return; }
    if (g.step === 'quiz') ctx.fail('Tap Right, Wrong or Pass. The clock ends the turn.');
    if (g.step === 'bell') { g.lost = worth(g.rung); return this.total(ctx, g); }
    if (g.turn + 1 < g.order.length) { g.turn += 1; this.ready(ctx, g); ctx.fx('whoosh'); return; }
    if (g.round < g.rounds) { this.nextRound(ctx, g); ctx.fx('whoosh'); } else g.done = true;
  },
  judge(ctx, g, kind, p) {
    if (g.step !== 'quiz') ctx.fail(g.step === 'bell' ? 'Time is up. Did it beat the bell?' : 'Start the clock first.');
    if (p.i !== undefined && p.i !== g.i) ctx.fail('That question has already been judged.'); // a second tap meant for the last one
    const a = ctx.content.questions[g.q].a; if (kind === 'right') { this.happened(ctx, g, kind, { amount: worth(g.rung + 1) }); g.rung += 1; g.right += 1; } else { this.happened(ctx, g, kind, { amount: worth(g.rung), was: a }); g.rung = 0; g.misses += 1; }
    g.up = after(ctx, g, upNow(ctx, g)); g.asked += 1; this.ask(ctx, g); ctx.fx(kind === 'right' ? 'right' : 'wrong');
  },
  bank(ctx, g) {
    if (g.step !== 'quiz') ctx.fail(g.step === 'guess' || g.step === 'ready' ? 'The clock hasn’t started yet.' : 'Too late. The clock has run out.'); if (!g.rung) ctx.fail('There’s nothing to bank yet.');
    const amount = worth(g.rung); this.save(ctx, g, amount); this.happened(ctx, g, 'bank', { amount }); g.rung = 0; ctx.fx('bank');
  },
  save(ctx, g, amount) { const team = ctx.teamOf(upNow(ctx, g)); g.banks[team] = (g.banks[team] || 0) + amount; },
  // The clock has run out in the middle of a question. It doesn't count, unless the host says the right answer came first.
  bell(ctx, g) { g.step = 'bell'; g.at = ctx.now; ctx.timer.clear(); },
  give(ctx, g) {
    if (g.step !== 'bell') ctx.fail('You can only do that when time is up.'); if (ctx.now - g.at < SETTLE) ctx.fail('Time just ran out. Check, then tap again.');
    const amount = worth(g.rung + 1); this.save(ctx, g, amount); this.happened(ctx, g, 'give', { amount }); g.right += 1; g.asked += 1; g.rung = 0; this.total(ctx, g);
  },
  total(ctx, g) {
    g.step = 'total'; g.i += 1; ctx.timer.clear(); Object.entries(g.banks).forEach(([team, n]) => ctx.award(Number(team), n, 'Bank or Bust'));
    closest(ctx, g).filter((r) => r.won).forEach((r) => ctx.award(r.team, CLOSEST, 'Bank or Bust: closest guess')); ctx.fx(banked(g) ? 'drum' : 'wrong');
  },
  player(ctx, g, id, type, p) {
    if (type === 'BANK') { if (g.step === 'quiz' && id !== upNow(ctx, g)) ctx.fail(`It’s ${ctx.player(upNow(ctx, g)).name}’s question now.`); if (g.step !== 'quiz' && !crew(ctx, g).includes(id)) ctx.fail('That button does nothing right now.'); return this.bank(ctx, g); }
    if (type !== 'GUESS') ctx.fail('That button does nothing right now.'); const team = ctx.teamOf(id);
    if (g.step !== 'guess') ctx.fail('Too late. Guesses are closed.'); if (team === g.team) ctx.fail('That’s your own team. Save your brain for the questions.');
    const old = g.guesses[team]; if (old) ctx.fail(`${ctx.player(old.by).name} already locked in ${old.n}.`);
    if (typeof p.value !== 'number' || !Number.isInteger(p.value) || p.value < 0 || p.value > BIGGEST_GUESS) ctx.fail('Type a whole number.'); g.guesses[team] = { n: p.value, by: id }; ctx.fx('lock');
  },
  timeUp(ctx, g, key) { if (key === 'turn' && g.step === 'quiz') this.bell(ctx, g); },

  screen(ctx, g) {
    const up = upNow(ctx, g); const v = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, turn: g.turn, turns: g.order.length, team: g.team, up, line: this.order(ctx, g), then: after(ctx, g, up), rung: g.rung, worth: worth(g.rung), steps: Array.from({ length: Math.max(9, g.rung + 4) }, (_, n) => worth(n + 1)), bank: banked(g), seconds: ctx.settings.seconds, within: limit(ctx), misses: g.misses, ev: g.ev };
    if (g.step === 'guess') return { ...v, locked: Object.keys(g.guesses).map(Number), rivals: rivals(ctx, g).map((t) => t.id) };
    return g.step === 'total' ? { ...v, lost: g.lost, right: g.right, asked: g.asked, rows: closest(ctx, g), banks: ctx.demo ? ctx.teams.map((t) => ({ team: t.id, amount: g.banks[t.id] || 0 })) : null } : v;
  },
  order(ctx, g) { const here = line(ctx, g); const k = here.indexOf(upNow(ctx, g)); return here.map((_, n) => here[(k + n) % here.length]); }, // from whoever is up
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const name = (id) => ctx.player(id).name; const team = g.team && ctx.team(g.team).name; const secs = v.seconds === 120 ? 'two minutes' : v.seconds + ' seconds'; const risk = worth(g.rung);
    if (g.step === 'ready') return { ...v, say: [`One player from each team takes turns: ${list(v.line.map(name))}. The rest of you, watch.`, `You have ${secs} of very easy questions. Tap Bank before your question to keep the points.`], next: `Start the ${secs}` };
    if (g.step === 'guess') return { ...v, say: [`${team} ${g.turn ? 'are up next' : 'are up first'}. The order is ${list(v.line.map(name))}. Nobody helps.`, `Everyone else, agree on how many points they’ll bank. The closest team wins ${CLOSEST}${limit(ctx) === null ? '' : `, if it’s within ${WITHIN}`}.`], next: `Start the ${secs}` };
    if (g.step === 'total') {
      const win = v.rows.filter((r) => r.won).map((r) => ctx.team(r.team).name); const next = g.turn + 1 < g.order.length;
      return { ...v, say: [`${team || 'Together you'} banked ${v.bank}${g.lost ? `, and ${g.lost} went with the bell` : ''}.`, ...(win.length ? [`${list(win)} guessed closest: +${CLOSEST}${win.length > 1 ? ' each' : ''}.`] : v.rows.length ? ['Nobody wins the guess.'] : [])], next: next ? 'Next team: ' + ctx.team(g.order[g.turn + 1]).name : g.round < g.rounds ? 'The next round' : ctx.demo ? 'Finish the demo' : 'Finish the game' };
    }
    const q = ctx.content.questions[g.q]; const out = { ...v, q: q.q, a: q.a, number: g.asked + 1, after: worth(g.rung + 1), name: name(v.up) };
    return g.step === 'quiz' ? { ...out, next: 'Right, Wrong or Pass?' } : { ...out, next: 'Too late. Show the total' };
  },
  phone(ctx, g, id) {
    const up = upNow(ctx, g); const seat = this.order(ctx, g).indexOf(id); const mine = ctx.teamOf(id); const guess = g.guesses[mine]; const v = { step: g.step, i: g.i, round: g.round, turn: g.turn, team: g.team, ours: ctx.demo ? seat >= 0 : mine === g.team, seat, up, me: up === id, rung: g.rung, worth: worth(g.rung), bank: banked(g), mine: guess ? guess.n : null, by: guess ? guess.by : null, within: limit(ctx) };
    if (g.step === 'quiz') return { ...v, just: g.ev && g.ev.who === id ? { kind: g.ev.kind, amount: g.ev.amount } : null };
    if (g.step !== 'total') return v; const row = closest(ctx, g).find((r) => r.team === mine); return { ...v, lost: g.lost, off: row ? row.off : null, won: !!row && row.won };
  },
  // Only the iPad gets the question, its answer, or anyone else's guess.
  secrets(ctx, g) { return [...(g.step === 'quiz' || g.step === 'bell' ? [ctx.content.questions[g.q].q, '"q":', '"a":'] : []), ...(g.step === 'total' ? [] : ['"guesses":', '"rows":'])]; },
  bot(ctx, g, id) {
    if (g.step === 'guess' && ctx.teamOf(id) !== g.team && !g.guesses[ctx.teamOf(id)]) return { type: 'GUESS', payload: { value: ctx.pick([0, 50, 100, 175, 250, 400]) } };
    return g.step === 'quiz' && upNow(ctx, g) === id && g.rung >= ctx.pick([2, 3, 4, 6, 9]) ? { type: 'BANK' } : null;
  },
  hostBot(ctx, g) {
    if (g.step === 'bell') return ctx.rand() < 0.4 ? { type: 'GIVE' } : { type: 'NEXT' }; if (g.step !== 'quiz') return { type: 'NEXT' }; if (g.asked >= (g.turn ? 6 : 9)) return { type: 'END' };
    const r = ctx.rand(); return { type: r < 0.76 ? 'RIGHT' : r < 0.9 ? 'WRONG' : 'PASS', payload: { i: g.i } };
  },
  finished(g) { return g.done; },
};
