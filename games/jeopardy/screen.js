Screen.game('jeopardy', {
  html(v, app) {
    const t = app.team(v.team); const pips = (n) => `<span class="jrun">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
    if (v.step === 'board') return `<div class="jb" style="--n:${v.board.length}">${v.board.map((c, i) => `<div class="jc" data-k="c${v.round}-${i}"><h3 data-fit>${app.esc(c.name)}</h3>${c.cells.map((x, r) => `<div class="jv ${x.used ? 'used' : ''}" data-k="v${r}"><i>${x.value}</i></div>`).join('')}</div>`).join('')}</div><div class="jp" data-k="p${v.i}">${UI.chip(t)} ${v.run ? 'pick again' : 'pick a question'} ${pips(v.run)}</div>`;
    const who = app.player(v.who); const done = v.step === 'answer';
    const foot = done ? `<div class="ja" data-k="a">${UI.card(app.esc(v.a), 'jans ' + (v.right ? 'yes' : 'no'))}<div class="jw">${Mark(v.right)}${UI.chip(t)}${UI.points(v.points)}</div></div>` : `<div class="jturn t-${t.color}" data-k="w"><div class="jpup">${Puppet.person(t.color, t.players.findIndex((p) => p.id === v.who), { mood: v.late ? 'oh' : 'flat' })}</div><div><b>${v.late ? 'Time’s up!' : `${app.esc(who.name)} answers for ${app.esc(t.name)}`}</b><span>${v.late ? `One answer now, ${app.esc(who.name)}` : 'Talk it over, then one final answer'}</span></div></div>`;
    return `<div class="jq"><div class="jh"><span data-fit>${app.esc(v.category)}</span><b class="${v.double ? 'dbl' : ''}">${v.double ? 'Double! ' : ''}${v.value}</b></div>${UI.card(app.esc(v.q), 'jcard')}<div class="jf">${foot}</div>${done && v.passing ? `<div class="jnext" data-k="n">${v.right ? 'Three in a row!' : ''} ${UI.chip(app.team(v.next))} next</div>` : ''}</div>`;
  },
});
