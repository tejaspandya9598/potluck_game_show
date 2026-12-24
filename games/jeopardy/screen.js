Screen.game('jeopardy', {
  html(v, app) {
    if (v.step === 'board') { const t = app.team(v.picker); return `<div class="jb" style="--n:${v.board.length}">${v.board.map((c, i) => `<div class="jc" data-k="c${i}"><h3 data-fit>${app.esc(c.name)}</h3>${c.cells.map((x, r) => `<div class="jv ${x.used ? 'used' : ''}" data-k="v${r}"><i>${x.value}</i></div>`).join('')}</div>`).join('')}</div><div class="jp">${UI.chip(t)} pick next</div>`; }
    return `<div class="jq"><div class="jh"><span>${app.esc(v.category)}</span><b>${v.double ? 'Double! ' : ''}${v.value}</b></div>${UI.card(app.esc(v.q), 'jcard')}<div class="jf">${v.step === 'answer' ? `<div class="ja" data-k="a">${UI.card(app.esc(v.a), 'jans')}${v.winner ? `<div class="jw">${UI.chip(app.team(v.winner))} ${UI.points(v.value)}</div>` : UI.note(v.note || 'Nobody got it')}</div>` : v.waiting ? '<div class="jbz" data-k="z">Buzzed! Wait to be called</div>' : `<div class="jop" data-k="o">${v.wrong.length ? 'Another team can still buzz' : 'Buzz now'}</div>`}</div></div>`;
  },
});
