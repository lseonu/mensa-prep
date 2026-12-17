// Mental rotation: pick the option that is the target rotated, not mirrored.
import { buildOptions } from '../rng.js';

export const normalize = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0]));
  const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
};
export const key = (cells) => normalize(cells).map((c) => c.join(',')).join(' ');
const rot = (cells) => normalize(cells.map(([x, y]) => [-y, x]));
export const mirror = (cells) => normalize(cells.map(([x, y]) => [-x, y]));
export const rotations = (cells) => {
  const out = [normalize(cells)];
  for (let i = 0; i < 3; i++) out.push(rot(out[i]));
  return out;
};

export function randomShape(rng, level = 2) {
  const n = level === 1 ? 5 : level === 3 ? rng.int(7, 8) : rng.int(5, 6);
  const span = level === 3 ? 4 : 3;
  const cells = [[0, 0]];
  const has = (x, y) => cells.some((c) => c[0] === x && c[1] === y);
  let guard = 0;
  while (cells.length < n && guard++ < 200) {
    const [x, y] = rng.pick(cells);
    const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    const nx = x + dx;
    const ny = y + dy;
    if (has(nx, ny)) continue;
    const xs = [...cells.map((c) => c[0]), nx];
    const ys = [...cells.map((c) => c[1]), ny];
    if (Math.max(...xs) - Math.min(...xs) > span || Math.max(...ys) - Math.min(...ys) > span) continue;
    cells.push([nx, ny]);
  }
  return normalize(cells);
}

// Usable shapes have four distinct rotations and differ from every rotation of their mirror image.
export function usable(shape) {
  const own = new Set(rotations(shape).map(key));
  if (own.size < 4) return false;
  return rotations(mirror(shape)).every((m) => !own.has(key(m)));
}

export function draw(shape) {
  const w = Math.max(...shape.map((c) => c[0])) + 1;
  const h = Math.max(...shape.map((c) => c[1])) + 1;
  const s = Math.min(20, 90 / Math.max(w, h));
  const ox = (100 - w * s) / 2;
  const oy = (100 - h * s) / 2;
  const rects = shape
    .map(([x, y]) => `<rect x="${ox + x * s}" y="${oy + y * s}" width="${s}" height="${s}" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="2.5"/>`)
    .join('');
  return `<svg viewBox="0 0 100 100" class="fig" aria-hidden="true">${rects}</svg>`;
}

// Hard shapes have more cells, so the mirror images differ from the answer in fewer places.
export function spatial(rng, level = 2) {
  const min = level === 3 ? 7 : 5;
  let shape;
  do shape = randomShape(rng, level);
  while (shape.length < min || !usable(shape));
  const correct = rotations(shape)[rng.int(1, 3)];
  const mirrored = rng.shuffle(rotations(mirror(shape))).slice(0, 3);
  const { options, answerIndex } = buildOptions(rng, draw(correct), mirrored.map(draw), 4);
  return {
    category: 'spatial',
    title: 'Which option is the same shape, only rotated (not flipped over)?',
    figureOptions: true,
    promptHtml: `<div class="target">${draw(shape)}</div>`,
    options,
    answerIndex,
    explanation:
      'The other three options are mirror images. Tip: pick one distinctive corner or "hook" of the shape and check whether it turns clockwise or counter-clockwise in each option.',
    meta: { shape, correct, mirrored },
  };
}
