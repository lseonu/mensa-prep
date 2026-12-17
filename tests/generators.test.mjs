import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../js/rng.js';
import { CATEGORIES, EXAM_SECTIONS, LEVELS, buildExam, buildSet, mockPlan } from '../js/generators/index.js';
import { figKey, figureAnalogy, figureSequence } from '../js/generators/figures.js';
import { BANKS, HARD_BANKS } from '../js/generators/verbal.js';
import { logic } from '../js/generators/logic.js';
import { numberSeries } from '../js/generators/number.js';
import { letterSeries } from '../js/generators/letters.js';
import { PEOPLE } from '../js/generators/knowledge.js';
import { key, rotations } from '../js/generators/spatial.js';
import { matrix } from '../js/generators/matrix.js';
import { key as shapeKey } from '../js/generators/spatial.js';

function assertWellFormed(q, where) {
  assert.ok(q.options.length >= 4 && q.options.length <= 6, `${where}: ${q.options.length} options`);
  assert.equal(new Set(q.options).size, q.options.length, `${where}: duplicate options`);
  assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length, `${where}: bad answer index`);
  assert.ok(q.title && q.explanation, `${where}: missing text`);
  assert.ok(!/NaN|undefined|Infinity/.test(q.promptHtml + q.options.join() + q.explanation), `${where}: bad value`);
}

for (const cat of CATEGORIES) {
  test(`${cat.id}: every question is well formed`, () => {
    for (const { id: level } of cat.levels ? LEVELS : [{ id: 2 }])
      for (let seed = 1; seed <= 1500; seed++) {
        const q = cat.gen(makeRng(seed), level);
        assert.equal(q.category, cat.id);
        assertWellFormed(q, `level ${level} seed ${seed}`);
      }
  });
}

// Exactly one option figure is the answer, and it is the option the question points at.
function assertOneAnswer(q, answer, where) {
  const hits = q.meta.optionFigs.map((f, i) => (figKey(f) === figKey(answer) ? i : -1)).filter((i) => i >= 0);
  assert.deepEqual(hits, [q.answerIndex], `${where}: answer not unique`);
  assert.equal(new Set(q.meta.optionFigs.map(figKey)).size, q.options.length, `${where}: repeated figure`);
}
const mod = (v, m) => ((v % m) + m) % m;

test('figure analogies: the change from A to B, applied to C, gives exactly one option', () => {
  for (const { id: level } of LEVELS)
    for (let seed = 1; seed <= 1500; seed++) {
      const where = `level ${level} seed ${seed}`;
      const q = figureAnalogy(makeRng(seed), level);
      if (q.meta.kind === 'transform') continue;
      const { a, b, c, optionFigs } = q.meta;
      assert.notEqual(figKey(a), figKey(c), `${where}: C repeats A`);
      assert.notEqual(figKey(a), figKey(b), `${where}: nothing changes`);
      const expected = {};
      for (const k of Object.keys(a)) expected[k] = k === 'dot' ? mod(c.dot + b.dot - a.dot, 8) : c[k] + b[k] - a[k];
      assertOneAnswer(q, expected, where);
      // No wrong option may be the "copy B's value" or "mirror the dot" reading of the same pair.
      for (const [i, f] of optionFigs.entries()) {
        if (i === q.answerIndex) continue;
        const defensible = Object.keys(a).every((k) => {
          if (a[k] === b[k]) return f[k] === c[k];
          return f[k] === expected[k] || f[k] === b[k] || (k === 'dot' && f.dot === mod(a.dot + b.dot - c.dot, 8));
        });
        assert.ok(!defensible, `${where}: option ${i + 1} is also defensible`);
      }
    }
});

// Every simple rule that fits the shown values must predict the same next value.
function predictions(values, m, allowGrowing) {
  const n = values.length;
  const out = [];
  for (const period of [1, 2, 3])
    if (values.every((v, i) => i < period || v === values[i - period])) out.push(values[n - period]);
  const diffs = values.slice(1).map((v, i) => mod(v - values[i], m));
  if (diffs.every((d) => d === diffs[0])) out.push(mod(values[n - 1] + diffs[0], m));
  const second = diffs.slice(1).map((d, i) => mod(d - diffs[i], m));
  if (allowGrowing && second.every((d) => d === second[0])) out.push(mod(values[n - 1] + diffs[n - 2] + second[0], m));
  return out;
}

test('figure sequences: every rule that fits the row predicts the one answer', () => {
  for (const { id: level } of LEVELS)
    for (let seed = 1; seed <= 1500; seed++) {
      const where = `level ${level} seed ${seed}`;
      const q = figureSequence(makeRng(seed), level);
      if (q.meta.kind === 'transform') continue;
      const { shown, answer, mods } = q.meta;
      assert.equal(shown.length, 5);
      assert.ok(new Set(shown.map(figKey)).size > 1, `${where}: nothing changes`);
      for (const k of Object.keys(mods)) {
        // -1 means the marker is absent from the whole row.
        if (shown.every((f) => f[k] === -1)) {
          assert.equal(answer[k], -1);
          continue;
        }
        const fits = predictions(shown.map((f) => f[k]), mods[k], k === 'dot');
        assert.ok(fits.length, `${where}: no rule fits ${k}`);
        assert.deepEqual([...new Set(fits)], [answer[k]], `${where}: ${k} is ambiguous`);
      }
      assertOneAnswer(q, answer, where);
    }
});

// What a constant, row, column, one-of-each or step rule says the bottom-right cell must be.
function predictCell(g, m) {
  const flat = g.flat().slice(0, 8);
  if (flat.every((v) => v === flat[0])) return flat[0];
  if (g[0][0] === g[0][1] && g[0][1] === g[0][2] && g[1][0] === g[1][1]) return g[2][0];
  if (g[0][0] === g[1][0] && g[1][0] === g[2][0] && g[0][1] === g[1][1]) return g[0][2];
  const step = mod(g[0][1] - g[0][0], m);
  const stepped = [g[0], g[1]].every((r) => mod(r[1] - r[0], m) === step && mod(r[2] - r[1], m) === step) && mod(g[2][1] - g[2][0], m) === step;
  if (stepped && m === 8) return mod(g[2][1] + step, m);
  const left = g[0].filter((v) => v !== g[2][0] && v !== g[2][1]);
  assert.equal(left.length, 1, 'not a one-of-each row');
  return left[0];
}

test('matrix progressions: the grid fixes the missing cell and one option matches it', () => {
  let checked = 0;
  let twoRule = 0;
  for (const { id: level } of LEVELS)
    for (let seed = 1; seed <= 1500; seed++) {
      const q = matrix(makeRng(seed), level);
      if (q.meta?.kind !== 'progression') continue;
      checked++;
      const { cells, kr } = q.meta;
      const expected = {};
      for (const [k, m] of [['sides', 4], ['fill', 3], ['size', 3], ['dot', 8]]) {
        const g = [0, 1, 2].map((r) => [0, 1, 2].map((c) => cells[r * 3 + c][k]));
        expected[k] = predictCell(g, m);
        if (k !== 'dot' || !kr) continue;
        twoRule++;
        // The column rule must agree with the row rule about the missing cell.
        for (const c of [0, 1, 2]) assert.equal(mod(g[1][c] - g[0][c], 8), mod(kr, 8));
        assert.equal(mod(g[1][2] + kr, 8), expected.dot);
      }
      assertOneAnswer(q, expected, `level ${level} seed ${seed}`);
    }
  assert.ok(checked > 300 && twoRule > 100, `only ${checked} progression grids, ${twoRule} with two rules`);
});

test('difficulty: easy has no progression grids and hard changes more features', () => {
  const kinds = (level) => new Set(Array.from({ length: 300 }, (_, i) => matrix(makeRng(i + 1), level).meta?.kind));
  assert.ok(!kinds(1).has('progression'));
  assert.ok(kinds(3).has('progression'));
  const changed = (level) => Array.from({ length: 300 }, (_, i) => figureAnalogy(makeRng(i + 1), level).meta.changed?.length ?? 2);
  assert.ok(changed(1).every((n) => n === 1));
  assert.ok(changed(3).every((n) => n >= 2));
});

test('word and name banks are at least three times their original size, with no repeats', () => {
  const original = { ANALOGIES: 28, ODD: 16, SYNONYMS: 14, ANTONYMS: 14 };
  for (const [name, n] of Object.entries(original)) {
    assert.ok(BANKS[name].length >= 3 * n, `${name}: ${BANKS[name].length}`);
    const keys = BANKS[name].map((row) => (name === 'ODD' ? row[0].join() : name === 'ANALOGIES' ? row.slice(0, 3).join() : row[0]));
    assert.equal(new Set(keys).size, keys.length, `${name}: repeated item`);
  }
  for (const [a, b, c, answer, wrong] of BANKS.ANALOGIES) assert.equal(new Set([answer, ...wrong]).size, 4, `${a}/${b}/${c}`);
  for (const [items, odd] of BANKS.ODD) assert.ok(items.includes(odd) && new Set(items).size === 5, items.join());
  for (const bank of [BANKS.SYNONYMS, BANKS.ANTONYMS])
    for (const [word, answer, wrong] of bank) assert.equal(new Set([word.toLowerCase(), answer, ...wrong]).size, 5, word);
  const names = Object.values(PEOPLE).flat();
  assert.ok(names.length >= 180, `${names.length} names`);
  assert.equal(new Set(names).size, names.length, 'a name appears twice');
});

test('spatial: exactly one option is a true rotation', () => {
  for (let seed = 1; seed <= 1500; seed++) {
    const { meta } = CATEGORIES.find((c) => c.id === 'spatial').gen(makeRng(seed));
    const own = new Set(rotations(meta.shape).map(key));
    assert.ok(own.has(key(meta.correct)));
    assert.notEqual(key(meta.correct), key(meta.shape), 'answer should not be the unrotated target');
    for (const m of meta.mirrored) assert.ok(!own.has(key(m)), `seed ${seed}: a distractor is a rotation`);
  }
});

test('matrix overlay: example rows fit only one rule', () => {
  const ops = { xor: (a, b) => a ^ b, or: (a, b) => a | b, and: (a, b) => a & b };
  let checked = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const { meta } = matrix(makeRng(seed));
    if (meta?.kind !== 'overlay') continue;
    checked++;
    const fits = Object.keys(ops).filter((k) => meta.rows.slice(0, 2).every(([a, b, c]) => ops[k](a, b) === c));
    assert.deepEqual(fits, [meta.opKey]);
  }
  assert.ok(checked > 100);
});

test('fixed papers are reproducible and have no repeated questions', () => {
  const paper = (seed) => {
    const rng = makeRng(seed);
    return buildSet(rng, mockPlan(rng));
  };
  const a = paper(1946);
  assert.deepEqual(a, paper(1946));
  assert.equal(a.length, 40);
  assert.equal(new Set(a.map((q) => q.title + q.promptHtml + q.options.join('|'))).size, 40);
  const hard = (seed) => {
    const rng = makeRng(seed);
    return buildSet(rng, mockPlan(rng), 3);
  };
  assert.deepEqual(hard(1946), hard(1946));
  assert.notDeepEqual(hard(1946), a);
});

test('sectioned exam: seven sections in the reported shape, reproducible, no repeats inside a section', () => {
  assert.deepEqual(
    EXAM_SECTIONS.map((s) => s.name),
    ['General knowledge', 'Odd word out', 'Word opposites', 'Figure analogies', 'Figure sequences', 'Quantitative knowledge', 'Quantitative reasoning'],
  );
  for (const { id: level } of LEVELS)
    for (const seed of [1946, 2718, 7, 99, 12345]) {
      const exam = buildExam(makeRng(seed), level);
      assert.deepEqual(exam, buildExam(makeRng(seed), level));
      assert.equal(exam.length, 7);
      for (const s of exam) {
        assert.ok(s.questions.length >= 20 && s.questions.length <= 40, `${s.name}: ${s.questions.length} questions`);
        assert.ok(s.minutes >= 2 && s.minutes <= 10, `${s.name}: ${s.minutes} minutes`);
        s.questions.forEach((q, i) => assertWellFormed(q, `${s.name} ${i + 1}`));
        const prints = s.questions.map((q) => q.title + q.promptHtml + [...q.options].sort().join('|'));
        assert.equal(new Set(prints).size, prints.length, `${s.name}: repeated question (seed ${seed})`);
      }
      assert.ok(exam[1].questions.every((q) => q.options.every((o) => /^\D+$/.test(o))), 'odd word out should be words only');
    }
});

// Syllogisms are checked against every possible arrangement of the groups (empty groups allowed).
function parseClaim(text) {
  const t = text.replace(/\.$/, '');
  let m;
  if ((m = t.match(/^All (.+) are (.+)$/))) return { kind: 'all', x: m[1], y: m[2] };
  if ((m = t.match(/^No (.+) are (.+)$/))) return { kind: 'no', x: m[1], y: m[2] };
  if ((m = t.match(/^Some (.+) are not (.+)$/))) return { kind: 'somenot', x: m[1], y: m[2] };
  if ((m = t.match(/^Some (.+) are (.+)$/))) return { kind: 'some', x: m[1], y: m[2] };
  throw new Error(`cannot parse "${text}"`);
}
function follows(premises, conclusion) {
  const claims = [...premises, conclusion];
  const terms = [...new Set(claims.flatMap((c) => [c.x, c.y]))];
  assert.ok(terms.length <= 4, `too many terms: ${terms}`);
  const bit = (term) => 1 << terms.indexOf(term);
  const types = 1 << terms.length;
  const holds = (c, model) => {
    const xs = model.filter((t) => t & bit(c.x));
    if (c.kind === 'all') return xs.every((t) => t & bit(c.y));
    if (c.kind === 'no') return xs.every((t) => !(t & bit(c.y)));
    if (c.kind === 'some') return xs.some((t) => t & bit(c.y));
    return xs.some((t) => !(t & bit(c.y)));
  };
  for (let m = 0; m < 1 << types; m++) {
    const model = [];
    for (let t = 0; t < types; t++) if (m & (1 << t)) model.push(t);
    if (premises.every((p) => holds(p, model)) && !holds(conclusion, model)) return false;
  }
  return true;
}

test('logic: in every syllogism exactly the marked option follows', () => {
  const NONE = 'None of these necessarily follows';
  for (const { id: level } of LEVELS)
    for (let seed = 1; seed <= 400; seed++) {
      const q = logic(makeRng(seed), level);
      const body = q.promptHtml.replace(/<[^>]+>/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
      if (!body[0].includes(' are ') || body[0].includes(' than ')) continue;
      const premises = body.map(parseClaim);
      const valid = q.options.map((o) => (o === NONE ? null : follows(premises, parseClaim(o))));
      const anyValid = valid.some(Boolean);
      q.options.forEach((o, i) => {
        const right = o === NONE ? !anyValid : valid[i];
        assert.equal(right, i === q.answerIndex, `level ${level} seed ${seed}: "${o}" ${right ? 'follows' : 'does not follow'}`);
      });
    }
});

test('logic: ordering clues fix one line and the marked person holds the asked rank', () => {
  const MORE = { taller: 1, older: 1, faster: 1, shorter: -1, younger: -1, slower: -1 };
  const ORD = { '': 0, second: 1, third: 2, fourth: 3, fifth: 4 };
  for (const { id: level } of LEVELS)
    for (let seed = 1; seed <= 400; seed++) {
      const q = logic(makeRng(seed), level);
      if (!q.promptHtml.includes(' than ')) continue;
      const above = new Map(q.options.map((n) => [n, new Set()]));
      for (const clue of q.promptHtml.replace(/<[^>]+>/g, '\n').split('\n').filter((l) => l.includes(' than '))) {
        const [, a, word, b] = clue.trim().match(/^(\w+) is (\w+) than (\w+)\.$/);
        const [hi, lo] = MORE[word] > 0 ? [a, b] : [b, a];
        above.get(lo).add(hi);
      }
      let grew = true;
      while (grew) {
        grew = false;
        for (const set of above.values()) for (const x of [...set]) for (const y of above.get(x)) if (!set.has(y)) { set.add(y); grew = true; }
      }
      const ranks = q.options.map((n) => above.get(n).size);
      assert.equal(new Set(ranks).size, q.options.length, `level ${level} seed ${seed}: order not fixed`);
      const m = q.title.match(/^Who is (?:the )?(\w+ )?(\w+)\?$/);
      const top = ['tallest', 'oldest', 'fastest'].includes(m[2]);
      const k = ORD[(m[1] || '').trim()];
      const want = top ? k : q.options.length - 1 - k;
      assert.equal(ranks[q.answerIndex], want, `level ${level} seed ${seed}: wrong person`);
    }
});

test('difficulty: hard series draw mostly from the hard patterns, easy never does', () => {
  for (const gen of [numberSeries, letterSeries]) {
    const share = (level) => Array.from({ length: 600 }, (_, s) => gen(makeRng(s + 1), level).meta.hard).filter(Boolean).length / 600;
    assert.equal(share(1), 0);
    assert.equal(share(2), 0);
    assert.ok(share(3) > 0.6, `${gen.name}: ${share(3)}`);
  }
});

test('hard word banks: at least 30 items each, all new, answers never among the distractors', () => {
  const used = new Set([...BANKS.SYNONYMS, ...BANKS.ANTONYMS].map(([w]) => w.toLowerCase()));
  for (const name of ['HARD_SYNONYMS', 'HARD_ANTONYMS']) {
    const bank = HARD_BANKS[name];
    assert.ok(bank.length >= 30, `${name}: ${bank.length}`);
    for (const [word, ans, wrong] of bank) {
      assert.ok(!used.has(word.toLowerCase()), `${name}: "${word}" repeats`);
      used.add(word.toLowerCase());
      assert.equal(wrong.length, 3);
      assert.ok(!wrong.includes(ans) && !wrong.includes(word.toLowerCase()), `${name}: ${word}`);
    }
  }
  const odd = HARD_BANKS.HARD_ODD;
  assert.ok(odd.length >= 15);
  for (const [items, ans] of odd) assert.ok(items.length === 5 && items.includes(ans) && items.every((w) => /^\D+$/.test(w)));
});

// The eight ways to turn or flip a block shape, written out here rather than imported.
const norm = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]);
};
const D4 = [
  ([x, y]) => [x, y], ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x],
  ([x, y]) => [-x, y], ([x, y]) => [x, -y], ([x, y]) => [y, x], ([x, y]) => [-y, -x],
].map((f) => (cells) => norm(cells.map(f)));
const sk = shapeKey;

test('hard shape analogies: one turn or flip takes A to B, and only one option is C moved the same way', () => {
  let checked = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const q = figureAnalogy(makeRng(seed), 3);
    if (q.meta.kind !== 'transform') continue;
    checked++;
    const { a, b, c, optionShapes } = q.meta;
    const moves = D4.filter((g) => sk(g(a)) === sk(b));
    assert.equal(moves.length, 1, `seed ${seed}: ${moves.length} moves take A to B`);
    assert.ok(D4.every((g) => sk(g(a)) !== sk(c)), `seed ${seed}: C is A turned or flipped`);
    const want = sk(moves[0](c));
    const hits = optionShapes.map((o, i) => (sk(o) === want ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(hits, [q.answerIndex], `seed ${seed}`);
    assert.equal(new Set(optionShapes.map(sk)).size, optionShapes.length);
  }
  assert.ok(checked > 400, `${checked}`);
});

test('hard shape sequences: every repeating or alternating move that fits the row predicts the one answer', () => {
  let checked = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const q = figureSequence(makeRng(seed), 3);
    if (q.meta.kind !== 'transform') continue;
    checked++;
    const { shown, optionShapes } = q.meta;
    const ks = shown.map(sk);
    const preds = new Set();
    for (const g1 of D4)
      for (const g2 of D4)
        if (shown.slice(1).every((f, i) => sk((i % 2 ? g2 : g1)(shown[i])) === ks[i + 1])) preds.add(sk((shown.length % 2 ? g1 : g2)(shown.at(-1))));
    for (const period of [1, 2, 3, 4]) if (ks.every((k, i) => i < period || k === ks[i - period])) preds.add(ks[ks.length - period]);
    assert.equal(preds.size, 1, `seed ${seed}: ${preds.size} readings`);
    const [want] = preds;
    const hits = optionShapes.map((o, i) => (sk(o) === want ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(hits, [q.answerIndex], `seed ${seed}`);
  }
  assert.ok(checked > 300, `${checked}`);
});

test('hard counting grids: every add, subtract or step reading of the rows and columns gives the same count', () => {
  const rules = [
    (a, b) => a + b, (a, b) => a - b, (a, b) => b - a, (a, b) => b + (b - a), (a, b) => a * b,
  ];
  let checked = 0;
  for (let seed = 1; seed <= 1500; seed++) {
    const q = matrix(makeRng(seed), 3);
    if (q.meta?.kind !== 'arith') continue;
    checked++;
    const { rows, answer, optionRecs } = q.meta;
    const cols = [0, 1, 2].map((c) => rows.map((r) => r[c]));
    const preds = new Set();
    for (const f of rules) {
      if (rows.slice(0, 2).every(([a, b, c]) => f(a, b) === c)) preds.add(f(rows[2][0], rows[2][1]));
      if (cols.slice(0, 2).every(([a, b, c]) => f(a, b) === c)) preds.add(f(cols[2][0], cols[2][1]));
    }
    assert.deepEqual([...preds], [answer.n], `seed ${seed}: readings ${[...preds]}`);
    const k = (x) => `${x.shape}|${x.n}|${x.fill}`;
    const hits = optionRecs.map((o, i) => (k(o) === k(answer) ? i : -1)).filter((i) => i >= 0);
    assert.deepEqual(hits, [q.answerIndex]);
    assert.equal(new Set(optionRecs.map(k)).size, optionRecs.length);
  }
  assert.ok(checked > 250, `${checked}`);
});
