// How strong everyone probably is, worked out again from all results every time. Nothing is updated step by step, so
// the order of games does not matter and deleting a result really removes its effect.
//
// A side's strength is the sum of its people. The chance of winning is a logistic curve over the difference. Each
// person starts at the strength you gave them, and results move them away from it only as far as they have to
// (a normal prior; the answer is the single best fit, found with Newton's method).

export const LEVELS = [-0.8, -0.4, 0, 0.4, 0.8]; // what 1 to 5 mean
export const BODY = 0.8; // what one more person on a side is worth, even an average one
const SPREAD = 0.6; // how far a person may really be from the strength you gave them

/** What a result says about how the sides compare. A clear win says more than a narrow one. */
export const RESULTS = { left2: 1, left: 0.75, draw: 0.5, right: 0.25, right2: 0 };

const curve = (x) => 1 / (1 + Math.exp(-x));
const weightOf = (ids, strengths) => ids.reduce((sum, id) => sum + BODY + (strengths.get(id) ?? 0), 0);

/** The chance, from 0 to 1, that the left side wins. */
export const chance = (left, right, strengths) => curve(weightOf(left, strengths) - weightOf(right, strengths));

/** people: [{ id, level }], rounds: [{ left, right, result }], result is a key of RESULTS or null. */
export function estimate(people, rounds) {
  const start = people.map(({ level }) => LEVELS[level - 1]);
  const place = new Map(people.map(({ id }, i) => [id, i]));
  const games = rounds.filter(({ result }) => result).map(({ left, right, result }) => ({
    signs: [...left.map((id) => [place.get(id), 1]), ...right.map((id) => [place.get(id), -1])].filter(([i]) => i !== undefined),
    extra: BODY * (left.length - right.length),
    score: RESULTS[result],
  }));
  const values = [...start];
  const size = people.length;
  const pull = 1 / SPREAD ** 2;
  for (let step = 0; step < 30 && games.length; step++) {
    const slope = values.map((value, i) => pull * (value - start[i]));
    const bend = values.map((_, i) => values.map((__, j) => (i === j ? pull : 0)));
    for (const { signs, extra, score } of games) {
      const p = curve(signs.reduce((sum, [i, sign]) => sum + sign * values[i], extra));
      for (const [i, a] of signs) {
        slope[i] += a * (p - score);
        for (const [j, b] of signs) bend[i][j] += a * b * p * (1 - p);
      }
    }
    const change = solve(bend, slope);
    for (let i = 0; i < size; i++) values[i] -= Math.max(-1, Math.min(1, change[i]));
    if (Math.max(...change.map(Math.abs)) < 1e-7) break;
  }
  return new Map(people.map(({ id }, i) => [id, values[i]]));
}

/** Gaussian elimination. The matrix is always positive definite here, so no row has to be swapped. */
function solve(matrix, right) {
  const rows = matrix.map((row, i) => [...row, right[i]]);
  const size = rows.length;
  for (let i = 0; i < size; i++) {
    for (let j = i + 1; j < size; j++) {
      const share = rows[j][i] / rows[i][i];
      if (share) for (let k = i; k <= size; k++) rows[j][k] -= share * rows[i][k];
    }
  }
  const answer = Array(size).fill(0);
  for (let i = size - 1; i >= 0; i--) {
    let left = rows[i][size];
    for (let j = i + 1; j < size; j++) left -= rows[i][j] * answer[j];
    answer[i] = left / rows[i][i];
  }
  return answer;
}
