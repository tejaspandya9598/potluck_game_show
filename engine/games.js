'use strict';
/* Finds the installed games. A game that is missing or broken is left out, and the show still runs. */
const fs = require('fs');
const path = require('path');
const ORDER = ['vodka', 'heist', 'bank', 'price', 'wheel', 'jeopardy', 'pour', 'flip', 'stop', 'flash', 'higher', 'friends', 'brain'];
const FINALE = 'snow';
const PARTS = ['logic.js', 'screen.js', 'phone.js', 'host.js', 'style.css']; // a game missing any of these stays off the street

function loadGames(root, only, { finished = false } = {}) {
  const games = {}; const content = {}; const problems = [];
  [...ORDER, FINALE].filter((id) => !only || only.includes(id)).forEach((id) => {
    const file = path.join(root, 'games', id, 'logic.js'); if (!fs.existsSync(file)) return;
    const lacks = [...PARTS.map((f) => path.join('games', id, f)), path.join('public', 'films', id + '.js')].filter((f) => !fs.existsSync(path.join(root, f))); if (finished && lacks.length) { problems.push(id + ' isn’t finished: no ' + lacks.join(', ')); return; }
    try {
      const mod = require(file); const data = path.join(root, 'content', id + '.json');
      if (mod.id !== id) throw new Error('its id is "' + mod.id + '"');
      content[id] = fs.existsSync(data) ? JSON.parse(fs.readFileSync(data, 'utf8')) : {}; games[id] = mod;
    } catch (e) { problems.push(id + ': ' + e.message); }
  });
  return { games, content, order: ORDER.filter((id) => games[id]), finale: FINALE, problems };
}
module.exports = { loadGames, ORDER, FINALE };
