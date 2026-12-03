/* Page interactions. No dependencies.
   Optics-inspired effects: chromatic aberration on fast scroll, a "photon" glow that follows
   the pointer, a magnifying loupe on figures, numerical-aperture light cones, a spectral light
   ray along the timeline, and aperture (iris) transitions in the design-to-device story. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- nav state + scroll progress ---------- */
  const nav = $(".nav"), bar = $(".progress");
  function onScroll() {
    const y = window.scrollY;
    if (nav) nav.classList.toggle("scrolled", y > 24);
    if (bar) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty("--p", h > 0 ? (y / h).toFixed(4) : 0);
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- mobile menu ---------- */
  const menuBtn = $(".menu-btn"), links = $(".nav-links");
  if (menuBtn && links) {
    menuBtn.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    $$("a", links).forEach((a) => a.addEventListener("click", () => {
      links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false");
    }));
  }

  /* ---------- active section in nav ---------- */
  const navMap = new Map($$(".nav-links a[href^='#']").map((a) => [a.getAttribute("href").slice(1), a]));
  if (navMap.size) {
    const so = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        navMap.forEach((a) => a.classList.remove("active"));
        const a = navMap.get(e.target.id);
        if (a) a.classList.add("active");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    navMap.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
  }

  /* ---------- split headline words ---------- */
  $$(".split").forEach((el) => {
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement("span"); w.className = "w";
            const i = document.createElement("span"); i.textContent = part;
            w.appendChild(i); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
    const intro = root.classList.contains("intro") ? 1.6 : 0;
    $$(".w > span", el).forEach((s, i) => (s.style.transitionDelay = `${intro + 0.1 + i * 0.06}s`));
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
  });
  if (root.classList.contains("intro")) {
    $$(".hero .reveal").forEach((el) => {
      const d = parseFloat(el.style.getPropertyValue("--d")) || 0;
      el.style.setProperty("--d", `${d + 1.5}s`);
    });
  }

  /* ---------- reveal on scroll (+ counters) ---------- */
  const watched = ".reveal, .process, .stats";
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      show(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  $$(watched).forEach((el) => io.observe(el));
  $$("[data-stagger]").forEach((group) => {
    $$(".reveal", group).forEach((el, i) => el.style.setProperty("--d", `${i * 0.08}s`));
  });
  function show(el) {
    el.classList.add("in");
    $$("[data-count]", el).forEach(count);
    if (el.hasAttribute("data-count")) count(el);
  }
  // safety net: anything on screen or already scrolled past is always shown
  let st;
  function sweep() {
    $$(".reveal:not(.in), .stats:not(.in)").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) show(el);
    });
  }
  window.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(sweep, 160); }, { passive: true });
  window.addEventListener("load", () => setTimeout(sweep, 1400));

  function count(el) {
    if (el.dataset.done) return; el.dataset.done = "1";
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    if (reduce) { el.textContent = pre + to.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 1800;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + (to * e).toFixed(dec) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- chromatic aberration on fast scroll ---------- */
  if (!reduce) {
    let lastY = window.scrollY, ca = 0, raf = 0;
    const tick = () => {
      const y = window.scrollY, v = y - lastY; lastY = y;
      const target = Math.min(7, Math.abs(v) * 0.11);
      ca += (target - ca) * 0.22;
      if (ca > 0.04 || Math.abs(v) > 0) { root.style.setProperty("--ca", ca.toFixed(2) + "px"); raf = requestAnimationFrame(tick); }
      else { root.style.setProperty("--ca", "0px"); raf = 0; }
    };
    window.addEventListener("scroll", () => { if (!raf) { lastY = window.scrollY; raf = requestAnimationFrame(tick); } }, { passive: true });
  }

  /* ---------- hero parallax ---------- */
  const heroInner = $(".hero-inner");
  if (heroInner && !reduce) {
    let hr = 0;
    window.addEventListener("scroll", () => {
      if (hr) return;
      hr = requestAnimationFrame(() => {
        hr = 0;
        const y = window.scrollY, h = window.innerHeight;
        if (y > h * 1.2) return;
        heroInner.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0)`;
        heroInner.style.opacity = String(clamp(1 - y / (h * 0.85), 0, 1));
      });
    }, { passive: true });
  }

  /* ---------- photon cursor glow ---------- */
  if (fine && !reduce) {
    const ph = document.createElement("div"); ph.className = "photon"; ph.setAttribute("aria-hidden", "true");
    document.body.appendChild(ph);
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, raf = 0;
    const loop = () => {
      x += (tx - x) * 0.16; y += (ty - y) * 0.16;
      ph.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.4 ? requestAnimationFrame(loop) : 0;
    };
    window.addEventListener("pointermove", (e) => { tx = e.clientX; ty = e.clientY; if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
    document.addEventListener("pointerover", (e) => ph.classList.toggle("hot", !!e.target.closest("a, button, [data-loupe], .lesson")));
    document.addEventListener("pointerleave", () => (ph.style.opacity = "0"));
    document.addEventListener("pointerenter", () => (ph.style.opacity = ""));
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduce) {
    $$(".btn").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty("--tx", `${((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1)}px`);
        b.style.setProperty("--ty", `${((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1)}px`);
      });
      b.addEventListener("pointerleave", () => { b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); });
    });
  }

  /* ---------- pointer glow + gentle 3D tilt ---------- */
  $$(".glow").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });
  if (fine && !reduce) {
    $$(".tilt").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(1000px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-6px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ---------- loupe: a magnifying lens over figures ---------- */
  function drawnRect(img) {
    // where the bitmap is actually painted inside the <img> box (object-fit aware)
    const box = img.getBoundingClientRect(), cs = getComputedStyle(img);
    const nw = img.naturalWidth || box.width, nh = img.naturalHeight || box.height;
    const pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0;
    const bw = box.width - pl - (parseFloat(cs.paddingRight) || 0), bh = box.height - pt - (parseFloat(cs.paddingBottom) || 0);
    const fit = cs.objectFit;
    let s = 1;
    if (fit === "contain") s = Math.min(bw / nw, bh / nh);
    else if (fit === "cover") s = Math.max(bw / nw, bh / nh);
    else return { x: box.left + pl, y: box.top + pt, w: bw, h: bh };
    const w = nw * s, h = nh * s;
    const [ox, oy] = (cs.objectPosition || "50% 50%").split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
    return { x: box.left + pl + (bw - w) * ox, y: box.top + pt + (bh - h) * (isNaN(oy) ? 0.5 : oy), w, h };
  }
  if (fine && !reduce) {
    $$("[data-loupe]").forEach((boxEl) => {
      const img = $("img", boxEl); if (!img) return;
      const lens = document.createElement("span"); lens.className = "loupe"; lens.setAttribute("aria-hidden", "true");
      boxEl.appendChild(lens);
      const Z = 2.6, R = 80;
      boxEl.addEventListener("pointerenter", () => { lens.style.backgroundImage = `url("${img.currentSrc || img.src}")`; boxEl.classList.add("loupe-on"); });
      boxEl.addEventListener("pointerleave", () => boxEl.classList.remove("loupe-on"));
      boxEl.addEventListener("pointermove", (e) => {
        const b = boxEl.getBoundingClientRect(), d = drawnRect(img);
        const lx = e.clientX - b.left, ly = e.clientY - b.top;
        lens.style.left = `${lx}px`; lens.style.top = `${ly}px`;
        lens.style.backgroundSize = `${d.w * Z}px ${d.h * Z}px`;
        lens.style.backgroundPosition = `${-((e.clientX - d.x) * Z - R)}px ${-((e.clientY - d.y) * Z - R)}px`;
      });
    });
  }

  /* ---------- numerical-aperture light cones (660 nm) ---------- */
  const cones = $("#na-cones");
  if (cones) {
    // Each fan is the cone of light converging on the focus; its half-angle is θ = arcsin(NA).
    const NS = "http://www.w3.org/2000/svg";
    const W = 540, H = 262, fy = 188, topY = 30, colW = 164, R = 230;
    const lenses = [{ x: 92, na: 0.54 }, { x: 270, na: 0.92 }, { x: 448, na: 0.97 }];
    const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); (parent || cones).appendChild(n); return n; };
    cones.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const defs = el("defs", {});
    const fan = el("linearGradient", { id: "fan", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": "rgba(255,90,78,0)" }, fan);
    el("stop", { offset: 1, "stop-color": "rgba(255,120,100,.62)" }, fan);
    const rg = el("radialGradient", { id: "spot" }, defs);
    el("stop", { offset: 0, "stop-color": "#FFFFFF" }, rg); el("stop", { offset: 0.35, "stop-color": "rgba(255,170,150,.85)" }, rg); el("stop", { offset: 1, "stop-color": "rgba(255,90,78,0)" }, rg);
    el("text", { x: 4, y: 14, class: "lbl2" }).textContent = "λ = 660 nm · cone half-angle θ = arcsin(NA)";
    lenses.forEach((L, i) => {
      const th = Math.asin(L.na), t = Math.tan(th), span = fy - topY;
      const clip = el("clipPath", { id: `col${i}` }, defs);
      el("rect", { x: L.x - colW / 2, y: topY, width: colW, height: fy - topY + 1 }, clip);
      const g = el("g", { "clip-path": `url(#col${i})` });
      el("polygon", { points: `${L.x},${fy} ${L.x - span * t},${topY} ${L.x + span * t},${topY}`, fill: "url(#fan)" }, g);
      [-1, -0.62, -0.25, 0.25, 0.62, 1].forEach((s) => {
        const a = s * th; // rays converge on the focus; dashes flow toward it
        el("line", { x1: L.x + Math.sin(a) * R, y1: fy - Math.cos(a) * R, x2: L.x, y2: fy, class: "ray" }, g);
      });
      el("line", { x1: L.x, y1: topY, x2: L.x, y2: fy, stroke: "rgba(255,255,255,.18)", "stroke-dasharray": "2 4" });
      const ar = 38, ex = L.x - ar * Math.sin(th), ey = fy - ar * Math.cos(th);
      el("path", { d: `M ${L.x} ${fy - ar} A ${ar} ${ar} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}`, fill: "none", stroke: "rgba(255,255,255,.75)", "stroke-width": 1.2 });
      el("text", { x: (L.x - 52 * Math.sin(th / 2)).toFixed(1), y: (fy - 52 * Math.cos(th / 2) + 4).toFixed(1), "text-anchor": "middle", class: "lbl" }).textContent = "θ";
      el("circle", { cx: L.x, cy: fy, r: 13, fill: "url(#spot)", class: "pulse" });
      el("circle", { cx: L.x, cy: fy, r: 2.4, fill: "#FFFFFF" });
      el("text", { x: L.x, y: fy + 34, "text-anchor": "middle", class: "lbl" }).textContent = `NA ${L.na.toFixed(2)}`;
      el("text", { x: L.x, y: fy + 52, "text-anchor": "middle", class: "lbl2" }).textContent = `θ = ${((th * 180) / Math.PI).toFixed(1)}°`;
    });
  }

  /* ---------- timeline: a light ray travels down as you read ---------- */
  const tl = $(".timeline");
  if (tl) {
    const items = $$(".tl-item", tl);
    let tr = 0;
    const update = () => {
      tr = 0;
      const r = tl.getBoundingClientRect(), mark = window.innerHeight * 0.62;
      tl.style.setProperty("--tp", clamp((mark - r.top) / r.height, 0, 1).toFixed(3));
      items.forEach((li) => li.classList.toggle("lit", li.getBoundingClientRect().top + 14 < mark));
    };
    window.addEventListener("scroll", () => { if (!tr) tr = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- design-to-device story: aperture transitions ---------- */
  const story = $(".story");
  if (story) {
    const steps = $$(".step-block", story), figs = $$(".sv", story);
    const num = $(".sv-count span", story), cap = $(".sv-cap", story);
    let cur = -1, sr = 0;
    const set = (i) => {
      if (i === cur) return; cur = i;
      steps.forEach((s, k) => s.classList.toggle("is-active", k === i));
      figs.forEach((f, k) => f.classList.toggle("is-active", k === i));
      if (num) num.textContent = String(i + 1).padStart(2, "0");
      if (cap && figs[i]) cap.textContent = figs[i].dataset.cap || "";
    };
    // the step whose middle is nearest the middle of the screen is the active one
    const pick = () => {
      sr = 0;
      const mid = window.innerHeight / 2; let best = 0, bd = Infinity;
      steps.forEach((s, k) => { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = k; } });
      set(best);
    };
    window.addEventListener("scroll", () => { if (!sr) sr = requestAnimationFrame(pick); }, { passive: true });
    window.addEventListener("resize", pick);
    pick();
  }

  /* ---------- filters (projects + publications) ---------- */
  $$("[data-filter-group]").forEach((group) => {
    const scope = document.getElementById(group.dataset.filterGroup);
    const btns = $$(".filter", group);
    btns.forEach((b) => b.addEventListener("click", () => {
      btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const f = b.dataset.filter;
      $$("[data-tags]", scope).forEach((item) => {
        const showIt = f === "all" || item.dataset.tags.split(" ").includes(f);
        item.hidden = !showIt;
        if (showIt) item.classList.add("in");
      });
    }));
  });

  /* ---------- toast ---------- */
  const toast = $(".toast");
  let tt;
  function say(msg) {
    if (!toast) return;
    toast.textContent = msg; toast.classList.add("show");
    clearTimeout(tt); tt = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  /* ---------- lightbox ---------- */
  const lb = $(".lightbox"), lbBody = lb && $(".lb-body", lb);
  function openLB(node) {
    if (!lb) return;
    lbBody.replaceChildren(node);
    if (typeof lb.showModal === "function") lb.showModal(); else lb.setAttribute("open", "");
  }
  if (lb) {
    $(".lb-close", lb).addEventListener("click", () => lb.close());
    lb.addEventListener("click", (e) => { if (e.target === lb) lb.close(); });
  }
  $$("[data-zoom]").forEach((btn) => btn.addEventListener("click", () => {
    const img = $("img", btn);
    const fig = document.createElement("figure"); fig.style.margin = "0";
    const big = document.createElement("img"); big.src = img.currentSrc || img.src; big.alt = img.alt;
    const capEl = document.createElement("figcaption"); capEl.className = "lb-cap"; capEl.textContent = btn.dataset.zoom || img.alt;
    fig.append(big, capEl); openLB(fig);
  }));

  /* ---------- copy BibTeX / code ---------- */
  async function copy(text, ok) {
    try { await navigator.clipboard.writeText(text); say(ok); return true; }
    catch (_) { return false; }
  }
  $$("[data-bib]").forEach((b) => b.addEventListener("click", async () => {
    const src = document.getElementById(b.dataset.bib);
    const text = src ? src.textContent.trim() : "";
    if (!(await copy(text, "BibTeX copied to clipboard"))) {
      const pre = document.createElement("pre"); pre.textContent = text; openLB(pre);
    }
  }));
  $$(".copy-code").forEach((b) => b.addEventListener("click", async () => {
    const code = b.parentElement.querySelector("code");
    if (!(await copy(code.textContent, "Code copied"))) say("Select the code to copy it");
  }));

  /* ---------- contact form ---------- */
  const form = $("#contact-form");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const note = $(".form-note", form);
      const action = form.getAttribute("action") || "";
      if (!action || action.includes("YOUR_FORM_ID")) {
        // No form service yet: open the visitor's email app with the message pre-filled.
        const to = form.dataset.mailto || "";
        const fd = new FormData(form);
        const subject = `Website message from ${fd.get("name") || "a visitor"}`;
        const body = `${fd.get("message") || ""}\n\n— ${fd.get("name") || ""} (${fd.get("email") || ""})`;
        window.location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        note.textContent = "Opening your email app… If nothing happens, email the address shown here.";
        return;
      }
      note.textContent = "Sending…";
      try {
        const res = await fetch(action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } });
        if (res.ok) { form.reset(); note.textContent = "Thanks! Your message was sent."; }
        else note.textContent = "Something went wrong. Please email me directly.";
      } catch (_) { note.textContent = "Couldn't send right now. Please email me directly."; }
    });
  }

  const yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();
})();
