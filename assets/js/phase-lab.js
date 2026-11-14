/* Phase Lab: interactive hyperbolic metalens phase, zone pattern and chromatic focal shift.
   Ideal thin diffractive lens: φ(r) = −(2π/λd)(√(r²+f²) − f), f(λ) ≈ f·λd/λ. */
(function () {
  const $ = (id) => document.getElementById(id);
  const lab = $("phase-lab");
  if (!lab) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const S = { ld: 532, l: 532, f: 50, R: 25 };

  function wlRGB(nm) {
    let r = 0, g = 0, b = 0;
    if (nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    let a = 1;
    if (nm < 420) a = 0.4 + 0.6 * (nm - 380) / 40; else if (nm > 680) a = 0.4 + 0.6 * (720 - nm) / 40;
    const c = (v) => Math.round(255 * Math.pow(Math.max(0, v) * a, 0.8));
    return [c(r), c(g), c(b)];
  }
  const css = (rgb, al = 1) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${al})`;

  function fit(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }
  const phiW = (r, ld, f) => {
    const p = -(2 * Math.PI / (ld / 1000)) * (Math.sqrt(r * r + f * f) - f);
    return ((p % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  };

  function drawPhase() {
    const { ctx, w, h } = fit($("cv-phase"));
    const pad = { l: 34, r: 8, t: 8, b: 24 };
    const pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,.08)"; ctx.lineWidth = 1;
    ctx.font = "11px JetBrains Mono, monospace"; ctx.fillStyle = "#A9B1C6";
    ["0", "π", "2π"].forEach((t, i) => {
      const y = pad.t + ph - (i / 2) * ph;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillText(t, 6, y + 4);
    });
    ctx.fillText("0", pad.l, h - 6);
    const lbl = `r = ${S.R} µm`; ctx.fillText(lbl, w - pad.r - ctx.measureText(lbl).width, h - 6);
    const col = wlRGB(S.ld);
    ctx.strokeStyle = css(col); ctx.lineWidth = 1.4; ctx.beginPath();
    const N = Math.max(600, Math.round(pw * 3));
    let prev = null;
    for (let i = 0; i <= N; i++) {
      const r = (i / N) * S.R, p = phiW(r, S.ld, S.f);
      const x = pad.l + (i / N) * pw, y = pad.t + ph - (p / (2 * Math.PI)) * ph;
      if (prev !== null && Math.abs(p - prev) > Math.PI) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      prev = p;
    }
    ctx.stroke();
  }

  function drawMap() {
    const cv = $("cv-map"), { ctx, w, h } = fit(cv);
    ctx.clearRect(0, 0, w, h);
    const size = Math.min(w, h) - 8, cx = w / 2, cy = h / 2;
    const dpr = cv.width / w, px = Math.max(1, Math.round(size * dpr));
    const img = ctx.createImageData(px, px), d = img.data, col = wlRGB(S.ld);
    for (let j = 0; j < px; j++) {
      for (let i = 0; i < px; i++) {
        const x = ((i + 0.5) / px * 2 - 1) * S.R, y = ((j + 0.5) / px * 2 - 1) * S.R;
        const r = Math.hypot(x, y), k = (j * px + i) * 4;
        if (r > S.R) { d[k + 3] = 0; continue; }
        const v = 0.5 + 0.5 * Math.cos(phiW(r, S.ld, S.f));
        d[k] = 15 + v * (col[0] - 15); d[k + 1] = 19 + v * (col[1] - 19); d[k + 2] = 32 + v * (col[2] - 32); d[k + 3] = 255;
      }
    }
    const tmp = document.createElement("canvas"); tmp.width = px; tmp.height = px;
    tmp.getContext("2d").putImageData(img, 0, 0);
    ctx.drawImage(tmp, cx - size / 2, cy - size / 2, size, size);
  }

  function drawRays() {
    const { ctx, w, h } = fit($("cv-rays"));
    ctx.clearRect(0, 0, w, h);
    const fl = S.f * S.ld / S.l;
    const fMax = S.f * S.ld / 400 * 1.08;
    const x0 = 70, xs = (w - x0 - 20) / fMax;
    const cy = h / 2, ys = (h / 2 - 16) / S.R;
    // incoming beam
    ctx.fillStyle = "rgba(255,255,255,.03)"; ctx.fillRect(0, cy - S.R * ys, x0, 2 * S.R * ys);
    // reference foci for blue / green / red
    ctx.font = "11px JetBrains Mono, monospace";
    [450, 532, 650].forEach((nm) => {
      const fx = x0 + (S.f * S.ld / nm) * xs, c = wlRGB(nm);
      ctx.fillStyle = css(c, .55); ctx.beginPath(); ctx.arc(fx, cy, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(`${nm}`, fx - 12, cy + 18 + (nm === 532 ? 12 : 0));
    });
    // design focal plane
    const fd = x0 + S.f * xs;
    ctx.setLineDash([4, 5]); ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(fd, 8); ctx.lineTo(fd, h - 8); ctx.stroke(); ctx.setLineDash([]);
    // rays
    const col = wlRGB(S.l), fx = x0 + fl * xs, n = 13;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < n; i++) {
      const y = cy + ((i / (n - 1)) * 2 - 1) * S.R * ys;
      ctx.strokeStyle = css(col, .75); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(x0, y);
      const ex = w, ey = y + (cy - y) * (ex - x0) / (fx - x0);
      ctx.lineTo(ex, ey); ctx.stroke();
    }
    const g = ctx.createRadialGradient(fx, cy, 0, fx, cy, 16);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, css(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, cy, 16, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    // the lens
    ctx.fillStyle = "#E4E8F2"; ctx.fillRect(x0 - 2, cy - S.R * ys, 4, 2 * S.R * ys);
    ctx.fillStyle = "#A9B1C6"; ctx.fillText("metalens", x0 - 28, 14);
    ctx.fillText("design f", fd + 6, 14);
  }

  function update() {
    $("out-ld").textContent = `${S.ld} nm`;
    $("out-l").textContent = `${S.l} nm`;
    $("out-f").textContent = `${S.f} µm`;
    $("out-r").textContent = `${S.R} µm`;
    const NA = S.R / Math.hypot(S.R, S.f), fl = S.f * S.ld / S.l;
    $("ro-na").textContent = NA.toFixed(3);
    $("ro-f").textContent = `${fl.toFixed(1)} µm`;
    const df = fl - S.f;
    $("ro-df").textContent = `${df >= 0 ? "+" : "−"}${Math.abs(df).toFixed(1)} µm`;
    $("ro-spot").textContent = `${(S.l / 1000 / (2 * NA)).toFixed(2)} µm`;
    drawPhase(); drawMap(); drawRays();
  }

  [["in-ld", "ld"], ["in-l", "l"], ["in-f", "f"], ["in-r", "R"]].forEach(([id, k]) => {
    $(id).addEventListener("input", (e) => { S[k] = +e.target.value; update(); });
  });

  let sweeping = false;
  $("sweep").addEventListener("click", () => {
    if (sweeping) return;
    sweeping = true;
    const start = performance.now(), dur = reduce ? 1 : 4000, l0 = S.l;
    const step = (now) => {
      const p = Math.min(1, (now - start) / dur);
      S.l = Math.round(400 + 300 * (0.5 - 0.5 * Math.cos(p * Math.PI * 2)) * (p < 1 ? 1 : 0)) || l0;
      if (p >= 1) S.l = l0;
      $("in-l").value = S.l; update();
      if (p < 1) requestAnimationFrame(step); else sweeping = false;
    };
    requestAnimationFrame(step);
  });

  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(update, 120); });
  update();

  /* table-of-contents highlight */
  const links = Array.from(document.querySelectorAll(".toc a"));
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  links.forEach((a) => { const t = document.querySelector(a.getAttribute("href")); if (t) io.observe(t); });
})();
