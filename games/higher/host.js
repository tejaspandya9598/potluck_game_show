Host.game('higher', {
  html(v, app) {
    const quiet = v.step === 'vote' || v.step === 'choices'; const source = v.source ? `Source: ${v.source.replace(/^https?:\/\/(www\.)?([^/]+).*$/, '$2')}${v.checked ? ', checked ' + v.checked : ''}` : '';
    // The question stays covered as well until it is asked, or people could choose knowing it.
    const inner = `${v.step === 'ask' ? '' : `<div class="q">${app.esc(v.q)}</div>`}<div class="ans">${app.esc(v.valueText)}: ${v.dir}</div><div class="mut">${app.esc(source)}</div>`; const answer = `<div class="p">${v.step === 'result' ? inner : HK.secret(inner)}${quiet ? HK.muted('The question is under here too. Don’t read it out yet.') : ''}</div>`;
    const wait = v.waitFor.length ? HK.panel(v.step === 'vote' ? 'Choosing now' : 'Answering now', HK.people(v.waitFor, (id) => v.done.includes(id)) + HK.muted('A name turns solid once they’re in. Tap a name to play for them.')) : '';
    const word = (t) => (t.idle ? 'Playing along' : t.play ? 'Playing' : t.split ? 'Didn’t agree, sitting out' : 'Sitting out'); const marks = (t) => (v.step === 'result' && t.play ? t.up.map((x) => `<span class="${x.ok ? 'pos' : 'neg'}">${x.ok ? '✓' : '✗'} ${app.esc(app.player(x.id).name)}</span>`).join(' ') : '');
    const teams = v.step === 'vote' || v.step === 'ask' ? '' : HK.panel('Teams', v.teams.map((t) => `<div class="row" data-k="ht${t.id}" style="margin-bottom:8px">${HK.chip(t.id)}<b class="grow">${v.step === 'result' && t.play ? marks(t) : word(t)}</b><span>${v.step === 'result' ? `<b class="${t.delta > 0 ? 'pos' : t.delta < 0 ? 'neg' : ''}">${app.signed(t.delta)}</b>, now ${app.signed(t.total).replace('+', '')}` : app.signed(v.score[t.id]).replace('+', '') + ' in this game'}</span></div>`).join(''));
    const last = v.canLast ? HK.panel('One last question?', HK.row(HK.btn('Ask the last question', 'LAST', {}, 'gold lg')) + HK.muted('It’s for half of what each team has won here, up or down. For another normal round, use + on the round counter.')) : '';
    return HK.say(v.say) + last + answer + wait + teams;
  },
});
