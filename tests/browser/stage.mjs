// Starts a private show for browser tests. Games that aren't built yet are stood in for by the tiny test game.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; const require = createRequire(import.meta.url);
const { createApp } = require('../../server.js'); const { loadGames, ORDER } = require('../../engine/games.js'); const echo = require('../fixture-game.js');
const NAMES = { vodka: 'Vodka or Water', heist: 'The Great Cake Heist', bank: 'Bank or Bust', price: 'Price Check', wheel: 'The Wheel', jeopardy: 'Jeopardy', pour: 'The Pour', flip: 'The Page Flip', stop: 'Right Stop', flash: 'Flash Math', higher: 'Higher or Lower', friends: 'Friends or Foes', brain: 'Same Brain', snow: 'Snow Job' };
export const PEOPLE = ['Priya', 'Marcus', 'Li Wei', 'Sofia', 'Dev', 'Hannah', 'Omar', 'Chidinma', 'Bartholomew', 'Zoë', 'Ed', 'Guadalupe', 'Kai', 'Anneliese', 'Raj', 'Mo', 'Tatiana', 'Finn'];
export async function stage({ sizes = [2, 2, 3], start = true } = {}) {
  const root = new URL('../../', import.meta.url).pathname; const real = loadGames(root); const games = {}; const content = {};
  [...ORDER, 'snow'].forEach((id) => { if (real.games[id]) { games[id] = real.games[id]; content[id] = real.content[id]; } else { games[id] = { ...echo, id, name: NAMES[id], silent: ['flash', 'higher', 'friends', 'brain', 'snow'].includes(id), size: id === 'snow' ? 'finale' : 'big' }; content[id] = { items: ['yes', 'no'], demo: { items: ['yes'] } }; } });
  const app = createApp({ games, content, order: ORDER, finale: 'snow', dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'xmas-')), pin: '251225', port: 0, quiet: true, guests: [{ name: 'Priya', drinks: true }, { name: 'Marcus', drinks: false }, { name: 'Zoe', drinks: true, maybe: true }] }); const port = await app.listen(); const url = 'http://127.0.0.1:' + port;
  const post = async (u, b) => { const r = await fetch(url + u, { method: 'POST', body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
  const host = async (type, payload) => { const r = await post('/api/host', { pin: '251225', type, payload }); if (r.status !== 200) throw new Error(type + ': ' + r.error); return r; };
  await host('SPLIT', { names: PEOPLE.slice(0, sizes.reduce((a, b) => a + b)), teams: sizes.length, shuffle: false }); let k = 0; for (let t = 0; t < sizes.length; t++) for (let i = 0; i < sizes[t]; i++) await host('PLAYER_MOVE', { player: app.store.show.players[k++].id, team: t + 1 }); if (start) await host('START');
  const open = async (id, until = 'play') => { if (id === 'snow') await host('OPEN_FINALE'); else await host('OPEN_DOOR', { n: app.store.show.doors.find((d) => d.game === id).n }); while (app.store.show.game.stage !== until) await host('NEXT'); };
  return { app, url, host, post, open, get show() { return app.store.show; }, close: () => app.close() };
}
