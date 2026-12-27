// The group: who there is, what was played, and how it is kept.
import { LEVELS, RESULTS } from "./strength.js";

export const EMPTY = { people: [], rounds: [], current: null, perSide: 0, everyone: false, next: 1 };
const BREAK = 6 * 60 * 60 * 1000; // a pause this long starts a new day: old rests no longer count

/** The games of today: everything back to the first long break. */
export function today(rounds, now = Date.now()) {
  let first = rounds.length;
  for (let later = now; first > 0 && later - rounds[first - 1].at < BREAK; first--) later = rounds[first - 1].at;
  return rounds.slice(first);
}

/** Splits what was typed or pasted into names. */
export const namesIn = (text) => [...new Set(text.split(/[\n,;]+/).map((name) => name.replace(/^\s*\d+[.)]\s*/, "").replace(/\s+/g, " ").trim().slice(0, 24)).filter(Boolean))];

/** Accepts only what this program could have written itself. Returns null for anything else. */
export function check(data) {
  try {
    const people = data.people.map(({ id, name, level, here, apart }) => ({ id, name: String(name).slice(0, 24), level, here: Boolean(here), apart: apart ?? null }));
    const ids = new Set(people.map(({ id }) => id));
    const known = (id) => ids.has(id);
    if (ids.size !== people.length || people.length > 200 || !people.every(({ id, name, level }) => Number.isInteger(id) && name && LEVELS[level - 1] !== undefined)) return null;
    for (const person of people) if (!known(person.apart)) person.apart = null;
    const round = ({ left, right, resting, result, at }) => {
      const all = [...left, ...right, ...resting];
      if (!all.every(Number.isInteger) || new Set(all).size !== all.length || !Number.isFinite(at)) throw new Error("bad round");
      return { left, right, resting, result: result in RESULTS ? result : null, at };
    };
    const current = data.current ? round(data.current) : null;
    return {
      people, rounds: data.rounds.slice(-300).map(round), current: current && [...current.left, ...current.right, ...current.resting].every(known) ? current : null,
      perSide: Number.isInteger(data.perSide) && data.perSide >= 0 && data.perSide <= 16 ? data.perSide : 0,
      everyone: Boolean(data.everyone), next: Math.max(0, ...ids, ...data.rounds.flatMap(({ left, right, resting }) => [...left, ...right, ...resting])) + 1,
    };
  } catch { return null; }
}

async function through(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
/** The group as text for the part of a link after #, which browsers never send to a server. */
export async function pack(group) {
  const bytes = await through(new TextEncoder().encode(JSON.stringify(group)), new CompressionStream("deflate-raw"));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
export async function unpack(text) {
  try {
    const bytes = Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
    return check(JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream("deflate-raw")))));
  } catch { return null; }
}
