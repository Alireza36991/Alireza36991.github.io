/* Hero: a live Huygens–Fresnel wave-optics simulation of a metalens.
   A plane wave (three wavelengths: 450, 532, 650 nm, shown at display scale) hits a row of
   meta-atoms. Each meta-atom re-radiates a cylindrical wavelet delayed by the hyperbolic lens
   phase; the GPU sums every wavelet at every pixel, so focusing, diffraction and chromatic
   aberration all emerge from the physics rather than being drawn.
   - "Achromatic": each wavelength receives its own ideal phase, so all colors share one focus.
   - "Single-wavelength": a geometric-phase lens designed for 532 nm. Its phase is the same for
     every color, so red focuses short and blue focuses long (f ∝ 1/λ). */
(function () {
  const canvas = document.getElementById("wavefield");
  if (!canvas) return;
  const hero = canvas.closest(".hero");
  const overlay = hero.querySelector(".lens-overlay");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MAXN = 72;

  let gl = null;
  try { gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: "high-performance" }); } catch (_) { gl = null; }
  if (!gl) { hero.classList.add("no-gl"); return; }

  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform vec2 uView;uniform float uPx;uniform vec2 uLens;uniform float uA;uniform vec2 uF;
uniform float uT;uniform float uMix;uniform vec3 uK;uniform float uK0;uniform float uN;
uniform float uNorm;uniform float uExp;
const int MAXN=${MAXN};
void main(){
  vec2 c=gl_FragCoord.xy*uPx;
  vec2 p=vec2(c.x,uView.y-c.y);
  vec3 tr=vec3(1.0,0.26,0.18),tg=vec3(0.20,1.0,0.44),tb=vec3(0.22,0.46,1.0);
  vec3 col=vec3(0.0);
  float lx=uLens.x,ly=uLens.y;
  if(p.x<lx){
    float env=1.0-smoothstep(uA*0.82,uA*1.02,abs(p.y-ly));
    float fade=smoothstep(-lx,0.0,p.x-lx);
    vec3 w=cos(uK*(p.x-lx)-vec3(uT));
    w=max(w,0.0);w=w*w*w;
    col=(tr*w.r+tg*w.g+tb*w.b)*0.10*env*(0.35+0.65*fade);
  }else{
    vec2 Er=vec2(0.0),Eg=vec2(0.0),Eb=vec2(0.0);
    float dxF=max(uF.x-lx,1.0);
    float st=2.0*uA/uN;
    for(int i=0;i<MAXN;i++){
      float fi=float(i);
      if(fi>=uN)break;
      float yj=ly-uA+(fi+0.5)*st;
      float ap=sqrt(sin(3.14159265*(fi+0.5)/uN));
      float dyF=uF.y-yj;
      float path=sqrt(dxF*dxF+dyF*dyF)-dxF;
      vec3 phi=mix(vec3(-uK0*path),-uK*path,uMix);
      vec2 d=p-vec2(lx,yj);
      float r=length(d)+1.0;
      float a=ap*(0.5+0.5*d.x/r)*inversesqrt(r);
      vec3 ph=uK*r+phi;
      Er+=a*vec2(cos(ph.r),sin(ph.r));
      Eg+=a*vec2(cos(ph.g),sin(ph.g));
      Eb+=a*vec2(cos(ph.b),sin(ph.b));
    }
    float ct=cos(uT),stt=sin(uT);
    float n=inversesqrt(uNorm);
    vec3 re=vec3(Er.x*ct+Er.y*stt,Eg.x*ct+Eg.y*stt,Eb.x*ct+Eb.y*stt)*n;
    vec3 I=vec3(dot(Er,Er),dot(Eg,Eg),dot(Eb,Eb))/uNorm;
    vec3 wv=max(re,0.0);
    vec3 m=1.15*I+0.55*pow(wv,vec3(1.35))+0.05*sqrt(I);
    col=tr*m.r+tg*m.g+tb*m.b;
    col*=smoothstep(0.0,14.0,p.x-lx);
  }
  vec2 q=p/uView-vec2(0.62,0.5);
  float vig=1.0-0.55*dot(q,q);
  col=1.0-exp(-col*uExp);
  col*=vig;
  col+=vec3(0.012,0.014,0.024);
  gl_FragColor=vec4(pow(col,vec3(0.92)),1.0);
}`;

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn("Wave simulation unavailable:", e); hero.classList.add("no-gl"); return; }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  ["uView", "uPx", "uLens", "uA", "uF", "uT", "uMix", "uK", "uK0", "uN", "uNorm", "uExp"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));

  const S = {
    W: 0, H: 0, q: 0.5, lens: { x: 0, y: 0 }, A: 0, N: 64, lam0: 24,
    focus: { x: 0, y: 0 }, target: { x: 0, y: 0 }, mix: 1, mixTarget: 1,
    pointer: false, t: 0, running: false, visible: true, frames: [],
  };
  const LAMBDAS = [650, 532, 450];

  function layout() {
    const r = hero.getBoundingClientRect();
    S.W = r.width; S.H = r.height;
    const mobile = S.W < 820;
    const vh = Math.min(S.H, window.innerHeight);
    if (mobile) {
      S.lens.x = Math.max(28, S.W * 0.1);
      S.lens.y = vh * 0.27;
      S.A = Math.min(vh * 0.17, S.W * 0.4);
      S.N = 44; S.lam0 = 15;
    } else {
      S.lens.x = S.W * 0.56;
      S.lens.y = vh * 0.5;
      S.A = Math.min(vh * 0.34, 330);
      S.lam0 = Math.max(18, Math.min(28, vh * 0.028));
      S.N = Math.min(MAXN, Math.ceil((2 * S.A) / ((S.lam0 * 450) / 532 / 1.85)));
    }
    resize();
    home();
    if (!S.pointer) { S.focus.x = S.target.x; S.focus.y = S.target.y; }
    buildOverlay();
  }
  function home() {
    const span = S.W - S.lens.x;
    S.homeX = S.lens.x + span * (S.W < 820 ? 0.55 : 0.5);
    S.homeY = S.lens.y;
    if (!S.pointer) { S.target.x = S.homeX; S.target.y = S.homeY; }
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(2, Math.round(S.W * dpr * S.q));
    canvas.height = Math.max(2, Math.round(S.H * dpr * S.q));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  // --- crisp metalens drawn on top: substrate + nanopillars whose height encodes the local phase
  let pillars = [], ring = null;
  function buildOverlay() {
    if (!overlay) return;
    const NS = "http://www.w3.org/2000/svg";
    overlay.setAttribute("viewBox", `0 0 ${S.W} ${S.H}`);
    overlay.replaceChildren();
    const sub = document.createElementNS(NS, "rect");
    sub.setAttribute("x", S.lens.x - 7); sub.setAttribute("y", S.lens.y - S.A - 10);
    sub.setAttribute("width", 7); sub.setAttribute("height", 2 * S.A + 20); sub.setAttribute("rx", 2);
    sub.setAttribute("class", "lo-sub");
    overlay.appendChild(sub);
    pillars = [];
    const step = (2 * S.A) / S.N;
    for (let i = 0; i < S.N; i++) {
      const pr = document.createElementNS(NS, "rect");
      pr.setAttribute("x", S.lens.x); pr.setAttribute("y", S.lens.y - S.A + i * step + step * 0.22);
      pr.setAttribute("height", Math.max(1.4, step * 0.56)); pr.setAttribute("width", 4);
      pr.setAttribute("class", "lo-pillar");
      overlay.appendChild(pr); pillars.push(pr);
    }
    ring = document.createElementNS(NS, "circle");
    ring.setAttribute("r", 14); ring.setAttribute("class", "lo-ring");
    overlay.appendChild(ring);
  }
  let lastPF = { x: -1, y: -1 };
  function updateOverlay() {
    if (!pillars.length) return;
    if (Math.abs(lastPF.x - S.focus.x) + Math.abs(lastPF.y - S.focus.y) < 0.4) return;
    lastPF = { x: S.focus.x, y: S.focus.y };
    const k0 = (2 * Math.PI) / S.lam0, step = (2 * S.A) / S.N, dxF = Math.max(1, S.focus.x - S.lens.x);
    for (let i = 0; i < S.N; i++) {
      const yj = S.lens.y - S.A + (i + 0.5) * step;
      const path = Math.hypot(dxF, S.focus.y - yj) - dxF;
      let ph = (-k0 * path) % (2 * Math.PI); if (ph < 0) ph += 2 * Math.PI;
      pillars[i].setAttribute("width", (3 + (ph / (2 * Math.PI)) * 12).toFixed(1));
    }
    ring.setAttribute("cx", S.target.x.toFixed(1)); ring.setAttribute("cy", S.target.y.toFixed(1));
  }

  function norm() {
    // peak |E|² at the focus for a perfectly phased lens (normalizes brightness)
    const step = (2 * S.A) / S.N; let s = 0;
    for (let i = 0; i < S.N; i++) {
      const yj = S.lens.y - S.A + (i + 0.5) * step;
      const dx = S.focus.x - S.lens.x, dy = S.focus.y - yj, r = Math.hypot(dx, dy) + 1;
      s += Math.sqrt(Math.sin((Math.PI * (i + 0.5)) / S.N)) * (0.5 + 0.5 * dx / r) / Math.sqrt(r);
    }
    return Math.max(1e-6, s * s);
  }

  function draw() {
    const k = LAMBDAS.map((l) => (2 * Math.PI) / ((S.lam0 * l) / 532));
    gl.uniform2f(U.uView, S.W, S.H);
    gl.uniform1f(U.uPx, S.W / canvas.width);
    gl.uniform2f(U.uLens, S.lens.x, S.lens.y);
    gl.uniform1f(U.uA, S.A);
    gl.uniform2f(U.uF, S.focus.x, S.focus.y);
    gl.uniform1f(U.uT, S.t);
    gl.uniform1f(U.uMix, S.mix);
    gl.uniform3f(U.uK, k[0], k[1], k[2]);
    gl.uniform1f(U.uK0, (2 * Math.PI) / S.lam0);
    gl.uniform1f(U.uN, S.N);
    gl.uniform1f(U.uNorm, norm());
    gl.uniform1f(U.uExp, 2.1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    updateOverlay();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!S.pointer) {
      const t = now / 1000, span = S.W - S.lens.x;
      S.target.x = S.homeX + Math.sin(t * 0.21) * span * 0.08;
      S.target.y = S.homeY + Math.sin(t * 0.33 + 1.1) * S.A * 0.22;
    }
    S.focus.x += (S.target.x - S.focus.x) * 0.07;
    S.focus.y += (S.target.y - S.focus.y) * 0.07;
    S.mix += (S.mixTarget - S.mix) * 0.06;
    S.t += dt * 4.2;
    draw();
    // adaptive quality: keep the hero smooth on slower GPUs
    S.frames.push(dt);
    if (S.frames.length >= 40) {
      const avg = S.frames.reduce((a, b) => a + b, 0) / S.frames.length; S.frames = [];
      if (avg > 0.026 && S.q > 0.28) { S.q *= 0.8; resize(); }
    }
    if (S.running) requestAnimationFrame(frame);
  }
  function start() { if (S.running || reduce) return; S.running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { S.running = false; }

  function aim(clientX, clientY) {
    const r = hero.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    const minX = S.lens.x + Math.max(90, (S.W - S.lens.x) * 0.2);
    S.target.x = Math.min(S.W - 40, Math.max(minX, x));
    S.target.y = Math.min(S.lens.y + S.A * 0.95, Math.max(S.lens.y - S.A * 0.95, y));
    S.pointer = true;
    if (reduce) { S.focus.x = S.target.x; S.focus.y = S.target.y; draw(); }
  }
  hero.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) aim(e.clientX, e.clientY); });
  hero.addEventListener("pointerdown", (e) => { if (!e.target.closest("a,button")) aim(e.clientX, e.clientY); });
  hero.addEventListener("pointerleave", () => { S.pointer = false; });

  // mode switch: achromatic vs single-wavelength design
  const note = document.getElementById("sim-note");
  const NOTES = {
    1: "Each color gets its own ideal phase, so all three wavelengths meet at one focal spot.",
    0: "Designed for 532 nm only: red focuses short and blue focuses long. That's chromatic aberration.",
  };
  document.querySelectorAll("[data-sim-mode]").forEach((b) => b.addEventListener("click", () => {
    const m = +b.dataset.simMode;
    S.mixTarget = m;
    S.pointer = false; // glide back to the axis so the color separation reads clearly
    document.querySelectorAll("[data-sim-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    if (note) note.textContent = NOTES[m];
    if (reduce) { S.mix = m; draw(); }
  }));

  new IntersectionObserver((es) => {
    S.visible = es[0].isIntersecting;
    S.visible && !document.hidden ? start() : stop();
  }).observe(hero);
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : S.visible && start()));
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { layout(); draw(); }, 150); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); hero.classList.add("no-gl"); });

  layout();
  draw();
  hero.classList.add("gl-ready");
  start();
})();
