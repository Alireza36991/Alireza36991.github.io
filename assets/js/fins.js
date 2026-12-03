/* Geometric-phase metasurface: every nanofin is rotated by half the local lens phase
   (Pancharatnam–Berry phase, θ = φ/2), so the pattern is a real metalens layout.
   The focus follows the visitor's pointer and the fins re-orient to chase it. */
(function () {
  const canvas = document.getElementById("fins");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const host = canvas.parentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let W = 0, H = 0, dpr = 1, fins = [], pitch = 20;
  const lens = { x: 0, y: 0, R: 0 }, focus = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let pointerInside = false, running = false, visible = false;
  const t0 = performance.now();

  function layout() {
    const rect = host.getBoundingClientRect();
    W = rect.width; H = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const mobile = W < 820;
    lens.x = mobile ? W * 0.5 : W * 0.75;
    lens.y = mobile ? Math.min(H * 0.24, 230) : H * 0.5;
    lens.R = mobile ? Math.min(W * 0.42, 190) : Math.min(H * 0.4, W * 0.235);
    pitch = Math.max(12, Math.min(22, lens.R / 19));
    fins = [];
    const n = Math.ceil(lens.R / pitch);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const x = lens.x + i * pitch, y = lens.y + j * pitch;
        const d = Math.hypot(x - lens.x, y - lens.y);
        if (d <= lens.R) fins.push({ x, y, edge: d / lens.R });
      }
    }
    if (!pointerInside) { focus.x = target.x = lens.x; focus.y = target.y = lens.y; }
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#05060A";
    ctx.fillRect(0, 0, W, H);
    const R = lens.R;
    const lambda = pitch * 4.6 * (1 + 0.1 * Math.sin(t * 0.6));
    const f = R * 0.8, kk = (2 * Math.PI) / lambda;

    ctx.globalCompositeOperation = "lighter";
    const rays = 18, cols = ["255,107,91", "87,227,154", "106,168,255", "255,214,107"];
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + t * 0.05;
      const len = R * (1.05 + 0.15 * Math.sin(t * 0.8 + i)), sp = 0.05;
      const g = ctx.createLinearGradient(focus.x, focus.y, focus.x + Math.cos(a) * len, focus.y + Math.sin(a) * len);
      const c = cols[i % cols.length];
      g.addColorStop(0, `rgba(${c},0.28)`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(focus.x, focus.y);
      ctx.lineTo(focus.x + Math.cos(a - sp) * len, focus.y + Math.sin(a - sp) * len);
      ctx.lineTo(focus.x + Math.cos(a + sp) * len, focus.y + Math.sin(a + sp) * len);
      ctx.closePath(); ctx.fill();
    }
    let g = ctx.createRadialGradient(lens.x, lens.y, R * 0.2, lens.x, lens.y, R * 1.05);
    g.addColorStop(0, "rgba(90,100,130,0.20)"); g.addColorStop(1, "rgba(90,100,130,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lens.x, lens.y, R * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";

    const L = pitch * 0.74, w = Math.max(2.2, pitch * 0.2);
    ctx.fillStyle = "#F4F6FB";
    for (let n = 0; n < fins.length; n++) {
      const p = fins[n];
      const dx = p.x - focus.x, dy = p.y - focus.y;
      const th = (kk * (Math.sqrt(dx * dx + dy * dy + f * f) - f)) / 2;
      const c = Math.cos(th), s = Math.sin(th);
      const fade = p.edge > 0.86 ? 1 - (p.edge - 0.86) / 0.14 : 1;
      ctx.globalAlpha = 0.86 * Math.max(0, fade);
      ctx.setTransform(c * dpr, s * dpr, -s * dpr, c * dpr, p.x * dpr, p.y * dpr);
      ctx.fillRect(-L / 2, -w / 2, L, w);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.globalCompositeOperation = "lighter";
    const pulse = 1 + 0.06 * Math.sin(t * 2.2), rr = pitch * 4.2 * pulse;
    g = ctx.createRadialGradient(focus.x, focus.y, 0, focus.x, focus.y, rr);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.75)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(focus.x, focus.y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  function frame(now) {
    const t = (now - t0) / 1000;
    if (!pointerInside) {
      target.x = lens.x + Math.sin(t * 0.37) * lens.R * 0.22;
      target.y = lens.y + Math.sin(t * 0.53 + 1.2) * lens.R * 0.16;
    }
    focus.x += (target.x - focus.x) * 0.06;
    focus.y += (target.y - focus.y) * 0.06;
    draw(t);
    if (running) requestAnimationFrame(frame);
  }
  function start() { if (running || reduce) return; running = true; requestAnimationFrame(frame); }
  function stop() { running = false; }

  host.addEventListener("pointermove", (e) => {
    const r = host.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const d = Math.hypot(x - lens.x, y - lens.y), m = Math.min(1, (lens.R * 0.85) / Math.max(d, 1));
    target.x = lens.x + (x - lens.x) * m; target.y = lens.y + (y - lens.y) * m;
    pointerInside = true;
    if (reduce) { focus.x = target.x; focus.y = target.y; draw(0); }
  });
  host.addEventListener("pointerleave", () => { pointerInside = false; });

  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    visible && !document.hidden ? start() : stop();
  }, { rootMargin: "100px" }).observe(host);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : visible && start()));
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { layout(); draw((performance.now() - t0) / 1000); }, 150); });

  layout();
  draw(0);
})();
