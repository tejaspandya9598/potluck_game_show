Phone.game('bank', {
  html(v, app) {
    const t = app.team(v.team); const name = (id) => app.player(id).name; const theirs = v.team ? t.name : 'They'; const n = (x) => x.toLocaleString('en-US');
    const purse = `<div class="bkp"><div><b>${n(v.worth)}</b><span>on the ladder</span></div><div class="safe"><b>${n(v.bank)}</b><span>banked</span></div></div>`;
    if (v.step === 'guess' || v.step === 'ready') {
      if (v.ours) return { body: Kit.big(v.me ? 'You answer first' : v.seat < 0 ? 'Your team is up' : v.seat === 1 ? 'You answer second' : `You’re number ${v.seat + 1}`) + Kit.say('Right answers in a row climb the ladder. Tap Bank before your question to keep the points.') + Kit.buzzer('BANK', 'BANK', 'dead'), foot: 'Answer alone. No help!' };
      if (v.step === 'ready') return { body: Kit.pic('bank') + Kit.big('Watch this one') + Kit.say('One player from each team tries it. Your turn comes in the real game.'), foot: 'Demo: nothing counts' };
      if (v.mine !== null) return { body: Kit.done('Locked in', `${v.by === app.me.id ? 'You' : name(v.by)} guessed for your team.`, n(v.mine)), foot: `${theirs} start soon` };
      return { body: Kit.head(`How much will ${t.name} bank?`) + Kit.number(`bank-${v.round}-${v.turn}-${v.i}`, 'GUESS', { max: 4 }), foot: v.within ? `Get within ${v.within} to win 25` : 'One guess per team. Closest wins 25' };
    }
    if (v.step === 'quiz' && v.me) {
      const kept = v.just && v.just.kind === 'bank' && !v.rung;
      return { body: `<div class="bkup">${Kit.big(kept ? `${n(v.just.amount)} is safe!` : v.rung ? 'Bank it?' : 'You’re up!')}${purse}${Kit.buzzer('BANK', 'BANK', v.rung ? 'live' : 'dead')}</div>`, foot: kept ? 'Now answer out loud' : v.rung ? `Bank ${n(v.worth)}, or answer and climb` : 'Answer out loud' };
    }
    if (v.step === 'quiz') {
      const j = v.just && v.just.kind !== 'bank' ? v.just : null; const mine = v.mine === null ? '' : `<div class="mine">Your team guessed ${n(v.mine)}</div>`;
      if (v.ours) return { body: (j ? `<div class="tick ${j.kind === 'right' ? '' : 'no'}">${Mark(j.kind === 'right')}</div>` : '') + Kit.big(name(v.up) + ' is up') + Kit.say(v.seat === 1 ? 'You’re next. Decide now: bank or climb?' : v.seat < 0 ? 'Cheer for them.' : 'Your turn is coming.') + purse, foot: 'No helping, or it counts as wrong' };
      return { body: Kit.big(name(v.up) + ' is up') + purse + mine, foot: 'No helping, no hinting' };
    }
    if (v.step === 'bell') return { body: Kit.big('Time’s up!') + Kit.say(v.rung ? `${n(v.worth)} was still on the ladder. Did the last answer beat the bell?` : 'Did the last answer beat the bell?'), foot: `${app.s.hostName} decides` };
    if (v.ours) return { body: Kit.result(v.bank > 0, v.bank ? `${n(v.bank)} banked!` : 'Nothing banked', v.lost ? `${n(v.lost)} more went with the bell.` : v.bank ? 'Safe and sound in the pig.' : 'The pig goes hungry.'), foot: v.team ? 'Bank or Bust' : 'Demo: nothing counts' };
    if (v.mine === null) return { body: Kit.big(v.team ? `${theirs} banked ${n(v.bank)}` : 'Your turn in the real game') + Kit.say(v.team ? 'Your team didn’t guess this time.' : `They banked ${n(v.bank)} in the demo.`), foot: 'Bank or Bust' };
    return { body: Kit.result(v.won, v.won ? (v.within ? 'Close enough! +25' : 'Closest! +25') : v.within ? 'Not close enough' : 'Not the closest', `You said ${n(v.mine)}. They banked ${n(v.bank)}.`), foot: v.off === 0 ? 'Spot on' : `${n(v.off)} off` };
  },
});
