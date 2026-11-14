/* Shared interactions: nav, scroll progress, reveals, counters, tilt/glow,
   filters, BibTeX copy, lightbox, contact form. No dependencies. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;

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
        if (e.isIntersecting) {
          navMap.forEach((a) => a.classList.remove("active"));
          const a = navMap.get(e.target.id);
          if (a) a.classList.add("active");
        }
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
    $$(".w > span", el).forEach((s, i) => (s.style.transitionDelay = `${0.15 + i * 0.06}s`));
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
  });

  /* ---------- reveal on scroll (+ counters, charts) ---------- */
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      $$("[data-count]", e.target).forEach(count);
      if (e.target.hasAttribute("data-count")) count(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
  $$(".reveal, .na-chart, .process, .stats").forEach((el) => io.observe(el));
  $$("[data-stagger]").forEach((group) => {
    $$(".reveal", group).forEach((el, i) => el.style.setProperty("--d", `${i * 0.08}s`));
  });

  function count(el) {
    if (el.dataset.done) return; el.dataset.done = "1";
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    const pre = el.dataset.prefix || "", suf = el.dataset.suffix || "";
    if (reduce) { el.textContent = pre + to.toFixed(dec) + suf; return; }
    const t0 = performance.now(), dur = 1600;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = pre + (to * e).toFixed(dec) + suf;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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
        el.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ---------- filters (projects + publications) ---------- */
  $$("[data-filter-group]").forEach((group) => {
    const scope = document.getElementById(group.dataset.filterGroup);
    const btns = $$(".filter", group);
    btns.forEach((b) => b.addEventListener("click", () => {
      btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const f = b.dataset.filter;
      $$("[data-tags]", scope).forEach((item) => {
        const show = f === "all" || item.dataset.tags.split(" ").includes(f);
        item.hidden = !show;
        if (show && !reduce) { item.classList.remove("in"); requestAnimationFrame(() => item.classList.add("in")); }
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
    const cap = document.createElement("figcaption"); cap.className = "lb-cap"; cap.textContent = btn.dataset.zoom || img.alt;
    fig.append(big, cap); openLB(fig);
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
