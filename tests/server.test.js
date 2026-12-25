'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { createApp } = require('../server.js');
const echo = require('./fixture-game.js');

const setup = { games: { echo, last: { ...echo, id: 'last', name: 'Last', size: 'finale' } }, order: ['echo'], finale: 'last', content: { echo: { items: ['yes', 'no'], secret: 'TOPSECRET' }, last: { items: ['yes'] } } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function start(t, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xmas-'))) {
  const app = createApp({ ...setup, dataDir: dir, pin: '2512', port: 0, quiet: true }); const port = await app.listen(); const base = 'http://127.0.0.1:' + port; const open = [];
  const post = async (url, body, raw) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw ?? JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
  const listen = async (q) => { // a live connection, like a phone's
    const ac = new AbortController(); const r = await fetch(base + '/events?' + q, { signal: ac.signal }); const c = { last: null, all: '', close: () => ac.abort() }; open.push(c);
    (async () => { let buf = ''; const dec = new TextDecoder(); try { for await (const part of r.body) { buf += dec.decode(part); c.all += dec.decode(part); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); const d = m.split('\n').find((l) => l.startsWith('data: ')); if (d) c.last = JSON.parse(d.slice(6)); } } } catch { /* closed */ } })();
    c.until = async (ok, what) => { for (let i = 0; i < 100; i++) { if (c.last && ok(c.last)) return c.last; await wait(15); } assert.fail('never saw: ' + (what || ok)); }; await c.until(() => true, 'first message'); return c;
  };
  const host = (type, payload, rev) => post('/api/host', { pin: '2512', type, payload, rev });
  const stop = async () => { open.forEach((c) => c.close()); await app.close(); }; t.after(stop);
  return { app, base, dir, post, listen, host, stop };
}
const names = (n) => Array.from({ length: n }, (_, i) => 'P' + (i + 1));
async function playing(s, n = 7, teams = 3) { await s.host('SPLIT', { names: names(n), teams, shuffle: false }); await s.host('START'); await s.host('OPEN_DOOR', { n: 1 }); while (s.app.store.show.game.stage !== 'play') await s.host('NEXT'); return s.app.store.show.players; }

test('joining, coming back, and a name that is already taken', async (t) => {
  const s = await start(t); await s.host('SPLIT', { names: names(7), teams: 3, shuffle: false }); const id = s.app.store.show.players[0].id;
  const a = await s.post('/api/join', { player: id }); assert.equal(a.status, 200); assert.ok(a.token);
  const phone = await s.listen('role=play&token=' + a.token); assert.equal(phone.last.me.name, 'P1');
  const b = await s.post('/api/join', { player: id }); assert.equal(b.asking, 'P1'); const asker = await s.listen('role=play&token=' + b.token); assert.equal(asker.last.me, null); assert.equal(asker.last.asking, 'P1');
  assert.equal((await s.host('LET_IN', { token: b.token, yes: false })).status, 200); await asker.until((v) => !v.asking, 'turned away'); assert.equal(phone.last.me.name, 'P1');
  phone.close(); await wait(60); const c = await s.post('/api/join', { player: id }); assert.ok(!c.asking, 'before the show starts, a phone that left can be replaced'); const live = await s.listen('role=play&token=' + c.token); assert.equal(live.last.me.name, 'P1');
  const old = await s.listen('role=play&token=' + a.token); assert.equal(old.last.me, null, 'the first phone is signed out'); old.close();
  await s.host('START'); live.close(); await wait(60); const d = await s.post('/api/join', { player: id }); assert.equal(d.asking, 'P1', 'once the show is on, even a sleeping phone keeps its name'); const next = await s.listen('role=play&token=' + d.token); const ipad = await s.listen('role=host&pin=2512'); assert.deepEqual(ipad.last.asks.map((x) => x.player), [id]);
  await s.host('LET_IN', { token: d.token, yes: true }); await next.until((v) => v.me && v.me.name === 'P1', 'let in by the host'); await s.host('RELEASE', { player: id }); await next.until((v) => v.me === null, 'released by the host');
  assert.equal((await s.post('/api/join', { player: 'nobody' })).status, 400);
});

test('five wrong PINs lock that device out', async (t) => {
  const s = await start(t); for (let i = 0; i < 5; i++) assert.equal((await s.post('/api/host', { pin: '0000', type: 'NEXT' })).status, 401);
  const r = await s.post('/api/host', { pin: '2512', type: 'NEXT' }); assert.equal(r.status, 429);
});

test('the host’s live view needs the PIN', async (t) => { const s = await start(t); assert.equal((await fetch(s.base + '/events?role=host&pin=1')).status, 401); });

test('eighteen phones answering at once are all counted', async (t) => {
  const s = await start(t); const players = await playing(s, 18, 6); const tokens = await Promise.all(players.map(async (p) => (await s.post('/api/join', { player: p.id })).token));
  const r = await Promise.all(tokens.map((token) => s.post('/api/play', { token, type: 'ANSWER', payload: { value: 'yes' } })));
  assert.ok(r.every((x) => x.status === 200)); assert.equal(Object.keys(s.app.store.show.game.g.answers).length, 18);
});

test('an answer meant for the last question is refused', async (t) => {
  const s = await start(t); const [p] = await playing(s); const { token } = await s.post('/api/join', { player: p.id }); const phone = await s.listen('role=play&token=' + token); const key = phone.last.key;
  await s.host('NEXT'); await s.host('NEXT'); const r = await s.post('/api/play', { token, key, type: 'ANSWER', payload: { value: 'yes' } }); assert.equal(r.status, 409); assert.deepEqual(s.app.store.show.game.g.answers, {});
});

test('phones and the big screen never receive the host’s answers', async (t) => {
  const s = await start(t); const [p] = await playing(s); const { token } = await s.post('/api/join', { player: p.id });
  const phone = await s.listen('role=play&token=' + token); const screen = await s.listen('role=screen'); const ipad = await s.listen('role=host&pin=2512');
  assert.equal(ipad.last.game.host.answer, 'yes'); for (const c of [phone, screen]) { assert.ok(!c.all.includes('"answer":"yes"')); assert.ok(!c.all.includes('TOPSECRET')); assert.ok(!c.all.includes('"roster"')); }
  for (const f of ['/games/jeopardy/logic.js', '/content/jeopardy.json', '/engine/core.js', '/data/show.json', '/config.json', '/..%2fconfig.json', '/%2e%2e/config.json', '/js/../../config.json']) assert.ok([400, 403, 404].includes((await fetch(s.base + f)).status), f);
});

test('closing and reopening picks up at the same step, with the clock paused', async (t) => {
  const s = await start(t); const [p] = await playing(s); const { token } = await s.post('/api/join', { player: p.id }); await s.post('/api/play', { token, type: 'ANSWER', payload: { value: 'yes' } }); await s.stop();
  const again = await start(t, s.dir); const show = again.app.store.show; assert.equal(show.game.stage, 'play'); assert.equal(show.game.g.answers[p.id], 'yes'); assert.equal(show.game.timer.paused, true); assert.ok(show.game.timer.left > 8000);
  const phone = await again.listen('role=play&token=' + token); assert.equal(phone.last.me.id, p.id, 'phones stay signed in');
  assert.equal((await again.host('UNDO')).status, 200, 'Undo survives a restart');
});

test('the clock runs out by itself and every screen hears about it', async (t) => {
  const s = await start(t); await playing(s); const screen = await s.listen('role=screen'); s.app.store.show.game.timer.endsAt = Date.now() - 350; s.app.wake(); const v = await screen.until((x) => x.game.view.step === 'reveal', 'reveal'); assert.equal(v.game.view.answer, 'yes');
});

test('a double-tapped button is refused the second time', async (t) => { const s = await start(t); await playing(s); const rev = s.app.store.hostRev; const r = await Promise.all([s.host('NEXT', {}, rev), s.host('NEXT', {}, rev)]); assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]); });

test('the iPad can stand in for a phone without signing it out', async (t) => {
  const s = await start(t); const [p] = await playing(s); const { token } = await s.post('/api/join', { player: p.id }); const phone = await s.listen('role=play&token=' + token);
  const r = await s.host('PHONE_FOR', { player: p.id }); assert.equal((await s.post('/api/play', { token: r.token, type: 'ANSWER', payload: { value: 'yes' } })).status, 200); assert.equal(s.app.store.show.game.g.answers[p.id], 'yes'); assert.equal(phone.last.me.id, p.id);
  assert.equal((await s.post('/api/host', { pin: 'x', type: 'PHONE_FOR', payload: { player: p.id } })).status, 401);
});

test('nonsense requests get an answer and change nothing', async (t) => {
  const s = await start(t); assert.equal((await s.post('/api/host', null, '{bad')).status, 400); assert.equal((await s.post('/api/play', null, 'null')).status, 401); assert.equal((await s.post('/api/play', { token: 'x', type: 'ANSWER' })).status, 401);
  assert.equal((await s.post('/api/host', { pin: '2512', type: '__proto__' })).status, 400); assert.equal((await s.post('/api/nope', {})).status, 404);
  const big = await fetch(s.base + '/api/play', { method: 'POST', body: 'x'.repeat(300_000) }).then((r) => r.status, () => 'closed'); assert.ok([413, 'closed'].includes(big)); assert.equal(s.app.store.show.phase, 'setup');
});

test('the host sees who left the game screen while a clock was running', async (t) => {
  const s = await start(t); const [p, q] = await playing(s); const { token } = await s.post('/api/join', { player: p.id }); const ipad = await s.listen('role=host&pin=2512');
  await s.post('/api/seen', { token, hidden: true }); await ipad.until((v) => v.leaves.length === 1 && v.leaves[0].now, 'left'); assert.equal(ipad.last.leaves[0].player, p.id); await s.post('/api/seen', { token, hidden: false }); const v = await ipad.until((x) => !x.leaves[0].now, 'back'); assert.ok(v.leaves[0].ms >= 0);
  await s.host('CLEAR_LEFT', { id: v.leaves[0].id }); await ipad.until((x) => !x.leaves.length, 'cleared'); while (s.app.store.show.game) await s.host('NEXT'); await s.post('/api/seen', { token, hidden: true }); await wait(60); assert.equal(ipad.last.leaves.length, 0, 'nothing to report between games'); assert.ok(q);
});

test('music is sent in pieces when the browser asks for them', async (t) => {
  const s = await start(t); const r = await fetch(s.base + '/music/heist.m4a', { headers: { Range: 'bytes=100-199' } }); assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100); assert.match(r.headers.get('content-range'), /^bytes 100-199\//); assert.equal(r.headers.get('content-type'), 'audio/mp4');
});

test('a phone hears nothing when somebody else does something it can’t see', async (t) => {
  const quiet = { ...echo, screen: () => ({ step: 'ask' }), phone: (ctx, g, id) => ({ step: g.step, mine: g.answers[id] ?? null }) }; const app = createApp({ games: { echo: quiet, last: { ...quiet, id: 'last', size: 'finale' } }, order: ['echo'], finale: 'last', content: setup.content, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'xmas-')), pin: '2512', port: 0, quiet: true }); const port = await app.listen(); const base = 'http://127.0.0.1:' + port; const ac = new AbortController(); t.after(async () => { ac.abort(); await app.close(); });
  const post = async (url, body) => (await fetch(base + url, { method: 'POST', body: JSON.stringify(body) })).json(); const host = (type, payload) => post('/api/host', { pin: '2512', type, payload }); await host('SPLIT', { names: names(4), teams: 2 }); const [a, b] = app.store.show.players; const A = (await post('/api/join', { player: a.id })).token; const B = (await post('/api/join', { player: b.id })).token; await host('START'); await host('OPEN_DOOR', { n: 1 }); while (app.store.show.game.stage !== 'play') await host('NEXT');
  const r = await fetch(base + '/events?role=play&token=' + B, { signal: ac.signal }); let n = 0; (async () => { const d = new TextDecoder(); try { for await (const part of r.body) n += d.decode(part).split('data: {').length - 1; } catch { /* closed */ } })(); await wait(80); const before = n; assert.ok(before >= 1);
  await post('/api/play', { token: A, type: 'ANSWER', payload: { value: 'yes' } }); await wait(80); assert.equal(n, before, 'no message for the other phone'); await post('/api/play', { token: B, type: 'ANSWER', payload: { value: 'no' } }); await wait(80); assert.equal(n, before + 1, 'its own answer does arrive');
});
