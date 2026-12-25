Host.game('price', {
  html(v, app) {
    if (v.step === 'twist') return HK.say(v.say); const open = v.step === 'item'; const done = v.step === 'reveal'; const res = (t) => { const r = v.rows.find((x) => x.team === t.team); return `<b class="${r.points > 0 ? 'pos' : r.points < 0 ? 'neg' : 'mut'}">${r.points ? app.signed(r.points) : '0'}</b><span class="mut">${app.esc(r.off)}</span>`; };
    const line = (t) => `<div class="prh" data-k="t${t.team}">${HK.chip(t.team)}${open ? HK.people([t.who], () => !!t.price) : `<span>${app.esc(app.player(t.who).name)}</span>`}${t.price ? (open ? HK.secret(`<b>${app.esc(t.price)}</b>`) : `<b>${app.esc(t.price)}</b>`) : `<span class="mut">${open ? 'Not yet' : 'No price'}</span>`}<div class="prm">${open && t.mates.length ? '<span class="mut">Pass to</span>' + t.mates.map((id) => HK.btn(app.player(id).name, 'TYPIST', { player: id }, 'line')).join('') : done ? res(t) : ''}</div></div>`;
    return HK.say(v.say) + (['tag', 'reveal'].includes(v.step) ? HK.panel('', `<div class="ans">${app.esc(v.answer)}</div>${HK.muted(v.source)}`) : HK.answer('', v.answer, v.source)) + HK.panel(open ? 'Who types' : 'The teams’ prices', v.teams.map(line).join('') + (open ? HK.muted('Phone trouble? Tap the name to type for them, or pass the job to a teammate.') : ''));
  },
});
