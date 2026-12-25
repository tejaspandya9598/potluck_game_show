// How typed text will count. logic.js decides for real, and a test keeps the two in step.
window.friendsCount = (typed, answer, accept) => { const squash = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); if (!String(typed ?? '').trim()) return 'blank'; const t = squash(typed); return t && [answer, ...(accept || [])].some((x) => squash(x) === t) ? 'right' : t === 'blank' ? 'blank' : 'wrong'; };
(() => {
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim(); const KIND = { right: 'Right', wrong: 'Wrong', blank: 'Blank' }; let sent = null;
  // Says how the text in the box will count, while it is being typed.
  function live() {
    const el = document.querySelector('[data-live]'); if (!el) return; const box = document.querySelector('.body [data-draft]'); const { a, accept, typed, bonus } = el.dataset; const shown = clean(box && box.value) || typed; const kind = window.friendsCount(shown, a, JSON.parse(accept || '[]'));
    const html = shown ? `<span>Counts as</span><b class="${kind}">${KIND[kind]}</b><span>${kind === bonus ? '+50 bonus' : 'no bonus'}</span>` : '<span>Nothing typed counts as</span><b class="blank">Blank</b>'; if (el.__was !== html) { el.__was = html; el.innerHTML = html; }
  }
  document.addEventListener('input', live);
  // Typed but not locked in: send it just before the clock runs out, so what the phone promised is what counts.
  setInterval(() => {
    const el = document.querySelector('[data-live]'); const G = el && Phone.app.s && Phone.app.s.game; if (!G) { sent = null; return; } const t = G.timer; if (!t || t.paused || t.endsAt - window.Net.now() > 700) return;
    const v = clean(document.querySelector('.body [data-draft]')?.value); if (!v || v === el.dataset.typed || v === sent) return; sent = v; Phone.send('TYPE', { value: v }).then((r) => { if (!r) sent = null; }); // the phone was busy sending something else: try again
  }, 120);
  const points = (n) => `<div class="fpw ${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'}</div>`; const paper = (small, word, cls) => `<div class="fpp ${cls}"><small>${small}</small><b>${word}</b></div>`;
  Phone.game('friends', {
    html(v, app) {
      const who = app.player(v.on.player).name; const stage = v.role === 'stage'; const foe = v.role === 'foe'; const team = app.team(v.on.team).name;
      if (v.step === 'call') return stage ? { body: Kit.big('You’re on!') + Kit.say('Go on stage with your phone, and don’t let anyone see it.'), foot: 'Practice your poker face' } : foe ? { body: Kit.big(who + ' is up') + Kit.say('You’re a foe. Watch their face, then guess what they typed.'), foot: 'Don’t trust them' } : { body: Kit.big(who + ' is up') + Kit.say('That’s your teammate. Soon you choose whether to back them.'), foot: 'No talking, no signals' };
      if (v.step === 'guess') {
        const bonus = `<div class="fpb">50-point bonus on <b>${KIND[v.bonus]}</b></div>`; const q = (extra = '') => `<p class="fpq">${app.esc(v.q)}${extra}</p>`; const later = 'Locked in. You can still change it.';
        if (stage) return { body: q(`<b><small>Right answer: </small>${app.esc(v.a)}</b>`) + bonus + Kit.text('friends-' + v.box, 'TYPE', { hint: 'Right, wrong or “blank”', max: 30, button: v.locked ? 'Change it' : 'Lock it in' }) + `<div class="fpl" data-live data-keep data-k="lv${v.i}" data-a="${app.esc(v.a)}" data-accept="${app.esc(JSON.stringify(v.accept))}" data-typed="${app.esc(v.typed)}" data-bonus="${v.bonus}"></div>`, foot: v.locked ? `Locked in: “${v.typed}”. Act natural.` : 'Always type something. Hide your phone!' };
        if (foe) return { body: q() + bonus + Kit.head(`What will ${who} type?`) + Kit.choices([{ label: 'Right', value: 'right', sub: 'The real answer' }, { label: 'Wrong', value: 'wrong', sub: 'Anything else' }, { label: 'Blank', value: 'blank', sub: 'The word “blank”' }], 'GUESS', { chosen: v.mine }), foot: v.mine ? later : 'A right guess is worth 50' };
        return { body: q() + bonus + Kit.head(`Do you back ${who}?`) + Kit.choices([{ label: 'Back them', value: 'back', sub: 'The foes’ part counts for more, up or down' }, { label: 'Not this time', value: 'dont', sub: 'It counts once' }], 'BACK', { chosen: v.mine }), foot: v.mine ? later : 'Will the foes be fooled?' };
      }
      if (v.step !== 'points') {
        const next = { foes: 'Next: who backed them', friends: 'Next: what they typed', truth: 'Watch the big screen' }[v.step]; if (stage) return { body: Kit.big(v.step === 'truth' ? 'Here it comes…' : 'Keep a straight face') + Kit.say({ foes: 'The foes’ guesses are on the big screen.', friends: 'Now you find out who backed you.', truth: 'Your answer is on the big screen.' }[v.step]), foot: v.step === 'truth' ? 'Take a bow' : 'Your answer comes last' };
        return { body: !v.mine ? Kit.big(foe ? 'You didn’t guess' : 'You didn’t choose') + Kit.say(foe ? 'No guess scores nothing.' : 'That counts as not backing them.') : foe ? paper('You guessed', KIND[v.mine], v.mine) : paper(v.mine === 'back' ? 'You chose to' : 'You said', v.mine === 'back' ? 'Back them' : 'Not this time', v.mine), foot: next };
      }
      const all = v.fooled === v.many; const kind = KIND[v.truth].toLowerCase();
      if (foe) return { body: (v.mine ? Kit.result(!!v.ok, v.ok ? `You read ${who}!` : `${who} fooled you`) : Kit.big('You didn’t guess')) + points(v.points) + Kit.say(`They went with ${kind}. That’s your team’s average.`), foot: v.points ? 'Points for ' + app.me.teamName : 'No points this time' };
      return { body: Kit.result(v.points > 0, stage ? (all ? 'You fooled everyone!' : v.fooled ? `You fooled ${v.fooled} of ${v.many}` : 'They all read you') : v.points > 0 ? `${who} came through!` : v.points < 0 ? 'Ouch' : 'All square') + points(v.points) + Kit.say(stage ? `Your answer counted as ${kind}.` : `${who} fooled ${v.fooled} of ${v.many}, and it counted as ${kind}.`), foot: 'Points for ' + team };
    },
    after() { live(); },
  });
})();
