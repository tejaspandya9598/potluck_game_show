'use strict';
/* The show: teams, doors, scores and the stages every game goes through.
 * Pure functions: each takes a show and returns a new one. Games only see `ctx`. */
const fair = require('./fair.js');

const START = 1000; const GRACE = 400; const MAX_PLAYERS = 18; const MAX_TEAMS = 6;
const COLORS = ['teal', 'red', 'mustard', 'plum', 'blue', 'pine'];
const TEAM_NAMES = ['Sprouts', 'Turtle Doves', 'Wise Ones', 'Fruitcakes', 'Snow Angels', 'Mistletoes'];

class Refusal extends Error {}
const refuse = (message) => { throw new Refusal(message); };
const clone = (o) => structuredClone(o);

// Typed text: one line, no invisible control characters, cut by whole characters so emoji survive.
function text(value, max) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const s = String(value).normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, max).join('').trim();
}

function random(show) {
  show.seed = (show.seed + 0x6D2B79F5) | 0;
  let t = Math.imul(show.seed ^ (show.seed >>> 15), 1 | show.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffled(show, list) { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random(show) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function makeCore({ games, order, finale, content }) {
  const modOf = (id) => games[id] || refuse('That game isn’t installed.');
  const teamOf = (show, id) => show.teams.find((t) => t.id === Number(id)) || refuse('Pick a team.');
  const playerOf = (show, id) => show.players.find((p) => p.id === id) || refuse('Pick a player.');
  const members = (show, team) => show.players.filter((p) => p.team === team);
  function scores(show) { const s = {}; show.teams.forEach((t) => { s[t.id] = START; }); show.ledger.forEach((e) => { if (e.team in s) s[e.team] += e.delta; }); return s; }
  const fx = (show, name) => { show.seq += 1; show.fx = { n: show.seq, name }; };

  function create({ seed = 1 } = {}) {
    return { v: 1, seed, seq: 0, phase: 'setup', settings: { title: 'Christmas Showdown', hostName: 'Your Royal Fruitcake' }, overrides: {},
      teams: [], players: [], ledger: [], used: {}, slipped: [], doors: [], finale: { game: finale, state: 'shut', best: [] }, seating: [], game: null, podium: null, fx: null, stamp: null };
  }

  // ---------- what a game can see and do ----------
  function context(show, now, live) {
    const G = show.game; const mod = modOf(G.id); const demo = G.stage === 'demo'; const sc = scores(show); const all = content[G.id] || {};
    const only = (fn) => (live ? fn : () => { throw new Error('A view tried to change the show (' + G.id + ')'); });
    const players = G.roster.map((id) => show.players.find((p) => p.id === id)).filter(Boolean);
    const here = players.filter((p) => !p.away); const present = (id) => { const all = players.filter((p) => p.team === Number(id)); const on = all.filter((p) => !p.away); return on.length ? on : all; };
    if (live) { if (demo) G.demoUsed = G.demoUsed || {}; else { show.used = show.used || {}; show.used[G.id] = show.used[G.id] || {}; } }
    const store = (demo ? G.demoUsed : (show.used || {})[G.id]) || {};
    const teams = show.teams.filter((t) => players.some((p) => p.team === t.id)).map((t) => ({ id: t.id, name: t.name, color: t.color, score: sc[t.id] }));
    const ctx = {
      now, demo, fair, text, fail: refuse, players, active: here.length ? here : players, teams, content: demo && all.demo ? { ...all, ...all.demo } : all, hostName: show.settings.hostName,
      team: (id) => teams.find((t) => t.id === Number(id)), playersOf: present, // whoever is away is left out of turns and averages
      player: (id) => players.find((p) => p.id === id), teamOf: (id) => (players.find((p) => p.id === id) || {}).team,
      rand: only(() => random(show)), pick: only((list) => list[Math.floor(random(show) * list.length)]), shuffle: only((list) => shuffled(show, list)),
      // Takes a question from a content list, as its position there. Nothing comes up twice in a night until the list runs dry.
      deal: only((name, where = () => true) => { const list = ctx.content[name] || []; if (!list.length) refuse('This game has no questions. Leave it and pick another door.'); let used = store[name] || []; if (used.length >= list.length) used = []; const free = list.map((_, i) => i).filter((i) => !used.includes(i)); const best = free.filter((i) => where(list[i], i)); const from = best.length ? best : free; const i = from[Math.floor(random(show) * from.length)]; store[name] = [...used, i]; return i; }),
      left: (name) => (ctx.content[name] || []).length - ((store[name] || []).length),
      fx: only((name) => fx(show, name)),
      timer: {
        start: only((key, secs, { hidden = false } = {}) => { G.timer = { key, secs, endsAt: now + secs * 1000, paused: false, left: null, ...(hidden ? { hidden } : {}) }; }), // hidden: nobody sees this clock
        clear: only(() => { G.timer = null; }),
        left: () => (G.timer ? Math.max(0, G.timer.paused ? G.timer.left : G.timer.endsAt - now) : 0),
        key: () => (G.timer ? G.timer.key : null),
      },
      award: only((team, points, reason) => {
        const delta = fair.round5(points); if (!delta) return 0;
        if (demo) { G.demoScore[team] = (G.demoScore[team] || 0) + delta; return delta; }
        show.seq += 1; show.ledger.push({ id: show.seq, team: Number(team), delta, reason, game: G.id, at: now }); return delta;
      }),
    };
    let settings; Object.defineProperty(ctx, 'settings', { get() { return settings || (settings = settingsOf(show, mod, ctx)); } });
    return ctx;
  }
  function settingsOf(show, mod, ctx) {
    const set = (show.overrides[mod.id] || {}); const out = {};
    Object.entries(mod.settings || {}).forEach(([k, d]) => { out[k] = k in set && !ctx.demo ? set[k] : typeof d.value === 'function' ? d.value(ctx) : d.value; });
    return out;
  }

  // ---------- stages ----------
  function enter(show, stage, now) {
    const G = show.game; const mod = modOf(G.id); G.stage = stage; G.timer = null; G.at = now;
    if (stage === 'explain') G.explain = { startedAt: now, pausedAt: null };
    if (stage === 'demo') G.demoScore = {};
    if (stage === 'play') G.roster = show.players.map((p) => p.id);
    if (stage === 'demo' || stage === 'play') { G.g = null; G.g = mod.init(context(show, now, true)); } else if (stage !== 'demoEnd' && stage !== 'results') G.g = null;
    fx(show, { door: 'door', demo: 'start', play: 'start', results: 'fanfare', demoEnd: 'end' }[stage] || 'whoosh');
  }
  const STAGES = ['door', 'explain', 'seating', 'demoIntro', 'demo', 'demoEnd', 'ready', 'play', 'results'];
  function following(G, from) { let i = STAGES.indexOf(from) + 1; if (STAGES[i] === 'seating' && !modOf(G.id).silent) i += 1; return STAGES[i]; }
  function settle(show, now) { // after anything that happens inside a game
    const G = show.game; if (G && (G.stage === 'demo' || G.stage === 'play') && modOf(G.id).finished(G.g)) enter(show, following(G, G.stage), now);
  }
  const gained = (show, id) => { const s = {}; show.teams.forEach((t) => { s[t.id] = 0; }); const from = show.game ? show.game.since : -1; show.ledger.forEach((e) => { if (e.game === id && e.id > from && e.team in s) s[e.team] += e.delta; }); return s; };

  function openGame(show, id, now) {
    const mod = modOf(id); const n = show.players.length;
    if (show.teams.length < 2) refuse('You need at least 2 teams.');
    const small = show.teams.find((t) => members(show, t.id).length < 2); if (small) refuse(small.name + ' needs at least 2 players.');
    if (n < mod.minPlayers) refuse(mod.name + ' needs at least ' + mod.minPlayers + ' players.');
    reseat(show);
    show.game = { id, stage: 'door', at: now, roster: show.players.map((p) => p.id), g: null, timer: null, demoScore: {}, explain: null, since: show.seq }; show.phase = 'game'; show.slipped = [];
    enter(show, 'door', now);
  }
  function reseat(show) {
    const key = show.players.map((p) => p.id + ':' + p.team).sort().join(); if (show.seatKey === key) return;
    show.seatKey = key; show.seating = fair.seating(show.players);
  }
  function closeGame(show) {
    const G = show.game; const got = gained(show, G.id); const top = Math.max(...Object.values(got)); const best = top > 0 ? Object.keys(got).filter((t) => got[t] === top).map(Number) : [];
    const d = G.id === finale ? show.finale : show.doors.find((x) => x.game === G.id); d.state = 'done'; d.best = best;
    show.game = null; show.phase = 'street'; show.slipped = [];
  }

  // ---------- rounds: every game can be made longer or shorter, even while it runs ----------
  // A game keeps g.round (from 1) and g.rounds, has settings.rounds, and nextRound(ctx, g) starts the next one. mostRounds(ctx, g) says how far its questions go.
  function roundsOf(show, now, live) {
    const G = show.game; if (!G) return null; const mod = modOf(G.id); const d = (mod.settings || {}).rounds; if (!d || G.stage === 'demo') return null; const ctx = context(show, now, !!live);
    const g = (G.stage === 'play' || G.stage === 'results') && G.g; const most = Math.min(d.max, g && mod.mostRounds ? mod.mostRounds(ctx, g) : d.max);
    return { now: g ? g.round : 0, total: g ? (G.stage === 'results' ? g.round : g.rounds) : ctx.settings.rounds, min: g ? Math.max(d.min, g.round) : d.min, max: Math.max(most, g ? g.round : d.min), unit: d.unit || 'round', over: G.stage === 'results' };
  }

  // ---------- the host ----------
  const between = (show) => { if (show.game) refuse('Change teams between games.'); };
  function cleanName(show, name, self) {
    const s = text(name, 16); if (!s) refuse('Type a name.');
    if (show.players.some((p) => p.id !== self && p.name.toLowerCase() === s.toLowerCase())) refuse('There is already someone called ' + s + '.');
    return s;
  }
  // Two people who don't drink never share a team while there are enough teams to keep them apart.
  const clash = (show, team, dry) => dry && members(show, team).some((p) => p.noVodka) && show.players.filter((p) => p.noVodka).length < show.teams.length;
  const apart = (show, team, dry, name) => { if (clash(show, team, dry)) refuse(name + ' and ' + members(show, team).find((p) => p.noVodka).name + ' can’t share a team, because neither of them drinks.'); };
  function addPlayer(show, name, team, dry = false) {
    if (show.players.length >= MAX_PLAYERS) refuse('The show holds up to ' + MAX_PLAYERS + ' players.');
    show.seq += 1; show.players.push({ id: 'p' + show.seq, name: cleanName(show, name), team, noVodka: !!dry, away: false });
  }
  function addTeam(show, name) {
    if (show.teams.length >= MAX_TEAMS) refuse('The show holds up to ' + MAX_TEAMS + ' teams.');
    const id = Math.max(0, ...show.teams.map((t) => t.id)) + 1; const color = COLORS.find((c) => !show.teams.some((t) => t.color === c));
    show.teams.push({ id, name: text(name, 18) || TEAM_NAMES.find((n) => !show.teams.some((t) => t.name === n)), color }); return id;
  }
  const HOST = {
    SPLIT(show, p) {
      if (show.phase !== 'setup') refuse('Teams can be split again only before the show starts.'); const count = Number(p.teams);
      const people = (Array.isArray(p.names) ? p.names : []).map((x) => ({ name: text(x && typeof x === 'object' ? x.name : x, 16), dry: !!x && typeof x === 'object' && x.drinks === false })).filter((x) => x.name);
      if (!(count >= 2 && count <= MAX_TEAMS)) refuse('Choose 2 to ' + MAX_TEAMS + ' teams.');
      if (people.length < count * 2) refuse('Every team needs at least 2 players.');
      const keep = show.teams.map((t) => t.name); show.teams = []; show.players = []; for (let i = 0; i < count; i++) addTeam(show, keep[i]);
      const drawn = p.shuffle === false ? people : shuffled(show, people); const groups = fair.spreadOut(drawn.filter((x) => x.dry), drawn.filter((x) => !x.dry), count);
      groups.forEach((group, i) => group.forEach((x) => addPlayer(show, x.name, show.teams[i].id, x.dry)));
    },
    PLAYER_ADD(show, p) {
      if (typeof p.drinks !== 'boolean') refuse('Say whether they drink alcohol first.'); const dry = !p.drinks; const free = show.teams.filter((t) => !clash(show, t.id, dry));
      const team = p.team ? teamOf(show, p.team).id : (free.length ? free : show.teams).slice().sort((a, b) => members(show, a.id).length - members(show, b.id).length)[0]?.id; if (!team) refuse('Make the teams first.'); apart(show, team, dry, p.name); addPlayer(show, p.name, team, dry);
    },
    PLAYER_MOVE(show, p) { between(show); const who = playerOf(show, p.player); const to = teamOf(show, p.team).id; if (to !== who.team) apart(show, to, who.noVodka, who.name); who.team = to; },
    PLAYER_REMOVE(show, p) { between(show); playerOf(show, p.player); show.players = show.players.filter((x) => x.id !== p.player); },
    PLAYER_RENAME(show, p) { playerOf(show, p.player).name = cleanName(show, p.name, p.player); },
    PLAYER_VODKA(show, p) { between(show); const who = playerOf(show, p.player); if (p.no && !who.noVodka) apart(show, who.team, true, who.name); who.noVodka = !!p.no; },
    TEAM_ADD(show, p) { between(show); addTeam(show, p.name); },
    TEAM_REMOVE(show, p) { between(show); const t = teamOf(show, p.team); if (members(show, t.id).length) refuse('Move its players first.'); show.teams = show.teams.filter((x) => x !== t); show.ledger = show.ledger.filter((e) => e.team !== t.id); },
    TEAM_RENAME(show, p) { const t = teamOf(show, p.team); const n = text(p.name, 18); if (!n) refuse('Type a team name.'); if (show.teams.some((x) => x !== t && x.name.toLowerCase() === n.toLowerCase())) refuse('Another team has that name.'); t.name = n; },
    SETTINGS(show, p) { ['title', 'hostName'].forEach((k) => { if (k in p) show.settings[k] = text(p[k], 32) || refuse('That can’t be empty.'); }); },
    GAME_SETTING(show, p, now) {
      const mod = modOf(p.game); const d = (mod.settings || {})[p.key] || refuse('No such setting.'); const v = Number(p.value);
      if (show.game && show.game.id === p.game && show.game.stage === 'play') refuse('Change this before the game starts.');
      if (p.value === null) { delete (show.overrides[p.game] || {})[p.key]; return; }
      if (!Number.isFinite(v) || v < d.min || v > d.max) refuse(d.label + ' can be ' + d.min + ' to ' + d.max + '.');
      (show.overrides[p.game] = show.overrides[p.game] || {})[p.key] = v;
    },
    ROUNDS(show, p, now) {
      const r = roundsOf(show, now, true) || refuse('No game to change.'); const G = show.game; const mod = modOf(G.id); const to = Number(p.to);
      if (r.over) refuse('That game has finished. Tap “One more round” instead.'); if (!Number.isInteger(to) || to < r.min || to > r.max) refuse(to > r.max ? 'That’s all this game has questions for.' : 'That round is already being played.');
      if (G.stage === 'play') { G.g.rounds = to; if (mod.roundsChanged) mod.roundsChanged(context(show, now, true), G.g); } else (show.overrides[G.id] = show.overrides[G.id] || {}).rounds = to;
    },
    MORE(show, p, now) {
      const r = roundsOf(show, now, true); if (!r || !r.over) refuse('You can add a round when the game has finished, or with + while it runs.'); if (r.total + 1 > r.max) refuse('That’s all this game has questions for.');
      const G = show.game; const mod = modOf(G.id); if (mod.scoresAtEnd) show.ledger = show.ledger.filter((e) => !(e.game === G.id && e.id > G.since));
      G.stage = 'play'; G.at = now; G.timer = null; G.roster = show.players.map((x) => x.id); G.g.rounds = G.g.round + 1; G.g.done = false; const ctx = context(show, now, true); if (mod.roundsChanged) mod.roundsChanged(ctx, G.g); mod.nextRound(ctx, G.g); fx(show, 'start');
    },
    PLAYER_AWAY(show, p) { const who = playerOf(show, p.player); who.away = !!p.away; if (who.away && members(show, who.team).every((x) => x.away)) refuse('Somebody from ' + teamOf(show, who.team).name + ' has to stay.'); },
    START(show) {
      if (show.phase !== 'setup') refuse('The show has already started.'); if (show.teams.length < 2) refuse('Make the teams first.');
      const small = show.teams.find((t) => members(show, t.id).length < 2); if (small) refuse(small.name + ' needs at least 2 players.');
      show.doors = shuffled(show, order).map((game, i) => ({ n: i + 1, game, state: 'shut', best: [] })); reseat(show); show.phase = 'street'; fx(show, 'fanfare');
    },
    OPEN_DOOR(show, p, now) { if (show.phase !== 'street') refuse('Finish this first.'); const d = show.doors.find((x) => x.n === Number(p.n)) || refuse('Pick a door.'); if (d.state === 'done' && !p.again) refuse('That game has already been played.'); openGame(show, d.game, now); if (d.state === 'done') enter(show, modOf(d.game).silent ? 'seating' : 'ready', now); },
    OPEN_FINALE(show, p, now) { if (show.phase !== 'street') refuse('Finish this first.'); if (show.finale.state === 'done') refuse('The finale has already been played.'); openGame(show, finale, now); },
    NEXT(show, p, now) {
      if (show.phase === 'podium') { if (show.podium.shown >= show.teams.length) refuse('That’s the end of the show.'); show.podium.shown += 1; fx(show, show.podium.shown === show.teams.length ? 'fanfare' : 'drum'); return; }
      const G = show.game || refuse('Pick a door.');
      if (G.stage === 'demo' || G.stage === 'play') { modOf(G.id).host(context(show, now, true), G.g, 'NEXT', p); settle(show, now); return; }
      if (G.stage === 'results') { closeGame(show); fx(show, 'whoosh'); return; }
      enter(show, following(G, G.stage), now);
    },
    SKIP(show, p, now) {
      const G = show.game || refuse('Nothing to skip.');
      if (G.stage === 'play' || G.stage === 'results' || G.stage === 'ready') refuse('Nothing to skip here.');
      enter(show, G.stage === 'demo' || G.stage === 'demoIntro' || G.stage === 'demoEnd' ? 'ready' : following(G, G.stage), now);
    },
    REPLAY(show, p, now) { const G = show.game || refuse('Nothing to replay.'); if (G.stage === 'play' || G.stage === 'results') refuse('The game has started.'); enter(show, p.what === 'demo' ? 'demo' : 'explain', now); },
    PAUSE(show, p, now) {
      const G = show.game || refuse('Nothing to pause.'); if (G.stage === 'explain' && !G.explain.pausedAt) { G.explain.pausedAt = now; return; }
      if (!G.timer || G.timer.paused) refuse('No clock is running.'); G.timer.left = Math.max(0, G.timer.endsAt - now); G.timer.paused = true;
    },
    RESUME(show, p, now) {
      const G = show.game || refuse('Nothing to resume.'); if (G.stage === 'explain' && G.explain.pausedAt) { G.explain.startedAt += now - G.explain.pausedAt; G.explain.pausedAt = null; return; }
      if (!G.timer || !G.timer.paused) refuse('Nothing is paused.'); G.timer.endsAt = now + G.timer.left; G.timer.paused = false; G.timer.left = null;
    },
    ADD_TIME(show, p) { const t = (show.game || {}).timer || refuse('No clock is running.'); const ms = Math.max(1, Math.min(60, Number(p.seconds) || 0)) * 1000; if (t.paused) t.left += ms; else t.endsAt += ms; t.secs += ms / 1000; },
    POINTS(show, p, now) {
      const t = teamOf(show, p.team); const delta = fair.round5(Number(p.delta) || 0); if (!delta || Math.abs(delta) > 2000) refuse('Choose how many points.');
      const reason = text(p.reason, 60) || (delta > 0 ? 'Host bonus' : 'Host penalty'); show.seq += 1; show.ledger.push({ id: show.seq, team: t.id, delta, reason, game: null, at: now });
      if (p.announce !== false) { show.stamp = { n: show.seq, kind: 'points', who: null, team: t.id, delta, reason }; fx(show, delta > 0 ? 'right' : 'wrong'); }
    },
    SLIP(show, p, now) {
      const who = playerOf(show, p.player); const t = teamOf(show, who.team); const kind = ['talk', 'left', 'role'].includes(p.kind) ? p.kind : 'name'; const delta = kind === 'role' ? -50 : fair.slip(members(show, t.id).length);
      if (kind === 'name') { if ((show.slipped || []).includes(who.id)) refuse(who.name + ' has already been charged for your name this game.'); show.slipped = [...(show.slipped || []), who.id]; }
      show.seq += 1; show.ledger.push({ id: show.seq, team: t.id, delta, reason: { talk: 'Talking: ', left: 'Left the game screen: ', role: 'Showed their role: ', name: 'Wrong name: ' }[kind] + who.name, game: null, at: now });
      show.stamp = { n: show.seq, kind, who: who.name, team: t.id, delta }; fx(show, 'slip');
    },
    ANSWER_FOR(show, p, now) { return player(show, p.player, p.type, p.payload || {}, now, true); },
    LEAVE_GAME(show) {
      const G = show.game || refuse('No game is open.'); show.ledger = show.ledger.filter((e) => !(e.game === G.id && e.id > G.since)); show.game = null; show.phase = 'street';
    },
    PODIUM(show) { if (show.phase !== 'street') refuse('Finish this first.'); show.podium = { shown: 0 }; show.phase = 'podium'; fx(show, 'drum'); },
    BACK_TO_STREET(show) { if (show.phase !== 'podium') refuse('Nothing to go back from.'); show.podium = null; show.phase = 'street'; },
  };
  function host(before, type, payload, now) {
    const show = clone(before); const p = payload && typeof payload === 'object' ? payload : {};
    if (Object.hasOwn(HOST, type)) HOST[type](show, p, now);
    else {
      const G = show.game; if (!G || (G.stage !== 'demo' && G.stage !== 'play')) refuse('That button does nothing right now.');
      modOf(G.id).host(context(show, now, true), G.g, type, p); settle(show, now);
    }
    return show;
  }

  // ---------- a player's phone ----------
  function player(show, id, type, payload, now, byHost) {
    const G = show.game; if (!show.players.some((p) => p.id === id)) refuse('You’re not on a team yet.');
    if (!G || (G.stage !== 'demo' && G.stage !== 'play')) refuse('Nothing to answer right now.');
    if (!G.roster.includes(id)) refuse('You’re in from the next game.');
    if (G.timer && G.timer.paused && !byHost) refuse('Paused. Hang on a moment.');
    modOf(G.id).player(context(show, now, true), G.g, id, String(type), payload && typeof payload === 'object' ? payload : {}); settle(show, now); return show;
  }

  // Ends a clock that has run out. Returns null when there is nothing to do.
  function tick(before, now) {
    const t = before.game && before.game.timer; if (!t || t.paused || now <= t.endsAt + GRACE) return null;
    const show = clone(before); const G = show.game; G.timer = null; modOf(G.id).timeUp(context(show, now, true), G.g, t.key); settle(show, now); return show;
  }
  const nextTick = (show) => { const t = show.game && show.game.timer; return t && !t.paused ? t.endsAt + GRACE + 1 : null; };

  // ---------- what each screen may see ----------
  const inPlay = (show) => show.game && (show.game.stage === 'demo' || show.game.stage === 'play') && show.game.g;
  const clock = (G) => (G.timer ? { key: G.timer.key, secs: G.timer.secs, endsAt: G.timer.endsAt, paused: G.timer.paused, left: G.timer.left, ...(G.timer.hidden ? { hidden: true } : {}) } : null);
  const placed = (show) => { const s = scores(show); return show.teams.map((t) => ({ team: t.id, score: s[t.id] })).sort((a, b) => a.score - b.score || b.team - a.team); };
  function shared(show, now) {
    const s = scores(show); const G = show.game;
    const teams = show.teams.map((t) => ({ id: t.id, name: t.name, color: t.color, score: s[t.id], players: members(show, t.id).map((p) => ({ id: p.id, name: p.name })) }));
    const out = { phase: show.phase, title: show.settings.title, hostName: show.settings.hostName, teams, fx: show.fx, stamp: show.stamp, game: null };
    if (G) {
      const mod = modOf(G.id); const ctx = context(show, now, false);
      out.game = { id: G.id, name: mod.name, silent: mod.silent, size: mod.size, stage: G.stage, at: G.at, timer: clock(G), explain: G.explain, demoScore: G.demoScore, rounds: roundsOf(show, now) };
    }
    return out;
  }
  const views = {
    screen(show, now) {
      const out = shared(show, now); const door = (d, n) => ({ n, state: d.state, best: d.best, ...(d.state === 'done' ? { game: d.game, name: modOf(d.game).name } : {}) });
      out.doors = show.doors.map((d) => door(d, d.n)); out.finale = door(show.finale, null); out.picker = show.teams.length ? placed(show)[0].team : null;
      const G = show.game;
      if (G) {
        const own = show.doors.find((d) => d.game === G.id); out.game.door = own ? own.n : null;
        if (inPlay(show)) out.game.view = modOf(G.id).screen(context(show, now, false), G.g);
        if (G.stage === 'seating') out.seating = show.seating.map((id) => { const p = show.players.find((x) => x.id === id); return { id, name: p.name, team: p.team }; });
        if (G.stage === 'results') out.game.gained = gained(show, G.id);
      }
      if (show.phase === 'podium') { const all = placed(show); out.podium = { shown: all.slice(0, show.podium.shown).map((x, i) => ({ ...x, place: 1 + all.filter((y) => y.score > x.score).length, order: i })), total: all.length }; }
      return out;
    },
    host(show, now) {
      const out = views.screen(show, now); const G = show.game;
      out.settings = show.settings; out.roster = show.players.map((p) => ({ ...p })); out.ledger = show.ledger.slice(-60).reverse();
      out.doors = show.doors.map((d) => ({ n: d.n, state: d.state, best: d.best, game: d.game, name: modOf(d.game).name })); out.finale = { ...show.finale, name: (games[finale] || { name: 'The finale' }).name };
      out.gameSettings = Object.fromEntries([...order, finale].filter((id) => games[id]).map((id) => [id, { name: games[id].name, items: Object.entries(games[id].settings || {}).map(([key, d]) => ({ key, label: d.label, min: d.min, max: d.max, step: d.step, set: (show.overrides[id] || {})[key] ?? null })) }]));
      if (G) {
        const ctx = context(show, now, false); const mod = modOf(G.id); out.game.settings = settingsOf(show, mod, ctx);
        if (inPlay(show)) out.game.host = mod.hostView(ctx, G.g);
        out.next = { door: 'Explain the game', explain: mod.silent ? 'Show the seats' : 'Demo round', seating: 'Demo round', demoIntro: 'Start the demo', demoEnd: 'Get ready', ready: 'Start for real', results: 'Back to the street' }[G.stage] || (out.game.host && out.game.host.next) || 'Next';
      } else out.next = show.phase === 'podium' ? (show.podium.shown < show.teams.length ? 'Reveal the next place' : null) : null;
      return out;
    },
    player(show, id, now) {
      const p = show.players.find((x) => x.id === id); const out = shared(show, now); if (!p) return { ...out, me: null };
      const t = show.teams.find((x) => x.id === p.team); out.me = { id, name: p.name, team: t.id, teamName: t.name, color: t.color };
      out.waiting = !!(show.game && !show.game.roster.includes(id)); if (out.game) { delete out.game.demoScore; if (inPlay(show) && !out.waiting) out.game.view = modOf(show.game.id).phone(context(show, now, false), show.game.g, id); }
      return out;
    },
  };

  // One "screen" of the show, so Previous can go back to the last different one.
  const slide = (show) => { const G = show.game; return [show.phase, show.podium && show.podium.shown, G && G.id, G && G.stage, G && G.g && G.g.step, G && G.g && G.g.i].join('|'); };
  return { create, host, tick, nextTick, views, slide, scores, games, order, finale, content,
    player: (before, id, type, payload, now) => player(clone(before), id, type, payload, now),
    contextFor: (show, now) => context(show, now, false),
    hostBot: (show, now) => { const s = clone(show); return inPlay(s) && modOf(s.game.id).hostBot ? modOf(s.game.id).hostBot(context(s, now, true), s.game.g) : null; },
    bot: (show, id, now) => (inPlay(show) && show.game.roster.includes(id) ? modOf(show.game.id).bot(context(clone(show), now, true), clone(show.game.g), id) : null) };
}

module.exports = { makeCore, Refusal, text, GRACE };
