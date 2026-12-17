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

function syllogism(rng, forms = FORMS) {
  const [A, B, C] = rng.shuffle(NOUNS);
  const f = rng.pick(forms)(A, B, C);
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

function ordering(rng, n = rng.int(4, 5)) {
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

// Three premises chain four terms; the conclusion has to bridge all of them.
const CHAINS = [
  (A, B, C, D) => ({
    premises: [`All ${A} are ${B}.`, `All ${B} are ${C}.`, `All ${C} are ${D}.`],
    answer: `All ${A} are ${D}`,
    wrong: [`All ${D} are ${A}`, `No ${A} are ${D}`, `Some ${D} are not ${A}`],
    why: `Each group sits inside the next: ${A} inside ${B} inside ${C} inside ${D}. Nothing says the ${D} are only ${A}.`,
  }),
  (A, B, C, D) => ({
    premises: [`All ${A} are ${B}.`, `All ${B} are ${C}.`, `No ${C} are ${D}.`],
    answer: `No ${A} are ${D}`,
    wrong: [`Some ${A} are ${D}`, `All ${D} are ${A}`, `Some ${D} are ${B}`],
    why: `Every ${A.slice(0, -1)} is a ${C.slice(0, -1)}, and no ${C.slice(0, -1)} is a ${D.slice(0, -1)}.`,
  }),
  (A, B, C, D) => ({
    premises: [`Some ${A} are ${B}.`, `All ${B} are ${C}.`, `All ${C} are ${D}.`],
    answer: `Some ${A} are ${D}`,
    wrong: [`All ${A} are ${D}`, `No ${A} are ${D}`, `All ${D} are ${A}`],
    why: `The ${A} that are ${B} are also ${C}, so also ${D}. Nothing is said about the other ${A}.`,
  }),
  (A, B, C, D) => ({
    premises: [`All ${A} are ${B}.`, `Some ${B} are ${C}.`, `All ${C} are ${D}.`],
    answer: NONE,
    wrong: [`Some ${A} are ${D}`, `Some ${A} are ${C}`, `All ${A} are ${D}`],
    why: `The chain breaks at "some": the ${B} that are ${C} need not include any ${A}. You can conclude "some ${B} are ${D}", but nothing about the ${A}.`,
  }),
  (A, B, C, D) => ({
    premises: [`No ${A} are ${B}.`, `All ${C} are ${B}.`, `All ${D} are ${C}.`],
    answer: `No ${D} are ${A}`,
    wrong: [`Some ${D} are ${A}`, `All ${A} are ${D}`, `Some ${A} are ${C}`],
    why: `Every ${D.slice(0, -1)} is a ${C.slice(0, -1)}, so a ${B.slice(0, -1)}, and no ${B.slice(0, -1)} is a ${A.slice(0, -1)}.`,
  }),
  (A, B, C, D) => ({
    premises: [`Some ${A} are not ${B}.`, `All ${C} are ${B}.`, `All ${D} are ${C}.`],
    answer: `Some ${A} are not ${D}`,
    wrong: [`Some ${D} are not ${A}`, `No ${A} are ${D}`, `Some ${A} are ${D}`],
    why: `The ${A} that are not ${B} cannot be ${D}, because every ${D.slice(0, -1)} is a ${B.slice(0, -1)}.`,
  }),
];

// Real-world words where the believable conclusion is the wrong one (or the right one sounds absurd).
// The trap is listed first so it is always among the options.
const BELIEF = [
  { premises: ['All roses are flowers.', 'Some flowers are wild plants.'], answer: NONE, wrong: ['Some roses are wild plants', 'No roses are wild plants', 'All roses are wild plants'],
    why: 'Wild roses exist, so it sounds true, but the wild flowers here might all be other flowers. Judge the form, not the facts.' },
  { premises: ['All dogs are mammals.', 'All mammals are animals.'], answer: 'All dogs are animals', wrong: ['Some animals are not mammals', 'All animals are dogs', 'No dogs are animals'],
    why: '"Some animals are not mammals" is true in real life, but these two statements do not say so. Only "all dogs are animals" follows from them.' },
  { premises: ['All fruits are vegetables.', 'All vegetables are green things.'], answer: 'All fruits are green things', wrong: ['Some fruits are not green things', 'No fruits are green things', 'All green things are fruits'],
    why: 'The premises are false in real life, but if they were true, every fruit would be green. Validity is about form, not facts.' },
  { premises: ['No reptiles are mammals.', 'Some pets are reptiles.'], answer: 'Some pets are not mammals', wrong: ['Some pets are mammals', 'No pets are mammals', 'All mammals are pets'],
    why: 'The pets that are reptiles cannot be mammals. "Some pets are mammals" is true in life but not stated here.' },
  { premises: ['All metals are conductors.', 'Some conductors are liquids.'], answer: NONE, wrong: ['Some metals are liquids', 'No metals are liquids', 'All liquids are metals'],
    why: 'Mercury makes "some metals are liquids" true in real life, but the liquid conductors here might all be non-metals.' },
  { premises: ['All birds are fliers.', 'All penguins are birds.'], answer: 'All penguins are fliers', wrong: ['No penguins are fliers', 'All fliers are penguins', 'Some birds are not penguins'],
    why: 'Real penguins cannot fly, but the first premise says every bird flies. Accept the premises, then follow them.' },
  { premises: ['Some athletes are swimmers.', 'Some swimmers are teenagers.'], answer: NONE, wrong: ['Some athletes are teenagers', 'No athletes are teenagers', 'All swimmers are athletes'],
    why: 'Two "some" statements never link: the swimmers who are athletes may not be the swimmers who are teenagers.' },
  { premises: ['No vegetables are sweet things.', 'All carrots are vegetables.'], answer: 'No carrots are sweet things', wrong: ['Some carrots are sweet things', 'All vegetables are carrots', 'Some sweet things are vegetables'],
    why: 'Carrots taste sweet in real life, but the premises rule it out: every carrot is a vegetable and no vegetable is sweet.' },
  { premises: ['All poets are writers.', 'No writers are millionaires.'], answer: 'No poets are millionaires', wrong: ['Some poets are millionaires', 'All writers are poets', 'Some millionaires are writers'],
    why: 'Every poet is a writer and no writer is a millionaire, so no poet is either.' },
  { premises: ['All whales are swimmers.', 'No fish are whales.'], answer: NONE, wrong: ['No fish are swimmers', 'Some fish are not swimmers', 'All swimmers are whales'],
    why: 'Fish are not whales, but nothing stops them being swimmers too. Leaving one group says nothing about the larger one.' },
  { premises: ['All squares are rectangles.', 'No circles are rectangles.'], answer: 'No circles are squares', wrong: ['Some circles are squares', 'All rectangles are squares', 'Some rectangles are circles'],
    why: 'Every square is a rectangle and no circle is a rectangle, so no circle can be a square.' },
  { premises: ['Some students are musicians.', 'All musicians are listeners.'], answer: 'Some students are listeners', wrong: ['All students are listeners', 'All listeners are musicians', 'No students are listeners'],
    why: 'The students who are musicians are listeners. The rest of the students are not covered.' },
];

function chain(rng) {
  const [A, B, C, D] = rng.shuffle(NOUNS);
  return pose(rng, rng.pick(CHAINS)(A, B, C, D), false);
}

function belief(rng) {
  return pose(rng, rng.pick(BELIEF), true);
}

function pose(rng, f, keepTrap) {
  let others;
  if (f.answer === NONE) others = f.wrong;
  else {
    const [trap, ...rest] = f.wrong;
    others = [...(keepTrap ? [trap, rng.pick(rest)] : rng.shuffle(f.wrong).slice(0, 2)), NONE];
  }
  const { options, answerIndex } = buildOptions(rng, f.answer, others);
  return {
    title: 'Assume the statements are true, even if they are not. Which conclusion must follow?',
    promptHtml: `<div class="premises">${f.premises.join('<br>')}</div>`,
    options,
    answerIndex,
    explanation: f.why,
  };
}

// Six people with one redundant clue; any rank can be asked, including the middle ones.
function hardOrdering(rng) {
  const order = rng.shuffle(NAMES).slice(0, 6);
  const s = rng.pick(SCALES);
  const say = (hi, lo) => (rng.chance(0.5) ? `${hi} is ${s.more} ${lo}.` : `${lo} is ${s.less} ${hi}.`);
  const j = rng.int(0, 3);
  const clues = rng.shuffle([...order.slice(0, -1).map((hi, i) => say(hi, order[i + 1])), say(order[j], order[j + 2])]);
  const idx = rng.int(0, 5);
  const ord = ['', 'second ', 'third ', 'fourth ', 'fifth ', 'sixth '][idx];
  const options = rng.shuffle(order);
  return {
    title: `Who is the ${ord}${s.top}?`.replace('the sixth ' + s.top, 'the ' + s.bottom),
    promptHtml: `<div class="premises">${clues.join('<br>')}</div>`,
    options,
    answerIndex: options.indexOf(order[idx]),
    explanation: `Chain the clues into one line, ${s.top} first: ${order.join(' → ')}. One clue repeats what the others already imply.`,
  };
}

export function logic(rng, level = 2) {
  if (level === 3) {
    const x = rng.next();
    return { category: 'logic', ...(x < 0.35 ? chain(rng) : x < 0.7 ? belief(rng) : hardOrdering(rng)) };
  }
  if (level === 1) return { category: 'logic', ...(rng.chance(0.5) ? syllogism(rng, FORMS.filter((f) => f('a', 'b', 'c').answer !== NONE)) : ordering(rng, 4)) };
  return { category: 'logic', ...(rng.chance(0.5) ? syllogism(rng) : ordering(rng)) };
}
