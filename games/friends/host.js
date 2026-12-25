Host.game('friends', {
  html(v, app) {
    const who = app.player(v.on.player).name; const CAP = { right: 'right', wrong: 'wrong', blank: 'blank' }; const open = v.step === 'guess'; const shown = ['truth', 'points'].includes(v.step); const right = app.esc([v.a, ...v.accept].join(', or '));
    // Nothing here may show, even over the host's shoulder, whether the player has typed yet: that stays under the cover, and the buttons never change.
    const typed = v.locked ? `<div class="ans">“${app.esc(v.typed)}”</div><div>${app.esc(`${who} typed that. It counts as ${CAP[v.counts]}${v.counts === v.bonus ? ' and takes the bonus' : ''}.`)}</div>` : `<div class="ans">${open ? 'Nothing typed yet' : 'Nothing typed'}</div><div>${open ? 'If the clock stops now, it counts as blank.' : 'It counts as blank.'}</div>`;
    const card = v.step === 'call' ? HK.panel('Coming up', HK.secret(`<div class="q">${app.esc(v.q)}</div><div class="ans">${right}</div>`) + HK.muted('The bonus shows when the question does.')) : HK.panel(shown ? '' : `The answer, and what ${who} typed`, shown ? `<div class="q">${app.esc(v.q)}</div>${typed}<div>The answer is ${right}.</div>` : HK.secret(typed + `<div>The answer is ${right}.</div>`));
    const said = (list, id) => (open ? '' : ': ' + ({ ...CAP, back: 'backs them', dont: 'doesn’t' }[list[id]] || 'nothing')); const row = (ids, list, hide) => (ids.length ? HK.people(ids, (id) => !!list[id], (p) => p.name + (hide ? '' : said(list, p.id))) : HK.muted('Nobody else is here.'));
    const people = v.step === 'call' ? '' : HK.panel(open ? 'Who has chosen' : '', '<h3 style="margin-top:0">Foes</h3>' + row(v.foeIds, v.guesses) + '<h3>Friends</h3>' + row(v.friendIds, v.backs, v.step === 'foes') + (open ? HK.muted('A name turns solid once they’re in. Tap a name to play for them.') : ''));
    const help = open ? HK.panel('', `<div class="row">${HK.people([v.on.player], () => false, () => 'Type for ' + who)}<span class="mut grow">Only if their phone fails. Nobody else can tell when they’ve typed, so don’t give it away.</span></div>`) : '';
    const points = v.step === 'points' ? HK.panel('Points', HK.row(HK.chip(v.on.team), `<b class="${v.points < 0 ? 'neg' : 'pos'}">${app.signed(v.points)}</b>`, ...Object.entries(v.gains).map(([t, n]) => HK.chip(t) + `<b>${app.signed(n)}</b>`))) : '';
    return HK.say(v.say) + points + card + people + help;
  },
});
