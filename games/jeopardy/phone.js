Phone.game('jeopardy', {
  html(v, app) {
    if (v.step === 'board') return v.pick ? { body: Kit.head('Your team picks') + `<div class="jpick">${v.board.map((c, i) => `<h3>${app.esc(c.name)}</h3><div class="jr">${c.cells.map((x, r) => Kit.button(String(x.value), 'PICK', { c: i, r }, { off: x.used })).join('')}</div>`).join('')}</div>`, foot: 'Agree with your team, then tap' } : { body: Kit.big(app.team(v.picker).name + ' pick') + Kit.say('Get your thumb ready.'), foot: 'First to buzz answers out loud' };
    if (v.step === 'answer') return v.result === null ? Kit.look() : Kit.result(v.result, v.result ? 'Right!' : 'Not this time');
    if (v.result === false) return Kit.result(false, 'Not this time', 'Another team can try.'); if (v.mine) return { body: Kit.buzzer('BUZZED', 'X', 'on'), foot: 'Wait for the host to call your team' }; if (v.team) return { body: Kit.big('Your team buzzed') + Kit.say('Help them out.'), foot: 'Wait for the host to call you' };
    if (v.resting) return Kit.rest('Whisper the answer to your team.'); return v.full ? { body: Kit.buzzer('BUZZ', 'X', 'dead'), foot: 'Two teams beat you to it' } : { body: Kit.buzzer('BUZZ', 'BUZZ', 'live'), foot: 'For ' + v.value + ' points' };
  },
});
