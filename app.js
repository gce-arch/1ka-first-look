"use strict";

const state = {
  language: "en",
  single: null,
  multi: [],
  multiOther: "",
  grid: [null, null, null],
  text: "",
  number: "",
  ifDriver: 0,
  ifFollow: { coffee: [], tea: null, water: null },
  ifOther: { coffee: "", tea: "", water: "" },
  layouts: { single: "vertical", multi: "vertical" },
  levels: {},
  expanded: {},
  theme: null,
  device: matchMedia("(max-width: 600px)").matches ? "phone" : "pc",
  lines: 3
};

let data;
let locales;
let observer;
let roomObserver;
let currentRoom = "";
let lastInteractionRoom = "";
const navLinks = new Map();
const roomEls = new Map();
let currentLink = null;
let currentRoomEl = null;
const SVG_NS = "http://www.w3.org/2000/svg";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
// Omega needs backdrop-filter; without it a link with no theme segment opens Midnight
const supportsBackdrop = CSS.supports("backdrop-filter", "blur(1px)") || CSS.supports("-webkit-backdrop-filter", "blur(1px)");
const defaultTheme = supportsBackdrop ? "omega" : "midnight";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function copy(path) {
  const parts = path.split(".");
  const read = locale => parts.reduce((value, part) => value?.[part], locale);
  const result = read(locales[state.language]);
  if (result !== undefined && result !== null) return result;
  console.warn(`Missing translation: ${state.language}.${path}`);
  return read(locales.en);
}

function ui(key) {
  return copy(`ui.${key}`);
}

function translationWithFallback(reference, translated, path = "") {
  if (translated === undefined || translated === null) {
    console.warn(`Missing translation: sl.${path}`);
    return reference;
  }
  if (Array.isArray(reference)) {
    return reference.map((value, index) => translationWithFallback(value, translated[index], `${path}.${index}`));
  }
  if (typeof reference === "object" && reference !== null) {
    return Object.fromEntries(Object.entries(reference).map(([key, value]) => [
      key, translationWithFallback(value, translated[key], path ? `${path}.${key}` : key)
    ]));
  }
  return translated;
}

function el(tag, className, key) {
  return node(tag, className, copy(key));
}

function focusKey(element, key) {
  element.dataset.focus = key;
  return element;
}

let slPromise;
let langSeq = 0;

function hashParts(hash = location.hash) {
  const match = hash.match(/^#(en|sl)(?:\/([a-z]+))?(?:\/(omega|midnight))?$/);
  if (!match) return null;
  let [, language, room = "", theme = ""] = match;
  if ((room === "omega" || room === "midnight") && !theme) { theme = room; room = ""; }
  return { language, room, theme: theme || defaultTheme };
}

function parseHash(hash = location.hash) {
  const parts = hashParts(hash);
  if (!parts) return null;
  return { language: parts.language, room: data.specimens.some(item => item.id === parts.room) ? parts.room : "", theme: parts.theme };
}

function hashFor(room) {
  return `#${state.language}${room ? `/${room}` : ""}${state.theme === "midnight" ? "/midnight" : state.theme === defaultTheme ? "" : `/${state.theme}`}`;
}

function setHash(room) {
  history.replaceState(null, "", hashFor(room));
}

function refreshLinks() {
  for (const link of document.querySelectorAll("a[data-room]")) link.setAttribute("href", hashFor(link.dataset.room));
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Local data request failed: ${response.status}`);
  return response.json();
}

function ensureLanguage(lang) {
  if (lang !== "sl" || locales.sl) return null;
  slPromise ??= fetchJson("data/i18n/sl.json")
    .then(raw => { locales.sl = translationWithFallback(locales.en, raw); })
    .finally(() => { slPromise = null; });
  return slPromise;
}

function languageError() {
  setHash(parseHash()?.room || "");
  const notice = document.querySelector("#language-error");
  notice.textContent = ui("languageError");
}

async function switchLanguage(language) {
  const seq = ++langSeq;
  document.querySelector("#language-error").textContent = "";
  if (state.language === language) return;
  try {
    await ensureLanguage(language);
  } catch {
    if (seq === langSeq) languageError();
    return;
  }
  if (seq !== langSeq) return;
  // Reaching the header scrolls the example out of view. Remember it independently of the scroll observer.
  const linkedRoom = parseHash()?.room || "";
  const room = lastInteractionRoom || linkedRoom;
  state.language = language;
  setHash(linkedRoom ? room : "");
  render();
  if (room) goToRoom(room, true);
  else document.querySelector(`[data-focus="language-${language}"]`)?.focus({ preventScroll: true });
}

function loadOmega() {
  if (document.querySelector("script[data-omega]")) return;
  const script = document.createElement("script");
  script.src = "omega.js";
  script.dataset.omega = "";
  document.body.append(script);
}

function themeControlLabel() {
  return `${ui("theme")}: ${ui(state.theme)}`;
}

function paintThemeButton(button = document.querySelector(".theme-toggle")) {
  if (!button) return;
  button.setAttribute("aria-label", ui("theme"));
  button.setAttribute("aria-pressed", String(state.theme === "omega"));
  const tip = button.querySelector(".tip");
  if (tip) tip.textContent = themeControlLabel();
  if (button.matches(":hover, :focus-visible")) fitTooltip(button);
}

function setTheme(theme, animate = true) {
  if (state.theme === theme) return;
  state.theme = theme;
  setHash(parseHash()?.room || "");
  refreshLinks();
  paintThemeButton();
  const apply = () => {
    const current = state.theme;
    if (current === "omega") document.documentElement.dataset.theme = "omega";
    else delete document.documentElement.dataset.theme;
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme: current } }));
    // omega.js starts itself on load when the theme is already Omega; Midnight never fetches it
    if (current === "omega") loadOmega();
    const button = document.querySelector(".theme-toggle");
    if (button?.matches(":hover, :focus-visible")) fitTooltip(button);
  };
  if (animate && document.startViewTransition && !reducedMotion.matches) document.startViewTransition(apply);
  else apply();
}

function toggle(label, values, active, onChange, prefix) {
  const group = node("div", "pill-group");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  for (const [value, text] of values) {
    const button = focusKey(node("button", "", text), `${prefix}-${value}`);
    button.type = "button";
    button.setAttribute("aria-pressed", String(value === active));
    button.addEventListener("click", () => onChange(value, group));
    group.append(button);
  }
  return group;
}

function updateToggle(group, active, prefix) {
  for (const button of group.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.focus === `${prefix}-${active}`));
  }
}

function moveElements(before, after, duration) {
  const oldRects = new Map([...before.querySelectorAll("[data-flip]")].map(item => [item.dataset.flip, item.getBoundingClientRect()]));
  return () => {
    const pairs = [];
    for (const item of after.querySelectorAll("[data-flip]")) {
      const old = oldRects.get(item.dataset.flip);
      if (old) pairs.push([item, old, item.getBoundingClientRect()]);
    }
    const reduce = reducedMotion.matches;
    const timing = { duration: reduce ? 100 : duration, easing: "cubic-bezier(.2,.8,.2,1)" };
    for (const [item, old, current] of pairs) {
      const frames = reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: `translate(${old.left - current.left}px, ${old.top - current.top}px)`, opacity: 0.65 }, { transform: "translate(0, 0)", opacity: 1 }];
      item.animate(frames, timing);
    }
  };
}

function svgNode([tag, attributes = {}, children]) {
  const shape = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name === "xlink:href") {
      shape.setAttributeNS(XLINK_NS, name, value);
      shape.setAttribute("href", value);
    } else {
      shape.setAttribute(name, value);
    }
  }
  if (children) for (const child of children) shape.append(svgNode(child));
  return shape;
}

function svg(shapes, viewBox = "0 0 24 24", attributes = {}) {
  const root = document.createElementNS(SVG_NS, "svg");
  root.setAttribute("viewBox", viewBox);
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("focusable", "false");
  for (const [name, value] of Object.entries(attributes)) root.setAttribute(name, value);
  for (const entry of shapes) root.append(svgNode(entry));
  return root;
}

const path = d => ["path", { d }];
const circle = (cx, cy, r, filled) => ["circle", filled ? { cx, cy, r, fill: "currentColor" } : { cx, cy, r }];
const rect = (x, y, width, height, rx) => ["rect", { x, y, width, height, rx }];

// Header marks are set in type, in the link's own color, not drawn strokes and not logo files.
function headerGlyph(key) {
  const glyph = node("span", "glyph");
  glyph.setAttribute("aria-hidden", "true");
  const mark = node("span", "glyph-mark", key === "cdi" ? "CDI" : key === "websm" ? "WebSM" : "1KA");
  const sub = node("span", "glyph-sub", ui(`link.${key}.sub`));
  glyph.append(mark, sub);
  return glyph;
}

// US flag geometry, drawn in code: Executive Order 10834 (hoist 1, fly 1.9).
// Colors: Old Glory Red #BB133E and Old Glory Blue #002147 (US Embassy).
const US_RED = "#BB133E";
const US_BLUE = "#002147";
const FLAG_CODES = { en: "US", sl: "SI" };
const LANG_LABELS = { en: "English", sl: "Slovenščina" };

function starPoints(cx, cy, outer, inner, points) {
  const coords = [];
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? inner : outer;
    const angle = -Math.PI / 2 + (i * Math.PI) / points;
    coords.push(`${(cx + radius * Math.cos(angle)).toFixed(2)} ${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return `M${coords.join("L")}Z`;
}

function usFlag() {
  const hoist = 1000;
  const fly = 1900;
  const stripe = hoist / 13;
  const cantonH = hoist * 7 / 13;
  const cantonW = 760;
  const shapes = [];
  for (let i = 0; i < 13; i++) {
    shapes.push(["rect", { x: 0, y: (i * stripe).toFixed(3), width: fly, height: (stripe + 0.6).toFixed(3), fill: i % 2 ? "#FFFFFF" : US_RED }]);
  }
  shapes.push(["rect", { x: 0, y: 0, width: cantonW, height: cantonH.toFixed(3), fill: US_BLUE }]);
  const row = cantonH / 10;
  const col = cantonW / 12;
  const outer = 30.8;
  for (let r = 0; r < 9; r++) {
    const six = r % 2 === 0;
    const count = six ? 6 : 5;
    for (let c = 0; c < count; c++) {
      const x = col * (six ? 1 + c * 2 : 2 + c * 2);
      const y = row * (r + 1);
      shapes.push(["path", { d: starPoints(x, y, outer, outer * 0.381966, 5), fill: "#FFFFFF" }]);
    }
  }
  return { viewBox: `0 0 ${fly} ${hoist}`, preserveAspectRatio: "xMinYMid slice", shapes };
}

// Public domain SVG "Flag of Slovenia" from Wikimedia Commons (File:Flag_of_Slovenia.svg),
// copied inline with original paths, colors, and proportions unchanged.
function siFlag() {
  return {
    viewBox: "0 0 240 120",
    attributes: { fill: "#00f" },
    preserveAspectRatio: "xMidYMid slice",
    shapes: [
      ["path", { d: "M0 0h240v120H0Z", fill: "red" }],
      ["path", { d: "M0 0h240v80H0Z" }],
      ["path", { d: "M0 0h240v40H0Z", fill: "#fff" }],
      ["g", { transform: "matrix(.39140688 0 0 .39140688 60 60)" }, [
        ["path", { d: "M-37.175342-94.368205a92.195445 92.195445 0 0 1 74.350684 0Q43-12 0-1q-43-11-37.175342-93.368205Z" }],
        ["path", { id: "a", d: "m0-84.5 1.125 2.551443L3.897114-82.25 2.25-80l1.647114 2.25L1.125-78.051443 0-75.5l-1.125-2.551443-2.772114.301443L-2.25-80l-1.647114-2.25 2.772114.301443", fill: "#ff0" }],
        ["use", { "xlink:href": "#a", x: "-10.5", y: "-14" }],
        ["use", { "xlink:href": "#a", x: "10.5", y: "-14" }],
        ["path", { d: "m0-70 9 18 6-8 15 20a10 10 0 0 1-.384761 2.747211A46.400549 46.400549 0 0 1 0-6.090878a46.400549 46.400549 0 0 1-29.615239-31.161911A10 10 0 0 1-30-40l15-20 6 8z", fill: "#fff" }],
        ["path", { id: "b", d: "M-29.615239-37.252789A10 10 0 0 0-15-31.339746a10 10 0 0 1 10 0 10 10 0 0 0 10 0 10 10 0 0 1 10 0 10 10 0 0 0 14.615239-5.913043L30-37.113249v7.320508a10 10 0 0 0-5 1.339746 10 10 0 0 1-10 0 10 10 0 0 0-10 0 10 10 0 0 1-10 0 10 10 0 0 0-10 0 10 10 0 0 1-10 0 10 10 0 0 0-5-1.339746v-7.320508" }],
        ["use", { "xlink:href": "#b", y: "5.7735028" }],
        ["path", { d: "M-40-93.066239a92.195445 92.195445 0 0 1 2.824658-1.301966l2.97064 47.448778A49.301041 49.301041 0 0 0 0-3.036262a49.301041 49.301041 0 0 0 34.204702-43.883164l2.97064-47.448778A92.195445 92.195445 0 0 1 40-93.066239L37.099526-46.73819A52.201533 52.201533 0 0 1 0 0a52.201533 52.201533 0 0 1-37.099526-46.738189Z", fill: "red" }]
      ]]
    ]
  };
}

let cachedThemeGlyph;
const cachedFlags = {};
const cachedRoomIcons = {};

function flagSvg(code) {
  if (!cachedFlags[code]) {
    const art = code === "en" ? usFlag() : siFlag();
    const mark = svg(art.shapes, art.viewBox, art.attributes);
    mark.setAttribute("preserveAspectRatio", art.preserveAspectRatio);
    mark.setAttribute("shape-rendering", "geometricPrecision");
    mark.classList.add("flag", `flag-${code}`);
    cachedFlags[code] = mark;
  }
  return cachedFlags[code].cloneNode(true);
}

// Classic artist's palette: currentColor kidney outline with edge notch and thumb hole, plus four colored paint dots.
function themeGlyph() {
  if (!cachedThemeGlyph) {
    const mark = svg([
      ["path", {
        d: "M12 3C17.5 3 21.4 6.1 21.4 10.2C21.4 11.7 20.4 12.2 19 12.6C17.4 13 17.3 14.3 18.6 15.1C19.9 15.9 20.5 17.1 19.8 18.6C18.8 20.4 15.8 21 12.2 21C6.5 21 2.6 17.1 2.6 12C2.6 6.8 6.6 3 12 3Z",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.6",
        "stroke-linejoin": "round",
        "stroke-linecap": "round"
      }],
      ["circle", { cx: "14.2", cy: "16.5", r: "1.7", fill: "none", stroke: "currentColor", "stroke-width": "1.5" }],
      ["circle", { cx: "6.7", cy: "13.8", r: "1.45", fill: "#FF6B6B", stroke: "none" }],
      ["circle", { cx: "7.7", cy: "8.8", r: "1.45", fill: "#FFD166", stroke: "none" }],
      ["circle", { cx: "12.3", cy: "6.9", r: "1.45", fill: "#2DD4BF", stroke: "none" }],
      ["circle", { cx: "16.9", cy: "8.9", r: "1.45", fill: "#B794F4", stroke: "none" }]
    ], "0 0 24 24", { "shape-rendering": "geometricPrecision" });
    mark.classList.add("theme-glyph");
    cachedThemeGlyph = mark;
  }
  return cachedThemeGlyph.cloneNode(true);
}

const ROOM_ICONS = {
  intro: [path("M5 5h14M5 9h14M5 13h9"), path("M4 19h16")],
  single: [circle(12, 12, 8), circle(12, 12, 2.6, true)],
  multi: [rect(4, 3.5, 7, 7, 1.8), path("M5.8 7l1.6 1.6 2.4-3"), rect(4, 13.5, 7, 7, 1.8), path("M5.8 17l1.6 1.6 2.4-3"), path("M14.5 7h5.5M14.5 17h5.5")],
  grid: [rect(4, 4, 16, 16, 2), path("M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16")],
  text: [path("M2.4 16.5L5 7.5l2.6 9M3.3 13.5h3.4"), path("M10 7.5v9M10 7.5h1.6a1.9 1.9 0 0 1 0 3.8H10M11.7 11.3a2.6 2.6 0 0 1 0 5.2H10"), path("M21.6 9.4a3.1 3.1 0 0 0-2.5-1.9 2.7 2.7 0 0 0-2.7 2.8v3.4a2.7 2.7 0 0 0 2.7 2.8 3.1 3.1 0 0 0 2.5-1.9")],
  number: [path("M3.2 9.6l2.4-2.1v9M3.4 16.5h4.2"), path("M9.6 9.4a2.4 2.4 0 0 1 4.3 1.4c0 1.8-4.3 3.6-4.3 5.7h4.5"), path("M16.4 8.6a2.3 2.3 0 0 1 3.8 1.3c0 1.3-1.2 2-2.4 2 1.3 0 2.6.7 2.6 2.1a2.5 2.5 0 0 1-4.1 1.5")],
  if: [path("M12 21v-6.5M12 14.5c0-3-5-3-5-7M12 14.5c0-3 5-3 5-7"), circle(7, 6, 1.5, true), path("M14.5 9.2L17 6.6l2.5 2.6")]
};

function roomIcon(id) {
  return (cachedRoomIcons[id] ??= svg(ROOM_ICONS[id])).cloneNode(true);
}

function updateSkipLink() {
  const skip = document.querySelector(".skip-link");
  if (skip) skip.textContent = ui("skip");
}

function fitTooltip(trigger) {
  const tip = trigger?.querySelector?.(".tip");
  if (!tip || !tip.isConnected) return;
  tip.style.removeProperty("--tip-x");
  tip.style.removeProperty("--tip-y");
  const rect = tip.getBoundingClientRect();
  // On narrow screens the next header row can contain another set of controls.
  const header = trigger.closest("header");
  if (header) {
    const shiftY = header.getBoundingClientRect().bottom + 4 - rect.top;
    if (shiftY > 0) tip.style.setProperty("--tip-y", `${Math.ceil(shiftY)}px`);
  }
  const pad = 8;
  let shift = 0;
  if (rect.left < pad) shift = Math.ceil(pad - rect.left);
  else if (rect.right > innerWidth - pad) shift = Math.floor(innerWidth - pad - rect.right);
  if (shift) tip.style.setProperty("--tip-x", `${shift}px`);
}

function createHeader() {
  const header = document.querySelector("#header");
  header.replaceChildren();
  const brand = node("a", "brand", ui("brand"));
  brand.href = hashFor("");
  brand.dataset.room = "";
  brand.addEventListener("click", event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    lastInteractionRoom = "";
    setHash("");
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  });
  const languages = toggle(ui("language"), [["en", ui("english")], ["sl", ui("slovenian")]], state.language, switchLanguage, "language");
  for (const button of languages.querySelectorAll("button")) {
    const code = button.dataset.focus.slice("language-".length);
    button.setAttribute("aria-label", LANG_LABELS[code]);
    button.setAttribute("lang", code);
    const face = node("span", "lang-face");
    const sub = node("span", "lang-sub", FLAG_CODES[code]);
    sub.setAttribute("aria-hidden", "true");
    face.append(node("span", "lang-code", button.textContent), sub);
    button.replaceChildren(flagSvg(code), face);
  }
  languages.classList.add("language-toggle");
  const themeButton = focusKey(node("button", "theme-toggle"), "theme");
  themeButton.type = "button";
  const themeTip = node("span", "tip", "");
  themeTip.setAttribute("aria-hidden", "true");
  themeButton.append(themeGlyph(), themeTip);
  paintThemeButton(themeButton);
  themeButton.addEventListener("click", () => setTheme(state.theme === "omega" ? "midnight" : "omega"));
  const links = node("div", "header-links");
  links.id = "header-links";
  const menu = node("button", "links-toggle");
  menu.type = "button";
  menu.setAttribute("aria-label", ui("linksMenu"));
  menu.setAttribute("aria-controls", links.id);
  menu.setAttribute("aria-expanded", "false");
  menu.append(svg([path("M4 6h16M4 12h16M4 18h16")]));
  menu.addEventListener("click", () => {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
  });
  for (const key of ["oneka", "panel", "cdi", "websm"]) {
    const label = `${ui(`link.${key}.label`)}${ui("newTab")}`;
    const link = node("a", `header-link link-${key}`);
    link.href = ui(`link.${key}.url`);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", label);
    const tip = node("span", "tip", label);
    tip.setAttribute("aria-hidden", "true");
    link.append(headerGlyph(key), node("span", "link-name", ui(`link.${key}.label`)), tip);
    links.append(link);
  }
  header.append(brand, languages, themeButton, menu, links);
}

function closeLinks(event) {
  const menu = document.querySelector('.links-toggle[aria-expanded="true"]');
  if (!menu) return;
  if (event.type === "keydown") {
    if (event.key !== "Escape") return;
    menu.focus();
  } else if (event.target.closest(".links-toggle, .header-links")) return;
  menu.setAttribute("aria-expanded", "false");
}

function createHero() {
  const hero = document.querySelector("#hero");
  hero.replaceChildren();
  hero.append(node("h1", "", ui("hero")));
  const cue = node("a", "scroll-cue", ui("scroll"));
  cue.href = hashFor("single");
  cue.dataset.room = "single";
  cue.addEventListener("click", event => navigate(event, "single"));
  const actions = node("div", "hero-actions");
  actions.append(cue, node("span", "hero-privacy", ui("tryPrivacy")));
  hero.append(actions);
}

function plainClick(event) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

function navigate(event, id) {
  if (!plainClick(event)) return;
  event.preventDefault();
  setHash(id);
  goToRoom(id, reducedMotion.matches);
}

function goToRoom(id, instant, focus = true) {
  const target = roomEls.get(id);
  if (!target) return;
  observer?.unobserve(target);
  target.classList.remove("entrance-ready", "entrance-visible");
  target.style.removeProperty("transition-delay");
  setCurrent(id);
  if (focus) document.getElementById(`${id}-title`).focus({ preventScroll: true });
  target.scrollIntoView({ behavior: instant ? "instant" : "smooth", block: "start" });
}

function createIndex() {
  const nav = document.querySelector("#index");
  nav.replaceChildren();
  navLinks.clear();
  currentLink = null;
  nav.setAttribute("aria-label", ui("navigation"));
  for (const specimen of data.specimens) {
    const name = copy(`spec.${specimen.id}.title`);
    const link = node("a");
    link.href = hashFor(specimen.id);
    link.dataset.room = specimen.id;
    link.setAttribute("aria-label", name);
    const tip = node("span", "tip", name);
    tip.setAttribute("aria-hidden", "true");
    link.append(roomIcon(specimen.id), tip);
    if (specimen.id === currentRoom) {
      link.setAttribute("aria-current", "true");
      currentLink = link;
    }
    link.addEventListener("click", event => navigate(event, specimen.id));
    navLinks.set(specimen.id, link);
    nav.append(link);
  }
}

function setCurrent(id) {
  currentRoom = id;
  const nextLink = navLinks.get(id) || null;
  if (currentLink !== nextLink) {
    currentLink?.removeAttribute("aria-current");
    nextLink?.setAttribute("aria-current", "true");
    currentLink = nextLink;
  }
  const nextRoom = roomEls.get(id) || null;
  if (currentRoomEl !== nextRoom) {
    currentRoomEl?.removeAttribute("data-current");
    nextRoom?.setAttribute("data-current", "");
    currentRoomEl = nextRoom;
  }
}

function observeRooms() {
  roomObserver?.disconnect();
  if (!("IntersectionObserver" in window)) return;
  // Intersection entries only describe rooms crossing a threshold. Compare all
  // visible rooms at the same scroll position, including tall phone layouts.
  const visible = new Set();
  roomObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    let bestId = "", bestH = 0, bestD = Infinity;
    for (const room of visible) {
      const { top, bottom } = room.getBoundingClientRect();
      const h = Math.min(innerHeight, bottom) - Math.max(0, top);
      const d = Math.abs((top + bottom - innerHeight) / 2);
      if (h > bestH + 4 || (Math.abs(h - bestH) <= 4 && d < bestD)) {
        bestId = room.id; bestH = h; bestD = d;
      }
    }
    if (bestId && bestId !== currentRoom) setCurrent(bestId);
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  for (const room of document.querySelectorAll(".room")) roomObserver.observe(room);
}

function linkify(parent, text) {
  const pattern = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    parent.append(document.createTextNode(text.slice(last, match.index)));
    const link = node("a", "", match[1]);
    link.href = match[2];
    parent.append(link);
    last = match.index + match[0].length;
  }
  parent.append(document.createTextNode(text.slice(last)));
}

function createFooter() {
  const footer = document.querySelector("#footer");
  footer.replaceChildren();
  const disclaimer = node("p");
  linkify(disclaimer, ui("disclaimer"));
  const credit = node("p");
  linkify(credit, ui("credit"));
  const manual = manualLink();
  manual.classList.add("footer-manual");
  const privacy = node("p", "privacy");
  privacy.append(document.createTextNode(`${ui("privacy")} `), node("strong", "", ui("privacyStrong")));
  footer.append(disclaimer, credit, privacy, manual, node("p", "", ui("licenses")));
}

function activeFollowUp(specimen) {
  return specimen.followUps.find(item => item.showWhen === state.ifDriver + 1);
}

function settingValue(specimen, setting, text) {
  if (specimen.id === "if" && setting.key === "condition") {
    const followUp = activeFollowUp(specimen);
    const value = followUp
      ? text.value.replace("{code}", followUp.showWhen).replace("{answer}", copy("spec.if.options")[state.ifDriver])
      : text.noFollowUp;
    return { value, mode: null };
  }
  if (!setting.valueFrom) return { value: text.value, mode: null };
  const mode = setting.valueFrom === "layout" ? state.layouts[specimen.id] : String(state.lines);
  return { value: text.value[mode], mode };
}

function fillSettings(body, specimen) {
  body.replaceChildren();
  const level = state.levels[specimen.id];
  const texts = copy(`spec.${specimen.id}.settings`);
  const list = node("ul", "settings");
  for (const setting of specimen.settings) {
    if (setting.level !== level) continue;
    const text = texts[setting.key];
    const row = node("li");
    const name = node("span", "setting-name");
    if (state.language === "en") name.append(node("span", "setting-main", text.nameEn));
    else name.textContent = text.nameSl;
    row.append(name);
    const { value, mode } = settingValue(specimen, setting, text);
    if (setting.level === "types") {
      row.classList.add("type-row");
      row.append(node("span", "setting-desc", value));
      list.append(row);
      continue;
    }
    const end = node("span", "setting-end");
    const defaultTag = ui("defaultTag");
    const valueIsDefault = typeof value === "string" && value.trim().toLowerCase().startsWith(defaultTag.trim().toLowerCase());
    if (value) end.append(node("span", "setting-value", value));
    if (setting.isDefault && (!setting.defaultWhen || setting.defaultWhen === mode) && !valueIsDefault) end.append(node("span", "setting-tag", defaultTag));
    if (end.childNodes.length) row.append(end);
    list.append(row);
  }
  body.append(list);
}

function refreshSettings(id) {
  const body = document.querySelector(`#${id} .settings-body`);
  if (body) fillSettings(body, data.specimens.find(item => item.id === id));
}

function manualLink(url = ui("manual.url")) {
  const label = ui("manual.label");
  const link = node("a", "", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", `${label}${ui("newTab")}`);
  const paragraph = node("p", "manual");
  paragraph.append(link);
  return paragraph;
}

function createInfo(specimen) {
  const info = node("aside", "info");
  const base = `spec.${specimen.id}`;
  info.append(el("p", "hook", `${base}.hook`));
  info.append(node("h3", "section-label", ui("what")), el("p", "", `${base}.what`));

  const details = node("div", "info-details");
  details.id = `${specimen.id}-details`;
  const button = node("button", "info-toggle", ui("details"));
  button.type = "button";
  button.id = `${specimen.id}-toggle`;
  button.setAttribute("aria-controls", details.id);
  button.setAttribute("aria-labelledby", `${button.id} ${specimen.id}-title`);
  const setExpanded = expanded => {
    state.expanded[specimen.id] = expanded;
    button.setAttribute("aria-expanded", String(expanded));
    details.inert = !expanded;
    details.hidden = !expanded;
  };
  setExpanded(Boolean(state.expanded[specimen.id]));
  button.addEventListener("click", () => setExpanded(details.hidden));
  info.append(button, details);

  details.append(node("h3", "section-label", ui("when")), el("p", "", `${base}.when`));
  const settingsTitle = locales[state.language].spec[specimen.id].settingsTitle;
  details.append(node("h3", "section-label", settingsTitle || ui("settings")));
  state.levels[specimen.id] ??= "basic";
  const body = node("div", "settings-body");
  const prefix = `${specimen.id}-level`;
  const second = specimen.levels?.[1] === "types" ? ["types", ui("conditionTypes")] : ["advanced", ui("advanced")];
  const level = toggle(ui("settingsLevel"), [["basic", ui("basic")], second], state.levels[specimen.id], (value, group) => {
    state.levels[specimen.id] = value;
    updateToggle(group, value, prefix);
    fillSettings(body, specimen);
  }, prefix);
  level.classList.add("level-toggle");
  details.append(level, body);
  fillSettings(body, specimen);
  details.append(manualLink(specimen.id === "if" ? ui("manual.conditions") : ui("manual.url")));
  return info;
}

function toggleCheckboxSelection(list, index, checked, exclusiveIndex) {
  if (!checked) return list.filter(value => value !== index);
  if (index === exclusiveIndex) return [exclusiveIndex];
  return [...new Set([...list.filter(value => value !== exclusiveIndex), index])];
}

function optionList({ options, name, kind = "radio", selected, onChange, other, otherIndex, exclusiveIndex, otherValue, onOther }) {
  const list = node("div", "options");
  const otherAt = typeof otherIndex === "number" ? otherIndex : (other ? options.length - 1 : -1);
  const inputs = [];
  let otherField = null;
  const hasExclusive = kind === "checkbox" && typeof exclusiveIndex === "number";
  // Like 1KA's missing-value option: when the exclusive option is ticked, every other option
  // and the free-text field are unticked, emptied, dimmed and disabled.
  const syncExclusive = () => {
    if (!hasExclusive) return;
    const locked = Boolean(inputs[exclusiveIndex]?.checked);
    inputs.forEach((item, i) => {
      if (i === exclusiveIndex) return;
      if (locked) item.checked = false;
      item.disabled = locked;
    });
    if (otherField) {
      if (locked) otherField.value = "";
      otherField.disabled = locked;
    }
  };
  const notify = (index, checked) => {
    if (hasExclusive && checked && index !== exclusiveIndex && inputs[exclusiveIndex]?.checked) {
      inputs[exclusiveIndex].checked = false;
    }
    if (hasExclusive && checked && index === exclusiveIndex && otherField) {
      otherValue = "";
      onOther("");
    }
    syncExclusive();
    // Keep an inactive Other draft out of the visible answer until reselected.
    if (otherField) otherField.value = inputs[otherAt].checked ? otherValue : "";
    onChange(index, checked);
  };
  options.forEach((text, index) => {
    const row = node("div", "option-row");
    row.dataset.flip = `${name}-${index}`;
    const label = node("label", "option-label");
    const input = focusKey(node("input"), `${name}-${index}`);
    input.type = kind;
    input.name = name;
    input.value = String(index);
    input.checked = kind === "checkbox" ? selected.includes(index) : selected === index;
    input.addEventListener("change", () => notify(index, input.checked));
    inputs.push(input);
    label.append(input, node("span", "", text));
    row.append(label);
    if (other && index === otherAt) {
      const field = focusKey(node("input", "other-input"), `${name}-other`);
      field.type = "text";
      field.value = input.checked ? otherValue : "";
      field.setAttribute("aria-label", `${text}: ${ui("otherInput")}`);
      otherField = field;
      const select = () => {
        if (!input.checked) {
          input.checked = true;
          notify(index, true);
        }
      };
      field.addEventListener("click", select);
      field.addEventListener("input", () => {
        otherValue = field.value;
        select();
        onOther(otherValue);
      });
      row.append(field);
    }
    list.append(row);
  });
  syncExclusive();
  return list;
}

function choiceField(specimen, isMulti = false) {
  const id = specimen.id;
  const spec = copy(`spec.${id}`);
  const fieldset = node("fieldset");
  fieldset.append(node("legend", "", spec.stem));
  if (isMulti) fieldset.append(node("p", "note", spec.note));
  const options = optionList({
    options: spec.options,
    name: id,
    kind: isMulti ? "checkbox" : "radio",
    selected: state[id],
    onChange: (index, checked) => {
      if (isMulti) {
        state.multi = toggleCheckboxSelection(state.multi, index, checked, specimen.exclusiveIndex);
      } else {
        state[id] = index;
      }
    },
    other: isMulti,
    otherIndex: specimen.otherIndex,
    exclusiveIndex: specimen.exclusiveIndex,
    otherValue: state.multiOther,
    onOther: value => { state.multiOther = value; }
  });
  if (state.layouts[id] === "horizontal") options.classList.add("horizontal");
  fieldset.append(options);
  return fieldset;
}

function gridView() {
  const spec = copy("spec.grid");
  const container = node("div", "grid-view");
  if (state.device === "pc") {
    const table = node("table", "grid-table");
    const head = node("thead");
    const header = node("tr");
    header.append(node("th"));
    for (const column of spec.cols) {
      const cell = node("th");
      cell.append(node("span", "", column));
      cell.scope = "col";
      header.append(cell);
    }
    head.append(header);
    const body = node("tbody");
    spec.rows.forEach((row, rowIndex) => {
      const tr = node("tr");
      tr.dataset.flip = `grid-${rowIndex}`;
      const title = node("th", "", row);
      title.scope = "row";
      tr.append(title);
      spec.cols.forEach((column, colIndex) => {
        const cell = node("td");
        const label = node("label", "grid-radio");
        const input = focusKey(node("input"), `grid-${rowIndex}-${colIndex}`);
        input.type = "radio";
        input.name = `grid-${rowIndex}`;
        input.value = String(colIndex);
        input.checked = state.grid[rowIndex] === colIndex;
        input.setAttribute("aria-label", `${row}: ${column}`);
        input.addEventListener("change", () => { state.grid[rowIndex] = colIndex; });
        label.append(input);
        cell.append(label);
        tr.append(cell);
      });
      body.append(tr);
    });
    table.append(head, body);
    container.append(table);
  } else {
    const frame = node("div", "phone-frame");
    spec.rows.forEach((row, rowIndex) => {
      const item = node("div", "phone-item");
      item.dataset.flip = `grid-${rowIndex}`;
      const fieldset = node("fieldset");
      fieldset.append(node("legend", "", row));
      fieldset.append(optionList({
        options: spec.cols,
        name: `grid-${rowIndex}`,
        selected: state.grid[rowIndex],
        onChange: index => { state.grid[rowIndex] = index; }
      }));
      item.append(fieldset);
      frame.append(item);
    });
    container.append(frame);
  }
  return container;
}

function refreshGrid(animate = true) {
  const previous = document.querySelector("#grid .grid-view");
  if (!previous) return;
  const focus = previous.querySelector("input:focus")?.dataset.focus;
  const next = gridView();
  const play = moveElements(previous, next, 450);
  previous.replaceWith(next);
  if (focus) next.querySelector(`[data-focus="${focus}"]`)?.focus();
  if (animate) play();
  const group = document.querySelector("#grid .pill-group");
  updateToggle(group, state.device, "grid-device");
}

function createReveal(region, specimen, animate) {
  region.replaceChildren();
  const followUp = activeFollowUp(specimen);
  if (!followUp) return;
  const key = followUp.key;
  const isMulti = followUp.kind === "multi";
  const spec = copy(`spec.if.revealed.${key}`);
  const content = node("div", "reveal-content");
  content.dataset.followUp = key;
  content.append(node("span", "if-badge", spec.badge));
  const fieldset = node("fieldset");
  fieldset.append(node("legend", "", spec.stem));
  if (spec.note) fieldset.append(node("p", "note", spec.note));
  fieldset.append(optionList({
    options: spec.options,
    name: `if-follow-${key}`,
    kind: isMulti ? "checkbox" : "radio",
    selected: state.ifFollow[key],
    onChange: (index, checked) => {
      state.ifFollow[key] = isMulti
        ? toggleCheckboxSelection(state.ifFollow[key], index, checked, followUp.exclusiveIndex)
        : index;
    },
    other: followUp.otherText,
    otherIndex: followUp.otherIndex,
    exclusiveIndex: followUp.exclusiveIndex,
    otherValue: state.ifOther[key],
    onOther: value => { state.ifOther[key] = value; }
  }));
  content.append(fieldset);
  region.append(content);
  if (animate) {
    const frames = reducedMotion.matches
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: "translateY(-12px)" }, { opacity: 1, transform: "translateY(0)" }];
    content.animate(frames, { duration: reducedMotion.matches ? 100 : 450, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
}

function createQuestion(specimen, card) {
  const id = specimen.id;
  const spec = copy(`spec.${id}`);
  if (id === "intro") {
    card.append(node("p", "intro-copy", spec.stem), node("hr", "intro-line"));
  } else if (id === "single" || id === "multi") {
    card.append(choiceField(specimen, id === "multi"));
  } else if (id === "grid") {
    const title = node("h3", "question-title", spec.stem);
    title.id = "grid-question";
    const wrapper = node("div");
    wrapper.setAttribute("role", "group");
    wrapper.setAttribute("aria-labelledby", title.id);
    wrapper.append(gridView());
    card.append(title, wrapper);
  } else if (id === "text") {
    const label = node("label", "question-title", spec.stem);
    label.htmlFor = "text-answer";
    const input = focusKey(node("textarea"), "text-answer");
    input.id = "text-answer";
    input.rows = state.lines;
    input.value = state.text;
    input.addEventListener("input", () => { state.text = input.value; });
    card.append(label, input);
  } else if (id === "number") {
    const label = node("label", "question-title", spec.stem);
    label.htmlFor = "number-answer";
    const input = focusKey(node("input", "number-input"), "number-answer");
    input.type = "text";
    input.id = "number-answer";
    input.inputMode = "numeric";
    input.value = state.number;
    input.setAttribute("aria-describedby", "number-range number-status");
    const rangeHint = node("p", "hint", ui("numberHint").replace("{lo}", specimen.min).replace("{hi}", specimen.max));
    rangeHint.id = "number-range";
    const status = node("p", "hint number-status");
    status.id = "number-status";
    status.setAttribute("role", "status");
    const validYear = value => {
      const trimmed = value.trim();
      if (trimmed === "") return true;
      if (!/^\d{1,4}$/.test(trimmed)) return false;
      const year = Number(trimmed);
      return year >= specimen.min && year <= specimen.max;
    };
    const syncStatus = (editing = false) => {
      const partial = editing && /^\d{1,3}$/.test(state.number.trim());
      const valid = partial || validYear(state.number);
      status.textContent = valid ? "" : ui("numberRangeError");
      if (valid) input.removeAttribute("aria-invalid");
      else input.setAttribute("aria-invalid", "true");
    };
    syncStatus();
    input.addEventListener("input", () => {
      state.number = input.value;
      syncStatus(true);
    });
    input.addEventListener("blur", () => syncStatus());
    card.append(label, input, rangeHint, status);
  } else if (id === "if") {
    const fieldset = node("fieldset");
    const region = node("div");
    region.setAttribute("aria-live", "polite");
    fieldset.append(node("legend", "", spec.stem));
    fieldset.append(optionList({
      options: spec.options,
      name: "if-driver",
      selected: state.ifDriver,
      onChange: index => {
        state.ifDriver = index;
        createReveal(region, specimen, true);
        refreshSettings("if");
      }
    }));
    card.append(fieldset, region);
    createReveal(region, specimen, false);
  }
}

function setLayout(id, group, options, value) {
  state.layouts[id] = value;
  options.classList.toggle("horizontal", value === "horizontal");
  updateToggle(group, value, `${id}-layout`);
  refreshSettings(id);
}

function checkLayout(options) {
  const { id } = options.closest(".room");
  const top = options.closest(".specimen").querySelector(".card-top");
  const group = top.querySelector(".pill-group");
  const button = group.querySelector(`[data-focus="${id}-layout-horizontal"]`);
  // Measure the actual wrapping before paint, including translated labels and the Other field.
  options.classList.add("horizontal");
  const fits = [...options.children].some(row => row.previousElementSibling?.offsetTop === row.offsetTop);
  if (!fits && state.layouts[id] === "horizontal") setLayout(id, group, options, "vertical");
  options.classList.toggle("horizontal", state.layouts[id] === "horizontal");
  if (fits) {
    button.removeAttribute("aria-disabled");
    button.removeAttribute("aria-describedby");
    top.querySelector(".layout-hint")?.remove();
  } else if (!button.hasAttribute("aria-disabled")) {
    const hint = node("p", "layout-hint", ui("horizontalHint"));
    hint.hidden = true;
    hint.id = `${id}-layout-hint`;
    hint.setAttribute("role", "tooltip");
    top.append(hint);
    button.setAttribute("aria-disabled", "true");
    button.setAttribute("aria-describedby", hint.id);
  }
}

const layoutObserver = new ResizeObserver(entries => {
  for (const { target } of entries) if (target.isConnected) checkLayout(target);
});

function northStar() {
  return svg([
    ["path", { d: "M20 2Q21 23 38 24Q21 25 20 46Q19 25 2 24Q19 23 20 2Z", fill: "var(--star-base)" }],
    ["path", { d: "M20 2Q21 23 38 24H20V46Q19 25 2 24H20Z", fill: "var(--star-facet)" }],
    ["circle", { cx: 20, cy: 24, r: 13, stroke: "var(--star-base)", "stroke-opacity": ".6",
      "stroke-width": ".8", "stroke-dasharray": "14.4 6", "stroke-dashoffset": "-3" }],
    ["circle", { cx: 20, cy: 24, r: 2, fill: "var(--star-core)" }]
  ], "0 0 40 48", { class: "north-star", fill: "none" });
}

function createCard(specimen) {
  const card = node("div", "specimen");
  const top = node("div", "card-top");
  const title = el("h2", "card-title", `spec.${specimen.id}.title`);
  title.prepend(northStar());
  title.id = `${specimen.id}-title`;
  title.tabIndex = -1;
  top.append(title);
  const id = specimen.id;
  if (id === "single" || id === "multi") {
    const layout = toggle(ui("layout"), [["vertical", ui("vertical")], ["horizontal", ui("horizontal")]], state.layouts[id], (value, group) => {
      const hint = top.querySelector(".layout-hint");
      if (value === "horizontal" && hint) {
        // Safari does not focus a button when tapped. Focus enables blur and Escape dismissal.
        horizontal.focus({ preventScroll: true });
        hint.hidden = false;
        return;
      }
      const options = card.querySelector(".options");
      const play = moveElements(options, options, 300);
      setLayout(id, group, options, value);
      play();
    }, `${id}-layout`);
    const horizontal = layout.lastElementChild;
    const hideHint = () => {
      const hint = top.querySelector(".layout-hint");
      if (hint) hint.hidden = true;
    };
    horizontal.addEventListener("blur", hideHint);
    horizontal.addEventListener("keydown", event => { if (event.key === "Escape") hideHint(); });
    top.append(layout);
  } else if (id === "grid") {
    top.append(toggle(ui("device"), [["pc", ui("pc")], ["phone", ui("phone")]], state.device, value => {
      if (value !== state.device) { state.device = value; refreshGrid(); }
    }, "grid-device"));
  } else if (id === "text") {
    top.append(toggle(ui("size"), [[1, ui("oneLine")], [3, ui("threeLines")]], state.lines, (value, group) => {
      state.lines = value;
      card.querySelector("textarea").rows = value;
      updateToggle(group, value, "text-lines");
      refreshSettings("text");
    }, "text-lines"));
  }
  card.append(top);
  createQuestion(specimen, card);
  return card;
}

function render() {
  document.querySelector("#language-error").textContent = "";
  document.documentElement.lang = state.language;
  document.title = ui("brand");
  updateSkipLink();
  createHeader();
  createHero();
  createIndex();
  createFooter();
  const gallery = document.querySelector("#gallery");
  layoutObserver.disconnect();
  gallery.replaceChildren();
  roomEls.clear();
  currentRoomEl = null;
  observer?.disconnect();
  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    observer = new IntersectionObserver(entries => {
      let order = 0;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.style.transitionDelay = `${order++ * 60}ms`;
          entry.target.classList.add("entrance-visible");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0 });
  }
  const fragment = document.createDocumentFragment();
  const rooms = data.specimens.map(specimen => {
    const room = node("section", "room");
    room.id = specimen.id;
    roomEls.set(specimen.id, room);
    const stage = node("div", "room-stage");
    stage.append(createCard(specimen));
    room.setAttribute("aria-labelledby", `${specimen.id}-title`);
    room.append(stage, createInfo(specimen));
    fragment.append(room);
    return room;
  });
  gallery.replaceChildren(fragment);
  const choices = gallery.querySelectorAll("#single .options, #multi .options");
  for (const options of choices) layoutObserver.observe(options);
  document.fonts?.ready.then(() => {
    for (const options of choices) if (options.isConnected) checkLayout(options);
  });
  if (observer) {
    const below = scrollY === 0 && innerHeight <= 1050
      ? rooms.slice(1)
      : rooms.filter(room => room.getBoundingClientRect().top > innerHeight);
    for (const room of below) {
      room.classList.add("entrance-ready");
      observer.observe(room);
    }
  }
  setCurrent(currentRoom);
  observeRooms();
}

function applyHash(parsed, instant = false) {
  if (!parsed) return;
  const languageChanged = state.language !== parsed.language;
  state.language = parsed.language;
  setTheme(parsed.theme, !instant && !languageChanged && !parsed.room);
  if (languageChanged) render();
  lastInteractionRoom = "";
  if (parsed.room) goToRoom(parsed.room, instant || reducedMotion.matches, false);
}

function readHash(instant = false) {
  const parsed = parseHash();
  if (!parsed) return;
  const seq = ++langSeq;
  const pending = ensureLanguage(parsed.language);
  if (pending) return pending.then(
    () => { if (seq === langSeq) applyHash(parseHash(), instant); },
    () => { if (seq === langSeq) languageError(); }
  );
  applyHash(parsed, instant);
}

async function start() {
  const boot = hashParts();
  const bootLang = boot?.language || (navigator.language.toLowerCase().startsWith("sl") ? "sl" : "en");
  try {
    const bootTheme = boot?.theme || defaultTheme;
    if (bootLang === "sl") {
      const [en, sl, specimens] = await Promise.all([
        fetchJson("data/i18n/en.json"),
        fetchJson("data/i18n/sl.json"),
        fetchJson("data/specimens.json")
      ]);
      locales = { en, sl: translationWithFallback(en, sl) };
      data = specimens;
    } else {
      const [en, specimens] = await Promise.all([
        fetchJson("data/i18n/en.json"),
        fetchJson("data/specimens.json")
      ]);
      locales = { en };
      data = specimens;
    }
    state.language = bootLang;
    setTheme(bootTheme, false);
    render();
    readHash(true);
    if (bootLang === "en") {
      // A failed prefetch is retried when Slovenian is requested.
      setTimeout(() => ensureLanguage("sl")?.catch(() => {}), 500);
    }
    const initialRoom = parseHash()?.room;
    if (initialRoom) {
      const y = scrollY;
      document.fonts?.ready.then(() => {
        if (parseHash()?.room === initialRoom && Math.abs(scrollY - y) < 4) {
          document.getElementById(initialRoom)?.scrollIntoView({ behavior: "instant" });
        }
      });
    }
    matchMedia("(max-width: 760px)").addEventListener("change", event => {
      const menu = document.querySelector(".links-toggle");
      if (!event.matches) menu.setAttribute("aria-expanded", "false");
      else if (document.activeElement.closest(".header-links")) menu.focus();
    });
    document.addEventListener("click", closeLinks);
    document.addEventListener("focusin", event => {
      // Let pointer clicks finish before collapsing a menu that shifts the page.
      if (event.target.matches(":focus-visible")) closeLinks(event);
    });
    document.addEventListener("keydown", closeLinks);
    const skip = document.querySelector(".skip-link");
    skip?.addEventListener("click", event => {
      event.preventDefault();
      const main = document.querySelector("#main");
      main?.focus();
      main?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    });
    const handleTip = event => {
      const trigger = event.target?.closest?.(".header-link, .theme-toggle, #index a");
      if (!trigger || trigger.contains(event.relatedTarget)) return;
      trigger.removeAttribute("data-tip-dismissed");
      fitTooltip(trigger);
    };
    document.addEventListener("pointerover", handleTip);
    document.addEventListener("focusin", handleTip);
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      for (const tip of document.querySelectorAll(":is(:hover,:focus-visible) > .tip")) {
        tip.parentElement.setAttribute("data-tip-dismissed", "");
      }
    });
    window.addEventListener("resize", () => {
      for (const tip of document.querySelectorAll(":is(:hover,:focus-visible) > .tip")) fitTooltip(tip.parentElement);
    });
    document.querySelector("#gallery").addEventListener("focusin", event => {
      lastInteractionRoom = event.target.closest(".room")?.id || "";
    });
    window.addEventListener("hashchange", () => readHash());
    matchMedia("(max-width: 600px)").addEventListener("change", event => {
      const next = event.matches ? "phone" : "pc";
      if (state.device !== next) { state.device = next; refreshGrid(); }
    });
  } catch (error) {
    console.error("Could not load local gallery data.", error);
    // The locale files themselves may be unavailable.
    document.documentElement.lang = bootLang;
    const sl = bootLang === "sl";
    const message = node("p", "", sl ? "Galerije ni bilo mogoče naložiti." : "The gallery could not be loaded.");
    message.setAttribute("role", "alert");
    const retry = node("button", "", sl ? "Poskusi znova" : "Try again");
    retry.addEventListener("click", () => location.reload());
    document.querySelector("#hero").replaceChildren(message, retry);
  }
}

start();
