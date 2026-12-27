// Who plays, who rests, and who is with whom.
import { chance } from "./strength.js";

const pairKey = (a, b) => (a < b ? `${a} ${b}` : `${b} ${a}`);

export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** How many people play, for a number of people who are here. perSide 0 means as many as possible. */
export function playing(here, perSide, everyone) {
  const most = perSide ? Math.min(here, perSide * 2) : here;
  return everyone && !perSide ? most : most - (most % 2);
}

/**
 * The people who rest: those who rested least so far, for the time they have been here. Somebody who arrives late
 * has not saved up any rest, and somebody who rested last time goes behind the others.
 */
export function chooseResting(here, rounds, count, random = Math.random) {
  if (count <= 0) return [];
  const facts = shuffle(here, random).map((person) => {
    const seen = rounds.filter(({ left, right, resting }) => [left, right, resting].some((ids) => ids.includes(person.id)));
    const rests = seen.filter(({ resting }) => resting.includes(person.id));
    const wait = rests.length ? rounds.length - rounds.lastIndexOf(rests.at(-1)) : Infinity;
    return { id: person.id, seen: seen.length, rested: rests.length, wait };
  });
  // Rests owed: what a fair share of the games seen would have been, minus what it was.
  const total = facts.reduce((sum, { seen }) => sum + seen, 0);
  const rate = total ? facts.reduce((sum, { rested }) => sum + rested, 0) / total : 0;
  const owed = ({ seen, rested }) => Math.round((seen * rate - rested) * 1e6);
  return facts.sort((a, b) => owed(b) - owed(a) || b.wait - a.wait).slice(0, count).map(({ id }) => id);
}

/** How often each pair was on the same side. Recent games count more. */
export function togetherness(rounds) {
  const pairs = new Map();
  rounds.forEach(({ left, right }, index) => {
    const weight = 0.8 ** (rounds.length - 1 - index);
    for (const side of [left, right]) {
      side.forEach((a, i) => side.slice(i + 1).forEach((b) => pairs.set(pairKey(a, b), (pairs.get(pairKey(a, b)) ?? 0) + weight)));
    }
  });
  return pairs;
}

/** Splits people into two sides that are even, new, and respect `apart` (a list of pairs of ids). */
export function split(ids, { strengths, rounds = [], apart = [], random = Math.random }) {
  const order = shuffle(ids, random);
  const half = Math.ceil(order.length / 2);
  const pairs = togetherness(rounds);
  const weight = order.map((a) => order.map((b) => (a === b ? 0 : pairs.get(pairKey(a, b)) ?? 0)));
  const place = new Map(order.map((id, i) => [id, i]));
  for (const [a, b] of apart) if (place.has(a) && place.has(b)) {
    weight[place.get(a)][place.get(b)] = weight[place.get(b)][place.get(a)] = 1000;
  }
  const possible = (half * (half - 1)) || 1;
  const cost = (onLeft) => {
    const left = [];
    const right = [];
    let again = 0;
    for (let i = 0; i < order.length; i++) {
      (onLeft[i] ? left : right).push(order[i]);
      for (let j = i + 1; j < order.length; j++) if (onLeft[i] === onLeft[j]) again += weight[i][j];
    }
    const uneven = Math.abs(chance(left, right, strengths) - 0.5);
    // Within a few percent nobody feels a difference, so there a new mix of people matters more.
    return Math.max(0, uneven - 0.04) * 12 + uneven + again / possible;
  };

  let best = null;
  let bestCost = Infinity;
  const consider = (onLeft) => {
    const value = cost(onLeft);
    if (value < bestCost - 1e-9) { bestCost = value; best = [...onLeft]; }
    return value;
  };

  if (order.length <= 14) {
    // Few enough to look at every possible split.
    const onLeft = Array(order.length).fill(false);
    const go = (index, left) => {
      if (left > half || left + order.length - index < half) return;
      if (index === order.length) { consider(onLeft); return; }
      for (const value of [true, false]) {
        onLeft[index] = value;
        go(index + 1, left + value);
      }
    };
    go(0, 0);
  } else {
    // Too many to try them all: improve several random splits by swapping people until no swap helps.
    for (let attempt = 0; attempt < 12; attempt++) {
      const onLeft = shuffle(order.map((_, i) => i < half), random);
      let now = consider(onLeft);
      for (let better = true; better;) {
        better = false;
        for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) {
          if (onLeft[i] === onLeft[j]) continue;
          [onLeft[i], onLeft[j]] = [onLeft[j], onLeft[i]];
          const value = consider(onLeft);
          if (value < now - 1e-9) { now = value; better = true; } else [onLeft[i], onLeft[j]] = [onLeft[j], onLeft[i]];
        }
      }
    }
  }
  const left = order.filter((_, i) => best[i]);
  const right = order.filter((_, i) => !best[i]);
  return random() < 0.5 ? { left, right } : { left: right, right: left };
}

/** One new round for the people who are here. */
export function nextRound({ here, rounds, strengths, apart, perSide = 0, everyone = false, random = Math.random }) {
  const count = playing(here.length, perSide, everyone);
  const resting = chooseResting(here, rounds, here.length - count, random);
  const ids = here.map(({ id }) => id).filter((id) => !resting.includes(id));
  return { ...split(ids, { strengths, rounds, apart, random }), resting, result: null };
}
