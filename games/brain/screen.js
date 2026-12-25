(() => {
  const { scene, crowd, lens, at } = window.BrainArt; const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'); let sounds = []; let ran = null;
  const STAMP = { used: 'Used', struck: 'Nice try' }; const MOOD = { match: 'smile', alone: 'shifty', used: 'oh', struck: 'oh', none: 'flat' };

  // One team's cards. They turn over one by one, then matching ones are held together.
  function team(t, app, few) {
    const T = app.team(t.id); let n = 0; const total = t.stacks.reduce((s, x) => s + x.cards.length, 0); const end = t.at + total * t.gap + 0.25; const mood = (id) => T.players.findIndex((p) => p.id === id);
    const cards = t.stacks.map((s, k) => `<div class="bst ${s.kind}" data-k="s${k}" style="--e:${end.toFixed(2)}s;--n:${s.cards.length}">${s.cards.map((c) => { const d = (t.at + n++ * t.gap).toFixed(2); return `<div class="bcd" data-k="c${c.id}" style="--d:${d}s"><div class="bup"><small data-fit>${app.esc(app.player(c.id).name)}</small><b data-fit>${c.text ? app.esc(c.text) : 'nothing'}</b>${few ? window.Puppet.person(T.color, mood(c.id), { mood: MOOD[s.kind] }) : ''}</div><div class="bdn">${window.Icon('brain')}</div></div>`; }).join('')}${STAMP[s.kind] ? `<em>${STAMP[s.kind]}</em>` : ''}</div>`).join('');
    return `<div class="btm t-${T.color} ${t.points === 40 ? 'whole' : ''}" data-k="t${t.id}" style="--e:${end.toFixed(2)}s"><h3 data-fit>${app.esc(T.name)}</h3><div class="bls">${cards}</div><div class="bpt ${t.points < 0 ? 'neg' : t.points > 0 ? 'pos' : ''}"><i>${signed(t.points)}</i></div></div>`;
  }

  Screen.game('brain', {
    html(v, app) {
      if (v.step === 'reveal' && app.game.timer) app.game.timer.hidden = true; // no clock while the cards turn over
      const flat = v.step === 'reveal' || v.step === 'scores';
      if (!flat) return scene(`<g data-k="w${v.i}">${crowd(v.people, app, v.step === 'check')}</g>`, v.step === 'check' ? at(800, 420, lens) : '') + `<div class="bpr ${v.people.length > 9 ? 'many' : ''}" data-k="q${v.i}">${UI.card(app.esc(v.prompt), 'bq')}<span class="bno">${v.step === 'check' ? 'The host is looking for matches…' : v.rounds > 1 ? `Prompt ${v.round} of ${v.rounds}. No talking!` : 'No talking!'}</span></div>`;
      const n = v.teams.length; return scene('') + `<div class="brv n${n} ${n > 4 ? 'two' : ''} ${v.step === 'scores' ? 'done' : ''}" data-k="r${v.i}"><div class="bqs" data-fit>${app.esc(v.prompt)}</div><div class="bts" style="--m:${Math.max(...v.teams.map((t) => t.stacks.reduce((s, x) => s + x.cards.length, 0)))}">${v.teams.map((t) => team(t, app, n < 4)).join('')}</div></div>`;
    },
    after(el, v) {
      const key = v.step + v.i; if (key === ran) return; ran = key; sounds.forEach(clearTimeout); sounds = []; if (v.step !== 'reveal') return; const play = (name, at0) => sounds.push(setTimeout(() => window.Sfx.play(name), at0 * 1000));
      v.teams.forEach((t) => { const all = t.stacks.reduce((s, x) => s + x.cards.length, 0); for (let i = 0; i < all; i++) play('lock', t.at + i * t.gap + 0.1); play(t.points === 40 ? 'right' : t.points > 0 ? 'clink' : 'buzz', t.at + all * t.gap + 0.4); });
    },
  });
})();
