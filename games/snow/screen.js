/* Snow Job on the big screen: the town hall at night, and a newspaper that prints whatever you make up. */
(() => {
  const { person, turn, bulbs, hills, tree, moon, sh, INK, SNOW } = Film;
  const FLIP = 3; const ROLL = 2.5; // seconds until a lie turns over, and until the truth is printed
  const letter = (k) => 'ABCDEFGHI'[k];

  // The set is the film's, seen through the same cut-card window as the room.
  const wave = (n, r, a) => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), 1 / 5); const q = 1 + a * Math.cos(t * n); d += (i ? 'L' : 'M') + (800 + 760 * r * sq * q * Math.cos(t)).toFixed(1) + ' ' + (408 + 372 * r * sq * q * Math.sin(t)).toFixed(1); } return d + 'Z'; };
  const HOLE = wave(34, 0.9, 0.012);
  const hall = `${sh('<path d="M520 740V330H1080V740Z" fill="#7a3a52"/><path d="M470 342L800 150L1130 342L1108 370H492Z" fill="#f5f6f3"/><path d="M724 214V60H876V214Z" fill="#8d4a63"/><path d="M700 74L800 0L900 74Z" fill="#f5f6f3"/>')}<circle cx="800" cy="105" r="26" fill="${SNOW}"/><path d="M800 105V88M800 105L813 111" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>${[560, 660, 888, 988].map((x) => `<path d="M${x} 600V450a26 26 0 0 1 52 0V600Z" fill="#ffcf62"/><path d="M${x + 26} 424V600M${x} 520H${x + 52}" stroke="#7a3a52" stroke-width="6"/>`).join('')}<path d="M752 740V520a48 48 0 0 1 96 0V740Z" fill="#4d2234"/>`;
  const set = () => `<svg viewBox="0 0 1600 900"><defs><clipPath id="sjhole"><path d="${HOLE}"/></clipPath></defs><g clip-path="url(#sjhole)"><path d="M0 0H1600V900H0Z" fill="#274360"/>${moon(250, 210, 46)}${hall}${bulbs(500, 376, 1100, 376, 11, 26)}${hills(700, 70, '#dfe8ea', 15)}${tree(220, 712, 1.15)}${tree(352, 730, 0.75, '#4c7a3d')}${tree(1392, 716, 1.25)}${tree(1258, 734, 0.7, '#4c7a3d')}<path d="${HOLE}" transform="translate(5 9)" fill="none" stroke="#081018" stroke-opacity=".45" stroke-width="20"/></g></svg>${Array.from({ length: 26 }, (_, i) => `<i style="left:${180 + ((i * 397) % 1230)}px;--s:${5 + ((i * 5) % 9)}px;--t:${7 + ((i * 3) % 7)}s;--d:${-((i * 1.9) % 13).toFixed(1)}s;--x:${((i * 53) % 90) - 45}px"></i>`).join('')}`;

  // ---------- people ----------
  const who = (app, id) => { const p = app.player(id); return { ...p, color: p.team.color, i: Math.max(0, app.teams.flatMap((t) => t.players).findIndex((x) => x.id === id)) }; };
  const doll = (inner, cls = '') => `<svg class="sjdoll ${cls}" viewBox="-160 -130 320 345">${inner}</svg>`;
  const act = (x, look, then, d) => (then ? turn(d, person(x.color, x.i, look), person(x.color, x.i, then)) : person(x.color, x.i, look));
  // The snowman owns up to every lie that nobody here wrote.
  const snowman = doll(`<g class="f-bob">${sh(`<circle cy="140" r="72" fill="${SNOW}"/><circle cy="24" r="52" fill="${SNOW}"/>`)}<path d="M-66 128L-126 74M66 128L126 74M-108 90L-128 98M108 90L128 98" stroke="#6b4630" stroke-width="9" stroke-linecap="round"/>${sh(`<path d="M-54 -20H54V-34H34V-96H-34V-34H-54Z" fill="${INK}"/>`)}<path d="M-34 -36H34V-50H-34Z" fill="#c5452f"/><path d="M0 22L52 32L0 38Z" fill="#d8762f"/><g fill="${INK}"><circle cx="-18" cy="8" r="6"/><circle cx="20" cy="8" r="6"/><circle cy="112" r="7"/><circle cy="140" r="7"/><circle cy="168" r="7"/></g><path d="M-22 46Q0 64 24 44" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/></g>`);
  // A row of people with their names. More than nine become names only, so they can still be read.
  function crowd(app, ids, { look, then = null, d = 0.9, step = 0.16, wide = 1408, flip = 0, big = 190 }) {
    if (!ids.length) return ''; const at = (k) => (d + k * step).toFixed(2); const p = Math.min(big, Math.floor(wide / ids.length) - 6);
    if (ids.length > (wide > 1000 ? 9 : 5)) return `<div class="sjnames">${ids.map((id, k) => { const x = who(app, id); return `<span class="t-${x.color}" style="--d:${at(k)}s">${app.esc(x.name)}</span>`; }).join('')}</div>`;
    return `<div class="sjcrowd" style="--p:${p}px">${ids.map((id, k) => { const x = who(app, id); return `<div class="sjone t-${x.color}" data-k="w${id}" style="--d:${at(k)}s">${doll(act(x, look(k), then && then(k), flip))}<b data-fit>${app.esc(x.name)}</b></div>`; }).join('')}</div>`;
  }

  // ---------- the newspaper ----------
  const TORN = '<svg class="sjtorn" viewBox="0 0 1120 340" preserveAspectRatio="none"><path d="M0 0H1120V326L1030 338L940 324L810 340L680 326L520 340L370 324L240 338L110 324L0 334Z" fill="#f1ead9"/></svg>';
  const gap = (inner = '?') => `<i class="sjgap">${inner}</i>`; const slip = (t, cls = '') => `<b class="sjslip ${cls} ${t.length > 26 ? '' : 'whole'}">${window.esc(t)}</b>`;
  const line = (text, inner) => { const [a, b = ''] = window.esc(text).split(/_{2,}/); const m = /^[^\s\w]*/.exec(b)[0]; return `${a}<span class="${inner.startsWith('<i') ? 'sjnb' : ''}">${inner}${m}</span>${b.slice(m.length)}`; };
  const paper = (body, { cls = '', head = 'Strange but true', left = 'Finale edition', right = 'Free with snow' } = {}) => `<div class="sjpaper ${cls}">${TORN}<div class="sjmast"><i>${left}</i><strong>${head}</strong><i>${right}</i></div>${body}</div>`;
  const badge = (v) => (v.demo ? '' : `<div class="sjbadge m${v.mult}" data-k="m${v.round}"><b>x${v.mult}</b><span>${v.round} of ${v.rounds}</span></div>`);

  const ROWS = { 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 2, 1], 6: [2, 2, 2], 7: [2, 3, 2], 8: [3, 2, 3], 9: [3, 3, 3] };
  function board(v, app, cls = '') { let at = 0; return `<div class="sjboard ${v.opts.length > 6 ? 'three' : ''} ${cls}">${(ROWS[v.opts.length] || [1]).map((n, r) => `<div data-k="r${r}">${v.opts.slice(at, (at += n)).map((o) => `<div class="sjopt" data-k="o${o.k}" style="--i:${o.k}"><b>${letter(o.k)}</b><span data-fit>${app.esc(o.text)}</span></div>`).join('')}</div>`).join('')}</div>`; }
  const strip = (v, app, extra = '') => `<div class="sjstrip ${v.demo ? 'wide' : ''}" data-k="strip">${TORN}<p data-fit>${line(v.text, gap(extra || '?'))}</p></div>`;

  // The press: two rollers, a sheet running through, and finished papers piling up.
  const roller = (x, y, r, c) => `<g transform="translate(${x} ${y})">${sh(`<circle r="${r}" fill="${c}"/>`)}<g class="sjspin">${[0, 60, 120].map((a) => `<path d="M0 ${-r + 12}V${r - 12}" stroke="${INK}" stroke-opacity=".35" stroke-width="9" transform="rotate(${a})"/>`).join('')}</g><circle r="14" fill="${INK}"/></g>`;
  const press = `<svg class="sjpress" viewBox="0 0 1100 420">${sh('<path d="M150 90H770V400H150Z" fill="#7a3a52"/><path d="M120 60H800V104H120Z" fill="#5b2a3d"/>')}${bulbs(150, 104, 770, 104, 10, 14)}<path d="M0 238H1100V256H0Z" fill="#26303a"/><g><path d="M30 196H760V240H30Z" fill="#f1ead9"/><g class="sjrun">${Array.from({ length: 24 }, (_, i) => `<path d="M${-120 + i * 42} 206h26M${-120 + i * 42} 218h${14 + (i % 3) * 6}M${-120 + i * 42} 230h26" stroke="${INK}" stroke-opacity=".55" stroke-width="5"/>`).join('')}</g><path d="M-140 190H30V244H-140Z" fill="#274360"/></g>${roller(270, 168, 58, '#d18a2a')}${roller(450, 168, 58, '#c5452f')}${roller(630, 168, 58, '#d18a2a')}<path d="M150 262H770V400H150Z" fill="#7a3a52"/><path d="M200 290H720V372H200Z" fill="#f2b843"/><text x="460" y="350" text-anchor="middle" font-size="56" class="ff-cut" font-weight="900" fill="${INK}">Hot off the press</text>${[0, 1, 2, 3].map((i) => `<path d="M${842 + (i % 2) * 8} ${372 - i * 18}h200v20h-200Z" fill="${i % 2 ? '#e2d8c0' : '#f1ead9'}"/>`).join('')}${[0, 1, 2].map((i) => `<g class="sjdrop" style="--d:${-i * 0.8}s">${sh('<path d="M842 230h200v28h-200Z" fill="#f1ead9"/>')}<path d="M860 240h70M860 249h160" stroke="${INK}" stroke-opacity=".55" stroke-width="4"/></g>`).join('')}<path d="M810 394H1076V410H810Z" fill="#6b4630"/></svg>`;

  // ---------- one lie at a time ----------
  function liars(n, app) {
    if (!n.by.length) return { art: snowman, name: 'Nobody here!', sub: 'The snowman made that one up' };
    const all = n.by.map((b) => ({ ...who(app, b.id), lent: b.lent })); const names = app.list(all.map((x) => x.name)); const lent = all.filter((x) => x.lent);
    return { art: all.slice(0, 3).map((x) => doll(person(x.color, x.i, { mood: 'grin', brow: 'one', pose: 'shrug' }))).join(''), name: names, chips: [...new Set(all.map((x) => x.team.id))].map((t) => UI.chip(app.team(t))).join(' '), sub: lent.length === all.length ? 'borrowed our lie, for half' : lent.length ? `${app.list(lent.map((x) => x.name))} had help, for half` : all.length > 1 ? 'had the very same idea' : 'made it up' };
  }
  function lie(v, app) {
    const two = v.now.length > 1; const oh = (k) => ({ mood: k % 2 ? 'smile' : 'grin', pose: k % 2 ? 'point' : 'cheer' }); const no = (k) => ({ mood: k % 2 ? 'oh' : 'sad', brow: 'worry', pose: k % 2 ? 'up' : 'shrug' });
    return `<div class="sjcount" data-k="n${v.at}">${v.of > 1 ? `Lie ${v.at} of ${v.of}` : 'One lie worked'}</div><div class="sjlies ${two ? 'two' : ''}" data-k="lie${v.round}-${v.at}">${v.now.map((n, j) => { const L = liars(n, app); const t = n.voters.length;
      return `<div class="sjlie" data-k="l${n.k}" style="--j:${j * 0.25}s"><div class="sjflip"><div class="sjturn"><div class="sjface">${paper(`<p class="sjline" data-fit>${line(v.text, slip(n.text))}</p>`, { left: `Answer ${letter(n.k)}`, right: t === 1 ? '1 reader' : t + ' readers' })}</div><div class="sjface back">${TORN}<div class="sjwho n${Math.min(3, Math.max(1, n.by.length))}"><div class="sjart">${L.art}</div><div class="sjtxt"><em>Lie!</em><h2 data-fit>${app.esc(L.name)}</h2><p>${app.esc(L.sub)}</p>${two ? '' : L.chips || ''}</div></div></div></div></div><div class="sjfell"><h3>Caught ${['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][t] || t}!</h3>${crowd(app, n.voters, { look: oh, then: no, flip: FLIP + j * 0.25, wide: two ? 690 : 1408 })}</div></div>`; }).join('')}</div>`;
  }
  function truth(v, app) {
    const n = v.found.length; const short = v.roll.filter((w) => w.length < 23); const pool = short.length > 1 ? short : v.roll; const words = pool.concat(pool, pool).slice(0, 7); const t = ROLL / (words.length + 1);
    const roll = words.map((w, i) => `<u style="--d:${(0.45 + i * t).toFixed(2)}s;--t:${(t + 0.03).toFixed(2)}s;font-size:${Math.min(1, 16 / w.length).toFixed(2)}em">${app.esc(w)}</u>`).join('');
    const bits = Array.from({ length: 34 }, (_, i) => `<i style="--x:${((i * 197) % 1500) - 750}px;--y:${-120 - ((i * 83) % 330)}px;--r:${(i * 137) % 720}deg;background:${['#c5452f', '#f2b843', '#2f7a78', '#f5f6f3', '#7a3a52'][i % 5]};width:${12 + (i % 3) * 7}px;height:${12 + (i % 4) * 5}px"></i>`).join('');
    return `<div class="sjtruth" data-k="t${v.round}">${paper(`<div class="sjswap"><p class="sjline before" data-fit>${line(v.text, gap(roll))}</p><p class="sjline after" data-fit>${line(v.text, slip(v.answer, 'true'))}</p></div>${v.note ? `<div class="sjnote" data-fit>${app.esc(v.note)}</div>` : ''}`, { head: 'The truth', left: 'Late extra', right: 'Honest!' })}<div class="sjstamp">True!</div></div><div class="sjbits">${n ? bits : ''}</div>
      <div class="sjfell late" data-k="f${v.round}">${n ? `<h3>${n === v.votes && n > 1 ? 'Everybody found it!' : n === 1 ? 'found it' : `${n} of ${v.votes} found it`}</h3>${crowd(app, v.found, { look: (k) => ({ mood: 'grin', pose: k % 2 ? 'up' : 'cheer' }), d: ROLL + 0.9 })}` : `<div class="sjnone">${snowman}<b>${v.votes ? 'Nobody found it!' : 'Nobody voted!'}</b></div>`}</div>`;
  }
  function points(v, app) {
    const left = v.missed.length; const by = (o) => (o.by.length ? app.list(o.by.map((b) => app.player(b.id).name)) : 'the snowman');
    return `<div class="sjhead"><h2>${v.demo ? 'You would have scored' : v.mult === 3 ? 'Triple points!' : v.mult === 2 ? 'Double points!' : `Question ${v.round}`}</h2></div><div class="sjrows ${left ? '' : 'tall'}">${UI.columns(v.rows.map((r) => { const t = app.team(r.id); return { id: r.id, name: t.name, color: t.color, html: `<div class="sjpts">${UI.points(r.points)}</div><p><b>${r.found}</b> of ${r.size} found the truth</p><p>${r.rivals ? `<b>${r.fooled}</b> of ${r.rivals} rivals fooled` : 'No rivals voted'}</p>` }; }))}</div>${left ? `<div class="sjmissed"><h3>Nobody fell for</h3><div class="${left < 5 ? 'few' : ''}">${v.missed.map((o, i) => `<div data-k="x${o.k}" style="--i:${i}"><b data-fit>${app.esc(o.text)}</b><span data-fit>${app.esc(by(o))}</span></div>`).join('')}</div></div>` : ''}`;
  }
  function funny(v, app) {
    const show = v.best.slice(0, 4); const n = show.length; const all = [...new Set(v.best.flatMap((b) => b.by))]; const teams = [...new Set(all.map((id) => app.player(id).team.id))];
    return `<div class="sjhead top"><h2>${v.best.length > 1 ? 'The funniest fakes of the night' : 'The funniest fake of the night'}</h2></div><div class="sjgala n${n}" data-k="gala"><svg class="sjbeam" viewBox="0 0 1408 634" preserveAspectRatio="none"><path d="M150 0H250L1010 634H500Z" fill="#6b3348"/><path d="M1158 0H1258L908 634H398Z" fill="#6b3348"/><path d="M556 634L500 634L700 250L760 250L908 634Z" fill="#864458"/><path d="M0 560H1408V634H0Z" fill="#381726"/><path d="M0 560H1408" stroke="#5b2a3d" stroke-width="6"/></svg><div class="sjparty">${Array.from({ length: 28 }, (_, i) => `<i style="left:${100 + ((i * 367) % 1200)}px;background:${['#c5452f', '#f2b843', '#2f7a78', '#f5f6f3', '#5b80a0'][i % 5]};width:${12 + (i % 3) * 5}px;height:${12 + (i % 4) * 5}px;--t:${4 + ((i * 3) % 4)}s;--d:${(2 + ((i * 1.3) % 5)).toFixed(1)}s"></i>`).join('')}</div><div class="sjwin">${show.map((b, j) => `<div class="sjbest" data-k="b${j}">${paper(`<p class="sjline" data-fit>${line(b.fact, slip(b.text))}</p>`, { head: 'Best in show', left: b.likes === 1 ? '1 laugh' : b.likes + ' laughs', right: n > 2 ? '' : 'Front page' })}</div>`).join('')}</div>${crowd(app, all, { look: (k) => ({ mood: 'grin', pose: k % 2 ? 'up' : 'cheer', hat: 3 }), d: 2.1, wide: 1100, big: 236 })}<div class="sjprize">${teams.map((t) => UI.chip(app.team(t), `${app.team(t).name} +${v.worth}`)).join('')}</div><div class="sjcurt l"></div><div class="sjcurt r"></div><div class="sjval"></div></div>`;
  }

  let timers = [];
  Screen.game('snow', {
    html(v, app) {
      const back = '<div class="sjset" data-keep data-k="set"></div>'; const chips = (list) => `<div class="${list.length > 11 ? 'sjmany' : ''}">${UI.people(list.map((p) => { const x = who(app, p.id); return { id: p.id, name: x.name, color: x.color, on: p.on }; }))}</div>`;
      if (v.step === 'write') return `${back}${badge(v)}<div class="sjwrite m${v.mult}" data-k="w${v.round}">${paper(`<p class="sjline" data-fit>${line(v.text, gap())}</p>`, { left: v.demo ? 'Practice' : 'Finale edition' })}</div><div class="sjdesk" data-k="d${v.round}"><h3>${v.people.every((p) => p.on) ? 'All in!' : 'Writers, make something up'}</h3><div class="sjcrowd" style="--p:${Math.min(178, Math.floor(1408 / v.people.length) - 6)}px">${v.people.map((p, k) => { const x = who(app, p.id); return `<div class="sjone t-${x.color} ${p.on ? 'on' : ''}" data-k="p${p.id}" style="--d:${(0.7 + k * 0.08).toFixed(2)}s">${doll(person(x.color, x.i, p.on ? { mood: 'grin', pose: 'shh', brow: 'one' } : { mood: k % 2 ? 'shifty' : 'flat', pose: 'think', brow: k % 2 ? 'one' : 'worry' }))}<b data-fit>${app.esc(x.name)}</b></div>`; }).join('')}</div></div>`;
      if (v.step === 'check') return `${back}${badge(v)}<div class="sjhead"><h2>Stop the press!</h2><p>${app.esc(app.s.hostName)} is reading every answer first</p></div>${press}`;
      if (v.step === 'vote') return `${back}${badge(v)}${strip(v, app)}${board(v, app)}<div class="sjfoot" data-k="foot">${v.liking ? '<b class="sjtell">All in! Last chance to like the funny ones</b>' : chips(v.people)}</div>`;
      if (v.step === 'in') return `${back}${badge(v)}${strip(v, app)}${board(v, app, 'still')}<div class="sjfoot" data-k="foot"><b class="sjtell big">${!v.votes ? 'Nobody voted!' : `The votes are in! ${v.caught === 0 ? 'Nobody was fooled' : v.caught === 1 ? 'One lie worked' : v.caught + ' lies worked'}`}</b></div>`;
      if (v.step === 'lie') return `${back}${badge(v)}${lie(v, app)}`; if (v.step === 'truth') return `${back}${badge(v)}${truth(v, app)}`;
      if (v.step === 'points') return `${back}${badge(v)}${points(v, app)}`; return `${back}${funny(v, app)}`;
    },
    after(el, v, before) {
      const s = el.querySelector('.sjset'); if (s && !s.firstChild) s.innerHTML = set();
      const key = (x) => (x ? [x.step, x.i, x.at].join() : ''); if (!before || key(before) === key(v)) return; timers.forEach(clearTimeout); timers = []; const at = (secs, name) => timers.push(setTimeout(() => window.Sfx.play(name), secs * 1000));
      if (v.step === 'lie') { v.now.flatMap((n) => n.voters).slice(0, 6).forEach((_, k) => at(0.9 + k * 0.16, 'pop')); at(FLIP - 0.1, 'whoosh'); at(FLIP + 0.35, 'wrong'); }
      if (v.step === 'truth') { for (let k = 0; k < 7; k++) at(0.45 + k * 0.31, 'tick'); at(ROLL + 0.45, v.found.length ? 'right' : 'wrong'); if (v.found.length) at(ROLL + 1, 'bank'); } if (v.step === 'funny') at(1.3, 'whoosh');
    },
  });
})();
