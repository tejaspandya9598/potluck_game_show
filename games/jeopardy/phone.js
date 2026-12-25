Phone.game('jeopardy', {
  html(v, app) {
    const t = app.team(v.team);
    if (v.step === 'board') return v.ours ? { body: Kit.head('Your team picks') + `<div class="jpick">${v.board.map((c, i) => `<h3>${app.esc(c.name)}</h3><div class="jr">${c.cells.map((x, r) => Kit.button(String(x.value), 'PICK', { c: i, r }, { off: x.used })).join('')}</div>`).join('')}</div>`, foot: 'Agree with your team, then tap' } : { body: Kit.big(t.name + ' are playing') + Kit.say('If they miss, the turn moves on.'), foot: 'Right wins it, wrong costs half' };
    if (v.step === 'answer') return v.ours ? { body: Kit.result(v.right, v.right ? 'Right!' : 'Not this time', (v.points > 0 ? '+' + v.points : '−' + -v.points) + ' for your team'), foot: 'Jeopardy' } : Kit.look();
    if (v.me) return { body: Kit.big('You give the answer') + Kit.say('Talk it over, then say one final answer out loud.'), foot: 'For ' + v.value + ' points' };
    return v.ours ? { body: Kit.big('Help ' + app.player(v.who).name) + Kit.say('Only their answer counts, so tell them what you think.'), foot: 'For ' + v.value + ' points' } : { body: Kit.big(app.player(v.who).name + ' is answering') + Kit.say('No helping, no hinting.'), foot: 'For ' + v.value + ' points' };
  },
});
