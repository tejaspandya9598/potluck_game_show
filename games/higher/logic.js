'use strict';
/* Higher or Lower: two from every team see a topic and secretly choose to play or sit out, then say if the real number is above or below the line.
 * A round is one fact. After the last round the host may ask one last question for half of each team's winnings. That one isn't a round. */
const FULL = 5; // points grow up to round 5, and every extra round is worth the same as that one
const fmt = (v, unit) => {
  const u = String(unit || '').trim(); const year = /^years?$/i.test(u) && v >= 1000 && v <= 2100;
  const n = year ? String(v) : v >= 1e6 && v % 1e5 === 0 ? v / 1e6 + ' million' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (/^(\$|dollars?|US dollars)$/i.test(u)) return '$' + n; return year || !u ? n : /^(%|percent)$/i.test(u) ? n + '%' : n + ' ' + u;
};
// The same number in pieces, so the big screen can roll it: $ or % go with it, any other unit is a word of its own.
const pieces = (unit) => { const u = String(unit || '').trim(); const money = /^(\$|dollars?|US dollars)$/i.test(u); const share = /^(%|percent)$/i.test(u); return { pre: money ? '$' : '', post: share ? '%' : '', word: money || share ? '' : u }; };
const fact = (ctx, g) => ctx.content.facts[g.fact];
const dir = (f) => (f.value > f.line ? 'higher' : 'lower');
const isLast = (g) => g.sub === 'last';
const worth = (ctx, g) => ctx.settings.first + ctx.settings.step * (Math.min(g.round, FULL) - 1);
const stake = (ctx, g, team) => ctx.fair.round5(g.score[team] / 2);
// On the last question a team at zero or below has nothing to risk, so it only plays along.
const idle = (g, team) => isLast(g) && g.score[team] <= 0;
// Who is up for a team right now. Anyone away is skipped, and a teammate steps in only if nobody else is left.
function upOf(ctx, g, team) {
  if (!['vote', 'ask'].includes(g.step)) return g.up[team]; const here = ctx.playersOf(team).map((p) => p.id); const on = g.up[team].filter((id) => here.includes(id)); return on.length ? on : here.slice(0, g.up[team].length);
}
const voters = (ctx, g) => ctx.teams.filter((t) => !idle(g, t.id)).flatMap((t) => upOf(ctx, g, t.id));
const players = (ctx, g) => ctx.teams.filter((t) => g.teams[t.id] && g.teams[t.id].play).flatMap((t) => upOf(ctx, g, t.id));
const awaited = (ctx, g) => { const real = players(ctx, g); return real.length ? real : ctx.active.map((p) => p.id); };

// The next fact. A coin decides whether it goes higher or lower, so nothing that came before says anything about it.
// Easy, medium and hard take turns in a random order, and a topic isn't used twice.
function nextFact(ctx, g) {
  const all = ctx.content.facts; if (!g.levels.length) g.levels = ctx.shuffle([1, 2, 3]); const level = g.levels.shift(); const way = ctx.rand() < 0.5 ? 'higher' : 'lower';
  const topic = (f) => String(f.topic).trim().toLowerCase(); const old = new Set(g.dealt.map((i) => topic(all[i]))); const free = all.map((_, i) => i).filter((i) => !g.dealt.includes(i) && !old.has(topic(all[i])));
  const best = [(f) => dir(f) === way && (f.level || 2) === level, (f) => dir(f) === way, (f) => (f.level || 2) === level, () => true].map((ok) => free.filter((i) => ok(all[i]))).find((list) => list.length) || [];
  const i = ctx.deal('facts', (_, k) => best.includes(k)); g.dealt.push(i); return i;
}
// Robots would all roll the same number, so each takes its own turn at the dice.
const roll = (ctx, g, id) => { let r = 0; for (let k = ctx.players.findIndex((p) => p.id === id) + g.i * 5; k >= 0; k--) r = ctx.rand(); return r; };

module.exports = {
  id: 'higher', name: 'Higher or Lower', silent: true, size: 'big', minPlayers: 4, fmt,
  settings: {
    rounds: { label: 'Rounds', unit: 'round', value: 5, min: 1, max: 16 }, first: { label: 'Points for round 1', value: 40, min: 20, max: 200, step: 20 }, step: { label: 'Extra points each round, up to round 5', value: 20, min: 0, max: 100, step: 20 },
    vote: { label: 'Seconds to choose', value: 12, min: 5, max: 60, step: 1 }, answer: { label: 'Seconds to answer', value: 20, min: 5, max: 60, step: 5 },
  },
  init(ctx) {
    const have = ctx.left('facts') || ctx.content.facts.length;
    const g = { step: 'vote', sub: '', i: -1, round: 0, rounds: ctx.demo ? 1 : Math.max(1, Math.min(ctx.settings.rounds, have)), fact: null, dealt: [], levels: [], up: {}, votes: {}, teams: {}, guesses: {}, result: null, score: Object.fromEntries(ctx.teams.map((t) => [t.id, 0])), hadLast: false, auto: 0, done: false };
    this.nextRound(ctx, g); return g;
  },
  mostRounds: (ctx, g) => g.round + ctx.left('facts'),
  nextRound(ctx, g) { g.round += 1; this.topic(ctx, g, ''); },
  topic(ctx, g, sub) {
    ctx.teams.forEach((t) => { g.score[t.id] = g.score[t.id] || 0; }); g.i += 1;
    Object.assign(g, { step: 'vote', sub, fact: nextFact(ctx, g), up: ctx.fair.sameNumberUp(ctx, g.i, { even: true }), votes: {}, teams: {}, guesses: {}, result: null }); ctx.timer.start('vote', ctx.settings.vote); ctx.fx(sub ? 'fanfare' : 'whoosh');
  },
  // Why the last question can't be asked right now, or null if it can.
  noLast(ctx, g) {
    if (ctx.demo) return 'There’s no last question in the demo.'; if (g.hadLast) return 'The last question has already been asked.'; if (g.step !== 'result' || g.round < g.rounds) return 'You can ask it once the last round is scored.';
    if (!Object.values(g.score).some((n) => n > 0)) return 'No team has any winnings to risk.'; return ctx.left('facts') > 0 ? null : 'That’s every question this game has.';
  },
  host(ctx, g, type) {
    if (type === 'LAST') { const no = this.noLast(ctx, g); if (no) ctx.fail(no); g.hadLast = true; return this.topic(ctx, g, 'last'); }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (ctx.now - g.auto < 600) return; // the last player's tap had just moved it on, so the host already sees what they asked for: don't skip a step
    if (g.step === 'vote') return this.choices(ctx, g);
    if (g.step === 'choices') { g.step = 'ask'; ctx.timer.start('answer', ctx.settings.answer); ctx.fx('reveal'); return; }
    if (g.step === 'ask') return this.truth(ctx, g);
    if (g.step === 'truth') return this.settle(ctx, g);
    if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true;
  },
  // Not choosing counts as sitting out, so a team plays only when more than half of those who are up chose to.
  choices(ctx, g) {
    ctx.teams.forEach((t) => { const up = upOf(ctx, g, t.id); const yes = up.filter((id) => g.votes[id] === 'play').length; g.up[t.id] = up; g.teams[t.id] = { play: !idle(g, t.id) && yes > up.length / 2, split: yes > 0 && yes === up.length / 2 }; });
    g.step = 'choices'; ctx.timer.clear(); ctx.fx('drum');
  },
  truth(ctx, g) { ctx.teams.forEach((t) => { g.up[t.id] = upOf(ctx, g, t.id); }); g.step = 'truth'; ctx.timer.clear(); ctx.fx('drum'); },
  settle(ctx, g) {
    const good = dir(fact(ctx, g)); const last = isLast(g); g.result = {};
    ctx.teams.filter((t) => g.teams[t.id].play).forEach((t) => {
      const up = g.up[t.id]; const right = up.filter((id) => g.guesses[id] === good).length; const how = right > up.length / 2 ? 'win' : right === up.length / 2 ? 'tie' : 'lose'; const full = last ? stake(ctx, g, t.id) : worth(ctx, g);
      const delta = ctx.award(t.id, { win: full, tie: last ? 0 : -full / 4, lose: -full }[how], 'Higher or Lower: ' + (last ? 'last question' : 'round ' + g.round)); g.score[t.id] += delta; g.result[t.id] = { how, delta };
    });
    g.step = 'result'; const all = Object.values(g.result); ctx.fx(all.some((r) => r.how === 'win') ? 'right' : all.length ? 'wrong' : 'pop');
  },
  player(ctx, g, id, type, p) {
    const team = ctx.teamOf(id); const up = upOf(ctx, g, team).includes(id);
    if (type === 'VOTE') {
      if (g.step !== 'vote') ctx.fail('Too late, the choices are in.'); if (idle(g, team)) ctx.fail('Your team has nothing to risk, so just play along.'); if (!up) ctx.fail('You’re resting this one.'); if (p.value !== 'play' && p.value !== 'sit') ctx.fail('Pick play or sit out.');
      g.votes[id] = p.value; if (voters(ctx, g).every((x) => g.votes[x])) { g.auto = ctx.now; this.choices(ctx, g); } return;
    }
    if (type !== 'GUESS') ctx.fail('That button does nothing right now.'); if (g.step !== 'ask') ctx.fail(['vote', 'choices'].includes(g.step) ? 'Wait for the question.' : 'Too late, the answers are in.'); if (p.value !== 'higher' && p.value !== 'lower') ctx.fail('Pick higher or lower.');
    g.guesses[id] = p.value; if (awaited(ctx, g).every((x) => g.guesses[x])) { g.auto = ctx.now; this.truth(ctx, g); }
  },
  timeUp(ctx, g, key) { if (key === 'vote' && g.step === 'vote') this.choices(ctx, g); else if (key === 'answer' && g.step === 'ask') this.truth(ctx, g); },

  screen(ctx, g) {
    const f = fact(ctx, g); const last = isLast(g); const open = g.step !== 'vote';
    const team = (t) => {
      const T = g.teams[t.id]; const row = { id: t.id, idle: idle(g, t.id), stake: last ? stake(ctx, g, t.id) : worth(ctx, g), up: upOf(ctx, g, t.id).map((id) => ({ id, ...(g.step === 'vote' ? { on: !!g.votes[id] } : {}), ...(open ? { pick: g.votes[id] || null } : {}), ...(g.step === 'ask' ? { on: !!g.guesses[id] } : {}), ...(g.step === 'result' && T.play ? { said: g.guesses[id] || null, ok: g.guesses[id] === dir(f) } : {}) })) };
      return { ...row, ...(open ? { play: T.play, split: T.split } : {}), ...(g.step === 'result' ? { ...(g.result[t.id] || { how: null, delta: 0 }), total: g.score[t.id] } : {}) };
    };
    const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, last, topic: f.topic, worth: last ? null : worth(ctx, g), teams: ctx.teams.map(team) }; if (g.step === 'vote' || g.step === 'choices') return out;
    Object.assign(out, { q: f.q, line: f.line, lineText: fmt(f.line, f.unit), unit: pieces(f.unit) }); return g.step === 'ask' ? out : { ...out, value: f.value, valueText: fmt(f.value, f.unit), dir: dir(f), reveal: f.reveal || '' };
  },
  hostView(ctx, g) {
    const f = fact(ctx, g); const last = isLast(g); const some = Object.values(g.teams).some((t) => t.play); const more = g.round < g.rounds; const names = (how) => ctx.teams.filter((t) => g.result && g.result[t.id] && g.result[t.id].how === how).map((t) => t.name);
    const say = {
      vote: last ? [`The last question! The topic is: ${f.topic}.`, 'Play for half of what you’ve won in this game, or sit out and keep it. Choose in secret.'] : [`Round ${g.round}, for ${worth(ctx, g)} points. The topic is: ${f.topic}.`, 'Play or sit out? Choose on your phones, and no talking.'],
      choices: [some ? 'Let’s see who’s brave.' : 'Nobody’s brave enough! We’ll guess it for fun.'], ask: [f.q], truth: ['Let the balloon land, then read this out:', f.reveal || `It’s ${fmt(f.value, f.unit)}.`],
      result: g.step !== 'result' ? [] : !some ? ['Nobody played, so nobody wins or loses.'] : [['win', names('win'), 'got it right!'], ['tie', names('tie'), last ? 'had one of each, and keep their points.' : 'had one of each, and lose a quarter.'], ['lose', names('lose'), last ? 'got it wrong, and lose half.' : 'got it wrong, and lose it all.']].filter((x) => x[1].length).map((x) => x[1].join(' and ') + ' ' + x[2]),
    }[g.step];
    const next = { vote: 'Show everyone’s choices', choices: 'Ask the question', ask: 'Show the answer', truth: 'Show who was right', result: more ? 'Round ' + (g.round + 1) : 'Finish the game' }[g.step];
    return { ...this.screen(ctx, g), say, next, q: f.q, valueText: fmt(f.value, f.unit), dir: dir(f), reveal: f.reveal || '', source: f.source || '', checked: f.checked || '', score: g.score, canLast: this.noLast(ctx, g) === null, waitFor: g.step === 'vote' ? voters(ctx, g) : g.step === 'ask' ? awaited(ctx, g) : [], done: Object.keys(g.step === 'vote' ? g.votes : g.guesses) };
  },
  phone(ctx, g, id) {
    const team = ctx.teamOf(id); const f = fact(ctx, g); const last = isLast(g); const ids = upOf(ctx, g, team); const up = ids.includes(id);
    const out = { step: g.step, i: g.i, last, topic: f.topic, worth: last ? null : worth(ctx, g), stake: last ? stake(ctx, g, team) : null, score: g.score[team], up, idle: idle(g, team), mates: ids };
    if (g.step === 'vote') return { ...out, mine: (up && g.votes[id]) || null };
    Object.assign(out, { plays: g.teams[team].play, split: g.teams[team].split }); if (g.step === 'choices') return out;
    Object.assign(out, { q: f.q, counts: g.teams[team].play && up, mine: g.guesses[id] || null }); if (g.step !== 'result') return out;
    const r = g.result[team]; return { ...out, dir: dir(f), valueText: fmt(f.value, f.unit), ok: g.guesses[id] ? g.guesses[id] === dir(f) : null, how: r ? r.how : null, delta: r ? r.delta : 0 };
  },
  secrets(ctx, g) {
    const f = fact(ctx, g); const at = (...steps) => steps.includes(g.step); const out = []; const topic = JSON.stringify(f.topic).toLowerCase(); const hide = (from) => Object.keys(from).forEach((id) => out.push({ text: `"mine":"${from[id]}"`, except: ctx.players.filter((p) => from[p.id] === from[id]).map((p) => p.id) }));
    if (at('vote', 'choices')) out.push(f.q, '"q":', '"line":', '"lineText":'); if (at('vote', 'choices', 'ask')) out.push('"value":', '"valueText":', '"dir":', '"reveal":', ...(f.reveal ? [f.reveal] : [])); if (at('vote')) { out.push('"pick":', '"play":', '"split":'); hide(g.votes); }
    if (at('vote', 'choices', 'ask', 'truth')) out.push('"ok":', '"said":', '"how":', '"delta":'); if (at('ask', 'truth')) hide(g.guesses); return out.filter((x) => !topic.includes(String(x.text || x).toLowerCase()));
  },
  bot(ctx, g, id) {
    const team = ctx.teamOf(id); if (g.step === 'vote') return upOf(ctx, g, team).includes(id) && !idle(g, team) && !g.votes[id] ? { type: 'VOTE', payload: { value: roll(ctx, g, id) < 0.78 ? 'play' : 'sit' } } : null;
    if (g.step !== 'ask' || g.guesses[id]) return null; const good = dir(fact(ctx, g)); return { type: 'GUESS', payload: { value: roll(ctx, g, id) < 0.65 ? good : good === 'higher' ? 'lower' : 'higher' } };
  },
  hostBot(ctx, g) { return { type: this.noLast(ctx, g) === null ? 'LAST' : 'NEXT' }; },
  finished(g) { return g.done; },
};
