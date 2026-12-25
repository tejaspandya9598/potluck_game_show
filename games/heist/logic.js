'use strict';
/* The Great Cake Heist: thieves, a bodyguard, an inspector and guests. Everyone taps every night, so a busy thumb proves nothing.
 * Nobody goes out on night one. Guests win by catching every thief; thieves win by equalling the others or lasting every night.
 * A round, for the host's counter, is a whole new heist with new roles. The nights inside it are a setting of their own.
 * Nothing ever waits for one phone: every wait has a clock, people marked away aren't waited for, and Next always works. */
const WIN = { guests: 150, thieves: 100 }; const STAY = 50; const GUESS = 25; const LEAST = 5; const DEMO = { night: 15, vote: 15 };
const isThief = (g, id) => g.roles[id] === 'thief'; const side = (g, id) => (isThief(g, id) ? 'thieves' : 'guests');
const loose = (g) => g.living.filter((id) => isThief(g, id)); // thieves nobody has caught yet
const holder = (g, role) => g.living.find((id) => g.roles[id] === role);
const here = (ctx, g) => g.living.filter((id) => !(ctx.player(id) || {}).away); // still in, and in the room
const agreed = (ctx, g) => { const t = loose(g).filter((id) => here(ctx, g).includes(id)); return t.every((id) => g.picks[id] && g.picks[id] === g.picks[t[0]]); };
const open = (g) => ['night', 'morning', 'day', 'vote'].includes(g.step) && !g.winner; // when people who are out may change their guess
const guesses = (g, id) => id in g.roles && !g.living.includes(id) && !isThief(g, id);
const rightNow = (g) => Object.keys(g.hunches).filter((id) => { const h = g.hunches[id]; const t = loose(g); return h.length > 0 && h.length === t.length && h.every((x) => t.includes(x)); });
const count = (n, one, many) => `${['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n] || n} ${n === 1 ? one : many}`;

module.exports = {
  id: 'heist', name: 'The Great Cake Heist', silent: false, size: 'big', minPlayers: LEAST,
  settings: {
    rounds: { label: 'Heists', unit: 'heist', value: 1, min: 1, max: 9, step: 1 },
    nights: { label: 'Nights in a heist', value: (ctx) => (ctx.active.length > 10 ? 7 : 5), min: 2, max: 9, step: 1 },
    thieves: { label: 'Thieves', value: (ctx) => (ctx.active.length <= 5 ? 1 : 2), min: 1, max: 4, step: 1 },
    night: { label: 'Seconds each night', value: 30, min: 15, max: 90, step: 5 },
    talk: { label: 'Seconds to argue', value: 120, min: 30, max: 300, step: 15 },
    vote: { label: 'Seconds to vote', value: 30, min: 10, max: 60, step: 5 },
  },
  init(ctx) { const g = { round: 0, rounds: ctx.demo ? 1 : ctx.settings.rounds, done: false }; this.nextRound(ctx, g); return g; },
  // A new heist: new roles for everyone in the room. Anyone who is away sits this one out.
  nextRound(ctx, g) {
    const ids = ctx.active.map((p) => p.id); if (ids.length < LEAST) ctx.fail(`A heist needs ${LEAST} people in the room.` + (g.round ? ' Bring somebody back, or tap − next to the heists and finish here.' : ' Mark somebody as back, or leave this game for later.'));
    const deck = ctx.shuffle(ids); const n = Math.max(1, Math.min(ctx.settings.thieves, Math.floor((ids.length - 1) / 2), ids.length - 3)); const roles = {}; deck.forEach((id, i) => { roles[id] = i < n ? 'thief' : i === n ? 'bodyguard' : i === n + 1 ? 'inspector' : 'guest'; });
    g.round += 1; Object.assign(g, { step: 'roles', i: g.round * 100, night: 1, nights: ctx.demo ? 1 : ctx.settings.nights, thieves: n, roles, living: ids, gone: [], seen: [], picks: {}, guarded: null, notes: {}, morning: null, ready: [], votes: {}, tally: null, hunches: {}, right: null, winner: null, why: null, scores: null });
  },

  // ---------- night ----------
  dusk(ctx, g) { Object.assign(g, { step: 'night', i: g.round * 100 + g.night, picks: {}, ready: [], votes: {}, tally: null, morning: null }); ctx.timer.start('night', ctx.demo ? DEMO.night : ctx.settings.night); ctx.fx('night'); },
  // Everyone sees the same grid of names. This says why a name can't be picked, or null when it can.
  blocked(g, id, x) {
    const role = g.roles[id]; if (role === 'bodyguard') return g.guarded === x ? 'You protected them last night. Pick someone else.' : null;
    if (x === id) return 'Not yourself. Pick someone else.'; return role === 'thief' && isThief(g, x) ? 'Not them. You’re in this together.' : null;
  },
  pick(ctx, g, id, x) {
    if (!g.living.includes(x)) ctx.fail('Tap someone who’s still in.'); const no = this.blocked(g, id, x); if (no) ctx.fail(no); g.picks[id] = x;
    if (here(ctx, g).every((p) => g.picks[p]) && agreed(ctx, g) && ctx.timer.left() > 4000) ctx.timer.start('night', 4);
  },
  wake(ctx, g) {
    const picks = loose(g).map((id) => g.picks[id]).filter(Boolean); const target = picks.length ? (picks.every((x) => x === picks[0]) ? picks[0] : ctx.pick(picks)) : null;
    const guard = holder(g, 'bodyguard'); const spy = holder(g, 'inspector'); const safe = (guard && g.picks[guard]) || null; const first = g.night === 1; const saved = !first && !!target && target === safe; const out = !first && !saved ? target : null;
    g.guarded = safe; g.morning = { target, saved, out };
    // What everybody can read on their own card this morning.
    g.living.forEach((id) => {
      if (id === out) return; const who = (isThief(g, id) ? target : g.picks[id]) || null; const note = { night: g.night, who };
      if (isThief(g, id)) note.end = !target ? 'none' : first ? 'first' : saved ? 'saved' : 'out'; if (id === guard) note.end = saved ? 'saved' : 'quiet'; if (id === spy && who) note.caught = isThief(g, who); (g.notes[id] = g.notes[id] || []).push(note);
    });
    g.step = 'morning'; ctx.timer.clear(); if (out) this.remove(g, out, 'night'); ctx.fx('start'); // the big screen plays the good or bad news when the pantry opens
  },

  // ---------- going out, and who has won ----------
  remove(g, id, how) {
    const right = rightNow(g); g.living = g.living.filter((x) => x !== id); g.gone.push({ id, how, night: g.night }); this.judge(g, false); if (g.winner) { g.right = right; return; }
    // Names that turned out wrong are crossed off everyone's guess, and too many names means picking again.
    Object.keys(g.hunches).forEach((h) => { const left = g.hunches[h].filter((x) => x !== id); g.hunches[h] = left.length > loose(g).length ? [] : left; });
  },
  judge(g, dayOver) {
    const bad = loose(g).length; if (!bad) Object.assign(g, { winner: 'guests', why: 'caught' }); else if (bad >= g.living.length - bad) Object.assign(g, { winner: 'thieves', why: 'equal' });
    else if (dayOver && g.night >= g.nights) Object.assign(g, { winner: 'thieves', why: 'nights' });
  },
  onward(ctx, g) {
    if (!g.winner) this.judge(g, true); if (ctx.demo && g.gone.some((x) => isThief(g, x.id))) Object.assign(g, { winner: 'guests', why: 'caught' }); // one catch is enough in the practice
    if (g.winner) return this.finish(ctx, g); g.night += 1; this.dusk(ctx, g);
  },
  finish(ctx, g) {
    if (!g.right) g.right = rightNow(g); g.step = 'end'; ctx.timer.clear();
    g.scores = Object.fromEntries(Object.keys(g.roles).map((id) => [id, (side(g, id) === g.winner ? WIN[g.winner] + (g.living.includes(id) ? STAY : 0) : 0) + (g.right.includes(id) ? GUESS : 0)]));
    g.sums = {}; ctx.teams.forEach((t) => { const mine = ctx.playersOf(t.id).filter((p) => p.id in g.roles); g.sums[t.id] = ctx.fair.round5(2 * ctx.fair.average(mine.map((p) => g.scores[p.id]))); ctx.award(t.id, g.sums[t.id], ctx.demo ? 'Practice' : `Cake Heist: the ${g.winner} won`); }); ctx.fx('fanfare');
  },

  // ---------- day ----------
  day(ctx, g) { g.step = 'day'; ctx.timer.start('talk', ctx.settings.talk); ctx.fx('start'); },
  poll(ctx, g) { g.step = 'vote'; g.votes = {}; ctx.timer.start('vote', ctx.demo ? DEMO.vote : ctx.settings.vote); ctx.fx('reveal'); },
  tallyUp(ctx, g) {
    const by = {}; g.living.forEach((id) => { const x = g.votes[id]; if (x) (by[x] = by[x] || []).push(id); }); const rows = Object.keys(by).map((id) => ({ id, by: by[id] })).sort((a, b) => b.by.length - a.by.length || g.living.indexOf(a.id) - g.living.indexOf(b.id));
    const level = rows.filter((r) => r.by.length === rows[0].by.length); g.tally = { rows, tie: level.length > 1, out: level.length === 1 ? level[0].id : null }; g.step = 'tally'; ctx.timer.clear(); ctx.fx('reveal');
  },

  host(ctx, g, type) {
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'roles') return this.dusk(ctx, g); if (g.step === 'night') return this.wake(ctx, g);
    if (g.step === 'morning') return g.winner ? this.finish(ctx, g) : ctx.demo ? this.poll(ctx, g) : this.day(ctx, g);
    if (g.step === 'day') return this.poll(ctx, g); if (g.step === 'vote') return this.tallyUp(ctx, g);
    if (g.step === 'tally') { if (!g.tally.out) return this.onward(ctx, g); g.step = 'verdict'; this.remove(g, g.tally.out, 'vote'); ctx.fx('drum'); return; }
    if (g.step === 'verdict') return this.onward(ctx, g); if (g.round < g.rounds) { this.nextRound(ctx, g); ctx.fx('whoosh'); } else g.done = true;
  },
  timeUp(ctx, g, key) { if (key === 'night' && g.step === 'night') this.wake(ctx, g); else if (key === 'talk' && g.step === 'day') this.poll(ctx, g); else if (key === 'vote' && g.step === 'vote') this.tallyUp(ctx, g); },

  player(ctx, g, id, type, p) {
    if (!(id in g.roles)) ctx.fail('You’re in from the next heist.'); const alive = g.living.includes(id); const x = typeof p.value === 'string' ? p.value : '';
    if (type === 'SEEN') { if (!g.seen.includes(id)) g.seen.push(id); return; }
    if (type === 'PICK') { if (g.step !== 'night') ctx.fail('It’s not night any more.'); if (!alive) ctx.fail('You’re out, so you sleep through this.'); return this.pick(ctx, g, id, x); }
    if (type === 'READY') { if (g.step !== 'day' || !alive) ctx.fail('Not right now.'); g.ready = g.ready.filter((y) => y !== id); if (p.on !== false) g.ready.push(id); if (here(ctx, g).every((y) => g.ready.includes(y)) && ctx.timer.left() > 3000) ctx.timer.start('talk', 3); return; } // a short clock, not a jump: the host may be tapping “Start the vote” right now, and that tap mustn't close it
    if (type === 'VOTE') {
      if (g.step !== 'vote') ctx.fail('Voting is closed.'); if (!alive) ctx.fail('You’re out, so you can’t vote.'); if (x === id) ctx.fail('You can’t vote for yourself.'); if (!g.living.includes(x)) ctx.fail('Tap someone who’s still in.');
      g.votes[id] = x; if (here(ctx, g).every((y) => g.votes[y]) && ctx.timer.left() > 3000) ctx.timer.start('vote', 3); return;
    }
    if (type === 'GUESS') {
      if (!guesses(g, id) || !open(g)) ctx.fail('You can’t guess right now.'); if (!g.living.includes(x)) ctx.fail('Tap someone who’s still in.');
      const rest = (g.hunches[id] || []).filter((y) => y !== x); g.hunches[id] = p.on === false ? rest : [...rest, x].slice(-loose(g).length); return;
    }
    ctx.fail('That button does nothing right now.');
  },

  screen(ctx, g) {
    const end = g.step === 'end'; const present = here(ctx, g); const out = { step: g.step, i: g.i, demo: ctx.demo, round: g.round, rounds: g.rounds, night: g.night, nights: g.nights, thieves: g.thieves, people: ctx.players.filter((p) => p.id in g.roles).map((p) => { const x = g.gone.find((y) => y.id === p.id); return { id: p.id, ...(x ? { how: x.how } : {}), ...(x || end ? { was: g.roles[p.id] } : {}) }; }) };
    if (g.step === 'roles') { out.guests = Object.keys(g.roles).length - g.thieves - 2; out.wait = present; out.did = present.filter((id) => g.seen.includes(id)); }
    if (g.step === 'night' || g.step === 'vote' || g.step === 'day') { out.wait = present; out.did = present.filter((id) => (g.step === 'day' ? g.ready.includes(id) : g.step === 'night' ? g.picks[id] : g.votes[id])); }
    if (g.step === 'morning') out.morning = { first: g.night === 1, saved: g.morning.saved, out: g.morning.out }; if (g.step === 'tally') out.tally = g.tally; if (g.step === 'verdict') out.verdict = { id: g.tally.out, was: g.roles[g.tally.out], left: loose(g).length };
    if (end) Object.assign(out, { winner: g.winner, why: g.why, right: g.right, scores: g.scores, sums: g.sums }); return out;
  },
  hostView(ctx, g) {
    const name = (id) => (id ? ctx.player(id).name : 'nobody'); const out = this.screen(ctx, g); const m = g.morning; const t = g.tally; const end = g.step === 'end';
    if (!end) out.secret = { roles: g.roles, living: g.living, ...(g.step === 'night' ? { picks: g.picks } : {}), ...(m ? { target: m.target, guard: g.guarded } : {}) };
    out.away = g.living.filter((id) => ctx.player(id).away);
    const mins = ctx.settings.talk % 60 ? ctx.settings.talk + ' seconds' : ctx.settings.talk === 60 ? 'one minute' : ctx.settings.talk / 60 + ' minutes';
    out.say = {
      roles: ctx.demo ? ['Practice roles first. Hold the card on your phone to peek, and let go to hide it.', 'You’ll get new roles for the real thing.'] : [(g.round > 1 ? 'New heist, new roles! ' : '') + 'Hold the card on your phone to see your role. Show nobody, not even your teammate.', `${count(g.thieves, 'person here is a thief', 'of you are thieves')}. Showing your role costs 50.`],
      night: [g.night === 1 ? 'Night one. Everyone, tap a name on your phone. Tonight is safe.' : `Night ${g.night}. Everyone taps, so eyes on your own phone and faces straight.`, 'No talking until morning.'],
      morning: m && (m.out ? ['Good morning, everyone. Well, almost everyone.', `The thieves knocked out ${name(m.out)}.`] : g.night === 1 ? ['Good morning! Everybody’s safe, but a slice of cake is missing.', 'Somebody in this room has crumbs on their chin.'] : m.saved ? ['Good morning! The thieves went for somebody last night.', 'But the bodyguard was in the way. Nobody is out.'] : ['Good morning! The thieves overslept. Nobody is out.']),
      day: [`Who took the cake? You have ${mins}. Accuse somebody. Defend yourself.`, ...(g.gone.length ? ['If you’re out, no hints. Guess the thieves on your phone.'] : [])], vote: ['Time to vote. The top vote goes out in the snow. A tie saves everyone.'],
      tally: t && (t.out ? [`The votes are in. ${name(t.out)}, get your coat.`, 'But were they a thief?'] : [t.tie ? 'It’s a tie, so everyone is saved.' : 'Nobody voted, so nobody goes out.']),
      verdict: g.step === 'verdict' && (isThief(g, t.out) ? [`${name(t.out)} was a thief!`, ctx.demo ? 'Well spotted.' : loose(g).length ? `But ${loose(g).length === 1 ? 'there’s still one' : 'there are still ' + loose(g).length} out there.` : 'And that was the last of them.'] : [`${name(t.out)} was innocent. You monsters.`]),
      end: end && [g.winner === 'guests' ? (ctx.demo ? 'You caught one, so the guests win the practice!' : 'Every thief is caught. The guests win!') : g.why === 'equal' ? 'The thieves can’t be outvoted any more. The thieves win!' : 'The thieves lasted every night. The thieves win!', ...(ctx.demo ? ['Now forget all that. You’re about to get new roles.'] : [])],
    }[g.step] || [];
    const over = g.winner || g.night >= g.nights; const on = over ? 'Show who won' : 'Night ' + (g.night + 1);
    out.next = { roles: ctx.demo ? 'Start the practice night' : 'Start night 1', night: 'Wake everyone up', morning: g.winner ? 'Show who won' : ctx.demo ? 'Start the vote' : 'Start the argument', day: 'Start the vote', vote: 'Close the vote', tally: t && t.out ? 'Were they a thief?' : on, verdict: on, end: ctx.demo ? 'End the practice' : g.round < g.rounds ? `Deal heist ${g.round + 1}` : 'Finish the game' }[g.step];
    return out;
  },
  phone(ctx, g, id) {
    const out = { step: g.step, i: g.i, demo: ctx.demo, night: g.night, nights: g.nights }; if (!(id in g.roles)) return { ...out, sitting: true };
    const role = g.roles[id]; const alive = g.living.includes(id); Object.assign(out, { total: g.thieves, alive, role, seen: g.seen.includes(id) });
    if (role === 'thief' && g.thieves > 1) out.partners = Object.keys(g.roles).filter((x) => x !== id && isThief(g, x));
    if (g.step === 'end') return Object.assign(out, { won: side(g, id) === g.winner, winner: g.winner, right: g.right.includes(id), points: g.scores[id] });
    if (alive) {
      out.notes = (g.notes[id] || []).slice(-3); if (g.step === 'day') out.ready = g.ready.includes(id); if (g.step === 'tally') out.mine = g.votes[id] || null;
      if (g.step === 'night') { out.names = g.living.map((x) => ({ id: x, no: this.blocked(g, id, x) })); out.mine = g.picks[id] || null; if (role === 'thief') { out.mates = loose(g).filter((x) => x !== id); out.theirs = Object.fromEntries(out.mates.filter((x) => g.picks[x]).map((x) => [x, g.picks[x]])); } }
      if (g.step === 'vote') { out.names = g.living.map((x) => ({ id: x, no: x === id ? 'You can’t vote for yourself.' : null })); out.mine = g.votes[id] || null; }
      return out;
    }
    const x = g.gone.find((y) => y.id === id); Object.assign(out, { how: x.how, fresh: x.night === g.night && (g.step === 'verdict' || (g.step === 'morning' && x.how === 'night')) });
    if (guesses(g, id)) { out.need = loose(g).length; out.picked = g.hunches[id] || []; out.open = open(g); out.names = g.living.map((y) => ({ id: y, no: null })); }
    return out;
  },
  secrets(ctx, g) {
    if (g.step === 'end') return []; const by = (role) => Object.keys(g.roles).filter((id) => g.roles[id] === role);
    return [...['thief', 'bodyguard', 'inspector', 'guest'].map((r) => ({ text: `"role":"${r}"`, except: by(r) })), ...['partners', 'theirs', 'mates'].map((k) => ({ text: `"${k}":`, except: by('thief') })), { text: '"caught":', except: by('inspector') }, '"secret":', '"target":', '"picks":', '"roles":', '"hunches":', ...(g.step === 'tally' ? [] : ['"by":'])];
  },
  bot(ctx, g, id) {
    if (!(id in g.roles)) return null; const some = (list) => (list.length ? ctx.pick(list) : null); const alive = g.living.includes(id);
    if (g.step === 'roles') return g.seen.includes(id) ? null : { type: 'SEEN', payload: {} };
    if (g.step === 'night' && alive) { const mate = loose(g).find((x) => x !== id && g.picks[x]); if (isThief(g, id) && mate && g.picks[mate] !== g.picks[id]) return { type: 'PICK', payload: { value: g.picks[mate] } }; if (g.picks[id]) return null; return { type: 'PICK', payload: { value: some(g.living.filter((y) => !this.blocked(g, id, y))) } }; }
    if (g.step === 'day' && alive) return g.ready.includes(id) ? null : { type: 'READY', payload: { on: true } };
    if (g.step === 'vote' && alive) return g.votes[id] ? null : { type: 'VOTE', payload: { value: some(g.living.filter((x) => x !== id)) } };
    if (open(g) && guesses(g, id) && (g.hunches[id] || []).length < loose(g).length) return { type: 'GUESS', payload: { value: some(g.living.filter((x) => !(g.hunches[id] || []).includes(x))), on: true } };
    return null;
  },
  hostBot() { return { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
