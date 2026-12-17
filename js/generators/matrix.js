// Raven-style 3×3 matrix puzzles, drawn as inline SVG.
import { buildOptions } from '../rng.js';
import { drawGlyph, figureOptions, glyphNeighbours } from './figures.js';

const svg = (inner) =>
  `<svg viewBox="0 0 100 100" class="fig" aria-hidden="true">${inner}</svg>`;

function gridHtml(cells) {
  const body = cells
    .map((c, i) => `<div class="cell">${i === 8 ? '<span class="qmark">?</span>' : c}</div>`)
    .join('');
  return `<div class="matrix">${body}</div>`;
}

/* ---------- Type 1: attribute rules (shape / count / shading) ---------- */

const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'cross'];
const FILLS = ['empty', 'shaded', 'solid'];
const POS = { 1: [[50, 50]], 2: [[30, 50], [70, 50]], 3: [[50, 28], [28, 70], [72, 70]] };

function drawShape(shape, x, y, fill, r = 15) {
  const style =
    fill === 'solid'
      ? 'fill="currentColor"'
      : fill === 'shaded'
        ? 'fill="currentColor" fill-opacity="0.3"'
        : 'fill="none"';
  const common = `${style} stroke="currentColor" stroke-width="3" stroke-linejoin="round"`;
  switch (shape) {
    case 'circle':
      return `<circle cx="${x}" cy="${y}" r="${r}" ${common}/>`;
    case 'square':
      return `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" ${common}/>`;
    case 'triangle':
      return `<polygon points="${x},${y - r} ${x + r},${y + r} ${x - r},${y + r}" ${common}/>`;
    case 'diamond':
      return `<polygon points="${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}" ${common}/>`;
    default: {
      const w = r / 3;
      return `<polygon points="${x - w},${y - r} ${x + w},${y - r} ${x + w},${y - w} ${x + r},${y - w} ${x + r},${y + w} ${x + w},${y + w} ${x + w},${y + r} ${x - w},${y + r} ${x - w},${y + w} ${x - r},${y + w} ${x - r},${y - w} ${x - w},${y - w}" ${common}/>`;
    }
  }
}

const drawCell = ({ shape, count, fill }) =>
  svg(POS[count].map(([x, y]) => drawShape(shape, x, y, fill)).join(''));

const RULES = {
  same: { idx: () => 0, text: (n) => `${n} is the same in every cell` },
  row: { idx: (r) => r, text: (n) => `${n} is the same along each row and differs between rows` },
  col: { idx: (_, c) => c, text: (n) => `${n} is the same down each column and differs between columns` },
  latinA: { idx: (r, c) => (r + c) % 3, text: (n) => `each ${n} value appears exactly once in every row and column` },
  latinB: { idx: (r, c) => (r - c + 3) % 3, text: (n) => `each ${n} value appears exactly once in every row and column` },
};

function attributeMatrix(rng, level) {
  const values = {
    shape: rng.shuffle(SHAPES).slice(0, 3),
    count: rng.shuffle([1, 2, 3]),
    fill: rng.shuffle(FILLS),
  };
  const attrs = ['shape', 'count', 'fill'];
  const kinds = ['row', 'col', 'latinA', 'latinB'];
  // Easy holds one attribute still; hard needs two "once per row and column" rules.
  const still = level <= 1 ? rng.int(0, 2) : -1;
  const latins = level >= 3 ? 2 : 1;
  let rules;
  do {
    rules = attrs.map((_, i) => (i === still ? 'same' : rng.pick(kinds)));
  } while (rules.filter((k) => k.startsWith('latin')).length < latins || new Set(rules).size === 1);
  attrs.forEach((a, i) => {
    if (rules[i] === 'same') values[a] = values[a].slice(0, 1);
  });

  const at = (r, c) =>
    Object.fromEntries(attrs.map((a, i) => [a, values[a][RULES[rules[i]].idx(r, c)]]));
  const cells = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push(at(r, c));
  const answer = cells[8];

  // Distractors: every other combination, preferring ones that differ in a single attribute.
  const others = [];
  for (const shape of values.shape)
    for (const count of values.count)
      for (const fill of values.fill) {
        const diff = (shape !== answer.shape) + (count !== answer.count) + (fill !== answer.fill);
        if (diff) others.push({ cell: { shape, count, fill }, diff });
      }
  const close = rng.shuffle(others.filter((o) => o.diff === 1)).slice(0, 4);
  const far = rng.shuffle(others.filter((o) => o.diff === 2)).slice(0, 1);
  const { options, answerIndex } = buildOptions(
    rng,
    drawCell(answer),
    [...close, ...far].map((o) => drawCell(o.cell)),
    6,
  );
  const names = { shape: 'shape', count: 'number of shapes', fill: 'shading' };
  return {
    promptHtml: gridHtml(cells.map(drawCell)),
    options,
    answerIndex,
    explanation:
      'Check one attribute at a time: ' +
      attrs.map((a, i) => RULES[rules[i]].text(names[a])).join('; ') +
      `. So the missing cell has ${answer.count} ${answer.fill} ${answer.shape}${answer.count > 1 ? 's' : ''}.`,
  };
}

/* ---------- Type 2: combine the first two cells to get the third ---------- */

const SEGS = [
  [20, 20, 80, 20], [80, 20, 80, 80], [80, 80, 20, 80], [20, 80, 20, 20],
  [20, 20, 80, 80], [80, 20, 20, 80], [20, 50, 80, 50], [50, 20, 50, 80],
];
const drawMask = (m) =>
  svg(
    SEGS.map(([x1, y1, x2, y2], i) =>
      m & (1 << i)
        ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`
        : '',
    ).join(''),
  );

const OPS = {
  xor: { f: (a, b) => a ^ b, text: 'lines that appear in exactly one of the first two cells are kept; lines that appear in both cancel out' },
  or: { f: (a, b) => a | b, text: 'the third cell is the first two laid on top of each other' },
  and: { f: (a, b) => a & b, text: 'only lines that appear in both of the first two cells survive' },
};

function overlayMatrix(rng) {
  const opKey = rng.pick(Object.keys(OPS));
  const rows = [];
  while (rows.length < 3) {
    const a = rng.int(1, 255);
    const b = rng.int(1, 255);
    // a≠b and a&b≠0 guarantee the three operations give three different results,
    // so the example rows pin down exactly one rule.
    if (a === b || (a & b) === 0) continue;
    const bits = (m) => m.toString(2).split('1').length - 1;
    if (bits(a) < 2 || bits(a) > 5 || bits(b) < 2 || bits(b) > 5) continue;
    rows.push([a, b, OPS[opKey].f(a, b)]);
  }
  const [a, b, answer] = rows[2];
  const distractors = [
    ...Object.keys(OPS).filter((k) => k !== opKey).map((k) => OPS[k].f(a, b)),
    ...rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).map((i) => answer ^ (1 << i)),
  ].filter((m) => m !== 0);
  const { options, answerIndex } = buildOptions(rng, drawMask(answer), distractors.map(drawMask), 6);
  return {
    promptHtml: gridHtml(rows.flat().map(drawMask)),
    options,
    answerIndex,
    explanation: `Work across each row: ${OPS[opKey].text}.`,
    meta: { kind: 'overlay', opKey, rows },
  };
}

/* ---------- Type 3: progressions (the dot turns, the shape grows) ---------- */

const turn = (d) => `${Math.abs(d) * 45}° ${d > 0 ? 'clockwise' : 'counter-clockwise'}`;

function progressionMatrix(rng, level) {
  const hard = level >= 3;
  const steps = [1, -1, 2, -2, 3, -3];
  const kc = rng.pick(steps);
  // Hard: the same dot also turns by a second amount down each column.
  let kr = 0;
  if (hard) do kr = rng.pick(steps); while (kr === kc);
  const starts = hard ? Array(3).fill(rng.int(0, 7)) : rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 3);
  const dot = (r, c) => (((starts[r] + kc * c + kr * r) % 8) + 8) % 8;

  const notes = [
    hard
      ? `two rules act on the dot at once: it turns ${turn(kc)} with each step along a row and ${turn(kr)} with each step down a column`
      : `the dot turns ${turn(kc)} with each step along a row (each row starts from its own position)`,
  ];
  const sizeRule = hard || rng.chance(0.5) ? rng.pick(['across', 'down']) : 'same';
  const grow = rng.pick([1, -1]);
  const sizeBase = rng.int(0, 2);
  const size = (r, c) => (sizeRule === 'same' ? sizeBase : grow > 0 ? (sizeRule === 'across' ? c : r) : 2 - (sizeRule === 'across' ? c : r));
  if (sizeRule !== 'same') notes.push(`the shape gets ${grow > 0 ? 'larger' : 'smaller'} ${sizeRule === 'across' ? 'along each row' : 'down each column'}`);

  const pool = { sides: rng.shuffle([0, 1, 2, 3]).slice(0, 3), fill: rng.shuffle([0, 1, 2]) };
  const extra = sizeRule === 'same' ? ['sides'] : hard ? [rng.pick(['sides', 'fill'])] : [];
  const rule = {};
  for (const a of ['sides', 'fill']) {
    rule[a] = extra.includes(a) ? rng.pick(hard ? ['latinA', 'latinB'] : ['row', 'col', 'latinA', 'latinB']) : 'same';
    if (rule[a] !== 'same') notes.push(RULES[rule[a]].text(a === 'sides' ? 'shape' : 'shading'));
  }
  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      cells.push({ sides: pool.sides[RULES[rule.sides].idx(r, c)], fill: pool.fill[RULES[rule.fill].idx(r, c)], size: size(r, c), dot: dot(r, c) });
  const answer = cells[8];
  const allowed = {
    sides: rule.sides === 'same' ? [] : pool.sides,
    fill: rule.fill === 'same' ? [] : pool.fill,
    size: sizeRule === 'same' ? [] : [0, 1, 2],
  };
  const near = glyphNeighbours(answer, { ...allowed, dot: [-2, -1, 1, 2].map((d) => (answer.dot + d + 8) % 8) });
  const { options, answerIndex, optionFigs } = figureOptions(rng, answer, [cells[7], cells[5]], [...near, ...glyphNeighbours(answer)], 6);
  return {
    promptHtml: gridHtml(cells.map(drawGlyph)),
    options,
    answerIndex,
    explanation: `Check one feature at a time: ${notes.join('; ')}.`,
    meta: { kind: 'progression', cells, optionFigs, kc, kr },
  };
}

// Share of attribute / overlay puzzles at each difficulty; the rest are progressions.
/* ---------- Type 4 (hard only): the third count is worked out from the first two ---------- */

const ARITH = {
  add: { fits: ([a, b, c]) => a + b === c, make: (rng) => { const a = rng.int(1, 6); const b = rng.int(1, 9 - a); return [a, b, a + b]; },
    text: 'the third count is the first two added together' },
  sub: { fits: ([a, b, c]) => a - b === c, make: (rng) => { const a = rng.int(3, 9); const b = rng.int(1, a - 1); return [a, b, a - b]; },
    text: 'the third count is the first minus the second' },
  step: { fits: ([a, b, c]) => b - a === c - b, make: (rng) => { const d = rng.pick([-3, -2, 2, 3]); const a = d > 0 ? rng.int(1, 9 - 2 * d) : rng.int(1 - 2 * d, 9); return [a, a + d, a + 2 * d]; },
    text: 'the count changes by the same amount from cell to cell' },
};

// Every counting rule that fits both complete rows, or both complete columns, and what it says the missing count is.
export function readings(g) {
  const out = new Set();
  const cols = [0, 1, 2].map((c) => g.map((r) => r[c]));
  for (const r of Object.values(ARITH)) {
    if (g.slice(0, 2).every(r.fits)) for (let n = -20; n <= 30; n++) if (r.fits([g[2][0], g[2][1], n])) out.add(n);
    if (cols.slice(0, 2).every(r.fits)) for (let n = -20; n <= 30; n++) if (r.fits([cols[2][0], cols[2][1], n])) out.add(n);
  }
  return out;
}

function drawCount({ shape, n, fill }) {
  const rows = Math.ceil(n / 3);
  const out = [];
  for (let r = 0; r < rows; r++) {
    const k = Math.min(3, n - 3 * r);
    for (let i = 0; i < k; i++) out.push(drawShape(shape, 50 + (i - (k - 1) / 2) * 28, 50 + (r - (rows - 1) / 2) * 28, fill, 10));
  }
  return svg(out.join(''));
}

function arithMatrix(rng) {
  const ruleKey = rng.pick(Object.keys(ARITH));
  const rule = ARITH[ruleKey];
  let rows;
  do rows = [rule.make(rng), rule.make(rng), rule.make(rng)];
  while (new Set(rows.map(String)).size < 3 || readings(rows).size !== 1);
  const shapes = rng.shuffle(SHAPES).slice(0, 3);
  const fills = rng.shuffle(FILLS);
  const cells = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push({ shape: shapes[r], n: rows[r][c], fill: fills[c] });
  const answer = cells[8];
  const [a, b] = rows[2];
  const counts = [answer.n + 1, answer.n - 1, a + b, a - b, b + (b - a), a * b].filter((v) => v >= 1 && v <= 9 && v !== answer.n);
  const recs = [
    ...counts.map((n) => ({ ...answer, n })),
    { ...answer, shape: shapes[0] },
    { ...answer, fill: fills[0] },
  ];
  const k = (x) => `${x.shape}|${x.n}|${x.fill}`;
  const seen = new Set([k(answer)]);
  const wrong = [];
  for (const x of rng.shuffle(recs)) if (!seen.has(k(x)) && wrong.length < 5) { seen.add(k(x)); wrong.push(x); }
  const figs = rng.shuffle([answer, ...wrong]);
  return {
    promptHtml: gridHtml(cells.map(drawCount)),
    options: figs.map(drawCount),
    answerIndex: figs.indexOf(answer),
    explanation: `Count the shapes in each row: ${rule.text} (${rows.slice(0, 2).map((r) => r.join(', ')).join(' and ')}). In the last row that gives ${answer.n}. The shape stays the same along a row and the shading down a column.`,
    meta: { kind: 'arith', rule: ruleKey, rows, answer, optionRecs: figs },
  };
}

const MIX = { 1: [0.7, 1], 2: [0.4, 0.7], 3: [0.2, 0.45] };

export function matrix(rng, level = 2) {
  const [attr, overlay] = MIX[level] || MIX[2];
  const x = rng.next();
  // Hard gives a quarter of its grids to the counting rules and keeps the rest in the same proportions.
  if (level >= 3 && x < 0.25) return { category: 'matrix', title: 'Which option completes the pattern?', figureOptions: true, ...arithMatrix(rng) };
  const y = level >= 3 ? (x - 0.25) / 0.75 : x;
  const q = y < attr ? attributeMatrix(rng, level) : y < overlay ? overlayMatrix(rng) : progressionMatrix(rng, level);
  return { category: 'matrix', title: 'Which option completes the pattern?', figureOptions: true, ...q };
}
