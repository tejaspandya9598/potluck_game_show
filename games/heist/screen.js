/* The Great Cake Heist: a paper caption on top, the kitchen below it. */
(() => {
  const A = window.HeistArt; const E = (s) => Screen.app.esc(s); let beat = null; let sounds = [];
  const when = (v) => (v.demo ? 'Practice' : `${v.rounds > 1 ? `Heist ${v.round}: night` : 'Night'} ${v.night} of ${v.nights}`);
  const cap = (v, title, sub = '', cls = '') => `<div class="hcap ${cls}" data-k="cap-${v.step}-${v.i}"><i>${when(v)}</i><h2 data-fit>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
  // One line, then another in its place once the picture has given it away.
  const twist = (v, before, after, sub, at, cls = '') => `<div class="hcap twist ${cls}" data-k="cap-${v.step}-${v.i}" style="--at:${at}s"><i>${when(v)}</i><h2 class="was">${before}</h2><h2 class="now" data-fit>${after}</h2><p class="late">${sub}</p></div>`;
  const chips = (v, app) => `<div class="hwait ${v.wait.length > 9 ? 'lots' : ''}" data-k="wait" data-fit>${UI.people(v.wait.map((id) => ({ id, name: app.player(id).name, color: app.player(id).team.color, on: v.did.includes(id) })))}</div>`;
  const plates = (app, ids, spots, below = () => '', out = () => false) => ids.map((id, k) => { const p = spots[k]; const w = Math.min(p.w - 8, 270); return `<div class="hseat t-${app.player(id).team.color} ${out(id) ? 'out' : ''}" data-k="n${id}" style="left:${(p.x - w / 2).toFixed(0)}px;top:${p.y + 40}px;width:${w.toFixed(0)}px"><b data-fit>${E(app.player(id).name)}</b>${below(id, k)}</div>`; }).join('');
  const LOOKS = [['shifty', 'think', 'one'], ['smile', 'shrug', 'up'], ['talk', 'point', 'cross'], ['oh', 'shrug', 'worry'], ['flat', 'hold', ''], ['talk', 'point', 'up'], ['shifty', 'down', 'worry']]; const STILL = [['shifty', 'down', 'one'], ['flat', 'down', ''], ['smile', 'hold', 'up'], ['flat', 'think', 'worry']];
  const mood = (set) => (id, k) => { const [m, pose, brow] = set[k % set.length]; return { mood: m, pose, brow, look: k % 3 - 1 }; };

  function table(v, app) {
    const ids = v.people.map((p) => p.id); const gone = (id) => !!v.people.find((p) => p.id === id).how; const c = A.crowd(app, v, ids, mood(v.step === 'day' ? LOOKS : STILL)); const tick = (id) => (v.did.includes(id) ? `<u data-k="ok">${Mark(true)}</u>` : '');
    const text = v.step === 'day' ? cap(v, 'Who took the cake?') : cap(v, 'Who goes out in the snow?', 'Vote on your phone. A tie saves everyone.');
    return `${A.room(0.2)}${c.html}${plates(app, ids, c.spots, tick, gone)}${text}${v.step === 'day' ? '<svg class="hpic talk" data-k="talk" data-keep data-talk viewBox="0 0 1600 900"></svg>' : ''}`;
  }
  function tally(v, app) {
    const T = v.tally; const ids = T.rows.map((r) => r.id); const n = ids.length; const show = n > 9 ? 0 : n > 6 ? 2 : n > 4 ? 4 : 6; if (!n) return `${A.room(0.4)}${cap(v, 'Nobody voted', 'So nobody goes out in the snow.')}`;
    const c = A.crowd(app, v, ids, (id, k) => (id === T.out ? { mood: 'oh', pose: 'shrug', brow: 'worry' } : { mood: 'flat', pose: 'down', brow: k % 2 ? 'one' : '' }));
    const by = (id, k) => { const all = T.rows[k].by; const some = all.length > show ? all.slice(0, Math.max(0, show - 1)) : all; const more = all.length - some.length; return `<em class="${id === T.out ? 'top' : ''}">${all.length}</em><div class="hby" style="--w:${n === 1 ? 560 : Math.floor(Math.min(330, 1260 / n)) - 8}px">${some.map((x, i) => `<span class="t-${app.player(x).team.color}" data-k="${x}" style="--i:${i}">${E(app.player(x).name)}</span>`).join('')}${more && show ? `<span class="more">+${more}</span>` : ''}</div>`; };
    return `${A.room(0.2)}${c.html}${plates(app, ids, c.spots, by)}${T.out ? cap(v, `${E(app.player(T.out).name)} gets the top vote`, 'But were they a thief?') : cap(v, 'It’s a tie!', 'Everyone is saved. Back to bed.')}`;
  }
  function end(v, app) {
    const bad = v.winner === 'thieves'; const why = { caught: 'Every thief is caught.', equal: 'There aren’t enough guests left to outvote them.', nights: 'They lasted every night.' }[v.why]; const n = app.teams.length;
    const row = (t) => { const mine = v.people.filter((p) => app.player(p.id).team.id === t.id); return `<div class="hrow t-${t.color}" data-k="r${t.id}" style="--i:${app.teams.indexOf(t)}"><b data-fit>${E(t.name)}</b><div data-fit>${mine.map((p) => `<span class="${p.was} ${p.how ? 'gone' : ''}"><svg viewBox="-72 -76 144 152">${A.ICON[p.was]()}</svg>${E(app.player(p.id).name)} <s>${v.scores[p.id]}</s></span>`).join('')}</div>${UI.points(v.sums[t.id] || 0)}</div>`; };
    return `${A.end(app, v)}<div class="hrows n${n}">${app.teams.map(row).join('')}</div>${cap(v, bad ? 'The thieves win!' : v.demo ? 'Caught one! Guests win' : 'The guests win!', v.demo ? 'Now forget those roles. New ones are coming.' : why, bad ? 'bad' : 'good')}<div class="hnote" data-k="note">${v.right.length ? `<b>${E(app.list(v.right.map((id) => app.player(id).name)))}</b> guessed the thieves: +25` : 'Each team gets its average, doubled.'}</div>`;
  }
  const NEWS = { thief: 'was a thief!', bodyguard: 'was the bodyguard!', inspector: 'was the inspector!', guest: 'was just a guest!' };

  Screen.game('heist', {
    html(v, app) {
      const name = (id) => E(app.player(id).name); let h = '';
      if (v.step === 'roles') {
        const cards = [['thief', v.thieves > 1 ? v.thieves + ' thieves' : '1 thief', v.thieves > 1 ? 'knock one out' : 'knocks one out'], ['bodyguard', 'Bodyguard', 'protects one'], ['inspector', 'Inspector', 'checks one'], ['guest', v.guests + (v.guests === 1 ? ' guest' : ' guests'), v.thieves > 1 ? 'find the thieves' : 'find the thief']];
        h = `${A.room(0.34)}${A.pic('cards', cards.map(([r, t, s], i) => Film.at(314 + i * 324, 432, Film.an('flipin', 0.2 + i * 0.25, A.roleCard(r, t, [s], { w: 296, h: 376 })), 1, [-2, 1.5, -1.5, 2][i])).join(''))}${cap(v, v.demo ? 'A practice role' : 'Your secret role', 'Hold the card on your phone to peek. Show nobody.')}${chips(v, app)}`;
      }
      if (v.step === 'night') h = `${A.night(v)}${cap(v, v.night === 1 ? 'Night one' : `Night ${v.night}`, 'Everyone, tap a name. No talking.')}${chips(v, app)}`;
      if (v.step === 'morning') {
        const m = v.morning; const was = m.out && v.people.find((p) => p.id === m.out).was; const text = m.first ? cap(v, 'Good morning!', 'Everyone’s safe. But who’s been at the cake?') : m.out ? twist(v, 'Good morning…', `${name(m.out)} is knocked out!`, was === 'guest' ? 'They were just a guest.' : `They were the ${was}.`, 2.2, 'bad') : m.saved ? twist(v, 'Good morning…', 'Nobody is out!', 'The bodyguard was in the way.', 2.2, 'good') : twist(v, 'Good morning…', 'Nobody is out!', 'The thieves overslept.', 2.2, 'good');
        h = `${A.morning(app, v)}${text}`;
      }
      if (v.step === 'day' || v.step === 'vote') h = table(v, app); if (v.step === 'tally') h = tally(v, app); if (v.step === 'end') h = end(v, app);
      if (v.step === 'verdict') { const x = v.verdict; const left = x.was === 'thief' ? (v.demo ? 'Nicely caught.' : !x.left ? 'That was the last one!' : x.left === 1 ? 'One thief is still in there.' : `${x.left} thieves are still in there.`) : x.left === 1 ? 'The thief is still in there.' : 'The thieves are still in there.'; h = `${A.verdict(app, v)}${twist(v, `${name(x.id)} was…`, `${name(x.id)} ${NEWS[x.was]}`, left, 1.6, x.was === 'thief' ? 'good' : 'bad')}`; }
      return `<div class="hstage ${v.step}">${h}</div>`;
    },
    after(el, v, before) {
      if (v.step === 'day') { babble(); if (!beat) beat = setInterval(babble, 250); }
      if (!before || before.step === v.step) return; sounds.forEach(clearTimeout); sounds = []; const at = (ms, name) => sounds.push(setTimeout(() => window.Sfx.play(name), ms));
      if (v.step === 'morning') { at(900, 'pop'); if (!v.morning.first) { at(1400, 'whoosh'); at(2200, v.morning.out ? 'wrong' : 'right'); } } if (v.step === 'verdict') at(1650, v.verdict.was === 'thief' ? 'right' : 'wrong');
    },
  });

  // A different person says something every five seconds. It follows the show's clock, so pausing and reloading keep it right.
  function babble() {
    const e = document.querySelector('.g-heist [data-talk]'); if (!e) { clearInterval(beat); beat = null; return; } const G = Screen.app.game; const t = G && G.timer; const v = G && G.view; if (!t || !v || v.step !== 'day' || v.people.length > 9) return;
    const k = Math.floor(Math.max(0, t.secs - (t.paused ? t.left : t.endsAt - window.Net.now()) / 1000) / 5); if (e.dataset.at === String(k)) return; e.dataset.at = k; const ids = v.people.map((p) => p.id); const talk = ids.filter((id) => !v.people.find((p) => p.id === id).how); const id = talk[(k * 3 + Math.floor(k / talk.length)) % talk.length];
    e.innerHTML = A.speech(k + v.night * 3, A.crowd(Screen.app, v, ids, () => ({})).spots[ids.indexOf(id)]);
  }
})();
