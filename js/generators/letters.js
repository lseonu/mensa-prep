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

export function letterSeries(rng) {
  const p = rng.pick(PATTERNS)(rng);
  const { options, answerIndex } = buildOptions(rng, p.next, p.near);
  return {
    category: 'letters',
    title: 'Which comes next?',
    promptHtml: `<div class="series">${p.shown.join(',&nbsp; ')},&nbsp; <b>?</b></div>`,
    options,
    answerIndex,
    explanation: p.why,
  };
}
