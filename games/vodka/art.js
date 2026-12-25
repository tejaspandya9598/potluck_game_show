/* The bar: the same room as the explainer, with everyone who drinks lined up behind the counter. They keep their places all round,
 * so nobody has to remember who had which glass. Drawn on the whole 1600 by 900 picture; the hole in the wall shows x 110 to 1490, y 73 to 743. */
(() => {
  const { at, an, T, sh, person, tag, stamp, turn, INK, SNOW } = window.Film;
  const TOP = 566; // the counter
  const hole = (() => { let d = ''; for (let i = 0; i <= 240; i++) { const t = (i / 240) * Math.PI * 2; const sq = 1 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), 1 / 5); const q = 0.9 * sq * (1 + 0.012 * Math.cos(t * 34)); d += (i ? 'L' : 'M') + (800 + 760 * q * Math.cos(t)).toFixed(1) + ' ' + (408 + 372 * q * Math.sin(t)).toFixed(1); } return d + 'Z'; })();
  const edge = `<path d="${hole}" fill="none" stroke="#0a1420" stroke-opacity=".34" stroke-width="30" transform="translate(4 7)"/>`;
  const clip = `<clipPath id="v-hole"><path d="${hole}"/></clipPath><clipPath id="v-cup"><path d="M-46 -128H46L36 -4H-36Z"/></clipPath>`;
  // A tumbler standing on (0, 0), with its number. The drink looks the same whatever it is.
  const glass = (n) => `${sh('<path d="M-54 -136H54L42 2H-42Z" fill="#cfdde1"/>')}<g clip-path="url(#v-cup)"><g class="vliq"><path d="M-60 -106H60V4H-60Z" fill="#7fb2c4"/><path d="M-60 -106Q-30 -114 0 -106T60 -106V-96H-60Z" fill="#b5dbe4"/></g></g><path d="M-54 -136H54L53 -126H-53Z" fill="${SNOW}"/><path d="M-42 -120L-33 -10" stroke="${SNOW}" stroke-width="6" opacity=".6"/><circle cy="-56" r="${n > 9 ? 31 : 28}" fill="${SNOW}"/>${T(0, -39, n, n > 9 ? 42 : 48, { fill: INK })}`;
  const bottle = (c) => `${sh(`<path d="M-15 -212H15V-150Q38 -132 38 -104V0H-38V-104Q-38 -132 -15 -150Z" fill="${c}"/>`)}<rect x="-18" y="-226" width="36" height="20" fill="#c5452f"/><rect x="-38" y="-92" width="76" height="56" fill="${SNOW}"/>${T(0, -50, '?', 44, { fill: INK })}`;
  const pour = (d, c) => an('out', d + 0.95, an('drop', d - 0.1, `<rect class="f-tick" style="--d:${d + 0.35}s;--t:.62s" x="-5" y="-250" width="10" height="235" fill="#a9d0db"/>${at(172, -345, bottle(c), 0.86, -118)}`, { t: 0.4 }));
  const beam = (x, s, y) => `<path d="M${x - 100 * s} 60H${x + 100 * s}L${x + 250 * s} ${y}H${x - 250 * s}Z" fill="#f7e6b4" opacity=".2"/>`;
  const counter = (y, back) => `<path d="M60 ${y}H1540V${y + 32}H60Z" fill="#9a6640"/><path d="M60 ${y + 32}H1540V${back ? y + 92 : 800}H60Z" fill="#6d4429"/><path d="M60 ${y + 32}H1540V${y + 42}H60Z" fill="#57351f"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${120 + i * 124} ${y + 42}V${back ? y + 92 : 800}" stroke="#5f3a22" stroke-width="6"/>`).join('')}`;

  // Where everyone stands. Eight fit along one counter; more need a second one behind it.
  function places(n) {
    if (n > 8) { const per = Math.ceil(n / 2); const w = Math.min(214, 1290 / per); return Array.from({ length: n }, (_, k) => { const front = k >= n - per; const i = front ? k - (n - per) : k; const size = front ? per : n - per; return { x: 800 + (i - (size - 1) / 2) * w, y: front ? 600 : 372, w, s: Math.min(0.62, w / 200), front }; }); }
    const w = Math.min(330, 1300 / n); const s = Math.min(1.3, w / (n > 5 ? 205 : 236)); return Array.from({ length: n }, (_, k) => ({ x: 800 + (k - (n - 1) / 2) * w, y: TOP, w, s, front: true }));
  }
  const ASK = [['worry', 'shrug', 'oh'], ['one', 'think', 'shifty'], ['up', 'down', 'smile'], ['cross', 'shrug', 'flat'], ['', 'hold', 'smile'], ['worry', 'think', 'yuck']];
  // One person, by step. Their look depends only on where they stand, never on what's in the glass.
  function drinker(v, app, x, k, when) {
    const color = app.player(x.id).team.color; const who = (o) => person(color, k, { bob: false, ...o }); const [brow, pose, mood] = ASK[(k + v.round) % ASK.length];
    if (v.step === 'pour') return ['pour', who({ mood: 'smile', pose: 'down', brow: k % 2 ? 'up' : '' })];
    if (v.step === 'drink') return v.demo || k === v.at ? ['up', who({ mood: 'flat', pose: 'point' })] : x.empty ? ['had', who({ mood: ['flat', 'shifty', 'smile'][k % 3], pose: 'down', brow: k % 2 ? 'one' : '' })] : ['wait', who({ mood: 'shifty', pose: 'down', brow: 'worry' })];
    if (v.step === 'ask') return ['ask', who({ mood, pose, brow })];
    if (v.step === 'vote' || v.step === 'votes') return [v.step, who({ mood: ['flat', 'shifty', 'flat'][k % 3], pose: 'down', brow: ['', 'one', 'worry'][k % 3], look: [0, 1, -1][k % 3] })];
    return ['end', v.vodka.includes(x.n) ? turn(when, who({ mood: 'shifty', brow: 'worry' }), `<g class="f-hop" style="--d:${when}s">${who({ mood: 'oh', pose: 'cheer', brow: 'up' })}</g>`) : turn(when, who({ mood: 'flat' }), who({ mood: 'grin', pose: 'shrug', brow: 'up' }))];
  }
  // The whole picture. `last` is when the vodka comes out, in seconds.
  function bar(v, app) {
    const spots = places(v.glasses.length); const water = v.vodka ? v.glasses.filter((x) => !v.vodka.includes(x.n)) : []; const gap = water.length > 5 ? 0.3 : 0.6; const last = v.vodka ? 0.9 + water.length * gap + 0.7 : 0; const when = (x) => (v.vodka && v.vodka.includes(x.n) ? last : 0.9 + water.indexOf(x) * gap);
    const lit = v.step === 'drink' && !v.demo; const two = v.glasses.length > 8; const all = v.glasses.map((x, k) => ({ x, k, p: spots[k], up: lit && k === v.at }));
    // Each person is a picture of their own, so the browser can sway them without redrawing the room.
    const people = (list) => list.map(({ x, k, p, up }) => { const [key, art] = drinker(v, app, x, k, when(x)); const h = up ? 310 : 326; return `<svg class="vper ${up ? '' : 'sway'}" data-k="p${x.id}${up ? 'up' : ''}" viewBox="-180 -170 360 ${h}" style="left:${(p.x - 180 * p.s).toFixed(1)}px;top:${(p.y - 310 * p.s).toFixed(1)}px;width:${(360 * p.s).toFixed(1)}px;height:${(h * p.s).toFixed(1)}px;--b:${(-(k * 0.37) % 2.4).toFixed(2)}s"><g data-k="${key}">${art}</g></svg>`; }).join('');
    const cups = (list) => list.map(({ x, k, p }) => `<g data-k="g${k}">${at(p.x, p.y + 12, `<g class="${x.empty ? 'dry' : ''} ${v.step === 'drink' && (v.demo || k === v.at) ? 'sip' : lit && k === v.at - 1 ? 'down' : ''}">${v.step === 'pour' ? an('grow', 0.75 + k * 0.4, glass(x.n), { t: 0.01 }) : glass(x.n)}</g>`, p.s * 0.85)}</g>`).join('');
    const pouring = v.step === 'pour' ? all.map(({ k, p }) => at(p.x, p.y + 12, pour(0.8 + k * 0.4, ['#5b80a0', '#4c7a3d', '#7a3a52'][k % 3]), p.s * 0.85)).join('') : '';
    const tags = v.vodka ? all.map(({ x, p }) => (v.vodka.includes(x.n) ? at(p.x, p.y - 46 * p.s, stamp(0, 0, 'VODKA!', last, { size: Math.max(56, 88 * p.s) })) : at(p.x, p.y - 40 * p.s, tag(0, 0, 'Water', 'blue', { d: when(x), size: Math.max(34, 46 * p.s), w: Math.max(118, 176 * p.s) })))).join('') : '';
    const lamp = v.vodka ? an('fade', last - 0.1, v.vodka.map((n) => beam(spots[n - 1].x, spots[n - 1].s, spots[n - 1].y)).join(''), { t: 0.2 }) : '';
    const pic = (k, inner) => `<svg class="vbar" data-k="${k}" viewBox="0 0 1600 900">${inner}</svg>`; const inHole = (inner) => `<g clip-path="url(#v-hole)">${inner}</g>`;
    const row = (front) => all.filter((o) => o.p.front === front && !o.up); const now = all.find((o) => o.up); const end = v.step === 'points';
    // Whoever is drinking comes last, in front of the shade that dims everybody else.
    const spot = now ? pic('shade' + v.at, inHole(`<rect width="1600" height="${now.p.y}" fill="#0f1826" opacity=".5"/>${beam(now.p.x, now.p.s, now.p.y)}`)) + people([now]) + pic('cup' + v.at, cups([now])) : '';
    return { spots, last, html: `${pic('set', `${clip}${inHole(`${window.Film.films.vodka.set({})}<rect class="vshade ${v.vodka || end ? 'on' : ''}" width="1600" height="900" fill="#0f1826"/><g data-k="beam-${v.step}">${lamp}</g>`)}`)}${end ? '' : `${two ? people(row(false)) + pic('back', inHole(counter(372, true)) + cups(row(false))) : ''}${people(row(true))}${pic('front', `${inHole(counter(two ? 600 : TOP))}${cups(row(true))}<g data-k="pour-${v.step}">${inHole(pouring)}</g><g data-k="tags-${v.step}">${tags}</g>`)}${spot}`}${pic('edge', inHole(edge))}` };
  }
  window.VodkaArt = { bar };
})();
