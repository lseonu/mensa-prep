// Small seeded RNG (mulberry32) so every question can be reproduced from a seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle(arr) {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

// Mix the correct answer with up to n-1 unique distractors and shuffle.
export function buildOptions(rng, correct, distractors, n = 4) {
  const seen = new Set([String(correct)]);
  const unique = [];
  for (const d of distractors) {
    const k = String(d);
    if (!seen.has(k)) {
      seen.add(k);
      unique.push(k);
    }
  }
  const options = rng.shuffle([String(correct), ...rng.shuffle(unique).slice(0, n - 1)]);
  return { options, answerIndex: options.indexOf(String(correct)) };
}

// Plausible wrong answers near a numeric answer.
export function nearMisses(ans, extras = []) {
  const out = [...extras];
  for (const d of [1, 2, 3, 5, 10]) out.push(ans + d, ans - d);
  return out.filter((v) => v !== ans && (ans <= 0 || v > 0));
}
