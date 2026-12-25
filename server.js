'use strict';
/* Christmas Showdown: run with `node server.js`.
 * Serves the big screen, the host's iPad and the phones, saves the show, and sends each of them only what it may see. */
const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os'); const crypto = require('crypto');
const { makeCore, Refusal } = require('./engine/core.js');
const { makeStore } = require('./engine/store.js');
const { loadGames } = require('./engine/games.js');

const ROOT = __dirname; const PUBLIC = path.join(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.m4a': 'audio/mp4', '.txt': 'text/plain; charset=utf-8' };
const PAGES = { '/': 'play', '/play': 'play', '/screen': 'screen', '/host': 'host' };
const GAME_FILES = ['art.js', 'screen.js', 'phone.js', 'host.js', 'style.css']; // never logic.js: it holds the rules and secrets
const VIRTUAL = /^(docker|br-|veth|virbr|vmnet|tailscale|tun|tap|wg|zt)/;

function addresses() {
  return Object.entries(os.networkInterfaces()).flatMap(([name, list]) => (list || []).filter((a) => a.family === 'IPv4' && !a.internal).map((a) => ({ name, address: a.address, cidr: a.cidr })))
    .sort((a, b) => VIRTUAL.test(a.name) - VIRTUAL.test(b.name));
}
function writeSafely(file, data) { const tmp = file + '.tmp'; fs.writeFileSync(tmp, data); fs.renameSync(tmp, file); }
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

function createApp({ games, order, finale, content, dataDir, pin, port, quiet, guests = [], missing = [] }) {
  const core = makeCore({ games, order, finale, content }); fs.mkdirSync(dataDir, { recursive: true });
  const FILES = { show: path.join(dataDir, 'show.json'), history: path.join(dataDir, 'history.json'), phones: path.join(dataDir, 'phones.json') };
  const fresh = () => makeStore(core, { seed: crypto.randomInt(2 ** 31) });

  // ---------- saving ----------
  function load() {
    const saved = readJson(FILES.show); if (!saved || !saved.show || saved.show.v !== 2) return fresh();
    const id = saved.show.game && saved.show.game.id; if (id && !games[id]) return fresh();
    const h = readJson(FILES.history); if (h && h.rev === saved.rev) saved.history = h.history;
    const G = saved.show.game; // time stood still while the app was closed, and the host restarts the clock
    if (G && G.timer && !G.timer.paused) { G.timer.left = Math.max(1000, G.timer.endsAt - saved.at); G.timer.paused = true; }
    if (G && G.explain && !G.explain.pausedAt) { G.explain.startedAt += Date.now() - saved.at; }
    return makeStore(core, { saved });
  }
  let store = load(); const phones = new Map(Object.entries(readJson(FILES.phones) || {})); // token -> player id
  let saveTimer = null; let historyTimer = null;
  const saveShow = () => { clearTimeout(saveTimer); saveTimer = null; writeSafely(FILES.show, JSON.stringify({ ...store.dump(false), at: Date.now() })); };
  const saveHistory = () => { clearTimeout(historyTimer); historyTimer = null; const d = store.dump(true); writeSafely(FILES.history, JSON.stringify({ rev: d.rev, history: d.history })); };
  const savePhones = () => writeSafely(FILES.phones, JSON.stringify(Object.fromEntries(phones)));
  function save() { if (!saveTimer) saveTimer = setTimeout(saveShow, 40); clearTimeout(historyTimer); historyTimer = setTimeout(() => { saveShow(); saveHistory(); }, 1200); }

  // ---------- live updates ----------
  const clients = new Map(); // response -> { role, token }
  const standIns = new Map(); // the host's iPad acting as someone's phone
  const asks = new Map(); // a phone that wants a name another phone already used -> that player. The host decides.
  let leaves = []; const gone = new Map(); // who left the game screen while a clock was running, and for how long
  const playerOf = (token) => { const id = phones.get(token) || standIns.get(token); return id && store.show.players.some((p) => p.id === id) ? id : null; };
  const online = () => { const on = {}; clients.forEach((c) => { const id = c.role === 'play' && !standIns.has(c.token) && playerOf(c.token); if (id) on[id] = true; }); return on; };
  function message(c, now, on) {
    const show = store.show; const base = { rev: store.rev, now, join, online: on };
    if (c.role === 'screen') return { ...base, ...core.views.screen(show, now) };
    if (c.role === 'host') return { ...base, ...core.views.host(show, now), hostRev: store.hostRev, canUndo: store.canUndo, problems, guests: store.show.phase === 'setup' ? guests : [], asks: [...asks].map(([token, player]) => ({ token, player })), leaves: leaves.map((l) => ({ ...l, now: l.ms === null })) };
    const v = { ...base, ...core.views.player(show, playerOf(c.token), now), key: core.slide(show) }; if (v.me) delete v.online; else if (asks.has(c.token)) v.asking = (show.players.find((p) => p.id === asks.get(c.token)) || {}).name; return v;
  }
  let join = ''; const problems = [...missing];
  let queued = false;
  // Phones and the big screen hear only about changes they can see, so nobody can tell from the traffic that somebody else tapped something.
  function sendTo(res, c, now, on) { try { const { rev, ...m } = message(c, now, on); const same = JSON.stringify({ ...m, now: 0 }); if (c.role !== 'host' && c.same === same) return; c.same = same; res.write('data: ' + JSON.stringify(c.role === 'host' ? { rev, ...m } : m) + '\n\n'); } catch (e) { console.error('Could not draw for ' + c.role + ':', e); } }
  function broadcast() { if (queued) return; queued = true; setImmediate(() => { queued = false; const now = Date.now(); const on = online(); clients.forEach((c, res) => sendTo(res, c, now, on)); }); }
  let alarm = null;
  function wake() { clearTimeout(alarm); const at = core.nextTick(store.show); if (at === null) return; alarm = setTimeout(() => { try { if (store.tick(Date.now())) { save(); broadcast(); } } catch (e) { console.error('The clock could not end this step:', e); return; } wake(); }, Math.max(0, at - Date.now())); }
  const changed = () => { save(); broadcast(); wake(); };
  const ping = setInterval(() => clients.forEach((c, res) => res.write('event: ping\ndata: 1\n\n')), 10000); ping.unref();

  // ---------- requests ----------
  const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data:" };
  const send = (res, code, body, type) => { if (res.headersSent) return; res.writeHead(code, { ...HEAD, 'Content-Type': type || 'application/json; charset=utf-8' }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  function page(res, name) {
    const ids = [...order, finale].filter((id) => games[id]); const has = (id, f) => fs.existsSync(path.join(ROOT, 'games', id, f));
    const js = name === 'play' ? ['phone.js'] : name === 'screen' ? ['art.js', 'screen.js'] : ['host.js'];
    const tags = ids.flatMap((id) => [...(has(id, 'style.css') ? [`<link rel="stylesheet" href="/games/${id}/style.css">`] : []), ...js.filter((f) => has(id, f)).map((f) => `<script src="/games/${id}/${f}" defer></script>`), ...(name === 'screen' && fs.existsSync(path.join(PUBLIC, 'films', id + '.js')) ? [`<script src="/films/${id}.js" defer></script>`] : [])]).join('\n');
    fs.readFile(path.join(PUBLIC, name + '.html'), 'utf8', (err, html) => (err ? send(res, 404, { error: 'Not found' }) : send(res, 200, html.replace('<!--games-->', tags), TYPES['.html'])));
  }
  function file(res, full, cache, range) { fs.readFile(full, (err, buf) => { if (err) return send(res, 404, { error: 'Not found' });
    const r = /^bytes=(\d+)-(\d*)$/.exec(range || ''); // music players ask for a piece of the file at a time
    if (r && Number(r[1]) < buf.length) { const end = Math.min(buf.length - 1, r[2] ? Number(r[2]) : buf.length - 1); res.writeHead(206, { ...HEAD, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${r[1]}-${end}/${buf.length}`, 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream' }); return res.end(buf.subarray(Number(r[1]), end + 1)); }
    res.writeHead(200, { ...HEAD, 'Accept-Ranges': 'bytes', ...(cache ? { 'Cache-Control': 'max-age=86400' } : {}), 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream' }); res.end(buf); }); }
  const body = (req) => new Promise((ok, no) => {
    let size = 0; const parts = []; req.on('data', (c) => { size += c.length; if (size > 100_000) { no(Object.assign(new Error('Too large'), { status: 413 })); req.removeAllListeners('data'); req.resume(); } else parts.push(c); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); ok(v && typeof v === 'object' ? v : {}); } catch { no(Object.assign(new Error('That request made no sense.'), { status: 400 })); } }); req.on('error', no);
  });
  const fails = new Map(); // five wrong PINs from one device lock it out for 30 seconds
  function pinState(req, given) {
    const ip = req.socket.remoteAddress || '?'; const now = Date.now(); const f = fails.get(ip) || { n: 0, until: 0 }; if (f.until > now) return 429;
    if (String(given ?? '') === String(pin)) { fails.delete(ip); return 200; } f.n += 1; if (f.n >= 5) { f.n = 0; f.until = now + 30000; } fails.set(ip, f); return 401;
  }
  const PIN_ERROR = { 401: 'Wrong PIN.', 429: 'Too many wrong PINs. Wait 30 seconds.' };
  function attempt(res, fn) {
    try { fn(); changed(); return send(res, 200, { ok: true, hostRev: store.hostRev }); } catch (e) {
      if (e.code === 'stale') { broadcast(); return send(res, 409, { error: e.message }); }
      if (e instanceof Refusal || e.code === 'empty') return send(res, 400, { error: e.message });
      console.error('Something broke, and the show was left as it was:', e); return send(res, 500, { error: 'That didn’t work, and nothing changed. Try again.' });
    }
  }
  const signOut = (id) => { [...phones].forEach(([t, p]) => { if (p === id) phones.delete(t); }); };
  const seat = (token, id) => { signOut(id); asks.delete(token); [...asks].forEach(([t, p]) => { if (p === id) asks.delete(t); }); phones.set(token, id); savePhones(); };
  // A clock everyone can see is running, so this is a moment when looking things up would help.
  const guarded = () => { const G = store.show.game; return !!(G && G.stage === 'play' && G.timer && !G.timer.paused); };

  async function handle(req, res) {
    let url; let p; try { url = new URL(req.url, 'http://x'); p = decodeURIComponent(url.pathname); } catch { return send(res, 400, { error: 'Bad address' }); }
    if (req.method === 'GET') {
      if (PAGES[p]) return page(res, PAGES[p]);
      if (p === '/events') {
        const role = url.searchParams.get('role'); if (!['screen', 'host', 'play'].includes(role)) return send(res, 400, { error: 'Unknown role' });
        if (role === 'host') { const s = pinState(req, url.searchParams.get('pin')); if (s !== 200) return send(res, s, { error: PIN_ERROR[s] }); }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write('retry: 1000\n\n');
        const c = { role, token: url.searchParams.get('token') || '' }; clients.set(res, c); req.on('close', () => { clients.delete(res); broadcast(); }); sendTo(res, c, Date.now(), online()); if (role === 'play') broadcast(); return;
      }
      const g = /^\/games\/([a-z]+)\/([a-z.]+)$/.exec(p); if (g) return games[g[1]] && GAME_FILES.includes(g[2]) ? file(res, path.join(ROOT, 'games', g[1], g[2])) : send(res, 404, { error: 'Not found' });
      const full = path.normalize(path.join(PUBLIC, p)); return full.startsWith(PUBLIC + path.sep) ? file(res, full, p.startsWith('/fonts/') || p.startsWith('/music/'), req.headers.range) : send(res, 403, { error: 'Forbidden' });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Not allowed' });
    let b; try { b = await body(req); } catch (e) { return send(res, e.status || 400, { error: e.message }); }
    if (p === '/api/join') {
      const who = store.show.players.find((x) => x.id === b.player); if (!who) return send(res, 400, { error: 'That name isn’t on the list any more.' });
      if (phones.get(b.token) === who.id) return send(res, 200, { token: b.token });
      const token = crypto.randomBytes(12).toString('hex'); if (b.token) { phones.delete(b.token); asks.delete(b.token); } const taken = [...phones.values()].includes(who.id); // even if that phone is asleep: its owner may hold a secret
      if (taken && !(store.show.phase === 'setup' && !online()[who.id])) { if (asks.size >= 24) asks.delete(asks.keys().next().value); asks.set(token, who.id); savePhones(); broadcast(); return send(res, 200, { token, asking: who.name }); }
      seat(token, who.id); broadcast(); return send(res, 200, { token });
    }
    if (p === '/api/seen') { // a phone says it was put away, or is back
      const id = playerOf(b.token); if (!id || standIns.has(b.token)) return send(res, 200, { ok: true }); const now = Date.now();
      if (b.hidden) { if (guarded() && !gone.has(id)) { const row = { id: crypto.randomBytes(4).toString('hex'), player: id, at: now, ms: null, game: store.show.game.id }; gone.set(id, row); leaves = [row, ...leaves].slice(0, 6); broadcast(); } }
      else if (gone.has(id)) { gone.get(id).ms = now - gone.get(id).at; gone.delete(id); broadcast(); }
      return send(res, 200, { ok: true });
    }
    if (p === '/api/leave') { asks.delete(b.token); phones.delete(b.token); savePhones(); broadcast(); return send(res, 200, { ok: true }); }
    if (p === '/api/play') {
      const id = playerOf(b.token); if (!id) return send(res, 401, { error: 'Tap your name to join again.' });
      return attempt(res, () => { store.tick(Date.now()); if (b.key !== undefined && b.key !== core.slide(store.show)) throw Object.assign(new Error('Too late, that one just closed.'), { code: 'stale' }); store.player(id, b.type, b.payload, Date.now()); });
    }
    if (p === '/api/host') {
      const s = pinState(req, b.pin); if (s !== 200) return send(res, s, { error: PIN_ERROR[s] }); const now = Date.now();
      if (b.type === 'PHONE_FOR') { const who = (b.payload || {}).player; if (!store.show.players.some((x) => x.id === who)) return send(res, 400, { error: 'Pick a player.' }); const token = crypto.randomBytes(12).toString('hex'); standIns.set(token, who); return send(res, 200, { token }); }
      return attempt(res, () => {
        if (b.type === 'UNDO') store.undo(b.rev, now); else if (b.type === 'BACK') store.back(b.rev, now);
        else if (b.type === 'RELEASE') { signOut((b.payload || {}).player); savePhones(); }
        else if (b.type === 'LET_IN') { const t = (b.payload || {}).token; if (!asks.has(t)) throw new Refusal('That phone has gone.'); if ((b.payload || {}).yes) seat(t, asks.get(t)); else asks.delete(t); }
        else if (b.type === 'CLEAR_LEFT') leaves = leaves.filter((l) => l.id !== (b.payload || {}).id);
        else if (b.type === 'NEW_SHOW') { const old = store.show; store = fresh(); asks.clear(); leaves = []; gone.clear(); if ((b.payload || {}).keepTeams && old.players.length) { const s2 = store.show; Object.assign(s2, { teams: old.teams, players: old.players, settings: old.settings, overrides: old.overrides, seq: old.seq }); } else { phones.clear(); savePhones(); } }
        else if (b.type !== 'CHECK') store.host(String(b.type), b.payload, b.rev, now);
      });
    }
    return send(res, 404, { error: 'Not found' });
  }
  const server = http.createServer((req, res) => { handle(req, res).catch((e) => { console.error(e); send(res, 500, { error: 'Something went wrong. Try again.' }); }); }); server.keepAliveTimeout = 65000;
  return {
    get store() { return store; }, wake, problems, core,
    listen: () => new Promise((ok, no) => { server.once('error', no); server.listen(port, '0.0.0.0', () => { const real = server.address().port; join = 'http://' + (addresses()[0] || { address: 'localhost' }).address + ':' + real; wake(); if (!quiet) hello(real, join, pin); ok(real); }); }),
    close: () => new Promise((ok) => { clearTimeout(alarm); clearInterval(ping); saveShow(); saveHistory(); clients.forEach((c, res) => res.end()); server.close(() => ok()); server.closeAllConnections(); }),
  };
}

function hello(port, join, pin) {
  console.log('\n  Christmas Showdown is running.\n\n  Big screen (this laptop):  http://localhost:' + port + '/screen\n  Host (iPad):               ' + join + '/host     PIN: ' + pin + '\n  Phones:                    ' + join + '\n');
  let on = false; try { on = /^ENABLED=yes/m.test(fs.readFileSync('/etc/ufw/ufw.conf', 'utf8')); } catch { /* no ufw here */ }
  if (on) console.log('  This laptop has a firewall. If phones can’t connect, run this once:\n      sudo ufw allow from ' + netOf(addresses()[0]) + ' to any port ' + port + ' proto tcp\n');
  console.log('  Leave this window open during the party. Press Ctrl+C to stop; the show is saved.\n');
}
function netOf(a) { if (!a) return 'any'; const [ip, bits] = a.cidr.split('/'); const n = ip.split('.').reduce((x, y) => x * 256 + Number(y), 0); const size = 2 ** (32 - bits); const start = Math.floor(n / size) * size; return [24, 16, 8, 0].map((s) => Math.floor(start / 2 ** s) % 256).join('.') + '/' + bits; }

// A new random PIN each night. It survives a restart in the middle of the party.
function tonightsPin(dir) {
  fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, 'pin.json'); const old = readJson(f); if (old && Date.now() - old.at < 18 * 3600 * 1000) return old.pin;
  const pin = String(crypto.randomInt(100000, 1000000)); writeSafely(f, JSON.stringify({ pin, at: Date.now() })); return pin;
}
if (require.main === module) {
  const config = { port: 8080, ...(readJson(path.join(ROOT, 'config.json')) || {}) }; const loaded = loadGames(ROOT, null, { finished: true });
  loaded.problems.forEach((p) => console.error('  Left out a game: ' + p));
  const dataDir = process.env.DATA_DIR || path.join(ROOT, 'data'); const guests = readJson(path.join(ROOT, 'content', 'guests.json')) || [];
  const app = createApp({ ...loaded, missing: loaded.problems, guests, dataDir, pin: String(config.pin || tonightsPin(dataDir)), port: Number(process.env.PORT || config.port) });
  app.listen().catch((e) => { console.error(e.code === 'EADDRINUSE' ? '  Port ' + config.port + ' is already in use. Is the show already running in another window?' : e); process.exit(1); });
  ['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((s) => process.on(s, () => app.close().then(() => process.exit(0))));
}
module.exports = { createApp, netOf };
