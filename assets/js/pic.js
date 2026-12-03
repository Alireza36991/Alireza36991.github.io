/* Integrated photonics band: an 8-channel optical phased array (OPA) on a silicon chip.
   Light enters through a grating coupler, passes a ring resonator, splits through a 1×2 MMI
   tree, picks up a phase ramp from thermo-optic heaters, and leaves an emitter array.
   The far-field beam is the real array factor |AF(θ)|², so moving the pointer (which sets the
   phase step Δφ) steers the main lobe exactly as sin θ = λΔφ / (2π d). */
(function () {
  const canvas = document.getElementById("pic");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const host = canvas.parentElement;
  const hud = document.getElementById("pic-angle");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const N = 8, DL = 0.62; // channels, emitter pitch d/λ
  const CORE = "#8BF8EF", HEAT = "255,181,71";

  let W = 0, H = 0, dpr = 1, G = {}, paths = [], stat = null, beam = null, sprite = null;
  let theta = 0, thetaT = 0, pointer = false, running = false, visible = false;
  let lastSpawn = 0, lastHud = 0, flash = 0;
  const pulses = [];
  const t0 = performance.now();

  const bez = (a, b, c, d, n) => {
    const out = [];
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
                u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
    }
    return out;
  };
  const sbend = (a, b, n = 28) => { const mx = (a[0] + b[0]) / 2; return bez(a, [mx, a[1]], [mx, b[1]], b, n); };
  function resample(pts, step = 2) {
    const out = [pts[0]];
    let prev = pts[0], acc = 0;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i]; let seg = Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      while (acc + seg >= step) {
        const r = (step - acc) / seg;
        prev = [prev[0] + (p[0] - prev[0]) * r, prev[1] + (p[1] - prev[1]) * r];
        out.push(prev); seg = Math.hypot(p[0] - prev[0], p[1] - prev[1]); acc = 0;
      }
      acc += seg; prev = p;
    }
    return { pts: out, len: out.length * step, step };
  }

  function layout() {
    const r = host.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const mobile = W < 820, vh = Math.min(H, window.innerHeight);
    const x0 = mobile ? W * 0.06 : W * 0.5;
    const xe = mobile ? W * 0.7 : W * 0.85;
    const yc = mobile ? Math.min(vh * 0.27, 240) : H * 0.5;
    const span = mobile ? Math.min(vh * 0.28, W * 0.5) : Math.min(H * 0.5, 440);
    const w = xe - x0, pitch = span / (N - 1), pitchE = mobile ? 5 : 7;
    const ych = (i) => yc + (i - (N - 1) / 2) * pitch;
    const grp = (i, g) => { const s = Math.floor(i / g) * g; return yc + (s + (g - 1) / 2 - (N - 1) / 2) * pitch; };
    const yem = (i) => yc + (i - (N - 1) / 2) * pitchE;
    const xs = [x0 + w * 0.22, x0 + w * 0.36, x0 + w * 0.48];
    const xh0 = x0 + w * 0.6, xh1 = x0 + w * 0.74;
    const ringR = mobile ? 14 : 22;
    G = { mobile, x0, xe, yc, span, w, pitch, ych, yem, xs, xh0, xh1, ring: { x: x0 + w * 0.12, y: yc - ringR - 5, r: ringR } };
    paths = [];
    for (let i = 0; i < N; i++) {
      const pts = [[x0 + 40, yc], [xs[0] - 10, yc]];
      pts.push(...sbend([xs[0] + 10, yc], [xs[1] - 10, grp(i, 4)]));
      pts.push(...sbend([xs[1] + 10, grp(i, 4)], [xs[2] - 10, grp(i, 2)]));
      pts.push(...sbend([xs[2] + 10, grp(i, 2)], [xh0 - 16, ych(i)]));
      pts.push([xh1 + 12, ych(i)]);
      pts.push(...sbend([xh1 + 12, ych(i)], [xe - 4, yem(i)], 36));
      pts.push([xe, yem(i)]);
      paths.push(resample(pts));
    }
    buildStatic();
    beam = document.createElement("canvas");
    beam.width = canvas.width; beam.height = canvas.height;
    if (!sprite) {
      sprite = document.createElement("canvas"); sprite.width = sprite.height = 48;
      const s = sprite.getContext("2d"), g = s.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.18, "rgba(190,255,250,.9)"); g.addColorStop(0.5, "rgba(79,242,230,.28)"); g.addColorStop(1, "rgba(79,242,230,0)");
      s.fillStyle = g; s.fillRect(0, 0, 48, 48);
    }
  }

  function buildStatic() {
    stat = document.createElement("canvas");
    stat.width = canvas.width; stat.height = canvas.height;
    const c = stat.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#05060A"; c.fillRect(0, 0, W, H);
    const { x0, xe, yc, span, xs, xh0, xh1, ych, yem, ring, mobile } = G;
    // die outline, layout grid and alignment marks
    const dx0 = x0 - (mobile ? 14 : 54), dx1 = Math.min(W - 8, xe + (mobile ? 40 : 70));
    const dy0 = yc - span / 2 - (mobile ? 40 : 86), dy1 = yc + span / 2 + (mobile ? 40 : 86);
    c.fillStyle = "rgba(255,255,255,.045)";
    for (let x = dx0 + 12; x < dx1; x += 22) for (let y = dy0 + 12; y < dy1; y += 22) c.fillRect(x, y, 1, 1);
    c.strokeStyle = "rgba(255,255,255,.14)"; c.setLineDash([4, 6]); c.lineWidth = 1;
    c.strokeRect(dx0, dy0, dx1 - dx0, dy1 - dy0); c.setLineDash([]);
    [[dx0, dy0], [dx1, dy0], [dx0, dy1], [dx1, dy1]].forEach(([x, y]) => {
      c.strokeStyle = "rgba(255,255,255,.3)"; c.beginPath(); c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y + 7); c.stroke();
    });
    c.font = "11px JetBrains Mono, monospace"; c.fillStyle = "rgba(170,182,206,.75)";
    c.fillText("SOI · 220 nm Si · λ = 1550 nm", dx0 + 10, dy0 - 10);
    // bond pads along the die edge (heater I/O)
    if (!mobile) {
      for (let k = 0; k < 16; k++) {
        const px = xs[1] + k * ((xh1 - xs[1]) / 15), py = k % 2 ? dy0 + 14 : dy1 - 26;
        c.fillStyle = "rgba(255,181,71,.14)"; c.fillRect(px - 6, py, 12, 12);
        c.strokeStyle = "rgba(255,181,71,.45)"; c.strokeRect(px - 6, py, 12, 12);
      }
    }
    // grating coupler (input)
    c.strokeStyle = "rgba(139,248,239,.75)"; c.lineWidth = 1.4;
    for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(x0 + 40, yc, 22 + k * 4.6, Math.PI - 0.45, Math.PI + 0.45); c.stroke(); }
    c.fillStyle = "rgba(79,242,230,.12)";
    c.beginPath(); c.moveTo(x0 + 18, yc - 10); c.lineTo(x0 + 40, yc - 1); c.lineTo(x0 + 40, yc + 1); c.lineTo(x0 + 18, yc + 10); c.closePath(); c.fill();
    // waveguides: halo + core
    [[7, "rgba(79,242,230,.05)"], [3, "rgba(79,242,230,.10)"], [1.3, "rgba(139,248,239,.55)"]].forEach(([lw, col]) => {
      c.lineWidth = lw; c.strokeStyle = col; c.lineJoin = "round"; c.lineCap = "round";
      paths.forEach((p) => { c.beginPath(); p.pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke(); });
    });
    // MMI splitters
    const box = (x, y) => { c.fillStyle = "rgba(79,242,230,.16)"; c.strokeStyle = "rgba(139,248,239,.8)"; c.lineWidth = 1; c.fillRect(x - 10, y - 6, 20, 12); c.strokeRect(x - 10, y - 6, 20, 12); };
    box(xs[0], yc);
    [0, 4].forEach((s) => box(xs[1], yc + (s + 1.5 - (N - 1) / 2) * G.pitch));
    [0, 2, 4, 6].forEach((s) => box(xs[2], yc + (s + 0.5 - (N - 1) / 2) * G.pitch));
    // ring resonator (all-pass)
    c.lineWidth = 1.3; c.strokeStyle = "rgba(139,248,239,.6)";
    c.beginPath(); c.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); c.stroke();
    // heaters (outlines) and contacts
    for (let i = 0; i < N; i++) {
      c.strokeStyle = "rgba(255,181,71,.5)"; c.lineWidth = 1; c.strokeRect(xh0, ych(i) - 4, xh1 - xh0, 8);
      c.fillStyle = "rgba(255,181,71,.7)"; c.fillRect(xh0 - 3, ych(i) - 3, 6, 6); c.fillRect(xh1 - 3, ych(i) - 3, 6, 6);
    }
    // emitter gratings
    for (let i = 0; i < N; i++) {
      c.strokeStyle = "rgba(139,248,239,.85)";
      for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(xe + 2 + k * 3, yem(i) - 2); c.lineTo(xe + 2 + k * 3, yem(i) + 2); c.stroke(); }
    }
    // labels
    if (!mobile) {
      c.fillStyle = "rgba(170,182,206,.7)"; c.font = "10.5px JetBrains Mono, monospace"; c.textAlign = "center";
      c.fillText("grating coupler", x0 + 26, yc + 52);
      c.fillText("ring resonator", ring.x, ring.y - ring.r - 10);
      c.fillText("1×2 MMI tree", (xs[0] + xs[2]) / 2, yc + span / 2 + 34);
      c.fillText("thermo-optic phase shifters", (xh0 + xh1) / 2, yc - span / 2 - 18);
      c.fillText("emitters", xe + 8, yc + 56);
      c.textAlign = "start";
    }
  }

  function phaseStep() { return 2 * Math.PI * DL * Math.sin(theta); }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(stat, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { xe, yc, xh0, xh1, ych, ring, mobile } = G;
    const dphi = phaseStep();

    // heaters glow with the phase they impose (φ_n = n·Δφ, wrapped)
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < N; i++) {
      let ph = (i * dphi) % (2 * Math.PI); if (ph < 0) ph += 2 * Math.PI;
      const a = 0.12 + 0.75 * (ph / (2 * Math.PI));
      ctx.fillStyle = `rgba(${HEAT},${a.toFixed(3)})`;
      ctx.shadowColor = `rgba(${HEAT},${(a * 0.9).toFixed(3)})`; ctx.shadowBlur = 14;
      ctx.fillRect(xh0 + 1, ych(i) - 3, xh1 - xh0 - 2, 6);
    }
    ctx.shadowBlur = 0;

    // ring resonance: the ring lights up as the laser sweeps through a resonance
    const res = Math.pow(Math.max(0, Math.sin(t * 0.9)), 8);
    if (res > 0.01) {
      ctx.strokeStyle = `rgba(139,248,239,${(0.9 * res).toFixed(3)})`; ctx.lineWidth = 2.4;
      ctx.shadowColor = "rgba(79,242,230,.9)"; ctx.shadowBlur = 18 * res;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
      for (let k = 0; k < 3; k++) {
        const a = t * 4 + (k * Math.PI * 2) / 3, sz = 18 * res;
        ctx.globalAlpha = res; ctx.drawImage(sprite, ring.x + Math.cos(a) * ring.r - sz / 2, ring.y + Math.sin(a) * ring.r - sz / 2, sz, sz); ctx.globalAlpha = 1;
      }
    }

    // light pulses travelling through the circuit (drawn on every branch; the trunk adds up)
    const v = mobile ? 150 : 230, sz = mobile ? 16 : 22;
    for (let k = pulses.length - 1; k >= 0; k--) {
      const p = pulses[k], s = (t - p.born) * v;
      if (s >= paths[0].len) { pulses.splice(k, 1); flash = 1; continue; }
      ctx.globalAlpha = 0.5 * (res > 0.5 ? 0.55 : 1); // light is pulled into the ring on resonance
      for (let i = 0; i < N; i++) {
        const P = paths[i], idx = Math.min(P.pts.length - 1, Math.floor(s / P.step)), q = P.pts[idx];
        ctx.drawImage(sprite, q[0] - sz / 2, q[1] - sz / 2, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    flash *= 0.92;

    // far-field beam: |AF(θ)|² of the phased array
    const ox = xe + 16, oy = yc, Lb = Math.hypot(W - ox, H) + 40;
    const b = beam.getContext("2d");
    b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, beam.width, beam.height);
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.globalCompositeOperation = "lighter";
    const step = 0.6 * Math.PI / 180;
    for (let a = -78 * Math.PI / 180; a <= 78 * Math.PI / 180; a += step) {
      const psi = 2 * Math.PI * DL * Math.sin(a) - dphi;
      const sn = Math.sin(psi / 2);
      const af = Math.abs(sn) < 1e-6 ? 1 : Math.pow(Math.sin((N * psi) / 2) / (N * sn), 2);
      if (af < 0.004) continue;
      b.fillStyle = `rgba(160,255,248,${Math.min(0.85, af * 0.8 * (0.85 + 0.3 * flash)).toFixed(3)})`;
      b.beginPath(); b.moveTo(ox, oy);
      b.lineTo(ox + Math.cos(a - step * 0.6) * Lb, oy + Math.sin(a - step * 0.6) * Lb);
      b.lineTo(ox + Math.cos(a + step * 0.6) * Lb, oy + Math.sin(a + step * 0.6) * Lb);
      b.closePath(); b.fill();
    }
    // wavefronts leaving along the main lobe
    b.strokeStyle = "rgba(200,255,250,.5)"; b.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) {
      const rr = ((t * 110 + k * 70) % 350) + 10;
      b.globalAlpha = Math.max(0, 1 - rr / 360) * 0.8;
      b.beginPath(); b.arc(ox, oy, rr, theta - 0.13, theta + 0.13); b.stroke();
    }
    b.globalAlpha = 1;
    b.globalCompositeOperation = "destination-in";
    const fade = b.createRadialGradient(ox, oy, 0, ox, oy, Math.max(W - ox, 200) * 1.15);
    fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(0.6, "rgba(0,0,0,.7)"); fade.addColorStop(1, "rgba(0,0,0,0)");
    b.fillStyle = fade; b.fillRect(0, 0, W, H);
    b.globalCompositeOperation = "source-over";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(beam, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.6 + 0.4 * flash;
    ctx.drawImage(sprite, ox - 20, oy - 20, 40, 40);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    if (hud && t - lastHud > 0.1) {
      lastHud = t;
      const deg = (theta * 180) / Math.PI;
      hud.textContent = `θ = ${deg >= 0 ? "+" : "−"}${Math.abs(deg).toFixed(1)}°  ·  Δφ = ${((dphi * 180) / Math.PI).toFixed(0)}° per channel`;
    }
  }

  function frame(now) {
    const t = (now - t0) / 1000;
    if (!pointer) thetaT = 0.5 * Math.sin(t * 0.33);
    theta += (thetaT - theta) * 0.05;
    if (t - lastSpawn > 0.5) { pulses.push({ born: t }); lastSpawn = t; }
    draw(t);
    if (running) requestAnimationFrame(frame);
  }
  function start() { if (running || reduce) return; running = true; requestAnimationFrame(frame); }
  function stop() { running = false; }

  function aim(clientY) {
    const r = host.getBoundingClientRect();
    const y = clientY - r.top;
    thetaT = Math.max(-1, Math.min(1, (y - G.yc) / (G.span * 0.75))) * (38 * Math.PI / 180);
    pointer = true;
    if (reduce) { theta = thetaT; draw(1.2); }
  }
  host.addEventListener("pointermove", (e) => aim(e.clientY));
  host.addEventListener("pointerdown", (e) => aim(e.clientY));
  host.addEventListener("pointerleave", () => { pointer = false; });

  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    visible && !document.hidden ? start() : stop();
  }, { rootMargin: "100px" }).observe(host);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : visible && start()));
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { layout(); draw((performance.now() - t0) / 1000); }, 150); });

  layout();
  if (reduce) { theta = 0.26; for (let k = 0; k < 6; k++) pulses.push({ born: -k * 0.6 }); }
  draw(reduce ? 1.2 : 0);
})();
