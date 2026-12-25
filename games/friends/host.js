Host.game('friends', {
  html(v, app) {
    const who = app.player(v.on.player).name; const CAP = { right: 'right', wrong: 'wrong', blank: 'blank' }; const open = v.step === 'guess'; const shown = ['truth', 'points'].includes(v.step);
    // Nothing here may show, even over the host's shoulder, whether the player has typed yet: it all stays under a cover, and the buttons never change.
    const typed = v.locked ? `<div class="ans">“${app.esc(v.typed)}”</div>${app.esc(`Counts as ${CAP[v.counts]}${v.counts === v.bonus ? ', and takes the bonus' : ''}.`)}` : `<div class="ans">Nothing yet</div>${open ? 'If the clock stops now, it counts as blank.' : 'They typed nothing, so it counts as blank.'}`;
    const answer = v.step === 'call' ? HK.panel('Coming up', HK.secret(`<div class="q">${app.esc(v.q)}</div><div class="ans">${app.esc([v.a, ...v.accept].join(', or '))}</div>`) + HK.muted('The bonus shows when the question does.')) : `<div class="p">${open ? '' : `<div class="q">${app.esc(v.q)}</div>`}${HK.secret(`<div class="ans">${app.esc([v.a, ...v.accept].join(', or '))}</div>`)}</div>`;
    const stage = v.step === 'call' ? '' : HK.panel(who + ' typed', (shown ? typed.replace('Nothing yet', 'Nothing') : HK.secret(typed)) + (open ? `<div class="row" style="margin-top:10px">${HK.people([v.on.player], () => false, () => 'Type for ' + who)}${HK.muted('Nobody else can tell when they’ve typed. Don’t give it away.')}</div>` : ''));
    const said = (list, id) => (open ? '' : ': ' + ({ ...CAP, back: 'backs them', dont: 'doesn’t' }[list[id]] || 'nothing')); const row = (ids, list, hide) => (ids.length ? HK.people(ids, (id) => !!list[id], (p) => p.name + (hide ? '' : said(list, p.id))) : HK.muted('Nobody else is here.'));
    const people = v.step === 'call' ? '' : HK.panel(open ? 'Who has chosen' : 'Foes and friends', '<h3>Foes</h3>' + row(v.foeIds, v.guesses) + '<h3>Friends</h3>' + row(v.friendIds, v.backs, v.step === 'foes') + (open ? HK.muted('A name turns solid once they’re in. Tap a name to play for them.') : ''));
    const points = v.step === 'points' ? HK.panel('Points', HK.row(HK.chip(v.on.team), `<b class="${v.points < 0 ? 'neg' : 'pos'}">${app.signed(v.points)}</b>`, ...Object.entries(v.gains).map(([t, n]) => HK.chip(t) + `<b>${app.signed(n)}</b>`))) : '';
    return HK.say(v.say) + points + answer + stage + people;
  },
});
