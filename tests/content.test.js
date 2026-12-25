'use strict';
// Checks the question files: shapes, counts, lengths, sources and repeats. It can't check facts; the source links are for that.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const NAMES = ['bank', 'price', 'wheel', 'higher', 'friends', 'brain', 'snow', 'jeopardy'];
const all = Object.fromEntries(NAMES.map((n) => [n, JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', n + '.json'), 'utf8'))]));
const { bank, price, wheel, higher, friends, brain, snow, jeopardy } = all;
const cells = (x) => x.boards.flatMap((b) => b.categories.flatMap((c) => c.questions));
const quizzes = { bank: [...bank.questions, ...bank.demo.questions], friends: [...friends.questions, ...friends.demo.questions], jeopardy: [...cells(jeopardy), ...cells(jeopardy.demo)] };
const items = [...price.closest, ...price.under, ...price.demo.closest, ...price.demo.under];
const facts = [...higher.facts, ...higher.demo.facts];
const tales = [...snow.facts, ...snow.demo.facts];
const puzzles = [...wheel.puzzles, ...wheel.demo.puzzles];
const prompts = [...brain.prompts, ...brain.demo.prompts];
const flat = (s) => String(s).normalize('NFD').toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\b(the|an?)\b/g, ' ').replace(/\s+/g, ' ').trim();
const keys = (x, want) => assert.deepEqual(Object.keys(x).sort(), [...want].sort(), JSON.stringify(x).slice(0, 90));
const short = (s, max, what) => assert.ok(typeof s === 'string' && s.trim() && s.length < max, `${what} should be under ${max} characters: ${s}`);

test('every file has the right number of everything', () => {
  assert.equal(bank.questions.length, 250); assert.equal(bank.demo.questions.length, 14);
  assert.deepEqual([price.closest.length, price.under.length, price.demo.closest.length + price.demo.under.length], [10, 5, 2]);
  assert.deepEqual([wheel.puzzles.length, wheel.demo.puzzles.length], [10, 2]);
  assert.deepEqual([higher.facts.length, higher.demo.facts.length], [16, 2]);
  assert.deepEqual([friends.questions.length, friends.demo.questions.length], [20, 2]);
  assert.deepEqual([brain.prompts.length, brain.demo.prompts.length], [18, 2]);
  assert.deepEqual([snow.facts.length, snow.demo.facts.length], [10, 1]);
  assert.equal(jeopardy.boards.length, 2); jeopardy.boards.forEach((b) => assert.equal(b.categories.length, 4)); jeopardy.boards.flatMap((b) => b.categories).forEach((c) => assert.equal(c.questions.length, 4, c.name));
});

test('nothing is empty, untrimmed or left over from a starter file', () => {
  const walk = (x, at) => {
    if (typeof x === 'string') { assert.ok(x.trim() && x === x.trim() && !/ {2}/.test(x), at); assert.ok(!/starter|to be replaced|todo|lorem/i.test(x), `${at}: ${x}`); return; }
    if (typeof x === 'number') { assert.ok(Number.isFinite(x), at); return; }
    assert.ok(x && typeof x === 'object', at); const inside = Object.entries(x); if (at !== 'price.demo.under') assert.ok(inside.length, `${at} is empty`); inside.forEach(([k, v]) => walk(v, `${at}.${k}`));
  };
  NAMES.forEach((n) => walk(all[n], n));
});

test('every entry has the shape in the game guide', () => {
  quizzes.bank.forEach((x) => { keys(x, ['q', 'a', 'level']); assert.ok([1, 2, 3].includes(x.level), x.q); });
  quizzes.friends.forEach((x) => { keys(x, x.accept ? ['q', 'a', 'accept'] : ['q', 'a']); if (x.accept) assert.ok(Array.isArray(x.accept) && x.accept.length && x.accept.every((v) => typeof v === 'string' && flat(v) && flat(v) !== flat(x.a) && flat(v) !== 'blank'), x.q); });
  quizzes.jeopardy.forEach((x) => keys(x, ['q', 'a', 'source', 'checked']));
  items.forEach((x) => { keys(x, ['name', 'detail', 'price', 'source', 'checked']); assert.ok(typeof x.price === 'number' && x.price > 0 && Math.abs(x.price * 100 - Math.round(x.price * 100)) < 1e-6, x.name); });
  puzzles.forEach((x) => keys(x, ['category', 'phrase']));
  facts.forEach((x) => { keys(x, ['topic', 'q', 'line', 'value', 'unit', 'reveal', 'level', 'source', 'checked']); assert.ok(typeof x.line === 'number' && typeof x.value === 'number' && [1, 2, 3].includes(x.level), x.q); });
  prompts.forEach((x) => assert.match(x, /^Name [a-z].*[a-z]$/));
  tales.forEach((x) => { keys(x, ['text', 'answer', 'accept', 'decoys', 'note', 'source', 'checked']); assert.ok(Array.isArray(x.accept) && Array.isArray(x.decoys), x.text); });
});

test('the bank has a fair mix of levels', () => {
  const n = [1, 2, 3].map((l) => bank.questions.filter((x) => x.level === l).length); [103, 103, 44].forEach((want, i) => assert.ok(Math.abs(n[i] - want) <= 5, `level ${i + 1}: ${n[i]}`));
  bank.demo.questions.forEach((x) => assert.equal(x.level, 1, x.q));
});

test('everything is short enough to read out and to fit', () => {
  Object.values(quizzes).flat().forEach((x) => { short(x.q, 140, 'Question'); short(x.a, 40, 'Answer'); assert.match(x.q, /\?|\.$/, x.q); });
  facts.forEach((x) => { short(x.q, 140, 'Question'); short(x.reveal, 140, 'Reveal'); short(x.topic, 40, 'Topic'); short(x.unit, 40, 'Unit'); });
  tales.forEach((x) => { short(x.text, 140, 'Fact'); short(x.note, 140, 'Note'); [x.answer, ...x.accept, ...x.decoys].forEach((a) => short(a, 40, 'Answer')); });
  items.forEach((x) => { short(x.name, 60, 'Name'); short(x.detail, 140, 'Detail'); }); prompts.forEach((x) => short(x, 140, 'Prompt'));
});

test('nothing repeats, inside a file or between files', () => {
  const seen = new Map(); const add = (where, s) => { const k = flat(s); assert.ok(!seen.has(k), `"${s}" is in ${where} and ${seen.get(k)}`); seen.set(k, where); };
  Object.entries(quizzes).forEach(([n, list]) => list.forEach((x) => add(n, x.q)));
  items.forEach((x) => add('price', x.name)); puzzles.forEach((x) => add('wheel', x.phrase)); facts.forEach((x) => add('higher', x.q)); prompts.forEach((x) => add('brain', x)); tales.forEach((x) => add('snow', x.text));
  for (const list of [facts.map((x) => x.topic), items.map((x) => x.source), tales.map((x) => x.answer), quizzes.friends.map((x) => x.a), quizzes.jeopardy.map((x) => x.a)]) assert.equal(new Set(list.map(flat)).size, list.length, 'repeated: ' + list.filter((x, i) => list.indexOf(x) !== i));
  // The same question in other words: same answer, and half of the long words shared.
  const quiz = Object.values(quizzes).flat(); const long = (s) => new Set(flat(s).split(' ').filter((w) => w.length > 3 && !['what', 'which', 'does', 'called', 'have', 'with', 'from', 'many', 'your', 'that', 'this'].includes(w)));
  quiz.forEach((x, i) => quiz.slice(i + 1).forEach((y) => { if (flat(x.a) !== flat(y.a)) return; const a = long(x.q); const b = long(y.q); const both = [...a].filter((w) => b.has(w)).length; assert.ok(!both || both / Math.min(a.size, b.size) < 0.5, `Too alike: "${x.q}" and "${y.q}"`); }));
});

test('prices and facts link to a source and say when it was checked', () => {
  [...items, ...facts, ...tales, ...quizzes.jeopardy].forEach((x) => {
    const url = new URL(x.source); assert.equal(url.protocol, 'https:', x.source); assert.ok(url.hostname.includes('.'), x.source);
    assert.match(x.checked, /^\d{4}-\d{2}-\d{2}$/); assert.equal(new Date(x.checked + 'T00:00:00Z').toISOString().slice(0, 10), x.checked);
  });
});

test('wheel phrases fit 4 rows of 14 without breaking a word', () => {
  puzzles.forEach(({ phrase }) => {
    assert.match(phrase, /^[A-Z' \-&,.!?]+$/, phrase); const letters = phrase.replace(/[^A-Z]/g, '').length; assert.ok(letters >= 14 && letters <= 40, `${phrase}: ${letters} letters`);
    const rows = ['']; for (const w of phrase.split(' ')) { assert.ok(w.length <= 14, w); const last = rows[rows.length - 1]; if (!last) rows[rows.length - 1] = w; else if (last.length + 1 + w.length <= 14) rows[rows.length - 1] += ' ' + w; else rows.push(w); }
    assert.ok(rows.length <= 4, `${phrase} needs ${rows.length} rows`);
  });
});

test('higher or lower: a real gap, and about half go each way', () => {
  facts.forEach((x) => {
    assert.notEqual(x.line, x.value, x.q); assert.ok(x.line > 0 && x.value > 0, x.q); assert.ok(Math.abs(x.line - x.value) / Math.max(x.line, x.value) > 0.1, 'too close to call: ' + x.q);
    const line = x.line === 1e6 ? '1 million' : x.line.toLocaleString('en-US'); assert.ok(x.q.endsWith(`: higher or lower than ${line} ${x.unit}?`), `should end with the line, ${line} ${x.unit}: ${x.q}`);
  });
  const up = higher.facts.filter((x) => x.value > x.line).length; assert.ok(up >= higher.facts.length * 0.4 && up <= higher.facts.length * 0.6, `${up} of ${higher.facts.length} are higher`);
});

test('friends or foes: one word of 4 to 7 letters, not given away by the question', () => {
  quizzes.friends.forEach((x) => { assert.match(x.a, /^[A-Za-z]{4,7}$/, x.a); assert.notEqual(flat(x.a), 'blank'); assert.ok(!flat(x.q).split(' ').includes(flat(x.a)), x.q); });
});

test('snow job: one blank, three lies, and no lie that is true', () => {
  assert.ok(snow.facts.filter((x) => /christmas|santa/i.test(x.text)).length >= 4, 'at least 4 Christmas facts');
  tales.forEach((x) => {
    assert.equal(x.text.split('____').length, 2, x.text); assert.equal(x.decoys.length, 3, x.text); assert.ok(!flat(x.text).includes(flat(x.answer)), x.text);
    const truths = [x.answer, ...x.accept].map(flat); const lies = x.decoys.map(flat); assert.equal(new Set(truths).size, truths.length, `repeated in accept: ${x.text}`); assert.equal(new Set(lies).size, 3, x.text);
    lies.forEach((l) => truths.forEach((t) => assert.ok(l !== t && !l.includes(t) && !t.includes(l), `"${l}" is too close to the truth: ${t}`)));
  });
});
