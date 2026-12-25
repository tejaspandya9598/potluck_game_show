'use strict';
/* Vodka or Water: each round every team sends a drinker, one glass hides vodka, and whoever isn't drinking votes on who had it.
 * The app picks the glass and tells only the host. Drinkers earn by fooling rival voters, voters by being right. */
const FOOL = 150; const RIGHT = 150; const WRONG = -50; const IDEAS = 5; const DEMO = { ask: 12, vote: 12 };
const vodkasIn = (glasses) => (glasses >= 8 ? 2 : 1);
const drinkers = (ctx, t) => ctx.playersOf(t).filter((p) => !p.noVodka);
// At most half a team drinks at once, so somebody is always left to vote.
const room = (ctx, t) => Math.min(drinkers(ctx, t).length, Math.ceil(ctx.playersOf(t).length / 2));
const least = (ctx) => (ctx.teams.length === 2 ? 2 : 1); // two teams send two each, or there would be nothing to choose between
const usualRounds = (ctx) => (ctx.teams.length === 2 ? Math.max(...ctx.teams.map((t) => Math.ceil(drinkers(ctx, t.id).length / Math.max(1, Math.min(2, room(ctx, t.id)))))) : Math.min(...ctx.teams.map((t) => ctx.playersOf(t.id).length)));
// How many a team sends this round: one, or more while it has people who would otherwise miss out.
const sends = (ctx, g, t) => Math.min(room(ctx, t), Math.max(least(ctx), Math.ceil(drinkers(ctx, t).filter((p) => !g.drunk[p.id]).length / Math.max(1, g.rounds - g.round + 1))));
const has = (g, id) => g.vodka.includes(g.glasses.indexOf(id) + 1);
const rivals = (ctx, g, id) => g.glasses.filter((d) => ctx.teamOf(d) !== ctx.teamOf(id));
const voters = (ctx, g) => ctx.active.filter((p) => !g.glasses.includes(p.id) && rivals(ctx, g, p.id).length);
// Somebody who voted and then stepped out still counts, and so does everyone who drank.
const voting = (ctx, g) => ctx.players.filter((p) => !g.glasses.includes(p.id) && (g.votes[p.id] || voters(ctx, g).some((v) => v.id === p.id)));
const choices = (ctx, g, id) => Math.max(2, rivals(ctx, g, id).length);
const and = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1));

module.exports = {
  id: 'vodka', name: 'Vodka or Water', silent: false, size: 'big', minPlayers: 4,
  settings: {
    rounds: { label: 'Rounds', unit: 'round', value: usualRounds, min: 1, max: 9, step: 1 },
    vodkas: { label: 'Glasses of vodka each round', value: (ctx) => vodkasIn(ctx.teams.reduce((n, t) => n + sends(ctx, { drunk: {}, round: 1, rounds: usualRounds(ctx) }, t.id), 0)), min: 1, max: 4, step: 1 },
    ask: { label: 'Seconds of questions', value: 30, min: 10, max: 120, step: 5 },
    vote: { label: 'Seconds to vote', value: 20, min: 10, max: 60, step: 5 },
  },
  init(ctx) {
    const auto = this.settings.vodkas.value(ctx); const set = ctx.settings.vodkas;
    const g = { step: 'pour', i: 0, round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, set: set === auto ? null : set, drunk: {}, had: {}, glasses: [], vodka: [], at: 0, ideas: [], tips: {}, votes: {}, scores: null, done: false };
    this.nextRound(ctx, g); return g;
  },
  nextRound(ctx, g) { g.round += 1; this.deal(ctx, g); },
  // People who haven't drunk yet go first. If someone has to go again, it's someone who only had water, where possible.
  deal(ctx, g) {
    const who = ctx.teams.flatMap((t) => ctx.shuffle(drinkers(ctx, t.id).map((p) => p.id)).sort((a, b) => (g.drunk[a] || 0) - (g.drunk[b] || 0) || (g.had[a] || 0) - (g.had[b] || 0)).slice(0, ctx.demo ? Math.min(least(ctx), room(ctx, t.id)) : sends(ctx, g, t.id)));
    const stuck = g.round > 1 ? ' Bring somebody back, or tap − next to the rounds and finish here.' : ' Mark somebody as back, or leave this game for later.';
    if (new Set(who.map((id) => ctx.teamOf(id))).size < 2) ctx.fail('Two teams need somebody here who drinks.' + stuck);
    if (who.length >= ctx.active.length) ctx.fail('There’s nobody left to vote.' + stuck);
    Object.assign(g, { step: 'pour', i: g.round * 100, at: 0, glasses: ctx.shuffle(who), tips: {}, votes: {}, scores: null });
    g.vodka = ctx.shuffle(who.map((_, i) => i + 1)).slice(0, Math.min(g.set || vodkasIn(who.length), who.length - 1)).sort((a, b) => a - b);
    g.ideas = Array.from({ length: IDEAS }, () => ctx.deal('questions'));
  },

  host(ctx, g, type, p) {
    if (type === 'SWAP') return this.swap(ctx, g, p);
    if (type === 'DEAL') { if (g.step !== 'pour') ctx.fail('The drinking has started.'); this.deal(ctx, g); ctx.fx('whoosh'); return; }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'pour') { g.step = 'drink'; ctx.fx('drum'); return; }
    if (g.step === 'drink') {
      (ctx.demo ? g.glasses : [g.glasses[g.at]]).forEach((id) => { g.drunk[id] = (g.drunk[id] || 0) + 1; if (has(g, id)) g.had[id] = (g.had[id] || 0) + 1; });
      if (ctx.demo || g.at + 1 >= g.glasses.length) return this.ask(ctx, g); g.at += 1; g.i += 1; ctx.fx('clink'); return;
    }
    if (g.step === 'ask') return this.vote(ctx, g);
    if (g.step === 'vote') return this.count(ctx, g);
    if (g.step === 'votes') { g.step = 'vodka'; ctx.fx('drum'); return; }
    if (g.step === 'vodka') return this.score(ctx, g);
    if (g.round < g.rounds) { this.nextRound(ctx, g); ctx.fx('whoosh'); } else g.done = true;
  },
  // Somebody would rather not, or has wandered off: a teammate takes that glass.
  swap(ctx, g, p) {
    const at = g.glasses.indexOf(p.from); const to = typeof p.to === 'string' ? ctx.player(p.to) : null; if (at < 0 || !to) ctx.fail('Pick a drinker and a teammate.');
    if (g.step !== 'pour' && !(g.step === 'drink' && !ctx.demo && at >= g.at)) ctx.fail('That glass is empty already.');
    if (to.team !== ctx.teamOf(p.from)) ctx.fail('Swap with someone from the same team.'); if (g.glasses.includes(to.id)) ctx.fail(to.name + ' already has a glass.'); if (to.noVodka) ctx.fail(to.name + ' doesn’t drink.');
    g.glasses[at] = to.id;
  },
  ask(ctx, g) { g.step = 'ask'; g.tips = Object.fromEntries(voters(ctx, g).map((p) => [p.id, ctx.deal('questions')])); ctx.timer.start('ask', ctx.demo ? DEMO.ask : ctx.settings.ask); ctx.fx('start'); },
  vote(ctx, g) { g.step = 'vote'; ctx.timer.start('vote', ctx.demo ? DEMO.vote : ctx.settings.vote); ctx.fx('reveal'); },
  count(ctx, g) { g.step = 'votes'; ctx.timer.clear(); ctx.fx('reveal'); },
  timeUp(ctx, g, key) { if (key === 'ask' && g.step === 'ask') this.vote(ctx, g); else if (key === 'vote' && g.step === 'vote') this.count(ctx, g); },

  player(ctx, g, id, type, p) {
    if (type !== 'VOTE') ctx.fail('That button does nothing right now.'); if (g.glasses.includes(id)) ctx.fail('Drinkers don’t vote.'); if (g.step !== 'vote') ctx.fail('Voting is closed.');
    const pick = rivals(ctx, g, id).find((d) => d === p.value); if (!pick) ctx.fail('Pick a drinker from another team.');
    g.votes[id] = pick; // you can change your mind until the clock runs out
    if (voters(ctx, g).every((v) => g.votes[v.id]) && ctx.timer.left() > 3000) ctx.timer.start('vote', 3);
  },

  // Shares and averages, so a bigger team earns no more than a small one. Being dealt the vodka is luck, so its odds are paid back:
  // with c rival glasses to choose from, a guess hits the vodka once in c, and that's what the two corrections undo.
  results(ctx, g) {
    const { average, round5 } = ctx.fair; const cast = Object.entries(g.votes); const people = {}; const teams = {}; const holders = g.glasses.filter((d) => has(g, d));
    g.glasses.forEach((d) => {
      const seen = cast.filter(([v]) => ctx.teamOf(v) !== ctx.teamOf(d)); const held = has(g, d); const fooled = seen.filter(([, x]) => (x === d) !== held).length;
      const cost = held && seen.length ? round5(FOOL * (1 - 2 * average(seen.map(([v]) => 1 / choices(ctx, g, v))))) : 0;
      people[d] = { drank: true, held, fooled, of: seen.length, cost, pts: (seen.length ? FOOL * fooled / seen.length : 0) - cost };
    });
    voting(ctx, g).forEach(({ id }) => {
      const own = holders.every((d) => ctx.teamOf(d) === ctx.teamOf(id)); const vote = g.votes[id] || null; const right = !!vote && has(g, vote);
      people[id] = { drank: false, vote, own, right, pts: own ? Math.max(0, round5(200 / choices(ctx, g, id) - 50)) : !vote ? 0 : right ? RIGHT : WRONG };
    });
    ctx.teams.forEach((t) => {
      const mine = Object.keys(people).filter((id) => ctx.teamOf(id) === t.id).map((id) => people[id]); const part = (drank) => average(mine.filter((x) => x.drank === drank).map((x) => x.pts));
      teams[t.id] = { drink: part(true), vote: part(false), drank: mine.filter((x) => x.drank).length, voted: mine.filter((x) => !x.drank).length, total: round5(part(true) + part(false)) };
    });
    return { people, teams };
  },
  score(ctx, g) { g.scores = this.results(ctx, g); ctx.teams.forEach((t) => ctx.award(t.id, g.scores.teams[t.id].drink + g.scores.teams[t.id].vote, ctx.demo ? 'Practice' : 'Vodka or Water, round ' + g.round)); g.step = 'points'; ctx.fx('right'); },

  screen(ctx, g) {
    const after = ['votes', 'vodka', 'points'].includes(g.step);
    const out = { step: g.step, i: g.i, demo: ctx.demo, round: g.round, rounds: g.rounds, at: g.at, pours: g.vodka.length, glasses: g.glasses.map((id, k) => ({ n: k + 1, id, empty: g.step !== 'pour' && (g.step !== 'drink' || (!ctx.demo && k < g.at)) })) };
    if (g.step === 'ask') out.ideas = g.ideas.map((k) => ctx.content.questions[k]);
    if (g.step === 'vote') { out.voters = voters(ctx, g).map((p) => p.id); out.voted = out.voters.filter((id) => g.votes[id]); }
    if (after) out.ballots = Object.fromEntries(g.glasses.map((d) => [d, Object.keys(g.votes).filter((v) => g.votes[v] === d)]));
    if (g.step === 'vodka' || g.step === 'points') out.vodka = g.vodka;
    if (g.step === 'points') {
      out.scores = g.scores.teams; out.people = g.scores.people;
      const liars = g.glasses.map((id) => ({ id, ...g.scores.people[id] })).filter((x) => x.fooled).sort((a, b) => b.fooled / b.of - a.fooled / a.of || b.fooled - a.fooled); const [a, b] = liars; if (a && !(b && b.fooled / b.of === a.fooled / a.of)) out.best = { id: a.id, fooled: a.fooled, of: a.of };
    }
    return out;
  },
  hostView(ctx, g) {
    const name = (id) => ctx.player(id).name; const out = this.screen(ctx, g); const up = name(g.glasses[g.at]); const later = g.glasses[g.at + 1]; const cups = (list) => (list.length > 1 ? 'glasses ' : 'glass ') + and(list.map(String));
    const early = g.step === 'pour' || (g.step === 'drink' && !ctx.demo);
    if (!['vodka', 'points'].includes(g.step)) out.secret = { vodka: g.vodka, text: (ctx.demo ? 'Pretend vodka: ' : 'Vodka: ') + cups(g.vodka), who: and(g.vodka.map((n) => name(g.glasses[n - 1]))) };
    if (early) { out.swaps = Object.fromEntries(g.glasses.map((d, k) => [d, g.step === 'drink' && k < g.at ? [] : drinkers(ctx, ctx.teamOf(d)).filter((p) => !p.away && !g.glasses.includes(p.id)).map((p) => p.id)])); out.missing = g.glasses.filter((d, k) => (g.step === 'pour' || k >= g.at) && ctx.player(d).away); }
    out.say = {
      pour: ctx.demo ? ['Practice round, and it’s only water. Drinkers, grab some water or mime it.', 'Your phone says whether yours is the pretend vodka. Everyone else, watch their faces.'] : [(g.round > 1 ? 'New drinkers! ' : '') + 'Your phone shows your glass. No sniffing, no swapping.', 'Eyes shut while I pour.'],
      drink: ctx.demo ? ['Drinkers, on three: one, two, three, drink!'] : [`${up}, take glass ${g.at + 1}. Drink it all and keep a straight face.`],
      ask: ['Ask the drinkers anything. Drinkers, lie beautifully.', 'If it goes quiet, read a question off the big screen.'], vote: ['Who had the vodka? Vote on your phone, and never for your own team.'],
      votes: ['Here’s who you all accused.', 'Drinkers, not a word. Ready?'], vodka: ['And the vodka was with…'], points: ['Fooling people pays. So does being right.'],
    }[g.step];
    out.next = { pour: ctx.demo ? 'Everybody drink' : 'All poured. ' + name(g.glasses[0]) + ' drinks first', drink: ctx.demo ? 'Start the questions' : later ? `${up} is done. ${name(later)} next` : `${up} is done. Start the questions`, ask: 'Start the vote', vote: 'Close the vote', votes: 'Reveal the vodka', vodka: 'Show the points', points: g.round < g.rounds ? 'Pour round ' + (g.round + 1) : ctx.demo ? 'End the practice' : 'Finish the game' }[g.step];
    return out;
  },
  phone(ctx, g, id) {
    const at = g.glasses.indexOf(id); const out = { step: g.step, i: g.i, demo: ctx.demo, round: g.round, drinks: at >= 0 };
    if (g.step === 'drink') out.now = { all: ctx.demo, id: g.glasses[g.at], n: g.at + 1 };
    if (at >= 0) { out.glass = at + 1; out.empty = g.step !== 'pour' && (g.step !== 'drink' || at < g.at); out.turn = g.step === 'drink' && (ctx.demo || g.at === at); if (ctx.demo && has(g, id)) out.pretend = true; } else {
      out.options = rivals(ctx, g, id).map((d) => ({ id: d, n: g.glasses.indexOf(d) + 1 })); out.mine = g.votes[id] || null; if (g.step === 'ask' && id in g.tips) out.idea = ctx.content.questions[g.tips[id]];
    }
    if (g.step === 'points') { const r = g.scores.people[id]; const t = g.scores.teams[ctx.teamOf(id)]; out.result = r ? { ...r, shared: (r.drank ? t.drank : t.voted) > 1 } : null; }
    return out;
  },
  secrets(ctx, g) {
    if (g.step === 'vodka' || g.step === 'points') return [];
    return ['"vodka":', '"held":', '"secret":', { text: '"pretend":', except: g.vodka.map((n) => g.glasses[n - 1]) }, ...(g.step === 'votes' ? [] : ['"ballots":'])];
  },
  bot(ctx, g, id) { return g.step === 'vote' && !g.votes[id] && !g.glasses.includes(id) && rivals(ctx, g, id).length ? { type: 'VOTE', payload: { value: ctx.pick(rivals(ctx, g, id)) } } : null; },
  hostBot(ctx, g) {
    if ((g.step === 'pour' || g.step === 'drink') && ctx.rand() < 0.15) { const can = Object.entries(this.hostView(ctx, g).swaps || {}).flatMap(([from, list]) => list.map((to) => ({ from, to }))); if (can.length) return { type: 'SWAP', payload: ctx.pick(can) }; }
    return { type: 'NEXT' };
  },
  finished(g) { return g.done; },
};
