import { el, icon, button, iconButton } from "./dom.js";
import { estimate, chance, RESULTS } from "./strength.js";
import { nextRound } from "./teams.js";
import { EMPTY, today, namesIn, check, pack, unpack } from "./group.js";
import { TEXT } from "./text.js";

const main = document.querySelector("#main");
const notices = document.querySelector("#notices");
const dialog = document.querySelector("dialog");
const load = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window */ } };

let lang = load("teamtotter-language") ?? (navigator.language?.startsWith("tr") ? "tr" : "en");
let t = TEXT[lang];
let group = check(load("teamtotter")) ?? structuredClone(EMPTY);
let picked = null; // the person chosen for a swap
let tab = "people";
let fresh = false; // new teams drop onto the seesaw

const personOf = (id) => group.people.find((person) => person.id === id);
const nameOf = (id) => personOf(id)?.name ?? "?";
const here = () => group.people.filter((person) => person.here);
const strengths = () => estimate(group.people, group.rounds);

function save() { store("teamtotter", group); }
function change(work) { work(); save(); draw(); }

function notify(text, action) {
  const leave = () => { note.classList.add("leaving"); setTimeout(() => note.remove(), 180); };
  const note = el("div", { className: "notice" }, el("span", {}, text), action && button(action.label, { onclick: () => { action.run(); leave(); } }), iconButton(t.dismiss, "close", { onclick: leave }));
  notices.replaceChildren(note);
  setTimeout(leave, action ? 8000 : 4000);
}

// Actions
function makeTeams() {
  if (here().length < 2) { notify(t.need); document.querySelector("#names").focus(); return; }
  picked = null;
  fresh = true;
  change(() => {
    group.current = {
      ...nextRound({
        here: here(), rounds: today(group.rounds), strengths: strengths(), perSide: group.perSide, everyone: group.everyone,
        apart: group.people.filter(({ apart }) => apart).map(({ id, apart }) => [id, apart]),
      }), at: Date.now(),
    };
  });
}

function finish(result) {
  const before = structuredClone(group);
  group.rounds.push({ ...group.current, result, at: Date.now() });
  group.current = null;
  if (here().length >= 2) makeTeams(); else change(() => {});
  notify(t.noted, { label: t.undo, run: () => change(() => { group = before; picked = null; }) });
}

function addPeople(text) {
  const names = namesIn(text);
  const same = (a, b) => a.toLocaleLowerCase(lang) === b.toLocaleLowerCase(lang);
  change(() => {
    for (const name of names) {
      const known = group.people.find((person) => same(person.name, name));
      if (known?.here) { notify(t.twice(known.name)); continue; }
      const person = known ?? { id: group.next++, name, level: 3, apart: null };
      person.here = true;
      if (!known) group.people.push(person);
      arrive(person.id);
    }
  });
}
// Somebody who arrives during a game waits for the next one. The game being played is left alone.
const arrive = (id) => { if (group.current && !everyoneIn(group.current).includes(id)) group.current.resting.push(id); };
const everyoneIn = ({ left, right, resting }) => [...left, ...right, ...resting];
function depart(id) {
  if (!group.current) return;
  for (const place of ["left", "right", "resting"]) group.current[place] = group.current[place].filter((one) => one !== id);
  if (!group.current.left.length || !group.current.right.length) group.current = null;
  if (picked === id) picked = null;
}

function tap(id) {
  if (picked === null) { picked = id; draw(id); return; }
  if (picked !== id) {
    const swap = (one) => (one === id ? picked : one === picked ? id : one);
    for (const place of ["left", "right", "resting"]) group.current[place] = group.current[place].map(swap);
    save();
  }
  picked = null;
  draw(id);
}
function moveTo(place) {
  const id = picked;
  change(() => {
    for (const one of ["left", "right", "resting"]) group.current[one] = group.current[one].filter((other) => other !== id);
    group.current[place].push(id);
    if (!group.current.left.length || !group.current.right.length) group.current = null;
    picked = null;
  });
}

async function copy(text, message) {
  try { await navigator.clipboard.writeText(text); notify(message); } catch {
    ask(message, el("textarea", { value: text, readOnly: true, rows: 6, onfocus: (event) => event.target.select() }), t.done, () => {});
  }
}
async function share() {
  const { left, right, resting } = group.current;
  const list = (ids) => ids.map(nameOf).join(", ");
  const text = [`${t.red}: ${list(left)}`, `${t.blue}: ${list(right)}`, resting.length && `${t.resting}: ${list(resting)}`].filter(Boolean).join("\n");
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ text }); return; } catch (error) { if (error.name === "AbortError") return; }
  }
  await copy(text, t.copied);
}

// The seesaw
function chip(id, side) {
  return el("button", { type: "button", className: `chip ${side} ${picked === id ? "picked" : ""}`, "data-id": id, ariaPressed: String(picked === id), onclick: () => tap(id) }, nameOf(id));
}
function scene() {
  const round = group.current;
  const odds = round ? chance(round.left, round.right, strengths()) : 0.5;
  const sideOf = (id) => ["left", "right", "resting"].find((place) => round[place].includes(id));
  const half = (place, color) => el("div", { className: `half ${place}` },
    round?.[place].map((id) => chip(id, color)),
    picked !== null && sideOf(picked) !== place && button(t.across, { className: "across", onclick: () => moveTo(place) }));
  const best = Math.round(Math.max(odds, 1 - odds) * 100);
  const title = !round ? t.tagline : best <= 55 ? t.even : t.favourite(odds > 0.5 ? t.red : t.blue, best);
  const plank = el("div", { className: `plank ${fresh ? "fresh" : ""}` }, half("left", "red"), half("right", "blue"));
  // The side more likely to win is the heavier one.
  const tilt = `${((0.5 - odds) * 22).toFixed(2)}deg`;
  plank.style.setProperty("--tilt", scene.tilt ?? "0deg");
  requestAnimationFrame(() => requestAnimationFrame(() => plank.style.setProperty("--tilt", tilt)));
  scene.tilt = tilt;
  fresh = false;
  return el("section", { className: "scene" },
    el("i", { className: "cloud" }), el("i", { className: "cloud" }), el("h1", {}, title),
    el("div", { className: `seesaw ${round && Math.max(round.left.length, round.right.length) > 9 ? "many" : ""}` }, plank, el("div", { className: "foot" })),
    el("div", { className: "ground" }, round ? controls(round, sideOf) : starter()));
}
function starter() {
  if (group.people.length < 2) return [el("p", {}, t.start), adder()];
  return el("div", { className: "row" }, button(t.make, { className: "main", onclick: makeTeams }));
}
function controls(round) {
  if (picked !== null) return el("div", { className: "row swap", role: "status" }, el("b", {}, t.swap(nameOf(picked))), button(t.stop, { onclick: () => { picked = null; draw(); } }), round.resting.length > 0 && el("div", { className: "bench" }, round.resting.map((id) => chip(id, "rest"))));
  return [
    round.resting.length > 0 && el("div", { className: "bench" }, el("b", {}, t.resting), round.resting.map((id) => chip(id, "rest"))),
    el("div", { className: "who" }, el("h2", {}, t.who),
      el("div", { className: "results" }, Object.keys(RESULTS).map((result) => button(t.results[result], { className: result, onclick: () => finish(result) })))),
    el("div", { className: "row" }, button(t.unknown, { onclick: () => finish(null) }), button(t.mix, { onclick: makeTeams }, "mix"), button(t.share, { onclick: share }, "share")),
  ];
}

// The panel
function panel() {
  const tabs = el("div", { className: "tabs", role: "tablist" }, ["people", "games"].map((name) => el("button", { type: "button", role: "tab", ariaSelected: String(tab === name), onclick: () => { tab = name; draw(); } }, name === "people" ? `${t.people} (${here().length})` : `${t.games} (${group.rounds.length})`)));
  return el("aside", {}, tabs, tab === "people" ? peopleList() : gameList());
}
function adder() {
  const box = el("textarea", { id: "names", rows: 1, ariaLabel: t.names, placeholder: t.names, enterKeyHint: "done" });
  const submit = () => { if (!namesIn(box.value).length) { box.focus(); return; } addPeople(box.value); document.querySelector("#names").focus(); };
  box.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(); } });
  box.addEventListener("input", () => { box.rows = Math.min(6, box.value.split("\n").length); });
  return el("div", { className: "adder" }, box, button(t.add, { onclick: submit }, "add"));
}
function peopleList() {
  const rounds = today(group.rounds);
  const count = (place, id) => rounds.filter((round) => place.some((one) => round[one].includes(id))).length;
  return [
    group.people.length > 1 && adder(),
    group.people.length ? el("ul", { className: "people" }, group.people.map((person) => el("li", { className: person.here ? "" : "away" },
      el("input", { type: "checkbox", checked: person.here, ariaLabel: t.here(person.name), onchange: (event) => change(() => { person.here = event.target.checked; if (person.here) arrive(person.id); else depart(person.id); }) }),
      el("button", { type: "button", className: "person", ariaLabel: t.edit(person.name), onclick: () => editPerson(person) },
        el("b", {}, person.name), el("span", { className: "level", title: t.levels[person.level - 1] }, [1, 2, 3, 4, 5].map((n) => el("i", { className: n <= person.level ? "on" : "" }))),
        rounds.length > 0 && el("span", {}, t.record(count(["left", "right"], person.id), count(["resting"], person.id)))))))
      : el("p", {}, t.noPeople),
    group.people.length > 1 && el("div", { className: "options" },
      el("label", {}, t.perSide, el("select", { onchange: (event) => change(() => { group.perSide = Number(event.target.value); }) },
        [0, ...Array.from({ length: 16 }, (_, i) => i + 1)].map((n) => el("option", { value: n, selected: n === group.perSide }, n || t.most)))),
      group.perSide === 0 && el("label", {}, t.extra, el("input", { type: "checkbox", checked: group.everyone, onchange: (event) => change(() => { group.everyone = event.target.checked; }) })),
      button(t.link, { onclick: async () => copy(`${location.origin}${location.pathname}#${await pack(group)}`, t.linkCopied) }, "link")),
  ];
}
function gameList() {
  if (!group.rounds.length) return el("p", {}, t.noGames);
  const when = new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const side = (ids, color) => el("span", { className: `side ${color}` }, ids.map(nameOf).join(", "));
  return el("ul", { className: "games" }, group.rounds.map((round, index) => el("li", {},
    el("div", {}, el("b", {}, round.result ? t.results[round.result] : t.unknown), el("span", {}, when.format(round.at)), side(round.left, "red"), side(round.right, "blue")),
    iconButton(t.removeGame, "remove", { onclick: () => {
      const before = structuredClone(group);
      change(() => { group.rounds.splice(index, 1); });
      notify(t.removeGame, { label: t.undo, run: () => change(() => { group = before; }) });
    } }))).reverse());
}

// Windows
function leave() { dialog.classList.add("leaving"); setTimeout(() => { dialog.classList.remove("leaving"); dialog.close(); }, 160); }
dialog.addEventListener("cancel", (event) => { event.preventDefault(); leave(); });
dialog.addEventListener("click", (event) => { if (event.target === dialog) leave(); });
function ask(title, content, yes, run, extra) {
  dialog.replaceChildren(el("h2", {}, title), content, el("div", { className: "actions" }, extra ?? button(t.cancel, { onclick: leave }), button(yes, { className: "main", onclick: () => { leave(); run(); } })));
  dialog.showModal();
}
function editPerson(person) {
  let { level } = person;
  const name = el("input", { value: person.name, maxLength: 24 });
  const levels = el("div", { className: "levels" }, t.levels.map((label, i) => el("button", { type: "button", ariaPressed: String(level === i + 1), onclick: (event) => {
    level = i + 1;
    for (const node of levels.children) node.ariaPressed = String(node === event.currentTarget);
  } }, el("span", { className: "level" }, [1, 2, 3, 4, 5].map((n) => el("i", { className: n <= i + 1 ? "on" : "" }))), label)));
  const partner = person.apart ?? group.people.find((other) => other.apart === person.id)?.id;
  const apart = el("select", {}, el("option", { value: "" }, t.nobody), group.people.filter((other) => other !== person).map((other) => el("option", { value: other.id, selected: other.id === partner }, other.name)));
  const keep = () => change(() => {
    person.name = namesIn(name.value).join(" ").slice(0, 24) || person.name;
    person.level = level;
    for (const other of group.people) if (other.apart === person.id) other.apart = null;
    person.apart = Number(apart.value) || null;
  });
  const remove = button(t.remove, { onclick: () => {
    const before = structuredClone(group);
    leave();
    change(() => { depart(person.id); group.people = group.people.filter((other) => other !== person); for (const other of group.people) if (other.apart === person.id) other.apart = null; });
    notify(t.removed(person.name), { label: t.undo, run: () => change(() => { group = before; }) });
  } }, "remove");
  ask(person.name, el("div", { className: "form" }, el("label", {}, t.name, name), el("div", {}, el("b", {}, t.strength), levels), el("label", {}, t.apart, apart)), t.done, keep, remove);
}

// Page
function draw(focus) {
  t = TEXT[lang];
  document.documentElement.lang = lang;
  document.querySelector("#language").textContent = t.language;
  document.querySelector("#source").textContent = t.source;
  const list = document.querySelector(".people, .games");
  const [typed, scroll] = [document.querySelector("#names")?.value ?? "", list?.scrollTop ?? 0];
  // While somebody is being swapped the controls are fewer; the seesaw should not jump because of that.
  const height = document.querySelector(".ground")?.offsetHeight;
  main.replaceChildren(scene(), panel());
  if (picked !== null) document.querySelector(".ground").style.minHeight = `${height}px`;
  const box = document.querySelector("#names");
  if (box && focus !== undefined) box.value = typed;
  const now = document.querySelector(".people, .games");
  if (now) now.scrollTop = scroll;
  if (focus !== undefined) document.querySelector(`.chip[data-id="${focus}"]`)?.focus({ preventScroll: true });
}
document.querySelector("#language").addEventListener("click", () => { lang = lang === "tr" ? "en" : "tr"; store("teamtotter-language", lang); draw(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape" && picked !== null && !dialog.open) { picked = null; draw(); } });
addEventListener("storage", (event) => { if (event.key === "teamtotter") { group = check(load("teamtotter")) ?? structuredClone(EMPTY); picked = null; draw(); } });

async function openLink() {
  const text = location.hash.slice(1);
  if (!text) return;
  history.replaceState(null, "", location.pathname + location.search);
  const incoming = await unpack(text);
  if (!incoming) { notify(t.badLink); return; }
  const use = () => change(() => { group = incoming; picked = null; });
  if (group.people.length) ask(t.incoming(incoming.people.length), el("p", {}, t.replaces), t.open, use); else use();
}
addEventListener("hashchange", openLink);
draw();
openLink();
