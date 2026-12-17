// Hard figure items built on turning and flipping an asymmetric block shape. The shapes have
// eight distinct orientations, so the move from one figure to the next is always unambiguous.
import { draw, key, normalize, randomShape, usable } from './spatial.js';

const rot = (cells) => normalize(cells.map(([x, y]) => [-y, x]));
const flipX = (cells) => normalize(cells.map(([x, y]) => [-x, y]));
const flipY = (cells) => normalize(cells.map(([x, y]) => [x, -y]));
const times = (f, n) => (cells) => Array.from({ length: n }).reduce((c) => f(c), normalize(cells));

export const MOVES = [
  { name: 'turns 90° clockwise', f: times(rot, 1) },
  { name: 'turns 180°', f: times(rot, 2) },
  { name: 'turns 90° counter-clockwise', f: times(rot, 3) },
  { name: 'flips left to right', f: flipX },
  { name: 'flips upside down', f: flipY },
];

// All eight orientations: the four turns of the shape and the four turns of its mirror image.
export const orientations = (cells) => [0, 1, 2, 3].flatMap((n) => [times(rot, n)(cells), times(rot, n)(flipX(cells))]);

function asymmetric(rng, level) {
  let s;
  do s = randomShape(rng, level);
  while (s.length < 5 || !usable(s));
  return s;
}

function pickOptions(rng, answer, lures, n = 5) {
  const seen = new Set([key(answer)]);
  const wrong = [];
  for (const f of lures) {
    if (wrong.length === n - 1) break;
    if (seen.has(key(f))) continue;
    seen.add(key(f));
    wrong.push(f);
  }
  const figs = rng.shuffle([answer, ...wrong]);
  return { optionShapes: figs, options: figs.map(draw), answerIndex: figs.indexOf(answer) };
}

const cell = (s) => `<div class="cell">${s ? draw(s) : '<span class="qmark">?</span>'}</div>`;

export function shapeAnalogy(rng) {
  const move = rng.pick(MOVES);
  const a = asymmetric(rng, 2);
  let c;
  do c = asymmetric(rng, 2);
  while (orientations(a).some((o) => key(o) === key(c)));
  const b = move.f(a);
  const answer = move.f(c);
  // The usual slips: the opposite turn, a flip instead of a turn (or the reverse), or no change.
  const lures = rng.shuffle([c, ...MOVES.filter((m) => m !== move).map((m) => m.f(c)), flipX(answer), flipY(answer)]);
  const { options, answerIndex, optionShapes } = pickOptions(rng, answer, lures);
  return {
    category: 'analogy',
    title: 'The first figure is to the second as the third is to which option?',
    figureOptions: true,
    promptHtml: `<div class="figrow">${cell(a)}<span class="rel">is to</span>${cell(b)}<span class="rel wide">as</span>${cell(c)}<span class="rel">is to</span>${cell(null)}</div>`,
    options,
    answerIndex,
    explanation: `The first shape ${move.name} to give the second. Do the same to the third shape. Check a corner that sticks out: a turn keeps the shape's handedness, a flip reverses it.`,
    meta: { kind: 'transform', a, b, c, answer, optionShapes },
  };
}

// Two different flips take turns. Any turn followed by a flip undoes itself after four steps,
// but a straight flip followed by a diagonal one adds up to a quarter turn, so no frame repeats.
const DIAGONALS = [
  { name: 'flips across the diagonal from top-left to bottom-right', f: (cells) => normalize(cells.map(([x, y]) => [y, x])) },
  { name: 'flips across the diagonal from top-right to bottom-left', f: (cells) => normalize(cells.map(([x, y]) => [-y, -x])) },
];

export function shapeSequence(rng) {
  const pair = rng.shuffle([rng.pick(MOVES.slice(3)), rng.pick(DIAGONALS)]);
  const frames = [asymmetric(rng, 2)];
  for (let i = 0; i < 5; i++) frames.push(pair[i % 2].f(frames[i]));
  const answer = frames[5];
  const last = frames[4];
  const lures = rng.shuffle([pair[1].f(last), ...MOVES.map((m) => m.f(last)), frames[3], last]);
  const { options, answerIndex, optionShapes } = pickOptions(rng, answer, lures);
  return {
    category: 'sequence',
    title: 'Which option comes next in the row?',
    figureOptions: true,
    promptHtml: `<div class="figrow">${frames.slice(0, 5).map(cell).join('')}${cell(null)}</div>`,
    options,
    answerIndex,
    explanation: `Two flips take turns: the shape ${pair[0].name}, then ${pair[1].name}. Four moves have been made, so the next one is the first flip again.`,
    meta: { kind: 'transform', shown: frames.slice(0, 5), answer, optionShapes },
  };
}
