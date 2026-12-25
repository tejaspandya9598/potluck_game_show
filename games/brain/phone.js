(() => {
  let now = null; let sent = null;
  // Whatever is typed when the time runs out is sent, so nobody loses an answer for not pressing the button.
  setInterval(() => {
    const v = now; const app = window.Phone.app; if (!v || !app.s || !app.s.game || app.s.game.id !== 'brain') return; const T = app.s.game.timer; if (v.step !== 'type' || v.mine !== null || !T || T.paused || T.endsAt - window.Net.now() > 60) return;
    const key = app.s.game.at + '-' + v.i; const box = document.querySelector('.body.g-brain [data-draft]'); if (sent === key || !box || !box.value.trim()) return; sent = key; window.Phone.send('ANSWER', { value: box.value.trim() });
  }, 60);
  Phone.game('brain', {
    html(v, app) {
      now = v; if (v.step === 'reveal' && app.s.game.timer) app.s.game.timer.hidden = true; const names = (ids) => { const n = ids.map((id) => app.player(id).name); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n.at(-1); };
      if (v.step === 'type' && v.mine === null) return { body: Kit.head(v.prompt) + Kit.text(`brain-${app.s.game.at}-${v.i}`, 'ANSWER', { hint: 'Think like ' + (v.mates.length === 1 ? names(v.mates) : 'your team'), max: 30 }) + (v.used.length ? `<div class="bused"><small>Used up. These won’t count again:</small>${v.used.slice(-6).map((u) => `<s>${app.esc(u)}</s>`).join('')}</div>` : ''), foot: v.mates.length ? `Match ${names(v.mates)}. No talking!` : 'No talking!' };
      const mine = v.mine === null ? '' : `<div class="mine">${app.esc(v.mine)}</div>`;
      if (v.step === 'type') return { body: Kit.done('Locked in', v.left === 1 ? 'Waiting for one more person.' : `Waiting for ${v.left} more.`, v.mine), foot: 'Poker face. No talking!' };
      if (v.step === 'check') return { body: Kit.pic('brain') + (mine ? Kit.big('Did you match?') + mine + Kit.say('The host is checking the answers.') : Kit.big('Out of time') + Kit.say('You didn’t type anything, so you can’t match this time.')), foot: 'Keep it to yourself for now' };
      if (v.step === 'reveal') return { body: Kit.look() + mine, foot: v.prompt };
      const sign = (v.points > 0 ? '+' : v.points < 0 ? '−' : '') + Math.abs(v.points); const said = { match: ['Same brain!', 'You matched ' + names(v.twins) + '.'], alone: ['Just you', v.points > 0 ? 'But your teammates matched each other.' : 'Nobody on your team wrote that.'], used: ['Used already', 'Your team has scored with that before.'], struck: ['Nice try', 'The host struck that one out.'], none: ['No answer', 'Type anything next time. You might get lucky.'] }[v.kind];
      return { body: Kit.result(v.kind === 'match', said[0]) + mine + Kit.say(said[1]) + `<div class="bpts ${v.points > 0 ? 'up' : v.points < 0 ? 'down' : ''}">${sign}</div>`, foot: 'Points for your team' };
    },
  });
})();
