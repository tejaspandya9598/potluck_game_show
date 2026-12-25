Host.game('flash', {
  html(v, app) {
    const again = HK.row(HK.btn('Flash new numbers', 'AGAIN', {}, 'line')) + HK.muted('For when somebody shouts one out. It starts this round again.'); const sums = v.nums.map((n, i) => (n < 0 ? '− ' + -n : (i ? '+ ' : '') + n)).join(' ');
    if (v.step === 'ready') return HK.say(v.say) + HK.panel('Before you start', HK.muted('Wait for quiet. Next gives them “ready, steady, go”, and then the first number.'));
    if (v.step === 'flash') return HK.say(v.say) + HK.answer('The total', v.sum, 'They type it when the last number has gone.') + HK.panel('', again);
    if (v.step === 'answer') return HK.say(v.say) + HK.answer('The total', v.sum) + HK.panel(`${v.locked.length} of ${v.ids.length} are in`, HK.people(v.ids, (id) => v.locked.includes(id))) + HK.panel('', again);
    return HK.say(v.say) + HK.panel('The sum', `<div class="read">${sums} = <b>${v.total}</b></div>`) + HK.panel('This round', v.teams.map((t) => `<div class="hfl">${HK.chip(t.team)}<b class="${t.points < 0 ? 'neg' : 'pos'}">${app.signed(t.points)}</b><span class="mut">${app.esc(t.rows.map((r) => `${app.player(r.id).name} ${r.answer === null ? 'said nothing' : r.answer}`).join(', '))}</span></div>`).join(''));
  },
});
