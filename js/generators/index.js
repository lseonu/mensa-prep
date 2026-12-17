import { matrix } from './matrix.js';
import { numberSeries } from './number.js';
import { letterSeries } from './letters.js';
import { spatial } from './spatial.js';
import { verbal, oddWordOut, wordOpposites } from './verbal.js';
import { logic } from './logic.js';
import { quant, quantKnowledge, quantReasoning } from './quant.js';
import { figureAnalogy, figureSequence } from './figures.js';
import { knowledge } from './knowledge.js';

export const CATEGORIES = [
  { id: 'matrix', name: 'Matrix reasoning', blurb: '3×3 figure grids with a missing cell, like the Mensa Norway and Denmark online tests.', gen: matrix, mock: 5, levels: true },
  { id: 'analogy', name: 'Figure analogies', blurb: 'The first figure is to the second as the third is to which option?', gen: figureAnalogy, mock: 3, levels: true },
  { id: 'sequence', name: 'Figure sequences', blurb: 'Pick the figure that comes next in the row.', gen: figureSequence, mock: 3, levels: true },
  { id: 'number', name: 'Number series', blurb: 'Find the rule, give the next term.', gen: numberSeries, mock: 4, levels: true },
  { id: 'spatial', name: 'Mental rotation', blurb: 'Tell rotations from mirror images.', gen: spatial, mock: 3, levels: true },
  { id: 'verbal', name: 'Vocabulary and verbal', blurb: 'Odd word out, synonyms, opposites and analogies.', gen: verbal, mock: 8, levels: true },
  { id: 'letters', name: 'Letter series', blurb: 'Alphabet patterns and paired sequences.', gen: letterSeries, mock: 2, levels: true },
  { id: 'logic', name: 'Logic', blurb: 'Syllogisms and ordering puzzles.', gen: logic, mock: 3, levels: true },
  { id: 'quant', name: 'Quick maths', blurb: 'Short word problems and fraction-to-decimal conversions.', gen: quant, mock: 4, levels: true },
  { id: 'knowledge', name: 'General knowledge', blurb: 'Sort famous names into categories, as reported for the US test.', gen: knowledge, mock: 5 },
];

const byId = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export const LEVELS = [
  { id: 1, name: 'Easy' },
  { id: 2, name: 'Standard' },
  { id: 3, name: 'Hard' },
];

// Option order is ignored so a reshuffled word list still counts as a repeat.
const fingerprint = (q) => q.title + q.promptHtml + [...q.options].sort().join('|');

// Draw `count` different questions from one generator.
function draw(rng, gen, count, level, seen = new Set()) {
  return Array.from({ length: count }, () => {
    let q;
    let tries = 0;
    do q = gen(rng, level);
    while (seen.has(fingerprint(q)) && ++tries < 60);
    seen.add(fingerprint(q));
    return q;
  });
}

// Build a set of questions without repeats. `plan` is a list of category ids.
// `level` is 1 easy, 2 standard or 3 hard; general knowledge ignores it.
export function buildSet(rng, plan, level = 2) {
  const seen = new Set();
  return plan.map((id) => draw(rng, byId[id].gen, 1, level, seen)[0]);
}

export const mockPlan = (rng) => rng.shuffle(CATEGORIES.flatMap((c) => Array(c.mock).fill(c.id)));

// The seven separately timed sections reported for the US admission battery.
// Counts and minutes are this trainer's choice within the reported ranges, not the real test's.
export const EXAM_SECTIONS = [
  { id: 'general', name: 'General knowledge', count: 28, minutes: 4, gen: knowledge },
  { id: 'odd', name: 'Odd word out', count: 24, minutes: 3, gen: oddWordOut },
  { id: 'opposites', name: 'Word opposites', count: 24, minutes: 3, gen: wordOpposites },
  { id: 'analogies', name: 'Figure analogies', count: 20, minutes: 8, gen: figureAnalogy },
  { id: 'sequences', name: 'Figure sequences', count: 20, minutes: 8, gen: figureSequence },
  { id: 'qknowledge', name: 'Quantitative knowledge', count: 25, minutes: 5, gen: quantKnowledge },
  { id: 'qreasoning', name: 'Quantitative reasoning', count: 24, minutes: 10, gen: (rng, level) => (rng.chance(0.5) ? numberSeries(rng, level) : quantReasoning(rng, level)) },
];

export const buildExam = (rng, level = 2) =>
  EXAM_SECTIONS.map(({ id, name, minutes, count, gen }) => ({ id, name, minutes, questions: draw(rng, gen, count, level) }));
