(() => {
  const list = (names) => (names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
  const WORD = { higher: 'Higher', lower: 'Lower' };
  const arrow = (way, mine) => `<svg viewBox="0 0 320 150" preserveAspectRatio="none"><path d="${way === 'higher' ? 'M160 0L320 58H262V150H58V58H0Z' : 'M160 150L320 92H262V0H58V92H0Z'}"/></svg><b>${WORD[way]}</b>`;
  const tile = (way, mine) => `<button class="hpa ${way} ${mine === way ? 'on' : ''}" data-k="g-${way}" ${mine === way ? '' : Kit.act('GUESS', { value: way })}>${arrow(way)}</button>`;
  const stamp = (text, go) => `<div class="hps ${go ? 'go' : ''}" data-k="st"><b>${text}</b></div>`;
  Phone.game('higher', {
    html(v, app) {
      const topic = `<div class="hpt"><small>The topic</small><b>${app.esc(v.topic)}</b></div>`; const pair = v.mates.length === 2; const mates = list(v.mates.map((id) => app.player(id).name)); const amount = v.last ? v.stake : v.worth;
      if (v.step === 'vote') {
        if (v.idle) return { body: topic + Kit.big('Nothing to risk') + Kit.say('Your team has no winnings in this game, so just guess along for fun.'), foot: 'The question comes next' };
        if (!v.up) return { body: topic + Kit.big('You rest this time') + Kit.say(mates + (v.mates.length === 1 ? ' is' : ' are') + ' choosing. You can still guess for fun.'), foot: 'No talking, no hints' };
        return { body: topic + Kit.head(v.last ? `Risk ${amount} of your ${v.score}?` : `Play for ${amount} points?`) + Kit.choices([{ label: 'Play', value: 'play', sub: `${pair ? 'Both right' : 'More right'}: +${amount}. ${pair ? 'Both wrong' : 'More wrong'}: −${amount}.` }, { label: 'Sit out', value: 'sit', sub: v.last ? `Keep all ${v.score}` : 'Win nothing, lose nothing' }], 'VOTE', { chosen: v.mine }), foot: v.mine ? 'Locked in. You can still change it.' : pair ? 'You only play if you both pick Play' : v.mates.length === 1 ? 'You choose for your team' : 'You only play if most of you pick Play' };
      }
      if (v.step === 'choices') return { body: topic + stamp(v.idle ? 'Just for fun' : v.plays ? 'You’re playing!' : 'Sitting out', v.plays) + Kit.say(v.idle ? 'Nothing to win, nothing to lose.' : v.plays ? (v.up ? 'The question comes next.' : mates + (v.mates.length === 1 ? ' answers' : ' answer') + ' this one. You can guess for fun.') : v.split ? 'You didn’t agree, so your team sits out and loses nothing.' : 'Your team loses nothing. You can still guess for fun.'), foot: 'Watch the big screen' };
      if (v.step === 'ask') return { body: (v.counts ? '' : '<div class="hpf">Just for fun. It doesn’t count.</div>') + `<p class="hpq">${app.esc(v.q)}</p><div class="hpg">${tile('higher', v.mine)}${tile('lower', v.mine)}</div>`, foot: v.mine ? 'Locked in. You can still change it.' : v.counts ? 'No answer counts as wrong' : 'Go on, have a guess' };
      if (v.step === 'truth') return { body: (v.mine ? Kit.head('You said') + `<div class="hpa solo on ${v.mine}">${arrow(v.mine)}</div>` : Kit.big(v.counts ? 'You didn’t answer' : 'No guess from you')) + Kit.say('Watch the big screen!'), foot: v.counts ? 'Fingers crossed' : 'Just for fun' };
      const n = v.delta; const points = v.how ? `<div class="hpw ${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'}</div>` : '';
      const why = v.how ? (pair ? { win: 'You were both right.', tie: v.last ? 'One right, one wrong. You keep your points.' : 'One right, one wrong costs a quarter.', lose: v.last ? 'You were both wrong. That costs half.' : 'You were both wrong.' } : { win: 'More of you were right than wrong.', tie: v.last ? 'As many right as wrong. You keep your points.' : 'As many right as wrong costs a quarter.', lose: 'More of you were wrong than right.' })[v.how] : v.idle ? 'Your team was playing along.' : 'Your team sat out, so nothing changes.';
      const said = v.mine ? Kit.result(v.ok, v.ok ? 'You were right!' : 'Not this time') : Kit.big(v.counts ? 'You didn’t answer' : v.plays ? 'You rested' : 'No guess from you'); const whose = v.how && !v.up ? `${mates} played for your team.` : v.how && !v.mine ? why + ' No answer counts as wrong.' : why;
      return { body: said + points + Kit.say(whose), foot: `Your team has ${v.score < 0 ? '−' + -v.score : v.score} in this game` };
    },
  });
})();
