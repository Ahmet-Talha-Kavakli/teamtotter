/** Builds an element. Text always goes in as text, never as HTML. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat(2).filter((child) => child != null && child !== false));
  return node;
}

const PATHS = {
  close: "M6 6l12 12M18 6L6 18", remove: "M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13", mix: "M4 7h3.500l9 10H20M4 17h3.500l2.500-2.800M14 9.500L16.500 7H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500",
  share: "M12 15V4M8 7.500L12 4l4 3.500M6 12v7h12v-7", link: "M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1", add: "M12 5v14M5 12h14",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", PATHS[name]);
  svg.append(path);
  return svg;
}

export const button = (label, props = {}, name = null) => el("button", { type: "button", ...props }, name && icon(name), label);
export const iconButton = (label, name, props = {}) => el("button", { type: "button", className: "icon", title: label, ariaLabel: label, ...props }, icon(name));
