'use strict';
/* Same Brain: everyone types an answer, and teammates score for writing the same thing. */
const { same, group } = require('./match.js');
const prompt = (ctx, g) => ctx.content.prompts[g.order[g.i]];
const at = (ctx, g, key) => { const k = typeof key === 'number' ? key : NaN; return g.groups[k] || ctx.fail('That answer isn’t on the list any more.'); };
const WORDS = ['turkey', 'Turkeys', 'the turky', 'ham', 'my uncle', 'glitter', 'socks', 'burnt sprouts', 'charades', 'eggnog'];

module.exports = {
  id: 'brain', name: 'Same Brain', silent: true, size: 'big', minPlayers: 4,
  settings: { prompts: { label: 'Prompts', value: 8, min: 3, max: 12, step: 1 }, secs: { label: 'Seconds to type', value: 20, min: 10, max: 60, step: 5 } },
  init(ctx) { const all = ctx.shuffle(ctx.content.prompts.map((_, i) => i)); const g = { step: 'type', i: 0, order: all.slice(0, ctx.demo ? 1 : ctx.settings.prompts), answers: {}, groups: [], picked: null, touched: false, points: null, auto: 0, done: false }; this.ask(ctx, g); return g; },
  ask(ctx, g) { Object.assign(g, { step: 'type', answers: {}, groups: [], picked: null, touched: false, points: null }); ctx.timer.start('type', ctx.settings.secs); ctx.fx('reveal'); },
  host(ctx, g, type, p) {
    if (type === 'NEXT') {
      if (ctx.now - g.auto < 600) return; // it moved on by itself as the host tapped: don’t skip a step
      if (g.step === 'type') return this.check(ctx, g); if (g.step === 'check') return this.reveal(ctx, g);
      g.i += 1; if (g.i >= g.order.length) g.done = true; else this.ask(ctx, g); return;
    }
    if (!['PICK', 'MERGE', 'SPLIT_UP', 'STRIKE'].includes(type)) ctx.fail('That button does nothing right now.'); if (g.step !== 'check') ctx.fail('Answers can only be changed before the reveal.');
    if (type === 'PICK' && p.key === null) { g.picked = null; return; }
    const it = at(ctx, g, p.key);
    if (type === 'PICK') { g.picked = g.picked === p.key ? null : p.key; return; }
    g.touched = true;
    if (type === 'STRIKE') { it.struck = !it.struck; g.picked = null; return; }
    if (type === 'MERGE') { if (g.picked === null || g.picked === p.key) ctx.fail('Tap Merge on another answer first.'); const other = at(ctx, g, g.picked); it.ids.push(...other.ids); it.struck = it.struck && other.struck; g.groups.splice(g.picked, 1); g.picked = null; return; }
    if (it.ids.length < 2) ctx.fail('That’s only one answer.'); g.groups.splice(p.key, 1, ...it.ids.map((id) => ({ ids: [id], struck: it.struck }))); g.picked = null;
  },
  check(ctx, g) {
    g.groups = group(ctx.players.filter((p) => g.answers[p.id]).map((p) => ({ id: p.id, text: g.answers[p.id] }))).map((ids) => ({ ids, struck: false })).sort((a, b) => b.ids.length - a.ids.length); g.step = 'check'; ctx.timer.clear(); ctx.fx('lock');
  },
  // Which answer a player ended up with: the number of their group, or null if they have none or it was struck.
  groupOf(g, id) { const k = g.groups.findIndex((x) => x.ids.includes(id)); return k < 0 || g.groups[k].struck ? null : k; },
  reveal(ctx, g) {
    g.points = {}; let best = false; ctx.teams.forEach((t) => { const share = ctx.fair.pairShare(ctx.playersOf(t.id).map((p) => this.groupOf(g, p.id)), (a, b) => a === b); if (share > 0) best = true; g.points[t.id] = ctx.award(t.id, 40 * share - 10 * (1 - share), 'Same Brain: ' + prompt(ctx, g)); }); g.step = 'reveal'; ctx.fx(best ? 'right' : 'wrong');
  },
  player(ctx, g, id, type, p) {
    if (type !== 'ANSWER') ctx.fail('That button does nothing right now.'); if (g.step !== 'type') ctx.fail('Too late, the answers are in.'); const v = ctx.text(p.value, 30); if (!v) ctx.fail('Type something first.');
    g.answers[id] = v; if (ctx.players.every((x) => g.answers[x.id])) { g.auto = ctx.now; this.check(ctx, g); }
  },
  timeUp(ctx, g, key) { if (key === 'type' && g.step === 'type') this.check(ctx, g); },
  screen(ctx, g) {
    const out = { step: g.step, i: g.i, total: g.order.length, prompt: prompt(ctx, g) }; if (g.step !== 'reveal') return { ...out, people: ctx.players.map((p) => ({ id: p.id, team: p.team, on: !!g.answers[p.id] })) };
    out.teams = ctx.teams.map((t) => {
      const stacks = []; ctx.playersOf(t.id).forEach((p) => { const k = this.groupOf(g, p.id); const card = { id: p.id, text: g.answers[p.id] || null }; const with_ = k === null ? null : stacks.find((s) => s.k === k); if (with_) with_.cards.push(card); else stacks.push({ k, struck: k === null && !!g.answers[p.id], cards: [card] }); });
      return { id: t.id, points: g.points[t.id], stacks: stacks.sort((a, b) => b.cards.length - a.cards.length).map(({ struck, cards }) => ({ struck, cards })) };
    }); return out;
  },
  hostView(ctx, g) {
    const s = this.screen(ctx, g); const groups = g.groups.map((x, key) => ({ key, struck: x.struck, texts: [...new Set(x.ids.map((id) => g.answers[id]))], ids: x.ids }));
    const best = g.step === 'reveal' ? s.teams.filter((t) => t.points === 40).map((t) => ctx.team(t.id).name) : [];
    return { ...s, groups, picked: g.picked, answers: g.answers, players: ctx.players.map((p) => p.id), say: { type: [prompt(ctx, g) + '.', 'Type what you think your teammates will type. No talking!'], check: ['Hang on, let me read these…'], reveal: best.length ? ['Same brain: ' + best.join(', ') + '!'] : ['Read out the best ones.'] }[g.step], next: { type: 'Close the answers', check: 'Reveal the answers', reveal: g.i + 1 < g.order.length ? 'Next prompt' : 'Finish the game' }[g.step] };
  },
  phone(ctx, g, id) {
    const out = { step: g.step, i: g.i, total: g.order.length, demo: ctx.demo, prompt: prompt(ctx, g), mine: g.answers[id] || null, left: g.step === 'type' ? ctx.players.filter((p) => !g.answers[p.id]).length : 0 }; if (g.step !== 'reveal') return out;
    const team = ctx.teamOf(id); const k = this.groupOf(g, id); return { ...out, struck: k === null && !!g.answers[id], points: g.points[team], twins: k === null ? [] : ctx.playersOf(team).filter((p) => p.id !== id && this.groupOf(g, p.id) === k).map((p) => p.id) };
  },
  scoring(ctx) { const sizes = ctx.teams.map((t) => ctx.playersOf(t.id).length); return [{ label: 'Your whole team matches', points: 40 }, ...(sizes.includes(3) ? [{ label: 'Team of three, and two match', points: 5 }] : sizes.some((n) => n > 3) ? [{ label: 'Only some of you match', points: 'In between' }] : []), { label: 'Nobody matches', points: -10 }, { label: 'Matching another team', points: 0 }]; },
  secrets(ctx, g) {
    if (g.step === 'reveal') return []; const known = JSON.stringify([prompt(ctx, g), 'step type check people prompt mine left total demo true false null']).toLowerCase(); const out = ['"groups":', '"answers":', '"stacks":'];
    Object.values(g.answers).filter((t) => !known.includes(t.toLowerCase())).forEach((t) => out.push({ text: `"${t}"`, except: ctx.players.filter((p) => String(g.answers[p.id] || '').toLowerCase() === t.toLowerCase()).map((p) => p.id) })); return out;
  },
  bot(ctx, g, id) { if (g.step !== 'type' || g.answers[id]) return null; let r = 0; for (let k = ctx.players.findIndex((p) => p.id === id) + g.i * 3; k >= 0; k--) r = ctx.rand(); return { type: 'ANSWER', payload: { value: WORDS[Math.floor(r * r * WORDS.length)] } }; },
  hostBot(ctx, g) {
    const n = g.groups.length; if (g.step !== 'check' || n < 3 || g.touched) return { type: 'NEXT' }; if (g.picked !== null) return { type: 'MERGE', payload: { key: g.picked ? 0 : 1 } };
    return g.i % 3 === 0 ? { type: 'PICK', payload: { key: n - 1 } } : g.i % 3 === 1 ? { type: 'STRIKE', payload: { key: n - 1 } } : { type: 'NEXT' };
  },
  finished(g) { return g.done; }, same,
};
