(() => {
  // Same pictures as the big screen: a mask, a shield, a magnifier and a party hat.
  const ROLE = {
    thief: ['a thief', '<path d="M4 34Q28 20 50 31Q72 20 96 34L93 56Q76 76 57 62L50 57L43 62Q24 76 7 56Z" fill="#26303a"/><path d="M18 44Q30 34 41 47Q30 56 18 44ZM82 44Q70 34 59 47Q70 56 82 44Z" fill="#f5f6f3"/><circle cx="31" cy="45" r="4" fill="#26303a"/><circle cx="71" cy="45" r="4" fill="#26303a"/>', 'Knock one out each night. Don’t get caught.'],
    bodyguard: ['the bodyguard', '<path d="M50 6L90 18V48Q88 78 50 95Q12 78 10 48V18Z" fill="#2f5f8a"/><path d="M50 17L80 26V48Q78 71 50 84Z" fill="#5b8fb8"/><path d="M50 28L56 42L71 43L59 52L63 67L50 59L37 67L41 52L29 43L44 42Z" fill="#f2b843"/>', 'Protect one person a night, never the same one twice running.'],
    inspector: ['the inspector', '<path d="M62 60L92 88L84 96L54 68Z" fill="#7a4b2c"/><circle cx="41" cy="41" r="35" fill="#26303a"/><circle cx="41" cy="41" r="26" fill="#d5e7ea"/><path d="M20 41Q41 20 62 41Q41 60 20 41Z" fill="#f5f6f3"/><circle cx="41" cy="41" r="9" fill="#2f7a78"/>', 'Check one person a night. The answer is on this card in the morning.'],
    guest: ['a guest', '<path d="M50 10L84 88H16Z" fill="#c5452f"/><path d="M41 31L63 41L67 50L36 42ZM31 54L74 68L78 77L26 65Z" fill="#f2cd86"/><circle cx="50" cy="12" r="10" fill="#e2a03b"/><path d="M12 84H88V93H12Z" fill="#c9d7de"/>', 'Find the thieves and vote them out.'],
  };
  const icon = (r) => `<svg viewBox="0 0 100 100">${ROLE[r][1]}</svg>`; const name = (app, id) => app.player(id).name; const list = (n) => (n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n.at(-1));
  function note(n, v, app) {
    const who = n.who ? name(app, n.who) : '';
    return { thief: { none: 'you never picked anyone', first: `you picked ${who}, but night 1 is safe`, saved: `the bodyguard saved ${who}`, out: `you knocked out ${who}` }[n.end], bodyguard: who ? (n.end === 'saved' ? `you saved ${who}!` : `you guarded ${who}, all quiet`) : 'you guarded nobody', inspector: who ? (n.caught ? `${who} is a thief!` : `${who} is not a thief`) : 'you checked nobody', guest: who ? `you suspected ${who}` : 'you suspected nobody' }[v.role];
  }
  // Nothing shows until a thumb is held on the card, and it hides the moment the thumb lifts.
  function card(v, app, { notes = false } = {}) {
    const r = ROLE[v.role]; const all = notes ? (v.notes || []).slice(-3).reverse() : [];
    const mates = v.partners && v.partners.length ? `<em>${v.partners.length > 1 ? 'Your partners' : 'Your partner'}: ${app.esc(list(v.partners.map((id) => name(app, id))))}</em>` : '';
    return `<button class="hp" data-peek data-k="peek" ${v.seen ? '' : 'data-now ' + Kit.act('SEEN')}><span class="hpf"><b>?</b><i>Hold to peek</i></span><span class="hpb">${icon(v.role)}<b>You’re ${r[0]}</b>${mates}${all.length ? all.map((n) => `<u>${app.esc((v.demo ? 'Last night: ' : 'Night ' + n.night + ': ') + note(n, v, app))}</u>`).join('') : `<i>${r[2]}</i>`}</span></button>`;
  }
  // One grid for everybody. The small print is the only thing that differs, and you have to be close to read it.
  function grid(v, app, act, { sub = () => null, on = [] } = {}) {
    const wide = v.names.length > 8 ? 3 : 2; const room = wide === 3 ? 90 : 142;
    return `<div class="hg w${wide}">${v.names.map((x) => { const n = name(app, x.id); const size = Math.min(26, Math.floor(room / (Math.max(3, n.length) * 0.53))); return `<button class="btn hb ${on.includes(x.id) ? 'on' : ''}" data-k="n${x.id}" ${x.no ? `data-why="${app.esc(x.no)}"` : Kit.act(act, act === 'GUESS' ? { value: x.id, on: !on.includes(x.id) } : { value: x.id })} style="--fs:${size}px">${app.esc(n)}<small>${app.esc(sub(x.id) || app.player(x.id).team.name)}</small></button>`; }).join('')}</div>`;
  }
  const JOB = { thief: 'Who do you want to knock out?', bodyguard: 'Who do you want to protect?', inspector: 'Who do you want to check?', guest: 'Who do you suspect the most?' };
  function night(v, app) {
    const mates = v.mates || []; const theirs = v.theirs || {}; const names = list(mates.map((id) => name(app, id))); const sub = (id) => { if (id === app.me.id) return 'You'; const by = Object.keys(theirs).filter((m) => theirs[m] === id); if (by.length) return list(by.map((m) => name(app, m))) + '’s pick'; if (mates.includes(id)) return 'Your partner'; const x = v.names.find((n) => n.id === id); return x.no ? 'Not twice running' : null; };
    const picks = Object.values(theirs); let foot = v.mine ? 'Got it. You can still change it.' : 'Tap a name'; if (mates.length) foot = !v.mine ? (picks.length ? `${names} picked ${list([...new Set(picks)].map((id) => name(app, id)))}` : `You and ${names} must agree`) : picks.length < mates.length ? `Waiting for ${names}` : picks.every((x) => x === v.mine) ? 'You both agree. You can still change it.' : `${names} picked ${list([...new Set(picks)].map((id) => name(app, id)))}. Agree!`;
    return { body: Kit.head(v.night === 1 ? 'Night 1 is safe' : 'Night ' + v.night) + Kit.small(JOB[v.role]) + grid(v, app, 'PICK', { sub, on: v.mine ? [v.mine] : [] }), foot };
  }
  function gone(v, app) {
    const where = v.how === 'night' ? 'You’re knocked out' : 'You’re out in the snow';
    if (v.fresh) return { body: v.how === 'night' ? `<div class="hlater">${Kit.big('You’re knocked out!')}${Kit.say(v.names ? 'But not finished: you can still guess the thieves.' : 'Watch the big screen.')}</div>` : Kit.big(where) + Kit.say(v.role === 'thief' ? 'Busted. Was it worth it for the cake?' : 'And you never even got a slice.'), foot: v.how === 'night' ? 'Good morning…' : 'Watch the big screen' };
    if (!v.names) return { body: Kit.big('You got caught') + Kit.say('Your partner is still in there. Say nothing.'), foot: 'If the thieves win, so do you' };
    if (!v.open) return { body: Kit.head(where) + Kit.say(v.picked.length ? 'Your guess: ' + list(v.picked.map((id) => name(app, id))) : 'You haven’t guessed yet.'), foot: 'Watch the big screen' };
    const all = v.picked.length === v.need; return { body: Kit.head(v.need > 1 ? `Who are the ${v.need} thieves?` : 'Who is the thief?') + Kit.small(all ? '25 points if you’re right. You can change it.' : v.need > 1 ? `Tap ${v.need} names for 25 points` : 'Tap a name for 25 points') + grid(v, app, 'GUESS', { on: v.picked }), foot: 'You’re out: no hints!' };
  }
  Phone.game('heist', {
    html(v, app) {
      if (v.sitting) return { body: Kit.big('You’re in from the next heist') + Kit.say('You were away when the roles went out. Watch, and trust nobody.'), foot: 'No hints!' };
      if (v.step === 'end') return { body: Kit.result(v.won, v.won ? 'You won!' : 'You lost', `You were ${ROLE[v.role][0]}.`) + (v.right ? Kit.say('And you guessed the thieves: +25') : ''), foot: v.demo ? 'Forget that role. You’ll get a new one.' : v.points ? `+${v.points} for you. Your team’s average is doubled.` : 'No points for you this time' };
      if (!v.alive) return gone(v, app);
      if (v.step === 'roles') return { body: Kit.head(v.demo ? 'A practice role' : 'Your secret role') + card(v, app), foot: v.seen ? 'Peek again any time. Tell nobody.' : 'Hold the card. Let go to hide it.' };
      if (v.step === 'night') return night(v, app);
      if (v.step === 'morning') return { body: Kit.big('Good morning') + card(v, app, { notes: true }), foot: 'There’s a new note on your card. Peek.' };
      if (v.step === 'day') return { body: Kit.head('Who took the cake?') + card(v, app, { notes: true }) + Kit.button(v.ready ? 'Ready to vote' : 'I’m ready to vote', 'READY', { on: !v.ready }, { on: v.ready }), foot: v.ready ? 'We vote when everyone’s ready' : 'Argue! Or tap when you’re done.' };
      if (v.step === 'vote') return { body: Kit.head('Who goes out in the snow?') + Kit.small('The top vote goes out. A tie saves everyone.') + grid(v, app, 'VOTE', { sub: (id) => (id === app.me.id ? 'You' : null), on: v.mine ? [v.mine] : [] }), foot: v.mine ? 'Got it. You can still change it.' : 'Tap a name' };
      if (v.step === 'tally') return { body: Kit.big(v.mine ? 'You voted for ' + name(app, v.mine) : 'You didn’t vote') + Kit.say('Watch the big screen.'), foot: 'Who gets the top vote?' };
      return { body: Kit.look() + card(v, app, { notes: true }), foot: 'Was that the right call?' };
    },
  });
  const peek = (on) => document.body.classList.toggle('peeking', on);
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-peek]')) peek(true); }); ['pointerup', 'pointercancel', 'blur', 'pagehide'].forEach((t) => addEventListener(t, () => peek(false))); document.addEventListener('visibilitychange', () => peek(false));
  document.addEventListener('click', (e) => { const b = e.target.closest('.g-heist [data-why]'); if (b) Phone.toast(b.dataset.why); });
})();
