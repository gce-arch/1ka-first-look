"use strict";
// Omega theme runtime, loaded by app.js only when the theme is Omega. Idles unless html[data-theme=omega] (themechange events switch it on and off).
(() => {
  const root = document.documentElement;
  const REDUCE = "(prefers-reduced-motion: reduce)";
  const hover = matchMedia("(hover: hover)");
  const stats = window.omega = { frames: 0, draws: 0, pauses: 0, running: false, active: false };
  const PANES = "header,#index,.specimen";
  const LAYERS = [[0.26, 0.35, 140, 0.6], [0.3, 0.5, 70, 1], [0.36, 0.7, 30, 1.5]]; // [alpha, depth, count, radius]
  const reduce = matchMedia(REDUCE);
  const grainCache = new Map();
  let watch, bg, canvas, ctx, stars, raf = 0, width = 0, height = 0, scale = 1, lastDraw = 0;
  let px = 0, py = 0, tx = 0, ty = 0, scroll = 0, resizeTimer = 0, paneFrame = 0, pane = null, paneRect = null, hit = null, grainRatio = 0, grainUrl = "";

  const make = (tag, className, parent) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    parent?.append(element);
    return element;
  };

  function build() {
    bg = make("div", "o-bg");
    bg.setAttribute("aria-hidden", "true");
    make("div", "o-void", bg);
    const nebula = make("div", "o-nebula", bg);
    for (const name of ["n1", "n2", "n3"]) make("i", name, nebula);
    const aurora = make("div", "o-aurora", bg);
    for (const name of ["a1", "a2"]) make("i", name, aurora);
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
      const pxScale = 8 * depth;
      const liftScale = 0.66 * depth;
      for (let i = 0; i < count; i++) {
        const star = {
          x: random(), y: random(), sx: 0, sy: 0,
          alpha: alpha * (0.6 + random() * 0.4),
          pxScale, liftScale, radius: radius * (0.7 + random() * 0.5),
          phase: random() * 6.283, omega: 6.283 / (24 + random() * 14)
        };
        stars[random() < 0.25 ? 0 : random() < 0.3 ? 1 : 2].list.push(star);
      }
    }
  }

  // Fine film grain for the glass panes: a small tile drawn once in code per DPI, one tile pixel per device pixel so it stays sharp on high-DPI screens
  function grain() {
    const ratio = Math.min(devicePixelRatio || 1, 3);
    if (grainRatio === ratio) return;
    grainRatio = ratio;
    const side = Math.round(128 * ratio);
    const cached = grainCache.get(ratio);
    if (cached) {
      grainUrl = cached;
      root.style.setProperty("--o-grain", `url("${cached}") 0 0/${side / ratio}px ${side / ratio}px repeat`);
      return;
    }
    const tile = make("canvas");
    tile.width = tile.height = side;
    const g = tile.getContext("2d");
    const image = g.createImageData(side, side);
    const data = image.data;
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const px32 = new Uint32Array(data.buffer);
    for (let i = 0; i < px32.length; i++) {
      const light = random() < 0.5;
      const v = random();
      const a = Math.round(v * v * (light ? 16 : 30));
      px32[i] = light ? ((a << 24) | 0xffffff) : (a << 24);
    }
    g.putImageData(image, 0, 0);
    tile.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      grainCache.set(ratio, url);
      if (!stats.active || grainRatio !== ratio) return;
      grainUrl = url;
      root.style.setProperty("--o-grain", `url("${url}") 0 0/${side / ratio}px ${side / ratio}px repeat`);
    });
  }

  function resize(paint = true) {
    scale = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const bucket of stars) {
      for (const star of bucket.list) {
        star.sx = star.x * width;
        star.sy = star.y * height;
      }
    }
    paneRect = null;
    grain();
    lastDraw = 0;
    if (paint && !stats.running) draw(0);
  }

  function draw(time) {
    if (width <= 0 || height <= 0) return;
    stats.draws++;
    ctx.clearRect(0, 0, width, height);
    const still = reduce.matches || watch?.matches;
    const ox = still ? 0 : px;
    const oy = still ? 0 : py;
    const lift = still ? 0 : 24 * Math.tanh(scroll / 6000);
    for (const bucket of stars) {
      ctx.fillStyle = bucket.color;
      for (const star of bucket.list) {
        // Parallax stays within 24px: up to 16px from scroll and 8px from the pointer, scaled by depth.
        let x = star.sx + ox * star.pxScale;
        let y = star.sy - lift * star.liftScale + oy * star.pxScale;
        if (x < 0) x += width; else if (x >= width) x -= width;
        if (y < 0) y += height; else if (y >= height) y -= height;
        const twinkle = still ? 1 : 0.78 + 0.22 * Math.sin(time * star.omega + star.phase);
        ctx.globalAlpha = star.alpha * twinkle;
        ctx.beginPath();
        ctx.arc(x, y, star.radius, 0, 6.283);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(time) {
    if (reduce.matches || watch?.matches) { sync(); return; }
    raf = requestAnimationFrame(frame);
    stats.frames++;
    px += (tx - px) * 0.06;
    py += (ty - py) * 0.06;
    if (!lastDraw || time - lastDraw >= 120) {
      lastDraw = time;
      draw(time / 1000);
    }
  }

  function run() {
    if (!stats.active || reduce.matches || watch?.matches || document.hidden || raf) return;
    stats.running = true;
    raf = requestAnimationFrame(frame);
  }

  function halt() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    stats.running = false;
  }

  function sync() {
    halt();
    if (!stats.active) return;
    lastDraw = 0;
    if (reduce.matches || watch?.matches) {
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

  function onScroll() { scroll = scrollY; paneRect = null; }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  }

  function placeSheen() {
    paneFrame = 0;
    if (pane && !pane.isConnected) { pane = null; paneRect = null; }
    const target = hit?.pane || null;
    if (pane && pane !== target) {
      pane.style.removeProperty("--mx");
      pane.style.removeProperty("--my");
      paneRect = null;
    }
    pane = target;
    if (!pane || reduce.matches || watch?.matches) return;
    if (!paneRect) paneRect = pane.getBoundingClientRect();
    pane.style.setProperty("--mx", `${hit.x - paneRect.left}px`);
    pane.style.setProperty("--my", `${hit.y - paneRect.top}px`);
  }

  function onPointer(event) {
    if (!reduce.matches && !watch?.matches) {
      tx = (event.clientX / width - 0.5) * 2;
      ty = (event.clientY / height - 0.5) * 2;
    }
    hit = { pane: event.target.closest?.(PANES), x: event.clientX, y: event.clientY };
    if (!paneFrame) paneFrame = requestAnimationFrame(placeSheen);
  }

  function onPointerLeave() {
    if (paneFrame) { cancelAnimationFrame(paneFrame); paneFrame = 0; }
    if (pane) { pane.style.removeProperty("--mx"); pane.style.removeProperty("--my"); }
    pane = paneRect = hit = null;
    tx = ty = 0;
  }

  function on() {
    if (stats.active) return;
    stats.active = true;
    // A separate list for the listener: change events on the list that is read via .matches never arrived in Chrome
    watch = matchMedia(REDUCE);
    watch.addEventListener("change", sync);
    build();
    scroll = scrollY;
    resize(false);
    addEventListener("resize", onResize);
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (hover.matches) {
      document.addEventListener("pointermove", onPointer, { passive: true });
      root.addEventListener("pointerleave", onPointerLeave, { passive: true });
    }
    sync();
  }

  function off() {
    if (!stats.active) return;
    stats.active = false;
    halt();
    cancelAnimationFrame(paneFrame);
    paneFrame = 0;
    lastDraw = 0;
    clearTimeout(resizeTimer);
    removeEventListener("resize", onResize);
    removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("pointermove", onPointer);
    root.removeEventListener("pointerleave", onPointerLeave);
    watch.removeEventListener("change", sync);
    pane?.style.removeProperty("--mx");
    pane?.style.removeProperty("--my");
    pane = paneRect = hit = null;
    root.style.removeProperty("--o-grain");
    grainUrl = "";
    grainRatio = 0;
    bg.remove();
    bg = canvas = ctx = stars = null;
  }

  document.addEventListener("themechange", event => (event.detail.theme === "omega" ? on : off)());
  if (root.dataset.theme === "omega") on();
})();
