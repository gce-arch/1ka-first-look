"use strict";
// Omega theme runtime, loaded by app.js only when the theme is Omega. Idles unless html[data-theme=omega] (themechange events switch it on and off).
(() => {
  const root = document.documentElement;
  const REDUCE = "(prefers-reduced-motion: reduce)";
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const isTyping = el => Boolean(el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(radio|checkbox|button|submit|reset)$/i.test(el.type))));
  const REST_GX = 50, REST_GY = -16, MAX_TILT = 1.75;
  const stats = window.omega = { frames: 0, draws: 0, pauses: 0, running: false, active: false };
  const PANES = "header,#index,.specimen";
  const LAYERS = [[0.26, 0.35, 140, 0.6], [0.3, 0.5, 70, 1], [0.36, 0.7, 30, 1.5]]; // [alpha, depth, count, radius]
  const reduce = matchMedia(REDUCE);
  const grainCache = new Map();
  let watch, bg, canvas, ctx, stars, raf = 0, width = 0, height = 0, scale = 1, lastDraw = 0, lastFrame = 0;
  let px = 0, py = 0, tx = 0, ty = 0, scroll = 0, resizeTimer = 0, paneFrame = 0, pane = null, paneRect = null, hit = null, grainRatio = 0, grainRaf = 0;
  let tiltCard = null, tiltActive = false, typing = false;
  let tRx = 0, tRy = 0, tGx = REST_GX, tGy = REST_GY, targetRx = 0, targetRy = 0, targetGx = REST_GX, targetGy = REST_GY;

  const make = (tag, cls, parent) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    parent?.append(el);
    return el;
  };

  const rm = (e, ...ks) => { for (const k of ks) e?.style.removeProperty(k); };
  const set = (e, k, v) => e.style.setProperty(k, v);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rAF = requestAnimationFrame, cAF = cancelAnimationFrame, abs = Math.abs;
  const canTilt = type => finePointer.matches && type !== "touch" && !reduce.matches && !watch?.matches && !typing && !isTyping(document.activeElement);

  function clearTilt(card = tiltCard) {
    if (card) { card.removeAttribute("data-tilt"); rm(card, "--rx", "--ry", "--gx", "--gy"); }
    if (card === tiltCard) {
      tiltCard = null; tiltActive = false;
      tRx = tRy = targetRx = targetRy = 0; tGx = targetGx = REST_GX; tGy = targetGy = REST_GY;
    }
  }

  function releaseTilt() {
    if (!tiltCard) return;
    tiltActive = false; targetRx = targetRy = 0; targetGx = REST_GX; targetGy = REST_GY;
  }

  function stepTilt(dt) {
    if (!tiltCard) return;
    if (!tiltCard.isConnected || !canTilt()) { clearTilt(); return; }
    const drx = targetRx - tRx, dry = targetRy - tRy, dgx = targetGx - tGx, dgy = targetGy - tGy;
    if (!tiltActive && abs(tRx) < 0.02 && abs(tRy) < 0.02 && abs(tGx - REST_GX) < 0.1 && abs(tGy - REST_GY) < 0.1) {
      clearTilt(); return;
    }
    if (tiltActive && abs(drx) < 0.005 && abs(dry) < 0.005 && abs(dgx) < 0.02 && abs(dgy) < 0.02) return;
    const ease = 1 - Math.exp(-(tiltActive ? 9 : 6) * dt);
    tRx += drx * ease; tRy += dry * ease; tGx += dgx * ease; tGy += dgy * ease;
    set(tiltCard, "--rx", `${tRx.toFixed(3)}deg`); set(tiltCard, "--ry", `${tRy.toFixed(3)}deg`);
    set(tiltCard, "--gx", `${tGx.toFixed(2)}%`); set(tiltCard, "--gy", `${tGy.toFixed(2)}%`);
  }

  function build() {
    bg = make("div", "o-bg");
    bg.setAttribute("aria-hidden", "true");
    make("div", "o-void", bg);
    const nebula = make("div", "o-nebula", bg);
    for (const n of ["n1", "n2", "n3"]) make("i", n, nebula);
    const aurora = make("div", "o-aurora", bg);
    for (const n of ["a1", "a2"]) make("i", n, aurora);
    canvas = make("canvas", "o-stars", bg);
    ctx = canvas.getContext("2d");
    make("div", "o-vig", bg);
    document.body.prepend(bg);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    stars = [
      { color: "rgb(186,226,255)", list: [] },
      { color: "rgb(230,200,255)", list: [] },
      { color: "rgb(236,240,255)", list: [] }
    ];
    for (const [alpha, depth, count, radius] of LAYERS) {
      const pxScale = 8 * depth, liftScale = 0.66 * depth;
      for (let i = 0; i < count; i++) {
        const r = radius * (0.7 + random() * 0.5);
        stars[random() < 0.25 ? 0 : random() < 0.3 ? 1 : 2].list.push({
          x: random(), y: random(), sx: 0, sy: 0,
          alpha: alpha * (0.6 + random() * 0.4),
          pxScale, liftScale, radius: r, d: r * 2,
          phase: random() * 6.283, omega: 6.283 / (24 + random() * 14)
        });
      }
    }
  }

  // Fine film grain for glass panes: drawn once per DPI, 1 tile pixel per device pixel
  function grain() {
    grainRaf = 0;
    const ratio = Math.min(devicePixelRatio || 1, 3);
    if (grainRatio === ratio) return;
    grainRatio = ratio;
    const side = Math.round(128 * ratio);
    const hitUrl = grainCache.get(ratio);
    if (hitUrl) {
      set(root, "--o-grain", `url("${hitUrl}") 0 0/${side / ratio}px ${side / ratio}px repeat`);
      return;
    }
    const tile = make("canvas");
    tile.width = tile.height = side;
    const g = tile.getContext("2d");
    const img = g.createImageData(side, side);
    let seed = 11;
    const px32 = new Uint32Array(img.data.buffer);
    for (let i = 0; i < px32.length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const light = seed & 1, v = ((seed >>> 8) & 255) / 255;
      const a = (v * v * (light ? 16 : 30) + 0.5) | 0;
      px32[i] = light ? ((a << 24) | 0xffffff) : (a << 24);
    }
    g.putImageData(img, 0, 0);
    tile.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      grainCache.set(ratio, url);
      if (!stats.active || grainRatio !== ratio) return;
      set(root, "--o-grain", `url("${url}") 0 0/${side / ratio}px ${side / ratio}px repeat`);
    });
  }

  function resize(paint = true) {
    scale = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth; height = innerHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const b of stars) for (const s of b.list) { s.sx = s.x * width; s.sy = s.y * height; }
    paneRect = null;
    if (grainCache.has(Math.min(devicePixelRatio || 1, 3))) grain();
    else if (!grainRaf) grainRaf = rAF(grain);
    lastDraw = 0;
    if (paint && !stats.running) draw(0);
  }

  function draw(time) {
    if (width <= 0 || height <= 0) return;
    stats.draws++;
    ctx.clearRect(0, 0, width, height);
    const still = reduce.matches || watch?.matches;
    const ox = still ? 0 : px, oy = still ? 0 : py;
    const lift = still ? 0 : 24 * Math.tanh(scroll / 6000);
    for (const b of stars) {
      ctx.fillStyle = b.color;
      for (const s of b.list) {
        // Parallax stays within 24px: up to 16px from scroll and 8px from pointer, scaled by depth.
        let x = s.sx + ox * s.pxScale, y = s.sy - lift * s.liftScale + oy * s.pxScale;
        if (x < 0) x += width; else if (x >= width) x -= width;
        if (y < 0) y += height; else if (y >= height) y -= height;
        ctx.globalAlpha = s.alpha * (still ? 1 : 0.78 + 0.22 * Math.sin(time * s.omega + s.phase));
        if (s.radius <= 0.9) ctx.fillRect(x - s.radius, y - s.radius, s.d, s.d);
        else { ctx.beginPath(); ctx.arc(x, y, s.radius, 0, 6.283); ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(time) {
    if (reduce.matches || watch?.matches) { sync(); return; }
    raf = rAF(frame);
    stats.frames++;
    const dt = lastFrame ? clamp((time - lastFrame) / 1000, 0.008, 0.1) : 0.016;
    lastFrame = time;
    px += (tx - px) * 0.06;
    py += (ty - py) * 0.06;
    if (tiltCard) stepTilt(dt);
    if (!lastDraw || time - lastDraw >= 120) { lastDraw = time; draw(time / 1000); }
  }

  function run() {
    if (!stats.active || reduce.matches || watch?.matches || document.hidden || raf) return;
    stats.running = true;
    raf = rAF(frame);
  }

  function halt() {
    if (raf) { cAF(raf); raf = 0; }
    lastFrame = 0;
    stats.running = false;
  }

  function sync() {
    halt();
    if (!stats.active) return;
    lastDraw = 0;
    if (reduce.matches || watch?.matches) {
      clearTilt();
      px = py = 0;
      draw(0);
    } else {
      draw(0);
      lastDraw = performance.now();
      run();
    }
  }

  function onVisibility() {
    if (document.hidden) { if (raf) stats.pauses++; halt(); } else sync();
  }

  function onScroll() { scroll = scrollY; paneRect = null; if (tiltCard) releaseTilt(); }
  function onResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 150); }
  function onFocusIn(event) { typing = isTyping(event.target); if (typing) clearTilt(); }
  function onFocusOut(event) { typing = isTyping(event.relatedTarget); }

  function placeSheen() {
    paneFrame = 0;
    if (pane && !pane.isConnected) {
      if (pane === tiltCard) clearTilt();
      pane = paneRect = null;
    }
    const target = hit?.pane || null;
    if (pane && pane !== target) {
      rm(pane, "--mx", "--my");
      if (pane === tiltCard) releaseTilt();
      paneRect = null;
    }
    pane = target;
    if (reduce.matches || watch?.matches) { if (tiltCard) clearTilt(); return; }
    if (!pane) { if (tiltCard) releaseTilt(); return; }
    if (!paneRect) paneRect = pane.getBoundingClientRect();
    const x = hit.x - paneRect.left, y = hit.y - paneRect.top;
    set(pane, "--mx", `${x}px`); set(pane, "--my", `${y}px`);
    if (pane.classList.contains("specimen")) {
      if (canTilt(hit.pointerType)) {
        if (tiltCard && tiltCard !== pane) clearTilt();
        if (!tiltCard) { tiltCard = pane; tiltCard.setAttribute("data-tilt", ""); }
        tiltActive = true;
        const nx = clamp((x / Math.max(1, paneRect.width) - 0.5) * 2, -1, 1);
        const ny = clamp((y / Math.max(1, paneRect.height) - 0.5) * 2, -1, 1);
        targetRx = -ny * MAX_TILT; targetRy = nx * MAX_TILT;
        targetGx = REST_GX + nx * 24; targetGy = REST_GY + ny * 10;
      } else if (tiltCard) clearTilt();
    } else if (tiltCard) releaseTilt();
  }

  function onPointer(event) {
    if (event.pointerType === "touch") { if (tiltCard) clearTilt(); return; }
    if (!reduce.matches && !watch?.matches) {
      tx = (event.clientX / width - 0.5) * 2;
      ty = (event.clientY / height - 0.5) * 2;
    }
    hit = { pane: event.target.closest?.(PANES), x: event.clientX, y: event.clientY, pointerType: event.pointerType };
    if (!paneFrame) paneFrame = rAF(placeSheen);
  }

  function onPointerLeave() {
    if (paneFrame) { cAF(paneFrame); paneFrame = 0; }
    rm(pane, "--mx", "--my");
    pane = paneRect = hit = null;
    tx = ty = 0;
    releaseTilt();
  }

  const EVENTS = [
    [window, "resize", onResize], [window, "scroll", onScroll, { passive: true }],
    [document, "visibilitychange", onVisibility], [document, "focusin", onFocusIn], [document, "focusout", onFocusOut]
  ];

  function on() {
    if (stats.active) return;
    stats.active = true;
    // A separate list for the listener: change events on the list that is read via .matches never arrived in Chrome
    watch = matchMedia(REDUCE);
    watch.addEventListener("change", sync);
    build();
    scroll = scrollY;
    resize(false);
    for (const [el, t, fn, opt] of EVENTS) el.addEventListener(t, fn, opt);
    if (finePointer.matches) {
      document.addEventListener("pointermove", onPointer, { passive: true });
      root.addEventListener("pointerleave", onPointerLeave, { passive: true });
    }
    sync();
  }

  function off() {
    if (!stats.active) return;
    stats.active = false;
    halt(); clearTilt(); typing = false;
    cAF(paneFrame);
    cAF(grainRaf);
    paneFrame = grainRaf = lastDraw = grainRatio = 0;
    clearTimeout(resizeTimer);
    for (const [el, t, fn] of EVENTS) el.removeEventListener(t, fn);
    document.removeEventListener("pointermove", onPointer);
    root.removeEventListener("pointerleave", onPointerLeave);
    watch.removeEventListener("change", sync);
    rm(pane, "--mx", "--my");
    pane = paneRect = hit = null;
    rm(root, "--o-grain");
    bg.remove(); bg = canvas = ctx = stars = null;
  }

  document.addEventListener("themechange", event => (event.detail.theme === "omega" ? on : off)());
  if (root.dataset.theme === "omega") on();
})();
