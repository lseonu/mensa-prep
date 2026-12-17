import { buildOptions, nearMisses } from '../rng.js';

const signed = (n) => (n >= 0 ? `+${n}` : `−${-n}`);

const PATTERNS = [
  function arithmetic(r) {
    const a = r.int(1, 40);
    const d = r.pick([-1, 1]) * r.int(2, 12);
    const t = Array.from({ length: 7 }, (_, i) => a + d * i);
    return { shown: t.slice(0, 6), next: t[6], why: `Constant step: each term is ${signed(d)} from the one before.` };
  },
  function geometric(r) {
    const a = r.int(1, 5);
    const k = r.pick([2, 3]);
    const t = Array.from({ length: 6 }, (_, i) => a * k ** i);
    return { shown: t.slice(0, 5), next: t[5], why: `Each term is the previous one × ${k}.`, extra: [t[4] + (t[4] - t[3])] };
  },
  function growingStep(r) {
    const d = r.int(1, 5);
    const k = r.int(1, 4);
    const t = [r.int(1, 10)];
    for (let i = 0; i < 6; i++) t.push(t[i] + d + k * i);
    const diffs = t.slice(1).map((v, i) => v - t[i]);
    return {
      shown: t.slice(0, 6),
      next: t[6],
      why: `The gaps themselves grow by ${k}: ${diffs.slice(0, 5).join(', ')}, then ${diffs[5]}.`,
      extra: [t[5] + diffs[4]],
    };
  },
  function alternatingOps(r) {
    const p = r.int(1, 5);
    if (r.chance(0.5)) {
      const t = [r.int(1, 5)];
      for (let i = 0; i < 6; i++) t.push(i % 2 === 0 ? t[i] + p : t[i] * 2);
      return { shown: t.slice(0, 6), next: t[6], why: `Two operations alternate: +${p}, then ×2.`, extra: [t[5] * 2] };
    }
    const q = r.int(1, p + 3) + p; // add q, subtract p (q > p so it drifts upward)
    const t = [r.int(5, 20)];
    for (let i = 0; i < 6; i++) t.push(i % 2 === 0 ? t[i] + q : t[i] - p);
    return { shown: t.slice(0, 6), next: t[6], why: `Two operations alternate: +${q}, then −${p}.`, extra: [t[5] - p] };
  },
  function interleaved(r) {
    const a = r.int(1, 15);
    const b = r.int(20, 50);
    const da = r.int(2, 6);
    const db = -r.int(2, 6);
    const t = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? a + da * (i / 2) : b + db * ((i - 1) / 2)));
    return {
      shown: t.slice(0, 7),
      next: t[7],
      why: `Two series are interleaved. Odd positions go ${signed(da)}; even positions go ${signed(db)}. The missing term belongs to the second series.`,
      extra: [t[6] + da, t[6] + (t[6] - t[5])],
    };
  },
  function fibonacciLike(r) {
    const t = [r.int(1, 6), r.int(1, 6)];
    for (let i = 2; i < 7; i++) t.push(t[i - 1] + t[i - 2]);
    return { shown: t.slice(0, 6), next: t[6], why: 'Each term is the sum of the two terms before it.', extra: [t[5] * 2 - t[4] + 1] };
  },
  function powers(r) {
    const c = r.int(-3, 3);
    const e = r.pick([2, 3]);
    const start = e === 2 ? r.int(1, 5) : 1;
    const t = Array.from({ length: 6 }, (_, i) => (start + i) ** e + c);
    const label = e === 2 ? 'squares' : 'cubes';
    const offset = c === 0 ? '' : ` ${c > 0 ? 'plus' : 'minus'} ${Math.abs(c)}`;
    return { shown: t.slice(0, 5), next: t[5], why: `Consecutive ${label}${offset}, starting from ${start}${e === 2 ? '²' : '³'}.` };
  },
  function multiplyThenAdd(r) {
    let s, m, c;
    do {
      s = r.int(1, 4);
      m = r.pick([2, 3]);
      c = r.pick([-2, -1, 1, 2, 3]);
    } while (s * m + c <= s);
    const t = [s];
    for (let i = 0; i < 5; i++) t.push(t[i] * m + c);
    return { shown: t.slice(0, 5), next: t[5], why: `Each term is the previous one × ${m}, then ${signed(c)}.`, extra: [t[4] * m, t[4] * m - c] };
  },
];

// Hard items use the features research links to difficulty: longer periods, two operations at once,
// gaps that follow their own rule, and larger numbers.
const HARD = [
  function periodThree(r) {
    const starts = [r.int(1, 9), r.int(10, 20), r.int(21, 40)];
    const steps = [r.int(2, 5), r.int(3, 7), -r.int(2, 6)];
    const t = Array.from({ length: 9 }, (_, i) => starts[i % 3] + steps[i % 3] * Math.floor(i / 3));
    return {
      shown: t.slice(0, 8),
      next: t[8],
      why: `Three series take turns (period 3). Every third term goes ${signed(steps[0])}, ${signed(steps[1])} and ${signed(steps[2])} respectively. The missing term is in the third series: ${t[5]} ${signed(steps[2])} = ${t[8]}.`,
      extra: [t[7] + steps[1], t[7] + (t[7] - t[6]), t[6] + steps[0]],
    };
  },
  function doublingGaps(r) {
    const d = r.int(1, 3);
    let t0;
    do t0 = r.int(1, 12);
    while (t0 === d);
    const t = [t0];
    for (let i = 0; i < 6; i++) t.push(t[i] + d * 2 ** i);
    return {
      shown: t.slice(0, 6),
      next: t[6],
      why: `The gaps double each time: ${[0, 1, 2, 3, 4].map((i) => d * 2 ** i).join(', ')}, then ${d * 32}.`,
      extra: [t[5] + d * 16, t[5] * 2, t[5] + d * 24],
    };
  },
  function squareGaps(r) {
    const t = [r.int(1, 15)];
    const k = r.int(1, 2);
    for (let i = 0; i < 6; i++) t.push(t[i] + (i + k) ** 2);
    return {
      shown: t.slice(0, 6),
      next: t[6],
      why: `The gaps are square numbers: ${[0, 1, 2, 3, 4].map((i) => (i + k) ** 2).join(', ')}, then ${(5 + k) ** 2}.`,
      extra: [t[5] + (4 + k) ** 2, t[5] + (4 + k) ** 2 + 2 * (4 + k), t[5] + 2 * (t[5] - t[4]) - (t[4] - t[3])],
    };
  },
  function doubleThenAddIndex(r) {
    const t = [r.int(1, 4)];
    const c = r.int(0, 2);
    for (let i = 0; i < 5; i++) t.push(t[i] * 2 + i + c);
    return {
      shown: t.slice(0, 5),
      next: t[5],
      why: `Each term is the previous one × 2, plus a number that grows by one: +${c}, +${c + 1}, +${c + 2}, +${c + 3}, then +${c + 4}.`,
      extra: [t[4] * 2 + c + 3, t[4] * 2, t[4] + (t[4] - t[3]) * 2],
    };
  },
  function mixedInterleave(r) {
    const a = r.int(1, 4);
    const b = r.int(30, 60);
    const db = r.int(3, 9);
    const t = Array.from({ length: 8 }, (_, i) => (i % 2 === 0 ? a * 2 ** (i / 2) : b - db * ((i - 1) / 2)));
    return {
      shown: t.slice(0, 7),
      next: t[7],
      why: `Two series alternate, each with its own operation: odd positions double (${a}, ${a * 2}, ${a * 4}, ${a * 8}); even positions go −${db}. The missing term is in the second series.`,
      extra: [t[6] * 2, t[5] - 2 * db, t[6] - db],
    };
  },
  function tribonacci(r) {
    const t = [r.int(0, 2), r.int(1, 3), r.int(1, 4)];
    for (let i = 3; i < 8; i++) t.push(t[i - 1] + t[i - 2] + t[i - 3]);
    return {
      shown: t.slice(0, 7),
      next: t[7],
      why: 'Each term is the sum of the three terms before it.',
      extra: [t[6] + t[5], t[6] * 2, t[6] + t[5] + t[4] + 1],
    };
  },
  function alternatingSign(r) {
    const a = r.int(1, 5);
    const k = r.pick([-2, -3]);
    const t = Array.from({ length: 6 }, (_, i) => a * k ** i);
    return {
      shown: t.slice(0, 5),
      next: t[5],
      why: `Each term is the previous one × (${k}), so the sign flips every step.`,
      extra: [-t[5], t[4] * -k, t[4] + (t[4] - t[3])],
    };
  },
  function primeGaps(r) {
    const P = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37];
    const s = r.int(0, 5);
    const ps = P.slice(s, s + 6);
    const c = r.int(1, 20);
    const t = [c];
    for (let i = 0; i < 6; i++) t.push(t[i] + ps[i]);
    return {
      shown: t.slice(0, 6),
      next: t[6],
      why: `The gaps are consecutive prime numbers: ${ps.slice(0, 5).join(', ')}, then ${ps[5]}.`,
      extra: [t[5] + ps[4] + 2, t[5] + ps[4] + 1, t[5] + ps[4]],
    };
  },
];

const EASY = [PATTERNS[0], PATTERNS[1], PATTERNS[2], PATTERNS[6]];

// Easy uses one-rule series only; hard draws mostly from HARD.
export function numberSeries(rng, level = 2) {
  const pool = level === 1 ? EASY : level === 3 && rng.chance(0.75) ? HARD : PATTERNS;
  const gen = rng.pick(pool);
  const p = gen(rng);
  const { options, answerIndex } = buildOptions(rng, p.next, nearMisses(p.next, p.extra));
  return {
    category: 'number',
    title: 'Which number comes next?',
    promptHtml: `<div class="series">${p.shown.join(',&nbsp; ')},&nbsp; <b>?</b></div>`,
    options,
    answerIndex,
    explanation: p.why,
    meta: { pattern: gen.name, hard: HARD.includes(gen) },
  };
}
