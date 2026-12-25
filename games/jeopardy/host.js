Host.game('jeopardy', {
  html(v, app) {
    if (v.step === 'board') return HK.say(v.say) + HK.panel('Tap the question they pick', `<div class="hjb" style="--n:${v.board.length}">${v.board.map((c, i) => `<div><h3>${app.esc(c.name)}</h3>${c.cells.map((x, r) => `<button class="b line" style="width:100%;margin-bottom:7px" ${x.used ? 'disabled' : HK.act('PICK', { c: i, r })}>${x.value}</button>`).join('')}</div>`).join('')}</div>${HK.muted('The team can also tap it on their phones. One question is a hidden Double.')}`) + HK.panel('Whose turn is it?', HK.row(...app.teams.map((t) => HK.btn(t.name, 'PICKER', { team: t.id }, t.id === v.team ? 'team t-' + t.color : 'line')), HK.btn('End the game here', 'END', {}, 'line')));
    return HK.say(v.say) + HK.answer(v.q, v.a, v.note) + (v.step === 'clue' ? HK.panel(v.late ? 'Time’s up. You decide.' : 'Was it right?', HK.row(HK.btn('Right +' + v.value, 'RIGHT', {}, 'good lg'), HK.btn('Wrong −' + v.half, 'WRONG', {}, 'red lg'))) : '');
  },
});
