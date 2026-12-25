/* The paper book, drawn on a canvas. The big screen and the phones share it, so everyone has the same book.
 * FlipArt.paint(canvas, { color, title, font, open, leaves, read, ribbon })
 *   open    0 shut, 1 lying open          leaves  turning leaves, each from 0 (on the right) to 1 (on the left)
 *   read    0 to 1, how much of the paper is on the left          ribbon  a bookmark hangs out of the shut book
 *   number  the page number to show, faded by `faint` (0 to 1)    big, lost  see below */
(() => {
  const W = 540; const H = 420; const OX = 270; const OY = 214; // the drawing's own units; the spine is at 0, 0
  const PAPER = '#efe6d2'; const LEAF = '#fbf6e8'; const BACK = '#f1e7ce'; const EDGE = '#d5c8a8'; const LINE = '#cdbf9c'; const LAMP = '#f2b843'; const SNOW = '#f5f6f3';
  const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

  // One sheet of paper held at the spine. u: 0 lies on the right, 1 on the left; in between it stands up and bends.
  function sheet(u, w = 214) {
    const x = w * Math.cos(Math.PI * u); const up = Math.sin(Math.PI * u); const cx = x * 0.42 + 58 * up; const lift = 40 * up; const mix = (f, a, b, c) => (1 - f) * (1 - f) * a + 2 * f * (1 - f) * b + f * f * c;
    const top = [-150, -176 - lift * 0.55, -154 - lift]; const foot = [140, 116 + lift * 0.3, 136 + lift * 0.42];
    return { x, up, outline(c) { c.beginPath(); c.moveTo(0, top[0]); c.quadraticCurveTo(cx, top[1], x, top[2]); c.lineTo(x, foot[2]); c.quadraticCurveTo(cx, foot[1], 0, foot[0]); c.closePath(); }, at: (f, v) => { const a = mix(f, ...top); const b = mix(f, ...foot); return [mix(f, 0, cx, x), a + (b - a) * v]; } };
  }
  function fill(c, s, color, edge = EDGE) { s.outline(c); c.fillStyle = color; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 2; c.stroke(); } }
  // A bent sheet, strip by strip: where it curls over, its other side shows.
  function curl(c, s) {
    c.lineWidth = 1; for (let k = 0; k < 8; k++) { const [a, b, d, e] = [s.at(k / 8, 0), s.at((k + 1) / 8, 0), s.at((k + 1) / 8, 1), s.at(k / 8, 1)]; c.fillStyle = c.strokeStyle = b[0] >= a[0] ? LEAF : BACK; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.lineTo(...e); c.closePath(); c.fill(); c.stroke(); }
    c.strokeStyle = EDGE; c.lineWidth = 2; for (const v of [0, 1]) { c.beginPath(); for (let k = 0; k <= 8; k++) c.lineTo(...s.at(k / 8, v)); c.stroke(); } c.beginPath(); c.moveTo(...s.at(1, 0)); c.lineTo(...s.at(1, 1)); c.stroke();
  }
  // Seven lines of print, wherever the sheet has bent to.
  function print(c, s) { c.strokeStyle = LINE; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const v = 0.14 + i * 0.098; c.beginPath(); for (let k = 0; k <= 6; k++) { const [x, y] = s.at(0.16 + (i === 6 ? 0.42 : 0.7) * (k / 6), v); if (k) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } c.lineCap = 'butt'; }
  const board = (c, s, dy = 0) => { c.beginPath(); c.moveTo(0, -172 + dy); c.quadraticCurveTo(s * 118, -172 + dy, s * 238, -161 + dy); c.lineTo(s * 238, 160 + dy); c.quadraticCurveTo(s * 118, 149 + dy, 0, 149 + dy); c.closePath(); };
  // Half of the open book: the cover, the paper lying on it, and the page on top.
  function half(c, s, color, sheets) { board(c, s); c.fillStyle = color; c.fill(); for (let k = sheets; k > 0; k--) fill(c, sheet(s > 0 ? 0 : 1, 213 + k * 3), k % 2 ? '#e4d8ba' : PAPER); const top = sheet(s > 0 ? 0 : 1); fill(c, top, PAPER); print(c, top); }

  function title(c, text, font) {
    const words = String(text).split(' '); let size = 46; let rows = []; const set = () => { c.font = `${/Londrina/.test(font) ? 900 : 400} ${size}px ${font}`; rows = []; words.forEach((w) => { const joined = rows.length ? rows.at(-1) + ' ' + w : w; if (rows.length && c.measureText(joined).width <= 168) rows[rows.length - 1] = joined; else rows.push(w); }); };
    set(); while (size > 20 && (rows.length * size * 1.02 > 168 || rows.some((r) => c.measureText(r).width > 168))) { size -= 2; set(); }
    c.fillStyle = SNOW; c.textAlign = 'center'; c.textBaseline = 'middle'; rows.forEach((r, i) => c.fillText(r, 128, -56 + (i - (rows.length - 1) / 2) * size * 1.02));
  }
  // The front cover, seen while the book is shut or just opening.
  function front(c, o) {
    const w = Math.cos(Math.PI * o.open); const lift = 34 * Math.sin(Math.PI * o.open); const shut = 1 - Math.min(1, o.open * 2); c.save(); c.transform(w, -lift / 238, 0, 1, -7 * shut, -11 * shut);
    board(c, 1); c.fillStyle = o.color; c.fill(); c.beginPath(); c.moveTo(0, -172); c.lineTo(20, -171); c.lineTo(20, 149); c.lineTo(0, 149); c.closePath(); c.fillStyle = shade(o.color, 0.74); c.fill();
    c.strokeStyle = LAMP; c.lineWidth = 5; c.beginPath(); c.moveTo(34, -156); c.lineTo(222, -148); c.lineTo(222, 143); c.lineTo(34, 135); c.closePath(); c.stroke();
    if (o.title) title(c, o.title, o.font || 'sans-serif');
    c.strokeStyle = LAMP; c.lineWidth = 7; c.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4; const r = k % 2 ? 19 : 28; c.beginPath(); c.moveTo(128 - r * Math.sin(a), 84 - r * Math.cos(a)); c.lineTo(128 + r * Math.sin(a), 84 + r * Math.cos(a)); c.stroke(); } c.lineCap = 'butt'; c.restore();
  }

  function paint(canvas, o) {
    const box = canvas.getBoundingClientRect(); if (!box.width) return; const k = Math.min(2.5, window.devicePixelRatio || 1); const w = Math.round(box.width * k); const h = Math.round(box.height * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext('2d'); const scale = Math.min(w / W, h / H); const open = o.open; const read = o.read ?? 0.5; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(scale, 0, 0, scale, w / 2 + (OX - W / 2) * scale, h / 2 + (OY - H / 2) * scale);
    c.translate(-119 * (1 - open), 0); const left = Math.max(0, -Math.cos(Math.PI * open));
    // Its paper shadow on the table.
    c.save(); c.translate(9, 15); c.fillStyle = 'rgba(4,12,22,.42)'; board(c, 1); c.fill(); if (left) { c.save(); c.scale(left, 1); board(c, -1); c.fill(); c.restore(); } c.restore();
    if (o.ribbon && open < 0.5) { c.fillStyle = o.color === '#c5452f' ? LAMP : '#c5452f'; c.beginPath(); c.moveTo(150, 130); c.lineTo(182, 130); c.lineTo(182, 203); c.lineTo(166, 189); c.lineTo(150, 203); c.closePath(); c.fill(); }
    half(c, 1, open < 1 ? shade(o.color, 0.86) : o.color, 1 + Math.round(6 * (1 - read)));
    if (left) { c.save(); c.transform(left, (34 * Math.sin(Math.PI * open)) / 238, 0, 1, 0, 0); half(c, -1, o.color, 1 + Math.round(6 * read)); c.restore(); }
    if (open > 0.5) { c.strokeStyle = '#b7a884'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -150); c.lineTo(0, 140); c.stroke(); }
    // Leaves in the air. On the right the one that left first is on top; on the left it lies underneath.
    const leaves = (o.leaves || []).filter((u) => u > 0 && u < 1); const flying = [...leaves.filter((u) => u <= 0.5).sort((a, b) => a - b), ...leaves.filter((u) => u > 0.5).sort((a, b) => b - a)];
    flying.forEach((u) => { const s = sheet(u); c.save(); c.beginPath(); c.rect(-232, -168, 464, 320); c.clip(); c.translate(u < 0.5 ? 15 : -11, 9); s.outline(c); c.fillStyle = 'rgba(70,48,16,.2)'; c.fill(); c.restore(); curl(c, s); if (Math.abs(s.x) > 50) print(c, s); });
    if (open < 0.5) front(c, o);
    // The page number sits on a round of white paper: in the corner of the page, or across the whole page if it's `big`.
    const type = (size) => { c.font = `${/Londrina/.test(o.font) ? 900 : 400} ${size}px ${o.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; };
    if (open > 0.98 && o.number && (o.faint ?? 1) > 0) { c.globalAlpha = o.faint ?? 1; type(o.big ? 104 : 60); const [x, y] = o.big ? [106, -6] : [150, 78]; const r = o.big ? 92 : 48; c.fillStyle = 'rgba(70,48,16,.28)'; c.beginPath(); c.arc(x + 5, y + 8, r, 0, 7); c.fill(); c.fillStyle = SNOW; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = LINE; c.lineWidth = 3; c.stroke(); c.fillStyle = '#26303a'; c.fillText(o.number, x, y + (o.big ? 6 : 3)); c.globalAlpha = 1; }
    if (open > 0.98 && o.lost) { c.globalAlpha = o.lost; c.fillStyle = '#b3372a'; type(120); c.fillText('?', 154, 70); c.globalAlpha = 1; }
  }
  const ease = (x) => { const t = Math.max(0, Math.min(1, x)); return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t); };
  window.FlipArt = { paint, ease, W, H };
})();
