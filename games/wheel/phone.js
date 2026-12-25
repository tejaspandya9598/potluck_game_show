(() => {
  'use strict';
  const CONS = [...'BCDFGHJKLMNPQRSTVWXYZ']; const VOWELS = [...'AEIOU'];
  const mini = (v) => `<div class="wb">${v.rows.map((r) => `<div>${[...r].map((c) => `<i class="${c === '_' ? 'h' : c === ' ' ? 'o' : ''}">${c === '_' || c === ' ' ? '' : esc(c)}</i>`).join('')}</div>`).join('')}</div>`; const head = (v) => `<p class="cat">${esc(v.category)}</p>` + mini(v);
  const keys = (list, v, on) => list.map((l) => Kit.button(l, 'LETTER', { letter: l }, { off: !on || v.called.includes(l) })).join('');
  function over(v, team) { // why the turn ended, for the team that had it
    const o = v.over; const big = { bust: 'BUST!', pass: 'PASS', miss: 'No ' + o.letter, wrong: 'Not it!', time: 'Out of time' }[o.why] || 'Turn over'; const sub = { bust: o.lost ? `Your ${o.lost} points in this puzzle are gone.` : 'Lucky you had nothing to lose.', miss: o.cost ? `And it cost ${o.cost}. ` : '' }[o.why] || '';
    const say = `${sub} Your turn is over.`.trim(); return { body: ['bust', 'miss', 'wrong'].includes(o.why) ? Kit.result(false, big, say) : Kit.big(big) + Kit.say(say), foot: v.pot ? `${team} keep ${v.pot} in this puzzle` : 'Watch the big screen' };
  }
  function solved(v, app) {
    const r = v.result; const who = r.team ? app.team(r.team).name + ' solved it' : 'Nobody solved it'; const phrase = `<div class="mine">${esc(v.answer)}</div>`;
    if (r.team === app.me.team) return { body: Kit.result(true, '+' + r.total, `${r.player === app.me.id ? 'You' : app.player(r.player).name} solved it: ${r.pot} plus ${v.bonus}.`) + phrase, foot: who };
    if (r.rival !== null) return { body: Kit.result(r.rival, r.rival ? '+' + v.rival : 'Not quite', r.rival ? 'Your secret answer was right.' : `Your team said “${v.mine.text}”. No harm done.`) + phrase, foot: who }; return { body: Kit.big(who) + phrase + Kit.say('Your team had no secret answer.'), foot: 'Type one next time. It’s worth ' + v.rival };
  }
  Phone.game('wheel', {
    html(v, app) {
      const T = app.s.game.timer; if (T && ['spin', 'over'].includes(v.sub)) T.hidden = true; const who = app.player(v.player).name; const team = app.team(v.team).name; if (v.step === 'solved') return solved(v, app);
      if (v.up) {
        if (v.sub === 'spin') return { body: Kit.pic('wheel') + Kit.big('Round it goes…') + Kit.say('Think of a letter!'), foot: 'Your letters come up when it stops' };
        if (v.sub === 'letter') return { body: `${mini(v)}<div class="worth">${v.value} each</div><div class="abc">${keys(CONS, v, true)}</div>`, foot: 'Pick a consonant. Be quick!' };
        if (v.sub === 'solve') return { body: Kit.big('Say it out loud!') + head(v) + Kit.say('The whole thing, word for word.'), foot: 'The host decides' }; if (v.sub === 'over') return over(v, team);
        if (v.sub === 'last') return { body: Kit.head('Know it? Last chance') + head(v) + `<div class="stack">${Kit.button('Solve', 'SOLVE', {}, { cls: 'big go' })}${Kit.button('Pass', 'PASS', {})}</div>`, foot: 'That’s all your picks' };
        const vowels = `<p class="small">${v.canBuy ? `Or buy a vowel for ${v.cost}. You have ${v.pot}.` : `A vowel costs ${v.cost}. You have ${v.pot} so far.`}</p><div class="vow">${keys(VOWELS, v, v.canBuy)}</div>`;
        return { body: (v.canSpin ? Kit.buzzer('SPIN', 'SPIN', 'live') : Kit.head('Only vowels are left') + mini(v)) + vowels + Kit.button('Solve', 'SOLVE', {}, { cls: 'go' }) + (v.canPass ? Kit.button('Pass', 'PASS', {}) : ''), foot: v.demo ? 'You’re up! One pick each in the demo' : ['You’re up! Three picks', 'Two picks left', 'One pick left'][v.picks] };
      }
      if (v.ours) { if (v.sub === 'over') return over(v, team); return { body: Kit.head(who + (v.sub === 'solve' ? ' is solving it' : ' is at the wheel')) + head(v) + Kit.say(v.sub === 'solve' ? 'Fingers crossed.' : 'Help them out. Whispering is fine.'), foot: 'Your team has ' + v.pot + ' in this puzzle' }; }
      if (v.mine) return { body: Kit.done('Your secret answer', (v.mine.by === app.me.id ? 'You' : app.player(v.mine.by).name) + ' locked it in. We’ll see at the end.', v.mine.text) + mini(v), foot: 'Worth ' + v.rival + ' if it’s right' };
      if (v.sub === 'solve') return { body: Kit.big('Hands off!') + Kit.say(who + ' is solving it.') + mini(v), foot: 'You can type again if they’re wrong' }; if (v.full) return { body: Kit.big('It’s all there') + mini(v) + Kit.say(team + ' only have to say it.'), foot: 'Too late for a secret answer' };
      return { body: head(v) + Kit.head('Your secret answer') + Kit.text(`wheel-${app.s.game.at}-${v.round}-${app.me.id}`, 'GUESS', { hint: 'Know it? Type it all', max: 60, button: 'Lock it in' }), foot: 'One try per team, worth ' + v.rival };
    },
  });
})();
