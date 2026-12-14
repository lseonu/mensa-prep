import { buildOptions } from '../rng.js';

const NOUNS = ['blickets', 'dorfs', 'wugs', 'zems', 'tavs', 'plims', 'gorps', 'nebs', 'fendles', 'korbs'];
const NONE = 'None of these necessarily follows';

// Each form: premises, the valid conclusion (or NONE), tempting wrong conclusions, and why.
const FORMS = [
  (A, B, C) => ({
    premises: [`All ${A} are ${B}.`, `All ${B} are ${C}.`],
    answer: `All ${A} are ${C}`,
    wrong: [`All ${C} are ${A}`, `No ${A} are ${C}`, `Some ${A} are not ${C}`],
    why: `Every ${A.slice(0, -1)} is inside the ${B}, which sit entirely inside the ${C}. The reverse ("all ${C} are ${A}") does not follow.`,
  }),
  (A, B, C) => ({
    premises: [`All ${A} are ${B}.`, `No ${B} are ${C}.`],
    answer: `No ${A} are ${C}`,
    wrong: [`Some ${A} are ${C}`, `All ${C} are ${A}`, `All ${B} are ${A}`],
    why: `The ${A} are all ${B}, and the ${B} never overlap the ${C}.`,
  }),
  (A, B, C) => ({
    premises: [`Some ${A} are ${B}.`, `All ${B} are ${C}.`],
    answer: `Some ${A} are ${C}`,
    wrong: [`All ${A} are ${C}`, `No ${A} are ${C}`, `All ${C} are ${B}`],
    why: `The ${A} that are ${B} must also be ${C}. Nothing is said about the rest of the ${A}.`,
  }),
  (A, B, C) => ({
    premises: [`All ${A} are ${B}.`, `Some ${B} are ${C}.`],
    answer: NONE,
    wrong: [`Some ${A} are ${C}`, `All ${A} are ${C}`, `No ${A} are ${C}`],
    why: `The ${B} that are ${C} might or might not include any ${A}. Draw it: the ${A} circle can sit inside ${B} either touching or missing ${C}.`,
  }),
  (A, B, C) => ({
    premises: [`No ${A} are ${B}.`, `All ${C} are ${B}.`],
    answer: `No ${C} are ${A}`,
    wrong: [`Some ${C} are ${A}`, `All ${A} are ${C}`, `All ${B} are ${C}`],
    why: `Every ${C.slice(0, -1)} is one of the ${B}, and none of the ${B} are ${A}.`,
  }),
  (A, B, C) => ({
    premises: [`All ${A} are ${B}.`, `Some ${A} are ${C}.`],
    answer: `Some ${B} are ${C}`,
    wrong: [`All ${B} are ${C}`, `No ${B} are ${C}`, `All ${C} are ${A}`],
    why: `The ${A} that are ${C} are also ${B}, so at least some ${B} are ${C}.`,
  }),
  (A, B, C) => ({
    premises: [`Some ${A} are ${B}.`, `Some ${B} are ${C}.`],
    answer: NONE,
    wrong: [`Some ${A} are ${C}`, `No ${A} are ${C}`, `All ${A} are ${C}`],
    why: `Two "some" statements never force a conclusion: the ${B} that are ${A} may be different from the ${B} that are ${C}.`,
  }),
];

function syllogism(rng) {
  const [A, B, C] = rng.shuffle(NOUNS);
  const f = rng.pick(FORMS)(A, B, C);
  const others = f.answer === NONE ? f.wrong : [...rng.shuffle(f.wrong).slice(0, 2), NONE];
  const { options, answerIndex } = buildOptions(rng, f.answer, others);
  return {
    title: 'Assume the statements are true. Which conclusion must follow?',
    promptHtml: `<div class="premises">${f.premises.join('<br>')}</div>`,
    options,
    answerIndex,
    explanation: f.why,
  };
}

const NAMES = ['Ana', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn', 'Gus', 'Hana', 'Ivo', 'Juno'];
const SCALES = [
  { more: 'taller than', less: 'shorter than', top: 'tallest', bottom: 'shortest' },
  { more: 'older than', less: 'younger than', top: 'oldest', bottom: 'youngest' },
  { more: 'faster than', less: 'slower than', top: 'fastest', bottom: 'slowest' },
];

function ordering(rng) {
  const n = rng.int(4, 5);
  const order = rng.shuffle(NAMES).slice(0, n); // order[0] ranks highest
  const s = rng.pick(SCALES);
  const clues = rng.shuffle(
    order.slice(0, -1).map((hi, i) =>
      rng.chance(0.5) ? `${hi} is ${s.more} ${order[i + 1]}.` : `${order[i + 1]} is ${s.less} ${hi}.`,
    ),
  );
  const asks = [
    [0, `the ${s.top}`],
    [1, `second ${s.top}`],
    [n - 1, `the ${s.bottom}`],
    [n - 2, `second ${s.bottom}`],
  ];
  const [idx, label] = rng.pick(asks);
  const options = rng.shuffle(order);
  return {
    title: `Who is ${label}?`,
    promptHtml: `<div class="premises">${clues.join('<br>')}</div>`,
    options,
    answerIndex: options.indexOf(order[idx]),
    explanation: `Chain the clues into one line, ${s.top} first: ${order.join(' → ')}.`,
  };
}

export function logic(rng) {
  return { category: 'logic', ...(rng.chance(0.5) ? syllogism(rng) : ordering(rng)) };
}
