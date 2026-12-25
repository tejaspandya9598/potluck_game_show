/* The kitchen where the cake was: the same room, people and role cards as the explainer. Drawn on the whole 1600 by 900 picture;
 * the hole in the wall shows x 110 to 1490, y 73 to 743. */
(() => {
  const { at, an, T, sh, person, turn, card, stamp, bubble, box, flakes, hills, moon, INK, SNOW, LAMP } = window.Film; const TOP = 566;
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), 1 / 5); const q = 0.9 * sq * (1 + 0.012 * Math.cos(t * 34)); d += (i ? 'L' : 'M') + (800 + 760 * q * Math.cos(t)).toFixed(1) + ' ' + (408 + 372 * q * Math.sin(t)).toFixed(1); } return d + 'Z'; })();
  const inHole = (inner) => `<g clip-path="url(#h-hole)">${inner}</g>`; const pic = (k, inner, cls = '') => `<svg class="hpic ${cls}" data-k="${k}" viewBox="0 0 1600 900">${inner}</svg>`; const clip = `<clipPath id="h-hole"><path d="${hole}"/></clipPath>`;
const rim = `<path d="${hole}" fill="none" stroke="#0a1420" stroke-opacity=".34" stroke-width="30" transform="translate(4 7)"/>`; // the wall's shadow on whatever is behind it
  const MASK = () => window.Film.mask;
  const ICON = {
    thief: () => at(0, 0, MASK(), 1.05), guest: () => '<path d="M0 -58L46 40H-46Z" fill="#c5452f"/><circle cy="-58" r="13" fill="#f2b843"/><path d="M-54 36H54V52H-54Z" fill="#c9d7de"/>',
    bodyguard: () => '<path d="M0 -62L54 -44V-2Q50 44 0 68Q-50 44 -54 -2V-44Z" fill="#2f5f8a"/><path d="M0 -46L40 -32V0Q36 32 0 50Z" fill="#5b8fb8"/><path d="M0 -26L8 -8L28 -6L13 7L18 27L0 16L-18 27L-13 7L-28 -6L-8 -8Z" fill="#f2b843"/>',
    inspector: () => '<path d="M20 22L62 62L50 74L10 34Z" fill="#7a4b2c"/><circle cx="-10" cy="-10" r="46" fill="#26303a"/><circle cx="-10" cy="-10" r="34" fill="#d5e7ea"/><path d="M-38 -10Q-10 -36 18 -10Q-10 14 -38 -10Z" fill="#f5f6f3"/><circle cx="-10" cy="-10" r="11" fill="#2f7a78"/>',
  };
  const NAME = { thief: 'Thief', bodyguard: 'Bodyguard', inspector: 'Inspector', guest: 'Guest' }; const TINT = { thief: '#b3372a', bodyguard: '#2f5f8a', inspector: '#2f7a78', guest: '#4c7a3d' };
  const roleCard = (role, title, sub, { w = 300, h = 400 } = {}) => card(0, 0, w, h, `<rect x="${-w / 2 + 14}" y="${-h / 2 + 14}" width="${w - 28}" height="${h - 28}" fill="none" stroke="${TINT[role]}" stroke-width="6"/>${at(0, -h * 0.17, `<g class="f-float">${ICON[role]()}</g>`, h / 285)}${T(0, h * 0.25, title, Math.min(60, (w - 50) / (title.length * 0.48)), { fill: INK })}${sub.map((s, i) => T(0, h * 0.25 + 44 + i * 38, s, 34, { f: 'read', w: 700, fill: TINT[role], max: w - 44 })).join('')}`, { k: 2 });

  // One slice a night. bite: the slice that goes right now.
  const slice = (x, cls) => `<g class="${cls}" style="transform-origin:${x + 29}px -60px"><path d="M${x} -100H${x + 58}V0H${x}Z" fill="#a63a32"/><path d="M${x} -56H${x + 58}V-42H${x}Z" fill="#f5f6f3"/><path d="M${x} -108Q${x + 29} -118 ${x + 58} -108V-86Q${x + 48} -68 ${x + 40} -84Q${x + 30} -60 ${x + 20} -84Q${x + 10} -72 ${x} -86Z" fill="#fbfbf8"/><circle cx="${x + 29}" cy="-120" r="11" fill="#c5452f"/></g>`;
  const cake = (n, left, bite) => { const W = n * 61; return `${sh(`<path d="M${-W / 2 - 34} 0H${W / 2 + 34}L${W / 2 + 16} 20H${-W / 2 - 16}Z" fill="#dfe8ea"/><path d="M-30 20H30L58 62H-58Z" fill="#b9c9cf"/>`)}${Array.from({ length: n - left }, (_, i) => `<path d="M${W / 2 - 40 - i * 61} 0l8 -8l9 8ZM${W / 2 - 18 - i * 61} 0l5 -5l6 5Z" fill="#a63a32"/>`).join('')}${Array.from({ length: n }, (_, i) => (i < left ? slice(-W / 2 + i * 61, '') : bite && i === left ? slice(-W / 2 + i * 61, 'hbite') : '')).join('')}`; };
  const slices = (v) => (v.demo ? 5 : v.nights); // one for each night, and a whole cake for the practice
  const counter = (y, back) => `<path d="M60 ${y}H1540V${y + 32}H60Z" fill="#8a5a38"/><path d="M60 ${y + 32}H1540V${back ? y + 92 : 800}H60Z" fill="#5f3b24"/><path d="M60 ${y + 32}H1540V${y + 42}H60Z" fill="#4b2d1a"/>${rim}`;
  const room = (shade, extra = '', front = '') => pic('room', `${clip}${inHole(`${window.Film.films.heist.set({})}<rect class="hshade" style="opacity:${shade}" width="1600" height="900" fill="#0b1422"/>${extra}${rim}`)}`) + (front ? pic('front', front) : '');

  // A person in a picture of their own, so the browser can sway them without redrawing the room. y is the table they stand behind.
  const SNOWCAP = '<path d="M-46 -92Q0 -132 50 -92L34 -78H-32Z" fill="#f5f6f3"/>';
  function man(app, v, id, { x, y, s, sway = true, cls = '', key = '', then = null, ...look }) {
    const k = v.people.findIndex((p) => p.id === id); const face = (o) => person(app.player(id).team.color, k, { bob: false, ...o }); return `<svg class="hman ${sway ? 'sway' : ''} ${cls}" data-k="m${id}${key}" viewBox="-180 -170 360 326" style="left:${(x - 180 * s).toFixed(1)}px;top:${(y - 310 * s).toFixed(1)}px;width:${(360 * s).toFixed(1)}px;height:${(326 * s).toFixed(1)}px;--b:${(-(k * 0.37) % 2.4).toFixed(2)}s">${then ? turn(then[0], face(look), face(then[1])) : face(look)}</svg>`;
  }
  function places(n) {
    if (n > 9) { const per = Math.ceil(n / 2); const w = Math.min(214, 1310 / per); return Array.from({ length: n }, (_, k) => { const front = k >= n - per; const i = front ? k - (n - per) : k; const size = front ? per : n - per; return { x: 800 + (i - (size - 1) / 2) * w, y: front ? 600 : 372, w, s: Math.min(0.62, w / 190), front }; }); }
    const w = Math.min(330, 1260 / n); const s = Math.min(1.2, w / (n > 6 ? 178 : 225)); return Array.from({ length: n }, (_, k) => ({ x: 800 + (k - (n - 1) / 2) * w, y: TOP, w, s, front: true }));
  }
  // Everybody round the table, with a look from `mood(id, k)`. Anyone who is out has gone grey, and their role is on show.
  function crowd(app, v, ids, mood) {
    const spots = places(ids.length); const two = ids.length > 9; const row = (front) => ids.map((id, k) => ({ id, k, p: spots[k] })).filter((o) => o.p.front === front); const info = (id) => v.people.find((p) => p.id === id);
    const men = (list) => list.map(({ id, k, p }) => { const x = info(id); return man(app, v, id, { ...p, cls: x.how ? 'gone' : '', sway: !x.how, ...(x.how ? { mood: 'sad', pose: 'down', hat: x.how === 'night' ? null : k % 4 } : mood(id, k)), extra: x.was === 'thief' ? MASK() : x.how === 'vote' ? SNOWCAP : '' }); }).join('');
    const tags = (list) => list.map(({ id, p }) => { const x = info(id); if (!x.was) return ''; const text = NAME[x.was]; const size = Math.min(42, (p.w - 22) / (text.length * 0.47)); const w = text.length * size * 0.47 + 22; return at(p.x, p.y - 42 * p.s, `${sh(`<rect x="${-w / 2}" y="${-size * 0.68}" width="${w}" height="${size * 1.36}" fill="${TINT[x.was]}"/>`)}${T(0, size * 0.34, text, size, { w: 400 })}`, 1, -3); }).join('');
    return { spots, html: `${two ? men(row(false)) + pic('back', `${inHole(counter(372, true))}${tags(row(false))}`) : ''}${men(row(true))}${pic('table', `${inHole(counter(two ? 600 : TOP))}${tags(row(true))}`)}` };
  }

  // Night: moonlight, a cake, and somebody's mitten.
  const eyes = (x, y, s, d) => at(x, y, `<g class="heyes" style="animation-delay:${d}s"><path d="M0 14Q14 -6 30 14Q14 32 0 14ZM42 14Q58 -6 72 14Q58 32 42 14Z" fill="#f5f6f3"/><circle cx="18" cy="14" r="6" fill="#101c2b"/><circle cx="60" cy="14" r="6" fill="#101c2b"/></g>`, s);
  const night = (v) => room(0.66, `<path d="M700 330H900L1130 600H470Z" fill="#dfe8ea" opacity=".12"/>${eyes(300, 300, 1.2, 0)}${eyes(1190, 350, 1, 1.3)}${eyes(420, 420, 0.8, 2.6)}${eyes(1050, 270, 0.7, 3.2)}`, `${inHole(`${counter(600)}<rect x="60" y="600" width="1480" height="200" fill="#0b1422" opacity=".42"/>${rim}`)}${at(800, 555, cake(slices(v), slices(v) - v.night + 1), 1.35)}${v.night === 1 ? stamp(1210, 300, 'NIGHT 1: SAFE', 0.9, { size: 60, fill: '#2f7a54', r: -4 }) : ''}`) + pic('hand', inHole('<g class="hhand"><g class="f-sh2"><path d="M420 -34H150L120 -44Q60 -58 26 -30Q0 -30 -34 -22Q-58 -14 -38 -2L18 -8Q-10 4 -46 14Q-62 26 -40 34L30 22Q70 44 120 34L150 30H420Z" fill="#26303a"/><path d="M150 -40H196V36H150Z" fill="#f5f6f3"/></g></g>'));

  // Morning: a slice has gone, and the pantry door opens on whoever the thieves left inside.
  const jars = (y) => [['#c5452f', -100], ['#d18a2a', -48], ['#4c7a3d', 56], ['#5b80a0', 104]].map(([c, x]) => `<path d="M${x - 17} ${y - 44}h34v44h-34Z" fill="${c}"/><path d="M${x - 20} ${y - 54}h40v12h-40Z" fill="#f5f6f3"/>`).join('');
  function morning(app, v) {
    const m = v.morning; const left = slices(v) - v.night; const was = m.out && v.people.find((p) => p.id === m.out).was;
    if (m.first) return room(0.16, '', `${inHole(counter(600))}${at(800, 552, cake(slices(v), left, true), 1.75)}${stamp(800, 675, left === 1 ? '1 SLICE LEFT' : left + ' SLICES LEFT', 1.6, { size: 54, r: -2 })}`);
    const door = `<g class="f-sh2"><path d="M-172 -376H172V0H-172Z" fill="#6d4429"/></g><path d="M-152 -356H152V0H-152Z" fill="#141f2c"/><path d="M-152 -280H152V-268H-152Z" fill="#8a5a38"/>${jars(-280)}`;
    const leaf = '<g class="hleaf"><path d="M-152 -356H152V0H-152Z" fill="#4c7a6d"/><path d="M-128 -332H128V-196H-128ZM-128 -170H128V-24H-128Z" fill="none" stroke="#35594f" stroke-width="10"/><circle cx="122" cy="-183" r="14" fill="#e2a03b"/>' + `${at(0, -262, `<rect x="-86" y="-34" width="172" height="62" fill="${SNOW}"/>${T(0, 14, 'Pantry', 50, { fill: INK, w: 400 })}`, 1, -3)}</g>`;
    const stars = [0, 1, 2, 3].map((i) => at(Math.cos(i * 1.57 + 0.5) * 96, -218 + Math.sin(i * 1.57 + 0.5) * 24, `<path class="f-pulse" style="--d:${i * 0.2}s" d="M0 -20L6 -6L20 -4L9 6L12 20L0 12L-12 20L-9 6L-20 -4L-6 -6Z" fill="${LAMP}"/>`)).join('');
    const inside = m.out ? man(app, v, m.out, { x: 700, y: 600, s: 1.02, mood: 'yuck', brow: 'worry', pose: 'none', key: 'in', cls: 'hshut' }) : '';
    const news = m.out ? roleCard(was, NAME[was], ['out of the heist'], { w: 270, h: 370 }) : m.saved ? roleCard('bodyguard', 'Saved!', ['by the bodyguard'], { w: 270, h: 370 }) : card(0, 0, 270, 370, `${T(0, -10, 'z z z', 96, { f: 'note', w: 400, fill: '#5b80a0' })}${T(0, 84, 'All quiet', 54, { fill: INK })}`, { k: 2 });
    return room(0.16, at(700, 600, door)) + inside + pic('front', `${inHole(counter(600))}${at(352, 560, cake(slices(v), left, true), Math.min(0.98, 5.4 / slices(v)))}${at(378, 676, `${sh(`<rect x="-120" y="-32" width="240" height="58" fill="${SNOW}"/>`)}${T(0, 12, left === 1 ? '1 slice left' : left ? left + ' slices left' : 'All gone!', 42, { fill: INK, w: 400 })}`, 1, -2)}${m.out ? at(700, 600, an('fade', 2.1, stars)) : ''}`) + pic('leaf', at(700, 600, leaf)) + pic('news', at(1190, 405, an('flipin', 2.7, news), 1, 3));
  }

  // Out in the snow: they land, and their card turns over.
  function verdict(app, v) {
    const x = v.verdict; const bad = x.was === 'thief'; const back = card(0, 0, 300, 400, `<rect x="-134" y="-184" width="268" height="368" fill="none" stroke="${SNOW}" stroke-width="5" stroke-dasharray="14 12"/>${T(0, 80, '?', 230)}`, { fill: '#c5452f', k: 2 });
    return pic('room', `${clip}${inHole(`${box(0, 0, 1600, 900, '#2b4d70')}${moon(1290, 200, 46)}${hills(640, 120, '#a9bfcc', 7)}${rim}`)}`) + pic('snow', inHole(flakes(38, 9))) + man(app, v, x.id, { x: 470, y: 640, s: 1.42, mood: 'oh', brow: 'worry', pose: 'shrug', cls: 'hland', sway: false, key: 'out', then: [1.6, bad ? { mood: 'sad', pose: 'up', brow: 'worry', extra: MASK() } : { mood: 'sad', pose: 'shrug', brow: 'cross' }] })
      + pic('front', `${inHole(hills(690, 70, '#eef3f4', 4) + rim)}${at(1010, 440, `${an('flipout', 1.2, back)}${an('flipin', 1.42, roleCard(x.was, NAME[x.was], [bad ? 'caught!' : x.was === 'guest' ? 'never took a crumb' : 'and now they’re out'], { w: 300, h: 400 }))}`, 1, 3)}`);
  }

  // The end: thieves behind bars, or thieves with the last of the cake.
  function end(app, v) {
    const won = v.winner === 'guests'; const bad = v.people.filter((p) => p.was === 'thief').slice(0, 4); const s = [1.35, 1.35, 1.2, 0.86, 0.66][bad.length]; const gap = 430 / bad.length; const y = won ? 676 : 640;
    const men = bad.map((p, i) => man(app, v, p.id, { x: 374 + (i - (bad.length - 1) / 2) * gap, y, s, mood: won ? 'sad' : 'grin', pose: won ? 'down' : 'cheer', hat: null, extra: MASK(), key: 'end', sway: !won, cls: won ? '' : 'hhop' })).join('');
    const bars = `<g class="hbars">${[-200, -120, -40, 40, 120, 200].map((x) => `<rect x="${366 + x}" y="262" width="16" height="430" fill="#26303a"/>`).join('')}<rect x="140" y="262" width="468" height="20" fill="#26303a"/><rect x="140" y="672" width="468" height="20" fill="#26303a"/></g>`;
    return room(0.5) + pic('panel', `<g class="f-sh2"><rect x="128" y="228" width="492" height="476" fill="${won ? '#2f7a54' : '#b3372a'}"/></g>`) + men + pic('front', won ? bars : `<rect x="128" y="640" width="492" height="64" fill="#8f2a20"/>${at(374, 650, cake(5, v.why === 'nights' ? 0 : 2), 0.6)}`);
  }
  // Something for the room to laugh at while it argues.
  const LINES = ['It was them!', 'I was asleep!', 'Crumbs. On. Your. Chin.', 'I don’t even like cake.', 'Check their pockets!', 'Why is everyone looking at me?', 'Ask them about the spoon.', 'I’m more of a pie person.', 'That’s what a thief would say.', 'I heard chewing.'];
  const speech = (k, p) => { const text = LINES[k % LINES.length]; const size = 38; const w = text.length * size * 0.54 + 54; const x = Math.max(140 + w / 2, Math.min(1460 - w / 2, p.x)); return bubble(x, 250, text, 0, { size, tail: x > p.x + 30 ? 'left' : x < p.x - 30 ? 'right' : 'down' }); };
  window.HeistArt = { room, pic, crowd, night, morning, verdict, end, roleCard, speech, ICON };
})();
