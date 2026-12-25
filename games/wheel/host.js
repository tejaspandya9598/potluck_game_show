Host.game('wheel', {
  html(v, app) {
    const letters = [...'BCDFGHJKLMNPQRSTVWXYZAEIOU']; const vowel = (l) => 'AEIOU'.includes(l); const open = (l) => !v.called.includes(l) && (vowel(l) ? v.canBuy : v.sub === 'letter'); const done = v.step === 'solved'; const off = (label, cls) => `<button class="b ${cls}" disabled>${label}</button>`;
    const verdict = (x) => `<b class="${x.right ? 'pos' : 'neg'}">${x.right ? 'Right, +' + v.rival : 'Wrong'}</b>`; const row = (x) => `<div class="whg" data-k="g${x.team}">${HK.chip(x.team)}<b class="grow">${app.esc(x.text)}</b>${verdict(x)}</div>`;
    const guesses = v.guesses.length ? HK.panel('Secret answers', done ? v.guesses.filter((x) => x.team !== v.result.team).map(row).join('') || HK.muted('Only from the team that solved it, so it doesn’t count.') : HK.row(...v.guesses.map((x) => HK.chip(x.team)), HK.muted('locked in')) + HK.secret(v.guesses.map(row).join(''))) : '';
    if (done) return HK.say(v.say) + HK.panel('', `<div class="q">${app.esc(v.category)}</div><div class="ans">${app.esc(v.answer)}</div>`) + guesses;
    const solving = v.sub === 'solve' ? HK.panel(v.late ? 'Time’s up. You decide.' : 'Did they say it word for word?', HK.row(HK.btn('Right', 'RIGHT', {}, 'good lg'), HK.btn('Wrong', 'WRONG', {}, 'red lg'), HK.btn('Not solving after all', 'UNSOLVE', {}, 'line'))) : '';
    const keys = v.sub === 'solve' ? '' : HK.panel('Tap for ' + app.player(v.player).name + ' if their phone won’t', HK.row(v.canSpin ? HK.btn('Spin', 'SPIN', {}, 'gold') : off('Spin', 'gold'), ['turn', 'last'].includes(v.sub) ? HK.btn('Solve', 'SOLVE', {}, 'good') : off('Solve', 'good'), ['spin', 'over'].includes(v.sub) ? off('End the turn', 'line') : HK.btn('End the turn', 'PASS', {}, 'line'), HK.btn('Give up: show the answer', 'REVEAL', {}, 'line')) + `<div class="hwh">${letters.map((l) => `<button class="b ${vowel(l) ? 'gold' : 'line'}" data-k="l${l}" ${open(l) ? HK.act('LETTER', { letter: l }) : 'disabled'}>${l}</button>`).join('')}</div>`);
    return HK.say(v.say) + HK.answer(v.category, v.answer) + solving + keys + guesses;
  },
});
