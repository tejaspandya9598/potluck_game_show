Phone.game('price', {
  html(v, app) {
    const T = app.s.game.timer; if (T && ['prices', 'tag'].includes(v.step)) T.hidden = true;
    if (v.step === 'twist') return { body: Kit.big('Don’t go over!') + Kit.say(`From now on, the closest price without going over wins ${v.pays}. One cent too much can’t win.`), foot: v.left === 1 ? 'One item to go' : v.left + ' items to go' };
    const who = v.mine ? 'You' : app.player(v.who).name; const what = (more = '') => `<div class="pr-tag"><h2>${app.esc(v.name)}</h2>${more}<div class="pr-rule ${v.rule}">${v.rule === 'under' ? 'Don’t go over! ' : ''}Closest wins ${v.pays}, farthest loses ${v.far}</div></div>`;
    if (v.step === 'item') {
      if (v.lock) return { body: Kit.done('Price locked', who + ' locked it for the team.', v.lock), foot: 'Waiting for the other teams' };
      if (v.mine) return { body: what() + Kit.number(`price-${app.s.game.at}-${v.i}`, 'LOCK', { before: '$', dot: true, max: 7, button: 'Lock it in' }), foot: 'You type for your team. Agree first!' };
      return { body: Kit.pic('price') + Kit.big(who + ' types this one') + what(`<p>${app.esc(v.detail)}</p>`) + Kit.say('Whisper what you’d pay for it.'), foot: 'Next item, it’s someone else’s turn' };
    }
    if (v.step === 'prices') return v.lock ? { body: Kit.done('Here it comes', 'Your team’s price.', v.lock), foot: 'Watch the tag' } : { body: Kit.big('No price locked') + Kit.say('That counts as the farthest.'), foot: 'Watch the tag' };
    if (v.step === 'tag') return { body: Kit.head('It really costs') + `<div class="pr-big">${app.esc(v.real)}</div>` + (v.lock ? Kit.say('Your team said ' + v.lock + '.') : ''), foot: 'Who was closest?' };
    const sub = v.lock ? `You said ${v.lock}. ${v.off}.` : 'No price counts as the farthest.'; const foot = 'It costs ' + v.real;
    if (v.won) return { body: Kit.result(true, '+' + v.points, sub), foot }; if (v.lost) return { body: Kit.result(false, '−' + -v.points, (v.lock ? 'Farthest! ' : '') + sub), foot };
    return { body: Kit.big(v.over ? 'Over, so you can’t win' : 'Not the closest') + Kit.say(sub) + Kit.small('Nothing won, nothing lost.'), foot };
  },
});
