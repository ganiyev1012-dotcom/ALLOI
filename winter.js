/* ALLOI Winter Wonderland — Canvas 2D
   bg: manzara · fx: qor, yer, to‘plar, qorbobo · top: yozuv ustidagi qor uyumi */
(() => {
"use strict";
const $ = (s) => document.querySelector(s);
const mobile = matchMedia("(pointer:coarse)").matches || innerWidth < 721;
const reduce = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const MAXR = mobile ? 44 : 62;
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
const lerpC = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), x = p(a), y = p(b);
  return "rgb(" + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join() + ")";
};
if (!CanvasRenderingContext2D.prototype.roundRect)
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };
let W = 0, H = 0, dpr = 1;
const cv = { sky: $("#sky"), bg: $("#bg"), fx: $("#fx"), top: $("#top") };
const cx = {};
for (const k in cv) cx[k] = cv[k].getContext("2d");

/* ---------- Kun/tun: Toshkent vaqti (UTC+5), silliq o‘tish, qo‘lda almashtirish ---------- */
const Theme = {
  mode: "auto", k: 0, tk: 0,
  get dark() { return this.k > 0.5; },
  hour() { const n = new Date(); return (n.getUTCHours() + 5 + n.getUTCMinutes() / 60) % 24; },
  target() { const h = this.hour(); this.tk = this.mode === "auto" ? (h >= 17.5 || h < 7.5 ? 1 : 0) : this.mode === "night" ? 1 : 0; },
  init() {
    const m = store.get("alloi-mode");
    if (["auto", "night", "day"].includes(m)) this.mode = m;
    this.target(); this.k = this.tk; this.apply(); this.label();
    setInterval(() => this.target(), 30000);
  },
  cycle() { this.mode = { auto: "night", night: "day", day: "auto" }[this.mode]; store.set("alloi-mode", this.mode); this.target(); this.label(); },
  label() {
    const b = $("#tgl"), t = { auto: "avtomatik (Toshkent vaqti)", night: "tun", day: "kunduz" }[this.mode];
    b.textContent = { auto: "🕒", night: "☾", day: "☀" }[this.mode]; b.title = "Rejim: " + t; b.setAttribute("aria-label", "Rejim: " + t);
  },
  step(dt) {
    if (this.k === this.tk) return false;
    const d = this.tk - this.k;
    this.k = reduce || Math.abs(d) < 0.003 ? this.tk : this.k + d * Math.min(1, dt * 0.9);
    this.apply();
    return true;
  },
  apply() {
    const r = document.documentElement;
    r.dataset.theme = this.dark ? "dark" : "light";
    r.style.setProperty("--night", this.k.toFixed(3));
    $("meta[name=theme-color]").content = this.dark ? "#05060d" : "#cfe6ff";
    Lamp.on = this.k > 0.02;
  },
};

/* ---------- Yer (balandlik xaritasi: izlar va qor qatlami) ---------- */
const Ground = {
  step: 4, n: 0, snow: null,
  base(x) { return H * 0.86 + Math.sin(x * 0.004) * 5 + Math.sin(x * 0.011) * 2; },
  surf(x) { return this.base(x) - this.snow[clamp(Math.round(x / this.step), 0, this.n - 1)]; },
  resize() {
    const o = this.snow;
    this.n = Math.ceil(W / this.step) + 1;
    this.snow = new Float32Array(this.n);
    if (o) this.snow.set(o.subarray(0, Math.min(o.length, this.n)));
  },
  add(x, a) {
    const i = Math.round(x / this.step);
    for (let k = -2; k <= 2; k++) if (this.snow[i + k] !== undefined) this.snow[i + k] = Math.min(6, this.snow[i + k] + a * (1 - Math.abs(k) / 3));
  },
  shade(c) {
    const k = Theme.k;
    c.fillStyle = "rgba(60,255,170," + 0.05 * k + ")"; c.fillRect(0, H * 0.82, W, H * 0.2);
    for (const s of Scene.sh) {
      c.fillStyle = "rgba(25,35,80," + (0.14 + 0.12 * k) + ")";
      c.beginPath(); c.moveTo(s.x - s.w, s.y); c.lineTo(s.x + s.w, s.y); c.lineTo(s.x + s.h * 0.85, s.y + s.h * 0.1); c.closePath(); c.fill();
      const lp = Math.max(0, 1 - Math.abs(s.x - Lamp.hx) / (H * 0.6)) * k;
      if (lp > 0.05) {
        const dir = Math.sign(s.x - Lamp.hx) || 1;
        c.fillStyle = "rgba(25,30,70," + 0.24 * lp + ")";
        c.beginPath(); c.moveTo(s.x - s.w, s.y); c.lineTo(s.x + s.w, s.y); c.lineTo(s.x + dir * s.h * 0.7, s.y + s.h * 0.06); c.closePath(); c.fill();
      }
    }
  },
  texture() {
    const [o, c] = mk(), r = rng(21);
    for (let i = 0; i < 140; i++) {
      const x = r() * W, y = H * 0.82 + r() * H * 0.18, rr = 30 + r() * 120, g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, r() < 0.5 ? "rgba(90,110,180,.10)" : "rgba(255,255,255,.14)"); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.save(); c.translate(x, y); c.scale(1, 0.22); c.translate(-x, -y); c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); c.restore();
    }
    c.fillStyle = "#fff";
    for (let i = 0; i < 260; i++) { c.globalAlpha = 0.2 + r() * 0.6; c.fillRect(r() * W, H * 0.86 + r() * H * 0.14, 1.2, 1.2); }
    this.tex = o;
  },
  carve(x, r) {
    const a = Math.max(0, Math.floor((x - r) / this.step)), b = Math.min(this.n - 1, Math.ceil((x + r) / this.step));
    for (let i = a; i <= b; i++) { const d = Math.abs(i * this.step - x) / r; this.snow[i] = Math.min(this.snow[i], -5 * (1 - d * d)); }
  },
  draw(c) {
    const k = Theme.k, g = c.createLinearGradient(0, H * 0.82, 0, H);
    g.addColorStop(0, lerpC("#ffffff", "#c3d4f7", k));
    g.addColorStop(1, lerpC("#cfe0f5", "#3c5190", k));
    c.beginPath();
    c.moveTo(0, H);
    for (let i = 0; i < this.n; i++) c.lineTo(i * this.step, this.base(i * this.step) - this.snow[i]);
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    c.save(); c.clip(); if (this.tex) c.drawImage(this.tex, 0, 0, W, H); Scene.road(c, H * 0.84, H); this.shade(c); c.restore();
    c.fillStyle = "rgba(70,90,150,.4)";
    for (let i = 0; i < this.n; i++) if (this.snow[i] < -1) c.fillRect(i * this.step, this.base(i * this.step) - this.snow[i], this.step, 2);
  },
};

/* ---------- Ko‘cha fonari ---------- */
const Lamp = {
  on: true, px: 0, hx: 0, hy: 0, top: 0,
  layout() {
    this.px = W - clamp(W * 0.07, 44, 120);
    this.top = H * (mobile ? 0.5 : 0.4);
    this.hx = this.px - clamp(W * 0.07, 50, 110);
    this.hy = this.top + 8;
  },
  body(c, d) {
    const gy = Ground.base(this.px), pw = mobile ? 5 : 7;
    c.save();
    c.strokeStyle = "#2b3350"; c.lineCap = "round"; c.lineWidth = pw;
    c.beginPath(); c.moveTo(this.px, gy + 4); c.lineTo(this.px, this.top + 20);
    c.quadraticCurveTo(this.px, this.top - 4, this.hx + 22, this.hy - 6); c.stroke();
    c.fillStyle = "#262c42"; c.fillRect(this.px - pw, gy - 10, pw * 2, 14);
    c.translate(this.hx, this.hy); c.rotate(0.08);
    c.fillStyle = "#2a3150"; c.beginPath(); c.roundRect(-28, -6, 56, 12, 6); c.fill();
    c.fillStyle = d ? "#fff6d6" : "#8fa0b8"; c.beginPath(); c.roundRect(-26, 3, 52, 6, 3); c.fill();
    c.restore();
  },
  glow(c, t) {
    const k = Theme.k;
    if (k < 0.01) return;
    const fl = 1 + Math.sin(t * 0.0021) * 0.01, hx = this.hx, hy = this.hy + 6, gy = Ground.base(hx);
    const rad = (x, y, r1, st, sx, sy) => {
      c.save(); c.translate(x, y); c.scale(sx, sy);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r1);
      st.forEach(([o, a]) => g.addColorStop(o, "rgba(255,210,140," + a + ")"));
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, r1, 0, TAU); c.fill(); c.restore();
    };
    c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = k;
    rad(hx, hy, H * 0.7 * fl, [[0, 0.22], [0.25, 0.12], [0.6, 0.04], [1, 0]], 1, 1);
    rad(hx, hy, H * 0.22, [[0, 0.5], [0.4, 0.2], [1, 0]], 1, 1);
    rad(hx, hy, 60, [[0, 0.95], [0.3, 0.45], [1, 0]], 1, 1);
    for (const [hw, a] of [[H * 0.12, 0.05], [H * 0.2, 0.04], [H * 0.3, 0.03]]) {
      const g = c.createLinearGradient(0, hy, 0, gy);
      g.addColorStop(0, "rgba(255,225,160," + a * 2 + ")"); g.addColorStop(1, "rgba(255,225,160," + a * 0.2 + ")");
      c.fillStyle = g; c.beginPath(); c.moveTo(hx - 22, hy); c.lineTo(hx + 22, hy); c.lineTo(hx + hw, gy); c.lineTo(hx - hw, gy); c.closePath(); c.fill();
    }
    rad(hx, gy + 8, H * 0.5, [[0, 0.6], [0.3, 0.3], [0.65, 0.1], [1, 0]], 1, 0.16);
    rad(hx, gy + 8, H * 0.18, [[0, 0.55], [1, 0]], 1, 0.18);
    c.restore();
  },
};

/* ---------- Manzara (bir marta chiziladi) ---------- */
const noise = (seed) => {
  const r = rng(seed), t = Array.from({ length: 256 }, r);
  return (x) => { const i = Math.floor(x), f = x - i, a = t[i & 255], b = t[(i + 1) & 255], u = f * f * (3 - 2 * f); return a + (b - a) * u; };
};
const hex3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 144665)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, s) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, s), b = hash2(ix + 1, iy, s), c = hash2(ix, iy + 1, s), d = hash2(ix + 1, iy + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
function mountain(c, base, amp, k, seed, pal, haze) {
  const [rl, rs, sl, ss, fg] = pal.map(hex3), A = amp * 1.3, w = Math.ceil(W / 2);
  const y0 = Math.max(0, Math.floor((base - A - 6) / 2)), y1 = Math.ceil((base + amp * 0.5) / 2), h = y1 - y0;
  const n = noise(seed), ry = new Float32Array(w), hf = new Float32Array(w * h);
  for (let i = 0; i < w; i++) {
    let v = 0, a = 1, s = 0, f = k;
    for (let o = 0; o < 4; o++) { v += (1 - Math.abs(2 * n(i * 2 * f + o * 17) - 1)) * a; s += a; a *= 0.4; f *= 2.1; }
    ry[i] = base - A * Math.pow(v / s, 1.8);
  }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let v = 0, a = 0.5, f = 0.012;
    for (let o = 0; o < 5; o++) { v += a * (1 - Math.abs(2 * vnoise(i * 2 * f, (y0 + j) * 2 * f * 0.45, seed + o) - 1)); a *= 0.55; f *= 2; }
    hf[j * w + i] = v;
  }
  const img = new ImageData(w, h), D = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const Y = (y0 + j) * 2 + 1, cov = clamp((Y - ry[i]) / 2 + 0.5, 0, 1);
    if (cov <= 0) continue;
    const p = (j * w + i) * 4, g0 = hf[j * w + i];
    const gx = hf[j * w + Math.min(w - 1, i + 1)] - hf[j * w + Math.max(0, i - 1)], gy = hf[Math.min(h - 1, j + 1) * w + i] - hf[Math.max(0, j - 1) * w + i];
    const e = (base - Y) / A, sh = clamp(0.5 + 7 * (0.6 * gx + 0.6 * gy), 0, 1);
    const sn = smooth(0.3, 0.55, e + 0.5 * (g0 - 0.6) - 2.5 * Math.hypot(gx, gy)), hz = clamp(haze + (0.15 - e) * 0.9, 0, 1);
    for (let q = 0; q < 3; q++) {
      const rk = rs[q] + (rl[q] - rs[q]) * sh, sk = ss[q] + (sl[q] - ss[q]) * sh, col = rk + (sk - rk) * sn;
      D[p + q] = col + (fg[q] - col) * hz;
    }
    D[p + 3] = 255 * cov;
  }
  const o = document.createElement("canvas"); o.width = w; o.height = h; o.getContext("2d").putImageData(img, 0, 0);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.drawImage(o, 0, y0 * 2, w * 2, h * 2);
  c.fillStyle = "rgb(" + fg.join() + ")"; c.fillRect(0, y1 * 2 - 1, W, H - y1 * 2 + 1);
}
function pine(c, x, y, h, col, sn, r, hi) {
  const T = 6 + ((r() * 4) | 0), w = h * 0.2 * (0.75 + r() * 0.6), lean = (r() - 0.5) * h * 0.05, R = [], L = [];
  for (let i = 1; i <= T; i++) {
    const t = i / T, yy = y - h + h * t * 0.97, ww = w * (0.3 + t * 0.95), lx = lean * (1 - t);
    R.push([x + lx + ww * (0.8 + r() * 0.35), yy + h * (0.02 + r() * 0.03)], [x + lx + ww * 0.45, yy + h * 0.01]);
    L.push([x + lx - ww * (0.8 + r() * 0.35), yy + h * (0.02 + r() * 0.03)], [x + lx - ww * 0.45, yy + h * 0.01]);
  }
  c.fillStyle = col; c.beginPath(); c.moveTo(x + lean, y - h);
  for (const p of R) c.lineTo(p[0], p[1]);
  c.lineTo(x + 2, y); c.lineTo(x - 2, y);
  for (let i = L.length - 1; i >= 0; i--) c.lineTo(L[i][0], L[i][1]);
  c.closePath(); c.fill();
  c.fillStyle = hi; c.globalAlpha = 0.4; c.beginPath(); c.moveTo(x + lean, y - h);
  for (const p of L) c.lineTo(p[0], p[1]);
  c.lineTo(x, y); c.closePath(); c.fill();
  c.fillStyle = sn;
  for (let i = 0; i < T; i++) {
    const t = i / T, ty = y - h + h * t * 0.97, ww = w * (0.3 + ((i + 1) / T) * 0.95), tip = ty + h * 0.07;
    for (const sg of [-1, 1]) for (let j = 0; j < 3; j++) {
      const u = 0.3 + j * 0.28 + r() * 0.1, br = Math.max(1, h * (0.012 + r() * 0.012));
      c.globalAlpha = 0.5 + r() * 0.4; c.beginPath(); c.ellipse(x + lean * (1 - t) + sg * ww * u * 0.9, ty + (tip - ty) * u - br * 0.3, br * 1.7, br * 0.75, sg * 0.35, 0, TAU); c.fill();
    }
  }
  c.globalAlpha = 1;
}
function bare(c, x, y, h, sn, r, d) {
  c.lineCap = "round";
  const br = (x0, y0, a, len, w, dep) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    c.strokeStyle = d ? "#1a1d2e" : "#4a4038"; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    c.strokeStyle = sn; c.globalAlpha = 0.85; c.lineWidth = w * 0.55; c.beginPath(); c.moveTo(x0, y0 - w * 0.3); c.lineTo(x1, y1 - w * 0.3); c.stroke(); c.globalAlpha = 1;
    if (dep > 0) {
      br(x1, y1, a - 0.35 - r() * 0.3, len * 0.72, w * 0.68, dep - 1); br(x1, y1, a + 0.35 + r() * 0.3, len * 0.72, w * 0.68, dep - 1);
      if (r() < 0.5) br(x1, y1, a + (r() - 0.5) * 0.3, len * 0.6, w * 0.6, dep - 1);
    }
  };
  br(x, y, -Math.PI / 2 + (r() - 0.5) * 0.15, h * 0.34, Math.max(1.5, h * 0.035), 4);
}
const mk = () => {
  const o = document.createElement("canvas"); o.width = W * dpr; o.height = H * dpr;
  const c = o.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); return [o, c];
};
const hill = (x) => H * 0.835 + Math.sin(x * 0.006 + 1) * 9;
const Scene = {
  sh: [],
  render() {
    let c;
    this.sh = [];
    [this.sd, c] = mk(); this.sky(c, 0);
    [this.sn, c] = mk(); this.sky(c, 1);
    [this.ld, c] = mk(); this.land(c, 0);
    [this.ln, c] = mk(); this.land(c, 1);
    Ground.texture();
    this.compose();
  },
  compose() {
    const k = Theme.k;
    for (const [n, a, b] of [["sky", this.sd, this.sn], ["bg", this.ld, this.ln]]) {
      const c = cx[n];
      c.clearRect(0, 0, W, H); c.drawImage(a, 0, 0, W, H);
      if (k > 0.002) { c.globalAlpha = k; c.drawImage(b, 0, 0, W, H); c.globalAlpha = 1; }
    }
  },
  sky(c, d) {
    const r = rng(7);
    let g = c.createLinearGradient(0, 0, 0, H * 0.88);
    if (d) { g.addColorStop(0, "#010208"); g.addColorStop(0.5, "#08112e"); g.addColorStop(0.85, "#1a2b5e"); g.addColorStop(1, "#2a3f78"); }
    else { g.addColorStop(0, "#5f9fe6"); g.addColorStop(0.6, "#bcdcfa"); g.addColorStop(1, "#eef6ff"); }
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (d) {
      g = c.createLinearGradient(W * 0.3, 0, W * 0.8, H * 0.5); g.addColorStop(0, "rgba(150,170,255,0)"); g.addColorStop(0.5, "rgba(150,170,255,.08)"); g.addColorStop(1, "rgba(150,170,255,0)");
      c.fillStyle = g; c.fillRect(0, 0, W, H * 0.6);
      for (let i = 0; i < (mobile ? 110 : 230); i++) {
        const s = r() < 0.06 ? 1.8 : r() * 1.1 + 0.3, q = r();
        c.globalAlpha = 0.25 + r() * 0.75; c.fillStyle = q < 0.2 ? "#cfe0ff" : q < 0.3 ? "#ffe9c8" : "#fff"; c.fillRect(r() * W, r() * H * 0.62, s, s);
      }
      c.globalAlpha = 1;
    }
    const mx = W * 0.2, my = H * 0.17, mr = Math.min(W, H) * 0.05;
    g = c.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * (d ? 16 : 5));
    if (d) { g.addColorStop(0, "rgba(200,220,255,.34)"); g.addColorStop(0.12, "rgba(160,190,255,.16)"); g.addColorStop(0.4, "rgba(90,120,210,.06)"); g.addColorStop(1, "rgba(60,90,180,0)"); }
    else { g.addColorStop(0, "rgba(255,244,190,.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); }
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (d) {
      g = c.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#c9d3ea");
      c.fillStyle = g; c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.arc(mx, my, mr, 0, TAU); c.clip(); c.fillStyle = "rgba(120,135,175,.28)";
      [[-0.35, -0.15, 0.38], [0.3, 0.2, 0.3], [-0.05, 0.5, 0.25], [0.2, -0.4, 0.2], [-0.5, 0.35, 0.14]].forEach(([a, b, q]) => { c.beginPath(); c.arc(mx + a * mr, my + b * mr, q * mr, 0, TAU); c.fill(); });
      g = c.createRadialGradient(mx + mr * 0.6, my + mr * 0.2, mr * 0.3, mx + mr * 0.6, my + mr * 0.2, mr * 1.3); g.addColorStop(0, "rgba(20,30,70,0)"); g.addColorStop(1, "rgba(20,30,70,.4)");
      c.fillStyle = g; c.fillRect(mx - mr, my - mr, mr * 2, mr * 2); c.restore();
    } else {
      g = c.createRadialGradient(mx, my, 0, mx, my, mr * 1.4); g.addColorStop(0, "#fffef0"); g.addColorStop(0.5, "rgba(255,248,205,.9)"); g.addColorStop(1, "rgba(255,244,190,0)");
      c.fillStyle = g; c.fillRect(mx - mr * 1.5, my - mr * 1.5, mr * 3, mr * 3);
    }
  },
  land(c, d) {
    const r = rng(9), sn = d ? "#dbe6ff" : "#ffffff";
    const P = d
      ? [["#5a6fa8", "#25356a", "#dfe9ff", "#7d92c8", "#2a3f78"], ["#4a5f9a", "#1d2a5c", "#d3e0ff", "#6f84bd", "#22346a"], ["#3a4b82", "#141d44", "#c4d4fa", "#5d72ab", "#1c2c5c"]]
      : [["#a8bad8", "#6f86b0", "#ffffff", "#b3c6e6", "#dcebfb"], ["#93abcf", "#5f7aa5", "#ffffff", "#a9bde0", "#d2e4f8"], ["#7f98bd", "#506b94", "#ffffff", "#9fb5d9", "#c8dcf3"]];
    [[0.67, 0.17, 0.0035, 3, 0.45], [0.75, 0.13, 0.006, 11, 0.25], [0.82, 0.07, 0.01, 19, 0.08]].forEach(([b, a, k, sd, hz], i) => mountain(c, b * H, a * H, k, sd, P[i], hz));
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, hill(x));
    c.lineTo(W, H); c.fillStyle = d ? "#7d93cc" : "#e6f1fc"; c.fill();
    this.road(c, H * 0.8, H * 0.87);
    const fir = d ? ["#0e2234", "#0a1b2b", "#122c3f"] : ["#4b8670", "#3a7561", "#2f6a56"];
    const hi = d ? ["#27566a", "#1e4558", "#2c6074"] : ["#86c2a8", "#75b096", "#68a58b"];
    const cl = noise(77);
    const row = (st, y, h0, h1, dy, sh) => {
      for (let x = -10; x < W + 20; x += st * (0.6 + r() * 0.8)) {
        if (sh && cl(x * 0.004) < 0.2) continue;
        const hh = H * (h0 + r() * h1), by = y(x) + dy, q = r(), ci = (r() * 3) | 0;
        if (q < 0.14 && st > 30) bare(c, x, by, hh, sn, r, d); else pine(c, x, by, hh, fir[ci], sn, r, hi[ci]);
        if (sh && d) this.sh.push({ x, y: by, h: hh, w: hh * 0.05 });
      }
    };
    row(mobile ? 26 : 18, hill, 0.035, 0.03, 3, 0);
    [[0.06, 1], [0.15, 0.7], [0.3, 1.1], [0.42, 0.65], [0.57, 0.85], [0.68, 1]].forEach(([f, sc]) => {
      const x = W * f, y = hill(x), w = H * 0.055 * sc, h = H * 0.036 * sc, rf = H * 0.032 * sc;
      c.fillStyle = d ? "#1a1f3d" : "#a07a58"; c.fillRect(x, y - h, w, h);
      c.fillStyle = d ? "#0f1329" : "#7e5c40"; c.beginPath(); c.moveTo(x - w * 0.12, y - h); c.lineTo(x + w / 2, y - h - rf); c.lineTo(x + w * 1.12, y - h); c.fill();
      c.fillStyle = sn; c.beginPath(); c.moveTo(x - w * 0.1, y - h + 1); c.lineTo(x + w / 2, y - h - rf - 2); c.lineTo(x + w * 1.1, y - h + 1);
      c.quadraticCurveTo(x + w * 0.5, y - h - rf * 0.45, x - w * 0.1, y - h + 1); c.fill();
      c.fillRect(x + w * 0.72, y - h - rf * 0.9, w * 0.12, rf * 0.7);
      c.strokeStyle = d ? "rgba(150,165,205,.35)" : "rgba(160,170,190,.5)"; c.lineWidth = 3 * sc; c.lineCap = "round";
      const cxm = x + w * 0.78, cym = y - h - rf * 0.95;
      c.beginPath(); c.moveTo(cxm, cym); c.bezierCurveTo(cxm - 6, cym - 14, cxm + 9, cym - 24, cxm + 3, cym - 40 * sc); c.stroke();
      if (d) { const g = c.createRadialGradient(x + w * 0.38, y - h * 0.5, 1, x + w * 0.38, y - h * 0.5, w * 0.9); g.addColorStop(0, "rgba(255,200,100,.5)"); g.addColorStop(1, "rgba(255,200,100,0)"); c.fillStyle = g; c.fillRect(x - w * 0.5, y - h * 1.6, w * 2, h * 2.4); }
      c.fillStyle = d ? "#ffcf70" : "#dfe9f5"; c.fillRect(x + w * 0.28, y - h * 0.72, w * 0.2, h * 0.42);
      c.fillStyle = d ? "#0a0d1f" : "#5a4230"; c.fillRect(x + w * 0.64, y - h * 0.62, w * 0.14, h * 0.62);
    });
    const g = c.createLinearGradient(0, H * 0.7, 0, H * 0.86);
    g.addColorStop(0, "rgba(120,150,220,0)"); g.addColorStop(1, d ? "rgba(90,120,200,.2)" : "rgba(255,255,255,.4)");
    c.fillStyle = g; c.fillRect(0, H * 0.7, W, H * 0.17);
    row(mobile ? 56 : 40, (x) => Ground.base(x), 0.07, 0.05, 6, 1);
    row(mobile ? 90 : 62, (x) => Ground.base(x), 0.11, 0.07, 10, 1);
    Lamp.body(c, d);
  },
  road(c, y0, y1) {
    const mid = (y) => W * 0.5 + (y - H * 0.8) * 0.25, hw = (y) => 6 + ((y - H * 0.8) / (H * 0.2)) * W * 0.1;
    c.fillStyle = "rgba(80,100,160,.3)";
    c.beginPath(); c.moveTo(mid(y0) - hw(y0), y0); c.lineTo(mid(y0) + hw(y0), y0); c.lineTo(mid(y1) + hw(y1), y1); c.lineTo(mid(y1) - hw(y1), y1); c.closePath(); c.fill();
    c.strokeStyle = "rgba(60,80,140,.3)"; c.lineWidth = 2;
    for (const k of [-0.45, 0.45]) { c.beginPath(); c.moveTo(mid(y0) + k * hw(y0), y0); c.lineTo(mid(y1) + k * hw(y1), y1); c.stroke(); }
  },
};

/* ---------- Shimoliy yog‘dular (kichik canvas, tunda ko‘rinadi) ---------- */
const Aurora = {
  cv: $("#au"), c: null, spr: [], pul: null, nz: [noise(11), noise(23), noise(37)],
  size() {
    this.cv.width = Math.ceil(W / 3); this.cv.height = Math.ceil((H * 0.62) / 3); this.c = this.cv.getContext("2d");
    const strip = (stops, hgt) => { const o = document.createElement("canvas"); o.width = 1; o.height = hgt; const g = o.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, hgt); stops.forEach(([p, a]) => gr.addColorStop(p, a)); g.fillStyle = gr; g.fillRect(0, 0, 1, hgt); return o; };
    this.spr = ["61,255,160", "56,189,248", "168,85,247"].map((rgb) => strip([[0, "rgba(" + rgb + ",0)"], [0.35, "rgba(" + rgb + ",.3)"], [0.72, "rgba(" + rgb + ",.6)"], [1, "rgba(" + rgb + ",0)"]], 64));
    this.pul = strip([[0, "rgba(200,255,225,0)"], [0.5, "rgba(200,255,225,.5)"], [1, "rgba(200,255,225,0)"]], 32);
  },
  draw(t) {
    const c = this.c, w = this.cv.width, h = this.cv.height, [n1, n2, n3] = this.nz, tt = t * 1e-4, sk = 0.3, X = w + h * sk;
    c.clearRect(0, 0, w, h); c.globalCompositeOperation = "lighter";
    c.setTransform(1, 0, -sk, 1, 0, 0);
    for (let x = 0; x < X; x++) {
      const u = x / X, inten = Math.pow(n1(u * 4 + tt * 1.3), 1.4) * 1.5 + 0.1;
      if (inten < 0.08) continue;
      const bob = 0.5 + 0.5 * Math.sin(t * 0.0009 + u * 9), len = h * (0.3 + 0.55 * n2(u * 3.5 - tt * 2.5 + 4)) * (0.8 + 0.3 * bob);
      const fine = 0.55 + 0.45 * n3(u * 60 + tt * 6), hue = n1(u * 2 + 9 + tt * 0.5);
      c.globalAlpha = Math.min(1, inten * fine * 0.8);
      c.drawImage(this.spr[hue < 0.55 ? 0 : hue < 0.8 ? 1 : 2], 0, 0, 1, 64, x, -h * 0.05, 2.2, len);
      c.globalAlpha = Math.min(1, inten * fine * 0.9);
      c.drawImage(this.pul, 0, 0, 1, 32, x, ((t * 0.05 + u * 400) % (len * 1.2)) - len * 0.1, 2.2, len * 0.3);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  },
};

/* ---------- Qor yog‘ishi (shamol, fonar yorug‘ligida yorqinroq) ---------- */
const Snow = {
  f: [], wind: 0,
  init() { this.f = Array.from({ length: reduce ? 0 : mobile ? 70 : 150 }, () => this.make(true)); },
  make(any) { const z = Math.random(); return { x: Math.random() * (W + 200) - 100, y: any ? Math.random() * H : -10, z, r: 0.8 + z * 2, vy: 18 + z * 50, ph: Math.random() * TAU }; },
  update(dt, t) {
    this.wind = Math.sin(t * 3e-4) * 35 + Math.sin(t * 1.1e-3) * 15;
    for (const p of this.f) {
      p.x += (this.wind * (0.4 + p.z) + Math.sin(t * 1e-3 + p.ph) * 10) * dt;
      p.y += p.vy * dt;
      if (p.x < -100) p.x = W + 100; else if (p.x > W + 100) p.x = -100;
      if (p.y > Ground.surf(p.x)) { if (Math.random() < 0.35) Ground.add(p.x, 0.4); Object.assign(p, this.make(false)); }
    }
  },
  draw(c, t) {
    const N = Theme.k;
    c.fillStyle = "#fff";
    for (const p of this.f) {
      let a = 0.35 + p.z * 0.5, r = p.r, g = 0;
      if (N > 0.02) {
        g = Math.max(0, 1 - Math.hypot(p.x - Lamp.hx, p.y - Lamp.hy) / (H * 0.5)) * N;
        a = Math.min(1, a + g * 0.6); r *= 1 + g * 0.7;
        if (g > 0.15) a *= 0.8 + 0.2 * Math.sin(t * 0.012 + p.ph * 5);
      }
      c.globalAlpha = a; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.fill();
      if (g > 0.3) { c.globalAlpha = a * 0.14; c.beginPath(); c.arc(p.x, p.y, r * 1.9, 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
  },
};

/* ---------- Yozuvlar ustidagi qor uyumi (sichqoncha bilan supuriladi) ---------- */
/* ---------- Qor to‘plari va qorbobo ---------- */
const HS = 3;
const Heaps = {
  list: [], bits: [],
  measure() {
    this.list = [...document.querySelectorAll("[data-snow]")].map((el) => {
      const r = el.getBoundingClientRect(), o = el._h || (el._h = {}), n = Math.max(0, Math.ceil(r.width / HS)), [off, mx] = el.dataset.snow.split(",").map(Number);
      o.off = off || 0; o.max = mx || 10;
      if (!o.h || o.h.length !== n) {
        const nz = noise(n + 5);
        o.h = Float32Array.from({ length: n }, (_, i) => o.max * (0.35 + 0.45 * nz(i * 0.12)));
        o.hang = Float32Array.from({ length: n }, (_, i) => (nz(i * 0.3 + 40) > 0.62 ? 2 + 5 * nz(i * 0.2 + 9) : 0));
      }
      o.r = r; return o;
    }).filter((o) => o.h.length > 8 && o.r.bottom > 0 && o.r.top < H);
  },
  grow() {
    if (reduce || document.hidden) return;
    for (const o of this.list) {
      const i = (Math.random() * o.h.length) | 0;
      for (let k = -4; k <= 4; k++) if (o.h[i + k] !== undefined) o.h[i + k] = Math.min(o.max, o.h[i + k] + 0.7 * (1 - Math.abs(k) / 5));
    }
  },
  sweep(x, y, vx) {
    for (const o of this.list) {
      const top = o.r.top + o.off;
      if (y < top - 26 || y > o.r.bottom || x < o.r.left - 10 || x > o.r.right + 10) continue;
      let amt = 0;
      const c = Math.round((x - o.r.left) / HS);
      for (let k = -8; k <= 8; k++) if (o.h[c + k] > 0) { amt += o.h[c + k]; o.h[c + k] = 0; o.hang[c + k] = 0; }
      for (let n = Math.min(30, (amt * 1.1) | 0); n > 0; n--)
        this.bits.push({ x: x + (Math.random() - 0.5) * 60, y: top - 4 - Math.random() * 8, vx: vx * 0.25 + (Math.random() - 0.5) * 80, vy: -30 - Math.random() * 70, l: 1, r: 1 + Math.random() * 2.2 });
    }
  },
  update(dt) {
    for (const p of this.bits) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.l -= dt * 0.4;
      if (p.y > Ground.surf(p.x)) { Ground.add(p.x, 0.25); p.l = 0; }
    }
    this.bits = this.bits.filter((p) => p.l > 0);
  },
  draw(c) {
    const k = Theme.k;
    for (const o of this.list) {
      const top = o.r.top + o.off + 1, h = o.h, n = h.length, L = o.r.left, e = (i) => Math.pow(Math.sin((Math.PI * (i + 0.5)) / n), 0.4);
      c.beginPath(); c.moveTo(L, top);
      for (let i = 0; i < n; i++) c.lineTo(L + i * HS + HS / 2, top - h[i] * e(i));
      c.lineTo(L + n * HS, top);
      for (let i = n - 1; i >= 0; i--) { const a = o.hang[Math.max(0, i - 1)], b = o.hang[i], d = o.hang[Math.min(n - 1, i + 1)]; c.lineTo(L + i * HS + HS / 2, top + ((a + 2 * b + d) / 4) * e(i)); }
      c.closePath();
      const g = c.createLinearGradient(0, top - o.max, 0, top + 6);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, lerpC("#eaf2ff", "#bccaec", k)); g.addColorStop(1, lerpC("#c8d8f2", "#8aa0d4", k));
      c.fillStyle = g; c.fill();
    }
    c.fillStyle = "#fff";
    for (const p of this.bits) { c.globalAlpha = Math.min(1, p.l * 1.5); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  },
};

function lump(b) {
  const r = rng((Math.random() * 1e9) | 0);
  b.pts = Array.from({ length: 18 }, () => 0.955 + r() * 0.07);
  b.sp = Array.from({ length: 30 }, () => ({ a: r() * TAU, d: Math.sqrt(r()) * 0.92, s: 0.012 + r() * 0.03, w: r() < 0.5 }));
  return b;
}
function drawBall(c, b, x, y) {
  const r = b.r, k = Theme.k, n = b.pts.length;
  const pt = (i) => { const a = (i / n) * TAU + b.rot, q = b.pts[i % n] * r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; };
  const p0 = pt(n - 1), p1 = pt(0);
  c.beginPath(); c.moveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
  for (let i = 0; i < n; i++) { const p = pt(i), q = pt(i + 1); c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
  c.closePath();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, lerpC("#eef4fc", "#cdd9f2", k)); g.addColorStop(1, lerpC("#bdd0ea", "#8398c9", k));
  c.fillStyle = g; c.fill();
  c.save(); c.clip();
  for (const s of b.sp) {
    const a = s.a + b.rot;
    c.fillStyle = s.w ? "rgba(255,255,255,.6)" : "rgba(90,115,175,.12)";
    c.beginPath(); c.arc(x + Math.cos(a) * s.d * r, y + Math.sin(a) * s.d * r, Math.max(0.6, s.s * r), 0, TAU); c.fill();
  }
  const sh = c.createLinearGradient(0, y - r * 0.2, 0, y + r);
  sh.addColorStop(0, "rgba(50,70,130,0)"); sh.addColorStop(1, "rgba(50,70,130,.38)");
  c.fillStyle = sh; c.fillRect(x - r * 1.1, y - r, r * 2.2, r * 2.1);
  const dx = Lamp.hx - x, dy = Lamp.hy - y, L = Math.hypot(dx, dy) || 1, w = Math.max(0, 1 - L / (H * 0.55)) * k * 0.5;
  if (w > 0.01) {
    const lx = x + (dx / L) * r * 0.7, ly = y + (dy / L) * r * 0.7, g2 = c.createRadialGradient(lx, ly, 0, lx, ly, r * 1.4);
    g2.addColorStop(0, "rgba(255,205,140," + w + ")"); g2.addColorStop(1, "rgba(255,205,140,0)");
    c.fillStyle = g2; c.fillRect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4);
  }
  c.restore();
}
function drawDeco(c, s) {
  const [, m, h] = s.balls, d = s.deco, r = h.r, x = h.dx, y = h.dy;
  c.lineCap = "round";
  if (d.arms) {
    c.strokeStyle = "#6b4423"; c.lineWidth = Math.max(2, m.r * 0.07);
    for (const k of [-1, 1]) {
      const x0 = m.dx + k * m.r * 0.85, y0 = m.dy - m.r * 0.1, x1 = x0 + k * m.r * 1.1, y1 = y0 - m.r * 0.55;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
      c.moveTo(x0 + (x1 - x0) * 0.65, y0 + (y1 - y0) * 0.65); c.lineTo(x1 - k * m.r * 0.05, y1 - m.r * 0.38); c.stroke();
    }
  }
  if (d.eyes) { c.fillStyle = "#111"; for (const k of [-1, 1]) { c.beginPath(); c.arc(x + k * r * 0.32, y - r * 0.18, Math.max(1.6, r * 0.09), 0, TAU); c.fill(); } }
  if (d.nose) { c.fillStyle = "#ff8a2b"; c.beginPath(); c.moveTo(x, y - r * 0.02); c.lineTo(x + r * 0.85, y + r * 0.12); c.lineTo(x, y + r * 0.16); c.fill(); }
  if (d.scarf) {
    c.fillStyle = "#e11d48"; c.beginPath(); c.roundRect(x - r * 0.8, y + r * 0.62, r * 1.6, r * 0.3, r * 0.15); c.fill();
    c.fillRect(x + r * 0.3, y + r * 0.8, r * 0.26, r * 0.75);
    c.fillStyle = "#fecdd3"; c.fillRect(x + r * 0.3, y + r * 1.1, r * 0.26, r * 0.1);
  }
  if (d.hat) {
    c.fillStyle = "#14161f"; c.fillRect(x - r * 0.55, y - r * 1.6, r * 1.1, r * 0.85);
    c.fillStyle = "#e11d48"; c.fillRect(x - r * 0.55, y - r * 0.98, r * 1.1, r * 0.14);
    c.fillStyle = "#14161f"; c.beginPath(); c.ellipse(x, y - r * 0.78, r * 0.95, r * 0.16, 0, 0, TAU); c.fill();
  }
}
const THR = 300, G = 1400;
const mkStack = (x, balls, deco, done) => ({ x, balls, deco: deco || {}, done: !!done, anim: 0, h: 0, vx: 0, vh: 0, fl: false });
const Snowmen = {
  balls: [], stacks: [], chunks: [], held: null, heldS: null, sel: null, puffs: [], obs: [], vel: { x: 0, y: 0, px: 0, py: 0, t: 0 },
  ball(x, r) { return lump({ x, r, y: Ground.surf(x) - r, rot: 0, vy: 0, vx: 0, rv: 0, fl: false, ox: 0, oy: 0, px: x, tx: x, ty: 0, dx: x, dy: 0 }); },
  track(x, y, t) {
    const v = this.vel, dt = Math.max(0.008, (t - v.t) / 1000);
    v.x += ((x - v.px) / dt - v.x) * 0.4; v.y += ((y - v.py) / dt - v.y) * 0.4; v.px = x; v.py = y; v.t = t;
  },
  hit(x, y) {
    for (const b of this.balls) if (Math.hypot(x - b.x, y - b.y) <= b.r + 6) { b.fl = false; b.rv = 0; return b; }
    for (const s of this.stacks) {
      if (s.done) continue;
      const t = s.balls[s.balls.length - 1];
      if (Math.hypot(x - t.dx, y - t.dy) <= t.r + 6) {
        s.balls.pop();
        if (s.balls.length === 1) { this.balls.push(s.balls[0]); this.stacks.splice(this.stacks.indexOf(s), 1); }
        t.x = t.dx; t.y = t.dy; t.ox = t.oy = 0;
        this.balls.push(t);
        return t;
      }
    }
    return null;
  },
  down(x, y) {
    const v = this.vel; v.x = v.y = 0; v.px = x; v.py = y; v.t = performance.now();
    let b = this.hit(x, y);
    if (!b) {
      for (const s of this.stacks)
        if (s.done && Math.abs(x - s.x) < s.balls[0].r && y > s.balls[2].dy - s.balls[2].r && y < Ground.surf(s.x)) {
          this.sel = s; s.anim = 0.6; s.fl = false; s.vx = s.vh = 0; s.gx = x - s.x; s.gy = Ground.surf(s.x) - y - s.h;
          this.heldS = s; return true;
        }
      if (y < Ground.surf(x) - 24) return false;
      if (this.balls.length >= 10) this.balls.shift();
      b = this.ball(x, 5); this.balls.push(b);
    }
    this.held = b; b.px = x; b.vy = 0; b.ox = b.oy = 0;
    return true;
  },
  move(x, y, t) {
    this.track(x, y, t);
    const s = this.heldS;
    if (s) { s.x = clamp(x - s.gx, s.balls[0].r, W - s.balls[0].r); s.h = Math.max(0, Ground.surf(s.x) - y - s.gy); return; }
    const b = this.held;
    if (!b) return;
    const dx = x - b.px;
    b.px = x;
    if (b.y >= Ground.surf(b.x) - b.r - 2 && dx) {
      b.rot += dx / b.r;
      b.r = Math.min(MAXR, b.r + Math.abs(dx) * 0.04);
      Ground.carve(x, b.r * 0.6);
      Sound.crunch();
      if (this.puffs.length < 90) for (let q = 0; q < 2; q++) this.puffs.push({ x: x - Math.sign(dx) * b.r * 0.7, y: b.y + b.r * 0.9, vx: -dx * 6 + (Math.random() - 0.5) * 30, vy: -15 - Math.random() * 40, l: 0.7 });
    }
    b.x = x; b.y = Math.min(Ground.surf(x) - b.r, y);
  },
  up() {
    const v = this.vel, st = performance.now() - v.t > 90, vx = st ? 0 : v.x, vy = st ? 0 : v.y, sp = Math.hypot(vx, vy);
    const s = this.heldS;
    if (s) {
      this.heldS = null;
      if (s.h > 3 || (sp > 350 && vy < -150)) { s.fl = true; s.vx = clamp(vx, -1600, 1600); s.vh = clamp(-vy, -1600, 1600); } else s.h = 0;
      return;
    }
    const b = this.held;
    this.held = null;
    if (!b) return;
    if (b.r < 9) { this.balls.splice(this.balls.indexOf(b), 1); return; }
    const lifted = b.y < Ground.surf(b.x) - b.r - 3;
    if (!lifted && !(vy < -150 && sp > 350)) { if (!this.drop(b) && Math.abs(vx) > 60) b.rv = clamp(vx, -900, 900); return; }
    if (sp < 250 && this.drop(b)) return;
    b.fl = true; b.vx = clamp(vx, -1600, 1600); b.vy = clamp(vy, -1600, 1600);
  },
  drop(b) {
    for (const s of this.stacks) {
      const t = s.balls[s.balls.length - 1];
      if (!s.done && Math.abs(s.x - b.x) < s.balls[0].r + b.r * 0.5 && b.r <= t.r * 0.92) {
        this.balls.splice(this.balls.indexOf(b), 1); s.balls.push(b); this.settle(s, b); return true;
      }
    }
    for (const o of this.balls) {
      if (o === b || Math.abs(o.x - b.x) > (o.r + b.r) * 0.7 || Math.abs(o.r - b.r) < Math.max(o.r, b.r) * 0.08) continue;
      const [lo, up] = o.r > b.r ? [o, b] : [b, o];
      this.balls = this.balls.filter((q) => q !== o && q !== b);
      const s = mkStack(lo.x, [lo, up]);
      this.stacks.push(s); this.settle(s, up);
      return true;
    }
    return false;
  },
  settle(s, b) {
    const ox = b.x, oy = b.y;
    this.place(s);
    b.ox = ox - b.tx; b.oy = oy - b.ty;
    if (s.balls.length === 3) { s.done = true; s.anim = 1; this.sel = s; this.burst(s); Sound.chime(); UI.deco(true); this.save(); }
  },
  place(s) {
    let prev = null;
    for (const b of s.balls) {
      b.tx = s.x; b.ty = prev ? prev.ty - (prev.r + b.r * 0.8) : Ground.surf(s.x) - b.r - s.h;
      b.dx = b.tx + b.ox; b.dy = b.ty + b.oy; prev = b;
    }
  },
  burst(s) {
    const t = s.balls[2];
    for (let i = 0; i < 28; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 120; this.puffs.push({ x: t.dx, y: t.dy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 1 }); }
  },
  shatter(b, sp) {
    const n = Math.min(mobile ? 22 : 40, 12 + ((b.r * 0.6) | 0));
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, v = 40 + Math.random() * sp * 0.45;
      this.chunks.push({ x: b.x + (Math.random() - 0.5) * b.r, y: b.y + (Math.random() - 0.3) * b.r * 0.6, vx: Math.cos(a) * v + (b.vx || 0) * 0.25, vy: Math.sin(a) * v - 60, r: 1.5 + Math.random() * b.r * 0.2, l: 1, age: 0, rest: false });
    }
    for (let i = 0; i < 14; i++) if (this.puffs.length < 160) this.puffs.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 160, l: 0.9 });
    Sound.smash();
  },
  breakStack(s, sp, vx) {
    this.stacks = this.stacks.filter((q) => q !== s);
    if (this.sel === s) this.sel = null;
    const sv = s.vx || vx || 0;
    s.balls.forEach((b, i) => {
      if (i === 0) { this.shatter({ x: b.dx, y: b.dy, r: b.r, vx: sv }, sp); return; }
      b.x = b.dx; b.y = b.dy; b.ox = b.oy = 0; b.fl = true; b.rv = 0;
      b.vx = sv * 0.5 + (Math.random() - 0.5) * 260 * i; b.vy = -sp * (0.25 + 0.1 * i) - Math.random() * 80;
      this.balls.push(b);
    });
    const h = s.balls[s.balls.length - 1], d = s.deco || {};
    [["hat", "#14161f", -1.1, 0.34], ["scarf", "#e11d48", 0.7, 0.3], ["nose", "#ff8a2b", 0, 0.16], ["arms", "#6b4423", 0, 0.2], ["eyes", "#111111", -0.2, 0.1]].forEach(([k, col, dy, sz]) => {
      if (d[k]) for (let i = 0; i < (k === "arms" ? 2 : 1); i++)
        this.chunks.push({ x: h.dx, y: h.dy + dy * h.r, vx: (Math.random() - 0.5) * 300 + sv * 0.3, vy: -sp * 0.3 - Math.random() * 150, r: Math.max(3, h.r * sz), col, l: 1, age: 0, rest: false });
    });
    UI.deco(this.stacks.some((q) => q.done)); this.save();
  },
  fly(b, dt, dead) {
    b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += (b.vx * dt) / b.r;
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.5; } else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.5; }
    const sp = Math.hypot(b.vx, b.vy);
    let hit = b.y >= Ground.surf(b.x) - b.r ? "g" : null;
    if (!hit) for (const o of this.obs) if (Math.hypot(b.x - clamp(b.x, o.l, o.r), b.y - clamp(b.y, o.t, o.b)) < b.r) hit = "o";
    if (!hit) for (const o of this.balls) if (o !== b && !o.fl && o !== this.held && !dead.has(o) && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r) { hit = "b"; if (sp > 450) { dead.add(o); this.shatter(o, sp); } }
    if (!hit) { const s = this.stacks.find((q) => q.balls.some((o) => Math.hypot(o.dx - b.x, o.dy - b.y) < o.r + b.r)); if (s) { hit = "s"; if (sp > 200) this.breakStack(s, sp, b.vx); } }
    if (!hit) return;
    if (hit === "g" && sp < THR) { b.y = Ground.surf(b.x) - b.r; b.vy = 0; b.fl = false; b.rv = b.vx * 0.6; return; }
    dead.add(b); this.shatter(b, sp);
  },
  update(dt) {
    const dead = new Set();
    for (const b of this.balls) {
      if (b === this.held || dead.has(b)) continue;
      if (b.fl) { this.fly(b, dt, dead); continue; }
      if (b.rv) { b.x = clamp(b.x + b.rv * dt, b.r, W - b.r); b.rot += (b.rv * dt) / b.r; Ground.carve(b.x, b.r * 0.6); b.rv *= 1 - Math.min(1, 2.2 * dt); if (Math.abs(b.rv) < 8) b.rv = 0; }
      const gy = Ground.surf(b.x) - b.r;
      if (b.y < gy - 0.5) { b.vy += G * dt; b.y = Math.min(gy, b.y + b.vy * dt); } else { b.y = gy; b.vy = 0; }
    }
    if (dead.size) this.balls = this.balls.filter((b) => !dead.has(b));
    for (const s of [...this.stacks]) {
      for (const b of s.balls) { b.ox *= 0.82; b.oy *= 0.82; }
      if (s.fl && s !== this.heldS) {
        s.vh -= G * dt; s.h += s.vh * dt; s.x = clamp(s.x + s.vx * dt, s.balls[0].r, W - s.balls[0].r);
        if (s.h <= 0) {
          const sp = Math.hypot(s.vx, s.vh);
          s.h = 0; s.fl = false;
          if (sp >= THR) { this.place(s); this.breakStack(s, sp, s.vx); continue; }
          s.vx = s.vh = 0; s.anim = 0.7;
        }
      }
      this.place(s); s.anim = Math.max(0, s.anim - dt * 0.9);
    }
    for (const p of this.chunks) {
      p.age += dt;
      if (!p.rest) {
        p.vy += G * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < 0 || p.x > W) { p.vx *= -0.5; p.x = clamp(p.x, 0, W); }
        const gy = Ground.surf(p.x) - p.r * 0.6;
        if (p.y >= gy) { p.y = gy; if (Math.abs(p.vy) > 140 && p.age < 8) { p.vy *= -0.28; p.vx *= 0.6; } else { p.rest = true; p.vx = p.vy = 0; } }
      } else p.l -= dt * (p.col ? 0.15 : 0.35);
      if (p.l <= 0 && !p.col) Ground.add(p.x, 0.3);
    }
    this.chunks = this.chunks.filter((p) => p.l > 0);
    if (this.chunks.length > 260) this.chunks.splice(0, this.chunks.length - 260);
    for (const p of this.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 120 * dt; p.l -= dt * 1.2; }
    this.puffs = this.puffs.filter((p) => p.l > 0);
  },
  draw(c) {
    const shadow = (x, y, r) => { c.fillStyle = "rgba(30,45,95,.28)"; c.beginPath(); c.ellipse(x, y + r * 0.96, r * 0.9, r * 0.16, 0, 0, TAU); c.fill(); };
    for (const b of this.balls) { if (!b.fl) shadow(b.x, b.y, b.r); drawBall(c, b, b.x, b.y); }
    for (const s of this.stacks) {
      const sq = Math.sin(s.anim * 14) * s.anim * 0.1, gy = Ground.surf(s.x), b0 = s.balls[0];
      c.save(); c.translate(s.x, gy); c.scale(1 + sq, 1 - sq); c.translate(-s.x, -gy);
      shadow(b0.dx, gy - b0.r, b0.r);
      for (const b of s.balls) drawBall(c, b, b.dx, b.dy);
      if (s.done) drawDeco(c, s);
      c.restore();
    }
    for (const p of this.chunks) {
      c.globalAlpha = Math.min(1, p.l * 1.6);
      if (p.col) { c.fillStyle = p.col; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r * 0.6); }
      else {
        c.fillStyle = lerpC("#f4f8ff", "#b4c3e6", Theme.k); c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
        c.fillStyle = "rgba(80,100,160,.25)"; c.beginPath(); c.arc(p.x + p.r * 0.25, p.y + p.r * 0.3, p.r * 0.7, 0, TAU); c.fill();
      }
    }
    c.fillStyle = "#cfe8ff";
    for (const p of this.puffs) { c.globalAlpha = p.l; c.beginPath(); c.arc(p.x, p.y, 2.2, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  },
  toggle(k) { if (this.sel) { this.sel.deco[k] = !this.sel.deco[k]; this.save(); } },
  clear() { this.stacks = []; this.sel = null; this.save(); UI.deco(false); },
  rescale(k) { for (const s of this.stacks) s.x *= k; for (const b of this.balls) b.x *= k; },
  save() {
    store.set("alloi-snowmen", JSON.stringify(this.stacks.filter((s) => s.done).map((s) => ({ x: s.x / W, r: s.balls.map((b) => +b.r.toFixed(1)), d: s.deco }))));
  },
  load() {
    try {
      for (const o of JSON.parse(store.get("alloi-snowmen") || "[]")) {
        if (!Array.isArray(o.r) || o.r.length !== 3 || o.r.some((r) => !(r >= 9 && r <= 70))) continue;
        const s = mkStack(clamp(+o.x, 0.02, 0.98) * W, o.r.map((r) => this.ball(0, r)), o.d, true);
        this.stacks.push(s); this.sel = s;
      }
    } catch (e) {}
    UI.deco(!!this.sel);
  },
};

/* ---------- Ovoz (WebAudio, sukut bo‘yicha o‘chiq) ---------- */
const Sound = {
  on: false, ctx: null, buf: null, t: 0, timer: 0,
  toggle() {
    this.on = !this.on;
    $("#snd").textContent = this.on ? "🔊" : "🔇";
    if (!this.on) { if (this.ctx) this.ctx.suspend(); clearInterval(this.timer); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) { this.ctx = new AC(); this.wind(); }
    this.ctx.resume();
    this.timer = setInterval(() => this.tone([523, 587, 784, 880, 1047][(Math.random() * 5) | 0], this.ctx.currentTime, 2.2, 0.035), 6500);
  },
  noise() {
    const c = this.ctx;
    if (!this.buf) { this.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = this.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(); s.buffer = this.buf; return s;
  },
  wind() {
    const c = this.ctx, n = this.noise(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
    n.loop = true; f.type = "bandpass"; f.frequency.value = 420; f.Q.value = 0.5; g.gain.value = 0.05; l.frequency.value = 0.07; lg.gain.value = 0.03;
    l.connect(lg).connect(g.gain); n.connect(f).connect(g).connect(c.destination); n.start(); l.start();
  },
  tone(fr, t0, d, v) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = fr; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + d + 0.05);
  },
  smash() {
    if (!this.on) return;
    const c = this.ctx, n = this.noise(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = "lowpass"; f.frequency.value = 1200;
    g.gain.setValueAtTime(0.14, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.22);
    n.connect(f).connect(g).connect(c.destination); n.start(); n.stop(c.currentTime + 0.25);
  },
  chime() { if (this.on) [523, 659, 784, 1047].forEach((f, i) => this.tone(f, this.ctx.currentTime + i * 0.13, 1.4, 0.07)); },
  crunch() {
    const now = performance.now();
    if (!this.on || now - this.t < 110) return;
    this.t = now;
    const c = this.ctx, n = this.noise(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = "highpass"; f.frequency.value = 2200;
    g.gain.setValueAtTime(0.05, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.07);
    n.connect(f).connect(g).connect(c.destination); n.start(); n.stop(c.currentTime + 0.08);
  },
};

/* ---------- Interfeys ---------- */
const UI = {
  deco(on) { $("#deco").classList.toggle("on", on); if (on) this.hint(); },
  hint() { $("#hint").style.opacity = 0; },
  init() {
    document.querySelectorAll(".sugs button").forEach((b) => { b.dataset.snow = "0,5"; });
    $("#tgl").onclick = () => Theme.cycle();
    $("#snd").onclick = () => Sound.toggle();
    $("#deco").onclick = (e) => { const k = e.target.dataset.k; if (k) k === "clear" ? Snowmen.clear() : Snowmen.toggle(k); };
    setTimeout(() => this.hint(), 12000);
  },
};

/* ---------- Asosiy sikl va hodisalar ---------- */
function placeSign() {
  const s = $(".sign"), o = [];
  if (s) {
    s.style.left = Lamp.hx - s.offsetWidth / 2 - 14 + "px"; s.style.top = Ground.base(Lamp.hx) - s.offsetHeight - 22 + "px";
    if (s.offsetWidth) { const r = s.getBoundingClientRect(); o.push({ l: r.left, r: r.right, t: r.top, b: r.bottom + 26 }); }
  }
  o.push({ l: Lamp.px - 4, r: Lamp.px + 4, t: Lamp.top, b: Ground.base(Lamp.px) });
  Snowmen.obs = o;
}
function resize() {
  const nw = innerWidth, nh = innerHeight, old = W;
  if (mobile && nw === W && Math.abs(nh - H) < 120) return;
  dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
  W = nw; H = nh;
  for (const k in cv) { cv[k].width = W * dpr; cv[k].height = H * dpr; cx[k].setTransform(dpr, 0, 0, dpr, 0, 0); }
  Ground.resize(); Lamp.layout(); Snowmen.rescale(old ? W / old : 1);
  Scene.render(); Aurora.size(); Aurora.draw(0); placeSign(); Heaps.measure();
}
let last = 0, ema = 0.016, aT = 0, cutT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = t; return; }
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t; ema += (dt - ema) * 0.02;
  if (mobile && ema > 0.026 && Snow.f.length > 40 && t - cutT > 2500) { cutT = t; Snow.f.length = Math.floor(Snow.f.length * 0.85); }
  if (Theme.step(dt)) Scene.compose();
  if (Theme.k > 0.02 && !reduce && t - aT > 33) { aT = t; Aurora.draw(t); }
  Snow.update(dt, t); Snowmen.update(dt); Heaps.update(dt);
  const c = cx.fx;
  c.clearRect(0, 0, W, H);
  Snow.draw(c, t); Ground.draw(c); Snowmen.draw(c); Lamp.glow(c, t);
  cx.top.clearRect(0, 0, W, H);
  Heaps.draw(cx.top);
}

Theme.init();
UI.init();
resize();
Snow.init();
Snowmen.load();
let tm = 0, sq = 0, px = 0, pt = 0;
addEventListener("resize", () => { clearTimeout(tm); tm = setTimeout(resize, 120); });
addEventListener("load", () => Heaps.measure());
addEventListener("scroll", () => { if (!sq) { sq = 1; requestAnimationFrame(() => { sq = 0; Heaps.measure(); }); } }, { passive: true });
cv.fx.addEventListener("pointerdown", (e) => {
  if (Snowmen.down(e.clientX, e.clientY)) { cv.fx.setPointerCapture(e.pointerId); cv.fx.style.cursor = "grabbing"; UI.hint(); }
});
cv.fx.addEventListener("pointermove", (e) => Snowmen.move(e.clientX, e.clientY, e.timeStamp));
for (const ev of ["pointerup", "pointercancel"]) cv.fx.addEventListener(ev, () => { Snowmen.up(); cv.fx.style.cursor = ""; });
addEventListener("pointermove", (e) => {
  const vx = (e.clientX - px) / Math.max(0.016, (e.timeStamp - pt) / 1000);
  px = e.clientX; pt = e.timeStamp;
  Heaps.sweep(e.clientX, e.clientY, clamp(vx, -600, 600));
}, { passive: true });
setInterval(() => Heaps.grow(), 600);
if (/[?&]debug\b/.test(location.search)) window.__alloi = { Snowmen, Heaps, Ground, Theme };
requestAnimationFrame(frame);
})();
