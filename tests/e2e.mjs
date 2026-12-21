// Click-through acceptance tests for 1KA First Look (Mark I 1-11, Mark II M1-M9, O1-O8 and the later additions N1-N19).
// Not part of the site: needs Node 18+, playwright-core and Chrome. Serve the repo first (python3 -m http.server 8123), then:
//   PLAYWRIGHT_CORE=/path/to/playwright-core/index.mjs CHROME=/usr/bin/google-chrome node tests/e2e.mjs [id,id,...]
// BASELINE_URL (optional) points at a server running the previous version; only O7 uses it.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_CORE || "playwright-core");
const BASE = process.env.BASE_URL || "http://localhost:8123";
const BASELINE = process.env.BASELINE_URL || "";
const ROOT = join(fileURLToPath(import.meta.url), "../..");
const FILTER = process.argv[2] || "";
const THEMES = ["omega", "midnight"];
const IDS = ["intro", "single", "multi", "grid", "text", "number", "if"];
const en = JSON.parse(readFileSync(join(ROOT, "data/i18n/en.json"), "utf8"));
const sl = JSON.parse(readFileSync(join(ROOT, "data/i18n/sl.json"), "utf8"));
const specimens = JSON.parse(readFileSync(join(ROOT, "data/specimens.json"), "utf8")).specimens;

// Exclusive "None of the above": every other checkbox and the free-text field are unticked, emptied, disabled (so Tab skips them) and readable.
const exclusiveState = (page, scope) => page.evaluate(scope => {
  const boxes = [...document.querySelectorAll(`${scope} input[type="checkbox"]`)];
  const other = document.querySelector(`${scope} .other-input`);
  return { boxes: boxes.map(b => ({ checked: b.checked, disabled: b.disabled })), other: other ? { disabled: other.disabled, value: other.value } : null };
}, scope);
async function exclusiveLocked(page, scope, noneIndex, tag) {
  const st = await exclusiveState(page, scope);
  eq(st.boxes.map((b, i) => [b.checked, b.disabled, i === noneIndex]), st.boxes.map((b, i) => i === noneIndex ? [true, false, true] : [false, true, false]), `${tag} locked boxes`);
  eq(st.other, { disabled: true, value: "" }, `${tag} locked other field`);
  const css = await page.evaluate(scope => {
    const dis = document.querySelector(`${scope} input[type="checkbox"]:disabled`);
    const label = dis.closest("label");
    const text = dis.closest(".option-row").querySelector(".option-label span");
    const out = getComputedStyle(text);
    return { color: out.color, opacity: getComputedStyle(label).opacity, cursor: getComputedStyle(label).cursor };
  }, scope);
  check(css.opacity === "1" && css.cursor === "not-allowed", `${tag} disabled label stays readable (${JSON.stringify(css)})`);
  // Tab from the None option must never land on a disabled control.
  await page.locator(`${scope} input[type="checkbox"]`).nth(noneIndex).focus();
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press("Shift+Tab");
    const onDisabled = await page.evaluate(() => document.activeElement?.disabled === true);
    check(!onDisabled, `${tag} Tab reached a disabled control`);
  }
}
async function exclusiveUnlocked(page, scope, tag) {
  const st = await exclusiveState(page, scope);
  check(st.boxes.every(b => !b.disabled) && (!st.other || !st.other.disabled), `${tag} unlocked after None unticked`);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] });
const results = [];
const check = (condition, message) => { if (!condition) throw new Error(message); };
const eq = (actual, expected, message) => check(JSON.stringify(actual) === JSON.stringify(expected), `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);

async function open({ hash = "", w = 1440, h = 900, reduced = false, init = null, dsf = 1, base = BASE } = {}) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await context.newPage();
  if (init) await page.addInitScript(init);
  const errors = [];
  const requests = [];
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", error => errors.push(String(error)));
  page.on("request", request => requests.push({ url: request.url(), type: request.resourceType() }));
  await page.goto(`${base}/${hash}`);
  await page.waitForSelector("#gallery .specimen");
  await page.waitForFunction(() => document.documentElement.dataset.theme !== "omega" || window.omega?.active);
  await page.waitForTimeout(350);
  return { page, context, errors, requests, close: () => context.close() };
}

// Only open details in checks that exercise the settings, manual, or expanded layout.
async function expandInfo(page, ids = IDS) {
  await page.evaluate(async ids => {
    const details = ids.map(id => {
      const room = document.getElementById(id);
      const toggle = room.querySelector(".info-toggle");
      if (toggle.getAttribute("aria-expanded") === "false") toggle.click();
      return room.querySelector(".info-details");
    });
    await Promise.all(details.flatMap(el => el.getAnimations().map(anim => anim.finished)));
    if (details.some(el => !el.getClientRects().length)) throw new Error("Missing expanded details");
  }, ids);
}

const hashFor = (lang, theme, room = "") => `#${lang}${room ? `/${room}` : ""}/${theme}`;
const allText = page => page.evaluate(() => document.body.innerText);
const labels = page => page.evaluate(() => [...document.querySelectorAll("[aria-label]")].map(item => item.getAttribute("aria-label")));
const mark = page => page.evaluate(() => { window.__marker = 1; });
const noReload = async page => check(await page.evaluate(() => window.__marker === 1), "page was reloaded");
const checked = (page, name) => page.evaluate(name => [...document.querySelectorAll(`input[name="${name}"]`)].findIndex(input => input.checked), name);
const setLang = async (page, lang) => { await page.locator(`[data-focus="language-${lang}"]`).click(); await page.waitForTimeout(150); };
const flat = (object, prefix = "") => Object.entries(object).flatMap(([key, value]) => typeof value === "object" ? flat(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]]);
// A shorter English string inside a longer Slovenian word (Ordinal inside Ordinalna) is not visible English.
const showsText = (haystack, needle) => {
  const word = char => char !== undefined && /[\p{L}\p{N}]/u.test(char);
  let from = 0;
  while (from < haystack.length) {
    const at = haystack.indexOf(needle, from);
    if (at < 0) return false;
    if (!word(haystack[at - 1]) && !word(haystack[at + needle.length])) return true;
    from = at + 1;
  }
  return false;
};

// Contrast: read colors, hide the text, screenshot, sample the pixels behind each element and report the worst ratio.
const luminance = rgb => rgb.map(value => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const parseColor = value => {
  const srgb = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/i);
  if (srgb) return { rgb: [1, 2, 3].map(index => Number(srgb[index]) * 255), alpha: srgb[4] === undefined ? 1 : Number(srgb[4]) };
  const m = value.match(/[\d.]+/g).map(Number);
  return { rgb: m.slice(0, 3), alpha: m.length > 3 ? m[3] : 1 };
};

async function samplePixels(page, rects) {
  const base64 = (await page.screenshot()).toString("base64");
  return page.evaluate(async ({ base64, rects }) => {
    const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0);
    const scale = bitmap.width / innerWidth;
    return rects.map(rect => {
      const samples = [];
      for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) {
        const x = Math.round((rect.x + 2 + (rect.w - 4) * (i + 0.5) / 7) * scale);
        const y = Math.round((rect.y + 2 + (rect.h - 4) * (j + 0.5) / 3) * scale);
        if (x < 0 || y < 0 || x >= bitmap.width || y >= bitmap.height) continue;
        samples.push([...context.getImageData(x, y, 1, 1).data].slice(0, 3));
      }
      return samples;
    });
  }, { base64, rects });
}

async function contrastAudit(page, selectors, { icons = false } = {}) {
  const hide = icons ? ".header-link svg,#index svg{visibility:hidden!important}" : "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}";
  const positions = await page.evaluate(() => [0, ...[...document.querySelectorAll(".room")].map(room => room.offsetTop + room.offsetHeight / 2 - innerHeight / 2), document.documentElement.scrollHeight]);
  let worst = { margin: Infinity, ratio: Infinity, need: 4.5, what: "" };
  let count = 0;
  for (const top of positions) {
    await page.evaluate(top => window.scrollTo({ top, behavior: "instant" }), top);
    await page.waitForTimeout(950);
    const found = await page.evaluate(({ selectors, icons }) => {
      const out = [];
      for (const element of document.querySelectorAll(selectors)) {
        const rect = element.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4 || rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) continue;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.opacity === "0") continue;
        const own = [...element.childNodes].some(child => child.nodeType === 3 && child.textContent.trim());
        if (!icons && !own) continue;
        const size = parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
        let fade = 1;
        for (let node = element; node; node = node.parentElement) {
          const value = Number(getComputedStyle(node).opacity);
          if (value > 0 && value < 1) fade *= value;
        }
        const withFade = color => {
          if (!(fade > 0 && fade < 1)) return color;
          const parts = color.match(/[\d.]+/g);
          if (!parts) return color;
          const alpha = (parts.length > 3 ? Number(parts[3]) : 1) * fade;
          return `rgba(${parts.slice(0, 3).join(", ")}, ${alpha})`;
        };
        const colors = icons ? [...element.querySelectorAll("svg path,svg circle")].map(shape => shape.getAttribute("stroke") || shape.getAttribute("fill") || style.color).filter(color => color !== "none").map(color => withFade(color.toLowerCase() === "currentcolor" ? style.color : color)) : [withFade(style.color)];
        let box = rect;
        if (!icons) {
          const range = document.createRange();
          const node = [...element.childNodes].find(child => child.nodeType === 3 && child.textContent.trim());
          range.selectNodeContents(node);
          const lines = [...range.getClientRects()].filter(line => line.width > 2 && line.height > 2);
          if (lines.length) box = lines[0];
        }
        const x = Math.max(box.left, 0), y = Math.max(box.top, 0);
        if (y >= innerHeight || x >= innerWidth || box.bottom <= 0) continue;
        out.push({ rect: { x, y, w: Math.min(box.right, innerWidth) - x, h: Math.min(box.bottom, innerHeight) - y }, colors, need: icons || large ? 3 : 4.5, what: `${element.tagName.toLowerCase()}.${element.className} "${element.textContent.trim().slice(0, 24)}"`.slice(0, 70) });
      }
      return out;
    }, { selectors, icons });
    if (!found.length) continue;
    const style = await page.addStyleTag({ content: hide });
    await page.waitForTimeout(80);
    const samples = await samplePixels(page, found.map(item => item.rect));
    await style.evaluate(node => node.remove());
    found.forEach((item, index) => {
      for (const css of item.colors) {
        const color = css.startsWith("#") ? { rgb: [1, 3, 5].map(i => parseInt(css.slice(i, i + 2), 16)), alpha: 1 } : parseColor(css);
        for (const bg of samples[index]) {
          const rgb = color.rgb.map((value, i) => value * color.alpha + bg[i] * (1 - color.alpha));
          const value = ratio(rgb, bg);
          count++;
          if (value - item.need < worst.margin) worst = { margin: value - item.need, ratio: value, need: item.need, what: `${item.what} fg ${rgb.map(Math.round)} bg ${bg}` };
        }
      }
    });
  }
  return { ...worst, count };
}

const TEXT_SELECTORS = "h1,.hero-privacy,.info-toggle,.brand,.scroll-cue,.lang-code,.lang-sub,.pill-group:not(.language-toggle) button,.hook,.section-label,.setting-main,.setting-value,.setting-tag,.settings-note,.manual a,.card-title,legend,.question-title,.intro-copy,.option-label span,.note,.hint,.grid-table th,.if-badge,footer p,footer a,.info p";

const tests = [];
const test = (id, name, themes, fn) => tests.push({ id, name, themes, fn });

// ---------- Mark I ----------
test("1", "Seven rooms in order, no console errors", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  eq(await s.page.$$eval(".room", rooms => rooms.map(room => room.id)), IDS, "rooms");
  eq(s.errors, [], "console errors");
  await s.close();
});

test("2", "SL shows no English, answers survive an EN round trip", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  await s.page.locator("#single input[value='1']").check();
  await setLang(s.page, "sl");
  for (const id of IDS) await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
  const body = (await allText(s.page)) + "\n" + (await labels(s.page)).join("\n");
  const slFlat = new Map(flat(sl));
  const leaked = flat(en).filter(([key, value]) => typeof value === "string" && value.length > 3 && !/^https?:|^\[/.test(value) && !key.endsWith(".url") && slFlat.get(key) !== value && showsText(body, value)).map(([key]) => key);
  eq(leaked, [], "English strings in SL mode");
  eq(await checked(s.page, "single"), 1, "single answer after SL");
  await setLang(s.page, "en");
  eq(await checked(s.page, "single"), 1, "single answer after EN");
  await s.close();
});

test("3", "Grid answers carry between PC and Phone, labels fully visible", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme, "grid") });
    await s.page.locator('input[name="grid-0"][value="1"]').check();
    await s.page.locator('input[name="grid-2"][value="2"]').check();
    const fits = () => s.page.evaluate(() => ({ h: document.documentElement.scrollWidth <= innerWidth, cut: [...document.querySelectorAll("#grid th span, #grid label span, #grid legend")].filter(item => item.scrollWidth > item.clientWidth + 1).length }));
    const checkWording = async where => {
      if (lang !== "sl") return;
      const text = await s.page.locator("#grid").innerText();
      check(text.includes("Se niti strinjam niti ne strinjam"), `${where} missing new SL scale wording`);
      check(!text.includes("Niti se strinjam niti se ne strinjam"), `${where} still has old SL scale wording`);
    };
    eq(await fits(), { h: true, cut: 0 }, `${lang} PC fit`);
    await checkWording("PC");
    await s.page.locator("#grid .pill-group button").nth(1).click();
    await s.page.waitForTimeout(600);
    eq([await checked(s.page, "grid-0"), await checked(s.page, "grid-2")], [1, 2], `${lang} phone answers`);
    eq(await fits(), { h: true, cut: 0 }, `${lang} phone fit`);
    await checkWording("Phone");
    await s.page.locator("#grid .pill-group button").first().click();
    await s.page.waitForTimeout(600);
    eq([await checked(s.page, "grid-0"), await checked(s.page, "grid-2")], [1, 2], `${lang} back to PC answers`);
    await s.close();
  }
});

test("4", "390 px: Phone by default, one column, no horizontal scroll", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 390, h: 844 });
  check(await s.page.locator("#grid .phone-frame").count() === 1, "phone form missing");
  eq(await s.page.evaluate(() => ({ scroll: document.documentElement.scrollWidth <= innerWidth, cols: [...document.querySelectorAll(".room")].every(room => getComputedStyle(room).gridTemplateColumns.split(" ").length === 1) })), { scroll: true, cols: true }, "layout");
  await s.close();
});

test("5", "IF: Coffee preselected, each drink opens its own follow-up, aria-live", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme, "if") });
  const open1 = () => s.page.$$eval("#if .reveal-content", items => items.map(item => item.dataset.followUp));
  eq(await open1(), ["coffee"], "initial follow-up");
  check(await s.page.locator('#if [aria-live="polite"]').count() === 1, "aria-live region missing");
  await s.page.locator('#if input[name="if-driver"][value="1"]').check();
  eq(await open1(), ["tea"], "tea follow-up");
  await s.page.locator('#if input[name="if-driver"][value="3"]').check();
  eq(await open1(), [], "Something else hides the follow-up");
  await s.close();
});

test("6", "Multi ticks and Single replaces", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const boxes = s.page.locator('#multi input[type="checkbox"]');
  for (const i of [0, 1, 2]) await boxes.nth(i).check();
  await boxes.nth(1).uncheck();
  eq(await s.page.$$eval('#multi input[type="checkbox"]', items => items.map(item => item.checked)), [true, false, true, false, false, false], "multi");
  await s.page.locator('#single input[value="0"]').check();
  await s.page.locator('#single input[value="2"]').check();
  eq(await s.page.$$eval('#single input[type="radio"]', items => items.map(item => item.checked)), [false, false, true, false, false], "single");
  await s.close();
});

test("7", "Layout toggle keeps answers", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await s.page.locator('#single input[value="0"]').check();
  await s.page.locator('#multi input[value="0"]').check();
  for (const id of ["single", "multi"]) {
    await s.page.locator(`#${id} .pill-group:not(.level-toggle) button`).nth(1).click();
    check(await s.page.locator(`#${id} .options.horizontal`).count() === 1, `${id} not horizontal`);
    await s.page.locator(`#${id} .pill-group:not(.level-toggle) button`).first().click();
    check(await s.page.locator(`#${id} .options.horizontal`).count() === 0, `${id} not vertical`);
  }
  eq([await checked(s.page, "single"), await s.page.locator('#multi input[value="0"]').isChecked()], [0, true], "answers");
  await s.close();
});

test("8", "Keyboard: Tab reaches every control with a visible ring, arrows move in radio groups", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  const seen = new Set();
  const ringless = [];
  for (let i = 0; i < 200; i++) {
    await s.page.keyboard.press("Tab");
    const info = await s.page.evaluate(() => {
      const e = document.activeElement;
      const style = getComputedStyle(e);
      return { key: e.dataset.focus || e.getAttribute("aria-label") || e.id || e.textContent.trim().slice(0, 20), ring: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2, tag: e.tagName };
    });
    if (seen.has(info.key) && info.tag === "BODY") break;
    seen.add(info.key);
    if (!info.ring && info.tag !== "BODY") ringless.push(info.key);
  }
  eq(ringless, [], "focus without ring");
  for (const key of ["language-en", "language-sl", "theme", "single-layout-vertical", "grid-device-pc", "text-lines-1", "text-answer", "number-answer", "if-driver-0"]) check(seen.has(key), `Tab never reached ${key}`);
  check([...seen].filter(key => key.includes("opens in a new tab")).length >= 4 + 1, "header or manual links not reached");
  await s.page.locator('input[name="single"]').first().focus();
  await s.page.keyboard.press("ArrowDown");
  eq(await checked(s.page, "single"), 1, "arrow key in radio group");
  await s.close();
});

test("9", "Number range hint, no placeholder, and role=status message", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme, "number") });
  const input = s.page.locator("#number-answer");
  const status = s.page.locator("#number-status");
  eq(await input.getAttribute("placeholder"), null, "no placeholder");
  eq(await s.page.locator("#number-range").textContent(), "Min. 1906, max. 2012", "range hint");
  eq(await status.getAttribute("role"), "status", "status role");
  eq(await status.textContent(), "", "empty on load");
  await input.fill("1990"); eq(await status.textContent(), "", "valid 1990");
  await input.fill("1905"); eq(await status.textContent(), "Please enter a year between 1906 and 2012.", "below min");
  await input.fill("2013"); eq(await status.textContent(), "Please enter a year between 1906 and 2012.", "above max");
  await setLang(s.page, "sl");
  eq(await s.page.locator("#number-range").textContent(), "Min. 1906, maks. 2012", "SL range hint");
  eq(await s.page.locator("#number-status").textContent(), "Vpišite letnico med 1906 in 2012.", "SL error");
  await s.page.locator("#number-answer").fill("2012"); eq(await s.page.locator("#number-status").textContent(), "", "valid 2012");
  await s.close();
});

test("10", "Text size toggle keeps the text", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme, "text") });
  await s.page.locator("#text-answer").fill("a slow sunny morning");
  await s.page.locator("#text .pill-group:not(.level-toggle) button").first().click();
  eq(await s.page.$eval("#text-answer", item => [item.rows, item.value]), [1, "a slow sunny morning"], "1 line");
  await s.page.locator("#text .pill-group:not(.level-toggle) button").nth(1).click();
  eq(await s.page.$eval("#text-answer", item => [item.rows, item.value]), [3, "a slow sunny morning"], "3 lines");
  await s.close();
});

const ROWS = { intro: [2, 3], single: [3, 3], multi: [2, 3], grid: [2, 3], text: [3, 3], number: [4, 3], if: [2, 6] };
test("11", "Reduced motion, info cards, footer", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), reduced: true });
  await expandInfo(s.page);
  eq(await s.page.$$eval(".card-title", items => items.map(item => item.textContent)), IDS.map(id => en.spec[id].title), "element names on the example cards");
  eq(await s.page.$$eval(".info", cards => cards.map(card => card.firstElementChild.className)), IDS.map(() => "hook"), "info cards open with the tagline");
  for (const id of IDS) {
    const basic = await s.page.locator(`#${id} .settings li`).count();
    await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
    eq([basic, await s.page.locator(`#${id} .settings li`).count()], ROWS[id], `${id} rows`);
  }
  eq(await s.page.$$eval("footer p:first-child a", links => links.map(link => link.href)), ["https://www.1ka.si/", "https://1ka.arnes.si/index.php?lang_id=2"], "footer links");
  eq(await s.page.evaluate(() => document.getAnimations().filter(animation => animation.effect.getTiming().duration > 100).length), 0, "animations longer than 100 ms");
  await s.close();
});

// ---------- Mark II ----------
test("M1", "Hero numbers, no overflow, rail clear of text", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900], [390, 844]]) {
      const s = await open({ hash: hashFor(lang, theme), w, h });
      const r = await s.page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const h1 = rect("h1"), card = rect("#intro .specimen"), hero = rect("#hero");
        const range = document.createRange();
        range.selectNodeContents(document.querySelector("#intro .intro-copy"));
        const rail = document.querySelector("#index");
        const fixed = getComputedStyle(rail).position === "fixed";
        const overlap = fixed && [...rail.querySelectorAll("a")].some(a => { const b = a.getBoundingClientRect(); return ["h1", ".scroll-cue"].some(sel => { const t = rect(sel); return b.left < t.right && b.right > t.left && b.top < t.bottom && b.bottom > t.top; }); });
        const brands = [...document.querySelectorAll("body *")].filter(item => item.children.length === 0 && item.textContent.trim() === document.title && item.getBoundingClientRect().top < card.top).length;
        return { h1In: h1.left >= 0 && h1.right <= innerWidth, noScroll: document.documentElement.scrollWidth <= innerWidth, overlap, cardTop: card.top, cardBottom: card.bottom, heroBottom: hero.bottom, firstLineBottom: range.getClientRects()[0].bottom, brands };
      });
      const where = `${lang} ${w}x${h}`;
      check(r.h1In && r.noScroll && !r.overlap, `${where}: ${JSON.stringify(r)}`);
      eq(r.brands, 1, `${where} site name count`);
      if (w === 1440) check(r.cardBottom <= h && r.heroBottom <= 300, `${where} intro card bottom ${r.cardBottom}, hero bottom ${r.heroBottom}`);
      // +10% global font scaling in Mark V increases 390px heroBottom from ~255px to ~272-288px while keeping cardTop <= 620
      if (w === 390) check(r.cardTop <= 620 && r.firstLineBottom <= h && r.heroBottom <= 295, `${where} card top ${r.cardTop}, first line bottom ${r.firstLineBottom}, hero bottom ${r.heroBottom}`);
      await s.close();
    }
  }
});

test("M2", "Wording, no 'question types'", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme) });
    await expandInfo(s.page);
    const data = lang === "en" ? en : sl;
    eq(await s.page.locator(".scroll-cue").getAttribute("data-room"), "single", "try a question targets the first interactive example");
    const body = (await allText(s.page)) + (await labels(s.page)).join("\n");
    for (const key of ["hero", "scroll"]) check(body.includes(data.ui[key]), `${lang} missing ${key}`);
    check(data.ui.subline === undefined && await s.page.locator(".hero-subline").count() === 0, `${lang} header subline must be removed`);
    eq(await s.page.getAttribute("#index", "aria-label"), data.ui.navigation, `${lang} nav label`);
    check(!/question types|tipi vprašanj/i.test(body), `${lang} still says question types`);
    await s.close();
  }
});

test("M3", "Settings names", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  for (const id of IDS) {
    await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
    const entries = Object.values(en.spec[id].settings);
    for (const row of await s.page.locator(`#${id} .settings li`).all()) {
      const main = row.locator(".setting-main");
      const name = await main.innerText().catch(() => "");
      check(await main.count() === 1 && await row.locator(".setting-sub").count() === 0, `EN row still has an in 1KA line in ${id}`);
      check(entries.some(entry => entry.nameEn === name), `EN name ${name} in ${id}`);
    }
  }
  await setLang(s.page, "sl");
  for (const id of IDS) {
    await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
    const entries = Object.values(sl.spec[id].settings);
    for (const row of await s.page.locator(`#${id} .settings .setting-name`).all()) {
      const name = await row.innerText();
      check(entries.some(entry => entry.nameSl === name) && await row.locator(".setting-sub").count() === 0, `SL row ${name} in ${id}`);
      check(!entries.some(entry => entry.nameEn === name && entry.nameEn !== entry.nameSl), `English name in SL ${id}: ${name}`);
    }
  }
  await s.close();
});

test("M4", "Layout value follows the toggle", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const data = lang === "en" ? en : sl;
    const s = await open({ hash: hashFor(lang, theme) });
    await expandInfo(s.page);
    for (const id of ["single", "multi"]) {
      await s.page.locator(`#${id} .pill-group:not(.level-toggle) button`).nth(1).click();
      check((await s.page.locator(`#${id} .settings`).innerText()).includes(data.spec[id].settings.layout.value.horizontal), `${lang} ${id} horizontal value`);
      await s.page.locator(`#${id} .pill-group:not(.level-toggle) button`).first().click();
      check((await s.page.locator(`#${id} .settings`).innerText()).includes(data.spec[id].settings.layout.value.vertical), `${lang} ${id} vertical value`);
    }
    await s.close();
  }
});

const LINKS = {
  en: { oneka: "https://www.1ka.si/d/en", panel: "https://panel.1ka.si/en/", cdi: "https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics", websm: "https://websm.org/" },
  sl: { oneka: "https://www.1ka.si", panel: "https://panel.1ka.si/", cdi: "https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko", websm: "https://websm.org/" }
};
const LABELS = {
  en: { oneka: "1KA – OneClickSurvey", panel: "1KA Panel", cdi: "Centre for Social Informatics (CDI)", websm: "WebSM" },
  sl: { oneka: "1KA – EnKlikAnketa", panel: "1KA panel", cdi: "Center za družboslovno informatiko (CDI)", websm: "WebSM" }
};
const NEW_TAB = { en: " (opens in a new tab)", sl: " (odpre se v novem zavihku)" };
const norm = url => new URL(url).href;

test("M5", "Link cluster: URLs, labels, tooltips, focus order, no foreign requests", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await mark(s.page);
  for (const lang of ["en", "sl", "en"]) {
    if (lang !== (await s.page.evaluate(() => document.documentElement.lang))) await setLang(s.page, lang);
    const links = await s.page.$$eval(".header-link", items => items.map(item => ({ href: item.href, label: item.getAttribute("aria-label"), tip: item.querySelector(".tip").textContent, target: item.target, rel: item.rel, glyph: item.querySelector(".glyph")?.textContent.replace(/\s+/g, ""), img: !!item.querySelector("img") })));
    eq(links.map(item => item.href), Object.values(LINKS[lang]).map(norm), `${lang} hrefs`);
    eq(links.map(item => item.label), Object.values(LABELS[lang]).map(label => label + NEW_TAB[lang]), `${lang} labels`);
    eq(links.map(item => item.glyph), lang === "sl" ? ["1KAANKETE", "1KAPANEL", "CDIRAZISKAVE", "WebSMKNJIGA"] : ["1KASURVEYS", "1KAPANEL", "CDIRESEARCH", "WebSMBOOK"], `${lang} glyphs`);
    check(links.every(item => item.tip === item.label && item.target === "_blank" && /noopener/.test(item.rel) && item.glyph && !item.img), `${lang} link attributes`);
  }
  await noReload(s.page);
  await s.page.locator(".header-link").nth(2).hover();
  await s.page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".header-link:nth-child(3) .tip")).opacity) >= 0.99, null, { timeout: 1500 });
  check(Number(await s.page.$eval(".header-link:nth-child(3) .tip", tip => getComputedStyle(tip).opacity)) >= 0.99, "tooltip on hover");
  await s.page.mouse.move(5, 300);
  await s.page.goto(`${BASE}/${hashFor("en", theme)}`);
  await s.page.reload();
  await s.page.waitForSelector(".specimen");
  for (let i = 0; i < 12 && !(await s.page.evaluate(() => document.activeElement.matches(".header-link:nth-child(3)"))); i++) await s.page.keyboard.press("Tab");
  check(await s.page.evaluate(() => document.activeElement.matches(".header-link:nth-child(3)")), "Tab did not reach the links");
  await s.page.waitForFunction(() => Number(getComputedStyle(document.querySelector(".header-link:nth-child(3) .tip")).opacity) >= 0.99, null, { timeout: 1500 });
  check(Number(await s.page.$eval(".header-link:nth-child(3) .tip", tip => getComputedStyle(tip).opacity)) >= 0.99, "tooltip on keyboard focus");
  const foreign = s.requests.filter(request => /^https?:/.test(request.url) && new URL(request.url).host !== new URL(BASE).host);
  eq(foreign, [], "foreign requests");
  eq(s.requests.filter(request => /\.(svg|ico|png|jpe?g|gif|webp)(\?|$)/.test(request.url)), [], "icon files requested");
  await s.page.reload();
  await s.page.waitForSelector(".specimen");
  const tabs = [];
  for (let i = 0; i < 9; i++) { await s.page.keyboard.press("Tab"); tabs.push(await s.page.evaluate(() => document.activeElement.dataset.focus || document.activeElement.className.split(" ").at(-1))); }
  const at = prefix => tabs.findIndex(item => item.startsWith(prefix));
  check(at("language") >= 0 && at("theme") > at("language") && at("link-") > at("theme"), `Tab order language, theme, links: ${tabs}`);
  await s.close();
});

test("M6", "Footer lines and links", THEMES, async theme => {
  const expected = {
    en: ["Unofficial beta demo, provided as is, without guarantees. For real surveys, use 1KA or 1KA Arnes.", "Elements as implemented in 1KA, developed at the University of Ljubljana, Faculty of Social Sciences, Centre for Social Informatics."],
    sl: ["Neuradna beta različica, na voljo takšna, kot je, brez jamstev. Za prave ankete uporabite 1KA ali 1KA Arnes.", "Elementi, kot so izvedeni v orodju 1KA, razvitem na Univerzi v Ljubljani, Fakulteti za družbene vede, Centru za družboslovno informatiko."]
  };
  const hrefs = {
    en: [["https://www.1ka.si", "https://1ka.arnes.si/index.php?lang_id=2"], ["https://www.1ka.si", "https://www.uni-lj.si/en", "https://www.fdv.uni-lj.si/en", LINKS.en.cdi]],
    sl: [["https://www.1ka.si", "https://1ka.arnes.si"], ["https://www.1ka.si", "https://www.uni-lj.si/", "https://www.fdv.uni-lj.si/", LINKS.sl.cdi]]
  };
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme) });
    eq(await s.page.$$eval("footer p:nth-child(-n+2)", items => items.map(item => item.textContent)), expected[lang], `${lang} footer text`);
    eq(await s.page.$$eval("footer p:nth-child(-n+2)", items => items.map(item => [...item.querySelectorAll("a")].map(link => link.href))), hrefs[lang].map(list => list.map(norm)), `${lang} footer hrefs`);
    for (const line of [en.ui.disclaimer, en.ui.credit, sl.ui.disclaimer, sl.ui.credit]) check(readme.includes(line), `README lacks ${line.slice(0, 30)}`);
    await s.close();
  }
  check(!/question types|tipi vprašanj/i.test(readme), "README says question types");
});

test("M7", "Default tags", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  const tags = () => s.page.$$eval(".setting-tag", items => items.map(item => item.textContent));
  eq(await tags(), ["default", "default"], "Basic tags with single vertical (single layout, grid header; intro Default omitted)");
  await s.page.locator("#single .pill-group:not(.level-toggle) button").nth(1).click();
  eq((await tags()).length, 1, "Basic tags with single horizontal");
  await s.page.locator("#single .pill-group:not(.level-toggle) button").first().click();
  for (const id of IDS) await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
  eq(await tags(), [], "Advanced tags omitted when value text is Default");
  await setLang(s.page, "sl");
  eq(await tags(), [], "SL Advanced tags omitted when value text is Privzeto");
  for (const id of IDS) await s.page.locator(`#${id} .level-toggle button`).first().click();
  eq(await tags(), ["privzeto", "privzeto"], "SL Basic tag text");
  check(specimens.every(item => item.settings.every(setting => typeof setting.isDefault === "boolean")), "isDefault missing");
  eq(specimens.flatMap(item => item.settings.filter(setting => setting.isDefault).map(setting => `${item.id}.${setting.key}`)), ["intro.line", "single.layout", "grid.repeatHeader", "grid.adaptPc", "grid.adaptMobile"], "isDefault rows");
  await s.close();
});

test("M8", "Settings level toggle: two separate lists", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  const names = id => s.page.$$eval(`#${id} .settings .setting-main`, items => items.map(item => item.textContent));
  for (const id of IDS) {
    const basic = await names(id);
    eq(basic.length, ROWS[id][0], `${id} basic rows`);
    await s.page.locator(`#${id} .level-toggle button`).nth(1).focus();
    await s.page.keyboard.press("Enter");
    const second = await names(id);
    eq(second.length, ROWS[id][1], `${id} second-tab rows`);
    eq(second.filter(name => basic.includes(name)), [], `${id}: the second tab must not repeat Basic rows`);
  }
  eq(await s.page.locator("#if .settings-note").count(), 0, "the old IF note is gone");
  await s.page.locator("#grid .pill-group:not(.level-toggle) button").nth(1).click();
  await setLang(s.page, "sl");
  await s.page.locator(".theme-toggle").click();
  await s.page.waitForTimeout(300);
  for (const id of IDS) check(await s.page.locator(`#${id} .level-toggle button`).nth(1).getAttribute("aria-pressed") === "true", `${id} level lost`);
  await s.close();
});

test("M9", "Element icons", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme) });
    const data = lang === "en" ? en : sl;
    const icons = await s.page.$$eval("#index a", items => items.map(item => ({ label: item.getAttribute("aria-label"), tip: item.querySelector(".tip").textContent, svg: !!item.querySelector("svg"), size: [item.offsetWidth, item.offsetHeight] })));
    eq(icons.map(item => item.label), IDS.map(id => data.spec[id].title), `${lang} labels`);
    check(icons.every(item => item.tip === item.label && item.svg && item.size[0] >= 44 && item.size[1] >= 44), `${lang} icon details`);
    eq(await s.page.locator("img").count(), 0, "img elements");
    await s.page.locator("#index a").nth(3).click();
    await s.page.waitForTimeout(2200);
    eq(await s.page.evaluate(() => location.hash), `#${lang}/grid/${theme}`.replace(/\/omega$/, ""), "hash after click");
    eq(await s.page.$eval("#index a[aria-current]", item => item.dataset.room), "grid", "aria-current");
    await s.close();
  }
});

// ---------- Omega ----------
test("O1", "Switch and deep links; Omega is the default", ["-"], async () => {
  const s = await open({ hash: "" });
  eq(await s.page.evaluate(() => document.documentElement.dataset.theme), "omega", "default theme");
  await mark(s.page);
  await s.page.locator('#single input[value="2"]').check();
  await s.page.locator(".theme-toggle").click();
  await s.page.waitForFunction(() => !document.documentElement.dataset.theme, null, { timeout: 2000 });
  eq(await s.page.evaluate(() => document.documentElement.dataset.theme ?? "midnight"), "midnight", "after click");
  eq(await checked(s.page, "single"), 2, "answer kept");
  await noReload(s.page);
  await setLang(s.page, "sl");
  eq(await s.page.evaluate(() => location.hash), "#sl/midnight", "hash after language switch in Midnight");
  await s.page.locator(".theme-toggle").click();
  await s.page.waitForFunction(() => document.documentElement.dataset.theme === "omega", null, { timeout: 2000 });
  eq(await s.page.evaluate(() => [document.documentElement.dataset.theme, location.hash]), ["omega", "#sl"], "back to Omega");
  await s.close();
  for (const [hash, theme, lang, room] of [["#sl/midnight", "midnight", "sl", ""], ["#sl/omega", "omega", "sl", ""], ["#en/grid/omega", "omega", "en", "grid"], ["#sl/grid", "omega", "sl", "grid"], ["#en/grid/midnight", "midnight", "en", "grid"], ["#sl", "omega", "sl", ""]]) {
    const t = await open({ hash });
    await t.page.waitForTimeout(1800);
    const r = await t.page.evaluate(() => ({ theme: document.documentElement.dataset.theme ?? "midnight", lang: document.documentElement.lang, top: Math.round(document.querySelector("#grid").getBoundingClientRect().top) }));
    eq([r.theme, r.lang], [theme, lang], `deep link ${hash}`);
    if (room) check(Math.abs(r.top) < 60, `${hash} not scrolled to the room (${r.top})`);
    await t.close();
  }
});

test("O2", "Glass anatomy", ["omega"], async () => {
  const s = await open({ hash: "#en/single/omega" });
  const r = await s.page.evaluate(() => {
    const parseAlpha = bg => {
      const srgb = bg.match(/color\(srgb\s+[\d.]+\s+[\d.]+\s+[\d.]+(?:\s*\/\s*([\d.]+))?\)/i);
      if (srgb) return srgb[1] === undefined ? 1 : Number(srgb[1]);
      const nums = bg.match(/[\d.]+/g)?.map(Number) || [];
      return nums.length > 3 ? nums[3] : 1;
    };
    const pane = selector => {
      const element = document.querySelector(selector);
      const style = getComputedStyle(element);
      return {
        blur: parseFloat((style.backdropFilter.match(/blur\(([\d.]+)px/) || [])[1]),
        before: getComputedStyle(element, "::before").content !== "none",
        after: getComputedStyle(element, "::after").content !== "none",
        glow: style.boxShadow.includes("inset"),
        boxShadow: style.boxShadow,
        borderWidth: style.borderTopWidth,
        borderRadius: style.borderTopLeftRadius,
        backgroundImage: style.backgroundImage,
        fillAlpha: parseAlpha(style.backgroundColor)
      };
    };
    return { header: pane("header"), specimen: pane(".room[data-current] .specimen"), info: pane(".room[data-current] .info"), layers: [".o-void", ".o-nebula", ".o-aurora", "canvas.o-stars", ".o-vig"].map(selector => !!document.querySelector(`.o-bg ${selector}`)) };
  });
  for (const key of ["header", "specimen"]) check(r[key].blur >= 20 && r[key].blur <= 28 && r[key].before && r[key].after && r[key].glow, `${key}: ${JSON.stringify(r[key])}`);
  check(r.info.blur >= 4 && r.info.blur <= 6 && !r.info.before && !r.info.after && r.info.boxShadow === "none" && r.info.borderWidth === "1px" && r.info.borderRadius === r.specimen.borderRadius && r.info.backgroundImage === "none" && r.info.fillAlpha > 0 && r.info.fillAlpha <= 0.05, `info: ${JSON.stringify(r.info)}`);
  eq(r.layers, [true, true, true, true, true], "backdrop layers");
  await s.close();
});

test("O3", "Contrast of text on the real page background", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  const result = await contrastAudit(s.page, TEXT_SELECTORS);
  console.log(`      O3 ${theme}: lowest ${result.ratio.toFixed(2)}:1 (needs ${result.need}) on ${result.what}, ${result.count} samples`);
  check(result.ratio >= result.need, `lowest ${result.ratio.toFixed(2)} < ${result.need} on ${result.what}`);
  await s.close();
});

test("O4", "Reduced motion", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), reduced: true });
  await s.page.waitForTimeout(1200);
  const r = await s.page.evaluate(() => {
    const long = value => value.split(",").some(item => parseFloat(item) * (item.trim().endsWith("ms") ? 1 : 1000) > 100);
    const bad = [];
    for (const element of document.querySelectorAll("*")) for (const pseudo of [null, "::before", "::after"]) {
      const style = getComputedStyle(element, pseudo);
      if (style.animationName !== "none" && long(style.animationDuration)) bad.push(element.className);
      if (long(style.transitionDuration)) bad.push(element.className);
    }
    return { bad: [...new Set(bad)], running: document.getAnimations().filter(animation => animation.effect.getTiming().duration > 100).length, omega: window.omega ? { running: window.omega.running, draws: window.omega.draws } : null };
  });
  eq(r.bad, [], "long animation/transition");
  eq(r.running, 0, "running long animations");
  if (theme === "omega") check(r.omega.running === false && r.omega.draws >= 1 && r.omega.draws <= 3, `canvas ${JSON.stringify(r.omega)}`);
  await s.close();
});

test("O5", "Backdrop-filter budget, canvas pause, Midnight runs no Omega", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const counts = [];
  for (const fraction of [0, 0.2, 0.45, 0.7, 1]) {
    await s.page.evaluate(fraction => window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * fraction, behavior: "instant" }), fraction);
    await s.page.waitForTimeout(300);
    counts.push(await s.page.evaluate(() => [...document.querySelectorAll("body *")].filter(element => { const style = getComputedStyle(element); const rect = element.getBoundingClientRect(); return style.backdropFilter !== "none" && rect.bottom > 0 && rect.top < innerHeight && rect.width > 0; }).length));
  }
  check(counts.every(count => count <= 4), `backdrop elements ${counts}`);
  if (theme === "omega") {
    check(await s.page.evaluate(() => window.omega.running), "canvas not running");
    await s.page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
    const hidden = await s.page.evaluate(() => ({ running: window.omega.running, pauses: window.omega.pauses }));
    eq([hidden.running, hidden.pauses >= 1], [false, true], "hidden pauses canvas");
    await s.page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
    check(await s.page.evaluate(() => window.omega.running), "canvas did not resume");
  } else {
    eq(await s.page.evaluate(() => [!!window.omega, document.querySelectorAll("canvas, .o-bg").length]), [false, 0], "Omega work in Midnight");
    check(!s.requests.some(request => request.url.endsWith("omega.js")), "omega.js requested in Midnight");
  }
  console.log(`      O5 ${theme}: backdrop elements per scroll position ${counts}`);
  await s.close();
});

test("O6", "Backdrop-filter forced off stays readable; Tab reaches every icon", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  await s.page.addStyleTag({ content: "*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}" });
  const result = await contrastAudit(s.page, TEXT_SELECTORS);
  console.log(`      O6 ${theme}: lowest ${result.ratio.toFixed(2)}:1 without backdrop-filter`);
  check(result.ratio >= result.need, `lowest ${result.ratio.toFixed(2)} on ${result.what}`);
  await s.page.evaluate(() => window.scrollTo(0, 0));
  const seen = new Set();
  for (let i = 0; i < 80; i++) { await s.page.keyboard.press("Tab"); seen.add(await s.page.evaluate(() => document.activeElement.getAttribute("aria-label") || "")); }
  for (const id of IDS) check(seen.has(en.spec[id].title), `rail icon ${id} unreachable`);
  await s.close();
});

test("O7", "Midnight parity: specimen cards match the previous Midnight version except approved copy and visual changes", ["midnight"], async () => {
  if (!BASELINE) throw Object.assign(new Error("BASELINE_URL not set"), { notRun: true });
  const diffs = [];
  const signature = id => {
    const props = ["color", "backgroundColor", "fontFamily", "fontSize", "fontWeight", "lineHeight", "padding", "margin", "border", "borderRadius", "boxShadow", "display", "gridTemplateColumns", "flexDirection", "gap", "textTransform", "letterSpacing"];
    const card = document.querySelector(`#${id} .specimen`);
    const narrow = innerWidth <= 480;
    const skip = new Set();
    if (narrow) for (const row of card.querySelectorAll(".option-row:has(.other-input)")) {
      skip.add(row);
      for (const child of row.querySelectorAll("*")) skip.add(child);
    }
    return [card, ...card.querySelectorAll("*")].filter(element => !skip.has(element)).map(element => {
      // The card number is now the element title. Its box, the top row's height and margin, and the toggle's auto margin (now taken up by the title) are the intended difference.
      if (element.matches(".card-title, .card-number")) return "card-title-slot";
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const topRow = element.matches(".card-top, .card-top > .pill-group");
      const stem = element.matches("legend, .question-title, .intro-copy");
      const wrapsHeight = element.matches(".card-top, .specimen, legend, .question-title, .intro-copy, fieldset, .note, .options, .option-row, .option-label, .grid-view, .grid-table, thead, tbody, tr, th, td, .phone-frame, .phone-item") || (element.tagName === "DIV" && !!element.querySelector(":scope > .grid-view")) || (!narrow && element.matches(".grid-table span, .option-label span")) || (narrow && element.querySelector(".other-input"));
      // Desktop cards widened ~10%, stems enlarged ~10%, and cards gained an accent shadow/glow; compare all untouched properties and mobile widths strictly.
      const width = !narrow ? "*" : Math.round(rect.width);
      const height = wrapsHeight ? "*" : Math.round(rect.height);
      const values = props.map(prop => {
        if (topRow && prop === "margin") return "*";
        if (element === card && prop === "boxShadow") return "*";
        if (stem && (prop === "fontSize" || prop === "lineHeight" || (element.matches(".intro-copy") && prop === "margin"))) return "*";
        return style[prop];
      });
      // The intro stem and the Slovenian neutral scale option changed wording; treat the previous wording as the same slot.
      const text = element.children.length ? "" : element.textContent
        .replace("There are no right answers,", "There are no wrong answers,")
        .replace("Pravilnih odgovorov ni,", "Napačnih odgovorov ni,")
        .replace("Niti se strinjam niti se ne strinjam", "Se niti strinjam niti ne strinjam");
      return [element.tagName, element.className, text, width, height, ...values].join("|");
    });
  };
  for (const lang of ["en", "sl"]) for (const [w, h] of [[1440, 900], [390, 844]]) {
    const sigs = [];
    for (const base of [BASELINE, BASE]) {
      const s = await open({ hash: `#${lang}/midnight`, w, h, base, reduced: true });
      // Measure the old final drink option with the new wording so its mobile width stays comparable.
      if (base === BASELINE) {
        const lastDrink = s.page.locator("#single .option-label span").last();
        const oldLabel = lang === "en" ? "None of the above" : "Nič od navedenega";
        const newLabel = (lang === "en" ? en : sl).spec.single.options.at(-1);
        if (await lastDrink.textContent() === oldLabel) await lastDrink.evaluate((label, text) => { label.textContent = text; }, newLabel);
      }
      const row = {};
      for (const id of ["intro", "single", "multi", "grid", "text", "number"]) row[id] = await s.page.evaluate(signature, id);
      sigs.push(row);
      await s.close();
    }
    for (const id of Object.keys(sigs[0])) {
      const [old, now] = [sigs[0][id], sigs[1][id]];
      const at = old.findIndex((line, index) => line !== now[index]);
      if (old.length !== now.length || at >= 0) diffs.push(`${lang} ${w} ${id}: ${at >= 0 ? `old ${old[at].slice(0, 120)} / new ${(now[at] || "").slice(0, 120)}` : "element count"}`);
    }
  }
  eq(diffs, [], "specimen cards that differ from main");
});

test("O8", "Hard rules in the repository", ["repo"], async () => {
  const files = [];
  const walk = directory => { for (const name of readdirSync(directory)) { if ([".git", "docs", "fonts", "node_modules"].includes(name)) continue; const path = join(directory, name); if (statSync(path).isDirectory()) walk(path); else files.push(path); } };
  walk(ROOT);
  const own = files.filter(file => /\.(js|html|css)$/.test(file) && !file.includes("/tests/"));
  const forbidden = /innerHTML|\beval\(|new Function|localStorage|sessionStorage|document\.cookie|outerHTML|insertAdjacentHTML/;
  eq(own.filter(file => forbidden.test(readFileSync(file, "utf8"))).map(file => relative(ROOT, file)), [], "forbidden APIs");
  eq(own.filter(file => /(src=|@import|url\()\s*["']?https?:|fetch\(\s*["']https?:/.test(readFileSync(file, "utf8"))).map(file => relative(ROOT, file)), [], "external resources");
  eq(files.filter(file => /\.(png|jpe?g|gif|webp|svg|ico)$|logo|screenshot/i.test(file)).map(file => relative(ROOT, file)), [], "image or logo files");
});

// ---------- Mark III additions ----------
test("N1", "Omega polish: 12 px grid padding, intro card above the fold, Midnight unchanged", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    for (const [w, h] of [[1280, 800], [1440, 900], [390, 844]]) {
      const s = await open({ hash: hashFor(lang, theme), w, h });
      if (w === 390) await s.page.locator("#grid .pill-group:not(.level-toggle) button").first().click();
      const r = await s.page.evaluate(() => {
        const card = document.querySelector("#intro .specimen").getBoundingClientRect();
        const cells = [...document.querySelectorAll("#grid .grid-table thead th, #grid .grid-table tbody th")];
        return { top: card.top, bottom: card.bottom, left: Math.min(...cells.map(cell => parseFloat(getComputedStyle(cell).paddingLeft))), right: Math.min(...cells.map(cell => parseFloat(getComputedStyle(cell).paddingRight))), cut: [...document.querySelectorAll("#grid th span, #grid th")].filter(item => item.scrollWidth > item.clientWidth + 1).length, scroll: document.documentElement.scrollWidth <= innerWidth };
      });
      if (theme === "omega") check(r.left >= 12 && r.right >= 12 && r.cut === 0 && r.scroll, `${lang} ${w}: padding ${r.left}/${r.right}, cut ${r.cut}, scroll ${r.scroll}`);
      else check(r.left < 12, `Midnight padding changed at ${w}: ${r.left}`);
      if (w >= 1280) check(r.bottom <= h && r.top >= 0, `${lang} ${w}x${h} card ${r.top}-${r.bottom}`);
      if (w === 390) check(r.top <= 620 && r.scroll, `${lang} 390 card top ${r.top}`);
      await s.close();
    }
  }
});

test("N2", "Manual links: question types everywhere except the IF card, which uses conditions", THEMES, async theme => {
  const types = { sl: "https://www.1ka.si/d/pomoc/prirocniki/tipi-vprasanj", en: "https://www.oneclicksurvey.com/d/help/manuals/question-types" };
  const conditions = { sl: "https://www.1ka.si/d/pomoc/vodic-za-uporabnike/urejanje/vprasalnik/pogoji", en: "https://www.oneclicksurvey.com/d/help/user-guide/edit/questionnaire/conditions" };
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  await mark(s.page);
  for (const lang of ["en", "sl", "en"]) {
    if (lang !== (await s.page.evaluate(() => document.documentElement.lang))) await setLang(s.page, lang);
    const data = lang === "en" ? en : sl;
    eq(data.ui.manual.url, types[lang], `${lang} question-types url`);
    eq(data.ui.manual.conditions, conditions[lang], `${lang} conditions url`);
    const links = await s.page.$$eval(".manual a", items => items.map(item => ({ href: item.href, target: item.target, rel: item.rel, label: item.getAttribute("aria-label"), text: item.textContent, room: item.closest(".room")?.id || "footer", inInfo: !!item.closest(".info"), inFooter: !!item.closest("footer"), last: item.closest(".info") ? item.closest(".info-details")?.lastElementChild === item.parentElement : true, size: parseFloat(getComputedStyle(item).fontSize) })));
    eq(links.map(item => item.room), [...IDS, "footer"], `${lang} order`);
    eq([links.filter(item => item.inInfo).length, links.filter(item => item.inFooter).length], [7, 1], `${lang} placement`);
    const wrong = links.filter(item => item.href !== norm(item.room === "if" ? conditions[lang] : types[lang]) || item.target !== "_blank" || !/noopener/.test(item.rel) || item.text !== data.ui.manual.label || item.label !== data.ui.manual.label + NEW_TAB[lang] || !item.last || Math.abs(item.size - (item.inFooter ? 16.94 : 15.4)) > 0.5);
    eq(wrong, [], `${lang} link details`);
    eq(links.filter(item => item.href === norm(conditions[lang])).map(item => item.room), ["if"], `${lang} only the IF card uses conditions`);
    check(!/question types|tipi vprašanj/i.test(links.map(item => item.text).join()), "manual text says question types");
  }
  await noReload(s.page);
  await s.close();
});

test("N3", "IF room: Coffee preselected (multi), one follow-up per listed drink, final two options hide all", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const data = (lang === "en" ? en : sl).spec.if;
    const s = await open({ hash: hashFor(lang, theme, "if") });
    const visible = () => s.page.$$eval("#if .reveal-content", items => items.map(item => ({ key: item.dataset.followUp, badge: item.querySelector(".if-badge").textContent, stem: item.querySelector("legend").textContent, note: item.querySelector(".note")?.textContent ?? null, kind: item.querySelector("input")?.type ?? null, options: [...item.querySelectorAll(".option-label span")].map(span => span.textContent), other: item.querySelectorAll(".other-input").length })));
    const drink = index => s.page.locator(`#if input[name="if-driver"][value="${index}"]`);
    eq(await s.page.$$eval('#if input[name="if-driver"] ~ span', items => items.map(item => item.textContent)), data.options, `${lang} drink options`);
    eq(await drink(0).isChecked(), true, "Coffee preselected on a fresh load");
    const fresh = await visible();
    eq(fresh.map(item => item.key), ["coffee"], "fresh load follow-ups");
    check(await s.page.locator("#if .reveal-content").isVisible(), "Coffee follow-up not visible");
    eq(fresh[0], { key: "coffee", badge: "IF (1) Q1 = [1]", stem: data.revealed.coffee.stem, note: data.revealed.coffee.note, kind: "checkbox", options: data.revealed.coffee.options, other: 1 }, "coffee content");
    await s.page.locator('input[name="if-follow-coffee"]').nth(0).check();
    await s.page.locator("#if .other-input").fill("oat milk");
    for (const [index, key, badge, kind] of [[1, "tea", "IF (2) Q1 = [2]", "radio"], [2, "water", "IF (3) Q1 = [3]", "radio"], [0, "coffee", "IF (1) Q1 = [1]", "checkbox"]]) {
      await drink(index).check();
      eq(await visible(), [{ key, badge, stem: data.revealed[key].stem, note: data.revealed[key].note ?? null, kind, options: data.revealed[key].options, other: 1 }], `${lang} ${key} follow-up`);
    }
    eq([await s.page.locator('input[name="if-follow-coffee"]').nth(0).isChecked(), await s.page.locator('input[name="if-follow-coffee"]').nth(2).isChecked(), await s.page.locator("#if .other-input").inputValue()], [true, true, "oat milk"], "coffee multi answers kept");
    for (const index of [3, 4]) { await drink(index).check(); eq(await visible(), [], `${lang} option ${index + 1} must hide every follow-up`); }
    await drink(1).check();
    await s.page.locator('input[name="if-follow-tea"]').nth(4).check();
    await s.page.locator("#if .other-input").fill("rooibos");
    await drink(2).check();
    await s.page.locator('input[name="if-follow-water"]').nth(0).check();
    await drink(1).check();
    eq([await checked(s.page, "if-follow-tea"), await s.page.locator("#if .other-input").inputValue()], [4, "rooibos"], "tea answer kept");
    await setLang(s.page, lang === "en" ? "sl" : "en");
    eq([await checked(s.page, "if-follow-tea"), await s.page.locator("#if .other-input").inputValue()], [4, "rooibos"], "tea answer kept after language switch");
    await s.close();
  }
  const exact = {
    en: {
      coffee: ["What do you add to your coffee?", "Several answers possible", ["Milk", "Sugar", "Other (please specify)", "None of the above"]],
      tea: ["What kind of tea do you usually drink?", ["Black tea", "Green tea", "Herbal tea", "Fruit tea", "Other (please specify)"]],
      water: ["What kind of water do you usually drink?", ["Still", "Sparkling", "Other (please specify)"]],
      none: "I don’t drink anything"
    },
    sl: {
      coffee: ["Kaj dodate kavi?", "Možnih je več odgovorov", ["Mleko", "Sladkor", "Drugo (dopišite)", "Nič od navedenega"]],
      tea: ["Kakšen čaj običajno pijete?", ["Črni čaj", "Zeleni čaj", "Zeliščni čaj", "Sadni čaj", "Drugo (dopišite)"]],
      water: ["Kakšno vodo običajno pijete?", ["Negazirano", "Gazirano", "Drugo (dopišite)"]],
      none: "Ničesar ne spijem"
    }
  };
  for (const lang of ["en", "sl"]) {
    const data = (lang === "en" ? en : sl).spec.if;
    eq([data.revealed.coffee.stem, data.revealed.coffee.note, data.revealed.coffee.options], exact[lang].coffee, `${lang} coffee strings`);
    eq([data.revealed.tea.stem, data.revealed.tea.options], exact[lang].tea, `${lang} tea strings`);
    eq([data.revealed.water.stem, data.revealed.water.options], exact[lang].water, `${lang} water strings`);
    eq(data.options.at(-1), exact[lang].none, `${lang} last option`);
  }
});

test("XA1", "Basic condition follows the drink, including branches without follow-ups", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme, "if"), reduced: true });
  await expandInfo(s.page);
  const condition = s.page.locator("#if .settings .setting-value").first();
  const drink = s.page.locator('#if input[name="if-driver"]');
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, lang);
    const names = lang === "en" ? ["Coffee", "Tea", "Water"] : ["Kavo", "Čaj", "Vodo"];
    const none = lang === "en" ? "No follow-up" : "Brez dodatnega vprašanja";
    for (const i of [1, 2, 3, 4, 0]) {
      await drink.nth(i).check();
      const expected = names[i] ? `Q1 = [${i + 1}] (${names[i]})` : none;
      eq(await condition.textContent(), expected, `${lang} condition for answer ${i + 1}`);
      eq(await s.page.locator("#if .reveal-content").count(), names[i] ? 1 : 0, `${lang} follow-up for answer ${i + 1}`);
    }
  }
  await s.close();
});

test("N4", "WebSM icon", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    const link = s.page.locator(".header-link").nth(3);
    eq(await link.getAttribute("href"), "https://websm.org/", `${lang} href`);
    const label = lang === "en" ? "WebSM (opens in a new tab)" : "WebSM (odpre se v novem zavihku)";
    eq([await link.getAttribute("aria-label"), await link.locator(".tip").textContent(), await link.getAttribute("target")], [label, label, "_blank"], `${lang} label`);
    const box = await link.boundingBox();
    eq((await link.locator(".glyph").textContent()).replace(/\s+/g, ""), lang === "sl" ? "WebSMKNJIGA" : "WebSMBOOK", `${lang} glyph`);
    check(await link.locator("img").count() === 0 && box.width >= 44 && box.height >= 44, "glyph or target size");
  }
  eq(await s.page.locator(".header-link").count(), 4, "link count");
  await s.close();
});

test("N5", "Omega grain: made in code, DPR-sharp, no extra backdrop layers", THEMES, async theme => {
  for (const dsf of [1, 2]) {
    const s = await open({ hash: hashFor("en", theme), dsf });
    if (theme === "omega") await s.page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue("--o-grain"), null, { timeout: 5000 });
    const r = await s.page.evaluate(async () => {
      const grain = getComputedStyle(document.documentElement).getPropertyValue("--o-grain").trim();
      const pane = getComputedStyle(document.querySelector(".specimen"));
      let natural = null;
      const url = grain.match(/url\("?([^")]+)/)?.[1];
      if (url) { const image = new Image(); image.src = url; await image.decode(); natural = image.naturalWidth; }
      return { grain: !!grain, natural, size: grain.match(/\/([\d.]+)px/)?.[1], paneLayer: pane.backgroundImage.includes("blob:") };
    });
    if (theme === "omega") {
      check(r.grain && r.paneLayer, `grain missing ${JSON.stringify(r)}`);
      eq([r.natural, Number(r.size)], [128 * dsf, 128], `tile pixels vs CSS size at DPR ${dsf}`);
    } else check(!r.grain && !r.paneLayer, "grain present in Midnight");
    await s.close();
  }
});

test("N6", "Language buttons: flag backgrounds, US/SI labels, readable, active marked", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const info = await s.page.evaluate(() => [...document.querySelectorAll(".language-toggle button")].map(button => {
    const flag = button.querySelector("svg.flag");
    const rects = [...flag.querySelectorAll("rect")].map(rect => rect.getAttribute("fill"));
    const paths = [...flag.querySelectorAll("path")].map(path => path.getAttribute("fill"));
    const bands = [...flag.querySelectorAll(":scope > path")].map(path => path.getAttribute("fill"));
    const coatGroup = flag.querySelector("g");
    const uses = coatGroup ? [...coatGroup.querySelectorAll("use")].map(use => use.getAttribute("xlink:href") || use.getAttribute("href")) : [];
    const coatPaths = coatGroup ? [...coatGroup.querySelectorAll("path")].map(path => ({ id: path.id || null, fill: path.getAttribute("fill") })) : [];
    const btnBox = button.getBoundingClientRect();
    const flagBox = flag.getBoundingClientRect();
    const faceBox = button.querySelector(".lang-face").getBoundingClientRect();
    const glass = getComputedStyle(button, "::before");
    const canton = flag.querySelector('rect[fill="#002147"]')?.getBoundingClientRect() || null;
    const stripes = [...flag.querySelectorAll('rect[fill="#BB133E"]')].map(rect => rect.getBoundingClientRect());
    const coatBox = coatGroup?.getBoundingClientRect() || null;
    return {
      name: button.querySelector(".lang-code").textContent,
      sub: button.querySelector(".lang-sub").textContent,
      subHidden: button.querySelector(".lang-sub").getAttribute("aria-hidden"),
      flag: flag.getAttribute("shape-rendering"),
      viewBox: flag.getAttribute("viewBox"),
      rootFill: flag.getAttribute("fill"),
      radius: getComputedStyle(button).borderRadius,
      fills: rects,
      bands,
      uses,
      coatPaths,
      stars: paths.filter(fill => fill === "#FFFFFF").length,
      below: button.querySelector(".lang-sub").getBoundingClientRect().top >= button.querySelector(".lang-code").getBoundingClientRect().bottom - 1,
      text: button.textContent,
      kids: [...button.children].map(child => child.className.baseVal || child.className),
      btnBox: { left: btnBox.left, right: btnBox.right, top: btnBox.top, bottom: btnBox.bottom, width: btnBox.width, height: btnBox.height },
      flagBox: { width: flagBox.width, height: flagBox.height },
      faceLeft: faceBox.left,
      glass: { blur: glass.backdropFilter, shadow: glass.boxShadow, bg: glass.backgroundImage },
      canton: canton ? { left: canton.left, top: canton.top, width: canton.width } : null,
      stripesRight: stripes.map(rect => rect.right),
      coat: coatBox ? { left: coatBox.left, right: coatBox.right, top: coatBox.top, bottom: coatBox.bottom } : null
    };
  }));
  eq(info.map(item => [item.name, item.sub, item.subHidden, item.below]), [["EN", "US", "true", true], ["SL", "SI", "true", true]], "button structure");
  eq(info.map(item => item.kids), [["flag flag-en", "lang-face"], ["flag flag-sl", "lang-face"]], "identical structure");
  eq(info.map(item => item.flag), ["geometricPrecision", "geometricPrecision"], "crisp vectors");
  for (const item of info) {
    check(Math.abs(item.btnBox.width - 64) <= 0.5 && Math.abs(item.btnBox.height - 44) <= 0.5 && item.radius === "8px", `button size/radius ${JSON.stringify({ w: item.btnBox.width, h: item.btnBox.height, r: item.radius })}`);
    check(Math.abs(item.flagBox.width - item.btnBox.width) <= 1 && Math.abs(item.flagBox.height - item.btnBox.height) <= 1, `flag fits button ${JSON.stringify(item)}`);
    check(item.glass.blur === "none" && item.glass.shadow !== "none" && item.glass.bg.includes("linear-gradient"), `language glass without blur ${JSON.stringify(item.glass)}`);
  }
  eq(info[0].fills.filter(fill => fill === "#BB133E").length, 7, "seven red stripes");
  eq(info[0].fills.filter(fill => fill === "#FFFFFF").length, 6, "six white stripes");
  eq(info[0].fills.at(-1), "#002147", "blue canton over the stripes");
  eq(info[0].stars, 50, "fifty stars");
  check(info[0].canton && info[0].canton.width < info[0].btnBox.width * 0.6 && info[0].canton.left >= info[0].btnBox.left - 1 && info[0].canton.top >= info[0].btnBox.top - 1, `EN canton visible ${JSON.stringify(info[0].canton)}`);
  check(info[0].stripesRight.every(right => right >= info[0].btnBox.right - 1), `EN stripes full width ${JSON.stringify(info[0].stripesRight)}`);
  eq([info[1].viewBox, info[1].rootFill], ["0 0 240 120", "#00f"], "SL Wikimedia viewBox and root fill");
  eq(info[1].bands, ["red", null, "#fff"], "SL Wikimedia bands");
  eq(info[1].uses, ["#a", "#a", "#b"], "SL Wikimedia star and wave clones");
  eq(info[1].coatPaths, [{ id: null, fill: null }, { id: "a", fill: "#ff0" }, { id: null, fill: "#fff" }, { id: "b", fill: null }, { id: null, fill: "red" }], "SL Wikimedia coat of arms paths");
  check(info[1].coat && info[1].coat.left >= info[1].btnBox.left + 3 && info[1].coat.top >= info[1].btnBox.top + 2 && info[1].coat.bottom <= info[1].btnBox.bottom - 2 && info[1].coat.right <= info[1].faceLeft - 1, `SL coat of arms uncropped and clear of plate ${JSON.stringify(info[1].coat)} vs ${info[1].faceLeft}`);
  const platesAt = () => s.page.evaluate(() => {
    const plates = [...document.querySelectorAll(".language-toggle button")].map(button => {
      const box = button.getBoundingClientRect();
      const face = button.querySelector(".lang-face").getBoundingClientRect();
      return { w: face.width, h: face.height, dx: (face.left + face.right) / 2 - (box.left + box.right) / 2, dy: (face.top + face.bottom) / 2 - (box.top + box.bottom) / 2, bw: box.width, bh: box.height, r: getComputedStyle(button).borderRadius };
    });
    return { plates, scroll: document.documentElement.scrollWidth <= innerWidth };
  });
  const samePlates = (where, reading) => {
    const [enPlate, slPlate] = reading.plates;
    check(Math.abs(enPlate.w - slPlate.w) <= 0.5 && Math.abs(enPlate.h - slPlate.h) <= 0.5, `${where} plate size ${enPlate.w}x${enPlate.h} vs ${slPlate.w}x${slPlate.h}`);
    check(Math.abs(enPlate.dx - slPlate.dx) <= 0.5 && Math.abs(enPlate.dy - slPlate.dy) <= 0.5, `${where} plate offset ${JSON.stringify(reading.plates)}`);
    check(Math.abs(enPlate.dx) <= 0.5 && Math.abs(enPlate.dy) <= 0.5 && Math.abs(slPlate.dx) <= 0.5 && Math.abs(slPlate.dy) <= 0.5, `${where} plates centered ${JSON.stringify(reading.plates)}`);
    check(Math.abs(enPlate.bw - 64) <= 0.5 && Math.abs(enPlate.bh - 44) <= 0.5 && Math.abs(slPlate.bw - 64) <= 0.5 && Math.abs(slPlate.bh - 44) <= 0.5 && enPlate.r === "8px" && slPlate.r === "8px" && reading.scroll, `${where} buttons ${JSON.stringify(reading.plates)}`);
  };
  samePlates("1440", await platesAt());
  check(!/[^\x20-\x7E]/.test(info.map(item => item.text).join("")), "emoji or non-ASCII in button text");
  eq(await s.page.getByRole("button", { name: "English", exact: true }).count(), 1, "accessible name English");
  eq(await s.page.getByRole("button", { name: "Slovenščina", exact: true }).count(), 1, "accessible name Slovenščina");
  eq(await s.page.$$eval(".language-toggle button", items => items.map(button => [button.getAttribute("aria-label"), button.getAttribute("lang")])), [["English", "en"], ["Slovenščina", "sl"]], "language labels and lang attrs");
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    const result = await contrastAudit(s.page, ".lang-code,.lang-sub");
    console.log(`      N6 ${theme}/${lang}: lowest letter/label contrast ${result.ratio.toFixed(2)}:1 over ${result.count} samples`);
    check(result.count >= 20 && result.ratio >= 4.5, `lowest ${result.ratio.toFixed(2)} on ${result.what}`);
    const flagVar = await s.page.evaluate(() => Number(getComputedStyle(document.documentElement).getPropertyValue("--flag-opacity")));
    eq(flagVar, 0.5, `${theme} --flag-opacity`);
    const opacity = await s.page.$$eval(".language-toggle .flag", items => items.map(item => Number(getComputedStyle(item).opacity)));
    check(opacity.length === 2 && opacity.every(value => Math.abs(value - 0.5) < 0.02), `flag opacity ${opacity}`);
    eq(await s.page.$$eval(".language-toggle button", items => items.map(button => button.getAttribute("aria-pressed"))), lang === "en" ? ["true", "false"] : ["false", "true"], "active button");
    await s.page.evaluate(() => window.scrollTo(0, 0));
    const shots = [];
    for (const index of [0, 1]) shots.push(await s.page.locator(".language-toggle button").nth(index).screenshot());
    check(Buffer.compare(shots[0], shots[1]) !== 0, "buttons identical");
  }
  await s.page.setViewportSize({ width: 1280, height: 800 });
  samePlates("1280", await platesAt());
  await s.page.setViewportSize({ width: 390, height: 844 });
  samePlates("390", await platesAt());
  await s.close();
});

test("N7", "US spelling in English text", ["repo"], async () => {
  const uk = /colour|behaviour|favour|honour|labour|neighbour|centre|licence|analyse|organis|randomis|realis|recognis|customis|catalogue|programme|travell|cancell|judgement|grey|whilst/gi;
  const strings = flat(en).filter(([key, value]) => typeof value === "string" && !key.endsWith(".url") && !key.endsWith("nameSl"));
  for (const [id, spec] of Object.entries(sl.spec)) for (const [key, entry] of Object.entries(spec.settings)) strings.push([`sl.${id}.${key}.nameEn`, entry.nameEn]);
  const allowed = text => text.replace(/\(https?:[^)]*\)/g, "").replace(/Centre for Social Informatics/g, "");
  const offenders = strings.flatMap(([path, value]) => [...allowed(value).matchAll(uk)].map(match => `${path}: ${match[0]}`));
  for (const file of ["README.md", "LICENSE-content.md", "app.js", "omega.js", "style.css", "omega.css", "index.html"]) offenders.push(...[...allowed(readFileSync(join(ROOT, file), "utf8").replace(/\(https?:[^)]*\)/g, "")).matchAll(uk)].map(match => `${file}: ${match[0]}`));
  eq(offenders, [], "British spellings (the official name 'Centre for Social Informatics' is the only allowed one)");
});

test("N8", "Default theme is Omega; theme button has fixed label + aria-pressed; backdrop-filter fallback", ["omega"], async () => {
  const s = await open({ hash: "#en" });
  eq(await s.page.locator(".theme-toggle").count(), 1, "one theme button");
  eq(await s.page.locator(".theme-label, .theme-switch").count(), 0, "old theme label and pill are gone");
  eq([await s.page.locator(".theme-toggle").getAttribute("aria-label"), await s.page.locator(".theme-toggle").getAttribute("aria-pressed")], ["Theme", "true"], "EN omega");
  eq(await s.page.evaluate(() => document.documentElement.dataset.theme), "omega", "no segment opens Omega");
  await setLang(s.page, "sl");
  eq(await s.page.evaluate(() => location.hash), "#sl", "Omega leaves no theme segment");
  eq(await s.page.locator(".theme-toggle").getAttribute("aria-label"), "Tema", "SL label");
  await s.close();
  const none = "const supports = CSS.supports.bind(CSS); CSS.supports = (...args) => /backdrop-filter/.test(args.join()) ? false : supports(...args);";
  const f1 = await open({ hash: "#sl", init: none });
  eq(await f1.page.evaluate(() => [document.documentElement.dataset.theme ?? "midnight", !!window.omega, document.querySelectorAll("canvas").length]), ["midnight", false, 0], "fallback to Midnight");
  await f1.close();
  const f2 = await open({ hash: "#sl/omega", init: none });
  eq(await f2.page.evaluate(() => document.documentElement.dataset.theme), "omega", "explicit omega segment stays");
  await f2.close();
});

test("N9", "EN mode shows no in 1KA captions and none of the Slovenian setting names", THEMES, async theme => {
  const slNames = [...new Set(Object.values(en.spec).flatMap(spec => Object.values(spec.settings).filter(entry => entry.nameSl && entry.nameSl !== entry.nameEn).map(entry => entry.nameSl)))];
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  let blob = "";
  for (const id of IDS) {
    for (const index of [0, 1]) {
      await s.page.locator(`#${id} .level-toggle button`).nth(index).click();
      blob += await s.page.evaluate(() => `${document.body.textContent}\n${[...document.querySelectorAll("[aria-label],[title]")].map(item => `${item.getAttribute("aria-label") || ""} ${item.getAttribute("title") || ""}`).join("\n")}`);
    }
  }
  check(!blob.includes("in 1KA:"), "in 1KA: still visible in EN");
  // The required English range hint "Min. 1906, max. 2012" shares the word "Min" with the Slovenian name "Min.".
  const hintFree = blob.split(en.ui.numberHint.replace("{lo}", "1906").replace("{hi}", "2012")).join("");
  eq(slNames.filter(name => showsText(hintFree, name)), [], "nameSl strings in EN mode");
  eq(await s.page.$$eval(".type-caption, .setting-sub, [lang='sl']:not(.language-toggle button)", items => items.length), 0, "caption elements");
  await s.close();
});

test("N10", "Header glyphs are text: 1KA, Panel, CDI, WebSM, small text at 4.5:1", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const expect = {
    en: [{ text: "1KASURVEYS", sub: "SURVEYS" }, { text: "1KAPANEL", sub: "PANEL" }, { text: "CDIRESEARCH", sub: "RESEARCH" }, { text: "WebSMBOOK", sub: "BOOK" }],
    sl: [{ text: "1KAANKETE", sub: "ANKETE" }, { text: "1KAPANEL", sub: "PANEL" }, { text: "CDIRAZISKAVE", sub: "RAZISKAVE" }, { text: "WebSMKNJIGA", sub: "KNJIGA" }]
  };
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    const r = await s.page.evaluate(() => [...document.querySelectorAll(".header-link")].map(link => {
      const glyph = link.querySelector(".glyph");
      const box = link.getBoundingClientRect();
      const g = glyph.getBoundingClientRect();
      const markBox = glyph.querySelector(".glyph-mark").getBoundingClientRect();
      const subBox = glyph.querySelector(".glyph-sub").getBoundingClientRect();
      const linkColor = getComputedStyle(link).color;
      const parts = [...glyph.querySelectorAll(".glyph-mark,.glyph-sub")].map(part => getComputedStyle(part));
      return {
        text: glyph.textContent.replace(/\s+/g, ""),
        sub: link.querySelector(".glyph-sub")?.textContent ?? "",
        accents: glyph.querySelectorAll(".glyph-accent").length,
        colors: parts.map(part => part.color),
        linkColor,
        weight: parts.map(part => part.fontWeight),
        opacity: parts.map(part => part.opacity),
        img: link.querySelectorAll("img").length,
        w: box.width,
        h: box.height,
        markDx: Math.abs((markBox.left + markBox.right) / 2 - (box.left + box.right) / 2),
        subDx: Math.abs((subBox.left + subBox.right) / 2 - (box.left + box.right) / 2),
        label: link.getAttribute("aria-label"),
        inside: g.left >= box.left - 0.5 && g.right <= box.right + 0.5 && g.top >= box.top - 0.5 && g.bottom <= box.bottom + 0.5
      };
    }));
    r.forEach((item, index) => {
      const want = expect[lang][index];
      eq([item.text, item.sub], [want.text, want.sub], `${lang} glyph ${index}`);
      check(item.img === 0 && item.accents === 0 && item.colors.length > 0 && item.colors.every(color => color === item.linkColor), `${lang} color ${index}: ${item.colors.join(" ")} vs ${item.linkColor}`);
      check(item.weight.every(weight => weight === "400") && item.opacity.every(opacity => opacity === "0.85"), `${lang} weight ${index}: ${item.weight.join(" ")} ${item.opacity.join(" ")}`);
      check(item.w >= 44 && item.h >= 44 && Math.abs(item.w - r[0].w) <= 0.5 && Math.abs(item.h - r[0].h) <= 0.5 && item.inside && item.markDx <= 1.5 && item.subDx <= 1.5 && item.label.endsWith(NEW_TAB[lang]), `${lang} fit ${index}: ${JSON.stringify(item)}`);
    });
    if (lang === "sl") check(!/\b(SURVEYS|RESEARCH|BOOK)\b/.test(await s.page.evaluate(() => document.body.innerText)), "English link label visible in SL");
    const result = await contrastAudit(s.page, ".glyph-mark,.glyph-sub");
    console.log(`      N10 ${theme}/${lang}: lowest glyph contrast ${result.ratio.toFixed(2)}:1 over ${result.count} samples`);
    check(result.count > 0 && result.ratio >= 4.5, `glyph contrast ${result.ratio.toFixed(2)} on ${result.what}`);
  }
  await s.page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ["en", "sl"]) {
    await setLang(s.page, lang);
    await s.page.locator(".links-toggle").click();
    eq(await s.page.locator(".header-link:visible").count(), 4, "four mobile links after opening");
    const fit = await s.page.evaluate(() => [...document.querySelectorAll(".header-link")].map(link => {
      const glyph = link.querySelector(".glyph");
      const box = link.getBoundingClientRect();
      const g = glyph.getBoundingClientRect();
      const inside = g.width >= 10 && g.left >= box.left - 0.5 && g.right <= box.right + 0.5 && g.top >= box.top - 0.5 && g.bottom <= box.bottom + 0.5;
      const unclipped = [...glyph.querySelectorAll(".glyph-mark,.glyph-sub")].every(part => part.scrollWidth <= part.clientWidth + 1);
      return inside && unclipped;
    }));
    check(fit.every(Boolean), `${theme} 390 ${lang} glyph fit`);
  }
  const narrow = await contrastAudit(s.page, ".glyph-mark,.glyph-sub,.link-name");
  console.log(`      N10 ${theme}/390: lowest glyph contrast ${narrow.ratio.toFixed(2)}:1 over ${narrow.count} samples`);
  check(narrow.count > 0 && narrow.ratio >= 4.5, `390 glyph contrast ${narrow.ratio.toFixed(2)} on ${narrow.what}`);
  await s.close();
});

test("N11", "Rail icons: ABC for text, 123 for number, same size and stroke as the others", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const r = await s.page.evaluate(() => [...document.querySelectorAll("#index a")].map(link => {
    const svg = link.querySelector("svg");
    const box = svg.getBBox();
    const style = getComputedStyle(svg);
    return { w: svg.getBoundingClientRect().width, stroke: style.strokeWidth, cap: style.strokeLinecap, fill: style.fill, box: [Math.round(box.width), Math.round(box.height)], paths: svg.querySelectorAll("path").length };
  }));
  check(r.every(item => item.w === 24 && item.stroke === r[0].stroke && item.cap === "round"), "icons differ in size or stroke");
  eq([r[4].paths, r[5].paths, r[4].fill, r[5].fill], [3, 3, "none", "none"], "ABC and 123 are three stroked letters each");
  check(Math.abs(r[4].box[0] - r[5].box[0]) <= 3 && Math.abs(r[4].box[1] - r[5].box[1]) <= 2, `ABC ${r[4].box} vs 123 ${r[5].box}`);
  const result = await contrastAudit(s.page, "#index a", { icons: true });
  console.log(`      N11 ${theme}: lowest rail icon contrast ${result.ratio.toFixed(2)}:1`);
  check(result.ratio >= 3, `rail icon contrast ${result.ratio.toFixed(2)}`);
  await s.close();
});

test("N12", "IF card: Basic / Condition types, five condition types, note removed", THEMES, async theme => {
  const expected = {
    en: { toggle: ["Basic", "Condition types"], title: "Condition settings", types: [["Question", "Answer to an earlier question, e.g. Q1 = [1]", "Vprašanje"], ["Random groups", "Groups by sequence number, e.g. for experiments", "Naključne skupine"], ["Calculation", "Calculation based on answer values", "Kalkulacija"], ["Quota", "Respondent limit: whole survey or one answer", "Kvota"], ["Device", "Computer, Phone, Tablet or Robot", "Naprava"], ["Follow-up condition", "IF→ on an answer option", "Nadaljevalni pogoj"]] },
    sl: { toggle: ["Osnovno", "Vrste pogojev"], title: "Ključne nastavitve 1KA", types: [["Vprašanje", "Odgovor na prejšnje vprašanje, npr. Q1 = [1]"], ["Naključne skupine", "Skupine po zaporedni številki (Število skupin), npr. za poskuse"], ["Kalkulacija", "Izračun na podlagi vrednosti odgovorov"], ["Kvota", "Omejitev števila respondentov za celotno anketo ali posamezen odgovor"], ["Naprava", "Računalnik, Telefon, Tablica, Robot"], ["Nadaljevalni pogoj", "IF→ pri odgovoru"]] }
  };
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    const want = expected[lang];
    eq(await s.page.$$eval("#if .level-toggle button", items => items.map(item => item.textContent)), want.toggle, `${lang} toggle labels`);
    eq(await s.page.locator("#if .settings li").count(), 2, `${lang} Basic rows`);
    eq(await s.page.locator("#if .section-label").last().textContent(), want.title, `${lang} settings heading`);
    await s.page.locator("#if .level-toggle button").nth(1).click();
    eq(await s.page.locator("#if .settings li").count(), 6, `${lang} condition type rows`);
    eq(await s.page.locator("#if .settings-note").count(), 0, "advanced note");
    const rows = await s.page.$$eval("#if .settings li", items => items.map(item => ({ main: item.querySelector(".setting-main")?.textContent ?? item.querySelector(".setting-name").textContent, sub: item.querySelector(".setting-sub")?.textContent ?? null, desc: item.querySelector(".setting-desc").textContent, height: item.querySelector(".setting-desc").getBoundingClientRect().height, lang: item.querySelector("[lang='sl']")?.textContent ?? null })));
    eq(rows.map(row => [row.main, row.desc]), want.types.map(([name, desc]) => [name, desc]), `${lang} rows`);
    if (lang === "en") {
      check(rows.every(row => row.sub === null && row.lang === null), "EN condition types must not show in 1KA lines");
      check(rows.every(row => row.height < 28), `EN values must be one line: ${rows.map(row => row.height)}`);
    } else {
      check(rows.every(row => row.sub === null && row.lang === null), "SL rows must show Slovenian names only");
    }
    await s.page.locator("#if .level-toggle button").first().click();
  }
  eq(await s.page.locator("#if .section-label").last().textContent(), "Ključne nastavitve 1KA", "SL heading unchanged");
  await s.close();
});

test("N13", "Official 1KA English names and values in EN mode", THEMES, async theme => {
  const expected = {
    intro: [[["Line after label", "Default (line shown)"], ["Question is mandatory", "Off"]], [["Hide question for respondents", "Off"], ["Time settings (Timer)", "None"], ["Locked question for editing", "Off"]]],
    single: [[["Layout", "Vertical"], ["Order answers", "Fixed"], ["Ordinal / Nominal", "Nominal"]], [["Multiple columns", "No"], ["Preset answer", "No"], ["Show results", "Off"]]],
    multi: [[["Note for respondents", "Several answers possible"], ["Layout", "Vertical"]], [["Limit maximum selected answers", "No"], ["Limit minimum selected answers", "No"], ["Hide checkbox buttons", "Off"]]],
    grid: [[["Answers", "3"], ["Repeat header row", "No"]], [["Optimization of 'Table' on desktop computer", "Default (rows and columns in a table)"], ["Optimization of 'Table' on mobile device", "Default (each item with its own answers)"], ["Preset answer", "No"]]],
    text: [[["Size", "Three lines"], ["Width", "60"], ["Boxes", "1"]], [["List of previous answers under the question", "Off"], ["Disabled question", "Off"], ["Hide question for respondents", "Off"]]],
    number: [[["Integer digits / Decimal digits", "4 / 0"], ["Lower limit", "1906"], ["Upper limit", "2012"], ["Display limits", "On"]], [["Hide question for respondents", "Off"], ["Time settings (Timer)", "None"], ["Locked question for editing", "Off"]]],
    if: [[["Condition", "Q1 = [1] (Coffee)"], ["Display conditional content", "If condition is met"]]]
  };
  const s = await open({ hash: hashFor("en", theme) });
  await expandInfo(s.page);
  const read = id => s.page.$$eval(`#${id} .settings li`, items => items.map(item => [item.querySelector(".setting-main").textContent, item.querySelector(".setting-value")?.textContent ?? ""]));
  for (const id of IDS) {
    eq(await read(id), expected[id][0], `${id} Basic`);
    if (expected[id][1]) {
      await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
      eq(await read(id), expected[id][1], `${id} Advanced`);
    }
  }
  eq(await s.page.$$eval(".card-title", items => items.map(item => item.textContent)), ["Introduction", "Single answer", "Multiple answer", "Single answer table", "Text input", "Numeric input", "Condition (IF)"], "room type names");
  eq(await s.page.$$eval(".info h2", items => items.length), 0, "titles are not on the info card");
  for (const id of ["single", "multi"]) {
    await s.page.locator(`#${id} .pill-group:not(.level-toggle) button`).nth(1).click();
    await s.page.locator(`#${id} .level-toggle button`).first().click();
    check((await s.page.locator(`#${id} .settings`).innerText()).includes("Horizontal below question"), `${id} horizontal value`);
  }
  eq(await s.page.locator("#intro .settings li").filter({ hasText: "Question is mandatory" }).locator(".setting-tag").count(), 0, "mandatory has no default tag");
  await setLang(s.page, "sl");
  eq(await s.page.$$eval(".card-title", items => items.map(item => item.textContent)), IDS.map(id => sl.spec[id].title), "SL room names");
  for (const id of ["intro", "single", "number", "if"]) await s.page.locator(`#${id} .level-toggle button`).first().click();
  const slBasic = await s.page.evaluate(() => {
    const read = id => [...document.querySelectorAll(`#${id} .settings li`)].map(item => [item.querySelector(".setting-name").textContent, item.querySelector(".setting-value")?.textContent ?? ""]);
    return { intro: read("intro"), single: read("single"), number: read("number"), if: read("if") };
  });
  eq(slBasic.intro.find(row => row[0] === "Vprašanje je obvezno"), ["Vprašanje je obvezno", "Izklopljeno"], "mandatory SL value");
  eq(slBasic.single.find(row => row[0] === "Ordinalna / Nominalna"), ["Ordinalna / Nominalna", "Nominalna"], "nominal SL value");
  eq(slBasic.number, [["Št. celih mest / Št. decimalnih mest", "4 / 0"], ["Min.", "1906"], ["Maks.", "2012"], ["Prikaži meje pri izpolnjevanju", "Vklopljeno"]], "number SL Basic rows");
  eq(slBasic.if, [["Pogoj", "Q1 = [1] (Kavo)"], ["Prikaži vsebino pogoja", "Glede na pogoj"]], "IF Basic SL rows");
  eq(slBasic.intro[0], ["Črta za nagovorom", "Privzeto (črta je prikazana)"], "SL line value");
  await s.close();
});

test("N14", "Other label: no word breaks across lines at 390 px", THEMES, async theme => {
  const labels = { en: "Other (please specify)", sl: "Drugo (dopišite)" };
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme), w: 390, h: 844 });
    const inspect = () => s.page.evaluate(label => {
      const rows = [...document.querySelectorAll(".option-row")].filter(row => row.querySelector(".other-input") && row.querySelector(".option-label span")?.textContent === label);
      const breaks = [];
      const layout = [];
      for (const row of rows) {
        const span = row.querySelector(".option-label span");
        const node = [...span.childNodes].find(child => child.nodeType === 3);
        for (const match of node.textContent.matchAll(/\S+/gu)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const tops = [...new Set([...range.getClientRects()].filter(rect => rect.width > 0.5 && rect.height > 0.5).map(rect => Math.round(rect.top)))];
          if (tops.length > 1) breaks.push(match[0]);
        }
        const spanBox = span.getBoundingClientRect();
        const inputBox = row.querySelector(".other-input").getBoundingClientRect();
        const rowBox = row.getBoundingClientRect();
        layout.push({ stacked: inputBox.top >= spanBox.bottom - 1, aligned: Math.abs(inputBox.left - spanBox.left) <= 2, rightGap: rowBox.right - inputBox.right });
      }
      return { n: rows.length, breaks, layout };
    }, labels[lang]);
    const checkRows = async where => {
      const result = await inspect();
      eq(result.breaks, [], `${lang} ${where} broken words ${JSON.stringify(result.breaks)}`);
      check(result.n >= 1, `${lang} ${where} other label missing`);
      check(result.layout.every(item => item.stacked && item.aligned && item.rightGap >= 4 && item.rightGap <= 14), `${lang} ${where} layout ${JSON.stringify(result.layout)}`);
    };
    await checkRows("multi and coffee");
    check((await inspect()).n >= 2, `${lang} expected the Multiple answer row and the IF row`);
    await s.page.locator('#if input[name="if-driver"][value="1"]').check();
    await checkRows("tea");
    await s.page.locator('#if input[name="if-driver"][value="2"]').check();
    await checkRows("water");
    await s.close();
  }
});

test("N15", "Header icon links are not underlined", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const lines = () => s.page.$$eval(".header-link", items => items.map(item => getComputedStyle(item).textDecorationLine));
  eq(await lines(), ["none", "none", "none", "none"], "at rest");
  await s.page.locator(".header-link").nth(1).hover();
  eq(await lines(), ["none", "none", "none", "none"], "hover");
  for (let i = 0; i < 12 && !(await s.page.evaluate(() => document.activeElement.matches(".header-link"))); i++) await s.page.keyboard.press("Tab");
  const focused = await s.page.evaluate(() => {
    const element = document.activeElement;
    const style = getComputedStyle(element);
    return { link: element.matches(".header-link"), line: style.textDecorationLine, ring: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2 };
  });
  eq(focused, { link: true, line: "none", ring: true }, "focus");
  await s.close();
});

test("N16", "Footer privacy line, tidy at 390 and 1280", THEMES, async theme => {
  const copy = {
    en: ["Your answers stay on this page only and are gone when you close it.", "Nothing is saved or sent, and no cookies are used."],
    sl: ["Odgovori ostanejo le na tej strani in izginejo, ko jo zaprete.", "Nič se ne shrani ali pošlje, piškotkov ne uporabljamo."]
  };
  for (const lang of ["en", "sl"]) {
    for (const [w, h] of [[390, 844], [1280, 800]]) {
      const s = await open({ hash: hashFor(lang, theme), w, h });
      const info = await s.page.evaluate(() => {
        const paragraph = document.querySelector("footer .privacy");
        const strong = paragraph.querySelector("strong");
        const weight = getComputedStyle(strong).fontWeight;
        return { text: paragraph.textContent, strong: strong.textContent, bold: weight === "bold" || Number(weight) >= 600, scroll: document.documentElement.scrollWidth <= innerWidth };
      });
      eq(info.text, `${copy[lang][0]} ${copy[lang][1]}`, `${lang} ${w} privacy text`);
      eq(info.strong, copy[lang][1], `${lang} bold sentence`);
      check(info.bold && info.scroll, `${lang} ${w} bold or scroll`);
      await s.close();
    }
  }
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  check(readme.includes(`${copy.en[0]} **${copy.en[1]}**`), "README privacy line");
  check(!readme.includes("Answers remain in the browser"), "old README sentence");
});

test("N17", "Card titles and the theme button fit at 390 and 1280, one h1, info opens with the tagline", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const data = lang === "en" ? en : sl;
    for (const [w, h] of [[390, 844], [1280, 800]]) {
      const s = await open({ hash: hashFor(lang, theme), w, h });
      const r = await s.page.evaluate(() => {
        const headings = [...document.querySelectorAll("h1, h2, h3, h4")].map(item => Number(item.tagName[1]));
        const titles = [...document.querySelectorAll(".room")].map(room => {
          const title = room.querySelector(":scope > .room-stage .card-title");
          const card = room.querySelector(".specimen");
          const tb = title.getBoundingClientRect();
          const cb = card.getBoundingClientRect();
          return { text: title.textContent, tag: title.tagName, inside: tb.left >= cb.left - 1 && tb.right <= cb.right + 1 && tb.top >= cb.top - 1 && tb.bottom <= cb.bottom + 1, clipped: title.scrollWidth > title.clientWidth + 1 };
        });
        const button = document.querySelector(".theme-toggle");
        const languages = document.querySelector(".language-toggle").getBoundingClientRect();
        const box = button.getBoundingClientRect();
        const header = document.querySelector("header");
        const radius = parseFloat(getComputedStyle(button).borderRadius);
        return {
          headings,
          titles,
          h1: document.querySelectorAll("h1").length,
          infoH2: document.querySelectorAll(".info h2").length,
          hooks: [...document.querySelectorAll(".info")].map(info => info.firstElementChild.className),
          hookText: [...document.querySelectorAll(".info .hook")].map(item => item.textContent),
          label: button.getAttribute("aria-label"),
          pressed: button.getAttribute("aria-pressed"),
          tip: button.querySelector(".tip").textContent,
          round: radius >= box.width / 2 - 1,
          size: [Math.round(box.width), Math.round(box.height)],
          sameRow: Math.abs((box.top + box.bottom) / 2 - (languages.top + languages.bottom) / 2) <= 12,
          after: box.left >= languages.right - 2,
          scroll: document.documentElement.scrollWidth <= innerWidth,
          header: header.scrollWidth <= header.clientWidth + 1
        };
      });
      const where = `${theme} ${lang} ${w}`;
      eq(r.h1, 1, `${where} h1 count`);
      check(r.headings[0] === 1 && r.headings.every((level, index) => index === 0 || level <= r.headings[index - 1] + 1), `${where} heading order ${r.headings}`);
      eq(r.titles.map(item => item.text), IDS.map(id => data.spec[id].title), `${where} titles`);
      check(r.titles.every(item => item.tag === "H2" && item.inside && !item.clipped), `${where} title fit ${JSON.stringify(r.titles)}`);
      eq(r.infoH2, 0, `${where} info heading`);
      eq(r.hooks, IDS.map(() => "hook"), `${where} info opens with the tagline`);
      eq(r.hookText, IDS.map(id => data.spec[id].hook), `${where} taglines`);
      eq([r.label, r.tip, r.pressed], [data.ui.theme, `${data.ui.theme}: ${data.ui[theme]}`, theme === "omega" ? "true" : "false"], `${where} theme name`);
      check(r.round && r.size[0] >= 44 && r.size[1] >= 44 && Math.abs(r.size[0] - r.size[1]) <= 1 && r.sameRow && r.after && r.scroll && r.header, `${where} layout ${JSON.stringify({ size: r.size, sameRow: r.sameRow, after: r.after, scroll: r.scroll, header: r.header })}`);
      await s.close();
    }
  }
});

test("N18", "One click toggles Omega and Midnight and the URL theme segment", THEMES, async theme => {
  const other = theme === "omega" ? "midnight" : "omega";
  const names = { en: { omega: "Theme: Omega", midnight: "Theme: Midnight" }, sl: { omega: "Tema: Omega", midnight: "Tema: Polnoč" } };
  const hashForTheme = (lang, next) => next === "midnight" ? `#${lang}/midnight` : `#${lang}`;
  for (const [w, h] of [[390, 844], [1280, 800]]) {
    const s = await open({ hash: hashFor("en", theme), w, h });
    const read = () => s.page.evaluate(() => {
      const button = document.querySelector(".theme-toggle");
      const glyph = button.querySelector("svg.theme-glyph");
      const shapes = [...glyph.querySelectorAll("circle, path")].map(shape => ({ tag: shape.tagName, fill: shape.getAttribute("fill"), stroke: shape.getAttribute("stroke"), r: shape.getAttribute("r") }));
      const bBox = button.getBoundingClientRect();
      const gBox = glyph.getBoundingClientRect();
      return {
        theme: document.documentElement.dataset.theme ?? "midnight",
        hash: location.hash,
        label: button.getAttribute("aria-label"),
        pressed: button.getAttribute("aria-pressed"),
        tip: button.querySelector(".tip").textContent,
        shapes,
        dx: Math.abs((gBox.left + gBox.right) / 2 - (bBox.left + bBox.right) / 2),
        dy: Math.abs((gBox.top + gBox.bottom) / 2 - (bBox.top + bBox.bottom) / 2),
        w: Math.round(bBox.width),
        h: Math.round(bBox.height),
        scroll: document.documentElement.scrollWidth <= innerWidth
      };
    });
    let state = await read();
    eq(state.theme, theme, `${w} start`);
    eq([state.label, state.tip, state.pressed], ["Theme", names.en[theme], theme === "omega" ? "true" : "false"], `${w} EN name`);
    const outline = state.shapes.filter(shape => shape.tag === "path" && shape.fill === "none" && shape.stroke === "currentColor");
    const thumbHole = state.shapes.filter(shape => shape.tag === "circle" && shape.fill === "none" && shape.stroke === "currentColor");
    const dots = state.shapes.filter(shape => shape.tag === "circle" && shape.stroke === "none" && shape.fill && shape.fill !== "currentColor" && shape.fill !== "none");
    check(outline.length === 1 && thumbHole.length === 1 && dots.length === 4 && new Set(dots.map(dot => dot.fill)).size === 4 && state.dx <= 1 && state.dy <= 1 && state.w >= 44 && state.h >= 44 && state.scroll, `${w} palette ${JSON.stringify(state)}`);
    await s.page.locator(".theme-toggle").click();
    await s.page.waitForFunction(expected => (document.documentElement.dataset.theme ?? "midnight") === expected, other, { timeout: 2000 });
    state = await read();
    eq([state.theme, state.hash, state.label, state.tip, state.pressed], [other, hashForTheme("en", other), "Theme", names.en[other], other === "omega" ? "true" : "false"], `${w} after one click`);
    const ring = await s.page.evaluate(() => {
      const button = document.querySelector(".theme-toggle");
      button.blur();
      button.focus({ focusVisible: true });
      const style = getComputedStyle(button);
      return document.activeElement === button && style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
    });
    check(ring, `${w} focus ring`);
    await s.page.locator(".theme-toggle").click();
    await s.page.waitForFunction(expected => (document.documentElement.dataset.theme ?? "midnight") === expected, theme, { timeout: 2000 });
    state = await read();
    eq([state.theme, state.hash], [theme, hashForTheme("en", theme)], `${w} click back`);
    await s.close();
  }
  const s = await open({ hash: hashFor("sl", theme), w: 1280, h: 800 });
  eq([await s.page.locator(".theme-toggle").getAttribute("aria-label"), await s.page.locator(".theme-toggle .tip").textContent()], ["Tema", names.sl[theme]], "SL current");
  await s.page.locator(".theme-toggle").click();
  await s.page.waitForFunction(expected => (document.documentElement.dataset.theme ?? "midnight") === expected, other, { timeout: 2000 });
  eq(await s.page.evaluate(() => [document.documentElement.dataset.theme ?? "midnight", location.hash, document.querySelector(".theme-toggle").getAttribute("aria-label"), document.querySelector(".theme-toggle .tip").textContent]), [other, hashForTheme("sl", other), "Tema", names.sl[other]], "SL toggle");
  await s.close();
});

test("N19", "Question card lifts forward; info and chrome sit back and clear contrast", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1280, h: 800 });
  await expandInfo(s.page);
  const knobs = await s.page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return {
      dim: root.getPropertyValue("--chrome-dim").trim(),
      darken: root.getPropertyValue("--chrome-darken").trim(),
      infoDim: root.getPropertyValue("--info-dim").trim(),
      infoDarken: root.getPropertyValue("--info-darken").trim(),
      dimTarget: Number(root.getPropertyValue("--chrome-dim")),
      darkTarget: Number(root.getPropertyValue("--chrome-darken")),
      infoDimTarget: Number(root.getPropertyValue("--info-dim")),
      infoDarkTarget: Number(root.getPropertyValue("--info-darken"))
    };
  });
  eq([knobs.dim, knobs.darken, knobs.infoDim, knobs.infoDarken], [".94", ".99", ".94", ".99"], `${theme} knobs`);

  const readBatch = async selectors => s.page.evaluate(list => list.map(sel => {
    const element = document.querySelector(sel);
    let opacity = 1, brightness = 1;
    for (let node = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      opacity *= Number(style.opacity);
      for (const match of style.filter.matchAll(/brightness\(([\d.]+)\)/g)) brightness *= Number(match[1]);
    }
    return [sel, { opacity, brightness }];
  }), selectors);

  const reveal = async roomId => {
    await s.page.evaluate(id => document.getElementById(id).scrollIntoView({ behavior: "instant", block: "center" }), roomId);
    await s.page.waitForFunction(id => {
      const el = document.getElementById(id);
      return getComputedStyle(el).opacity === "1" && el.hasAttribute("data-current");
    }, roomId, { timeout: 2000 });
  };

  // Top-of-page chrome, #intro info panel, and #intro specimen
  const chromeTop = await readBatch([
    "header", ".brand", ".language-toggle button", ".theme-toggle", ".header-link",
    "#hero h1", ".scroll-cue", "#index", "#index a"
  ]);
  const infoTop = await readBatch(["#intro .info", "#intro .hook", "#intro .section-label", "#intro .info .pill-group", "#intro .manual a"]);
  const questionTop = await readBatch(["#intro .specimen", "#intro .card-title", "#intro .intro-copy"]);

  // Verify on-screen pixel difference on header and #intro .info before scrolling away
  await s.page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await s.page.waitForTimeout(150);
  const beforeHeader = (await s.page.locator("header").screenshot()).toString("base64");
  const beforeInfo = (await s.page.locator("#intro .info").screenshot()).toString("base64");
  const unDim = await s.page.addStyleTag({ content: ":root{--chrome-dim:1!important;--chrome-darken:1!important;--info-dim:1!important;--info-darken:1!important}" });
  await s.page.waitForTimeout(80);
  const afterHeader = (await s.page.locator("header").screenshot()).toString("base64");
  const afterInfo = (await s.page.locator("#intro .info").screenshot()).toString("base64");
  await unDim.evaluate(node => node.remove());
  const pixelDiff = await s.page.evaluate(async pairs => {
    const decode = async b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const cv = new OffscreenCanvas(bmp.width, bmp.height);
      const cx = cv.getContext("2d");
      cx.drawImage(bmp, 0, 0);
      return cx.getImageData(0, 0, bmp.width, bmp.height).data;
    };
    const out = {};
    for (const [name, aB64, bB64] of pairs) {
      const [a, b] = [await decode(aB64), await decode(bB64)];
      let max = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
        if (d > max) max = d;
      }
      out[name] = max;
    }
    return out;
  }, [["header", beforeHeader, afterHeader], ["info", beforeInfo, afterInfo]]);
  check(pixelDiff.header >= 10 && pixelDiff.info >= 15, `${theme} visible pixel diff ${JSON.stringify(pixelDiff)}`);

  await reveal("single");
  const chromeSingle = await readBatch(["#single .card-top .pill-group"]);
  const infoSingle = await readBatch(["#single .info", "#single .hook", "#single .section-label", "#single .settings"]);
  const questionSingle = await readBatch(["#single .card-title", "#single legend", "#single .option-label", '#single input[type="radio"]']);
  await reveal("grid");
  const questionGrid = await readBatch(["#grid .grid-table"]);
  await reveal("text");
  const questionText = await readBatch(["#text textarea"]);
  await reveal("single");

  const hierarchy = await s.page.evaluate(() => {
    const spec = document.querySelector("#single .specimen").getBoundingClientRect();
    const info = document.querySelector("#single .info").getBoundingClientRect();
    const stemSizes = ["#single legend", "#intro .intro-copy", "#grid .question-title", "#text .question-title"]
      .map(sel => parseFloat(getComputedStyle(document.querySelector(sel)).fontSize));
    const hookSize = parseFloat(getComputedStyle(document.querySelector("#single .hook")).fontSize);
    const labelColor = getComputedStyle(document.querySelector("#single .section-label")).color;
    const nums = labelColor.match(/[\d.]+/g).slice(0, 3).map(v => Number(v) / 255);
    const max = Math.max(...nums), min = Math.min(...nums), l = (max + min) / 2;
    const sat = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
    const shadowLayers = getComputedStyle(document.querySelector("#single .specimen")).boxShadow.split(/,(?![^(]*\))/).length;
    const infoStyle = getComputedStyle(document.querySelector("#single .info"));
    const bgAlphaMatch = infoStyle.backgroundColor.match(/color\(srgb\s+[\d.]+\s+[\d.]+\s+[\d.]+(?:\s*\/\s*([\d.]+))?\)/i);
    const infoAlpha = bgAlphaMatch ? (bgAlphaMatch[1] === undefined ? 1 : Number(bgAlphaMatch[1])) : ((infoStyle.backgroundColor.match(/[\d.]+/g) || [])[3] ?? 1);
    return {
      specW: spec.width,
      infoW: info.width,
      stemSizes,
      hookSize,
      sat,
      shadowLayers,
      infoFrame: {
        boxShadow: infoStyle.boxShadow,
        borderWidth: infoStyle.borderTopWidth,
        alpha: Number(infoAlpha),
        blur: parseFloat((infoStyle.backdropFilter.match(/blur\(([\d.]+)px/) || [])[1])
      }
    };
  });
  check(hierarchy.specW >= 615 && hierarchy.specW <= 655 && hierarchy.specW > hierarchy.infoW * 1.4, `${theme} specimen width ${JSON.stringify(hierarchy)}`);
  check(hierarchy.stemSizes.every(size => Math.abs(size - 24.2) <= 0.5), `${theme} question font sizes ${hierarchy.stemSizes}`);
  check(Math.abs(hierarchy.hookSize - 26.82) <= 0.1, `${theme} hook size ${hierarchy.hookSize}`);
  check(hierarchy.sat >= 0.55 && hierarchy.sat <= 0.82, `${theme} soft cyan section-label saturation ${hierarchy.sat}`);
  check(hierarchy.shadowLayers >= 3, `${theme} specimen shadow glow layers ${hierarchy.shadowLayers}`);
  if (theme === "omega") {
    check(hierarchy.infoFrame.boxShadow === "none" && hierarchy.infoFrame.borderWidth === "1px" && hierarchy.infoFrame.alpha <= 0.05 && hierarchy.infoFrame.blur >= 4 && hierarchy.infoFrame.blur <= 6, `omega quiet info frame ${JSON.stringify(hierarchy.infoFrame)}`);
  }

  await s.page.evaluate(() => document.getElementById("footer").scrollIntoView({ behavior: "instant" }));
  const chromeFooter = await readBatch(["footer", "footer p", "footer a"]);

  for (const [sel, val] of [...chromeTop, ...chromeSingle, ...chromeFooter]) {
    check(Math.abs(val.opacity - knobs.dimTarget) <= 0.02 && Math.abs(val.brightness - knobs.darkTarget) <= 0.02, `${theme} chrome ${sel}: ${JSON.stringify(val)}`);
  }
  for (const [sel, val] of [...infoTop, ...infoSingle]) {
    if (theme === "omega" && sel.endsWith(" .info")) {
      check(Math.abs(val.opacity - 1) <= 0.001 && Math.abs(val.brightness - 1) <= 0.001, `${theme} info frame ${sel}: ${JSON.stringify(val)}`);
    } else {
      check(Math.abs(val.opacity - knobs.infoDimTarget) <= 0.02 && Math.abs(val.brightness - knobs.infoDarkTarget) <= 0.02, `${theme} info ${sel}: ${JSON.stringify(val)}`);
    }
  }
  for (const [sel, val] of [...questionTop, ...questionSingle, ...questionGrid, ...questionText]) {
    check(Math.abs(val.opacity - 1) <= 0.001 && Math.abs(val.brightness - 1) <= 0.001, `${theme} question ${sel}: ${JSON.stringify(val)}`);
  }

  if (theme === "omega") {
    const readFrame = () => s.page.evaluate(() => {
      const cs = getComputedStyle(document.querySelector("#intro .info"));
      return { boxShadow: cs.boxShadow, borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, transform: cs.transform, opacity: cs.opacity, filter: cs.filter };
    });
    await s.page.evaluate(() => document.getElementById("intro").scrollIntoView({ behavior: "instant", block: "center" }));
    await s.page.mouse.move(2, 400);
    const frameRest = await readFrame();
    await s.page.locator("#intro .info").hover();
    eq(await readFrame(), frameRest, "omega info frame must not lift on panel hover");
    await s.page.locator("#intro .manual a").hover();
    eq(await readFrame(), frameRest, "omega info frame must not lift on manual link hover");
    await s.page.evaluate(() => document.querySelector("#intro .info .pill-group button").focus({ focusVisible: true }));
    eq(await readFrame(), frameRest, "omega info frame must not lift on child focus");
    await s.page.evaluate(() => document.activeElement?.blur?.());
  }

  // Verify hover and keyboard focus restore full strength while keeping info siblings dimmed
  const interactive = [
    ".brand", ".language-toggle button", ".theme-toggle", ".header-link",
    "#single .card-top .pill-group button", "#intro .info .pill-group button",
    "#intro .manual a", "footer a", "#index a"
  ];
  for (const sel of interactive) {
    await s.page.mouse.move(2, 400);
    await s.page.evaluate(() => document.activeElement?.blur?.());
    const loc = s.page.locator(sel).first();
    await loc.scrollIntoViewIfNeeded();
    const roomId = await loc.evaluate(el => el.closest(".room")?.id || "");
    if (roomId) await s.page.waitForFunction(id => getComputedStyle(document.getElementById(id)).opacity === "1", roomId, { timeout: 2000 });
    await loc.hover();
    const hovered = await s.page.evaluate(selector => {
      const read = el => {
        let opacity = 1, brightness = 1;
        for (let node = el; node; node = node.parentElement) {
          const style = getComputedStyle(node);
          opacity *= Number(style.opacity);
          for (const match of style.filter.matchAll(/brightness\(([\d.]+)\)/g)) brightness *= Number(match[1]);
        }
        return { opacity, brightness };
      };
      return {
        target: read(document.querySelector(selector)),
        siblingHook: selector === "#intro .manual a" ? read(document.querySelector("#intro .hook")) : null
      };
    }, sel);
    check(hovered.target.opacity >= 0.99 && Math.abs(hovered.target.brightness - 1) <= 0.01, `${theme} hover ${sel}: ${JSON.stringify(hovered.target)}`);
    if (hovered.siblingHook) {
      check(Math.abs(hovered.siblingHook.opacity - knobs.infoDimTarget) <= 0.02 && Math.abs(hovered.siblingHook.brightness - knobs.infoDarkTarget) <= 0.02, `${theme} info sibling stayed dimmed: ${JSON.stringify(hovered.siblingHook)}`);
    }

    await s.page.mouse.move(2, 400);
    const focused = await s.page.evaluate(selector => {
      const element = document.querySelector(selector);
      element.blur();
      element.focus({ focusVisible: true });
      let opacity = 1, brightness = 1;
      for (let node = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        opacity *= Number(style.opacity);
        for (const match of style.filter.matchAll(/brightness\(([\d.]+)\)/g)) brightness *= Number(match[1]);
      }
      element.blur();
      return { opacity, brightness };
    }, sel);
    check(focused.opacity >= 0.99 && Math.abs(focused.brightness - 1) <= 0.01, `${theme} focus ${sel}: ${JSON.stringify(focused)}`);
  }

  const desktopContrast = await contrastAudit(s.page, TEXT_SELECTORS);
  console.log(`      N19 ${theme} 1280: lowest ${desktopContrast.ratio.toFixed(2)}:1 (needs ${desktopContrast.need}) on ${desktopContrast.what}`);
  check(desktopContrast.count > 0 && desktopContrast.ratio >= desktopContrast.need, `1280 contrast ${desktopContrast.ratio.toFixed(2)} needs ${desktopContrast.need} on ${desktopContrast.what}`);
  if (theme === "omega") {
    const infoDesktopContrast = await contrastAudit(s.page, ".info .hook,.info .section-label,.info p,.info .setting-main,.info .setting-value,.info .setting-tag,.info .setting-desc,.info .manual a,.info .pill-group button");
    console.log(`      N19 ${theme} 1280 info: lowest ${infoDesktopContrast.ratio.toFixed(2)}:1 on ${infoDesktopContrast.what}`);
    check(infoDesktopContrast.count > 0 && infoDesktopContrast.ratio >= 4.5, `1280 info contrast ${infoDesktopContrast.ratio.toFixed(2)} < 4.5 on ${infoDesktopContrast.what}`);
  }

  await s.page.setViewportSize({ width: 390, height: 844 });
  await reveal("single");
  await s.page.evaluate(() => document.querySelector("#single .info").scrollIntoView({ behavior: "instant", block: "center" }));
  await s.page.waitForTimeout(150);
  const mobileSingle = await s.page.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("#single .hook,#single .section-label,#single .info p,#single .setting-main,#single .setting-value,#single .setting-tag,#single .manual a,#single .info .pill-group button")) {
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4 || rect.bottom < 0 || rect.top > innerHeight) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.opacity === "0") continue;
      const node = [...el.childNodes].find(c => c.nodeType === 3 && c.textContent.trim());
      if (!node) continue;
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      let fade = 1;
      for (let p = el; p; p = p.parentElement) {
        const v = Number(getComputedStyle(p).opacity);
        if (v > 0 && v < 1) fade *= v;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = [...range.getClientRects()].find(line => line.width > 2 && line.height > 2) || rect;
      const x = Math.max(box.left, 0), y = Math.max(box.top, 0);
      const w = Math.min(box.right, innerWidth) - x, h = Math.min(box.bottom, innerHeight) - y;
      if (w < 4 || h < 4) continue;
      out.push({ rect: { x, y, w, h }, color: style.color, fade, need: large ? 3 : 4.5, isInfo: true, what: `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 20)}"` });
    }
    return out;
  });
  const hideStyle = await s.page.addStyleTag({ content: "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important}" });
  await s.page.waitForTimeout(80);
  const mobileSamples = await samplePixels(s.page, mobileSingle.map(item => item.rect));
  await hideStyle.evaluate(node => node.remove());
  let mobileWorst = { margin: Infinity, ratio: Infinity, need: 4.5, what: "" };
  mobileSingle.forEach((item, index) => {
    const parsed = parseColor(item.color);
    const alpha = parsed.alpha * item.fade;
    const need = theme === "omega" ? 4.5 : item.need;
    for (const bg of mobileSamples[index]) {
      const rgb = parsed.rgb.map((v, i) => v * alpha + bg[i] * (1 - alpha));
      const val = ratio(rgb, bg);
      if (val - need < mobileWorst.margin) mobileWorst = { margin: val - need, ratio: val, need, what: `${item.what} fg ${rgb.map(Math.round)} bg ${bg}` };
    }
  });
  console.log(`      N19 ${theme} 390: lowest ${mobileWorst.ratio.toFixed(2)}:1 (needs ${mobileWorst.need}) on ${mobileWorst.what}`);
  check(mobileSingle.length > 0 && mobileWorst.ratio >= mobileWorst.need, `390 contrast ${mobileWorst.ratio.toFixed(2)} needs ${mobileWorst.need} on ${mobileWorst.what}`);
  await s.close();
});

// ---------- Mark V ----------
test("V1", "Prominent serif card titles and compact side panels, grid font matches answer labels, clean fit at 1440/1280/390/320", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1440, h: 900, reduced: true });
  await expandInfo(s.page);
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    for (const [w, h] of [[1440, 900], [1280, 800], [390, 844], [320, 568]]) {
      await s.page.setViewportSize({ width: w, height: h });
      await s.page.waitForSelector(w >= 1280 ? "#grid .grid-table" : "#grid .phone-item");
      await s.page.waitForTimeout(40);
      const r = await s.page.evaluate(() => {
        const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const footerPx = parseFloat(getComputedStyle(document.querySelector("footer")).fontSize);
        const footerManualPx = parseFloat(getComputedStyle(document.querySelector("footer .footer-manual a")).fontSize);
        const answerPx = parseFloat(getComputedStyle(document.querySelector("#single .option-label span")).fontSize);
        const multiAnswerPx = parseFloat(getComputedStyle(document.querySelector("#multi .option-label span")).fontSize);
        const cards = [...document.querySelectorAll(".room")].map(room => {
          const title = room.querySelector(".card-title");
          const hook = room.querySelector(".info .hook");
          const ts = getComputedStyle(title);
          const hs = getComputedStyle(hook);
          const stem = room.querySelector(".specimen legend, .specimen .question-title");
          return {
            id: room.id,
            tag: title.tagName,
            star: title.querySelector('svg.north-star[aria-hidden="true"][focusable="false"]')?.getBoundingClientRect().width,
            hierarchy: ts.fontFamily === hs.fontFamily && ts.fontWeight === "500" && hs.fontWeight === "300"
              && Math.abs(parseFloat(hs.fontSize) / parseFloat(ts.fontSize) - 0.828) < 0.001
              && ts.opacity === "1" && ts.filter === "none",
            infoSize: parseFloat(getComputedStyle(room.querySelector(".info > .section-label + p")).fontSize),
            noBadge: ts.backgroundColor === "rgba(0, 0, 0, 0)" && ts.backgroundImage === "none" && ts.boxShadow === "none" && ts.borderTopWidth === "0px" && ts.paddingTop === "0px" && ts.paddingLeft === "0px",
            stemBold: stem ? Number(getComputedStyle(stem).fontWeight) >= 600 : true
          };
        });
        const pillOverflow = [...document.querySelectorAll(".pill-group, .pill-group button")].filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > innerWidth + 0.5).map(el => el.textContent.trim().slice(0, 24));
        const tableSizes = [...document.querySelectorAll("#grid .grid-table tbody th, #grid .grid-table thead th span")].map(el => parseFloat(getComputedStyle(el).fontSize));
        const phoneSizes = [...document.querySelectorAll("#grid .phone-item legend, #grid .phone-item .option-label span")].map(el => parseFloat(getComputedStyle(el).fontSize));
        return { rootPx, footerPx, footerManualPx, answerPx, multiAnswerPx, cards, pillOverflow, tableSizes, phoneSizes, scroll: document.documentElement.scrollWidth <= innerWidth };
      });
      const where = `${theme} ${lang} ${w}`;
      check(Math.abs(r.rootPx - 17.6) <= 0.1, `${where} root ${r.rootPx}`);
      check(Math.abs(r.footerPx - 18.15) <= 0.1 && Math.abs(r.footerManualPx - 16.94) <= 0.1, `${where} footer ${r.footerPx}/${r.footerManualPx}`);
      check(r.cards.every(c => c.tag === "H2" && c.star === (w <= 600 ? 29 : 37) && c.hierarchy && Math.abs(c.infoSize - (w >= 1100 ? 15.38 : 16.19)) < 0.1 && c.noBadge && c.stemBold), `${where} cards ${JSON.stringify(r.cards)}`);
      eq(r.pillOverflow, [], `${where} pill overflow`);
      check(r.scroll, `${where} horizontal scroll`);
      check(Math.abs(r.answerPx - 17.6) <= 0.1 && Math.abs(r.multiAnswerPx - 17.6) <= 0.1, `${where} answer size ${r.answerPx}/${r.multiAnswerPx}`);
      if (w >= 1280) {
        check(r.tableSizes.length > 0 && r.tableSizes.every(sz => Math.abs(sz - r.answerPx) <= 0.1), `${where} table sizes ${r.tableSizes} vs ${r.answerPx}`);
      } else {
        check(r.phoneSizes.length > 0 && r.phoneSizes.every(sz => Math.abs(sz - r.answerPx) <= 0.1), `${where} phone grid sizes ${r.phoneSizes} vs ${r.answerPx}`);
      }
    }
  }
  await s.close();
});

test("V2", "Exclusive None of the above in multi and IF coffee; None of the above is always last", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const noDrink = lang === "en" ? "I don’t drink anything" : "Ničesar ne spijem";
    const noneLabel = lang === "en" ? "None of the above" : "Nič od navedenega";
    const otherLabel = lang === "en" ? "Other (please specify)" : "Drugo (dopišite)";
    const s = await open({ hash: hashFor(lang, theme) });
    const listText = sel => s.page.$$eval(sel, items => items.map(item => item.textContent));
    eq((await listText("#single .option-label span")).at(-1), noDrink, `${lang} single last`);
    eq((await listText("#multi .option-label span")).slice(-2), [otherLabel, noneLabel], `${lang} multi last two`);
    eq((await listText("#if input[name='if-driver'] ~ span")).at(-1), noDrink, `${lang} IF driver last`);
    eq((await listText("#if .reveal-content .option-label span")).slice(-2), [otherLabel, noneLabel], `${lang} IF coffee last two`);

    const multiBoxes = s.page.locator('#multi input[type="checkbox"]');
    await multiBoxes.nth(0).check();
    await multiBoxes.nth(2).check();
    await multiBoxes.nth(5).check();
    eq(await s.page.$$eval('#multi input[type="checkbox"]', items => items.map(i => i.checked)), [false, false, false, false, false, true], `${lang} multi None clears others`);
    await exclusiveLocked(s.page, "#multi", 5, `${lang} multi`);
    await multiBoxes.nth(5).uncheck();
    await exclusiveUnlocked(s.page, "#multi", `${lang} multi`);
    await multiBoxes.nth(1).check();
    eq(await s.page.$$eval('#multi input[type="checkbox"]', items => items.map(i => i.checked)), [false, true, false, false, false, false], `${lang} multi option ticks after unlock`);
    await multiBoxes.nth(1).uncheck();
    await multiBoxes.nth(4).check();
    await s.page.locator("#multi .other-input").fill("tea");
    await multiBoxes.nth(5).check();
    eq(await s.page.locator("#multi .other-input").inputValue(), "", `${lang} multi None clears Other text`);
    await exclusiveLocked(s.page, "#multi", 5, `${lang} multi`);
    await multiBoxes.nth(5).uncheck();
    await exclusiveUnlocked(s.page, "#multi", `${lang} multi`);
    await multiBoxes.nth(4).check();
    eq(await s.page.$$eval('#multi input[type="checkbox"]', items => items.map(i => i.checked)), [false, false, false, false, true, false], `${lang} multi Other ticks`);

    const coffeeBoxes = s.page.locator('input[name="if-follow-coffee"]');
    await coffeeBoxes.nth(0).check();
    await coffeeBoxes.nth(1).check();
    await coffeeBoxes.nth(3).check();
    eq(await s.page.$$eval('input[name="if-follow-coffee"]', items => items.map(i => i.checked)), [false, false, false, true], `${lang} coffee None clears others`);
    await exclusiveLocked(s.page, "#if", 3, `${lang} coffee`);
    await coffeeBoxes.nth(3).uncheck();
    await exclusiveUnlocked(s.page, "#if", `${lang} coffee`);
    await coffeeBoxes.nth(2).check();
    await s.page.locator("#if .other-input").fill("cardamom");
    await coffeeBoxes.nth(3).check();
    eq(await s.page.locator("#if .other-input").inputValue(), "", `${lang} coffee None clears Other text`);
    await exclusiveLocked(s.page, "#if", 3, `${lang} coffee`);
    await setLang(s.page, lang === "en" ? "sl" : "en");
    eq(await s.page.$$eval('input[name="if-follow-coffee"]', items => items.map(i => i.checked)), [false, false, false, true], "coffee ticks survive lang switch");
    await exclusiveLocked(s.page, "#if", 3, `${lang} coffee after language switch`);
    await s.close();
  }
});

test("V3", "Mark V content: SL single when text, grid rows, number settings and limits", THEMES, async theme => {
  const s = await open({ hash: hashFor("sl", theme) });
  await expandInfo(s.page);
  check((await s.page.locator("#single .info").innerText()).includes("Medsebojno izključujoči se odgovori."), "SL single when wording");
  eq(await s.page.$$eval("#grid .grid-table tbody th", items => items.map(i => i.textContent)), ["Trenutno se počutim spočit/-a", "Trenutno se počutim mirno", "Veselim se preostanka dneva"], "SL grid rows");
  check(!(await s.page.locator("#number .info").innerText()).includes("Polje za enoto"), "SL number unit removed");
  await setLang(s.page, "en");
  eq(await s.page.$$eval("#grid .grid-table tbody th", items => items.map(i => i.textContent)), ["I feel rested right now", "I feel calm right now", "I'm looking forward to the rest of my day"], "EN grid rows");
  check(!(await s.page.locator("#number .info").innerText()).includes("Unit field"), "EN number unit removed");
  await s.close();
});

test("V4", "320 px wide: header fits, side rail shrinks, zero horizontal overflow", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 320, h: 568, reduced: true });
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    const r = await s.page.evaluate(() => {
      const header = document.querySelector("header");
      const hb = header.getBoundingClientRect();
      const childrenFit = [...header.children].filter(ch => ch.getClientRects().length).every(ch => {
        const b = ch.getBoundingClientRect();
        return b.left >= hb.left - 1 && b.right <= hb.right + 1 && b.left >= 0 && b.right <= innerWidth + 0.5;
      });
      const rail = document.querySelector("#index");
      const rb = rail.getBoundingClientRect();
      const railLinks = [...rail.querySelectorAll("a")].map(a => {
        const b = a.getBoundingClientRect();
        return { w: b.width, h: b.height, inView: b.left >= 0 && b.right <= innerWidth + 0.5 };
      });
      return {
        scroll: document.documentElement.scrollWidth <= innerWidth,
        headerFits: header.scrollWidth <= header.clientWidth + 1 && hb.left >= 0 && hb.right <= innerWidth + 0.5 && childrenFit,
        railFits: rb.left >= 0 && rb.right <= innerWidth + 0.5 && railLinks.every(l => l.inView && l.w < 44 && l.h < 44)
      };
    });
    check(r.scroll && r.headerFits && r.railFits, `${theme} ${lang} 320px ${JSON.stringify(r)}`);
  }
  await s.close();
});

test("V5", "Forced-colors mode keeps selected radios, checkboxes and toggle pills visibly distinct", THEMES, async theme => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, forcedColors: "active", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${hashFor("en", theme)}`);
  await page.waitForSelector("#gallery .specimen");
  await page.waitForTimeout(300);

  const radio = page.locator('#single input[type="radio"]').first();
  await radio.scrollIntoViewIfNeeded();
  const radioOff = await radio.screenshot();
  await radio.check();
  const radioOn = await radio.screenshot();
  check(Buffer.compare(radioOff, radioOn) !== 0, `${theme} forced-colors radio unchanged`);

  const checkbox = page.locator('#multi input[type="checkbox"]').first();
  await checkbox.scrollIntoViewIfNeeded();
  const boxOff = await checkbox.screenshot();
  await checkbox.check();
  const boxOn = await checkbox.screenshot();
  check(Buffer.compare(boxOff, boxOn) !== 0, `${theme} forced-colors checkbox unchanged`);

  const pillGroup = page.locator("#single .pill-group:not(.level-toggle)");
  await pillGroup.scrollIntoViewIfNeeded();
  const pillVert = await pillGroup.screenshot();
  await pillGroup.locator("button").nth(1).click();
  const pillHoriz = await pillGroup.screenshot();
  check(Buffer.compare(pillVert, pillHoriz) !== 0, `${theme} forced-colors specimen toggle unchanged`);

  await expandInfo(page, ["single"]);
  const levelGroup = page.locator("#single .level-toggle");
  const levelBasic = await levelGroup.screenshot();
  await levelGroup.locator("button").nth(1).click();
  const levelAdv = await levelGroup.screenshot();
  check(Buffer.compare(levelBasic, levelAdv) !== 0, `${theme} forced-colors level toggle unchanged`);

  const langGroup = page.locator(".language-toggle");
  await page.evaluate(() => window.scrollTo(0, 0));
  const langEn = await langGroup.screenshot();
  await langGroup.locator("button").nth(1).click();
  const langSl = await langGroup.screenshot();
  check(Buffer.compare(langEn, langSl) !== 0, `${theme} forced-colors language toggle unchanged`);

  await ctx.close();
});

test("V6", "Unique IDs in the DOM and info section labels are h3", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme) });
  const checkIds = async label => {
    const r = await s.page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map(el => el.id);
      const counts = {};
      for (const id of ids) counts[id] = (counts[id] || 0) + 1;
      return { dups: Object.entries(counts).filter(([, n]) => n > 1), gridTitleCount: document.querySelectorAll("#grid-title").length, gridQuestionCount: document.querySelectorAll("#grid-question").length };
    });
    eq(r.dups, [], `${label} duplicate IDs`);
    eq([r.gridTitleCount, r.gridQuestionCount], [1, 1], `${label} grid IDs`);
  };
  await checkIds("EN PC");
  await s.page.locator("#grid .pill-group button").nth(1).click();
  await checkIds("EN Phone");
  await setLang(s.page, "sl");
  await checkIds("SL Phone");
  const headings = await s.page.$$eval(".info .section-label", items => items.map(i => i.tagName));
  eq(headings.length, 21, "21 info section labels");
  check(headings.every(tag => tag === "H3"), `info section labels not H3: ${headings}`);
  await s.close();
});

test("V7", "Skip link is first focusable and reaches main; theme and language aria attributes", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), reduced: true });
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") {
      await s.page.goto("about:blank");
      await s.page.goto(`${BASE}/${hashFor("sl", theme)}`);
      await s.page.waitForSelector("#gallery .specimen");
      await s.page.waitForTimeout(150);
    }
    await s.page.keyboard.press("Tab");
    const first = await s.page.evaluate(() => {
      const el = document.activeElement;
      const rect = el.getBoundingClientRect();
      return { cls: el.className, text: el.textContent, href: el.getAttribute("href"), visible: rect.top >= 0 && rect.left >= 0 && Number(getComputedStyle(el).opacity) === 1 };
    });
    eq([first.cls, first.text, first.href, first.visible], ["skip-link", lang === "en" ? "Skip to content" : "Preskoči na vsebino", "#main", true], `${lang} skip link first focus`);
    const hashBefore = await s.page.evaluate(() => location.hash);
    await s.page.keyboard.press("Enter");
    eq(await s.page.evaluate(() => [document.activeElement.id, location.hash]), ["main", hashBefore], `${lang} skip link moves focus without mutating hash`);
    eq([await s.page.locator(".theme-toggle").getAttribute("aria-label"), await s.page.locator(".theme-toggle").getAttribute("aria-pressed")], [lang === "en" ? "Theme" : "Tema", theme === "omega" ? "true" : "false"], `${lang} theme attrs`);
    eq(await s.page.$$eval(".language-toggle button", items => items.map(b => [b.getAttribute("aria-label"), b.getAttribute("lang")])), [["English", "en"], ["Slovenščina", "sl"]], `${lang} language button attrs`);
  }
  await s.close();
});

test("V8", "Tooltips stay inside the screen at 800, 390 and 320 px", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 390, h: 844, reduced: true });
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(s.page, "sl");
    for (const [w, h] of [[800, 844], [390, 844], [320, 568]]) {
      await s.page.setViewportSize({ width: w, height: h });
      await s.page.waitForTimeout(40);
      const triggers = await s.page.locator(".header-link:visible, .theme-toggle, #index a").count();
      for (let i = 0; i < triggers; i++) {
        const el = s.page.locator(".header-link:visible, .theme-toggle, #index a").nth(i);
        await el.scrollIntoViewIfNeeded();
        await el.hover();
        await s.page.waitForTimeout(25);
        const box = await el.locator(".tip").evaluate(tip => {
          const r = tip.getBoundingClientRect();
          return { left: r.left, right: r.right, innerWidth, text: tip.textContent };
        });
        check(box.left >= 0 && box.right <= box.innerWidth + 0.5, `${theme} ${lang} ${w} hover tip clipped: ${JSON.stringify(box)}`);
        await el.evaluate(node => node.focus({ focusVisible: true }));
        await s.page.waitForTimeout(25);
        const fBox = await el.locator(".tip").evaluate(tip => {
          const r = tip.getBoundingClientRect();
          return { left: r.left, right: r.right, innerWidth, text: tip.textContent };
        });
        check(fBox.left >= 0 && fBox.right <= fBox.innerWidth + 0.5, `${theme} ${lang} ${w} focus tip clipped: ${JSON.stringify(fBox)}`);
      }
    }
  }
  await s.close();
});

test("V9", "omega.css has no CSS nesting and fits budget", ["repo"], async () => {
  const raw = readFileSync(join(ROOT, "omega.css"), "utf8");
  check(Buffer.byteLength(raw, "utf8") <= 40960, "omega.css exceeds 40 kB");
  const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, "");
  check(!stripped.includes("&"), "omega.css still contains & nesting selector");
  const splitTopLevel = str => {
    const out = [];
    let depth = 0, start = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === "(") depth++;
      else if (str[i] === ")") depth--;
      else if (str[i] === "," && depth === 0) {
        out.push(str.slice(start, i));
        start = i + 1;
      }
    }
    out.push(str.slice(start));
    return out;
  };
  const stack = [];
  let buf = "";
  const nonOmegaSelectors = [];
  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    if (ch === "{") {
      const header = buf.trim();
      buf = "";
      const isAtContainer = /^@(media|supports|keyframes)\b/i.test(header);
      const isFontFace = /^@font-face\b/i.test(header);
      if (stack.at(-1) === "rule") throw new Error(`Nested rule inside rule in omega.css: ${header.slice(0, 80)}`);
      if (!isAtContainer && !isFontFace) {
        if (stack.length === 0 || /^@(media|supports)\b/i.test(stack.at(-1))) {
          for (const part of splitTopLevel(header)) {
            if (!part.trim().startsWith('html[data-theme="omega"]')) nonOmegaSelectors.push(part.trim().slice(0, 60));
          }
        }
      }
      stack.push(isAtContainer ? header : "rule");
    } else if (ch === "}") {
      buf = "";
      stack.pop();
    } else if (ch === ";") {
      buf = "";
    } else {
      buf += ch;
    }
  }
  eq(stack, [], "unbalanced braces in omega.css");
  eq(nonOmegaSelectors, [], "selectors in omega.css missing html[data-theme=\"omega\"] prefix");
});

test("V10", "Zero English leaked in SL mode across all interactive states", THEMES, async theme => {
  const s = await open({ hash: hashFor("sl", theme) });
  await expandInfo(s.page);
  for (const id of IDS) await s.page.locator(`#${id} .level-toggle button`).nth(1).click();
  await s.page.locator("#number-answer").fill("1800");
  const blobs = [];
  const collect = async () => {
    blobs.push(await s.page.evaluate(() => {
      const texts = [document.body.innerText, document.querySelector(".skip-link")?.textContent || ""];
      const attrs = [...document.querySelectorAll("[aria-label]")].filter(el => !el.matches('[data-focus="language-en"]')).map(el => el.getAttribute("aria-label"));
      return `${texts.join("\n")}\n${attrs.join("\n")}`;
    }));
  };
  for (const idx of [0, 1, 2, 3, 4]) {
    await s.page.locator(`#if input[name="if-driver"][value="${idx}"]`).check();
    await collect();
  }
  const combined = blobs.join("\n");
  const slFlat = new Map(flat(sl));
  const leaked = flat(en).filter(([key, value]) => typeof value === "string" && value.length > 3 && !/^https?:|^\[/.test(value) && !key.endsWith(".url") && slFlat.get(key) !== value && showsText(combined, value)).map(([key, value]) => `${key}=${value}`);
  eq(leaked, [], `${theme} English strings in SL`);
  await s.close();
});

// ---------- Mark VI ----------
test("VI1", "Active room tracks bottom (#if) and top (#intro) cleanly", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1280, h: 800, reduced: true });
  await s.page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
  await s.page.waitForTimeout(250);
  eq(await s.page.evaluate(() => [document.querySelector("#index a[aria-current]")?.dataset.room || null, document.querySelector(".room[data-current]")?.id || null]), ["if", "if"], `${theme} bottom active room`);
  await s.page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await s.page.waitForTimeout(250);
  eq(await s.page.evaluate(() => [document.querySelector("#index a[aria-current]")?.dataset.room || null, document.querySelector(".room[data-current]")?.id || null]), ["intro", "intro"], `${theme} top active room`);
  await s.close();
});

test("VI2", "Deep-linked rooms load immediately visible without entrance fade", THEMES, async theme => {
  for (const [lang, room] of [["en", "grid"], ["sl", "if"]]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "no-preference" });
    const page = await context.newPage();
    await page.goto(`${BASE}/${hashFor(lang, theme, room)}`);
    await page.waitForSelector("#gallery .specimen");
    const r = await page.evaluate(id => {
      const el = document.getElementById(id);
      return {
        opacity: getComputedStyle(el).opacity,
        ready: el.classList.contains("entrance-ready"),
        top: Math.round(el.getBoundingClientRect().top)
      };
    }, room);
    eq([r.opacity, r.ready], ["1", false], `${theme} #${lang}/${room} immediate visibility`);
    check(Math.abs(r.top) < 60, `${theme} #${lang}/${room} scroll top ${r.top}`);
    await context.close();
  }
});

test("VI3", "Hashchange with theme + room switch preserves answers and avoids scroll race", ["-"], async () => {
  const s = await open({ hash: "#sl/midnight", w: 1280, h: 800 });
  await s.page.locator('#single input[value="2"]').check();
  await s.page.evaluate(() => { location.hash = "#en/grid/omega"; });
  await s.page.waitForFunction(() => Math.abs(document.getElementById("grid").getBoundingClientRect().top) < 60, null, { timeout: 2500 });
  const r = await s.page.evaluate(() => ({
    theme: document.documentElement.dataset.theme || "midnight",
    lang: document.documentElement.lang,
    gridTop: Math.round(document.getElementById("grid").getBoundingClientRect().top),
    single: [...document.querySelectorAll('input[name="single"]')].findIndex(i => i.checked)
  }));
  eq([r.theme, r.lang, r.single], ["omega", "en", 2], "hashchange theme, lang, and answer");
  check(Math.abs(r.gridTop) < 60, `hashchange #en/grid/omega top ${r.gridTop}`);
  await s.page.locator(".theme-toggle").click();
  await s.page.locator(".theme-toggle").click();
  await s.page.waitForTimeout(450);
  const rapid = await s.page.evaluate(() => ({
    theme: document.documentElement.dataset.theme || "midnight",
    pressed: document.querySelector(".theme-toggle").getAttribute("aria-pressed"),
    omegaActive: Boolean(window.omega?.active),
    hash: location.hash
  }));
  check((rapid.theme === "omega") === (rapid.pressed === "true") && (rapid.theme === "omega") === rapid.omegaActive && rapid.hash === "#en/grid", `rapid double theme toggle ${JSON.stringify(rapid)}`);
  await s.close();
});

test("VI4", "Visible header and #index tooltips are never occluded at 800, 390 and 320 px", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme), w: 390, h: 844, reduced: true });
    for (const [w, h] of [[800, 844], [390, 844], [320, 568]]) {
      await s.page.setViewportSize({ width: w, height: h });
      await s.page.waitForTimeout(40);
      const count = await s.page.locator(".header-link:visible, .theme-toggle, #index a").count();
      for (let i = 0; i < count; i++) {
        const el = s.page.locator(".header-link:visible, .theme-toggle, #index a").nth(i);
        await el.scrollIntoViewIfNeeded();
        await el.hover();
        await s.page.waitForTimeout(30);
        const hit = await el.evaluate(node => {
          const tip = node.querySelector(".tip");
          const r = tip.getBoundingClientRect();
          const cx = Math.min(Math.max((r.left + r.right) / 2, 1), innerWidth - 1);
          const cy = Math.min(Math.max((r.top + r.bottom) / 2, 1), innerHeight - 1);
          tip.style.pointerEvents = "auto";
          const topEl = document.elementFromPoint(cx, cy);
          tip.style.pointerEvents = "";
          return { op: Number(getComputedStyle(tip).opacity), ok: topEl === tip, hit: topEl ? `${topEl.tagName}.${topEl.className}` : "null", label: node.className || node.dataset.room };
        });
        check(hit.op >= 0.99 && hit.ok, `${theme} ${lang} ${w} tip occluded: ${JSON.stringify(hit)}`);
      }
      await s.page.mouse.move(0, 0);
    }
    await s.close();
  }
});

test("VI5", "PC grid table on 390/320 wraps cleanly without mid-word breaks or page overflow", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme), w: 390, h: 844, reduced: true });
    for (const [w, h] of [[390, 844], [320, 568]]) {
      await s.page.setViewportSize({ width: w, height: h });
      await s.page.waitForTimeout(40);
      await s.page.locator("#grid .card-top .pill-group button").first().click();
      await s.page.waitForTimeout(50);
      const res = await s.page.evaluate(() => {
        const breaks = [];
        for (const el of document.querySelectorAll("#grid .grid-table th")) {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            for (const m of node.textContent.matchAll(/[^\s/-]+/gu)) {
              if (m[0].length < 2) continue;
              const range = document.createRange();
              range.setStart(node, m.index);
              range.setEnd(node, m.index + m[0].length);
              const tops = [...new Set([...range.getClientRects()].filter(r => r.width > 0.5 && r.height > 0.5).map(r => Math.round(r.top)))];
              if (tops.length > 1) breaks.push(m[0]);
            }
          }
        }
        return { scroll: document.documentElement.scrollWidth <= innerWidth, breaks };
      });
      check(res.scroll, `${theme} ${lang} ${w} page horizontal overflow`);
      eq(res.breaks, [], `${theme} ${lang} ${w} grid PC mid-word breaks`);
    }
    await s.close();
  }
});

test("VI6", "Hovering a footer link does not double-dim links in other paragraphs", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1280, h: 800, reduced: true });
  await s.page.locator("footer p:first-child a").first().scrollIntoViewIfNeeded();
  await s.page.locator("footer p:first-child a").first().hover();
  const dims = await s.page.evaluate(() => {
    const eff = el => {
      let op = 1, br = 1;
      for (let n = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        op *= Number(cs.opacity);
        for (const m of cs.filter.matchAll(/brightness\(([\d.]+)\)/g)) br *= Number(m[1]);
      }
      return { op, br };
    };
    return {
      hovered: eff(document.querySelector("footer p:first-child a")),
      sameP: eff(document.querySelectorAll("footer p:first-child a")[1]),
      otherP: eff(document.querySelector("footer p:nth-child(2) a"))
    };
  });
  check(dims.hovered.op >= 0.99 && Math.abs(dims.hovered.br - 1) <= 0.01, `${theme} hovered link ${JSON.stringify(dims.hovered)}`);
  check(Math.abs(dims.sameP.op - 0.94) <= 0.02 && Math.abs(dims.sameP.br - 0.99) <= 0.02, `${theme} same-p sibling ${JSON.stringify(dims.sameP)}`);
  check(Math.abs(dims.otherP.op - 0.94) <= 0.02 && Math.abs(dims.otherP.br - 0.99) <= 0.02, `${theme} other-p link ${JSON.stringify(dims.otherP)}`);
  await s.close();
});

test("VI7", "Omega live reduced-motion stops starfield and pointerleave clears sheen", ["omega"], async () => {
  const s = await open({ hash: "#en/omega", w: 1280, h: 800 });
  check(await s.page.evaluate(() => window.omega?.running === true), "omega running before reduce");
  await s.page.emulateMedia({ reducedMotion: "reduce" });
  await s.page.waitForTimeout(250);
  check(await s.page.evaluate(() => window.omega?.running === false), "omega stopped after live reduce");
  await s.close();

  const s2 = await open({ hash: "#en/omega", w: 1280, h: 800 });
  await s2.page.locator("#intro .specimen").hover();
  await s2.page.waitForTimeout(60);
  check(await s2.page.evaluate(() => Boolean(document.querySelector("#intro .specimen").style.getPropertyValue("--mx"))), "sheen --mx set on hover");
  await s2.page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent("pointerleave")));
  await s2.page.waitForTimeout(50);
  eq(await s2.page.evaluate(() => document.querySelector("#intro .specimen").style.getPropertyValue("--mx")), "", "sheen --mx cleared on pointerleave");
  await s2.close();
});

test("VI8", "Omega mobile language toggle sliding thumb aligns with 2px padding", ["omega"], async () => {
  const s = await open({ hash: "#en/omega", w: 390, h: 844, reduced: true });
  const r = await s.page.evaluate(() => {
    const before = getComputedStyle(document.querySelector(".language-toggle"), "::before");
    return { top: before.top, left: before.left, width: parseFloat(before.width) };
  });
  eq([r.top, r.left], ["2px", "2px"], "mobile language thumb offset");
  check(Math.abs(r.width - 64) <= 0.5, `mobile language thumb width ${r.width}`);
  await s.close();
});

test("VI9", "Document title exists and number input sets aria-invalid when out of range", THEMES, async theme => {
  const html = readFileSync(join(ROOT, "index.html"), "utf8");
  check(html.includes("<title>1KA First Look</title>"), "index.html missing <title>");
  const s = await open({ hash: hashFor("en", theme, "number"), reduced: true });
  const input = s.page.locator("#number-answer");
  eq(await input.getAttribute("aria-invalid"), null, `${theme} initial aria-invalid`);
  await input.fill("1800");
  eq(await input.getAttribute("aria-invalid"), "true", `${theme} invalid aria-invalid`);
  await setLang(s.page, "sl");
  eq(await input.getAttribute("aria-invalid"), "true", `${theme} invalid persists across lang`);
  await s.page.locator("#number-answer").fill("1990");
  eq(await s.page.locator("#number-answer").getAttribute("aria-invalid"), null, `${theme} cleared aria-invalid`);
  await s.close();
});

test("W1", "Slovenian mode: no visible text in any state contains x or X", THEMES, async theme => {
  const s = await open({ hash: hashFor("sl", theme), w: 1280, h: 800 });
  await expandInfo(s.page);
  const seen = new Set();
  const scan = async tag => {
    const text = await s.page.evaluate(() => [document.title, document.body.innerText, ...[...document.querySelectorAll("[aria-label],[title]")].flatMap(e => [e.getAttribute("aria-label"), e.getAttribute("title")]), ...[...document.querySelectorAll("input[type=text],textarea")].map(e => e.getAttribute("placeholder"))].filter(Boolean).join("\n"));
    for (const line of text.split("\n")) if (/x/i.test(line) && !seen.has(line)) { seen.add(line); throw new Error(`${tag}: Slovenian text contains x: ${JSON.stringify(line)}`); }
  };
  await scan("initial");
  for (const id of IDS) {
    // every toggle in the room, in both positions
    const groups = await s.page.locator(`#${id} .pill-group`).count();
    for (let g = 0; g < groups; g++) {
      const buttons = await s.page.locator(`#${id} .pill-group`).nth(g).locator("button").count();
      for (let b = 0; b < buttons; b++) {
        await s.page.locator(`#${id} .pill-group`).nth(g).locator("button").nth(b).click();
        await scan(`${id} toggle ${g}/${b}`);
      }
    }
    for (const lvl of [1, 0]) { await s.page.locator(`#${id} .level-toggle button`).nth(lvl).click(); await scan(`${id} level ${lvl}`); }
  }
  // answer states: None ticked, each drink, invalid year
  await s.page.locator('#multi input[type="checkbox"]').nth(5).check(); await scan("multi None");
  for (let i = 0; i < 5; i++) { await s.page.locator(`#if input[name="if-driver"][value="${i}"]`).check(); await scan(`if drink ${i}`); }
  await s.page.locator('#if input[name="if-driver"][value="0"]').check();
  await s.page.locator('input[name="if-follow-coffee"]').nth(3).check(); await scan("if coffee None");
  await s.page.locator("#number-answer").fill("1800"); await scan("number error");
  // every Slovenian string shipped in the data, except URLs
  const strings = flat(sl).filter(([key, value]) => typeof value === "string" && !/\.(url|conditions|nameEn)$/.test(key) && !/^https?:/.test(value));
  for (const [key, value] of strings) check(!/x/i.test(value), `sl.json ${key} contains x: ${value}`);
  await s.close();
});

// ---------- Mark VII Step 2 (Glass) ----------
test("G1", "Omega glass tablet anatomy, quiet info/Midnight unchanged, card text >= 4.5:1", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1280, h: 800 });
  if (theme === "midnight") {
    const box = await s.page.locator("#single .specimen").boundingBox();
    await s.page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.2, { steps: 3 });
    await s.page.waitForTimeout(150);
    const m = await s.page.evaluate(() => {
      const card = document.querySelector("#single .specimen");
      return { tilt: card.hasAttribute("data-tilt"), tx: getComputedStyle(card).transform, rx: card.style.getPropertyValue("--rx") };
    });
    eq(m, { tilt: false, tx: "none", rx: "" }, "Midnight cards never tilt");
    await s.close();
    return;
  }
  await s.page.evaluate(() => document.getElementById("single").scrollIntoView({ behavior: "instant", block: "center" }));
  await s.page.waitForTimeout(200);
  const g = await s.page.evaluate(() => {
    const card = document.querySelector("#single .specimen");
    const info = document.querySelector("#single .info");
    const cs = getComputedStyle(card), cb = getComputedStyle(card, "::before"), ca = getComputedStyle(card, "::after"), is = getComputedStyle(info);
    return {
      radius: cs.borderTopLeftRadius,
      shadows: cs.boxShadow.split(/,(?![^(]*\))/).length,
      hasInset: cs.boxShadow.includes("inset"),
      beforeGradCount: (cb.backgroundImage.match(/radial-gradient/g) || []).length,
      afterPad: ca.paddingTop,
      afterBorder: ca.content !== "none",
      infoQuiet: is.boxShadow === "none" && is.borderTopWidth === "1px" && getComputedStyle(info, "::before").content === "none",
      bfCount: [...document.querySelectorAll("body *")].filter(el => {
        const st = getComputedStyle(el); const r = el.getBoundingClientRect();
        return st.backdropFilter !== "none" && r.bottom > 0 && r.top < innerHeight && r.width > 0;
      }).length
    };
  });
  check(g.radius === "24px" && g.shadows >= 8 && g.hasInset && g.beforeGradCount >= 2 && g.afterBorder && parseFloat(g.afterPad) >= 2 && g.infoQuiet && g.bfCount <= 4, `Omega glass anatomy: ${JSON.stringify(g)}`);

  // Strict >= 4.5:1 check for ALL text elements inside .specimen (including large titles and stems)
  const smallAudit = await contrastAudit(s.page, ".specimen .note,.specimen .option-label span,.specimen .hint,.specimen .grid-table th,.specimen .if-badge,.specimen .pill-group button");
  check(smallAudit.count > 0 && smallAudit.ratio >= 4.5, `card body contrast ${smallAudit.ratio.toFixed(2)} < 4.5 (${smallAudit.what})`);

  // Also enforce >= 4.5:1 strictly on large card titles, legends, stems, and intro copy
  let worstLarge = { ratio: Infinity, what: "" };
  const positions = await s.page.evaluate(() => [...document.querySelectorAll(".room")].map(room => room.offsetTop + room.offsetHeight / 2 - innerHeight / 2));
  for (const top of positions) {
    await s.page.evaluate(t => window.scrollTo({ top: t, behavior: "instant" }), top);
    await s.page.waitForTimeout(300);
    const items = await s.page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll(".specimen .card-title,.specimen legend,.specimen .question-title,.specimen .intro-copy")) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4 || rect.bottom < 0 || rect.top > innerHeight) continue;
        const style = getComputedStyle(el);
        const node = [...el.childNodes].find(c => c.nodeType === 3 && c.textContent.trim());
        if (!node) continue;
        let fade = 1;
        for (let n = el; n; n = n.parentElement) { const v = Number(getComputedStyle(n).opacity); if (v > 0 && v < 1) fade *= v; }
        const parts = style.color.match(/[\d.]+/g);
        const alpha = (parts.length > 3 ? Number(parts[3]) : 1) * fade;
        const range = document.createRange(); range.selectNodeContents(node);
        const box = [...range.getClientRects()].find(l => l.width > 2 && l.height > 2) || rect;
        const x = Math.max(box.left, 0), y = Math.max(box.top, 0);
        const w = Math.min(box.right, innerWidth) - x, h = Math.min(box.bottom, innerHeight) - y;
        if (w >= 4 && h >= 4) out.push({ rect: { x, y, w, h }, color: `rgba(${parts.slice(0, 3).join(",")}, ${alpha})`, what: `${el.className} "${el.textContent.trim().slice(0, 20)}"` });
      }
      return out;
    });
    if (!items.length) continue;
    const hide = await s.page.addStyleTag({ content: "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}" });
    await s.page.waitForTimeout(60);
    const samples = await samplePixels(s.page, items.map(i => i.rect));
    await hide.evaluate(n => n.remove());
    items.forEach((item, idx) => {
      const col = parseColor(item.color);
      for (const bg of samples[idx]) {
        const fg = col.rgb.map((v, i) => v * col.alpha + bg[i] * (1 - col.alpha));
        const val = ratio(fg, bg);
        if (val < worstLarge.ratio) worstLarge = { ratio: val, what: `${item.what} fg ${fg.map(Math.round)} bg ${bg}` };
      }
    });
  }
  console.log(`      G1 omega: card small min ${smallAudit.ratio.toFixed(2)}:1, card title/stem min ${worstLarge.ratio.toFixed(2)}:1 (${worstLarge.what})`);
  check(worstLarge.ratio >= 4.5, `card heading/stem contrast ${worstLarge.ratio.toFixed(2)} < 4.5 (${worstLarge.what})`);
  await s.close();
});

test("G2", "Omega mouse-only rAF tilt, sliding specular, gentle return, and exclusions", ["omega"], async () => {
  // 1. Desktop mouse hover -> tilts and specular slides -> gentle return on leave
  const s = await open({ hash: "#en/single/omega", w: 1280, h: 800 });
  await s.page.waitForFunction(() => window.omega?.active);
  await s.page.evaluate(() => document.getElementById("single").scrollIntoView({ behavior: "instant", block: "center" }));
  await s.page.waitForTimeout(150);
  const box = await s.page.locator("#single .specimen").boundingBox();
  await s.page.mouse.move(box.x + box.width * 0.85, box.y + box.height * 0.15, { steps: 4 });
  await s.page.waitForFunction(() => {
    const c = document.querySelector("#single .specimen");
    return c.hasAttribute("data-tilt") && parseFloat(c.style.getPropertyValue("--ry")) > 0.5;
  }, null, { timeout: 4000 });
  const hovered = await s.page.evaluate(() => {
    const c = document.querySelector("#single .specimen");
    return {
      rx: parseFloat(c.style.getPropertyValue("--rx")),
      ry: parseFloat(c.style.getPropertyValue("--ry")),
      gx: parseFloat(c.style.getPropertyValue("--gx")),
      tx: getComputedStyle(c).transform
    };
  });
  check(hovered.rx > 0.5 && hovered.ry > 0.5 && hovered.gx > 54 && hovered.tx.startsWith("matrix3d("), `tilt active: ${JSON.stringify(hovered)}`);
  await s.page.mouse.move(10, 400);
  await s.page.waitForTimeout(40);
  const returning = await s.page.evaluate(() => {
    const c = document.querySelector("#single .specimen");
    return { on: c.hasAttribute("data-tilt"), ry: parseFloat(c.style.getPropertyValue("--ry") || "0") };
  });
  check(returning.on && returning.ry > 0.05, `expected gentle return, got ${JSON.stringify(returning)}`);
  await s.page.waitForFunction(() => !document.querySelector("#single .specimen").hasAttribute("data-tilt"), null, { timeout: 4000 });
  eq(await s.page.evaluate(() => {
    const c = document.querySelector("#single .specimen");
    return [c.hasAttribute("data-tilt"), c.style.getPropertyValue("--rx"), getComputedStyle(c).transform];
  }), [false, "", "none"], "returned flat cleanly");

  // 2. Typing in fields suppresses tilt; blurring resumes it
  for (const [roomId, fieldSel] of [["text", "#text-answer"], ["number", "#number-answer"], ["multi", "#multi .other-input"]]) {
    await s.page.evaluate(id => document.getElementById(id).scrollIntoView({ behavior: "instant", block: "center" }), roomId);
    await s.page.waitForTimeout(100);
    await s.page.locator(fieldSel).click();
    await s.page.locator(fieldSel).type("1");
    const cb = await s.page.locator(`#${roomId} .specimen`).boundingBox();
    await s.page.mouse.move(cb.x + cb.width * 0.85, cb.y + cb.height * 0.2, { steps: 3 });
    await s.page.waitForTimeout(200);
    eq(await s.page.evaluate(id => {
      const c = document.querySelector(`#${id} .specimen`);
      return [c.hasAttribute("data-tilt"), getComputedStyle(c).transform];
    }, roomId), [false, "none"], `no tilt while typing in ${fieldSel}`);
  }
  await s.page.evaluate(() => document.activeElement?.blur?.());
  const mb = await s.page.locator("#multi .specimen").boundingBox();
  await s.page.mouse.move(mb.x + mb.width * 0.2, mb.y + mb.height * 0.2, { steps: 3 });
  await s.page.waitForFunction(() => document.querySelector("#multi .specimen").hasAttribute("data-tilt"), null, { timeout: 4000 });

  // 3. Synthetic touch pointermove never tilts
  await s.page.evaluate(() => {
    const c = document.querySelector("#multi .specimen");
    const r = c.getBoundingClientRect();
    c.dispatchEvent(new PointerEvent("pointermove", { pointerType: "touch", clientX: r.left + 40, clientY: r.top + 40, bubbles: true }));
  });
  await s.page.waitForTimeout(120);
  eq(await s.page.evaluate(() => document.querySelector("#multi .specimen").hasAttribute("data-tilt")), false, "touch pointer cancels tilt");
  await s.close();

  // 4. Reduced motion disables tilt
  const sr = await open({ hash: "#en/single/omega", w: 1280, h: 800, reduced: true });
  await sr.page.evaluate(() => document.getElementById("single").scrollIntoView({ behavior: "instant", block: "center" }));
  const rb = await sr.page.locator("#single .specimen").boundingBox();
  await sr.page.mouse.move(rb.x + rb.width * 0.85, rb.y + rb.height * 0.2, { steps: 3 });
  await sr.page.waitForTimeout(200);
  eq(await sr.page.evaluate(() => {
    const c = document.querySelector("#single .specimen");
    return [c.hasAttribute("data-tilt"), getComputedStyle(c).transform];
  }), [false, "none"], "no tilt with prefers-reduced-motion");
  await sr.close();

  // 5. Touch viewport context disables tilt
  const tCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const tPage = await tCtx.newPage();
  await tPage.goto(`${BASE}/#en/single/omega`);
  await tPage.waitForSelector("#gallery .specimen");
  await tPage.waitForFunction(() => window.omega?.active);
  const tb = await tPage.locator("#single .specimen").boundingBox();
  await tPage.touchscreen.tap(tb.x + tb.width * 0.8, tb.y + 30);
  await tPage.waitForTimeout(150);
  eq(await tPage.evaluate(() => {
    const c = document.querySelector("#single .specimen");
    return [c.hasAttribute("data-tilt"), getComputedStyle(c).transform];
  }), [false, "none"], "no tilt on touch device");
  await tCtx.close();
});

test("I1", "Disabled controls: not-allowed cursor, distinct look, no hover highlight", THEMES, async theme => {
  const s = await open({ hash: `#en/multi/${theme}`, w: 1280, h: 800 });
  const enabledInput = await s.page.$eval("#multi .other-input", el => {
    const st = getComputedStyle(el);
    return { bgImg: st.backgroundImage, bgCol: st.backgroundColor };
  });
  await s.page.locator('#multi input[type="checkbox"]').last().click();
  await s.page.waitForFunction(() => document.querySelector("#multi .other-input")?.disabled === true);
  const dis = await s.page.evaluate(() => {
    const cb = document.querySelector('#multi input[type="checkbox"]:disabled');
    const txt = document.querySelector("#multi .other-input");
    const cbSt = getComputedStyle(cb);
    const txtSt = getComputedStyle(txt);
    return {
      cbCursor: cbSt.cursor,
      txtCursor: txtSt.cursor,
      txtBgImg: txtSt.backgroundImage,
      txtBgCol: txtSt.backgroundColor
    };
  });
  eq(dis.cbCursor, "not-allowed", `${theme} disabled checkbox cursor`);
  eq(dis.txtCursor, "not-allowed", `${theme} disabled text input cursor`);
  check(dis.txtBgImg !== enabledInput.bgImg || dis.txtBgCol !== enabledInput.bgCol, `${theme} disabled text input look unchanged`);
  await s.page.locator("#multi .option-row:has(input:disabled)").first().hover();
  await s.page.waitForTimeout(80);
  const rowHover = await s.page.$eval("#multi .option-row:has(input:disabled)", row => ({
    bgCol: getComputedStyle(row).backgroundColor,
    bgImg: getComputedStyle(row).backgroundImage,
    sweep: getComputedStyle(row, "::after").animationName
  }));
  check(rowHover.bgCol === "rgba(0, 0, 0, 0)" || rowHover.bgCol === "transparent", `${theme} disabled row hover background ${rowHover.bgCol}`);
  eq([rowHover.bgImg, rowHover.sweep], ["none", "none"], `${theme} disabled row hover sheen`);
  await s.close();
});

test("I2", "320px brand touch target >= 44px in EN/SL and no dead .hero-subline CSS", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: `#${lang}/${theme}`, w: 320, h: 568 });
    const metrics = await s.page.evaluate(() => ({
      brandH: document.querySelector(".brand").getBoundingClientRect().height,
      overflow: document.documentElement.scrollWidth > innerWidth
    }));
    check(metrics.brandH >= 44, `${theme}/${lang} 320px .brand height ${metrics.brandH} < 44`);
    check(!metrics.overflow, `${theme}/${lang} 320px horizontal overflow`);
    await s.close();
  }
  const css = readFileSync(join(ROOT, "style.css"), "utf8");
  check(!/\.hero-subline\b/.test(css), "dead .hero-subline selector remains in style.css");
});

test("I3", "Strict backdrop-filter budget across elements and ::before/::after", THEMES, async theme => {
  const s = await open({ hash: `#en/${theme}`, w: 1280, h: 800 });
  if (theme === "omega") await s.page.waitForFunction(() => window.omega?.active);
  const pillBlurs = await s.page.evaluate(() => [
    ...[...document.querySelectorAll(".header-link")].map(el => getComputedStyle(el, "::before").backdropFilter),
    getComputedStyle(document.querySelector(".theme-toggle"), "::before").backdropFilter
  ]);
  check(pillBlurs.every(v => v === "none"), `${theme} header/theme ::before pills must have no blur: ${JSON.stringify(pillBlurs)}`);
  const countVisibleBlurs = () => s.page.evaluate(() => {
    let count = 0;
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.width <= 0 || r.height <= 0) continue;
      for (const pseudo of [null, "::before", "::after"]) {
        const bf = getComputedStyle(el, pseudo).backdropFilter;
        if (bf && bf !== "none") count++;
      }
    }
    return count;
  });
  const counts = [await countVisibleBlurs()];
  for (const id of IDS) {
    await s.page.evaluate(roomId => document.getElementById(roomId).scrollIntoView({ behavior: "instant" }), id);
    await s.page.waitForTimeout(80);
    counts.push(await countVisibleBlurs());
  }
  const peak = Math.max(...counts);
  if (theme === "omega") check(peak <= 4, `Omega visible backdrop-filter count ${JSON.stringify(counts)} exceeded 4`);
  else eq(peak, 0, `Midnight visible backdrop-filter count ${JSON.stringify(counts)} must be 0`);
  await s.close();
});

test("R1", "Keyboard navigation, year editing and language return", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 390, h: 844, reduced: true });
  const { page } = s;
  await page.locator('#index [data-room="number"]').focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  const input = page.locator("#number-answer");
  check(await input.evaluate(el => el === document.activeElement && el.getBoundingClientRect().top < innerHeight), "Tab should reach the visible year field");
  const status = page.locator("#number-status");
  for (const digit of "1990") {
    await page.keyboard.press(digit);
    eq(await status.textContent(), "", "no warning during valid year entry");
    eq(await input.getAttribute("aria-invalid"), null, "partial year is not marked invalid");
  }
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Tab");
  eq(await status.textContent(), en.ui.numberRangeError, "incomplete year on blur");
  await input.fill("1990");
  await setLang(page, "sl");
  eq(await input.inputValue(), "1990", "answer retained");
  eq(await page.evaluate(() => [document.documentElement.lang, document.activeElement.id]), ["sl", "number-title"], "focus returned to translated example");
  const bounds = await input.boundingBox();
  check(bounds.y >= 0 && bounds.y + bounds.height <= 844, "translated year field in view");
  await page.locator("#text-answer").fill("coffee");
  await setLang(page, "en");
  eq(await page.evaluate(() => document.activeElement.id), "text-title", "recent interaction takes priority over an older link");
  await s.close();
});

test("R2", "Short desktop windows keep all navigation links reachable", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1200, h: 320, reduced: true });
  await s.page.locator("#index").evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }));
  const visible = await s.page.$$eval("#index a", links => links.filter(link => {
    const r = link.getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
  }).length);
  eq(visible, IDS.length, "all seven links fit");
  await s.close();
});

test("R3", "Missing startup data shows a localized retry even without translations", ["en", "sl"], async lang => {
  const page = await browser.newPage();
  const url = lang === "en" ? "**/specimens.json" : "**/sl.json";
  await page.route(url, route => route.fulfill({ status: 503, body: "" }));
  await page.goto(`${BASE}/#${lang}/grid`);
  const retry = page.locator("#hero button");
  await retry.waitFor({ timeout: 5000 });
  eq(await retry.textContent(), lang === "sl" ? "Poskusi znova" : "Try again", "localized retry");
  check(await page.locator("#hero [role=alert]").isVisible(), "load error is visible");
  await page.unroute(url);
  await retry.click();
  await page.waitForSelector("#grid .specimen");
  eq(await page.locator("html").getAttribute("lang"), lang, "retry preserves language");
  await page.close();
});

test("R4", "A failed language request can be retried without losing answers", ["-"], async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/sl.json", route => route.fulfill({ status: 503, body: "" }));
  await page.goto(`${BASE}/#en/text`);
  await page.locator("#text-answer").fill("coffee");
  await setLang(page, "sl");
  await page.waitForSelector("#language-error:not(:empty)", { timeout: 5000 });
  eq(await page.locator("html").getAttribute("lang"), "en", "keep current language");
  await page.unroute("**/sl.json");
  await setLang(page, "sl");
  await page.waitForSelector("html[lang=sl]");
  eq(await page.locator("#text-answer").inputValue(), "coffee", "answer retained after retry");
  eq(await page.locator("#language-error").textContent(), "", "error cleared");
  eq(errors, [], "no unhandled rejection");
  await page.close();
});

test("XQA1", "Grid focus survives responsive changes and tea Other preserves an inactive draft", THEMES, async theme => {
  const { page, close } = await open({ hash: hashFor("en", theme, "grid"), w: 640, reduced: true });
  const answer = page.locator('#grid [data-focus="grid-1-1"]');
  await answer.focus();
  await page.keyboard.press("Space");
  for (const [width, layout] of [[580, ".phone-frame"], [640, ".grid-table"]]) {
    await page.setViewportSize({ width, height: 800 });
    await page.locator(`#grid ${layout}`).waitFor();
    check(await answer.evaluate(el => el.checked && el === document.activeElement), `grid selection and focus at ${width}px`);
  }
  await page.locator('input[name="if-driver"]').nth(1).check();
  const tea = page.locator('input[name="if-follow-tea"]');
  const field = page.locator("#if .other-input");
  await field.fill("rooibos");
  await tea.first().check();
  eq(await field.inputValue(), "", "inactive tea draft is hidden");
  await tea.last().check();
  eq(await field.inputValue(), "rooibos", "tea draft returns when Other is reselected");
  await close();
});

test("XQA2", "Theme tip clears header links, Escape dismisses it, modified links keep browser defaults", THEMES, async theme => {
  const { page, close } = await open({ hash: hashFor("en", theme), w: 320, h: 568, reduced: true });
  const tip = page.locator(".theme-toggle .tip");
  await page.locator(".theme-toggle").hover();
  await page.waitForFunction(() => getComputedStyle(document.querySelector(".theme-toggle .tip")).opacity === "1");
  check(await tip.evaluate(el => {
    const t = el.getBoundingClientRect();
    return [...document.querySelectorAll(".header-link")].every(link => {
      const r = link.getBoundingClientRect();
      return !r.width || t.top >= r.bottom || t.bottom <= r.top || t.left >= r.right || t.right <= r.left;
    });
  }), "theme tooltip must not cover visible external links");
  await page.keyboard.press("Escape");
  await tip.waitFor({ state: "hidden", timeout: 2000 });
  const intercepted = await page.evaluate(() => {
    const failed = [];
    for (const selector of [".brand", ".scroll-cue", '#index a[data-room="grid"]']) {
      const link = document.querySelector(selector);
      for (const key of ["ctrlKey", "metaKey", "shiftKey", "altKey", "middle"]) {
        const type = key === "middle" ? "auxclick" : "click";
        // Observe the application's decision, then suppress the actual new tab or download.
        window.addEventListener(type, event => {
          if (event.defaultPrevented) failed.push([selector, key]);
          event.preventDefault();
        }, { once: true });
        link.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: key === "middle" ? 1 : 0, [key]: true }));
      }
    }
    return failed;
  });
  eq(intercepted, [], "modified link activations intercepted");
  await close();
});

test("XAWidth", "Horizontal layout depends on actual room for two answers", THEMES, async theme => {
  for (const lang of ["en", "sl"]) {
    const s = await open({ hash: hashFor(lang, theme, "multi"), reduced: true, w: 320, h: 800 });
    const h = s.page.locator('[data-focus="multi-layout-horizontal"]');
    const hint = s.page.locator("#multi-layout-hint");
    eq(await h.getAttribute("aria-disabled"), "true", "multi cannot fit two answers");
    eq(await s.page.locator('[data-focus="single-layout-horizontal"]').getAttribute("aria-disabled"), null, "single fits at the same width");
    await h.evaluate(el => el.click());
    check(await hint.isVisible(), "interaction explains why horizontal is unavailable");
    eq(await hint.textContent(), (lang === "en" ? en : sl).ui.horizontalHint, "translated explanation");
    eq(await h.getAttribute("aria-pressed"), "false", "vertical retained");
    await h.press("Escape");
    check(await hint.isHidden(), "Escape dismisses the explanation");
    await s.page.setViewportSize({ width: 390, height: 800 });
    await s.page.waitForSelector('[data-focus="multi-layout-horizontal"]:not([aria-disabled])');
    await h.click();
    check(await s.page.locator("#multi .options.horizontal").isVisible(), "horizontal works after widening");
    await s.page.setViewportSize({ width: 320, height: 800 });
    await s.page.waitForSelector('[data-focus="multi-layout-horizontal"][aria-disabled="true"]');
    eq(await h.getAttribute("aria-pressed"), "false", "fall back to vertical when all choices wrap");
    await h.press("Enter");
    check(await hint.isVisible(), "keyboard activation explains unavailable layout");
    await s.close();
  }
});

test("XB1", "Independent information panels preserve focus, settings and language state", THEMES, async theme => {
  const s = await open({ hash: hashFor("en", theme), w: 1280, h: 800, reduced: true });
  const { page } = s;
  eq(await page.locator(".info-toggle[aria-expanded=false]").count(), 7, "details start collapsed");
  eq(await page.locator(".info-details:visible").count(), 0, "details hidden");
  eq(await page.locator(".info > .section-label:visible").allTextContents(), IDS.map(() => en.ui.what), "What it is stays visible");
  await page.locator(".scroll-cue").click();
  eq(await page.evaluate(() => document.activeElement.id), "single-title", "first question gets focus");
  const button = page.locator("#single .info-toggle");
  await button.focus();
  const top = () => page.locator("#single .specimen").evaluate(el => el.getBoundingClientRect().top);
  const y = await top();
  await page.keyboard.press("Enter");
  eq(await top(), y, "opening information leaves the example in place");
  await page.locator("#single .level-toggle button").last().click();
  await page.locator("#multi .info-toggle").click();
  await setLang(page, "sl");
  await page.locator(".theme-toggle").click();
  await page.waitForFunction(old => (document.documentElement.dataset.theme || "midnight") !== old, theme);
  eq(await page.locator(".info-details:visible").count(), 2, "independent open panels survive both switches");
  eq(await button.textContent(), sl.ui.details, "translated disclosure");
  eq(await page.locator("#single .level-toggle button").last().getAttribute("aria-pressed"), "true", "advanced selection retained");
  await button.press("Space");
  eq(await page.locator(".info-details:visible").count(), 1, "only the requested panel closed");
  await s.close();
});

test("XB2", "Compact header and partially collapsed information on phones", THEMES, async theme => {
  const s = await open({ hash: hashFor("sl", theme), w: 320, h: 568, reduced: true });
  const { page } = s;
  const menu = page.locator(".links-toggle");
  eq(await page.locator(".header-link:visible").count(), 0, "links tucked away");
  await menu.press("Enter");
  eq(await page.locator(".header-link:visible").count(), 4, "all destinations available");
  await page.keyboard.press("Tab");
  check(await page.locator(".header-link").first().evaluate(el => el === document.activeElement), "Tab reaches first external link");
  await page.keyboard.press("Escape");
  check(await menu.evaluate(el => el === document.activeElement && el.getAttribute("aria-expanded") === "false"), "Escape closes and returns focus");
  await menu.click();
  await page.locator("h1").click();
  eq(await menu.getAttribute("aria-expanded"), "false", "outside click dismisses links");
  eq(await page.locator(".hero-privacy").innerText(), sl.ui.tryPrivacy, "privacy reassurance");
  eq(await page.locator(".info-details:visible").count(), 0, "starts partially collapsed on mobile");
  await page.locator("#if .info-toggle").click();
  check(await page.locator("#if .manual a").isVisible(), "manual accessible");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "expanded content fits");
  await s.close();
});

// ---------- Mark XI ----------
test("XI1", "All seven titles have at least 4.5:1 contrast on their rendered cards", THEMES, async theme => {
  for (const [w, lang] of [[1280, "en"], [320, "sl"]]) {
    const { page, close } = await open({ hash: hashFor(lang, theme), w, h: 800, reduced: true });
    await page.evaluate(() => document.fonts.ready);
    let minimum = Infinity;
    for (const id of IDS) {
      const title = page.locator(`#${id} .card-title`);
      await title.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await page.waitForSelector(`#${id}[data-current]`, { timeout: 2500 });
      eq(await page.locator("#index [aria-current]").getAttribute("data-room"), id, "navigation matches centered title");
      const { color, rects } = await title.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return { color: getComputedStyle(el).color, rects: [...range.getClientRects()].map(r => ({ x: r.x, y: r.y, w: r.width, h: r.height })) };
      });
      const hide = await page.addStyleTag({ content: ".card-title{visibility:hidden!important}" });
      const samples = (await samplePixels(page, rects)).flat();
      await hide.evaluate(el => el.remove());
      const worst = Math.min(...samples.map(bg => ratio(parseColor(color).rgb, bg)));
      check(samples.length && worst >= 4.5, `${w}px ${id} title contrast ${worst.toFixed(2)}`);
      minimum = Math.min(minimum, worst);
    }
    console.log(`      XI1 ${theme} ${w}px minimum title contrast ${minimum.toFixed(2)}:1`);
    await close();
  }
});

test("XI2", "Expanded side panels reflow at high zoom with increased text spacing", THEMES, async theme => {
  const { page, close } = await open({ hash: hashFor("en", theme), w: 640, h: 400, reduced: true });
  await expandInfo(page);
  await page.addStyleTag({ content: "*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}" });
  for (const lang of ["en", "sl"]) {
    if (lang === "sl") await setLang(page, lang);
    for (const width of [640, 320]) {
      await page.setViewportSize({ width, height: width * 0.625 });
      await page.evaluate(() => document.fonts.ready);
      const issues = await page.evaluate(() => {
        const errors = [];
        if (document.documentElement.scrollWidth > innerWidth) errors.push("page overflow");
        for (const el of document.querySelectorAll(".card-title,.info,.info-toggle,.settings li,.hook,.info p")) {
          if (el.scrollWidth > el.clientWidth + 1) errors.push(el.textContent.slice(0, 40));
        }
        return errors;
      });
      eq(issues, [], `${lang} ${width}px text overflow`);
    }
  }
  await close();
});

// ---------- run ----------
for (const entry of tests) {
  if (FILTER && !FILTER.split(",").includes(entry.id)) continue;
  for (const theme of entry.themes) {
    try {
      await entry.fn(theme);
      results.push({ id: entry.id, name: entry.name, theme, status: "PASS" });
    } catch (error) {
      results.push({ id: entry.id, name: entry.name, theme, status: error.notRun ? "NOT RUN" : "FAIL", note: (error instanceof TypeError ? String(error.stack).split("\n").slice(0, 3).join(" | ") : String(error.message).split("\n")[0]).slice(0, 400) });
    }
    const last = results.at(-1);
    console.log(`${last.status.padEnd(7)} ${entry.id.padEnd(4)} ${theme.padEnd(9)} ${entry.name}${last.note ? `\n        ${last.note}` : ""}`);
  }
}
await browser.close();
console.log(`\n${results.filter(item => item.status === "PASS").length} passed, ${results.filter(item => item.status === "FAIL").length} failed, ${results.filter(item => item.status === "NOT RUN").length} not run`);
process.exit(results.some(item => item.status === "FAIL") ? 1 : 0);
