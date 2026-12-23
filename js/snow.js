/* Snow.
   Flakes fall and settle into a drift along the bottom of the screen.
   The drift is a height map: each landing flake adds a little snow, and
   steep slopes slump sideways like the real thing. Move the mouse (or a
   finger) through the drift to plow it. Plowed snow is thrown as clumps
   that land again and build mounds beside the path. The same cursor also
   bats falling flakes out of the way.

   Off under prefers-reduced-motion. A button next to the theme toggle
   turns it off and on, and remembers the choice. */
(() => {
  "use strict";

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches) return;

  const CFG = Object.assign(
    {
      step: 3, // width of one snow column, in px
      rate: 1, // how fast the drift builds (tests raise it)
      gravity: 900,
      slope: 0.9, // tallest step between neighbouring columns (angle of repose)
    },
    window.SNOW_CONFIG || {}
  );

  const root = document.documentElement;
  let on = true;
  try { on = localStorage.getItem("snow") !== "off"; } catch (e) {}

  /* ---------- Toggle button ---------- */
  const themeBtn = document.querySelector(".theme-toggle");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "theme-toggle snow-toggle";
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M12 2.5v19M4.2 7.2l15.6 9.6M19.8 7.2 4.2 16.8"/>' +
    '<path d="m9.6 4.2 2.4 2 2.4-2M9.6 19.8l2.4-2 2.4 2M3.6 10.2l3.1-.4-.6-3.1M20.4 13.8l-3.1.4.6 3.1M3.6 13.8l3.1.4-.6 3.1M20.4 10.2l-3.1-.4.6-3.1"/></svg>';
  if (themeBtn && themeBtn.parentNode) themeBtn.parentNode.insertBefore(btn, themeBtn);
  const syncBtn = () => {
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? "Turn snow off" : "Turn snow on");
    btn.title = on ? "Snow: on" : "Snow: off";
    btn.style.opacity = on ? "1" : "0.55";
  };

  /* ---------- Canvas ---------- */
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:80;opacity:.8";
  const ctx = canvas.getContext("2d");

  let W = 0, H = 0, dpr = 1;
  let cols = 0;
  let h = new Float32Array(0); // snow height per column, px
  let maxH = 100;
  let flakes = [];
  let target = 120;
  let raf = 0, last = 0, t = 0;

  const mouse = { x: -999, y: -999, vx: 0, vy: 0, active: false, last: 0, r: 46 };

  const isDark = () => {
    const th = root.dataset.theme;
    return th ? th === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  };

  function resize() {
    const oldH = h, oldCols = cols;
    W = innerWidth;
    H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cols = Math.ceil(W / CFG.step) + 2;
    h = new Float32Array(cols);
    maxH = Math.min(60, H * (W < 600 ? 0.07 : 0.075));
    if (oldCols) {
      // keep the drift when the window changes size
      for (let i = 0; i < cols; i++) h[i] = Math.min(maxH, oldH[Math.min(oldCols - 1, Math.round((i / cols) * oldCols))] || 0);
    } else {
      // a thin, uneven layer to start with
      for (let i = 0; i < cols; i++) h[i] = 5 + 3 * Math.sin(i * 0.05) + 2 * Math.sin(i * 0.17 + 1.3);
    }
    target = Math.max(35, Math.min(80, Math.round(W / 18)));
    mouse.r = W < 600 ? 58 : 46;
    while (flakes.length < target) flakes.push(spawn(true));
    if (flakes.length > target) flakes.length = target;
  }

  function spawn(anywhere) {
    const r = 0.9 + Math.random() * 1.5;
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -6 - Math.random() * 40,
      r,
      vx: 0,
      vy: 0,
      fall: 34 + r * 20, // bigger flakes fall faster, which reads as depth
      ph: Math.random() * 6.28,
      sw: 10 + Math.random() * 18,
      thrown: false,
      m: r * r * 7 * CFG.rate,
    };
  }

  /* Add snow around column i, `m` being the area of snow in px². */
  function deposit(x, m) {
    const c = Math.max(1, Math.min(cols - 2, Math.round(x / CFG.step)));
    const add = m / (CFG.step * 5);
    const c2 = Math.max(2, Math.min(cols - 3, c));
    h[c2 - 2] += add * 0.4;
    h[c2 - 1] += add * 0.8;
    h[c2] += add;
    h[c2 + 1] += add * 0.8;
    h[c2 + 2] += add * 0.4;
  }

  /* Slumping: where a step is steeper than snow can stand, move some down. */
  function settle() {
    const s = CFG.slope;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < cols - 1; i++) {
        const d = h[i] - h[i + 1];
        if (d > s) { const m = (d - s) * 0.5; h[i] -= m; h[i + 1] += m; }
        else if (d < -s) { const m = (-d - s) * 0.5; h[i] += m; h[i + 1] -= m; }
      }
    }
    // a little smoothing, so drifts round off instead of piling into spikes
    for (let i = 1; i < cols - 1; i++) h[i] += (h[i - 1] + h[i + 1] - 2 * h[i]) * 0.08;
    for (let i = 0; i < cols; i++) if (h[i] > maxH) h[i] = maxH;
  }

  /* The cursor is a disc. Where it dips into the drift, that snow is lifted
     out and thrown, mostly in the direction the cursor is moving. */
  function plow(dt) {
    if (!mouse.active || performance.now() - mouse.last > 120) return;
    const R = mouse.r, c0 = Math.max(0, Math.floor((mouse.x - R) / CFG.step));
    const c1 = Math.min(cols - 1, Math.ceil((mouse.x + R) / CFG.step));
    let removed = 0, sx = 0;
    for (let i = c0; i <= c1; i++) {
      const dx = i * CFG.step - mouse.x;
      if (Math.abs(dx) >= R) continue;
      const bottom = mouse.y + Math.sqrt(R * R - dx * dx); // lowest point of the disc here
      const limit = H - bottom; // the snow may stand no higher than this under the disc
      if (h[i] > limit) {
        const cut = h[i] - Math.max(0, limit);
        h[i] -= cut;
        removed += cut * CFG.step;
        sx += i * CFG.step * cut;
      }
    }
    if (removed < 2) return;
    const cx = sx / (removed / CFG.step);
    let n = Math.min(30, Math.ceil(removed / (14 * CFG.rate)));
    if (flakes.length > 650) n = 0;
    const per = removed / Math.max(1, n);
    const speed = Math.hypot(mouse.vx, mouse.vy);
    for (let k = 0; k < n; k++) {
      const f = spawn(false);
      f.r = 1.4 + Math.min(2.2, Math.sqrt(per) * 0.3) * (0.6 + Math.random() * 0.5);
      f.m = per * CFG.rate;
      f.x = cx + (Math.random() - 0.5) * R;
      f.y = H - h[Math.max(0, Math.min(cols - 1, Math.round(f.x / CFG.step)))] - 2 - Math.random() * 6;
      f.thrown = true;
      f.vx = mouse.vx * (0.35 + Math.random() * 0.35) + (Math.random() - 0.5) * 140;
      f.vy = -60 - Math.random() * 160 + Math.min(0, mouse.vy) * 0.3 - speed * 0.05;
      flakes.push(f);
    }
  }

  function update(dt) {
    t += dt;
    const wind = Math.sin(t * 0.25) * 14 + Math.sin(t * 0.07) * 8;
    const R2 = mouse.r * 1.7;
    const live = mouse.active && performance.now() - mouse.last < 250;

    for (let i = flakes.length - 1; i >= 0; i--) {
      const f = flakes[i];
      if (f.thrown) {
        f.vy += CFG.gravity * dt;
        f.vx *= 1 - 0.8 * dt;
      } else {
        f.vy += (f.fall - f.vy) * Math.min(1, 3 * dt);
        f.vx += (wind - f.vx) * Math.min(1, 1.6 * dt);
        f.x += Math.sin(t * 1.3 + f.ph) * f.sw * dt;
      }
      // the cursor bats nearby flakes aside
      if (live) {
        const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < R2 && d > 0.01) {
          const k = (1 - d / R2) ** 2;
          f.vx += (dx / d) * 620 * k * dt + mouse.vx * 0.9 * k * dt * 4;
          f.vy += (dy / d) * 420 * k * dt + mouse.vy * 0.5 * k * dt * 4;
        }
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      if (f.x < -20) f.x = W + 10;
      else if (f.x > W + 20) f.x = -10;

      const c = Math.max(0, Math.min(cols - 1, Math.round(f.x / CFG.step)));
      if (f.y >= H - h[c] - f.r * 0.4) {
        if (h[c] < maxH - 0.5) deposit(f.x, f.m);
        if (f.thrown) { flakes.splice(i, 1); continue; }
        Object.assign(f, spawn(false));
      } else if (f.y > H + 30) {
        if (f.thrown) { flakes.splice(i, 1); continue; }
        Object.assign(f, spawn(false));
      }
    }
    plow(dt);
    settle();
    mouse.vx *= 0.8;
    mouse.vy *= 0.8;
  }

  function draw() {
    const dark = isDark();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // flakes
    if (!dark) {
      // pale blue, so flakes still show on a white page
      ctx.fillStyle = "rgba(148,176,220,0.5)";
      ctx.beginPath();
      for (const f of flakes) { ctx.moveTo(f.x + f.r + 0.4, f.y); ctx.arc(f.x, f.y, f.r + 0.4, 0, 6.2832); }
      ctx.fill();
    }
    ctx.fillStyle = dark ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.85)";
    ctx.beginPath();
    for (const f of flakes) { ctx.moveTo(f.x + f.r, f.y); ctx.arc(f.x, f.y, f.r, 0, 6.2832); }
    ctx.fill();

    // drift
    ctx.beginPath();
    ctx.moveTo(-2, H + 2);
    for (let i = 0; i < cols; i++) ctx.lineTo(i * CFG.step, H - h[i]);
    ctx.lineTo(W + CFG.step * 2, H + 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, H - maxH, 0, H);
    if (dark) { g.addColorStop(0, "#f4f8ff"); g.addColorStop(1, "#b9c6dc"); }
    else { g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#dbe4f2"); }
    ctx.fillStyle = g;
    if (!dark) { ctx.shadowColor = "rgba(70,95,140,0.28)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = -1; }
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.5)" : "rgba(120,144,184,0.55)";
    ctx.beginPath();
    for (let i = 0; i < cols; i++) {
      const x = i * CFG.step, y = H - h[i] - 0.5;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    update(dt);
    draw();
  }

  function start() {
    if (raf) return;
    if (!canvas.isConnected) document.body.appendChild(canvas);
    resize();
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas.remove();
  }

  /* ---------- Input ---------- */
  addEventListener(
    "pointermove",
    (e) => {
      const now = performance.now();
      const dtm = Math.max(8, now - (mouse.last || now - 16));
      if (mouse.active) {
        mouse.vx = ((e.clientX - mouse.x) / dtm) * 1000;
        mouse.vy = ((e.clientY - mouse.y) / dtm) * 1000;
      }
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.last = now;
      mouse.active = true;
    },
    { passive: true }
  );
  document.addEventListener("pointerleave", () => { mouse.active = false; });
  addEventListener("blur", () => { mouse.active = false; });
  addEventListener("resize", () => { if (raf) resize(); });
  document.addEventListener("visibilitychange", () => { last = 0; });

  btn.addEventListener("click", () => {
    on = !on;
    try { localStorage.setItem("snow", on ? "on" : "off"); } catch (e) {}
    syncBtn();
    on ? start() : stop();
  });
  reduce.addEventListener("change", () => { if (reduce.matches) stop(); else if (on) start(); });

  syncBtn();
  if (on) start();
})();
