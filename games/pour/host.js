Host.game('pour', {
  html(v, app) {
    const goal = `<div class="row"><div class="grow"><div class="q">${app.esc(v.name)}</div><div class="ans">${v.target} ml</div></div><div class="mut">Glass ${v.round} of ${v.rounds}</div></div>`;
    if (v.step === 'pour') return HK.panel('', goal) + HK.say(v.say) + HK.panel(`${v.in.length} of ${v.all.length} have poured`, HK.people(v.all, (id) => v.in.includes(id)) + HK.muted('Phone trouble? Tap a name to pour for them on the iPad.'));
    const said = (r) => (r.none ? 'No pour' : `${r.ml} ml, ` + (r.off === 0 ? 'exactly right' : Math.abs(r.off) + (r.off > 0 ? ' over' : ' short'))) + (r.miss < Math.abs(r.off) ? `. Counts as ${r.miss}` : '');
    return HK.panel('', goal) + HK.say(v.say) + HK.panel(v.round < v.rounds ? 'Average miss so far' : 'Final average miss. Smallest wins', HK.row(...v.table.map((r) => `<span data-k="t${r.team}">${HK.chip(r.team)} <b>${r.miss} ml</b></span>`))) + HK.panel('Every glass, closest first', v.rows.slice().reverse().map((r) => `<div class="row" style="margin-bottom:5px" data-k="r${r.id}"><b style="min-width:150px">${app.esc(app.player(r.id).name)}</b><span class="mut">${said(r)}</span></div>`).join(''));
  },
});
