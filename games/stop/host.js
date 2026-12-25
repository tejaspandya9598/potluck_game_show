Host.game('stop', {
  html(v, app, game) {
    const T = game.timer; const held = T && T.paused; const secs = (cs) => (cs === null ? 'Never stopped' : (cs / 100).toFixed(2)); const counting = v.step === 'count';
    // The clock box would show how long is left. It comes back only when the clock is paused, so there is a way to carry on.
    const hush = (counting || v.step === 'reveal') ? `<i class="${held ? 'hst-held' : 'hst-hush'}"></i>` : '';
    const again = HK.panel(held ? 'The clock is paused' : 'Did something go wrong?', HK.row(HK.btn('Start this count again', 'AGAIN', {}, held ? 'good lg' : 'line'), HK.muted(held ? 'Nobody can keep counting through a pause, so this is the fair way on.' : 'Same target, and everyone gets a new go.')));
    if (v.step === 'target') return HK.say(v.say) + HK.panel('The target', `<div class="hst-t">${v.target} seconds</div>${HK.muted('It’s on the big screen and every phone. You play your part afterwards: you’re the noise.')}`);
    if (counting) return hush + HK.say(v.say) + (held ? again : '') + (v.sub === 'open' ? '' : HK.panel('Who has stopped (just for you)', HK.secret(HK.people(v.players, (id) => v.stopped.includes(id))) + HK.muted('Don’t give it away. Is someone’s phone dead? Tap their name to stop for them.'))) + (held ? '' : again);
    if (v.step === 'closed') return HK.say(v.say) + again;
    if (v.step === 'reveal') return hush + HK.say(v.say);
    return HK.say(v.say) + HK.panel(`Target: ${v.target} seconds`, `<div class="hst-r">${v.rows.map((r) => `<div><span class="chip t-${app.player(r.id).t.color}">${app.esc(app.player(r.id).name)}</span><b>${secs(r.cs)}</b><span>${r.off === null ? '' : r.off === 0 ? 'bang on' : (r.off / 100).toFixed(2) + (r.cs < v.target * 100 ? ' early' : ' late')}</span><em class="${r.points < 0 ? 'neg' : r.points > 0 ? 'pos' : ''}">${app.signed(r.points)}</em></div>`).join('')}</div>`);
  },
});
