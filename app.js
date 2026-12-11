"use strict";

const state = {
  language: "en",
  single: null,
  multi: [],
  multiOther: "",
  grid: [null, null, null],
  text: "",
  number: "",
  ifDriver: null,
  ifFollow: null,
  ifOther: "",
  layouts: { single: "vertical", multi: "vertical" },
  levels: {},
  theme: "midnight",
  device: matchMedia("(max-width: 600px)").matches ? "phone" : "pc",
  lines: 3
};

let data;
let locales;
let observer;
let roomObserver;
let currentRoom = "";
const SVG_NS = "http://www.w3.org/2000/svg";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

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

function parseHash(hash = location.hash) {
  const match = hash.match(/^#(en|sl)(?:\/([a-z]+))?(?:\/(omega))?$/);
  if (!match) return null;
  let [, language, room, theme] = match;
  if (room === "omega" && !theme) { theme = "omega"; room = ""; }
  return { language, room: data.specimens.some(item => item.id === room) ? room : "", theme: theme ? "omega" : "midnight" };
}

function hashFor(room) {
  return `#${state.language}${room ? `/${room}` : ""}${state.theme === "omega" ? "/omega" : ""}`;
}

function setHash(room) {
  history.replaceState(null, "", hashFor(room));
}

function refreshLinks() {
  for (const link of document.querySelectorAll("a[data-room]")) link.setAttribute("href", hashFor(link.dataset.room));
}

function switchLanguage(language) {
  if (state.language === language) return;
  state.language = language;
  setHash(parseHash()?.room || "");
  render();
  document.querySelector(`[data-focus="language-${language}"]`)?.focus();
}

function loadOmega() {
  if (document.querySelector("script[data-omega]")) return;
  const script = document.createElement("script");
  script.src = "omega.js";
  script.dataset.omega = "";
  document.body.append(script);
}

function setTheme(theme, animate = true) {
  if (state.theme === theme) return;
  state.theme = theme;
  setHash(parseHash()?.room || "");
  refreshLinks();
  const group = document.querySelector(".theme-toggle");
  if (group) updateToggle(group, theme, "theme");
  const apply = () => {
    if (theme === "omega") document.documentElement.dataset.theme = "omega";
    else delete document.documentElement.dataset.theme;
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }));
    // omega.js starts itself on load when the theme is already Omega; Midnight never fetches it
    if (theme === "omega") loadOmega();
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
    for (const item of after.querySelectorAll("[data-flip]")) {
      const old = oldRects.get(item.dataset.flip);
      if (!old) continue;
      const current = item.getBoundingClientRect();
      const frames = reducedMotion.matches
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: `translate(${old.left - current.left}px, ${old.top - current.top}px)`, opacity: 0.65 }, { transform: "translate(0, 0)", opacity: 1 }];
      item.animate(frames, { duration: reducedMotion.matches ? 100 : duration, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  };
}

function svg(shapes) {
  const root = document.createElementNS(SVG_NS, "svg");
  root.setAttribute("viewBox", "0 0 24 24");
  root.setAttribute("aria-hidden", "true");
  root.setAttribute("focusable", "false");
  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
    root.append(shape);
  }
  return root;
}

const path = d => ["path", { d }];
const circle = (cx, cy, r, filled) => ["circle", filled ? { cx, cy, r, fill: "currentColor" } : { cx, cy, r }];
const rect = (x, y, width, height, rx) => ["rect", { x, y, width, height, rx }];

const LINK_GLYPHS = {
  oneka: [path("M5 4.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.5L8 20v-3.5H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"), path("M8.2 10.6l2.6 2.6 5-5.2")],
  panel: [circle(12, 7, 2.6), circle(5.5, 16.5, 2.6), circle(18.5, 16.5, 2.6), circle(12, 13.2, 1, true)],
  cdi: [circle(5.5, 6, 2.3), circle(18.5, 8.5, 2.3), circle(11, 18.5, 2.3), path("M7.8 6.4l8.4 1.6M17.4 10.6l-5 5.9M9.8 16.4L6.4 8.2")]
};

const ROOM_ICONS = {
  intro: [path("M5 5h14M5 9h14M5 13h9"), path("M4 19h16")],
  single: [circle(12, 12, 8), circle(12, 12, 2.6, true)],
  multi: [rect(4, 3.5, 7, 7, 1.8), path("M5.8 7l1.6 1.6 2.4-3"), rect(4, 13.5, 7, 7, 1.8), path("M5.8 17l1.6 1.6 2.4-3"), path("M14.5 7h5.5M14.5 17h5.5")],
  grid: [rect(4, 4, 16, 16, 2), path("M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16")],
  text: [rect(3, 7, 18, 10, 2.5), path("M8 10v4M12 12h5")],
  number: [path("M8 6h8l-6 12"), path("M9.5 12.5h5")],
  if: [path("M12 21v-6.5M12 14.5c0-3-5-3-5-7M12 14.5c0-3 5-3 5-7"), circle(7, 6, 1.5, true), path("M14.5 9.2L17 6.6l2.5 2.6")]
};

function createHeader() {
  const header = document.querySelector("#header");
  header.replaceChildren();
  const brand = node("a", "brand", ui("brand"));
  brand.href = hashFor("");
  brand.dataset.room = "";
  brand.addEventListener("click", event => {
    event.preventDefault();
    setHash("");
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  });
  const languages = toggle(ui("language"), [["en", ui("english")], ["sl", ui("slovenian")]], state.language, switchLanguage, "language");
  const themes = toggle(ui("theme"), [["midnight", ui("midnight")], ["omega", ui("omega")]], state.theme, value => setTheme(value), "theme");
  themes.classList.add("theme-toggle");
  languages.classList.add("language-toggle");
  const links = node("div", "header-links");
  for (const key of ["oneka", "panel", "cdi"]) {
    const label = `${ui(`link.${key}.label`)}${ui("newTab")}`;
    const link = node("a", `header-link link-${key}`);
    link.href = ui(`link.${key}.url`);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", label);
    const tip = node("span", "tip", label);
    tip.setAttribute("aria-hidden", "true");
    link.append(svg(LINK_GLYPHS[key]), tip);
    links.append(link);
  }
  header.append(brand, languages, themes, links);
}

function createHero() {
  const hero = document.querySelector("#hero");
  hero.replaceChildren();
  hero.append(node("h1", "", ui("hero")), node("p", "hero-subline", ui("subline")));
  const cue = node("a", "scroll-cue", ui("scroll"));
  cue.href = hashFor("intro");
  cue.dataset.room = "intro";
  cue.addEventListener("click", event => navigate(event, "intro"));
  hero.append(cue);
}

function navigate(event, id) {
  event.preventDefault();
  setHash(id);
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
}

function createIndex() {
  const nav = document.querySelector("#index");
  nav.replaceChildren();
  nav.setAttribute("aria-label", ui("navigation"));
  for (const specimen of data.specimens) {
    const name = copy(`spec.${specimen.id}.title`);
    const link = node("a");
    link.href = hashFor(specimen.id);
    link.dataset.room = specimen.id;
    link.setAttribute("aria-label", name);
    const tip = node("span", "tip", name);
    tip.setAttribute("aria-hidden", "true");
    link.append(svg(ROOM_ICONS[specimen.id]), tip);
    if (specimen.id === currentRoom) link.setAttribute("aria-current", "true");
    link.addEventListener("click", event => navigate(event, specimen.id));
    nav.append(link);
  }
}

function setCurrent(id) {
  currentRoom = id;
  for (const link of document.querySelectorAll("#index a")) {
    if (link.dataset.room === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  for (const room of document.querySelectorAll(".room")) room.toggleAttribute("data-current", room.id === id);
}

function observeRooms() {
  roomObserver?.disconnect();
  if (!("IntersectionObserver" in window)) return;
  roomObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
  }, { rootMargin: "-45% 0px -45% 0px" });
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
  footer.append(disclaimer, credit, node("p", "", ui("licenses")));
}

function settingValue(specimen, setting, text) {
  if (!setting.valueFrom) return { value: text.value, mode: null };
  const mode = setting.valueFrom === "layout" ? state.layouts[specimen.id] : String(state.lines);
  return { value: text.value[mode], mode };
}

function fillSettings(body, specimen) {
  body.replaceChildren();
  const advanced = state.levels[specimen.id] === "advanced";
  const texts = copy(`spec.${specimen.id}.settings`);
  const list = node("ul", "settings");
  for (const setting of specimen.settings) {
    if (setting.level === "advanced" && !advanced) continue;
    const text = texts[setting.key];
    const row = node("li");
    const name = node("span", "setting-name");
    if (state.language === "en") {
      const sub = node("span", "setting-sub", `${ui("inKa")} `);
      const slovenian = node("span", "", text.nameSl);
      slovenian.lang = "sl";
      sub.append(slovenian);
      name.append(node("span", "setting-main", text.nameEn), sub);
    } else {
      name.textContent = text.nameSl;
    }
    row.append(name);
    const { value, mode } = settingValue(specimen, setting, text);
    const end = node("span", "setting-end");
    if (value) end.append(node("span", "setting-value", value));
    if (setting.isDefault && (!setting.defaultWhen || setting.defaultWhen === mode)) end.append(node("span", "setting-tag", ui("defaultTag")));
    if (end.childNodes.length) row.append(end);
    list.append(row);
  }
  body.append(list);
  if (advanced && specimen.advancedNote) body.append(node("p", "settings-note", copy(`spec.${specimen.id}.advancedNote`)));
}

function refreshSettings(id) {
  const body = document.querySelector(`#${id} .settings-body`);
  if (body) fillSettings(body, data.specimens.find(item => item.id === id));
}

function createInfo(specimen) {
  const info = node("aside", "info");
  const base = `spec.${specimen.id}`;
  info.append(node("p", "type-caption", specimen.slType), el("h2", "", `${base}.title`), el("p", "hook", `${base}.hook`));
  info.append(node("p", "section-label", ui("what")), el("p", "", `${base}.what`));
  info.append(node("p", "section-label", ui("when")), el("p", "", `${base}.when`));
  info.append(node("p", "section-label", ui("settings")));
  state.levels[specimen.id] ??= "basic";
  const body = node("div", "settings-body");
  const prefix = `${specimen.id}-level`;
  const level = toggle(ui("settingsLevel"), [["basic", ui("basic")], ["advanced", ui("advanced")]], state.levels[specimen.id], (value, group) => {
    state.levels[specimen.id] = value;
    updateToggle(group, value, prefix);
    fillSettings(body, specimen);
  }, prefix);
  level.classList.add("level-toggle");
  info.append(level, body);
  fillSettings(body, specimen);
  return info;
}

function optionList({ options, name, kind = "radio", selected, onChange, other, otherValue, onOther }) {
  const list = node("div", "options");
  options.forEach((text, index) => {
    const row = node("div", "option-row");
    row.dataset.flip = `${name}-${index}`;
    const label = node("label", "option-label");
    const input = focusKey(node("input"), `${name}-${index}`);
    input.type = kind;
    input.name = name;
    input.value = String(index);
    input.checked = kind === "checkbox" ? selected.includes(index) : selected === index;
    input.addEventListener("change", () => onChange(index, input.checked));
    label.append(input, node("span", "", text));
    row.append(label);
    if (other && index === options.length - 1) {
      const field = focusKey(node("input", "other-input"), `${name}-other`);
      field.type = "text";
      field.value = otherValue;
      field.setAttribute("aria-label", `${text}: ${ui("otherInput")}`);
      const select = () => {
        if (!input.checked) {
          input.checked = true;
          onChange(index, true);
        }
      };
      field.addEventListener("click", select);
      field.addEventListener("input", () => { select(); onOther(field.value); });
      row.append(field);
    }
    list.append(row);
  });
  return list;
}

function choiceField(id, isMulti = false) {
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
        state.multi = checked ? [...new Set([...state.multi, index])] : state.multi.filter(value => value !== index);
      } else {
        state[id] = index;
      }
    },
    other: isMulti,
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
  const next = gridView();
  const play = moveElements(previous, next, 450);
  previous.replaceWith(next);
  if (animate) play();
  const group = document.querySelector("#grid .pill-group");
  updateToggle(group, state.device, "grid-device");
}

function createReveal(region, animate) {
  region.replaceChildren();
  if (state.ifDriver !== 0) return;
  const spec = copy("spec.if.revealed");
  const content = node("div", "reveal-content");
  content.append(node("span", "if-badge", spec.badge));
  const fieldset = node("fieldset");
  fieldset.append(node("legend", "", spec.stem));
  fieldset.append(optionList({
    options: spec.options,
    name: "if-follow",
    selected: state.ifFollow,
    onChange: index => { state.ifFollow = index; },
    other: true,
    otherValue: state.ifOther,
    onOther: value => { state.ifOther = value; }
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
    card.append(choiceField(id, id === "multi"));
  } else if (id === "grid") {
    const title = node("h3", "question-title", spec.stem);
    title.id = "grid-title";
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
    input.placeholder = spec.placeholder;
    input.value = state.number;
    input.setAttribute("aria-describedby", "number-hint");
    const hint = node("p", "hint", ui("numberHint"));
    hint.id = "number-hint";
    hint.hidden = /^\d{0,4}$/.test(state.number);
    input.addEventListener("input", () => {
      state.number = input.value;
      hint.hidden = /^\d{0,4}$/.test(state.number);
    });
    card.append(label, input, hint);
  } else if (id === "if") {
    const fieldset = node("fieldset");
    const region = node("div");
    region.setAttribute("aria-live", "polite");
    fieldset.append(node("legend", "", spec.stem));
    fieldset.append(optionList({
      options: spec.options,
      name: "if-driver",
      selected: state.ifDriver,
      onChange: index => { state.ifDriver = index; createReveal(region, true); }
    }));
    card.append(fieldset, region);
    createReveal(region, false);
  }
}

function createCard(specimen, index) {
  const card = node("div", "specimen");
  const top = node("div", "card-top");
  top.append(node("span", "card-number", String(index + 1).padStart(2, "0")));
  const id = specimen.id;
  if (id === "single" || id === "multi") {
    top.append(toggle(ui("layout"), [["vertical", ui("vertical")], ["horizontal", ui("horizontal")]], state.layouts[id], (value, group) => {
      const options = card.querySelector(".options");
      const play = moveElements(options, options, 300);
      state.layouts[id] = value;
      options.classList.toggle("horizontal", value === "horizontal");
      updateToggle(group, value, `${id}-layout`);
      refreshSettings(id);
      play();
    }, `${id}-layout`));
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
  document.documentElement.lang = state.language;
  document.title = ui("brand");
  createHeader();
  createHero();
  createIndex();
  createFooter();
  const gallery = document.querySelector("#gallery");
  gallery.replaceChildren();
  observer?.disconnect();
  if ("IntersectionObserver" in window && !reducedMotion.matches) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("entrance-visible");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08 });
  }
  data.specimens.forEach((specimen, index) => {
    const room = node("section", "room");
    room.id = specimen.id;
    const stage = node("div", "room-stage");
    stage.append(createCard(specimen, index));
    room.append(stage, createInfo(specimen));
    gallery.append(room);
    if (observer && room.getBoundingClientRect().top > innerHeight) {
      room.style.transitionDelay = `${index * 60}ms`;
      room.classList.add("entrance-ready");
      observer.observe(room);
    }
  });
  setCurrent(currentRoom);
  observeRooms();
}

function readHash() {
  const parsed = parseHash();
  if (!parsed) return;
  const languageChanged = state.language !== parsed.language;
  state.language = parsed.language;
  setTheme(parsed.theme);
  if (languageChanged) render();
  if (parsed.room) document.getElementById(parsed.room)?.scrollIntoView();
}

async function start() {
  try {
    async function read(response) {
      if (!response.ok) throw new Error(`Local data request failed: ${response.status}`);
      return response.json();
    }
    const [en, sl, specimens] = await Promise.all([
      fetch("data/i18n/en.json").then(read),
      fetch("data/i18n/sl.json").then(read),
      fetch("data/specimens.json").then(read)
    ]);
    locales = { en, sl: translationWithFallback(en, sl) };
    data = specimens;
    const parsed = parseHash();
    state.language = parsed?.language || (navigator.language.toLowerCase().startsWith("sl") ? "sl" : "en");
    setTheme(parsed?.theme || "midnight", false);
    render();
    readHash();
    window.addEventListener("hashchange", readHash);
    matchMedia("(max-width: 600px)").addEventListener("change", event => {
      state.device = event.matches ? "phone" : "pc";
      refreshGrid();
    });
  } catch (error) {
    console.error("Could not load local gallery data.", error);
    if (locales) document.querySelector("#gallery").append(node("p", "", ui("loadError")));
  }
}

start();
