import { buildOptions } from '../rng.js';

const L = (i) => String.fromCharCode(65 + (((i % 26) + 26) % 26));

const PATTERNS = [
  function constantSkip(r) {
    const a = r.int(0, 25);
    const d = r.pick([-1, 1]) * r.int(2, 5);
    const t = Array.from({ length: 6 }, (_, i) => a + d * i);
    return {
      shown: t.slice(0, 5).map(L),
      next: L(t[5]),
      near: [1, -1, 2, -2, 3].map((k) => L(t[5] + k)),
      why: `Move ${Math.abs(d)} letters ${d > 0 ? 'forward' : 'backward'} each time (wrapping around the alphabet).`,
    };
  },
  function growingSkip(r) {
    const t = [r.int(0, 8)];
    const s = r.int(1, 2);
    for (let i = 0; i < 5; i++) t.push(t[i] + s + i);
    return {
      shown: t.slice(0, 5).map(L),
      next: L(t[5]),
      near: [1, -1, 2, -2, 3].map((k) => L(t[5] + k)),
      why: `The jump grows by one each time: +${s}, +${s + 1}, +${s + 2}, +${s + 3}, then +${s + 4}.`,
    };
  },
  function interleaved(r) {
    const a = r.int(0, 6);
    const b = r.int(19, 25);
    const da = r.int(1, 3);
    const db = r.int(1, 3);
    const t = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? a + da * (i / 2) : b - db * ((i - 1) / 2)));
    return {
      shown: t.slice(0, 7).map(L),
      next: L(t[7]),
      near: [1, -1, 2, -2, 3].map((k) => L(t[7] + k)).concat(L(t[6] + da)),
      why: `Two series alternate: one moves forward by ${da} from ${L(a)}, the other moves backward by ${db} from ${L(b)}. The missing letter belongs to the backward series.`,
    };
  },
  function pairs(r) {
    const a = r.int(0, 5);
    const b = r.int(20, 25);
    const da = r.int(1, 3);
    const db = r.int(1, 3);
    const pair = (i) => L(a + da * i) + L(b - db * i);
    return {
      shown: [0, 1, 2, 3].map(pair),
      next: pair(4),
      near: [
        L(a + da * 4) + L(b - db * 4 + 1),
        L(a + da * 4) + L(b - db * 4 - 1),
        L(a + da * 4 + 1) + L(b - db * 4),
        L(a + da * 4 - 1) + L(b - db * 4),
        L(a + da * 4 + 1) + L(b - db * 4 - 1),
      ],
      why: `First letters move forward by ${da}; second letters move backward by ${db}.`,
    };
  },
];

const near = (v) => [1, -1, 2, -2, 3].map((k) => L(v + k));

const HARD = [
  function periodThree(r) {
    const starts = [r.int(0, 6), r.int(8, 14), r.int(18, 25)];
    const steps = [r.int(1, 3), r.int(2, 4), -r.int(1, 3)];
    const t = Array.from({ length: 9 }, (_, i) => starts[i % 3] + steps[i % 3] * Math.floor(i / 3));
    return {
      shown: t.slice(0, 8).map(L),
      next: L(t[8]),
      near: near(t[8]).concat(L(t[7] + steps[1]), L(t[6] + steps[0])),
      why: `Three series take turns. Every third letter starting from ${L(starts[2])} moves ${steps[2] > 0 ? 'forward' : 'backward'} by ${Math.abs(steps[2])}: ${L(t[2])}, ${L(t[5])}, then ${L(t[8])}.`,
    };
  },
  function doublingJump(r) {
    const t = [r.int(0, 25)];
    for (let i = 0; i < 5; i++) t.push(t[i] + 2 ** i);
    return {
      shown: t.slice(0, 5).map(L),
      next: L(t[5]),
      near: near(t[5]).concat(L(t[4] + 8), L(t[4] + 5)),
      why: `The jump doubles: +1, +2, +4, +8, then +16, wrapping from Z back to A.`,
    };
  },
  function forwardBack(r) {
    const a = r.int(3, 6);
    const b = r.int(1, a - 1);
    const t = [r.int(0, 10)];
    for (let i = 0; i < 6; i++) t.push(i % 2 === 0 ? t[i] + a : t[i] - b);
    return {
      shown: t.slice(0, 6).map(L),
      next: L(t[6]),
      near: near(t[6]).concat(L(t[5] - b), L(t[5] + a - b)),
      why: `Two moves alternate: forward ${a}, back ${b}. The next move is forward ${a}.`,
    };
  },
  function letterAndNumber(r) {
    const k = r.int(2, 4);
    const a = r.int(0, 4);
    const fromZ = r.chance(0.5);
    const num = (i) => (fromZ ? 26 - i : i + 1);
    const item = (i) => L(i) + num(i);
    const idx = [0, 1, 2, 3, 4].map((j) => a + k * j);
    const n = idx[4];
    return {
      shown: idx.slice(0, 4).map(item),
      next: item(n),
      near: [L(n) + (n + 1), L(n) + (26 - n), L(n + 1) + num(n), L(n - 1) + num(n), L(n) + (num(n) + 1), L(n) + (num(n) - 1)].filter((x) => x !== item(n)),
      why: `The letters move forward ${k} each time, and each number is the letter's position in the alphabet counted from ${fromZ ? 'Z (Z = 1)' : 'A (A = 1)'}.`,
    };
  },
  function triples(r) {
    const a = r.int(0, 8);
    const g = r.int(2, 3);
    const s = r.int(1, 3);
    const grp = (i) => L(a + s * i) + L(a + s * i + g) + L(a + s * i + 2 * g);
    return {
      shown: [0, 1, 2, 3].map(grp),
      next: grp(4),
      near: [grp(5), L(a + s * 4) + L(a + s * 4 + g) + L(a + s * 4 + 2 * g + 1), L(a + s * 4) + L(a + s * 4 + g + 1) + L(a + s * 4 + 2 * g + 2), L(a + s * 4 + 1) + L(a + s * 4 + g + 1) + L(a + s * 4 + 2 * g + 1), L(a + s * 4 - 1) + L(a + s * 4 + g - 1) + L(a + s * 4 + 2 * g - 1)],
      why: `Inside each group the letters are ${g} apart; each group starts ${s} letter${s > 1 ? 's' : ''} after the last one.`,
    };
  },
];

export function letterSeries(rng, level = 2) {
  const pool = level === 1 ? PATTERNS.slice(0, 2) : level === 3 && rng.chance(0.75) ? HARD : PATTERNS;
  const gen = rng.pick(pool);
  const p = gen(rng);
  const { options, answerIndex } = buildOptions(rng, p.next, p.near);
  return {
    category: 'letters',
    title: 'Which comes next?',
    promptHtml: `<div class="series">${p.shown.join(',&nbsp; ')},&nbsp; <b>?</b></div>`,
    options,
    answerIndex,
    explanation: p.why,
    meta: { pattern: gen.name, hard: HARD.includes(gen) },
  };
}
