/* Cut-paper pictures on a 100 by 100 board. Each piece is [colour, svg]; colours come from the page. */
(function () {
  'use strict';
  const wedge = (i, n, r) => { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI; return `<path d="M50 52L${50 + r * Math.sin(a)} ${52 - r * Math.cos(a)}A${r} ${r} 0 0 1 ${50 + r * Math.sin(b)} ${52 - r * Math.cos(b)}Z"/>`; };
  const line = (d, w) => `<path d="${d}" style="fill:none;stroke:var(--ink);stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"/>`;
  const face = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
  const ICONS = {
    vodka: [['a', '<path d="M24 14H76L69 90H31Z"/>'], ['c', '<path d="M27.500 40Q38 34 50 40T72.500 40L68 86H32Z"/>'], ['a', '<rect x="37" y="46" width="17" height="17" transform="rotate(14 45 54)"/><rect x="49" y="63" width="14" height="14" transform="rotate(-18 56 70)"/>']],
    heist: [['a', '<path d="M18 50H82V88H18Z"/>'], ['b', '<path d="M14 38H86V52Q80 62 74 52Q68 66 60 53Q52 64 44 53Q36 66 28 53Q20 62 14 52Z"/>'], ['c', '<circle cx="50" cy="27" r="11"/>'], ['ink', '<path fill-rule="evenodd" d="M20 66H80V72Q72 84 58 77L50 74L42 77Q28 84 20 72ZM32 69a6 4 0 1 0 .1 0ZM68 69a6 4 0 1 0 .1 0Z"/>']],
    bank: [['ink', '<path d="M22 92L34 10H42L30 92ZM62 92L54 10H62L70 92Z"/>'], ['a', '<path d="M34 24H60V31H33ZM32 42H62V49H31ZM29 60H65V67H28ZM27 77H67V84H26Z"/>'], ['b', '<circle cx="74" cy="34" r="19"/>'], ['a', '<path d="M71 23H77V45H71Z"/>']],
    price: [['a', '<path d="M12 34L46 12L88 50L54 90L12 56Z"/>'], ['c', '<circle cx="28" cy="37" r="7"/>'], ['ink', line('M64 47Q54 38 47 45Q42 52 52 57Q62 62 57 69Q50 75 41 65M56 36L46 78', 6)]],
    wheel: [...Array.from({ length: 10 }, (_, i) => [i % 2 ? 'a' : 'b', wedge(i, 10, 40)]), ['c', '<circle cx="50" cy="52" r="10"/>'], ['ink', '<path d="M42 3H58L50 22Z"/>']],
    jeopardy: Array.from({ length: 9 }, (_, i) => [i === 4 ? 'b' : i % 2 ? 'c' : 'a', `<rect x="${12 + (i % 3) * 27}" y="${14 + Math.floor(i / 3) * 26}" width="23" height="22"/>`]),
    pour: [['a', '<path d="M8 28L22 12L62 38Q74 46 82 44L88 50L80 60L74 55Q68 60 58 56L10 44Z"/>'], ['c', '<path d="M28 24L46 36L38 48L20 40Z"/>'], ['b', '<path d="M80 62Q90 76 80 80Q70 76 80 62ZM88 80Q96 91 88 94Q80 91 88 80Z"/>']],
    flip: [['a', '<path d="M50 26Q32 12 8 20V78Q32 70 50 84Z"/>'], ['c', '<path d="M50 26Q68 12 92 20V78Q68 70 50 84Z"/>'], ['b', '<path d="M50 26Q58 4 82 6L78 62Q60 62 50 84Z"/>']],
    stop: [['c', '<path d="M42 4H58V20H42ZM34 2H66V12H34Z"/>'], ['a', '<circle cx="50" cy="56" r="38"/>'], ['c', '<path d="M50 18A38 38 0 1 0 88 56A38 38 0 0 0 50 18ZM50 27A29 29 0 1 1 21 56A29 29 0 0 1 50 27Z" fill-rule="evenodd"/>'], ['b', '<path d="M50 56V32A24 24 0 0 1 73 63Z"/>'], ['ink', '<circle cx="50" cy="56" r="5"/>']],
    flash: [['b', '<path d="M56 4L22 54H45L36 96L78 40H54Z"/>'], ['a', '<path d="M14 14H22V6H30V14H38V22H30V30H22V22H14Z"/>'], ['ink', '<path d="M68 74H94V82H68Z"/>']],
    higher: [['b', '<path d="M30 8L56 42H40V62H20V42H4Z"/>'], ['c', '<path d="M70 92L44 58H60V38H80V58H96Z"/>']],
    friends: [['a', '<path d="M8 16Q30 6 52 16V46Q50 68 30 76Q10 68 8 46Z"/>'], ['b', '<path d="M48 34Q70 24 92 34V64Q90 86 70 94Q50 86 48 64Z"/>'], ['ink', line('M20 34H24M38 34H42M20 50Q30 60 41 50M60 52H64M78 52H82M60 76Q70 65 81 76', 6)]],
    brain: [['a', '<path d="M6 40Q6 12 34 12Q50 12 56 26Q62 40 50 50V66H18V56Q6 52 6 40Z"/>'], ['b', '<path d="M94 56Q94 30 66 30Q50 30 46 44Q42 58 52 66V86H82V72Q94 68 94 56Z"/>'], ['ink', line('M40 48H60M40 58H60', 6)]],
    snow: [['a', face(50, 66, 26) + face(50, 30, 18)], ['b', '<path d="M50 30L82 36L50 38Z"/>'], ['ink', face(43, 26, 3) + face(56, 26, 3) + face(50, 58, 3) + face(50, 70, 3) + '<path d="M30 14H70V19H30ZM38 -4H62V15H38Z"/>']],
  };
  const LIGHT = { a: '#f7f7f4', b: '#c5452f', c: '#2f7a78', ink: '#26303a' };
  window.Icon = (id, colors) => { const c = { ...LIGHT, ...colors }; return `<svg class="icon" viewBox="0 0 100 100" aria-hidden="true" style="--ink:${c.ink}">${(ICONS[id] || []).map(([k, s]) => `<g fill="${c[k]}">${s}</g>`).join('')}</svg>`; };
  window.Icon.has = (id) => id in ICONS;
  // Right and wrong always look different, not only in colour.
  window.Mark = (ok) => (ok ? '<svg class="mark ok" viewBox="0 0 40 40" aria-label="Right"><path d="M6 21L16 31L35 9" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '<svg class="mark no" viewBox="0 0 40 40" aria-label="Wrong"><path d="M9 9L31 31M31 9L9 31" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>');
})();
