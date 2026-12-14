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

export function numberSeries(rng) {
  const p = rng.pick(PATTERNS)(rng);
  const { options, answerIndex } = buildOptions(rng, p.next, nearMisses(p.next, p.extra));
  return {
    category: 'number',
    title: 'Which number comes next?',
    promptHtml: `<div class="series">${p.shown.join(',&nbsp; ')},&nbsp; <b>?</b></div>`,
    options,
    answerIndex,
    explanation: p.why,
  };
}
