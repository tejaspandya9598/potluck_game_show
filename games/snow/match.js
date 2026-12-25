'use strict';
/* Do two typed answers mean the same thing? Forgives case, spaces, punctuation, plurals, the/a/an and small typos in longer words.
 * When in doubt it says no: the host can always merge two answers, but a wrong merge is easy to miss. */
const ODD = { men: 'man', women: 'woman', children: 'child', people: 'person', mice: 'mouse', geese: 'goose', feet: 'foot', teeth: 'tooth', elves: 'elf', knives: 'knife', lives: 'life', wives: 'wife', leaves: 'leaf', loaves: 'loaf', shelves: 'shelf', scarves: 'scarf', thieves: 'thief', wolves: 'wolf', halves: 'half', calves: 'calf', snowmen: 'snowman', oxen: 'ox' };
const words = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’‘`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const bare = (list) => { const out = list.filter((w) => !['the', 'a', 'an'].includes(w)); return out.length ? out : list; };

// Everything a word could be the plural of, and the word itself.
function singles(w) {
  const out = [w]; if (Object.hasOwn(ODD, w)) out.push(ODD[w]);
  if (w.length > 3 ? /[^s]s$/.test(w) : /^[^aeiou]{2}s$/.test(w)) out.push(w.slice(0, -1));
  if (w.length > 4 && /(s|x|z|ch|sh|o)es$/.test(w)) out.push(w.slice(0, -2)); if (w.length > 4 && /ies$/.test(w)) out.push(w.slice(0, -3) + 'y'); return out;
}
// One slip of the thumb: a letter missing, doubled or swapped with its neighbour. A changed letter only counts in long words,
// because it is usually a different word: batter and butter, shipping and shopping.
function slip(a, b) {
  if (/\d/.test(a + b) || a[0] !== b[0]) return false; const [s, l] = a.length <= b.length ? [a, b] : [b, a]; if (s.length < 5 || l.length - s.length > 1) return false;
  let i = 0; while (i < s.length && s[i] === l[i]) i += 1;
  if (l.length > s.length) return s.slice(i) === l.slice(i + 1);
  if (s[i] === l[i + 1] && s[i + 1] === l[i] && s.slice(i + 2) === l.slice(i + 2)) return true;
  return s.length >= 9 && s.slice(i + 1) === l.slice(i + 1);
}
const sameWord = (a, b) => { if (a === b) return true; const x = singles(a); const y = singles(b); return x.some((p) => y.some((q) => p === q || slip(p, q))); };
function same(a, b) {
  const x = bare(words(a)); const y = bare(words(b)); if (!x.length || !y.length) { const p = String(a ?? '').trim(); return p !== '' && p === String(b ?? '').trim(); }
  return sameWord(x.join(''), y.join('')) || (x.length === y.length && x.every((w, i) => sameWord(w, y[i])));
}
// Puts matching answers together. Takes [{ id, text }], gives [[id, id], [id]] in the order they came.
function group(rows) { const out = []; rows.forEach((r) => { const hits = out.filter((g) => g.some((o) => same(o.text, r.text))); if (!hits.length) out.push([r]); else { hits[0].push(r); hits.slice(1).forEach((h) => { hits[0].push(...h); out.splice(out.indexOf(h), 1); }); } }); return out.map((g) => g.map((r) => r.id)); }
module.exports = { same, group, words };
