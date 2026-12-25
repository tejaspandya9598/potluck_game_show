'use strict';
/* Do two typed answers mean the same thing? Forgives capitals, spaces, punctuation, plurals, the/a/an and one small typo in a word of five letters or more.
 * When in doubt it says no: the host can always merge two answers, but a wrong match is easy to miss. */
const ODD = { men: 'man', women: 'woman', children: 'child', people: 'person', mice: 'mouse', geese: 'goose', feet: 'foot', teeth: 'tooth', elves: 'elf', knives: 'knife', lives: 'life', wives: 'wife', leaves: 'leaf', loaves: 'loaf', shelves: 'shelf', scarves: 'scarf', thieves: 'thief', wolves: 'wolf', halves: 'half', calves: 'calf', snowmen: 'snowman', oxen: 'ox', quizzes: 'quiz' };
const WHOLE = new Set(['news', 'goods', 'christmas']); // not the plural of anything
// Real words that are one slip of the thumb apart. They are never taken for each other.
const APART = new Set(`angel/angle arrest/armrest bacon/beacon baker/banker baker/barker baker/beaker baking/banking baking/barking banana/bandana bathing/bating batter/battler beach/bleach beach/breach beast/breast biker/bicker biting/biking
bitter/biter boating/boasting boiler/broiler border/boarder bother/brother breath/breadth bride/bridge bride/bridle bunch/brunch burger/burgher camper/caper canon/cannon canon/canyon caring/carving carton/cartoon casual/causal chase/chaise cider/cinder
cleaner/cleanser clever/cleaver coaster/caster comic/cosmic complaint/compliant contact/contract cooking/crooking corner/coroner couch/crouch country/county coupe/couple cover/clover crate/create curse/course daring/darling dairy/diary defective/detective
desert/dessert diner/dinner diver/driver diving/driving dragon/dragoon dying/drying dying/dyeing emotion/emoticon expensive/extensive farming/framing fasting/feasting father/farther father/feather fiance/finance fiction/friction fiend/friend
fight/flight fight/fright fighting/frighting flying/fling fried/friend galley/gallery garage/garbage grater/greater grater/granter hater/hatter hater/heater hating/hatting hating/heating heart/hearth horse/hoarse hotel/hostel hunter/haunter hunting/haunting
infection/injection infection/inflection jokey/jockey lather/leather layer/lawyer loner/longer lover/louver lunch/launch lying/laying maker/marker making/marking manger/manager marital/martial married/marred mating/matting medal/medial metal/mental miner/minter money/monkey moose/morose moral/mortal morning/mourning
mouse/mousse panty/pantry paper/pamper paper/pauper party/parity party/partly parting/partying pasty/pastry patent/patient paying/playing paying/praying payer/player payer/prayer peach/preach peasant/pheasant peasant/pleasant piece/pierce pizza/piazza place/palace place/plaice
planing/planning plant/planet plant/plaint plate/palate poker/porker potion/portion potter/plotter power/powder preset/present price/prince procession/profession projector/protector purse/pursue quiet/quite resolution/revolution roster/roaster roster/rooster runway/runaway sacred/scared salon/salmon salon/saloon sandal/scandal
saving/shaving saying/slaying saying/staying saying/swaying scare/scarce sending/spending sender/slender sender/spender silver/sliver singer/stinger singer/swinger singing/signing singing/stinging singing/swinging single/shingle sinner/spinner sipping/shipping sipping/skipping sipping/slipping sipping/snipping
sitting/slitting sitting/spitting slipper/sipper slipper/skipper smile/simile snoring/snorting snorer/snorter solder/soldier spice/splice spout/sprout stable/stale stain/saint stain/strain staring/starring staring/starting stare/starve state/statue steak/streak steam/stream steaming/streaming sting/string stoking/stocking
striper/stripper taking/talking taking/tanking taster/toaster tasting/toasting there/three through/though tiger/trigger tipping/tripping tired/tried towel/trowel trail/trial treat/threat tread/thread trout/tout tying/trying united/untied waiter/water waking/walking whining/wining wining/winning`.split(/\s+/).flatMap((p) => [p, p.split('/').reverse().join('/')]));
const words = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/['’‘`]/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const bare = (list) => { const out = list.filter((w) => !['the', 'a', 'an'].includes(w)); return out.length ? out : list; };

// The word itself and everything it could be the plural of.
function singles(w) {
  const out = [w]; if (Object.hasOwn(ODD, w)) out.push(ODD[w]); if (WHOLE.has(w)) return out;
  if (w.length > 3 ? /[^s]s$/.test(w) : /^[^aeiou]{2}s$/.test(w)) out.push(w.slice(0, -1));
  if (w.length > 4 && /(s|x|z|ch|sh|o)es$/.test(w)) out.push(w.slice(0, -2)); if (w.length > 4 && /ies$/.test(w)) out.push(w.slice(0, -3) + 'y'); return out;
}
const plural = (a, b) => { const y = singles(b); return singles(a).some((p) => y.includes(p)); };
const stem = (w) => (w.length > 3 && !WHOLE.has(w) && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
// One slip of the thumb: a letter missing, doubled or swapped with its neighbor. A changed letter counts only in long words,
// because it is usually a different word: batter and butter, shipping and shopping. So is a letter on the end: dance and dancer.
function slip(a, b) {
  if (/\d/.test(a + b) || a[0] !== b[0] || APART.has(a + '/' + b)) return false; const [s, l] = a.length <= b.length ? [a, b] : [b, a]; if (s.length < 5 || l.length - s.length > 1) return false;
  let i = 0; while (i < s.length && s[i] === l[i]) i += 1;
  if (l.length > s.length) return i === s.length ? l[i] === l[i - 1] || l.endsWith('oe') : s.slice(i) === l.slice(i + 1);
  if (s[i] === l[i + 1] && s[i + 1] === l[i] && s.slice(i + 2) === l.slice(i + 2)) return true;
  return s.length >= 9 && i < s.length - 1 && s.slice(i + 1) === l.slice(i + 1);
}
const sameWord = (a, b) => a === b || plural(a, b) || slip(stem(a), stem(b));
function same(a, b) {
  const x = bare(words(a)); const y = bare(words(b)); if (!x.length || !y.length) { const p = String(a ?? '').trim(); return p !== '' && p === String(b ?? '').trim(); } // only signs or emoji
  return plural(x.join(''), y.join('')) || (x.length === y.length && x.every((w, i) => sameWord(w, y[i])));
}
// Puts matching answers together. Takes [{ id, text }], gives [[id, id], [id]] in the order they came.
function group(rows) { const out = []; rows.forEach((r) => { const hits = out.filter((g) => g.some((o) => same(o.text, r.text))); if (!hits.length) out.push([r]); else { hits[0].push(r); hits.slice(1).forEach((h) => { hits[0].push(...h); out.splice(out.indexOf(h), 1); }); } }); return out.map((g) => g.map((r) => r.id)); }
module.exports = { same, group, words };
