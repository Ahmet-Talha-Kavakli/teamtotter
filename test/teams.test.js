import test from "node:test";
import assert from "node:assert/strict";
import { estimate, chance } from "../js/strength.js";
import { nextRound, playing, split } from "../js/teams.js";
import { today, namesIn, check, pack, unpack, EMPTY } from "../js/group.js";
import { TEXT } from "../js/text.js";

const people = (count, level = () => 3) => Array.from({ length: count }, (_, id) => ({ id: id + 1, level: level(id + 1), name: `P${id + 1}`, here: true, apart: null }));
const play = (here, count, options = {}) => {
  const rounds = [];
  for (let i = 0; i < count; i++) rounds.push({ ...nextRound({ here, rounds, strengths: estimate(here, rounds), apart: [], ...options }), result: ["left", "right2", "draw"][i % 3], at: i });
  return rounds;
};

test("everyone is in exactly one place, for every group size", () => {
  for (let count = 2; count <= 32; count++) for (const everyone of [true, false]) for (const perSide of [0, 1, 5]) {
    const { left, right, resting } = nextRound({ here: people(count), rounds: [], strengths: new Map(), apart: [], everyone, perSide });
    assert.equal(new Set([...left, ...right, ...resting]).size, count);
    assert.equal(left.length + right.length, playing(count, perSide, everyone));
    assert.ok(Math.abs(left.length - right.length) <= 1 && right.length && left.length);
  }
});
test("nobody ever rests two games more than somebody else", () => {
  for (const count of [5, 7, 11, 13]) for (let games = 1; games < 25; games++) {
    const here = people(count);
    const rounds = play(here, games, { perSide: 2 });
    const rests = here.map(({ id }) => rounds.filter(({ resting }) => resting.includes(id)).length);
    assert.ok(Math.max(...rests) - Math.min(...rests) <= 1, `${count} people, ${games} games: ${rests}`);
  }
});
test("somebody who arrives late does not have to catch up on rests", () => {
  const rounds = play(people(5), 10);
  const here = people(6).concat({ id: 7, level: 3 });
  let rested = 0;
  for (let i = 0; i < 7; i++) {
    const round = { ...nextRound({ here, rounds, strengths: new Map(), apart: [] }), result: null };
    rounds.push(round);
    rested += round.resting.includes(7);
  }
  assert.ok(rested <= 2, `rested ${rested} of 7`);
});
test("known differences are evened out", () => {
  const here = people(8, (id) => [5, 5, 4, 3, 3, 2, 1, 1][id - 1]);
  const strengths = estimate(here, []);
  for (let i = 0; i < 20; i++) {
    const { left, right } = split(here.map(({ id }) => id), { strengths });
    assert.ok(Math.abs(chance(left, right, strengths) - 0.5) < 0.05);
  }
});
test("people who must be apart are apart", () => {
  for (const count of [4, 9, 20]) for (let i = 0; i < 15; i++) {
    const { left } = nextRound({ here: people(count), rounds: [], strengths: new Map(), apart: [[1, 2]], everyone: true });
    assert.notEqual(left.includes(1), left.includes(2));
  }
});
test("winning makes somebody stronger, whatever the order of the games", () => {
  const here = people(4);
  const rounds = [{ left: [1, 2], right: [3, 4], result: "left2" }, { left: [1, 3], right: [2, 4], result: "left" }, { left: [1, 4], right: [2, 3], result: "draw" }];
  const one = estimate(here, rounds);
  const other = estimate(here, rounds.toReversed());
  assert.ok(one.get(1) > 0.1 && one.get(4) < 0);
  for (const [id, value] of one) assert.ok(Math.abs(value - other.get(id)) < 1e-6);
});
test("results of people who were removed do no harm", () => {
  const values = estimate(people(2), [{ left: [1, 99], right: [2, 98], result: "left2" }]);
  assert.ok([...values.values()].every(Number.isFinite));
});
test("a long break starts a new day", () => {
  const hour = 3_600_000;
  assert.deepEqual(today([{ at: 0 }, { at: 10 * hour }, { at: 11 * hour }], 12 * hour).map(({ at }) => at / hour), [10, 11]);
  assert.deepEqual(today([{ at: 0 }], 12 * hour), []);
});
test("pasted lists become names", () => {
  assert.deepEqual(namesIn("1. Ada\n2) Can, Ece ;; Can\n  İpek  Su "), ["Ada", "Can", "Ece", "İpek Su"]);
});
test("a link carries the whole group, and nonsense is refused", async () => {
  const group = { ...structuredClone(EMPTY), people: people(6), rounds: play(people(6), 4), next: 7 };
  assert.deepEqual(await unpack(await pack(group)), group);
  for (const bad of ["", "!!", "AAAA"]) assert.equal(await unpack(bad), null);
  for (const bad of [null, {}, { people: [{ id: 1, name: "a", level: 9 }], rounds: [] }, { people: people(2), rounds: [{ left: [1], right: [1], resting: [], at: 0 }] }]) assert.equal(check(bad), null);
});
test("both languages say the same things", () => {
  const shape = (value) => (typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)])) : typeof value);
  assert.deepEqual(shape(TEXT.tr), shape(TEXT.en));
});
