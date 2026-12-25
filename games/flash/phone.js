Phone.game('flash', {
  html(v, app) {
    if (v.step === 'flash' && app.s.game.timer) app.s.game.timer.hidden = true;
    if (v.step === 'ready') return { body: Kit.pic('flash') + Kit.big(v.round > 1 ? `Round ${v.round}` : 'Ten numbers are coming') + Kit.say(v.round > 1 ? `Faster or not, it’s ${v.pace} seconds a number now.` : 'Add them up in your head. Watch for minus signs.'), foot: 'No talking, no calculators' };
    if (v.step === 'flash') return { body: `<div class="fleyes"><i></i><i></i></div>` + Kit.big('Look up!') + Kit.say('The numbers are on the big screen. You’ll type the total at the end.'), foot: 'Shh. Keep counting' };
    if (v.step === 'answer') return v.mine === null ? { body: Kit.head('What’s the total?') + Kit.number(`flash-${v.i}-${v.go}-${app.s.game.stage}`, 'ANSWER', { max: 3 }), foot: 'Within two still wins 25' } : { body: Kit.done('Locked in', 'Keep a straight face.', v.mine), foot: 'No talking yet' };
    if (v.away) return { body: Kit.big(`It was ${v.answer}`) + Kit.say('You’re marked as away, so this one didn’t count.'), foot: 'Tell the host when you’re back' };
    const off = v.mine === null ? null : Math.abs(v.mine - v.answer); const pts = (v.points > 0 ? '+' : '−') + Math.abs(v.points);
    return { body: Kit.result(v.points > 0, v.points === 50 ? 'Spot on!' : v.points > 0 ? 'So close!' : off === null ? 'No answer' : `${off} off`, v.points === 50 ? `It was ${v.answer}.` : v.mine === null ? `It was ${v.answer}.` : `It was ${v.answer}. You said ${v.mine}.`) + `<div class="mine flpts">${pts}</div>`, foot: 'Your team gets the average' };
  },
});
