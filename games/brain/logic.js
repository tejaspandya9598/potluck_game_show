'use strict';
/* Same Brain: everyone types an answer, and teammates score for writing the same thing. An answer can score only once per team in a game.
 * A round is one prompt: type, then the host checks the matches, then the cards turn over, then the points. */
const { same, group } = require('./match.js');
const ALL = 40; const NONE = -10; const MAX = 30;
const WORDS = ['turkey', 'Turkeys', 'the turky', 'ham', 'my uncle', 'glitter', 'socks', 'burnt sprouts', 'charades', 'eggnog'];
const has = (g, id) => Object.hasOwn(g.answers, id);
const pick = (g, key) => (Number.isInteger(key) ? g.groups[key] : null);
const texts = (g, it) => [...new Set(it.ids.map((id) => g.answers[id]))];
// Which of the team's earlier scoring answers this one is, or null.
const spent = (g, team, list) => { const n = (g.used[team] || []).findIndex((u) => u.some((a) => list.some((b) => same(a, b)))); return n < 0 ? null : n; };

module.exports = {
  id: 'brain', name: 'Same Brain', silent: true, size: 'big', minPlayers: 4,
  settings: { rounds: { label: 'Prompts', unit: 'prompt', value: 8, min: 1, max: 18 }, secs: { label: 'Seconds to type', value: 20, min: 10, max: 60, step: 5 } },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, used: {}, auto: 0, done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: (ctx, g) => g.round + ctx.left('prompts'),
  nextRound(ctx, g) { Object.assign(g, { step: 'type', i: g.round, q: ctx.deal('prompts'), answers: {}, groups: [], picked: null, changes: 0, show: null }); g.round += 1; ctx.timer.start('type', ctx.settings.secs); ctx.fx('reveal'); },

  host(ctx, g, type, p) {
    if (type === 'NEXT') {
      if (ctx.now - g.auto < 600) return; // it moved on by itself just as the host tapped, so don't skip a step
      if (g.step === 'type') return this.check(ctx, g); if (g.step === 'check') return this.reveal(ctx, g); if (g.step === 'reveal') return this.score(ctx, g);
      if (g.round < g.rounds) this.nextRound(ctx, g); else g.done = true; return;
    }
    if (!['PICK', 'MERGE', 'SAME_AS', 'SPLIT_UP', 'STRIKE', 'COUNT'].includes(type)) ctx.fail('That button does nothing right now.'); if (g.step !== 'check') ctx.fail('Answers can only be changed before they turn over.');
    const gone = () => ctx.fail('That answer isn’t on the list any more.'); const chosen = pick(g, g.picked);
    if (type === 'SAME_AS') { // the picked answer means the same as one that has already scored
      if (!chosen) ctx.fail('Tap Merge on an answer first.'); if (!Number.isInteger(p.n) || !(g.used[chosen.team] || [])[p.n]) gone(); chosen.used = p.n; g.picked = null; g.changes += 1; return;
    }
    const it = pick(g, p.key) || gone(); if (type === 'PICK') { g.picked = g.picked === p.key ? null : p.key; return; }
    if (type === 'MERGE') {
      if (!chosen || chosen === it) ctx.fail('Tap Merge on another answer first.'); if (chosen.team !== it.team) ctx.fail('Only answers from the same team can be merged.');
      it.ids.push(...chosen.ids); it.struck = it.struck && chosen.struck; it.used = it.used ?? chosen.used; g.groups.splice(g.picked, 1);
    } else if (type === 'SPLIT_UP') { if (it.ids.length < 2) ctx.fail('That’s only one answer.'); g.groups.splice(p.key, 1, ...it.ids.map((id) => this.make(g, it.team, [id], it.struck))); } else if (type === 'STRIKE') it.struck = !it.struck; else { if (it.used === null) ctx.fail('It hasn’t been used.'); it.used = null; }
    g.picked = null; g.changes += 1;
  },
  make: (g, team, ids, struck = false) => ({ team, ids, struck, used: spent(g, team, ids.map((id) => g.answers[id])) }),
  check(ctx, g) {
    g.groups = ctx.teams.flatMap((t) => group(ctx.playersOf(t.id).filter((p) => has(g, p.id)).map((p) => ({ id: p.id, text: g.answers[p.id] }))).sort((a, b) => b.length - a.length).map((ids) => this.make(g, t.id, ids)));
    g.step = 'check'; g.picked = null; g.changes = 0; ctx.timer.clear(); ctx.fx('lock');
  },
  // The answer a player can match with: the number of their group, or null if it's missing, struck or used.
  live(g, id) { const k = g.groups.findIndex((x) => x.ids.includes(id)); return k < 0 || g.groups[k].struck || g.groups[k].used !== null ? null : k; },
  // Somebody whose teammates are all away has nobody to match, so nothing is won or lost.
  worth(ctx, g, team) { const here = ctx.playersOf(team); if (here.length < 2) return 0; const share = ctx.fair.pairShare(here.map((p) => this.live(g, p.id)), (a, b) => a === b); return NONE + (ALL - NONE) * share; },
  reveal(ctx, g) {
    const list = ctx.teams.map((t) => ({ id: t.id, raw: this.worth(ctx, g, t.id), n: ctx.playersOf(t.id).length })).sort((a, b) => a.raw - b.raw); // the best match turns over last
    const all = list.reduce((s, t) => s + 1.1 + t.n * 0.4, 0); const k = Math.min(1, 9 / all); let at = 0.7; const show = {}; list.forEach((t) => { show[t.id] = { at: +at.toFixed(2), gap: +(0.4 * k).toFixed(2), raw: t.raw, points: ctx.fair.round5(t.raw) }; at += (1.1 + t.n * 0.4) * k; });
    g.picked = null; g.show = show; g.step = 'reveal'; ctx.timer.start('show', +(at + 0.8).toFixed(2), { hidden: true }); ctx.fx('drum');
  },
  score(ctx, g) {
    g.step = 'scores'; ctx.timer.clear(); const prompt = ctx.content.prompts[g.q]; ctx.teams.forEach((t) => ctx.award(t.id, g.show[t.id].raw, 'Same Brain: ' + prompt));
    g.groups.forEach((it) => { if (it.struck || it.ids.filter((id) => ctx.playersOf(it.team).some((p) => p.id === id)).length < 2) return; const list = (g.used[it.team] = g.used[it.team] || []); if (it.used === null) list.push(texts(g, it)); else list[it.used] = [...new Set([...list[it.used], ...texts(g, it)])]; });
    ctx.fx(Object.values(g.show).some((t) => t.points > 0) ? 'bank' : 'end');
  },

  player(ctx, g, id, type, p) {
    if (type !== 'ANSWER') ctx.fail('That button does nothing right now.'); if (g.step !== 'type') ctx.fail('Too late, the answers are in.'); if (has(g, id)) ctx.fail('You’re already locked in.'); const v = ctx.text(p.value, MAX); if (!v) ctx.fail('Type something first.');
    g.answers[id] = v; if (ctx.active.every((x) => has(g, x.id))) { g.auto = ctx.now; this.check(ctx, g); }
  },
  timeUp(ctx, g, key) { if (key === 'type' && g.step === 'type') { g.auto = ctx.now; this.check(ctx, g); } else if (key === 'show' && g.step === 'reveal') this.score(ctx, g); },

  screen(ctx, g) {
    const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, prompt: ctx.content.prompts[g.q] }; if (g.step === 'type' || g.step === 'check') return { ...out, people: ctx.active.map((p) => ({ id: p.id, on: has(g, p.id) })) };
    return { ...out, teams: ctx.teams.map((t) => { const here = ctx.playersOf(t.id).map((p) => p.id); const stacks = g.groups.filter((x) => x.team === t.id).map((x) => ({ kind: x.struck ? 'struck' : x.used !== null ? 'used' : x.ids.filter((id) => here.includes(id)).length > 1 ? 'match' : 'alone', cards: x.ids.filter((id) => here.includes(id)).map((id) => ({ id, text: g.answers[id] })) })).filter((x) => x.cards.length);
      here.filter((id) => !has(g, id)).forEach((id) => stacks.push({ kind: 'none', cards: [{ id, text: '' }] })); const { at, gap, points } = g.show[t.id]; return { id: t.id, at, gap, points, stacks }; }) };
  },
  hostView(ctx, g) {
    const v = this.screen(ctx, g); const last = g.round >= g.rounds; const best = g.show ? ctx.teams.filter((t) => g.show[t.id].points === ALL).map((t) => t.name) : [];
    const say = { type: [v.prompt + '.', 'Type what you think your teammates will type. No talking!'], check: ['Hang on, let me read these…'], reveal: ['Read them out as they turn over.'], scores: [best.length ? 'Same brain: ' + best.join(' and ') + '!' : 'Nobody shares a whole brain this time.'] }[g.step];
    const out = { ...v, say, next: { type: 'Close the answers', check: 'Turn the answers over', reveal: 'Skip to the points', scores: last ? 'Finish the game' : 'Next prompt' }[g.step] }; if (g.step === 'type') return { ...out, players: ctx.active.map((p) => p.id), locked: Object.keys(g.answers) };
    return g.step !== 'check' ? out : { ...out, picked: g.picked, teams: ctx.teams.map((t) => ({ id: t.id, points: ctx.fair.round5(this.worth(ctx, g, t.id)), silent: ctx.playersOf(t.id).filter((p) => !has(g, p.id)).map((p) => p.id), used: (g.used[t.id] || []).map((u) => u.join(' / ')), groups: g.groups.map((x, key) => ({ key, team: x.team, ids: x.ids, struck: x.struck, used: x.used, texts: texts(g, x) })).filter((x) => x.team === t.id) })) };
  },
  phone(ctx, g, id) {
    const team = ctx.teamOf(id); const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, prompt: ctx.content.prompts[g.q], mine: has(g, id) ? g.answers[id] : null };
    if (g.step === 'type') return { ...out, left: ctx.active.filter((p) => !has(g, p.id)).length, mates: ctx.playersOf(team).map((p) => p.id).filter((x) => x !== id), used: (g.used[team] || []).map((u) => u[0]) }; if (g.step !== 'scores') return out;
    const it = g.groups.find((x) => x.ids.includes(id)); const twins = it ? it.ids.filter((x) => x !== id && ctx.playersOf(team).some((p) => p.id === x)) : []; return { ...out, kind: !it ? 'none' : it.struck ? 'struck' : it.used !== null ? 'used' : twins.length ? 'match' : 'alone', twins, points: g.show[team].points };
  },
  secrets(ctx, g) {
    if (g.step !== 'type' && g.step !== 'check') return []; const known = JSON.stringify([ctx.content.prompts[g.q], g.used, 'step type check people prompt mine left mates used round rounds true false null']).toLowerCase(); const out = ['"groups":', '"answers":', '"stacks":'];
    Object.values(g.answers).filter((t) => !known.includes(t.toLowerCase())).forEach((t) => out.push({ text: `"${t}"`, except: Object.keys(g.answers).filter((id) => g.answers[id].toLowerCase() === t.toLowerCase()) })); return out;
  },
  bot(ctx, g, id) { if (g.step !== 'type' || has(g, id)) return null; let r = 0; for (let k = ctx.players.findIndex((p) => p.id === id) + g.i * 3; k >= 0; k--) r = ctx.rand(); return { type: 'ANSWER', payload: { value: WORDS[(r < 0.6 ? g.i * 3 : Math.floor(r * 97)) % WORDS.length] } }; },
  hostBot(ctx, g) { // tries each button once in a while, so the tests press them all
    if (g.step !== 'check' || g.changes > 1 || ctx.now - g.auto < 600) return { type: 'NEXT' }; const rows = g.groups.map((x, key) => ({ ...x, key })); const chosen = pick(g, g.picked); const to = (type, payload) => ({ type, payload });
    if (chosen) { const other = rows.find((x) => x.team === chosen.team && x.key !== g.picked); if (g.i % 2 && (g.used[chosen.team] || []).length) return to('SAME_AS', { n: 0 }); return other ? to('MERGE', { key: other.key }) : to('PICK', { key: g.picked }); }
    const pair = rows.find((x) => x.ids.length > 1); const used = rows.find((x) => x.used !== null); const loose = rows.find((x) => rows.some((y) => y.team === x.team && y.key !== x.key)); const n = (g.i + g.changes) % 4;
    if (n === 0 && loose) return to('PICK', { key: loose.key }); if (n === 1 && pair) return to('SPLIT_UP', { key: pair.key }); if (n === 2 && used) return to('COUNT', { key: used.key }); return n === 3 && rows.length ? to('STRIKE', { key: rows.length - 1 }) : { type: 'NEXT' };
  },
  finished: (g) => g.done, same,
};
