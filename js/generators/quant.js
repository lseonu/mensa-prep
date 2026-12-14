// Quick word problems: the kind you should be able to do in under 30 seconds.
import { buildOptions, nearMisses } from '../rng.js';

const REASONING = [
  function unitPrice(r) {
    const unit = r.int(2, 9);
    const n = r.int(3, 6);
    const m = r.int(7, 12);
    return {
      text: `${n} notebooks cost $${unit * n}. At the same price each, how much do ${m} notebooks cost?`,
      ans: unit * m,
      fmt: (v) => `$${v}`,
      extra: [unit * (m - n), unit * n + m],
      why: `One notebook costs $${unit * n} ÷ ${n} = $${unit}, so ${m} cost $${unit * m}.`,
    };
  },
  function speed(r) {
    const v = r.pick([40, 45, 50, 60, 70, 80]);
    const t1 = r.int(2, 4);
    const t2 = r.int(5, 7);
    return {
      text: `A train covers ${v * t1} km in ${t1} hours. At the same speed, how far does it travel in ${t2} hours?`,
      ans: v * t2,
      fmt: (x) => `${x} km`,
      extra: [v * (t2 - 1), v * (t2 + 1), v * t1 + t2],
      why: `Speed is ${v * t1} ÷ ${t1} = ${v} km/h, so in ${t2} hours it covers ${v * t2} km.`,
    };
  },
  function discount(r) {
    const p = r.pick([40, 60, 80, 120, 160, 200]);
    const x = r.pick([10, 15, 20, 25, 30, 40]);
    const off = (p * x) / 100;
    return {
      text: `A jacket priced at $${p} is reduced by ${x}%. What is the sale price?`,
      ans: p - off,
      fmt: (v) => `$${v}`,
      extra: [off, p - x, p + off],
      why: `${x}% of $${p} is $${off}, so the sale price is $${p} − $${off} = $${p - off}.`,
    };
  },
  function workers(r) {
    let a, d, b;
    do {
      a = r.int(2, 8);
      d = r.int(3, 12);
      b = r.int(2, 9);
    } while (b === a || (a * d) % b !== 0);
    return {
      text: `${a} painters can finish a job in ${d} days. Working at the same rate, how many days would ${b} painters need?`,
      ans: (a * d) / b,
      fmt: (v) => `${v} days`,
      extra: [d + (a - b), Math.round((d * b) / a), d],
      why: `The job is ${a} × ${d} = ${a * d} painter-days. ${a * d} ÷ ${b} = ${(a * d) / b} days. More painters means fewer days, not more.`,
    };
  },
  function average(r) {
    const nums = [r.int(4, 20), r.int(4, 20), r.int(4, 20), r.int(4, 20)];
    while (nums.reduce((s, v) => s + v, 0) % 4 !== 0) nums[3]++;
    const mean = nums.reduce((s, v) => s + v, 0) / 4;
    return {
      text: `The average of four numbers is ${mean}. Three of them are ${nums[0]}, ${nums[1]} and ${nums[2]}. What is the fourth?`,
      ans: nums[3],
      fmt: String,
      extra: [mean, mean * 4 - nums[0] - nums[1]],
      why: `The four numbers total 4 × ${mean} = ${mean * 4}. Subtract the three known: ${mean * 4} − ${nums[0] + nums[1] + nums[2]} = ${nums[3]}.`,
    };
  },
  function ratio(r) {
    let a, b;
    do {
      a = r.int(1, 5);
      b = r.int(2, 7);
    } while (a >= b);
    const part = r.pick([5, 10, 12, 20]);
    const total = part * (a + b);
    return {
      text: `$${total} is split between two people in the ratio ${a} : ${b}. How much is the larger share?`,
      ans: part * b,
      fmt: (v) => `$${v}`,
      extra: [part * a, total / 2, total - part],
      why: `There are ${a} + ${b} = ${a + b} parts, each worth $${total} ÷ ${a + b} = $${part}. The larger share is ${b} × $${part} = $${part * b}.`,
    };
  },
];

// Learned facts and procedures: recall, not reasoning.
const KNOWLEDGE = [
  function fractionToDecimal(r) {
    const table = [
      [1, 8, '0.125'], [3, 8, '0.375'], [5, 8, '0.625'], [7, 8, '0.875'], [3, 5, '0.6'], [7, 20, '0.35'],
      [9, 20, '0.45'], [3, 16, '0.1875'], [5, 16, '0.3125'], [7, 25, '0.28'], [11, 25, '0.44'], [3, 40, '0.075'],
    ];
    const [n, d, dec] = r.pick(table);
    const others = table.map((t) => t[2]).filter((v) => v !== dec);
    return {
      text: `Write ${n}/${d} as a decimal.`,
      ans: dec,
      options: [`0.${n}${d}`, `${n}.${d}`, ...r.shuffle(others).slice(0, 3)],
      why: `${n} ÷ ${d} = ${dec}. Memorise the eighths (0.125 steps), sixteenths, twentieths (0.05 steps) and twenty-fifths (0.04 steps) so these take two seconds.`,
    };
  },
  function percentOf(r) {
    const p = r.pick([5, 10, 15, 20, 25, 30, 40, 60, 75]);
    const n = r.pick([40, 60, 80, 120, 160, 200, 240, 300, 360, 480]);
    return {
      text: `What is ${p}% of ${n}?`,
      ans: (p * n) / 100,
      fmt: String,
      extra: [p + n, n / p, (p * n) / 10, n - p],
      why: `${p}% of ${n} = ${n} × ${p / 100} = ${(p * n) / 100}. Find 10% (${n / 10}) or 25% (${n / 4}) first and build from there.`,
    };
  },
  function power(r) {
    const cube = r.chance(0.3);
    const b = cube ? r.int(2, 6) : r.int(11, 25);
    const ans = cube ? b ** 3 : b ** 2;
    return {
      text: `What is ${b}${cube ? '³' : '²'}?`,
      ans,
      fmt: String,
      extra: [b * (cube ? 3 : 2), cube ? b ** 2 : (b + 1) ** 2, cube ? (b + 1) ** 3 : (b - 1) ** 2, ans + b, ans - b],
      why: `${b}${cube ? ` × ${b} × ${b}` : ` × ${b}`} = ${ans}. Squares up to 25² and cubes up to 6³ are worth knowing by heart.`,
    };
  },
  function squareRoot(r) {
    const b = r.int(6, 20);
    return {
      text: `What is the square root of ${b * b}?`,
      ans: b,
      fmt: String,
      extra: [(b * b) / 2, b * 2],
      why: `${b} × ${b} = ${b * b}, so the square root of ${b * b} is ${b}.`,
    };
  },
  function orderOfOperations(r) {
    const a = r.int(2, 12);
    const b = r.int(2, 9);
    const c = r.int(2, 9);
    const minus = r.chance(0.4) && a > b * c;
    const ans = minus ? a - b * c : a + b * c;
    return {
      text: `What is ${a} ${minus ? '−' : '+'} ${b} × ${c}?`,
      ans,
      fmt: String,
      extra: [minus ? (a - b) * c : (a + b) * c, a + b + c, a * b + c],
      why: `Multiply before you add or subtract: ${b} × ${c} = ${b * c}, then ${a} ${minus ? '−' : '+'} ${b * c} = ${ans}.`,
    };
  },
  function fractionOf(r) {
    const d = r.pick([3, 4, 5, 6, 8]);
    const n = r.int(1, d - 1);
    const whole = d * r.int(3, 15);
    return {
      text: `What is ${n}/${d} of ${whole}?`,
      ans: (whole / d) * n,
      fmt: String,
      extra: [whole / d, whole - n * d, (whole / d) * (d - n)],
      why: `${whole} ÷ ${d} = ${whole / d}, and ${n} × ${whole / d} = ${(whole / d) * n}.`,
    };
  },
  function unitFact(r) {
    const facts = [
      ['minutes', 'hours', 60], ['seconds', 'minutes', 60], ['hours', 'days', 24], ['days', 'weeks', 7],
      ['months', 'years', 12], ['millimetres', 'centimetres', 10], ['centimetres', 'metres', 100],
      ['grams', 'kilograms', 1000], ['items', 'dozen', 12], ['degrees', 'right angles', 90],
    ];
    const [small, big, k] = r.pick(facts);
    const n = r.int(2, 9);
    return {
      text: `How many ${small} are there in ${n} ${big}?`,
      ans: n * k,
      fmt: String,
      extra: [n + k, (n + 1) * k, (n - 1) * k, n * k * 10, (n * k) / 2],
      why: `One of the larger unit is ${k} ${small}, so ${n} × ${k} = ${n * k}.`,
    };
  },
  function percentToFraction(r) {
    const table = [['12.5%', '1/8'], ['20%', '1/5'], ['25%', '1/4'], ['37.5%', '3/8'], ['40%', '2/5'], ['60%', '3/5'], ['62.5%', '5/8'], ['75%', '3/4'], ['80%', '4/5'], ['87.5%', '7/8'], ['5%', '1/20'], ['4%', '1/25']];
    const [pc, fr] = r.pick(table);
    return {
      text: `Which fraction is equal to ${pc}?`,
      ans: fr,
      options: r.shuffle(table.map((t) => t[1]).filter((v) => v !== fr)).slice(0, 4),
      why: `${pc} = ${fr}. The eighths (12.5% each) and fifths (20% each) come up constantly.`,
    };
  },
];

function build(rng, templates, title) {
  const t = rng.pick(templates)(rng);
  const wrong = t.options || nearMisses(t.ans, t.extra).filter((v) => Number.isInteger(v) && v > 0).map(t.fmt);
  const { options, answerIndex } = buildOptions(rng, t.options ? t.ans : t.fmt(t.ans), wrong);
  return { category: 'quant', title, promptHtml: `<div class="premises">${t.text}</div>`, options, answerIndex, explanation: t.why };
}

export const quantKnowledge = (rng) => build(rng, KNOWLEDGE, 'Answer from memory, no calculator.');
export const quantReasoning = (rng) => build(rng, REASONING, 'Solve quickly, no calculator.');
export const quant = (rng) => (rng.chance(0.4) ? quantKnowledge(rng) : quantReasoning(rng));
