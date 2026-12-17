// Figure analogies ("A is to B as C is to ?") and figure sequences ("which comes next?"),
// drawn as inline SVG. Every figure is a small record of integer attributes, so an option
// is right or wrong by comparing records, never by comparing pictures.

import { shapeAnalogy, shapeSequence } from './transforms.js';

/* ---------- glyph: a polygon with a marker dot on one of eight compass points ---------- */

export const GLYPH_MODS = { sides: 4, fill: 3, size: 3, dot: 8 };
const GLYPH_ATTRS = Object.keys(GLYPH_MODS);
const RADII = [13, 21, 29];
const FILL_SVG = ['fill="none"', 'fill="currentColor" fill-opacity="0.3"', 'fill="currentColor"'];
const SIDE_NAMES = ['triangle', 'square', 'pentagon', 'hexagon'];
const FILL_NAMES = ['empty', 'shaded', 'solid'];
const SIZE_NAMES = ['small', 'medium', 'large'];

const svg = (inner) => `<svg viewBox="0 0 100 100" class="fig" aria-hidden="true">${inner}</svg>`;
const n1 = (v) => Math.round(v * 10) / 10;
const mod = (v, m) => ((v % m) + m) % m;

// dot: 0 = north, then clockwise in 45° steps; -1 = no dot.
export function drawGlyph(f) {
  const n = f.sides + 3;
  // Fewer sides look smaller at the same radius, so scale them up to keep sizes comparable.
  const r = RADII[f.size] * [1.2, 1.12, 1.04, 1][f.sides];
  const offset = n === 4 ? 45 : 0;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = ((offset + (360 / n) * i) * Math.PI) / 180;
    pts.push(`${n1(50 + r * Math.sin(t))},${n1(50 - r * Math.cos(t))}`);
  }
  let out = `<polygon points="${pts.join(' ')}" ${FILL_SVG[f.fill]} stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>`;
  if (f.dot >= 0) {
    const t = (f.dot * Math.PI) / 4;
    out += `<circle cx="${n1(50 + 44 * Math.sin(t))}" cy="${n1(50 - 44 * Math.cos(t))}" r="4.5" fill="currentColor"/>`;
  }
  return svg(out);
}

/* ---------- grid: markers stepping round the edge of a 3×3 board ---------- */

const RING = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];

// p = solid disc, q = hollow square (-1 = absent); both index the ring clockwise from top-left.
export function drawGrid(f) {
  let out = '';
  for (const k of [36, 64]) {
    out += `<line x1="${k}" y1="8" x2="${k}" y2="92" stroke="currentColor" stroke-opacity="0.3" stroke-width="2"/>`;
    out += `<line x1="8" y1="${k}" x2="92" y2="${k}" stroke="currentColor" stroke-opacity="0.3" stroke-width="2"/>`;
  }
  out += '<rect x="8" y="8" width="84" height="84" fill="none" stroke="currentColor" stroke-opacity="0.3" stroke-width="2"/>';
  const centre = (i) => RING[i].map((v) => 22 + 28 * v);
  if (f.q >= 0) {
    const [x, y] = centre(f.q);
    out += `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3"/>`;
  }
  if (f.p >= 0) {
    const [x, y] = centre(f.p);
    out += `<circle cx="${x}" cy="${y}" r="7" fill="currentColor"/>`;
  }
  return svg(out);
}

export const figKey = (f) => Object.keys(f).sort().map((k) => `${k}${f[k]}`).join('|');
export const drawFig = (f) => ('p' in f ? drawGrid(f) : drawGlyph(f));

// Shuffle the answer in with up to n-1 distinct wrong figures; `lures` are used before `fillers`.
export function figureOptions(rng, answer, lures, fillers, n) {
  const seen = new Set([figKey(answer)]);
  const wrong = [];
  for (const f of [...rng.shuffle(lures), ...rng.shuffle(fillers)]) {
    if (wrong.length === n - 1) break;
    if (seen.has(figKey(f))) continue;
    seen.add(figKey(f));
    wrong.push(f);
  }
  const figs = rng.shuffle([answer, ...wrong]);
  return { optionFigs: figs, options: figs.map(drawFig), answerIndex: figs.indexOf(answer) };
}

// Every glyph that differs from `f` in exactly one attribute, limited to `allowed` values if given.
export function glyphNeighbours(f, allowed = {}) {
  const out = [];
  for (const k of GLYPH_ATTRS) {
    if (f[k] < 0) continue;
    const values = allowed[k] || Array.from({ length: GLYPH_MODS[k] }, (_, i) => i);
    for (const v of values) if (v !== f[k]) out.push({ ...f, [k]: v });
  }
  return out;
}

const degrees = (d) => `${Math.abs(d) * 45}°${Math.abs(d) === 4 ? '' : d > 0 ? ' clockwise' : ' counter-clockwise'}`;
const steps = (d, unit) => `${Math.abs(d) === 1 ? 'one' : 'two'} ${unit}${Math.abs(d) === 1 ? '' : 's'}`;

function describeChange(k, d) {
  if (k === 'dot') return `the dot moves ${degrees(d)} around the shape`;
  if (k === 'sides') return `the shape ${d > 0 ? 'gains' : 'loses'} ${steps(d, 'side')}`;
  if (k === 'size') return `the shape gets ${steps(d, 'size')} ${d > 0 ? 'larger' : 'smaller'}`;
  return `the shading gets ${steps(d, 'step')} ${d > 0 ? 'darker' : 'lighter'}`;
}

const describeGlyph = (f) =>
  `a ${SIZE_NAMES[f.size]} ${FILL_NAMES[f.fill]} ${SIDE_NAMES[f.sides]}` +
  (f.dot >= 0 ? ` with the dot at ${['12', '1:30', '3', '4:30', '6', '7:30', '9', '10:30'][f.dot]} o’clock` : '');

/* ---------- figure analogies ---------- */

export function figureAnalogy(rng, level = 2) {
  if (level >= 3 && rng.chance(0.4)) return shapeAnalogy(rng);
  const count = level <= 1 ? 1 : level === 2 ? 2 : rng.int(2, 3);
  let a, b, c, answer, delta, changed;
  do {
    changed = rng.shuffle(GLYPH_ATTRS).slice(0, count);
    a = {}; b = {}; c = {}; answer = {}; delta = {};
    for (const k of GLYPH_ATTRS) {
      const m = GLYPH_MODS[k];
      if (!changed.includes(k)) {
        a[k] = b[k] = rng.int(0, m - 1);
        c[k] = answer[k] = rng.int(0, m - 1);
        delta[k] = 0;
      } else if (k === 'dot') {
        const d = rng.pick(level <= 1 ? [2, -2, 4] : [1, -1, 2, -2, 3, -3]);
        a.dot = rng.int(0, 7);
        b.dot = mod(a.dot + d, 8);
        c.dot = level <= 1 ? a.dot : rng.int(0, 7);
        answer.dot = mod(c.dot + d, 8);
        delta.dot = d;
      } else {
        // Never wraps: "one size larger" from the largest size would have no answer.
        const d = rng.pick([1, -1, 1, -1, 2, -2]);
        const lo = Math.max(0, -d);
        const hi = Math.min(m - 1, m - 1 - d);
        a[k] = rng.int(lo, hi);
        b[k] = a[k] + d;
        c[k] = level <= 1 ? a[k] : rng.int(lo, hi);
        answer[k] = c[k] + d;
        delta[k] = d;
      }
    }
  } while (figKey(a) === figKey(c));

  // A wrong option must be wrong under every sensible reading of the change, so drop any
  // that copies the second figure's value or mirrors the dot instead of turning it.
  const defensible = (f) =>
    GLYPH_ATTRS.every((k) => {
      if (!changed.includes(k)) return f[k] === c[k];
      if (f[k] === answer[k] || f[k] === b[k]) return true;
      return k === 'dot' && f.dot === mod(a.dot + b.dot - c.dot, 8);
    });
  const ok = (f) => GLYPH_ATTRS.every((k) => f[k] >= 0 && f[k] < GLYPH_MODS[k]) && !defensible(f);

  const lures = [c, b];
  for (const k of changed) {
    lures.push({ ...answer, [k]: c[k] });
    lures.push({ ...answer, [k]: k === 'dot' ? mod(c.dot - delta.dot, 8) : c[k] - delta[k] });
  }
  const { options, answerIndex, optionFigs } = figureOptions(
    rng,
    answer,
    lures.filter(ok),
    glyphNeighbours(answer).filter(ok),
    5,
  );
  const cell = (f) => `<div class="cell">${f ? drawGlyph(f) : '<span class="qmark">?</span>'}</div>`;
  return {
    category: 'analogy',
    title: 'The first figure is to the second as the third is to which option?',
    figureOptions: true,
    promptHtml: `<div class="figrow">${cell(a)}<span class="rel">is to</span>${cell(b)}<span class="rel wide">as</span>${cell(c)}<span class="rel">is to</span>${cell(null)}</div>`,
    options,
    answerIndex,
    explanation:
      `From the first figure to the second, ${changed.map((k) => describeChange(k, delta[k])).join(', and ')}; nothing else changes. ` +
      `Do the same to the third figure and you get ${describeGlyph(answer)}.`,
    meta: { a, b, c, answer, changed, optionFigs },
  };
}

/* ---------- figure sequences ---------- */

const SHOWN = 5;

function glyphSequence(rng, level) {
  const count = Math.min(3, Math.max(1, level));
  const moving = rng.shuffle(GLYPH_ATTRS).slice(0, count);
  const series = {};
  const notes = [];
  for (const k of GLYPH_ATTRS) {
    const m = GLYPH_MODS[k];
    if (!moving.includes(k)) {
      series[k] = Array(SHOWN + 1).fill(rng.int(0, m - 1));
    } else if (k === 'dot') {
      const start = rng.int(0, 7);
      if (level >= 3 && rng.chance(0.4)) {
        const sign = rng.pick([1, -1]);
        series.dot = Array.from({ length: SHOWN + 1 }, (_, i) => mod(start + (sign * i * (i + 1)) / 2, 8));
        notes.push(`the dot's jump grows by 45° each time (45°, 90°, 135°, 180°, then 225°) going ${sign > 0 ? 'clockwise' : 'counter-clockwise'}`);
      } else {
        const d = rng.pick(level <= 1 ? [1, -1, 2, -2] : [1, -1, 2, -2, 3, -3]);
        series.dot = Array.from({ length: SHOWN + 1 }, (_, i) => mod(start + d * i, 8));
        notes.push(`the dot moves ${degrees(d)} each step`);
      }
    } else {
      const period = rng.pick([2, 3]);
      const cycle = rng.shuffle(Array.from({ length: m }, (_, i) => i)).slice(0, period);
      series[k] = Array.from({ length: SHOWN + 1 }, (_, i) => cycle[i % period]);
      const names = { sides: SIDE_NAMES, fill: FILL_NAMES, size: SIZE_NAMES }[k];
      const label = { sides: 'shape', fill: 'shading', size: 'size' }[k];
      notes.push(`the ${label} ${period === 2 ? 'alternates' : 'repeats in a cycle of three'}: ${cycle.map((v) => names[v]).join(', ')}`);
    }
  }
  const figs = Array.from({ length: SHOWN + 1 }, (_, i) => Object.fromEntries(GLYPH_ATTRS.map((k) => [k, series[k][i]])));
  const answer = figs[SHOWN];
  const used = Object.fromEntries(GLYPH_ATTRS.filter((k) => k !== 'dot' && moving.includes(k)).map((k) => [k, [...new Set(series[k])]]));
  const lures = [figs[SHOWN - 1], ...glyphNeighbours(answer, { ...used, dot: [-2, -1, 1, 2].map((d) => mod(answer.dot + d, 8)) })
    .filter((f) => moving.some((k) => f[k] !== answer[k]))];
  return { figs, answer, lures, fillers: glyphNeighbours(answer), notes, mods: GLYPH_MODS, end: `So the next figure is ${describeGlyph(answer)}.` };
}

function gridSequence(rng, level) {
  const stepsFor = level <= 1 ? [1, -1, 2] : [1, -1, 2, -2, 3, -3];
  const dp = rng.pick(stepsFor);
  const two = level >= 2;
  let dq = 0;
  if (two) do dq = rng.pick(stepsFor); while (dq === dp);
  const p0 = rng.int(0, 7);
  const q0 = rng.int(0, 7);
  const figs = Array.from({ length: SHOWN + 1 }, (_, i) => ({ p: mod(p0 + dp * i, 8), q: two ? mod(q0 + dq * i, 8) : -1 }));
  const answer = figs[SHOWN];
  const near = [];
  for (const d of [-2, -1, 1, 2]) {
    near.push({ ...answer, p: mod(answer.p + d, 8) });
    if (two) near.push({ ...answer, q: mod(answer.q + d, 8) });
  }
  const say = (d) => `${Math.abs(d)} square${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'clockwise' : 'counter-clockwise'}`;
  const notes = [`the disc moves ${say(dp)} round the edge each step`];
  if (two) notes.push(`the hollow square moves ${say(dq)}`);
  const fillers = two ? [{ p: answer.q, q: answer.p }, { p: mod(answer.p + 4, 8), q: mod(answer.q + 4, 8) }] : [{ p: mod(answer.p + 4, 8), q: -1 }, { p: mod(answer.p + 3, 8), q: -1 }];
  return { figs, answer, lures: [figs[SHOWN - 1], ...near], fillers, notes, mods: { p: 8, q: 8 }, end: 'Track one marker at a time.' };
}

export function figureSequence(rng, level = 2) {
  if (level >= 3 && rng.chance(0.35)) return shapeSequence(rng);
  const s = rng.chance(0.5) ? glyphSequence(rng, level) : gridSequence(rng, level);
  const { options, answerIndex, optionFigs } = figureOptions(rng, s.answer, s.lures, s.fillers, 5);
  const cells = s.figs.slice(0, SHOWN).map((f) => `<div class="cell">${drawFig(f)}</div>`).join('');
  return {
    category: 'sequence',
    title: 'Which option comes next in the row?',
    figureOptions: true,
    promptHtml: `<div class="figrow">${cells}<div class="cell"><span class="qmark">?</span></div></div>`,
    options,
    answerIndex,
    explanation: `Follow one feature at a time: ${s.notes.join('; ')}. ${s.end}`,
    meta: { shown: s.figs.slice(0, SHOWN), answer: s.answer, mods: s.mods, optionFigs },
  };
}
