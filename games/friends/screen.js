/* Friends or Foes: the film's little theater. The curtain opens on whoever is up, foes' names land under Right, Wrong or Blank, and what was typed comes last. */
(() => {
  // Everything is placed on the full 1600 by 900 stage, like the film, and shows through the hole in the room.
  const HOLE = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const k = 0.9 * (1 + 0.012 * Math.cos(t * 34)) / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 0.2); d += `${i ? 'L' : 'M'}${(800 + 760 * k * c).toFixed(1)} ${(408 + 372 * k * s).toFixed(1)}`; } return d + 'Z'; })();
  const layer = (inner, k) => `<div class="film fset" data-k="${k}" data-keep><svg viewBox="0 0 1600 900"><g clip-path="url(#fhole)"><g transform="translate(80 40.8) scale(.9)">${inner}</g></g></svg></div>`;
  let back = ''; let front = ''; let drapes = '';
  const paint = () => {
    if (back) return; const folds = (x, n) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * 88} 0Q${x + i * 88 + 30} 380 ${x + i * 88 + 6} 690H${x + i * 88 + 52}Q${x + i * 88 + 70} 380 ${x + i * 88 + 44} 0Z" fill="#8d2f24"/>`).join('');
    const rim = [44, 26, 12].map((w) => `<path d="${HOLE}" fill="none" stroke="#08121e" stroke-opacity=".2" stroke-width="${w}"/>`).join('');
    back = `<div class="film fset" data-k="set" data-keep><svg viewBox="0 0 1600 900"><defs><clipPath id="fhole"><path d="${HOLE}"/></clipPath></defs><g clip-path="url(#fhole)"><g transform="translate(80 40.8) scale(.9)">${Film.films.friends.set()}</g></g></svg></div>`;
    front = `<div class="film fset" data-k="front" data-keep><svg viewBox="0 0 1600 900"><g clip-path="url(#fhole)"><g transform="translate(80 40.8) scale(.9)">${Film.sh(Array.from({ length: 9 }, (_, i) => `<path d="M${i * 180 - 10} 0H${i * 180 + 190}V80Q${i * 180 + 90} 168 ${i * 180 - 10} 80Z" fill="${i % 2 ? '#a93a2c' : '#c5452f'}"/>`).join(''))}</g>${rim}</g></svg></div>`;
    drapes = (k) => layer(`<g class="fdrape l"><path class="f-sh2" d="M250 0H812V690Q530 712 250 690Z" fill="#b8402f"/>${folds(270, 6)}</g><g class="fdrape r"><path class="f-sh2" d="M788 0H1350V690Q1070 712 788 690Z" fill="#b8402f"/>${folds(804, 6)}</g>`, k);
  };
  const NAME = { right: 'Right', wrong: 'Wrong', blank: 'Blank' }; const HOW = { right: 'The real answer', wrong: 'Anything else', blank: 'The word “blank”' };
  const STAR = 'M0 -72L17 -40L52 -50L46 -14L78 4L48 24L54 60L18 52L0 82L-18 52L-54 60L-48 24L-78 4L-46 -14L-52 -50L-17 -40Z';
  const burst = (text, cls = '') => `<div class="fburst ${cls}"><svg viewBox="-84 -78 168 166"><path d="${STAR}" fill="#f2b843"/></svg><b>${text}</b></div>`;
  const times = (n) => 'x' + (Number.isInteger(n) ? n : Number(n.toFixed(2)));
  const seat = (app, id) => app.teams.flatMap((t) => t.players).findIndex((p) => p.id === id);
  // When what was typed has been spelled out, and it can be judged.
  const spell = (typed) => { const n = [...typed].length || 1; const per = Math.min(0.13, 2 / n); return { per, done: 1.15 + n * per + 0.45 }; };

  function star(v, app) {
    const p = app.player(v.on.player); const look = seat(app, p.id); const color = p.team.color; const act = (o) => Film.person(color, look, o); const sly = act({ mood: 'shifty', brow: 'one', pose: 'hold', look: 1 });
    const end = v.step === 'points' ? (v.points > 0 ? act({ mood: 'grin', brow: 'up', pose: 'cheer' }) : v.points < 0 ? act({ mood: 'sad', brow: 'worry', pose: 'shrug' }) : act({ mood: 'flat', pose: 'shrug' })) : '';
    const art = v.step === 'call' ? act({ mood: 'oh', brow: 'up', pose: 'down' }) : v.step === 'truth' ? Film.turn(spell(v.typed).done, sly, act({ mood: 'grin', brow: 'up', pose: 'shrug' })) : end || sly;
    return `<div class="fstar t-${color} ${v.step === 'call' ? 'mid1' : ''}" data-k="star${v.i}"><svg class="fman" data-k="${['call', 'truth', 'points'].includes(v.step) ? v.step : 'sly'}" viewBox="-130 -124 260 336">${art}</svg><b class="fname" data-fit>${app.esc(p.name)}</b></div>`;
  }
  const tag = (v) => `<div class="ftag"><b>Round ${v.round} of ${v.rounds}</b>${v.turns > 1 ? `<b class="w">Turn ${v.turn} of ${v.turns}</b>` : ''}</div>`;
  const quizCard = (v, app) => `<div class="fq" data-k="q${v.i}"><div class="card" data-fit>${app.esc(v.q)}</div></div>`;
  function plates(v, app) {
    const open = v.step !== 'guess'; const over = v.step === 'points'; const many = v.foes.length > 9;
    return `<div class="fplates ${many ? 'many' : ''}" data-k="plates">${Object.keys(NAME).map((k, i) => {
      const got = open ? v.foes.filter((f) => f.guess === k) : []; const chips = got.map((f) => { const p = app.player(f.id); return `<span class="pn on t-${p.team.color}" data-k="f${f.id}" style="--i:${v.foes.indexOf(f)}">${app.esc(p.name)}</span>`; }).join('');
      return `<div class="fk ${k} ${v.bonus === k ? 'extra' : ''} ${over ? (v.truth === k ? 'hit' : 'miss') : ''}" data-k="k${k}" style="--i:${i}"><h3>${NAME[k]}</h3>${v.bonus === k ? burst('+50', 'bonus') : ''}<div class="ftray" data-k="${open ? 'got' : 'how'}" data-fit>${open ? chips || '<em>Nobody</em>' : `<p>${HOW[k]}</p>`}</div></div>`;
    }).join('')}</div>`;
  }
  const names = (v, app, list) => UI.people(list.map((f) => { const p = app.player(f.id); return { id: f.id, name: p.name, color: p.team.color, on: f.in }; }));
  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
  const BAND = {
    guess: (v, app, who) => `<div class="fwait ${v.foes.length + v.friends.length > 10 ? 'many' : v.foes.length > 4 ? 'more' : ''}"><div><b>Foes, what will ${who} type?</b>${names(v, app, v.foes)}</div>${v.friends.length ? `<div><b>${v.friends.length > 1 ? 'Friends' : 'Friend'}, back them?</b>${names(v, app, v.friends)}</div>` : ''}</div>`,
    foes: (v, app, who) => { const none = v.foes.filter((f) => !f.guess); return `<div class="fline" data-loose><b>Did they read ${who} right?</b>${none.length ? `<small data-fit>No guess from ${app.list(none.map((f) => app.esc(app.player(f.id).name)))}</small>` : ''}</div>`; },
    friends: (v, app, who) => {
      const n = v.friends.length; const wait = 0.35 + n * 0.45; const word = v.times === 1 ? 'The foes’ part counts once' : v.times === 2 ? 'The foes’ part counts double' : `The foes’ part counts ${v.times === 1.5 ? 'one and a half times' : 'for more'}`;
      return `<div class="fback ${n > 2 ? 'many' : ''} ${n > 6 ? 'lots' : ''}"><div class="fbs">${v.friends.map((f, i) => `<div class="fb ${f.back ? 'yes' : 'no'}" data-k="b${f.id}" style="--i:${i}"><span data-fit>${app.esc(app.player(f.id).name)}</span><b>${n > 2 ? Mark(f.back) : f.back ? 'Backs them!' : 'Not this time'}</b></div>`).join('') || `<div class="fb no"><span>No friend here</span></div>`}</div><div class="fx2" data-loose style="--d:${wait}s">${burst(times(v.times), times(v.times).length > 3 ? 'long' : '')}<b>${word}</b></div></div>`;
    },
    points: (v, app, who) => {
      const foes = v.foes.length; const gains = Object.entries(v.gains); return `<div class="fpay"><div class="fsum"><span>Fooled <b>${foes - v.read} of ${foes}</b></span>${v.friends.length ? `<span>Backing <b>${times(v.times)}</b></span>` : ''}<span class="eq">${signed(v.part)}</span>${v.took ? '<span class="gold">Bonus <b>+50</b></span>' : ''}</div>
        <div class="frow"><div class="fmain t-${app.team(v.on.team).color}"><span data-fit>${app.esc(app.team(v.on.team).name)}</span><b class="fpts ${v.points > 0 ? 'pos' : v.points < 0 ? 'neg' : ''}">${signed(v.points)}</b></div><div class="fgains n${gains.length}">${gains.map(([t, n], i) => `<div class="t-${app.team(t).color}" style="--i:${i}"><span data-fit>${app.esc(app.team(t).name)}</span><b>${signed(n)}</b></div>`).join('')}</div></div></div>`;
    },
  };
  function truth(v, app, who) {
    const { per, done } = spell(v.typed); const letters = v.typed ? [...v.typed] : null;
    return `<div class="ftyped" data-k="typed"><small>${who} typed</small><div class="fword" data-fit>${letters ? letters.map((c, i) => `<i style="--d:${(1.15 + i * per).toFixed(2)}s">${c === ' ' ? '&nbsp;' : app.esc(c)}</i>`).join('') : '<i class="nil" style="--d:1.15s">nothing at all</i>'}</div></div>
      <div class="fcall ${v.truth}" data-k="verdict" data-loose style="--d:${done.toFixed(2)}s"><b>${NAME[v.truth]}!</b>${v.truth === v.bonus ? burst('+50', 'bonus') : ''}</div>${v.truth === 'right' ? '' : `<div class="fwas" data-k="was" style="--d:${(done + 0.6).toFixed(2)}s"><span data-fit>The answer was <b>${app.esc(v.a)}</b></span></div>`}`;
  }
  Screen.game('friends', {
    html(v, app) {
      paint(); const p = app.player(v.on.player); const who = app.esc(p.name);
      if (v.step === 'call') return `<div class="fs" data-k="fs">${back}${star(v, app)}${drapes('dr' + v.i)}${front}${tag(v)}<div class="fbill t-${p.team.color}" data-k="bill${v.i}"><small>On stage for ${app.esc(p.team.name)}</small><b data-fit>${who}</b></div></div>`;
      return `<div class="fs" data-k="fs">${back}<div class="fspot"></div>${front}${star(v, app)}${tag(v)}${quizCard(v, app)}${v.step === 'truth' ? truth(v, app, who) : plates(v, app) + `<div class="fband" data-k="band-${v.step}">${BAND[v.step](v, app, who)}</div>`}</div>`;
    },
    after(el, v, before) { // a click for every letter, then the bell as the verdict lands
      if (v.step !== 'truth' || !before || before.step !== 'friends') return; const { per, done } = spell(v.typed); const still = () => { const g = window.Screen.app.game; return g && g.view && g.view.step === 'truth' && g.view.i === v.i; };
      [...v.typed].forEach((c, i) => setTimeout(() => still() && window.Sfx.play('lock'), (1.15 + i * per) * 1000)); setTimeout(() => still() && window.Sfx.play('reveal'), done * 1000);
    },
  });
})();
