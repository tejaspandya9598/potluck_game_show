'use strict';
/* Snow Job, the finale: write a fake for the missing word, vote for the one you think is real, and hope yours fools the others.
 * A round is one question. Steps: write, check (the host reads every answer first), vote, in, lie (one beat each), truth, points, and once at the end, funny. */
const { same, group, words } = require('./match.js');
const DEMO = { write: 25, vote: 15 }; const LIKING = 8; const SETTLE = 450; const MOST = 8; const FEWEST = 4; const BEATS = 6; const LAUGHS = 25;
const TAKEN = 'That one’s taken, try another.';
const fact = (ctx, g) => ctx.content.facts[g.fact];

// The last question is triple, always. Of the ones before it, the later half are double; with an odd number, the middle one stays normal.
// 1: x3. 2: x1 x3. 3: x1 x2 x3. 4: x1 x1 x2 x3. 5: x1 x1 x2 x2 x3. 6: x1 x1 x1 x2 x2 x3.
// Worked out when a question starts, so adding or taking away rounds never changes one that is being played.
const multOf = (round, rounds) => (round >= rounds ? 3 : round <= Math.ceil((rounds - 1) / 2) ? 1 : 2);

// Every team writes the same number of fakes, one per writer, and there are never more than nine answers with the truth.
const AUTO = { 2: 3, 3: 2, 4: 2, 5: 1, 6: 1 };
const perTeam = (ctx) => Math.max(1, Math.min(ctx.settings.fakes, Math.floor(MOST / ctx.teams.length), ctx.fair.smallest(ctx)));
// Whoever has written least goes next, so bigger teams take turns, also when somebody is away for a while.
function pickWriters(ctx, g) {
  const n = perTeam(ctx); const out = {};
  ctx.teams.forEach((t) => { out[t.id] = ctx.playersOf(t.id).map((p, i) => ({ id: p.id, i, n: g.wrote[p.id] || 0 })).sort((a, b) => a.n - b.n || a.i - b.i).slice(0, n).map((p) => p.id); });
  Object.values(out).flat().forEach((id) => { g.wrote[id] = (g.wrote[id] || 0) + 1; }); return out;
}
const allWriters = (g) => Object.values(g.writers).flat();

// Only letters, numbers and ordinary marks, always in capitals, so nobody can tell the truth by how it was typed.
const tidy = (s) => s.replace(/[^\p{L}\p{M}\p{N}\p{P}$€£+ ]/gu, '').replace(/['‘`]/g, '’').replace(/["“”_]/g, '').replace(/\s+/g, ' ').replace(/[\s.,;:]+$/, '').trim();
const loud = (s) => tidy(String(s)).toLocaleUpperCase('en-US');
// How far apart two spellings are, in letters.
function edits(a, b) { let row = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; }
// The truth, a misspelled truth, or the truth with words around it: any of them on the board would give the game away.
function isTruth(typed, f) {
  const flat = (s) => String(s).toLowerCase().replace(/^(the|an?) /, '').replace(/[^\p{L}\p{N}]/gu, ''); const mine = words(typed); const small = ['the', 'a', 'an', 'of', 'and'];
  return [f.answer, ...(f.accept || [])].some((x) => { const a = flat(typed); const b = flat(x); const core = words(x).filter((w) => !small.includes(w)); return same(typed, x) || (core.length > 0 && core.every((w) => mine.some((m) => same(m, w)))) || (a[0] === b[0] && !/\d/.test(a + b) && edits(a, b) <= (b.length >= 9 ? 2 : b.length >= 6 ? 1 : 0)); });
}

const mine = (ctx, o, team) => o.ids.some((id) => ctx.teamOf(id) === team);
const votersOf = (g, k) => Object.keys(g.votes).filter((id) => g.votes[id] === k);
const likesOf = (g, k) => Object.values(g.likes).filter((l) => l.includes(k)).length;
const credit = (o) => o.ids.map((id) => ({ id, lent: o.lent.includes(id) }));
const truthAt = (g) => g.opts.findIndex((o) => o.truth);
const LIES = ['a haunted turnip', 'grandma’s teeth', 'an angry goose', 'warm gravy', 'the mailman', 'tiny hats', 'a second Santa', 'divorce papers', 'wet mittens', 'a goose in a tuxedo', 'karaoke', 'expired eggnog', 'seventeen ferrets', 'dad jokes', 'a very long nap', 'mashed potatoes', 'the good scissors', 'Kevin'];

module.exports = {
  id: 'snow', name: 'Snow Job', silent: true, size: 'finale', minPlayers: 4, isTruth, multOf, TAKEN,
  settings: {
    rounds: { label: 'Questions', unit: 'question', value: 5, min: 1, max: 10 }, fakes: { label: 'Fakes per team', value: (ctx) => Math.max(1, Math.min(AUTO[ctx.teams.length] || 1, ctx.fair.smallest(ctx))), min: 1, max: 4, step: 1 },
    write: { label: 'Seconds to write', value: 45, min: 15, max: 120, step: 5 }, vote: { label: 'Seconds to vote', value: 30, min: 10, max: 90, step: 5 },
  },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, step: 'write', i: 0, wrote: {}, mults: [], liked: [], best: [], crown: [], done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: (ctx, g) => g.round + ctx.left('facts'),
  nextRound(ctx, g) {
    g.round += 1; g.fact = ctx.deal('facts'); const f = fact(ctx, g);
    Object.assign(g, { step: 'write', i: g.round - 1, mult: ctx.demo ? 1 : multOf(g.round, g.rounds), writers: pickWriters(ctx, g), decoys: ctx.shuffle((f.decoys || []).filter((d) => !isTruth(d, f))), fakes: {}, offers: {}, opts: [], votes: {}, likes: {}, jury: [], queue: [], at: 0, liking: false, result: null, since: ctx.now });
    g.mults.push(g.mult); ctx.timer.start('write', ctx.demo ? DEMO.write : ctx.settings.write); ctx.fx(g.mult === 3 ? 'fanfare' : 'reveal');
  },
  host(ctx, g, type, p) {
    if (type === 'HIDE') {
      if (g.step !== 'check') ctx.fail('Answers can only be hidden before the vote.'); const o = typeof p.key === 'number' ? g.opts[p.key] : null; if (!o) ctx.fail('That answer isn’t on the list.');
      if (o.truth) ctx.fail('That one is the real answer, so it has to stay.'); if (!o.hidden && g.opts.filter((x) => !x.hidden && !x.truth).length < 2) ctx.fail('Leave at least one fake in, or there’s nothing to vote on.'); o.hidden = !o.hidden; return;
    }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (ctx.now - g.since < SETTLE) return; // a double tap counts once, and so does a tap just as it moved on by itself
    if (g.step === 'write') return this.check(ctx, g); if (g.step === 'check') return this.open(ctx, g); if (g.step === 'vote') return this.close(ctx, g);
    if (g.step === 'in' || g.step === 'lie') { if (g.step === 'lie') g.at += 1; const more = g.at < g.queue.length; this.go(ctx, g, more ? 'lie' : 'truth', more ? 'whoosh' : 'drum'); return; }
    if (g.step === 'truth') return this.score(ctx, g);
    if (g.step === 'funny') this.crowned(ctx, g); if (g.round < g.rounds) return this.nextRound(ctx, g); if (g.step === 'funny') { g.done = true; return; } this.funniest(ctx, g);
  },
  go(ctx, g, step, fx) { g.step = step; g.since = ctx.now; ctx.fx(fx); },
  // “Lie for me”: a decoy the team hasn’t had yet, and if possible one nobody has. Two teams may end up with the same one.
  lie(ctx, g, id) {
    const team = ctx.teamOf(id); const had = Object.entries(g.offers); const ours = had.filter(([w]) => ctx.teamOf(w) === team).map(([, d]) => d);
    return g.decoys.filter((d) => !ours.includes(d)).map((d, i) => ({ d, i, n: had.filter(([, x]) => x === d).length })).sort((a, b) => a.n - b.n || a.i - b.i).map((x) => x.d)[0];
  },
  // The truth, somebody’s answer and the app’s own lies are all “taken”, with one message, so being refused proves nothing.
  taken(ctx, g, id, text) { return isTruth(text, fact(ctx, g)) || Object.keys(g.fakes).some((w) => w !== id && same(g.fakes[w].text, text)) || g.decoys.some((d) => same(d, text)); },
  // Writing is over. The same answer twice becomes one, and decoys that belong to nobody fill the gaps.
  check(ctx, g) {
    g.opts = group(Object.keys(g.fakes).map((id) => ({ id, text: g.fakes[id].text }))).map((ids) => ({ text: loud(g.fakes[ids[0]].text), ids, lent: ids.filter((id) => g.fakes[id].lent), truth: false, hidden: false }));
    const want = Math.max(FEWEST, allWriters(g).length); g.decoys.filter((d) => !g.opts.some((o) => same(o.text, d))).slice(0, Math.max(0, want - g.opts.length)).forEach((d) => g.opts.push({ text: loud(d), ids: [], lent: [], truth: false, hidden: false }));
    g.opts = ctx.shuffle([...g.opts, { text: loud(fact(ctx, g).answer), ids: [], lent: [], truth: true, hidden: false }]); ctx.timer.clear(); this.go(ctx, g, 'check', 'lock');
  },
  open(ctx, g) { g.opts = g.opts.filter((o) => !o.hidden); this.go(ctx, g, 'vote', 'whoosh'); ctx.timer.start('vote', ctx.demo ? DEMO.vote : ctx.settings.vote); },
  // Voting is over. Whoever is away now is left out of this question. The fakes that caught somebody queue up, the best one last.
  close(ctx, g) {
    g.jury = ctx.active.map((p) => p.id); ['votes', 'likes'].forEach((key) => { g[key] = Object.fromEntries(Object.entries(g[key]).filter(([id]) => g.jury.includes(id))); });
    const caught = ctx.shuffle(g.opts.map((_, k) => k)).filter((k) => !g.opts[k].truth && votersOf(g, k).length).sort((a, b) => votersOf(g, a).length - votersOf(g, b).length);
    g.queue = []; const pairs = Math.max(0, caught.length - BEATS); while (caught.length) g.queue.push(caught.splice(0, g.queue.length < pairs ? 2 : 1)); // never more than six beats
    g.opts.forEach((o, k) => { const n = likesOf(g, k); const ids = o.ids.filter((id) => !o.lent.includes(id)); if (n && ids.length) g.liked.push({ text: o.text, ids, likes: n, fact: g.fact }); }); // only lies somebody made up can be the funniest
    g.at = 0; ctx.timer.clear(); this.go(ctx, g, 'in', 'end');
  },
  score(ctx, g) {
    const t = truthAt(g); g.result = {}; const jury = ctx.players.filter((p) => g.jury.includes(p.id));
    ctx.teams.forEach((team) => {
      const own = jury.filter((p) => p.team === team.id); const found = own.filter((p) => g.votes[p.id] === t).length; const rivals = jury.filter((p) => p.team !== team.id && p.id in g.votes);
      // A rival counts once: in full for a lie the team made up, half for a borrowed one. A lie two teams share pays both, because neither may vote for it.
      const each = rivals.map((p) => { const o = g.opts[g.votes[p.id]]; const by = o.ids.filter((id) => ctx.teamOf(id) === team.id); return !by.length ? 0 : by.some((id) => !o.lent.includes(id)) ? 1 : 0.5; });
      const points = ctx.award(team.id, (50 * (own.length ? found / own.length : 0) + 100 * ctx.fair.average(each)) * g.mult, `Snow Job: question ${g.round}`); g.result[team.id] = { found, size: own.length, fooled: each.filter(Boolean).length, rivals: rivals.length, half: each.includes(0.5), points };
    }); this.go(ctx, g, 'points', 'bank');
  },
  // 25 for the most-liked fake of the whole finale. It is paid on the way out, so the scores don't give the winner away before the curtain opens.
  funniest(ctx, g) { const top = Math.max(0, ...g.liked.map((x) => x.likes)); if (ctx.demo || !top) { g.done = true; return; } g.best = g.liked.filter((x) => x.likes === top); this.go(ctx, g, 'funny', 'fanfare'); },
  // If one more question changes who is funniest, the 25 moves with it.
  crowned(ctx, g) {
    const won = [...new Set(g.best.flatMap((x) => x.ids.map((id) => ctx.teamOf(id))))]; won.filter((t) => !g.crown.includes(t)).forEach((t) => ctx.award(t, LAUGHS, 'Snow Job: funniest fake'));
    g.crown.filter((t) => !won.includes(t)).forEach((t) => ctx.award(t, -LAUGHS, 'Snow Job: a funnier fake came along')); g.crown = won;
  },
  player(ctx, g, id, type, p) {
    const team = ctx.teamOf(id);
    if (type === 'WRITE' || type === 'LEND') {
      if (g.step !== 'write') ctx.fail('Too late, the answers are in.'); if (!allWriters(g).includes(id)) ctx.fail('You’re resting this one. You vote next.');
      if (type === 'LEND') { if (g.offers[id]) return; const d = this.lie(ctx, g, id); if (!d) ctx.fail('We’re all out of lies. You’ll have to make one up.'); g.offers[id] = d; return; }
      const text = tidy(ctx.text(p.value, 40)); if (!/[\p{L}\p{N}]/u.test(text)) ctx.fail('Type something first.'); const lent = !!g.offers[id] && same(text, g.offers[id]);
      if (!lent && this.taken(ctx, g, id, text)) ctx.fail(TAKEN); g.fakes[id] = { text: lent ? g.offers[id] : text, lent }; ctx.fx('pop');
      if (allWriters(g).every((w) => g.fakes[w] || !ctx.active.some((x) => x.id === w))) this.check(ctx, g); return;
    }
    if (type !== 'VOTE' && type !== 'LIKE') ctx.fail('That button does nothing right now.'); if (g.step !== 'vote') ctx.fail(['in', 'lie', 'truth', 'points'].includes(g.step) ? 'Too late, the votes are in.' : 'Wait for the answers.');
    const o = Number.isInteger(p.value) ? g.opts[p.value] : null; if (!o) ctx.fail('Pick one of the answers.');
    if (type === 'VOTE') {
      if (id in g.votes) ctx.fail('You already voted.'); if (mine(ctx, o, team)) ctx.fail('That’s your own team’s fake, so you can’t vote for it.'); g.votes[id] = p.value; ctx.fx('pop');
      if (!g.liking && ctx.active.every((x) => x.id in g.votes)) { g.liking = true; if (ctx.timer.left() > LIKING * 1000) ctx.timer.start('vote', LIKING); } return; // a moment to like the funny ones
    }
    if (!(id in g.votes)) ctx.fail('Vote first, then like the funny ones.'); if (mine(ctx, o, team)) ctx.fail('That’s your own team’s fake. Nice try.'); const l = g.likes[id] || []; g.likes[id] = l.includes(p.value) ? l.filter((k) => k !== p.value) : [...l, p.value];
  },
  timeUp(ctx, g, key) { if (key === 'write' && g.step === 'write') this.check(ctx, g); else if (key === 'vote' && g.step === 'vote') this.close(ctx, g); },
  now: (g) => (g.queue[g.at] || []).map((k) => ({ k, text: g.opts[k].text, voters: votersOf(g, k), by: credit(g.opts[k]) })),
  screen(ctx, g) {
    const f = fact(ctx, g); const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, mult: g.mult, demo: ctx.demo, text: f.text }; const who = (ids, has) => ids.map((id) => ({ id, on: has(id) })); const board = () => g.opts.map((o, k) => ({ k, text: o.text }));
    if (g.step === 'write') return { ...out, people: who(allWriters(g), (id) => !!g.fakes[id]) }; if (g.step === 'check') return out;
    if (g.step === 'vote') return { ...out, opts: board(), people: who(ctx.active.map((p) => p.id), (id) => id in g.votes), liking: g.liking };
    if (g.step === 'in') return { ...out, opts: board(), votes: Object.keys(g.votes).length, caught: g.queue.flat().length };
    if (g.step === 'lie') return { ...out, at: g.at + 1, of: g.queue.length, now: this.now(g) };
    if (g.step === 'funny') return { step: 'funny', i: g.i, best: g.best.map((x) => ({ text: x.text, by: x.ids, likes: x.likes, fact: ctx.content.facts[x.fact].text })), worth: LAUGHS };
    const t = truthAt(g); const seen = g.queue.flat(); if (g.step === 'truth') return { ...out, answer: g.opts[t].text, note: f.note || '', found: votersOf(g, t), votes: Object.keys(g.votes).length, roll: g.opts.map((o) => o.text).filter((_, k) => k !== t && !seen.includes(k)).concat(seen.map((k) => g.opts[k].text)).slice(0, 6) };
    return { ...out, answer: g.opts[t].text, rows: ctx.teams.map((x) => ({ id: x.id, ...g.result[x.id] })), missed: g.opts.map((o, k) => ({ k, text: o.text, by: credit(o) })).filter((o) => o.k !== t && !seen.includes(o.k)) };
  },
  hostView(ctx, g) {
    const f = fact(ctx, g); const m = g.mult; const name = (id) => ctx.player(id).name; const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1)); const read = f.text.replace(/_+/g, 'blank'); const now = g.step === 'lie' ? this.now(g) : []; const over = g.round >= g.rounds; const votes = Object.keys(g.votes).length;
    const caught = (n) => (n.by.length ? `It was ${list(n.by.map((b) => name(b.id)))}!` : 'Nobody here wrote that one. It was us!');
    const say = {
      write: [read, `${m === 3 ? 'This one is worth triple. ' : m === 2 ? 'This one is worth double. ' : ''}Writers, make up something believable. Or something funny.`], check: ['One moment while I read your lies.'],
      vote: ['Read out the fact and every answer. Only one is true!'], in: [votes ? 'The votes are in. Let’s see who fell for what.' : 'Nobody voted! Let’s see what the truth was.'],
      lie: now.flatMap((n) => [`“${n.text}.” ${list(n.voters.map(name))} fell for it! And whose lie was it?`, caught(n)]), truth: [`The real answer: ${f.answer}!`, f.note || ''].filter(Boolean), points: ['Read out the points.'], funny: [g.best.length > 1 ? 'And the funniest fakes of the night… it’s a tie!' : 'And the funniest fake of the night…', ...g.best.slice(0, 4).map((x) => `“${x.text}”, by ${list(x.ids.map(name))}!`)],
    }[g.step];
    const after = g.at + 1 < g.queue.length; const nextUp = !over ? `Question ${g.round + 1}` : null;
    const next = { write: 'Close the writing', check: 'Start the vote', vote: 'Close the vote', in: g.queue.length ? 'Show the first lie' : 'Show the truth', lie: after ? 'Next lie' : 'Show the truth', truth: 'Show the points', points: nextUp || (g.liked.length && !ctx.demo ? 'The funniest fake' : 'Finish the finale'), funny: nextUp || 'Finish the finale' }[g.step];
    const shown = ['check', 'vote', 'in', 'lie', 'truth', 'points'].includes(g.step);
    return { step: g.step, round: g.round, rounds: g.rounds, mult: m, demo: ctx.demo, say, next, q: f.text, a: f.answer, note: f.note || '', source: f.source || '', checked: f.checked || '', at: g.at + 1, of: g.queue.length,
      answers: shown ? g.opts.map((o, k) => ({ key: k, text: o.text, by: credit(o), truth: o.truth, hidden: o.hidden, votes: votersOf(g, k), likes: likesOf(g, k) })) : [],
      rows: g.step === 'points' ? ctx.teams.map((t) => ({ id: t.id, ...g.result[t.id] })) : [], waitFor: g.step === 'write' ? allWriters(g) : g.step === 'vote' ? ctx.active.map((p) => p.id) : [], done: g.step === 'write' ? Object.keys(g.fakes) : Object.keys(g.votes), plan: ctx.demo ? [] : Array.from({ length: g.rounds }, (_, i) => ({ n: i + 1, mult: g.mults[i] || multOf(i + 1, g.rounds) })) };
  },
  phone(ctx, g, id) {
    const f = fact(ctx, g); const team = ctx.teamOf(id); const own = g.fakes[id]; const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, demo: ctx.demo, mult: g.mult, text: f.text }; const writes = allWriters(g).includes(id);
    if (g.step === 'write') return { ...out, writes, mine: own ? own.text : null, lent: !!own && own.lent, offer: g.offers[id] || null, pens: writes ? [] : g.writers[team] || [] };
    if (g.step === 'check') return { ...out, writes, mine: own ? own.text : null };
    if (g.step === 'vote') return { ...out, opts: g.opts.map((o, k) => ({ k, text: o.text, own: mine(ctx, o, team) })), pick: id in g.votes ? g.votes[id] : null, likes: g.likes[id] || [], cut: !!own && !g.opts.some((o) => o.ids.includes(id)) };
    if (g.step === 'in') return { ...out, voted: id in g.votes }; if (g.step === 'funny') return { step: 'funny', i: g.i, won: g.best.some((x) => mine(ctx, x, team)), me: g.best.some((x) => x.ids.includes(id)), worth: LAUGHS };
    if (g.step === 'lie') { const now = this.now(g); const wrote = now.filter((n) => n.by.some((b) => b.id === id)); return { ...out, at: g.at + 1, fell: now.filter((n) => n.voters.includes(id)).map((n) => n.text)[0] || null, wrote: wrote.length ? { text: wrote[0].text, caught: wrote[0].voters.length } : null, many: now.reduce((n, x) => n + x.voters.length, 0) }; }
    const t = truthAt(g); if (g.step === 'truth') return { ...out, answer: g.opts[t].text, voted: id in g.votes, ok: g.votes[id] === t }; return { ...out, ...g.result[team] };
  },
  // Which answer is true, who wrote what and who voted for it all come out only at their own beat.
  secrets(ctx, g) {
    if (['funny', 'truth', 'points'].includes(g.step)) return []; const f = fact(ctx, g); const out = ['"truth"', '"answer"', '"note"', '"missed"', '"found"', ...(f.note ? [f.note] : [])]; if (g.step !== 'lie') out.push('"by"', '"voters"', '"now"');
    if (g.step === 'vote' || g.step === 'in') { out.push({ text: '"own":true', except: ctx.players.filter((p) => g.opts.some((o) => mine(ctx, o, p.team))).map((p) => p.id) }); return out; }
    if (g.step === 'lie') { const said = JSON.stringify(this.now(g)).toLowerCase(); const t = g.opts[truthAt(g)].text; if (!(said + f.text.toLowerCase()).includes(t.toLowerCase())) out.push(t); return out; }
    const open = JSON.stringify([f.text, 'step round rounds mult demo text writes mine lent offer pens people write check true false null', ...ctx.players.map((p) => p.id)]).toLowerCase(); const knows = (id) => [g.fakes[id] && g.fakes[id].text, g.offers[id]].filter(Boolean).join(' | ').toLowerCase();
    [f.answer, ...g.decoys, ...Object.values(g.fakes).map((x) => x.text)].filter((x) => !open.includes(x.toLowerCase())).forEach((x) => out.push({ text: x, except: ctx.players.map((p) => p.id).filter((id) => knows(id).includes(x.toLowerCase())) })); return out;
  },
  bot(ctx, g, id) {
    const team = ctx.teamOf(id); const seat = ctx.players.findIndex((p) => p.id === id); let r = 0; for (let k = seat + g.i * 3; k >= 0; k--) r = ctx.rand();
    if (g.step === 'write') { if (!allWriters(g).includes(id) || g.fakes[id]) return null; if (g.offers[id]) return { type: 'WRITE', payload: { value: g.offers[id] } }; if (r < 0.2) return { type: 'LEND', payload: {} }; return { type: 'WRITE', payload: { value: LIES[(seat * 5 + g.i * 7) % LIES.length] } }; }
    if (g.step !== 'vote') return null; const can = g.opts.map((_, k) => k).filter((k) => !mine(ctx, g.opts[k], team)); const k = can[Math.floor(r * can.length)]; if (!(id in g.votes)) return { type: 'VOTE', payload: { value: k } }; return g.likes[id] ? null : { type: 'LIKE', payload: { value: k } };
  },
  hostBot(ctx, g) { const k = g.opts.findIndex((o) => !o.truth); return g.step === 'check' && g.round === 2 && g.opts.length > 4 && !g.opts.some((o) => o.hidden) ? { type: 'HIDE', payload: { key: k } } : { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
