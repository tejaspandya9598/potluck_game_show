(() => {
  // A bounce of the finger must not judge the next question too, and a tap on its way when the bell rings must not decide the bell.
  let deaf = 0; let bell = false; document.addEventListener('click', (e) => { if (!e.target.closest('.hbk-tap .b')) return; const now = performance.now(); if (now < deaf) { e.stopImmediatePropagation(); e.preventDefault(); } else deaf = now + 350; }, true);
  const big = (label, sub, a, p, cls) => `<button class="b ${cls}" data-k="${a}" ${HK.act(a, p)}>${label}<small>${sub}</small></button>`; const num = (n) => n.toLocaleString('en-US');
  Host.game('bank', {
    html(v, app) {
      if (v.step === 'bell' && !bell) deaf = performance.now() + 750; bell = v.step === 'bell';
      if (v.step === 'ready') return HK.say(v.say) + HK.panel('The order', HK.people(v.line, (id) => id === v.up));
      if (v.step === 'guess') return HK.say(v.say) + HK.panel('Whose guess is in?', v.rivals.map((id) => `<div class="hbk-team">${HK.chip(id)}${HK.people(app.team(id).players.map((p) => p.id), () => v.locked.includes(id))}</div>`).join('') + HK.muted(v.locked.length === v.rivals.length ? 'Every guess is in. Start when you’re ready to read.' : 'One guess for each team. If you start without one, that team can’t win the 25.'));
      if (v.step === 'total') return HK.say(v.say) + (v.rows.length ? HK.panel('The guesses', v.rows.map((r) => `<div class="hbk-team">${HK.chip(r.team)}<b>${r.guess === null ? 'No guess' : num(r.guess)}</b><span class="mut">${r.off === null ? '' : r.off === 0 ? 'spot on' : num(r.off) + ' off'}</span>${r.won ? '<b class="pos">+25</b>' : ''}</div>`).join('')) : '') + HK.panel('', HK.muted('Made a mistake? Undo takes back one tap at a time.'));
      // While the clock runs, and at the bell, everything keeps its place: question on top, three big buttons at the bottom.
      const p = { i: v.i };
      return `<div class="hbk ${v.step}"><div class="p hbk-q"><div class="hbk-who"><span class="chip t-${app.player(v.up).t.color}">${app.esc(v.name)}</span><span class="mut">Question ${v.number}</span></div><div class="q">${app.esc(v.q)}</div>${HK.secret(`<div class="ans">${app.esc(v.a)}</div>`)}</div>
        <div class="hbk-mid">${bell ? `<div class="hbk-say"><b>Time’s up!</b> Was the right answer finished before the bell?</div>` : `<div class="hbk-n"><b>${num(v.worth)}</b><span>on the ladder</span></div><div class="hbk-n safe"><b>${num(v.bank)}</b><span>banked</span></div><button class="b line" ${v.rung ? HK.act('BANK') : 'disabled'}>Bank for them</button><button class="b line" ${HK.act('END')}>End this turn</button>`}</div>
        <div class="hbk-tap ${bell ? 'two' : ''}">${bell ? big('In time', 'Bank ' + num(v.after), 'GIVE', {}, 'good') + big('Too late', v.worth ? num(v.worth) + ' is lost' : 'Nothing to lose', 'NEXT', {}, 'red') : big('Right', 'Climbs to ' + num(v.after), 'RIGHT', p, 'good') + big('Wrong', v.worth ? 'Loses ' + num(v.worth) : 'Nothing to lose', 'WRONG', p, 'red') + big('Pass', v.worth ? 'Loses ' + num(v.worth) : 'Nothing to lose', 'PASS', p, 'gold')}</div></div>`;
    },
  });
})();
