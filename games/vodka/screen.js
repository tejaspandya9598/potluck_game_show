/* Vodka or Water: a paper caption on top, the bar below it, and names on the counter. */
(() => {
  const E = (s) => Screen.app.esc(s); const NUM = ['', 'One', 'Two', 'Three', 'Four']; let hit = null; let beat = null;
  const cap = (v, title, sub, cls = '') => `<div class="vcap ${cls}" data-k="cap-${v.step}-${v.round}-${v.step === 'drink' ? v.at : ''}"><i>${v.demo ? 'Practice' : `Round ${v.round} of ${v.rounds}`}</i><h2 data-fit>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
  // Names on the counter, under each glass, with whatever belongs to that person below them.
  const plates = (v, app, B, below = () => '') => v.glasses.map((x, k) => { const p = B.spots[k]; const who = app.player(x.id); const w = Math.min(p.w - 12, 270); const out = v.step === 'drink' && !v.demo && k !== v.at; const held = v.vodka && v.vodka.includes(x.n);
    return `<div class="vseat t-${who.team.color} ${held ? 'held' : ''} ${out ? 'out' : ''}" data-k="n${x.id}" style="left:${(p.x - w / 2).toFixed(0)}px;top:${p.y + 40}px;width:${w.toFixed(0)}px;--last:${B.last}s"><b data-fit>${E(who.name)}</b>${below(x, p)}</div>`; }).join('');
  function accused(v, app) {
    const n = v.glasses.length; const show = n > 8 ? 0 : n > 6 ? 1 : n > 4 ? 2 : 4;
    return (x) => { const all = v.ballots[x.id]; const some = all.length > show ? all.slice(0, Math.max(0, show - 1)) : all; const more = all.length - some.length; return `<div class="vbal ${n > 8 ? 'few' : ''}">${some.map((id, i) => `<span class="t-${app.player(id).team.color}" data-k="${id}" style="--i:${i}">${E(app.player(id).name)}</span>`).join('')}${more ? `<span class="more" data-k="more">${some.length ? '+' : ''}${more}${some.length ? '' : more === 1 ? ' vote' : ' votes'}</span>` : ''}${all.length ? '' : '<em>No votes</em>'}</div>`; };
  }
  function points(v, app) {
    const line = (label, n) => `<p class="vl"><span>${label}</span><b class="${n < 0 ? 'neg' : n > 0 ? 'pos' : ''}">${app.signed(Math.round(n))}</b></p>`; const n = app.teams.length; const many = n > 4;
    const row = (id) => { const r = v.people[id]; const text = r.drank ? (many ? `${r.fooled}/${r.of}` : `${n > 3 ? '' : 'fooled '}${r.fooled} of ${r.of}`) : r.own ? (many ? '–' : n > 3 ? 'own team' : 'own team had it') : !r.vote ? (many ? '–' : 'no vote') : many ? Mark(r.right) : r.right ? 'right' : 'wrong'; return `<p class="vw ${r.held ? 'red' : ''}"><span data-fit>${E(app.player(id).name)}</span><em>${text}</em></p>`; };
    const cols = app.teams.map((t) => { const s = v.scores[t.id] || { drink: 0, vote: 0, total: 0 }; const mine = t.players.map((p) => p.id).filter((id) => v.people[id]); const part = (drank) => mine.filter((id) => v.people[id].drank === drank).slice(0, 4).map(row).join(''); return { ...t, html: `${line('Drinking', s.drink)}${part(true)}${line('Voting', s.vote)}${part(false)}<div class="vt">${UI.points(s.total)}</div>` }; });
    return `${cap(v, v.demo ? 'That would have scored' : `Round ${v.round} points`)}<div class="vpts n${app.teams.length}">${UI.columns(cols)}</div>${v.best ? `<div class="vbest" data-k="best">${UI.chip(app.player(v.best.id).team, app.player(v.best.id).name)} Best liar: fooled ${v.best.fooled === v.best.of ? (['', 'the only voter', 'both voters'][v.best.of] || `all ${v.best.of} voters`) : `${v.best.fooled} of ${v.best.of} voters`}</div>` : ''}`;
  }

  Screen.game('vodka', {
    html(v, app) {
      const B = window.VodkaArt.bar(v, app); const n = v.glasses.length; const name = (id) => E(app.player(id).name); let top = ''; let mid = '';
      if (v.step === 'pour') { top = cap(v, v.demo ? 'Practice: it’s only water' : 'Tonight’s drinkers', v.demo ? 'One is the pretend vodka. Its drinker’s phone says so.' : `${NUM[v.pours] || v.pours} of these ${n} glasses ${v.pours > 1 ? 'are' : 'is'} vodka. Only the host knows which.`); mid = plates(v, app, B); }
      if (v.step === 'drink') { const x = v.glasses[v.at]; top = v.demo ? cap(v, 'All together: drink!', 'Then keep a straight face.') : cap(v, `${name(x.id)}, glass ${x.n}`, ['Drink it all. Straight face.', 'All of it. Not a flicker.', 'Down in one. Everybody’s watching.'][v.at % 3]); mid = plates(v, app, B); }
      if (v.step === 'ask') { top = `<div class="vcap vq" data-k="cap-ask"><i>Ask the drinkers</i><h2 data-keep data-ideas="${E(JSON.stringify(v.ideas))}"></h2></div>`; mid = plates(v, app, B); }
      if (v.step === 'vote') { top = cap(v, `Who had the ${v.demo ? 'pretend ' : ''}vodka?`, 'Vote on your phone, for a rival.'); mid = `${plates(v, app, B)}<div class="vvoters ${v.voters.length > 9 ? 'lots' : ''}" data-k="voters" data-fit>${UI.people(v.voters.map((id) => ({ id, name: app.player(id).name, color: app.player(id).team.color, on: v.voted.includes(id) })))}</div>`; }
      if (v.step === 'votes') { top = cap(v, 'You accused…'); mid = plates(v, app, B, accused(v, app)); }
      if (v.step === 'vodka') { const who = v.vodka.map((k) => app.player(v.glasses[k - 1].id).name); top = `<div class="vcap" data-k="cap-vodka" style="--last:${B.last}s"><i>${v.demo ? 'Practice' : `Round ${v.round} of ${v.rounds}`}</i><h2 class="vwas">The ${v.demo ? 'pretend ' : ''}vodka was with…</h2><h2 class="vwho" data-fit>It was ${E(app.list(who))}!</h2></div>`; mid = plates(v, app, B, accused(v, app)); }
      return `<div class="vstage" data-last="${B.last}">${B.html}${v.step === 'points' ? points(v, app) : top + mid}</div>`;
    },
    after(el, v, before) {
      if (!before || before.step !== v.step) { clearTimeout(hit); if (v.step === 'vodka' && before && before.step === 'votes') hit = setTimeout(() => window.Sfx.play('fanfare'), Number(el.querySelector('.vstage').dataset.last) * 1000); }
      if (v.step === 'ask') { idea(); if (!beat) beat = setInterval(idea, 200); }
    },
  });

  // The suggested question changes every six seconds. It follows the show's clock, so pausing and reloading keep it right.
  function idea() {
    const e = document.querySelector('.g-vodka [data-ideas]'); if (!e) { clearInterval(beat); beat = null; return; }
    const G = Screen.app.game; const t = G && G.timer; const left = t ? (t.paused ? t.left : t.endsAt - window.Net.now()) / 1000 : 0; const all = JSON.parse(e.dataset.ideas); const k = String(t ? Math.floor(Math.max(0, t.secs - left) / 6) % all.length : 0);
    if (e.dataset.at !== k || !e.firstChild) { e.dataset.at = k; e.innerHTML = `<span>“${E(all[k])}”</span>`; let size = 58; e.style.fontSize = ''; while (size > 34 && e.scrollHeight > e.clientHeight + 1) { size -= 3; e.style.fontSize = size + 'px'; } }
  }
})();
