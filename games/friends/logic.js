'use strict';
/* Friends or Foes: one player on stage types the right answer, a wrong one or the word "blank". Every other team is a foe and guesses which.
 * Teammates secretly back them or don't. A round is a turn on stage for every team. */
const KINDS = ['right', 'wrong', 'blank']; const BONUS = 50;
// How typed text counts. phone.js has the same few lines so it can say so while they type, and a test keeps the two in step.
const squash = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
function classify(typed, answer, accept) { if (!String(typed ?? '').trim()) return 'blank'; const t = squash(typed); return t && [answer, ...(accept || [])].some((x) => squash(x) === t) ? 'right' : t === 'blank' ? 'blank' : 'wrong'; }
const quiz = (ctx, g) => ctx.content.questions[g.q];
const countOf = (ctx, g) => classify(g.typed, quiz(ctx, g).a, quiz(ctx, g).accept);
// Foes and friends are whoever is here while the clock runs. Once it stops, they are the ones who were scored.
const foesOf = (ctx, g) => (g.result ? g.result.foes : ctx.teams.filter((t) => t.id !== g.on.team).flatMap((t) => ctx.playersOf(t.id)).map((p) => p.id));
const friendsOf = (ctx, g) => (g.result ? g.result.friends : ctx.playersOf(g.on.team).map((p) => p.id).filter((id) => id !== g.on.player));
const roleOf = (ctx, g, id) => (id === g.on.player ? 'stage' : ctx.teamOf(id) === g.on.team ? 'friend' : 'foe');
const roll = (ctx, g, id) => { let r = 0; for (let k = ctx.players.findIndex((p) => p.id === id) + g.i * 5; k >= 0; k--) r = ctx.rand(); return r; };
const roundsLeft = (ctx, waiting) => Math.floor(Math.max(0, ctx.left('questions') - waiting) / ctx.teams.length);

module.exports = {
  id: 'friends', name: 'Friends or Foes', silent: true, size: 'big', minPlayers: 4, classify,
  settings: { rounds: { label: 'Rounds', unit: 'round', value: 2, min: 1, max: 9 }, secs: { label: 'Seconds to answer', value: 25, min: 10, max: 60, step: 5 } },
  init(ctx) {
    const g = { step: 'call', i: -1, round: 0, rounds: ctx.demo ? 1 : Math.min(ctx.settings.rounds, Math.max(1, roundsLeft(ctx, 0) || Math.floor(ctx.content.questions.length / ctx.teams.length))), waiting: [], been: {}, on: null, q: null, bonus: null, typed: '', locked: false, guesses: {}, backs: {}, result: null, done: false };
    this.nextRound(ctx, g); return g;
  },
  mostRounds: (ctx, g) => g.round + roundsLeft(ctx, g.waiting.length),
  nextRound(ctx, g) { g.round += 1; g.waiting = ctx.teams.map((t) => t.id); if (ctx.demo) g.waiting = [ctx.pick(g.waiting)]; this.call(ctx, g); },
  // Team and player are both picked here, as the turn begins, so nobody can plan a signal. Nobody goes again until their teammates have been.
  call(ctx, g) {
    const team = ctx.pick(g.waiting); const turns = (p) => g.been[p.id] || 0; const here = ctx.playersOf(team); const least = Math.min(...here.map(turns)); const player = ctx.pick(here.filter((p) => turns(p) === least)).id; g.been[player] = least + 1; g.i += 1;
    Object.assign(g, { step: 'call', waiting: g.waiting.filter((t) => t !== team), on: { team, player }, q: ctx.deal('questions'), bonus: ctx.pick(KINDS), typed: '', locked: false, guesses: {}, backs: {}, result: null }); ctx.timer.clear(); ctx.fx('drum');
  },
  host(ctx, g, type) {
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'call') { g.step = 'guess'; ctx.timer.start('guess', ctx.settings.secs); ctx.fx('reveal'); return; }
    if (g.step === 'guess') return this.close(ctx, g);
    if (g.step === 'foes') { g.step = 'friends'; ctx.fx('whoosh'); return; }
    if (g.step === 'friends') { g.step = 'truth'; ctx.fx('drum'); return; }
    if (g.step === 'truth') return this.pay(ctx, g);
    if (g.waiting.length) this.call(ctx, g); else if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true;
  },
  // Works out the turn, but keeps it to itself until each part is shown.
  close(ctx, g) {
    const truth = countOf(ctx, g); const foes = foesOf(ctx, g); const friends = friendsOf(ctx, g); const read = foes.filter((id) => g.guesses[id] === truth).length; const backers = friends.filter((id) => g.backs[id] === 'back').length;
    const times = 1 + (friends.length ? backers / friends.length : 0); const part = ((50 * (foes.length - read) - 100 * read) / foes.length) * times; const bonus = truth === g.bonus ? BONUS : 0; const points = ctx.fair.round5(part + bonus);
    const gains = Object.fromEntries(ctx.teams.filter((t) => t.id !== g.on.team).map((t) => [t.id, ctx.fair.round5(ctx.fair.average(ctx.playersOf(t.id).map((p) => (g.guesses[p.id] === truth ? 50 : 0))))]));
    g.result = { truth, foes, friends, read, backers, times, bonus, part: points - bonus, points, gains }; g.step = 'foes'; ctx.timer.clear(); ctx.fx('whoosh');
  },
  pay(ctx, g) {
    const r = g.result; const who = ctx.player(g.on.player).name; g.step = 'points'; ctx.award(g.on.team, r.points, 'Friends or Foes: ' + who + ' on stage'); Object.entries(r.gains).forEach(([t, n]) => ctx.award(Number(t), n, 'Friends or Foes: reading ' + who)); ctx.fx(r.points > 0 ? 'fanfare' : r.points < 0 ? 'wrong' : 'pop');
  },
  player(ctx, g, id, type, p) {
    const role = roleOf(ctx, g, id); if (!['TYPE', 'GUESS', 'BACK'].includes(type)) ctx.fail('That button does nothing right now.'); if (g.step !== 'guess') ctx.fail(g.step === 'call' ? 'Wait for the question.' : 'Too late, time’s up.');
    if (type === 'TYPE') { if (role !== 'stage') ctx.fail('Only the player on stage types.'); const v = ctx.text(p.value, 30); if (!v) ctx.fail('Type something first.'); g.typed = v; g.locked = true; return; }
    if (role === 'stage') ctx.fail('You’re on stage. Type your answer.');
    if (type === 'GUESS') { if (role !== 'foe') ctx.fail('That’s your friend up there. Back them or don’t.'); if (!KINDS.includes(p.value)) ctx.fail('Pick right, wrong or blank.'); g.guesses[id] = p.value; return; }
    if (role !== 'friend') ctx.fail('You’re a foe. Guess what they typed.'); if (p.value !== 'back' && p.value !== 'dont') ctx.fail('Back them or don’t.'); g.backs[id] = p.value;
  },
  // Only the clock or the host ends it. If it stopped once everyone was in, people would know when the player had typed.
  timeUp(ctx, g, key) { if (key === 'guess' && g.step === 'guess') this.close(ctx, g); },

  screen(ctx, g) {
    const at = (...steps) => steps.includes(g.step); const r = g.result; const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, turn: (ctx.demo ? 1 : ctx.teams.length) - g.waiting.length, turns: ctx.demo ? 1 : ctx.teams.length, on: g.on }; if (at('call')) return out;
    Object.assign(out, { q: quiz(ctx, g).q, bonus: g.bonus, foes: foesOf(ctx, g).map((id) => ({ id, ...(at('guess') ? { in: !!g.guesses[id] } : { guess: g.guesses[id] || null }) })), friends: friendsOf(ctx, g).map((id) => ({ id, ...(at('guess') ? { in: !!g.backs[id] } : {}), ...(at('friends', 'truth', 'points') ? { back: g.backs[id] === 'back' } : {}) })) });
    if (at('friends', 'truth', 'points')) out.times = r.times; if (at('truth', 'points')) Object.assign(out, { a: quiz(ctx, g).a, typed: g.typed, truth: r.truth }); if (at('points')) Object.assign(out, { read: r.read, points: r.points, part: r.part, gains: r.gains, took: r.bonus > 0 }); return out;
  },
  hostView(ctx, g) {
    const who = ctx.player(g.on.player).name; const team = ctx.team(g.on.team).name; const r = g.result; const loud = { right: 'the right answer', wrong: 'a wrong answer', blank: 'blank' };
    const say = {
      call: [`On stage next, from ${team}: ${who}!`, `Come up with your phone, ${who}, and don’t let anyone see it.`], guess: [quiz(ctx, g).q, `The 50-point bonus is on ${loud[g.bonus]}.`, 'Foes, read their face. Friends, back them or don’t.'], foes: ['Time’s up! Here’s what the foes think.', `Ask one of them why. ${who}, keep a straight face.`],
      friends: r && !r.friends.length ? ['There’s no teammate here to back them today.'] : [r && r.backers ? `And ${team}? Did they trust their own friend?` : `Not one friend backed ${who}. Awkward.`], truth: [`So, ${who}, what did you type?`], points: r ? [r.points > 0 ? `That’s ${r.points} for ${team}!` : r.points < 0 ? `That costs ${team} ${-r.points}.` : `Nothing for ${team} this time.`] : [],
    }[g.step];
    const next = { call: 'Show the question', guess: 'Stop the clock', foes: 'Show who backed them', friends: 'Show what they typed', truth: 'Show the points', points: g.waiting.length ? 'Next player' : g.round < g.rounds ? 'Round ' + (g.round + 1) : 'Finish the game' }[g.step];
    return { ...this.screen(ctx, g), say, next, q: quiz(ctx, g).q, a: quiz(ctx, g).a, accept: quiz(ctx, g).accept || [], bonus: g.bonus, foeIds: foesOf(ctx, g), friendIds: friendsOf(ctx, g), guesses: g.guesses, backs: g.backs, typed: g.typed, locked: g.locked, counts: g.locked || r ? countOf(ctx, g) : null };
  },
  phone(ctx, g, id) {
    const role = roleOf(ctx, g, id); const out = { step: g.step, i: g.i, role, on: g.on }; if (g.step === 'call') return out; const q = quiz(ctx, g); Object.assign(out, { q: q.q, bonus: g.bonus });
    if (role === 'stage') Object.assign(out, { box: `${ctx.demo ? 'demo' : 'play'}-${g.i}-${g.q}`, a: q.a, accept: q.accept || [], typed: g.typed, locked: g.locked }); else out.mine = (role === 'foe' ? g.guesses[id] : g.backs[id]) || null; if (g.step !== 'points') return out;
    const r = g.result; const counted = role === 'foe' ? r.foes.includes(id) : true; return { ...out, truth: r.truth, points: role === 'foe' ? r.gains[ctx.teamOf(id)] : r.points, ok: role === 'foe' && counted ? g.guesses[id] === r.truth : null, fooled: r.foes.length - r.read, many: r.foes.length };
  },
  secrets(ctx, g) {
    const at = (...steps) => steps.includes(g.step); if (at('points')) return []; const q = quiz(ctx, g); const star = [g.on.player]; const out = []; if (at('call')) out.push(q.q, '"bonus":'); if (at('call', 'guess')) out.push('"guess":'); if (at('call', 'guess', 'foes')) out.push('"back":', '"times":');
    if (!at('truth')) {
      out.push({ text: '"typed":', except: star }, { text: '"locked":', except: star }, '"truth":', '"counts":'); const plain = (q.q + JSON.stringify(KINDS) + ' stage friends foes guess bonus blank').toLowerCase();
      [q.a, ...(q.accept || [])].filter((x) => !plain.includes(x.toLowerCase())).forEach((x) => out.push({ text: `"${x}"`, except: star })); if (g.typed && !KINDS.includes(g.typed.toLowerCase())) out.push({ text: `"${g.typed}"`, except: star });
    }
    out.push('"points":', '"gains":', '"read":', '"fooled":', '"ok":'); const mine = { ...(at('call', 'guess') ? g.guesses : {}), ...(at('call', 'guess', 'foes') ? g.backs : {}) }; Object.keys(mine).forEach((id) => out.push({ text: `"mine":"${mine[id]}"`, except: ctx.players.filter((p) => mine[p.id] === mine[id]).map((p) => p.id) })); return out;
  },
  bot(ctx, g, id) {
    if (g.step !== 'guess') return null; const role = roleOf(ctx, g, id); const r = roll(ctx, g, id); if (role === 'stage') return g.locked ? null : { type: 'TYPE', payload: { value: r < 0.36 ? quiz(ctx, g).a : r < 0.72 ? ['my uncle', 'gravy', 'a sad elf', 'Dave'][Math.floor(r * 100) % 4] : 'blank' } };
    if (role === 'friend') return g.backs[id] ? null : { type: 'BACK', payload: { value: r < 0.6 ? 'back' : 'dont' } }; return g.guesses[id] ? null : { type: 'GUESS', payload: { value: KINDS[Math.floor(r * 3)] } };
  },
  hostBot() { return { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
