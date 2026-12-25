(() => {
  'use strict';
  const { sh, bulbs, T, INK, SNOW, LAMP } = Film;
  // The stall from the film: awning, lights, a tan wall, and a counter the teams' prices stand on.
  const stall = `<svg viewBox="0 0 1408 710">${sh('<rect x="-4" y="20" width="1416" height="540" fill="#6b4630"/>', 2)}<rect x="24" y="20" width="1360" height="524" fill="#e3c795"/><path d="M24 20H1384V84H24Z" fill="#000" opacity=".12"/>${bulbs(24, 74, 1384, 74, 24, 22)}${sh(`<path d="M-34 540H1442V712H-34Z" fill="#8a5a38"/>`, 2)}<path d="M-34 540H1442V556H-34Z" fill="#a87149"/><path d="M-34 604H1442M-34 660H1442" stroke="#000" stroke-opacity=".14" stroke-width="4"/>${sh(Array.from({ length: 14 }, (_, i) => `<path d="M${-30 + i * 104.900} -38H${74.900 + i * 104.900}V46Q${22.450 + i * 104.900} 92 ${-30 + i * 104.900} 46Z" fill="${i % 2 ? '#f5f6f3' : '#c5452f'}"/>`).join(''), 2)}</svg>`;
  const tagPath = (c) => `<svg class="pr-cut" viewBox="0 0 800 400" preserveAspectRatio="none"><path fill-rule="evenodd" d="M84 0H716L800 84V400H0V84ZM400 18a19 19 0 1 0 .1 0Z" fill="${c}"/></svg>`;
  const item = (v) => `<div class="pr-item" data-k="i${v.i}" data-keep><svg viewBox="-220 -220 440 466"><path d="M-156 246H156L124 200H-124Z" fill="#7a3a52" class="f-sh1"/>${window.PriceArt.draw(v.name)}</svg></div>`;
  function tag(v, app) {
    const over = v.step === 'tag' || v.step === 'reveal'; const name = app.esc(v.name);
    return `<div class="pr-hang" data-k="t${v.i}"><svg class="pr-string" viewBox="0 0 40 80"><path d="M20 -20V64"/></svg><div class="pr-itch ${v.step === 'prices' ? 'on' : ''}"><div class="pr-turn ${over ? 'over' : ''}"><div class="pr-face">${tagPath(SNOW)}<div class="pr-in"><div class="pr-what"><h2 data-fit>${name}</h2><p data-fit>${app.esc(v.detail)}</p></div><div class="pr-ask"><span>Price on ${app.esc(v.date)}</span><b>$ ?</b></div></div></div><div class="pr-face pr-back">${tagPath(LAMP)}<div class="pr-in"><h3 data-fit>${name}</h3><b class="pr-real" data-fit>${over ? app.esc(v.real) : ''}</b><span>Price on ${app.esc(v.date)}</span></div></div></div></div></div>`;
  }
  const team = (app, id, n, body, cls = '', top = '') => { const t = app.team(id); return `<div class="pr-team t-${t.color} ${cls}" data-k="team${id}"><h3 data-fit>${app.esc(t.name)}</h3><div class="pr-say">${body}</div>${top}</div>`; };
  const typing = (v, app) => v.typing.map((x) => { const who = app.player(x.who); const t = app.team(x.team); const face = v.typing.length < 5 ? `<div class="pr-pup" data-k="${x.who}">${Puppet.person(t.color, t.players.findIndex((p) => p.id === x.who), { mood: x.locked ? 'smile' : 'oh' })}</div>` : ''; return team(app, x.team, 0, `${face}<div class="pr-who"><b data-fit>${app.esc(who.name)}</b><span>${x.locked ? 'locked it in' : 'types the price'}</span></div>${x.locked ? `<div class="pr-ok" data-k="ok">${Mark(true)}</div>` : ''}`, x.locked ? 'in' : ''); }).join('');
  const said = (v, app) => v.rows.map((r) => { const done = v.step === 'reveal'; const top = !done ? '' : `<div class="pr-top" data-k="top">${r.over ? '<em class="pr-over">OVER!</em>' : r.lost ? '<em class="pr-far">farthest!</em>' : r.won ? `<em class="pr-tick">${Mark(true)}</em>` : '<em></em>'}${r.points ? `<b class="${r.points > 0 ? 'up' : 'down'}">${app.signed(r.points)}</b>` : ''}</div>`; return team(app, r.team, 0, `<div class="pr-price"><b data-fit>${r.price ? app.esc(r.price) : 'No price'}</b>${done && r.price ? `<span data-fit data-k="off">${app.esc(r.off)}</span>` : ''}</div>`, `said ${done ? (r.won ? 'won' : r.lost ? 'lost' : 'rest') : ''}`, top); }).join('');
  const rule = (v) => (v.rule === 'under' ? 'Don’t go over! Closest wins' : 'Closest price wins');
  function twist(v) {
    const bid = (price, cls, more) => `<div class="pr-eg ${cls}"><b>${price}</b>${more}</div>`;
    return `<div class="pr-twist" data-k="twist"><h1>Don’t go over!</h1><div class="pr-egs">${bid('$24', 'a', '<span>Safe</span><em class="up">+50</em>')}<div class="pr-eg tagged">${`<svg viewBox="-150 -170 300 280"><path d="M0 -190V-92" stroke="#8a5a38" stroke-width="6"/><g class="f-sh2"><path fill-rule="evenodd" d="M-130 -40L-84 -96H84L130 -40V96H-130ZM0 -74a13 13 0 1 0 .1 0Z" fill="${LAMP}"/></g>${T(0, 40, '$30', 104, { fill: INK })}${T(0, 80, 'real price', 34, { f: 'read', w: 700, fill: INK })}</svg>`}</div>${bid('$30.01', 'b', '<span>One cent too much</span><em class="pr-over">OVER!</em>')}</div><p>${v.left === 1 ? 'The last item' : `The last ${v.left} items`}: closest <b>without going over</b> wins ${v.pays}</p></div>`;
  }
  Screen.game('price', {
    html(v, app) {
      if (['prices', 'tag'].includes(v.step) && app.game.timer) app.game.timer.hidden = true; // these move on by themselves, so no countdown
      const head = `<div class="pr-head"><span data-k="n${v.i}">${v.demo ? 'Practice item' : 'Item'} ${v.round} of ${v.rounds}</span>${v.step === 'twist' ? '' : `<span class="${v.rule}" data-k="${v.rule}">${rule(v)} <b>+${v.pays}</b></span><span class="far">Farthest <b>−${v.far}</b></span>`}</div>`;
      return `<div class="pr"><div class="pr-set" data-k="set" data-keep>${stall}</div>${head}${v.step === 'twist' ? twist(v) : `${item(v)}${tag(v, app)}<div class="pr-teams n${app.teams.length}" data-k="${v.step === 'item' ? 'who' : 'said'}${v.i}">${v.step === 'item' ? typing(v, app) : said(v, app)}</div>`}</div>`;
    },
  });
})();
