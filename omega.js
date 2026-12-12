"use strict";
// Omega theme runtime, loaded by app.js only when the theme is Omega. Idles unless html[data-theme=omega] (themechange events switch it on and off).
(() => {
  const root = document.documentElement;
  const REDUCE = "(prefers-reduced-motion: reduce)";
  const hover = matchMedia("(hover: hover)");
  const stats = window.omega = { frames: 0, draws: 0, pauses: 0, running: false, active: false };
  const PANES = "header,#index,.specimen,.info";
  const LAYERS = [[0.26, 0.35, 140, 0.6], [0.3, 0.5, 70, 1], [0.36, 0.7, 30, 1.5]]; // [alpha, depth, count, radius]
  const reduce = matchMedia(REDUCE);
  let watch, bg, canvas, ctx, stars, raf = 0, width = 0, height = 0, scale = 1;
  let px = 0, py = 0, tx = 0, ty = 0, scroll = 0, resizeTimer = 0, paneFrame = 0, pane = null, hit = null, grainRatio = 0, grainUrl = "";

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
    stars = LAYERS.flatMap(([alpha, depth, count, radius]) => Array.from({ length: count }, () => ({
      x: random(), y: random(), alpha: alpha * (0.6 + random() * 0.4), depth, radius: radius * (0.7 + random() * 0.5),
      phase: random() * 6.283, period: 24 + random() * 14,
      tint: random() < 0.25 ? "186,226,255" : random() < 0.3 ? "230,200,255" : "236,240,255"
    })));
  }

  // Fine film grain for the glass panes: a small tile drawn once in code, one tile pixel per device pixel so it stays sharp on high-DPI screens
  function grain() {
    const ratio = Math.min(devicePixelRatio || 1, 3);
    if (grainRatio === ratio) return;
    grainRatio = ratio;
    const side = Math.round(128 * ratio);
    const tile = make("canvas");
    tile.width = tile.height = side;
    const g = tile.getContext("2d");
    const image = g.createImageData(side, side);
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < image.data.length; i += 4) {
      const light = random() < 0.5;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = light ? 255 : 0;
      image.data[i + 3] = Math.round(random() ** 2 * (light ? 16 : 30));
    }
    g.putImageData(image, 0, 0);
    tile.toBlob(blob => {
      if (!blob || !stats.active) return;
      const previous = grainUrl;
      grainUrl = URL.createObjectURL(blob);
      root.style.setProperty("--o-grain", `url("${grainUrl}") 0 0/${side / ratio}px ${side / ratio}px repeat`);
      if (previous) URL.revokeObjectURL(previous);
    });
  }

  function resize() {
    scale = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    grain();
    if (!stats.running) draw(0);
  }

  function draw(time) {
    stats.draws++;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const still = reduce.matches;
    const lift = still ? 0 : 24 * Math.tanh(scroll / 6000);
    for (const star of stars) {
      // Parallax stays within 24px: up to 16px from scroll and 8px from the pointer, scaled by depth.
      const x = star.x * width + (still ? 0 : px * 8 * star.depth);
      const y = star.y * height - lift * star.depth * 0.66 + (still ? 0 : py * 8 * star.depth);
      const twinkle = still ? 1 : 0.78 + 0.22 * Math.sin(time * 6.283 / star.period + star.phase);
      ctx.fillStyle = `rgba(${star.tint},${(star.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc((x % width + width) % width, (y % height + height) % height, star.radius, 0, 6.283);
      ctx.fill();
    }
  }

  function frame(time) {
    if (reduce.matches || watch?.matches) { sync(); return; }
    raf = requestAnimationFrame(frame);
    stats.frames++;
    px += (tx - px) * 0.06;
    py += (ty - py) * 0.06;
    draw(time / 1000);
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
    if (reduce.matches || watch?.matches) { px = py = 0; draw(0); } else run();
  }

  function onVisibility() {
    if (document.hidden) { if (raf) stats.pauses++; halt(); } else sync();
  }

  function onScroll() { scroll = scrollY; }

  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  }

  function placeSheen() {
    paneFrame = 0;
    if (pane && !pane.isConnected) pane = null;
    if (pane && pane !== hit?.pane) { pane.style.removeProperty("--mx"); pane.style.removeProperty("--my"); }
    pane = hit?.pane || null;
    if (!pane || reduce.matches || watch?.matches) return;
    const rect = pane.getBoundingClientRect();
    pane.style.setProperty("--mx", `${hit.x - rect.left}px`);
    pane.style.setProperty("--my", `${hit.y - rect.top}px`);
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
    pane = hit = null;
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
    resize();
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
    clearTimeout(resizeTimer);
    removeEventListener("resize", onResize);
    removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("pointermove", onPointer);
    root.removeEventListener("pointerleave", onPointerLeave);
    watch.removeEventListener("change", sync);
    pane?.style.removeProperty("--mx");
    pane?.style.removeProperty("--my");
    pane = hit = null;
    root.style.removeProperty("--o-grain");
    if (grainUrl) URL.revokeObjectURL(grainUrl);
    grainUrl = "";
    grainRatio = 0;
    bg.remove();
    bg = canvas = ctx = stars = null;
  }

  document.addEventListener("themechange", event => (event.detail.theme === "omega" ? on : off)());
  if (root.dataset.theme === "omega") on();
})();
