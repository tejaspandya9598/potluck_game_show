/* The cut-paper street: one house per game, the town hall for the finale. Drawn once, then only its doors change. */
(function () {
  'use strict';
  const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(77);
  const ROOFS = {
    tri: (w, g) => [[0, g], [w / 2, 0], [w, g]],
    step: (w, g) => { const p = []; const n = 4, sx = (w * 0.4) / n, sy = g / n; for (let i = 0; i < n; i++) { p.push([sx * i, g - sy * i], [sx * i, g - sy * (i + 1)]); if (i < n - 1) p.push([sx * (i + 1), g - sy * (i + 1)]); } return p.concat(p.slice().reverse().map(([x, y]) => [w - x, y])); },
    neck: (w, g) => [[0, g], [w * 0.06, g * 0.72], [w * 0.22, g * 0.66], [w * 0.27, g * 0.22], [w * 0.5, 0], [w * 0.73, g * 0.22], [w * 0.78, g * 0.66], [w * 0.94, g * 0.72], [w, g]],
    flat: (w, g) => [[-6, g], [-6, g * 0.74], [w * 0.2, g * 0.74], [w * 0.2, g * 0.42], [w * 0.8, g * 0.42], [w * 0.8, g * 0.74], [w + 6, g * 0.74], [w + 6, g]],
    lean: (w, g) => [[0, g * 0.85], [w * 0.32, 0], [w, g]],
  };
  const pts = (a) => a.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L');
  const WALL = { rose: '#d38d84', sage: '#4e877b', plum: '#7a3a52', sky: '#5b80a0', ochre: '#cf8829', brick: '#b2432e', bone: '#d8dcd6', pine: '#2f6d63', clay: '#c26a4a', ink: '#3a4754' };
  const PLOTS = [ // back row, either side of the town hall, then the front row
    { x: 26, base: 486, w: 164, h: 244, g: 76, r: 'neck', c: 'rose', d: '#7a2f45' }, { x: 222, base: 496, w: 168, h: 218, g: 68, r: 'tri', c: 'sage', d: '#c5452f' }, { x: 420, base: 498, w: 164, h: 232, g: 70, r: 'flat', c: 'clay', d: '#26303a' },
    { x: 1016, base: 498, w: 164, h: 236, g: 78, r: 'step', c: 'plum', d: '#d18a2a' }, { x: 1212, base: 494, w: 164, h: 220, g: 62, r: 'lean', c: 'bone', d: '#2f7a78' }, { x: 1408, base: 484, w: 166, h: 232, g: 60, r: 'flat', c: 'sky', d: '#26303a' },
    { x: 28, base: 780, w: 176, h: 246, g: 70, r: 'step', c: 'ochre', d: '#2f7a78' }, { x: 251, base: 786, w: 172, h: 224, g: 56, r: 'flat', c: 'brick', d: '#26303a' }, { x: 472, base: 791, w: 178, h: 224, g: 58, r: 'lean', c: 'bone', d: '#c5452f' }, { x: 698, base: 792, w: 174, h: 242, g: 70, r: 'neck', c: 'pine', d: '#d18a2a' },
    { x: 922, base: 788, w: 176, h: 228, g: 64, r: 'tri', c: 'sky', d: '#7a2f45' }, { x: 1147, base: 786, w: 174, h: 226, g: 56, r: 'flat', c: 'rose', d: '#2f7a78' }, { x: 1370, base: 778, w: 178, h: 242, g: 72, r: 'step', c: 'clay', d: '#3a4754' }];
  const DOOR = [[98, 104], [116, 118]];
  const hole = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#8a4d12"/><rect x="${x + 3}" y="${y + 4}" width="${w - 3}" height="${h - 4}" fill="#ffcf62"/><path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h * 0.45}H${x + w}" stroke="${c}" stroke-width="4"/>`;
  function windows(i, w, wy, wh, c) {
    const arch = (ax, aw) => { const p = (dx, dy) => `M${ax + dx} ${wy + wh}V${wy + aw / 2 + dy}a${aw / 2 - dx / 2} ${aw / 2 - dx / 2} 0 0 1 ${aw - dx} 0V${wy + wh}Z`; return `<path d="${p(0, 0)}" fill="#8a4d12"/><path d="${p(3, 4)}" fill="#ffcf62"/><path d="M${ax + aw / 2} ${wy}V${wy + wh}" stroke="${c}" stroke-width="4"/>`; };
    const round = (rx, rr) => { const y = wy + wh / 2 - 2; return `<circle cx="${rx}" cy="${y}" r="${rr}" fill="#8a4d12"/><circle cx="${rx + 2}" cy="${y + 3}" r="${rr - 2.5}" fill="#ffcf62"/><path d="M${rx - rr} ${y}H${rx + rr}M${rx} ${y - rr}V${y + rr}" stroke="${c}" stroke-width="4"/>`; };
    const kind = i % 4; let s = '';
    if (kind === 0) for (let k = 0; k < 3; k++) s += hole(w * (0.14 + k * 0.27), wy, w * 0.18, wh, c);
    if (kind === 1) s = arch(w * 0.16, w * 0.2) + arch(w * 0.64, w * 0.2) + round(w * 0.5, w * 0.085);
    if (kind === 2) s = round(w * 0.24, w * 0.1) + round(w * 0.5, w * 0.1) + round(w * 0.76, w * 0.1);
    if (kind === 3) s = arch(w * 0.14, w * 0.16) + arch(w * 0.42, w * 0.16) + arch(w * 0.7, w * 0.16);
    if (i === 7) s += `<path d="M${w * 0.7} ${wy + wh}v-14l3 -8 5 5h6l5 -5 3 8v14Z" fill="#26303a"/>`; // somebody's cat, watching the snow
    return s;
  }
  function house(o, i) {
    const { x, base, w, h, g, r } = o; const c = WALL[o.c]; const [dw, dh] = DOOR[i < 6 ? 0 : 1]; const top = ROOFS[r](w, g); const body = `M0 ${h}L${pts(top)}L${w} ${h}Z`; const wy = g + 10; const wh = Math.max(24, h - g - dh - 32);
    let lights = ''; const gy = h - dh - 12; for (let k = 0; k <= 7; k++) { const t = k / 7; lights += `<circle class="bulb b${(k + i) % 4}" cx="${8 + t * (w - 16)}" cy="${gy + Math.sin(t * Math.PI) * 9 + 1}" r="5"/>`; }
    const chx = r === 'tri' || r === 'lean' ? w * 0.74 : 0; const chim = chx ? `<path d="M${chx} ${g * 0.9}V-2h22V${g}Z" fill="#6b4630"/><path d="M${chx - 4} -4h30" stroke="#f3f6f6" stroke-width="11" stroke-linecap="round"/>` : '';
    return `<div class="hs" data-n="${i + 1}" style="left:${x}px;top:${base - h}px;width:${w}px;height:${h}px"><svg class="cardy" width="${w}" height="${h}">${chim}<path d="${body}" fill="#fff" opacity=".5" transform="translate(-2 -2)"/><path d="${body}" fill="${c}"/>${windows(i, w, wy, wh, c)}<path d="M8 ${gy - 4}Q${w / 2} ${gy + 15} ${w - 8} ${gy - 4}" fill="none" stroke="#26303a" stroke-width="2.5"/>${lights}
      <path d="M${pts(top)}" fill="none" stroke="#8fa3b1" stroke-width="13" stroke-linejoin="round" stroke-linecap="round" transform="translate(1 4)"/><path d="M${pts(top)}" fill="none" stroke="#f3f6f6" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/></svg>
      <div class="dr" style="left:${(w - dw) / 2}px;top:${h - dh}px;width:${dw}px;height:${dh}px;--dc:${o.d};--fs:${dh * 0.62}px"><div class="ic"></div><div class="flap"><i class="f">${i + 1}</i><i class="b"></i></div></div><div class="sign" style="top:${h - dh - 38}px"></div><div class="best" style="top:${h - 26}px"></div></div>`;
  }
  const tree = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" class="cardy"><path d="M-7 0V-30H7V0Z" fill="#6b4630"/><path d="M0 -190L44 -112H24L62 -58H34L74 -16H-74L-34 -58H-62L-24 -112H-44Z" fill="${c}"/><path d="M0 -190L44 -112H24L62 -58H34L74 -16H0Z" fill="#000" opacity=".13"/></g>`;
  const hill = (d, c, hi) => `<g class="cardy"><path d="${d}" fill="${hi}" transform="translate(0 -3)"/><path d="${d}" fill="${c}"/></g>`;
  const sheet = (inner) => `<svg width="1640" height="940" viewBox="-20 -20 1640 940">${inner}</svg>`;
  const tower = `<div class="hs hall" style="left:668px;top:30px;width:264px;height:480px"><svg class="cardy" width="264" height="480"><path d="M0 480V236H54V150H40L132 0L224 150H210V236H264V480Z" fill="#fff" opacity=".5" transform="translate(-2 -2)"/><path d="M0 480V236H54V150H210V236H264V480Z" fill="#8c98a3"/><path d="M40 150L132 0L224 150Z" fill="#26303a"/>
    <path d="M40 152L132 2L224 152" fill="none" stroke="#f3f6f6" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><path d="M-4 236H54M210 236H268" stroke="#f3f6f6" stroke-width="13" stroke-linecap="round"/><circle cx="132" cy="196" r="36" fill="#8a4d12"/><circle cx="134" cy="199" r="33" fill="#ffcf62"/><g class="hands" stroke="#26303a" stroke-width="6" stroke-linecap="round"><path class="hr" d="M132 196V178"/><path class="mi" d="M132 196V171"/></g>${[18, 210].map((x) => hole(x, 262, 36, 52, '#8c98a3')).join('')}
    <path d="M62 480V330Q132 262 202 330V480Z" fill="#7a2f45"/><path d="M132 298V480" stroke="#4e1c2c" stroke-width="4"/><g class="ribbon"><path d="M62 392H202V414H62Z" fill="#d18a2a"/><path d="M132 403Q92 366 84 394Q84 420 132 403Q172 366 180 394Q180 420 132 403Z" fill="#e2a03b"/><path d="M128 404L108 446L124 438L134 408L146 440L160 444L138 402Z" fill="#d18a2a"/></g></svg><div class="sign on" style="top:438px">The finale</div></div>`;
  const letters = (t, x, y) => `<div class="big" style="left:${x}px;top:${y}px">${[...t].map((ch) => `<span style="transform:translateY(${(rnd() * 12 - 6).toFixed(1)}px) rotate(${(rnd() * 7 - 3.5).toFixed(1)}deg)">${ch}</span>`).join('')}</div>`;

  let root; let lays = []; let snow = null; let raf = 0; let shown = true;
  const Street = { WALL, plot: (n) => PLOTS[n - 1] };
  Street.mount = (el) => {
    root = el; root.innerHTML = `<div class="lay" data-z="2">${sheet(`<circle cx="1010" cy="246" r="62" fill="#142b42"/><circle cx="1014" cy="252" r="57" fill="#f6dc93"/>` + hill('M-20 400Q180 270 420 372T900 330T1300 372T1640 300V960H-20Z', '#3f6a8c', '#7d9db6'))}</div><canvas class="flakes" width="1600" height="900"></canvas>
      <div class="lay" data-z="4">${sheet(hill('M-20 480Q260 414 560 464T1100 456T1640 464V960H-20Z', '#c9d7de', '#fff') + tree(206, 496, 0.62, '#2b5f5a') + tree(404, 498, 0.7, '#24504f') + tree(622, 498, 0.98, '#2b5f5a') + tree(978, 498, 0.98, '#24504f') + tree(1198, 498, 0.66, '#2b5f5a') + tree(1394, 494, 0.7, '#24504f'))}</div><div class="lay" data-z="5"><div class="in">${tower}${PLOTS.slice(0, 6).map((o, i) => house(o, i)).join('')}</div></div>
      <div class="lay" data-z="8">${sheet(hill('M-20 512Q240 484 520 520T1120 516T1640 500V960H-20Z', '#dde7ea', '#fff') + tree(228, 794, 0.66, '#2f6d63') + tree(448, 794, 0.58, '#24504f') + tree(674, 797, 0.68, '#2f6d63') + tree(897, 797, 0.6, '#24504f') + tree(1122, 795, 0.68, '#2f6d63') + tree(1346, 792, 0.6, '#24504f'))}</div><div class="lay" data-z="10"><div class="in">${PLOTS.slice(6).map((o, i) => house(o, i + 6)).join('')}</div></div>
      <div class="lay" data-z="14">${sheet(hill('M-20 794Q300 768 640 796T1240 790T1640 780V960H-20Z', '#eef3f4', '#fff'))}</div>${letters('CHRISTMAS', 60, 52)}${letters('SHOWDOWN', 1070, 52)}`;
    lays = [...root.querySelectorAll('.lay')]; const cv = root.querySelector('canvas'); const g = cv.getContext('2d'); const fl = Array.from({ length: 54 }, () => ({ x: rnd() * 1600, y: rnd() * 900, r: 3 + rnd() * 7, v: 26 + rnd() * 34, p: rnd() * 7 }));
    snow = (t, dt) => { g.clearRect(0, 0, 1600, 900); fl.forEach((f) => { f.y += f.v * dt; if (f.y > 915) { f.y = -15; f.x = rnd() * 1600; } const x = f.x + Math.sin(t / 1700 + f.p) * 20; g.fillStyle = 'rgba(8,18,30,.32)'; g.beginPath(); g.arc(x + 1.5, f.y + 3.5, f.r, 0, 7); g.fill(); g.fillStyle = '#f1f4f4'; g.beginPath(); g.arc(x, f.y, f.r, 0, 7); g.fill(); }); };
    let last = 0; const loop = (t) => { raf = requestAnimationFrame(loop); if (!shown || document.documentElement.classList.contains('mini')) { last = t; return; } const dt = Math.min(0.05, (t - last) / 1000); last = t; snow(t, dt); const c = Math.sin(t / 4600) * 0.25; lays.forEach((l) => { l.style.transform = `translateX(${(-c * l.dataset.z * 1.6).toFixed(2)}px)`; }); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    const tell = () => { const d = new Date(); root.querySelector('.hr').setAttribute('transform', `rotate(${(d.getHours() % 12) * 30 + d.getMinutes() / 2} 132 196)`); root.querySelector('.mi').setAttribute('transform', `rotate(${d.getMinutes() * 6} 132 196)`); }; tell(); setInterval(tell, 20000);
  };
  Street.show = (on) => { shown = on; root.style.display = on ? '' : 'none'; };
  function open(h, id, name, crumbs) {
    const d = h.querySelector('.dr'); if (d.classList.contains('open')) return; h.querySelector('.ic').innerHTML = window.Icon(id); h.querySelector('.sign').textContent = name; d.classList.add('open'); h.querySelector('.sign').classList.add('on'); if (!crumbs) return;
    for (let i = 0; i < 14; i++) { const c = document.createElement('div'); c.className = 'crumb'; c.style.left = d.offsetWidth - 3 + 'px'; c.style.top = Math.random() * d.offsetHeight + 'px'; d.appendChild(c); c.animate([{ transform: 'none' }, { transform: `translate(${10 + Math.random() * 46}px,${-20 - Math.random() * 30}px) rotate(180deg)`, offset: 0.35 }, { transform: `translate(${20 + Math.random() * 60}px,${120 + Math.random() * 60}px) rotate(500deg)`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'ease-in' }).onfinish = () => c.remove(); }
  }
  Street.update = (s) => {
    const G = s.game; const lit = (id) => s.teams.find((t) => t.id === id);
    for (let n = 1; n <= PLOTS.length; n++) {
      const h = root.querySelector(`.hs[data-n="${n}"]`); const d = s.doors.find((x) => x.n === n); const active = G && G.door === n; h.classList.toggle('empty', s.phase !== 'setup' && !d); h.classList.toggle('done', !!d && d.state === 'done');
      if (d && d.state === 'done') open(h, d.game, d.name, false); else if (active) open(h, G.id, G.name, true); else { h.querySelector('.dr').classList.remove('open'); h.querySelector('.sign').classList.remove('on'); }
      const best = d ? d.best.map(lit).filter(Boolean) : []; h.querySelector('.best').innerHTML = best.map((t) => `<i class="t-${t.color}" title="${window.esc(t.name)}"></i>`).join('');
    }
    root.querySelector('.hall').classList.toggle('untied', s.finale.state === 'done' || (!!G && G.size === 'finale'));
    // When a door opens, the street leans in towards that house.
    const at = G && G.stage === 'door' ? (G.door ? PLOTS[G.door - 1] : { x: 668, base: 510, w: 264, h: 480 }) : null; root.style.transformOrigin = at ? `${at.x + at.w / 2}px ${Math.min(760, at.base - 60)}px` : '50% 50%'; root.classList.toggle('lean', !!at);
  };
  window.Street = Street;
})();
