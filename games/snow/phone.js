(() => {
  const letter = (k) => 'ABCDEFGHI'[k]; const esc = window.esc; const wrap = (html, foot) => ({ body: `<div class="sjb">${html}</div>`, foot });
  const fact = (v, cls = '', inner = '<i>?</i>') => { const [a, b = ''] = esc(v.text).split(/_{2,}/); const m = /^[^\s\w]*/.exec(b)[0]; return `<div class="sjf ${cls}"><small>Strange but true</small><p>${a}<span>${inner}${m}</span>${b.slice(m.length)}</p></div>`; };
  const worth = (v) => (v.demo ? 'Practice: nothing counts' : v.mult === 3 ? 'The last one: triple points!' : v.mult === 2 ? 'Double points' : `Question ${v.round} of ${v.rounds}`);
  const and = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  // Something that shows only once the big screen has got there, so no phone gives the ending away.
  const after = (secs, first, then) => `<div class="sjlate" style="--d:${secs}s"><div>${first}</div><div>${then}</div></div>`;
  // The answers, with the letters of the big screen. Your own team's are there, but can't be tapped, and say why.
  const answers = (v, act, on, mark) => `<div class="sja ${v.opts.length > 6 ? 'two' : ''}">${v.opts.map((o) => { const lit = on(o); return `<button class="btn ${lit ? 'on' : ''} ${o.own ? 'own' : ''}" data-k="${act}${o.k}" ${o.own ? 'disabled' : Kit.act(act, { value: o.k })}><b>${letter(o.k)}</b><span>${esc(o.text)}${o.own ? '<small>Your team’s fake</small>' : mark(o)}</span></button>`; }).join('')}</div>`;

  Phone.game('snow', {
    html(v, app) {
      if (v.step === 'write') {
        if (!v.writes) return wrap(fact(v) + Kit.head('You’re resting this one') + Kit.say(`${and(v.pens.map((id) => app.player(id).name))} ${v.pens.length === 1 ? 'is' : 'are'} writing for your team. You vote next.`), 'No hints. This game is silent!');
        const id = `snow-${v.demo ? 'demo' : 'play'}-${v.round}`; const lent = v.offer && Kit.small('That’s one of ours, so it earns half. Change it to make it yours.');
        const box = (button) => Kit.text(id, 'WRITE', { hint: 'Your fake answer', max: 40, button });
        if (v.mine) return wrap(`<div class="sjsent"><div class="tick">${window.Mark(true)}</div><h2>Sent!</h2></div><div class="mine">${esc(v.mine)}</div>${Kit.small(v.lent ? 'It’s one of ours, so it earns half.' : 'Thought of a better one? There’s still time.')}${box('Change it')}`, 'Now keep a straight face');
        return wrap(fact(v) + Kit.head('Your fake') + box('Send it') + (v.offer ? lent : Kit.button('Lie for me', 'LEND', {}, { sub: 'We write it, you earn half' })), worth(v));
      }
      if (v.step === 'check') return wrap(Kit.pic('snow') + (v.mine ? Kit.big('Going to press') + `<div class="mine">${esc(v.mine)}</div>` + Kit.say('Try to look innocent.') : v.writes ? Kit.big('Out of time') + Kit.say('No fake from you this time. You can still find the truth.') : Kit.big('Going to press') + Kit.say('The answers are on their way.')), 'You vote next');
      if (v.step === 'vote') {
        const cut = v.cut ? Kit.small('The host left your fake out.') : '';
        if (v.pick === null) return wrap(fact(v, 'slim') + Kit.head('Which one is true?') + cut + answers(v, 'VOTE', () => false, () => ''), 'You get one vote');
        return wrap(Kit.head('Did any make you laugh?') + Kit.say(`You voted for ${letter(v.pick)}. Now like the funny ones.`) + answers(v, 'LIKE', (o) => v.likes.includes(o.k), (o) => (v.likes.includes(o.k) ? '<small>Ha! Liked</small>' : o.k === v.pick ? '<small>Your vote</small>' : '')), 'The funniest fake of the night wins 25');
      }
      if (v.step === 'in') return wrap(Kit.pic('snow') + Kit.big('The votes are in') + Kit.say(v.voted ? 'Did you find the truth, or swallow a lie?' : 'You didn’t vote this time.'), 'Watch the big screen');
      if (v.step === 'lie') {
        if (v.fell) return wrap(Kit.result(false, 'You fell for it!') + `<div class="mine">${esc(v.fell)}</div>` + after(4, Kit.say('Whose lie was it?'), Kit.say('Now you know who to blame.')), 'Watch the big screen');
        if (v.wrote) return wrap(after(4, Kit.big('Act natural') + `<div class="mine">${esc(v.wrote.text)}</div>`, Kit.result(true, v.wrote.caught === 1 ? 'You fooled somebody!' : `You fooled ${v.wrote.caught}!`, 'Take a bow.')), 'Watch the big screen');
        return wrap(Kit.big('Not you!') + Kit.say(v.many === 1 ? 'Somebody believed that one.' : v.many + ' people believed that.') + after(4, Kit.say('But who wrote it?'), Kit.say('Never trust them again.')), 'Watch the big screen');
      }
      if (v.step === 'truth') return wrap(after(3.4, Kit.big('And the truth is…') + '<div class="sjdots"><i></i><i></i><i></i></div>', (v.voted ? Kit.result(v.ok, v.ok ? 'You found it!' : 'You were had') : Kit.big('You didn’t vote')) + `<div class="mine">${esc(v.answer)}</div>` + Kit.small('That’s the real answer.')), 'Watch the big screen');
      if (v.step === 'points') return wrap(`<div class="sjpt">${v.points > 0 ? '+' + v.points : '0'}</div>` + Kit.head(v.points > 0 ? 'for your team' : 'Nothing this time') + Kit.say(`${v.found === 0 ? 'None' : v.found === v.size ? (v.size === 2 ? 'Both' : 'All') : v.found} of you found the truth.`) + Kit.say(!v.fooled ? 'Your team fooled nobody.' : `Your team fooled ${v.fooled} of ${v.rivals} rivals.${v.half ? ' Our lies count half.' : ''}`), v.demo ? 'Practice: nothing counts' : v.mult > 1 ? (v.mult === 3 ? 'Triple points' : 'Double points') + ', already added' : `Question ${v.round} of ${v.rounds}`);
      return wrap(after(2.4, Kit.pic('snow') + Kit.big('Who made you laugh most?'), v.me ? Kit.result(true, 'It’s yours!', `The funniest fake of the night. +${v.worth} for your team.`) : v.won ? Kit.result(true, 'Your team won it!', `The funniest fake of the night. +${v.worth}`) : Kit.pic('snow') + Kit.big('Give them a hand') + Kit.say('It’s all on the big screen.')), 'That was Snow Job');
    },
    // “Lie for me” types its lie into the box, as in the explainer, so it can be sent as it is or changed.
    after(el, v, before) {
      if (v.step !== 'write' || !v.offer || !before || before.step !== 'write' || before.i !== v.i || before.offer) return; const box = el.querySelector('[data-draft]'); if (!box) return; box.value = v.offer; box.dispatchEvent(new Event('input', { bubbles: true }));
    },
  });
})();
