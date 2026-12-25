'use strict';
/* Every rule that keeps uneven teams fair lives here, so each game shares the same ones. */

const round5 = (n) => { const r = Math.sign(n) * Math.round(Math.abs(n) / 5) * 5; return r === 0 ? 0 : r; };
const average = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

// The most even teams possible; the larger ones come first.
function split(names, teamCount) {
  const base = Math.floor(names.length / teamCount); const extra = names.length % teamCount;
  const out = []; let at = 0;
  for (let t = 0; t < teamCount; t++) { const n = base + (t < extra ? 1 : 0); out.push(names.slice(at, at + n)); at += n; }
  return out;
}

// Teams of the most even sizes, with people who don't drink one to a team (biggest teams first) for as long as that's possible.
function spreadOut(dry, others, teamCount) {
  const total = dry.length + others.length; const sizes = Array.from({ length: teamCount }, (_, t) => Math.floor(total / teamCount) + (t < total % teamCount ? 1 : 0)); const out = sizes.map(() => []);
  let t = 0; dry.forEach((p) => { let tries = 0; while (out[t % teamCount].length >= sizes[t % teamCount] && tries++ < teamCount) t += 1; out[t % teamCount].push(p); t += 1; });
  const rest = others.slice(); out.forEach((team, i) => { while (team.length < sizes[i]) team.push(rest.shift()); }); return out;
}

// People sitting between the two closest teammates in a row.
function peopleBetween(order, players) {
  const team = Object.fromEntries(players.map((p) => [p.id, p.team])); const last = {}; let gap = Infinity;
  order.forEach((id, i) => { const t = team[id]; if (t in last) gap = Math.min(gap, i - last[t] - 1); last[t] = i; });
  return gap;
}

// One row facing the screen with teammates as far apart as possible: try the widest gap first and backtrack.
function seating(players) {
  const teams = {}; players.forEach((p) => { (teams[p.team] = teams[p.team] || []).push(p.id); });
  const ids = Object.keys(teams); const N = players.length;
  for (let gap = ids.length; gap >= 1; gap--) {
    const left = Object.fromEntries(ids.map((t) => [t, teams[t].length])); const last = {}; const row = [];
    const roomy = (i) => ids.every((t) => !left[t] || Math.max(i, t in last ? last[t] + gap : 0) + (left[t] - 1) * gap < N);
    const place = (i) => {
      if (i === N) return true;
      const options = ids.filter((t) => left[t] && !(t in last && i - last[t] < gap)).sort((a, b) => left[b] - left[a] || (last[a] ?? -1) - (last[b] ?? -1));
      for (const t of options) {
        const before = last[t]; row.push(t); left[t] -= 1; last[t] = i;
        if (roomy(i + 1) && place(i + 1)) return true;
        row.pop(); left[t] += 1; if (before === undefined) delete last[t]; else last[t] = before;
      }
      return false;
    };
    if (place(0)) { const next = {}; return row.map((t) => teams[t][(next[t] = (next[t] ?? -1) + 1)]); }
  }
  return players.map((p) => p.id);
}

const smallest = (ctx) => Math.min(...ctx.teams.map((t) => ctx.playersOf(t.id).length));

// Whose turn it is when one player acts for the team.
const upNext = (ctx, teamId, turn) => { const p = ctx.playersOf(teamId); return p[turn % p.length].id; };

// The same number of players from every team; bigger teams take turns, a few steps round the table each time.
function sameNumberUp(ctx, turn, { even = false } = {}) {
  const min = smallest(ctx); const n = even ? Math.max(2, min - (min % 2)) : min; const out = {};
  ctx.teams.forEach((t) => { const p = ctx.playersOf(t.id); out[t.id] = Array.from({ length: Math.min(n, p.length) }, (_, i) => p[(turn * n + i) % p.length].id); });
  return out;
}

// Of all pairs of teammates, the share that gave the same answer. The average is the same for any team size.
function pairShare(answers, same) {
  let pairs = 0; let hits = 0;
  for (let i = 0; i < answers.length; i++) for (let j = i + 1; j < answers.length; j++) { pairs += 1; if (answers[i] != null && answers[j] != null && same(answers[i], answers[j])) hits += 1; }
  return pairs ? hits / pairs : 0;
}

// Smallest error wins `top`, the largest gets 0, the rest are spread evenly. Ties share the average of their places.
function spread(ctx, errorsByTeam, top) {
  const rows = ctx.teams.map((t) => ({ id: t.id, e: errorsByTeam[t.id] ?? Infinity })).sort((a, b) => a.e - b.e);
  const worth = (i) => (rows.length > 1 ? top * (1 - i / (rows.length - 1)) : top); const out = {};
  rows.forEach((r) => { const places = rows.map((x, i) => (x.e === r.e ? i : -1)).filter((i) => i >= 0); out[r.id] = round5(average(places.map(worth))); });
  return out;
}

const lastFirst = (ctx) => ctx.teams.slice().sort((a, b) => a.score - b.score || a.id - b.id).map((t) => t.id);
const slip = (teamSize) => -round5(50 / teamSize);

module.exports = { round5, average, split, spreadOut, seating, peopleBetween, smallest, upNext, sameNumberUp, pairShare, spread, lastFirst, slip };
