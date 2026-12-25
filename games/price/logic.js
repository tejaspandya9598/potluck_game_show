'use strict';
/* Price Check: one item a round, one locked price per team. The closest wins and the farthest pays. On the last few items, going over can't win.
 * item: teams agree and one person types. prices: every team's price is up. tag: the real price turns round. reveal: who won and who pays. */
const PAYS = { closest: 25, under: 50 }; const FAR = 15; const LAST = 3; const HANG = 3.5; const TURN = 2.2;
const money = (cents) => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const now = (ctx, g) => { const x = ctx.content[g.item.list][g.item.n]; return { ...x, cents: Math.round(x.price * 100) }; };
// The last three items are "don't go over", but there is always an ordinary one first. Once that has begun it holds to the end, even if rounds are added.
const ruleAt = (g, round) => (g.twisted || (round > 1 && round > g.rounds - LAST) ? 'under' : 'closest');
// The next teammate round the table who is here.
function after(ctx, team, id) { const all = ctx.players.filter((p) => p.team === team); const here = ctx.playersOf(team).map((p) => p.id); const k = all.findIndex((p) => p.id === id); for (let i = 1; i <= all.length; i++) { const p = all[(k + i) % all.length]; if (here.includes(p.id)) return p.id; } return here[0]; }
// Who types for a team. If that person steps away, the job moves on by itself.
const typist = (ctx, g, team) => (ctx.playersOf(team).some((p) => p.id === g.typist[team]) ? g.typist[team] : after(ctx, team, g.typist[team]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = (iso) => { const m = /^\d{4}-(\d\d)-(\d\d)$/.exec(iso || ''); return m && MONTHS[m[1] - 1] ? Number(m[2]) + ' ' + MONTHS[m[1] - 1] : 'the day we looked'; };
const off = (ctx, g, team) => g.locks[team].cents - now(ctx, g).cents;

module.exports = {
  id: 'price', name: 'Price Check', silent: false, size: 'big', minPlayers: 4,
  settings: {
    rounds: { label: 'Items', unit: 'item', value: 10, min: 1, max: 12 },
    seconds: { label: 'Seconds to agree', value: (ctx) => (ctx.demo ? 20 : 30), min: 10, max: 90, step: 5 },
  },
  init(ctx) { const g = { step: 'item', i: 0, round: 0, rounds: ctx.demo ? 2 : ctx.settings.rounds, twisted: false, seen: [], typist: {}, locks: {}, won: [], lost: [], done: false }; this.nextRound(ctx, g); return g; },
  mostRounds: (ctx, g) => Math.max(g.rounds, g.round + ctx.left('closest') + ctx.left('under')),
  nextRound(ctx, g) {
    g.round += 1; const rule = ruleAt(g, g.round); const other = rule === 'under' ? 'closest' : 'under'; const list = ctx.left(rule) || !ctx.left(other) ? rule : other;
    const have = (name) => (ctx.content[name] || []).length > 0; const from = have(list) ? list : other; const n = ctx.deal(from, (x, i) => !g.seen.includes(from + i)); g.seen.push(from + n);
    ctx.teams.forEach((t) => { g.typist[t.id] = g.round === 1 ? ctx.playersOf(t.id)[0].id : after(ctx, t.id, typist(ctx, g, t.id)); });
    Object.assign(g, { i: g.round - 1, item: { list: from, n }, rule, locks: {}, won: [], lost: [] });
    if (rule === 'under' && !g.twisted) { g.twisted = true; g.step = 'twist'; ctx.timer.clear(); ctx.fx('fanfare'); } else this.open(ctx, g);
  },
  open(ctx, g) { g.step = 'item'; ctx.timer.start('price', ctx.settings.seconds); },
  host(ctx, g, type, p) {
    if (type === 'TYPIST') {
      const id = String(p.player); const team = ctx.teamOf(id); if (g.step !== 'item') ctx.fail('Wait for the next item.'); if (!team || !ctx.playersOf(team).some((x) => x.id === id)) ctx.fail('Pick somebody who’s playing.');
      if (g.locks[team]) ctx.fail(ctx.team(team).name + ' have already locked a price.'); g.typist[team] = id; return;
    }
    if (type !== 'NEXT') ctx.fail('That button does nothing right now.');
    if (g.step === 'twist') { ctx.fx('whoosh'); return this.open(ctx, g); } if (g.step === 'item') return this.prices(ctx, g); if (g.step === 'prices') return this.turn(ctx, g); if (g.step === 'tag') return this.judge(ctx, g);
    if (g.round < g.rounds) { ctx.fx('whoosh'); this.nextRound(ctx, g); } else g.done = true;
  },
  player(ctx, g, id, type, p) {
    if (type !== 'LOCK') ctx.fail('That button does nothing right now.'); if (g.step === 'twist') ctx.fail('Wait for the next item.'); if (g.step !== 'item') ctx.fail('Too late. The prices are in.');
    const team = ctx.teamOf(id); const own = g.locks[team]; if (own) ctx.fail(ctx.player(own.by).name + ' already locked ' + money(own.cents) + '.'); const who = typist(ctx, g, team); if (who !== id) ctx.fail(ctx.player(who).name + ' types this one.');
    const cents = typeof p.value === 'number' ? Math.round(p.value * 100) : NaN; if (!Number.isFinite(cents) || cents < 1) ctx.fail('Type a price above zero.'); if (cents > 9_999_999) ctx.fail('Nobody here can afford that. Go lower.');
    g.locks[team] = { cents, by: id }; ctx.fx('lock'); if (ctx.teams.every((t) => g.locks[t.id])) this.prices(ctx, g);
  },
  prices(ctx, g) { g.step = 'prices'; ctx.timer.start('hang', HANG); ctx.fx('drum'); },
  turn(ctx, g) { g.step = 'tag'; ctx.timer.start('turn', TURN); ctx.fx('reveal'); },
  judge(ctx, g) {
    const x = now(ctx, g); const all = ctx.teams.map((t) => ({ id: t.id, far: g.locks[t.id] ? Math.abs(off(ctx, g, t.id)) : Infinity, over: !!g.locks[t.id] && off(ctx, g, t.id) > 0 }));
    const fair = all.filter((r) => r.far < Infinity && (g.rule === 'closest' || !r.over)); const best = Math.min(...fair.map((r) => r.far)); g.won = fair.filter((r) => r.far === best).map((r) => r.id);
    const rest = all.filter((r) => !g.won.includes(r.id)); const worst = Math.max(...rest.map((r) => r.far)); g.lost = rest.filter((r) => r.far === worst).map((r) => r.id); // no price at all is the farthest of all
    g.step = 'reveal'; ctx.timer.clear(); g.won.forEach((t) => ctx.award(t, PAYS[g.rule], 'Price Check: ' + x.name)); g.lost.forEach((t) => ctx.award(t, -FAR, 'Price Check, farthest: ' + x.name)); ctx.fx(g.won.length ? 'right' : 'wrong');
  },
  timeUp(ctx, g, key) { if (key === 'price' && g.step === 'item') this.prices(ctx, g); else if (key === 'hang' && g.step === 'prices') this.turn(ctx, g); else if (key === 'turn' && g.step === 'tag') this.judge(ctx, g); },
  // How each team did. Nothing about the real price gets out before the tag has turned.
  rows(ctx, g) {
    return ctx.teams.map((t) => {
      const l = g.locks[t.id]; const row = { team: t.id, price: l ? money(l.cents) : null }; if (g.step !== 'reveal') return row; const d = l ? off(ctx, g, t.id) : 0; const over = !!l && g.rule === 'under' && d > 0;
      return { ...row, off: !l ? 'No price' : d === 0 ? 'Spot on' : money(Math.abs(d)) + ' ' + (over ? 'over' : d > 0 ? 'too high' : 'too low'), over, won: g.won.includes(t.id), lost: g.lost.includes(t.id), points: g.won.includes(t.id) ? PAYS[g.rule] : g.lost.includes(t.id) ? -FAR : 0 };
    });
  },
  base(ctx, g) { const out = { step: g.step, i: g.i, round: g.round, rounds: g.rounds, rule: g.rule, pays: PAYS[g.rule], far: FAR, demo: ctx.demo, left: g.rounds - g.round + 1 }; if (g.step === 'twist') return out; const x = now(ctx, g); return { ...out, name: x.name, detail: x.detail || '', date: day(x.checked), ...(['tag', 'reveal'].includes(g.step) ? { real: money(x.cents) } : {}) }; },
  screen(ctx, g) {
    const v = this.base(ctx, g); if (g.step === 'twist') return v;
    return g.step === 'item' ? { ...v, typing: ctx.teams.map((t) => ({ team: t.id, who: g.locks[t.id] ? g.locks[t.id].by : typist(ctx, g, t.id), locked: !!g.locks[t.id] })) } : { ...v, rows: this.rows(ctx, g) };
  },
  hostView(ctx, g) {
    const v = this.base(ctx, g); const rule = g.rule === 'under' ? `Closest without going over wins ${PAYS.under}. Farthest loses ${FAR}.` : `Closest price wins ${PAYS.closest}. Farthest loses ${FAR}.`;
    if (g.step === 'twist') return { ...v, say: [`New rule for ${v.left === 1 ? 'the last item' : 'the last ' + v.left + ' items'}: don’t go over!`, `Closest without going over wins ${PAYS.under}. Even one cent too much can’t win.`], next: 'Show the next item' };
    const x = now(ctx, g); const names = (ids) => ids.map((t) => ctx.team(t).name).join(' and ');
    const say = { item: [x.name + '. ' + (x.detail ? x.detail + (/[.!?]$/.test(x.detail) ? ' ' : '. ') : '') + 'How much?', rule], prices: ['Those are the prices. And it really costs…'], tag: [money(x.cents) + '!'], reveal: [g.won.length ? `${names(g.won)} ${g.won.length > 1 ? 'tie, and win ' + PAYS[g.rule] + ' each.' : 'win ' + PAYS[g.rule] + '.'}` : 'Nobody wins this one.', g.lost.length ? `${names(g.lost)} ${g.lost.length > 1 ? 'were' : 'were the'} farthest and lose ${FAR}${g.lost.length > 1 ? ' each' : ''}.` : ''].filter(Boolean) }[g.step];
    const next = { item: 'Show the teams’ prices', prices: 'Turn the tag', tag: 'Who won?', reveal: g.round >= g.rounds ? 'Finish the game' : !g.twisted && ruleAt(g, g.round + 1) === 'under' ? 'New rule: don’t go over' : 'Next item' }[g.step]; const site = /^https?:\/\/(?:www\.)?([^/]+)/.exec(x.source || '');
    return { ...v, say, next, answer: money(x.cents), source: site ? 'From ' + site[1] + ', checked on ' + day(x.checked) : '', rows: this.rows(ctx, g), teams: ctx.teams.map((t) => { const l = g.locks[t.id]; const who = l ? l.by : typist(ctx, g, t.id); return { team: t.id, who, price: l ? money(l.cents) : null, mates: l ? [] : ctx.playersOf(t.id).map((p) => p.id).filter((id) => id !== who) }; }) };
  },
  phone(ctx, g, id) {
    const v = this.base(ctx, g); const team = ctx.teamOf(id); const l = g.locks[team]; const out = { ...v, who: l ? l.by : typist(ctx, g, team), lock: l ? money(l.cents) : null }; if (g.step !== 'reveal') return { ...out, mine: out.who === id };
    const { off: far, over, won, lost, points } = this.rows(ctx, g).find((r) => r.team === team); return { ...out, mine: out.who === id, off: far, over, won, lost, points };
  },
  secrets(ctx, g) {
    if (g.step === 'twist') { const x = now(ctx, g); return [x.name, money(x.cents)]; } if (g.step !== 'item' && g.step !== 'prices') return []; const real = money(now(ctx, g).cents);
    const said = (text) => ctx.players.filter((p) => g.locks[p.team] && money(g.locks[p.team].cents).includes(text)).map((p) => p.id); const typed = ctx.teams.filter((t) => g.locks[t.id]).map((t) => money(g.locks[t.id].cents));
    return g.step === 'prices' ? [{ text: real, except: typed.some((x) => x.includes(real)) ? ['screen', ...said(real)] : [] }] : [real, ...typed].map((text) => ({ text, except: said(text) }));
  },
  bot(ctx, g, id) { const team = ctx.teamOf(id); return g.step === 'item' && !g.locks[team] && typist(ctx, g, team) === id ? { type: 'LOCK', payload: { value: Math.max(1, Math.round(now(ctx, g).cents * (0.6 + ctx.rand() * 0.7))) / 100 } } : null; },
  hostBot(ctx, g) { const free = g.step === 'item' ? ctx.teams.filter((t) => !g.locks[t.id]) : []; if (free.length && ctx.rand() < 0.15) { const mates = ctx.playersOf(ctx.pick(free).id).filter((p) => typist(ctx, g, p.team) !== p.id); if (mates.length) return { type: 'TYPIST', payload: { player: ctx.pick(mates).id } }; } return { type: 'NEXT' }; },
  finished(g) { return g.done; },
};
