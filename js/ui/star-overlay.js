// Aktywny znak gwiezdny w karczmie: wypalony w deskach po obu bokach widoku sesji
// (lewe pole pod portretami, prawe za historią), z kręgiem astrologicznym i nazwą.
// Nowy znak wypala żar, który biegnie po liniach rysunku, kręgu i liter, sypie iskrami i dymi,
// a potem stygnie do zwęglonego śladu z tlącymi się iskierkami.
// Losowanie (how = "los") najpierw pokazuje wszystkim koło zodiaku na środku stołu.

import { h } from "./dom.js";
import { STAR_SIGNS, starSign } from "../starsigns.js";
import { wheelSound, burnSound } from "../sound.js";

export const WHEEL_MS = 7200; // obrót koła + chwila na wynik
const SPIN_MS = 5200;
const WAVE_EVERY = 9; // co ile sekund fala światła przebiega po wypalonym znaku
const WAVE_LEN = 2.8; // jak długo biegnie
const BURN_S = 6.6; // tyle żar rysuje znak (patrz burnTimes)
const imgCache = new Map();

function loadImg(src) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = src;
    }));
  }
  return imgCache.get(src);
}

// ---------- maska znaku i dodatków ----------

// Rysuje na płótnie W×H trzy grupy (znak, krąg z gwiazdkami, nazwa); zwraca ich kanały alfa.
function buildMasks(img, sign, W, H) {
  const groups = [];
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return [c, c.getContext("2d")]; };
  const cx = W / 2, cy = H * 0.38, R = W * 0.46;

  const [c1, g1] = mk();
  const S = W * 0.6;
  const k = S / Math.max(img.naturalWidth, img.naturalHeight);
  g1.drawImage(img, cx - img.naturalWidth * k / 2, cy - img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k);
  groups.push(c1);

  const [c2, g2] = mk();
  g2.strokeStyle = "#000"; g2.fillStyle = "#000"; g2.lineCap = "round";
  g2.lineWidth = Math.max(2, W * 0.011);
  g2.beginPath(); g2.arc(cx, cy, R, 0, Math.PI * 2); g2.stroke();
  g2.lineWidth = Math.max(1.2, W * 0.006);
  g2.beginPath(); g2.arc(cx, cy, R * 0.9, 0, Math.PI * 2); g2.stroke();
  for (let i = 0; i < 40; i++) { // podziałka jak na astrolabium
    const a = (i / 40) * Math.PI * 2;
    const r0 = i % 2 ? R * 0.94 : R * 0.91;
    g2.beginPath(); g2.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g2.lineTo(cx + Math.cos(a) * R * 0.985, cy + Math.sin(a) * R * 0.985); g2.stroke();
  }
  const star4 = (x, y, r, g = g2) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4; const rr = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  };
  for (const a of [-0.25, 0.25, 0.75, 1.25]) star4(cx + Math.cos(a * Math.PI) * R * 1.08, cy + Math.sin(a * Math.PI) * R * 1.08, W * 0.03);
  star4(cx, cy - R * 1.1, W * 0.04);
  groups.push(c2);

  const [c3, g3] = mk();
  let fs = W * 0.095;
  g3.font = "700 " + fs + "px Cinzel, Georgia, serif";
  const name = sign.name.toUpperCase();
  while (g3.measureText(name).width > W * 0.94 && fs > 8) { fs -= 1; g3.font = "700 " + fs + "px Cinzel, Georgia, serif"; }
  g3.textAlign = "center"; g3.textBaseline = "middle"; g3.fillStyle = "#000";
  const ty = cy + R + W * 0.15;
  g3.fillText(name, cx, ty);
  g3.strokeStyle = "#000"; g3.lineWidth = Math.max(1.2, W * 0.006);
  const ly = ty + fs * 0.85;
  g3.beginPath(); g3.moveTo(W * 0.16, ly); g3.lineTo(W * 0.4, ly); g3.moveTo(W * 0.6, ly); g3.lineTo(W * 0.84, ly); g3.stroke();
  star4(W * 0.16, ly, W * 0.018, g3);
  star4(W * 0.84, ly, W * 0.018, g3);
  // numer znaku (jak na kole zodiaku, k20) między liniami
  g3.font = "700 " + Math.round(W * 0.075) + "px Cinzel, Georgia, serif";
  g3.fillText(String(sign.n), cx, ly + W * 0.004);
  groups.push(c3);
  return groups.map((c) => c.getContext("2d").getImageData(0, 0, W, H).data);
}

// Czas wypalenia każdego piksela: żar idzie wzdłuż linii (odległość w obrębie kształtu),
// kolejne kawałki zaczynają się, zanim poprzedni się skończy. Zwraca listę pikseli maski.
function burnTimes(masks, W, H) {
  const N = W * H;
  const alpha = new Uint8Array(N);
  const time = new Float32Array(N).fill(-1);
  const plan = [[0, 0.2, 3.6, "row"], [1, 2.8, 5.4, "row"], [2, 4.6, 6.6, "col"]];
  const queue = new Int32Array(N);
  const dist = new Float32Array(N);
  for (const [gi, t0, t1, scan] of plan) {
    const m = masks[gi];
    const comps = [];
    const seen = new Uint8Array(N);
    const visit = (start) => {
      let qh = 0, qt = 0, maxd = 0;
      queue[qt++] = start; seen[start] = 1; dist[start] = 0;
      while (qh < qt) {
        const p = queue[qh++];
        const d = dist[p];
        if (d > maxd) maxd = d;
        const x = p % W, y = (p / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const q = ny * W + nx;
          if (seen[q] || m[q * 4 + 3] < 40) continue;
          seen[q] = 1;
          dist[q] = d + (dx && dy ? 1.41 : 1);
          queue[qt++] = q;
        }
      }
      comps.push({ px: queue.slice(0, qt), maxd });
    };
    if (scan === "row") {
      for (let p = 0; p < N; p++) if (!seen[p] && m[p * 4 + 3] >= 40) visit(p);
    } else {
      for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const p = y * W + x; if (!seen[p] && m[p * 4 + 3] >= 40) visit(p); }
    }
    comps.forEach((c) => { if (c.px.length < 6) c.skip = true; });
    // rozłóż kawałki w czasie: start kolejnego w ~55% długości poprzedniego
    let off = 0, total = 0;
    const starts = comps.map((c) => { const s = off; off += c.maxd * 0.55 + 4; total = Math.max(total, s + c.maxd); return s; });
    const scale = total > 0 ? (t1 - t0) / total : 0;
    comps.forEach((c, i) => {
      for (const p of c.px) {
        const t = t0 + (starts[i] + dist[p]) * scale;
        const a = m[p * 4 + 3];
        if (a > alpha[p]) alpha[p] = a;
        if (time[p] < 0 || t < time[p]) time[p] = t;
      }
    });
  }
  const list = [];
  for (let p = 0; p < N; p++) if (alpha[p] >= 40) list.push(p);
  return { list: Int32Array.from(list), alpha, time, end: 6.6 };
}

// ---------- wypalanie po jednej stronie ----------

class SideBurn {
  constructor(parent) {
    this.slot = parent;
    this.el = h("div", { class: "star-side" });
    this.scorch = h("canvas", { class: "scorch" });
    this.char = h("canvas", { class: "char" });
    this.ember = h("canvas", { class: "ember" });
    this.el.append(this.scorch, this.char, this.ember);
    parent.append(this.el);
    this.alive = true;
  }

  async start(sign, animate, W) {
    const img = await loadImg(sign.img);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    if (!this.alive) return;
    const H = Math.round(W * 1.42);
    for (const c of [this.scorch, this.char, this.ember]) { c.width = W; c.height = H; }
    this.W = W; this.H = H;
    this.u = W / 300; // drobiazgi (iskry, dym) rosną razem z rozdzielczością płótna
    this.data = burnTimes(buildMasks(img, sign, W, H), W, H);
    const n = this.data.list.length;
    this.noise = new Float32Array(n);
    for (let i = 0; i < n; i++) this.noise[i] = 0.72 + Math.random() * 0.28;
    // tlące się iskierki, które zostają po wypaleniu
    this.specks = [];
    const core = Array.from(this.data.list).filter((p) => this.data.alpha[p] > 220);
    for (let i = 0; i < Math.min(28, core.length / 150); i++) this.specks.push({ p: core[(Math.random() * core.length) | 0], ph: Math.random() * 6.28, sp: 0.8 + Math.random() * 1.8 });
    this.glow = document.createElement("canvas");
    this.glow.width = W; this.glow.height = H;
    this.core = document.createElement("canvas"); // żar w samych rowkach
    this.core.width = W; this.core.height = H;
    this.wave = document.createElement("canvas"); // fala światła biegnąca po liniach
    this.wave.width = W; this.wave.height = H;
    this.sparks = [];
    this.smoke = [];
    this.t0 = performance.now() - (animate ? 0 : 1e6);
    this.el.classList.add("on");
    this.loop();
  }

  loop() {
    if (!this.alive) return;
    const t = (performance.now() - this.t0) / 1000;
    const done = t > this.data.end + 1.6;
    if (!this.finalDrawn || !done) this.render(t);
    if (done && !this.finalDrawn) this.finalDrawn = true;
    this.renderEmber(t, done);
    // podczas wypalania płynnie, potem żar tli się wolniej (oszczędnie)
    if (done && !this.waveOn(t)) this.timer = setTimeout(() => requestAnimationFrame(() => this.loop()), 90);
    else requestAnimationFrame(() => this.loop());
  }

  render(t) {
    const { W, H, data, noise } = this;
    const { list, alpha, time } = data;
    const g = this.char.getContext("2d");
    const out = g.createImageData(W, H);
    const o = out.data;
    this.front = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const dt = t - time[p];
      if (dt <= 0) continue;
      const a = alpha[p] / 255;
      const deep = Math.min(1, dt / 0.9); // zwęglenie ciemnieje chwilę po przejściu żaru
      const nz = noise[i];
      o[p * 4] = 10 + 14 * (1 - nz);
      o[p * 4 + 1] = 5 + 6 * (1 - nz);
      o[p * 4 + 2] = 2;
      o[p * 4 + 3] = 255 * a * deep * (0.7 + 0.3 * nz);
      if (dt < 0.1 && this.front.length < 400) this.front.push(p);
    }
    g.putImageData(out, 0, 0);
    // osmalenie wokół rowków: rozmyta, ciemnobrązowa aureola
    const s = this.scorch.getContext("2d");
    s.clearRect(0, 0, W, H);
    s.filter = "blur(" + Math.max(1.5, W * 0.009) + "px)";
    s.drawImage(this.char, 0, 0);
    s.drawImage(this.char, 0, 0);
    s.filter = "none";
    s.globalCompositeOperation = "source-in";
    s.fillStyle = "rgb(150, 96, 52)";
    s.fillRect(0, 0, W, H);
    s.globalCompositeOperation = "source-over";
    // poświata tlenia: rozmyta, pomarańczowa kopia rowków
    const gl = this.glow.getContext("2d");
    gl.clearRect(0, 0, W, H);
    gl.filter = "blur(" + Math.max(2, W * 0.014) + "px)";
    gl.drawImage(this.char, 0, 0);
    gl.filter = "none";
    gl.globalCompositeOperation = "source-in";
    gl.fillStyle = "rgb(255, 120, 30)";
    gl.fillRect(0, 0, W, H);
    gl.globalCompositeOperation = "source-over";
    const co = this.core.getContext("2d");
    co.clearRect(0, 0, W, H);
    co.drawImage(this.char, 0, 0); // bez rozmycia: żarzą się same, ostre linie
    co.globalCompositeOperation = "source-in";
    co.fillStyle = "rgb(255, 150, 55)";
    co.fillRect(0, 0, W, H);
    co.globalCompositeOperation = "source-over";
  }

  // Po wypaleniu co WAVE_EVERY sekund jasna fala przebiega po liniach w kolejności wypalania.
  waveOn(t) {
    const since = t - this.data.end - 3.6; // pierwsza fala 2 s po wypaleniu
    return since > 0 && (since % WAVE_EVERY) < WAVE_LEN + 0.3;
  }

  drawWave(g, t) {
    const { W, H, data } = this;
    const { list, alpha, time } = data;
    const ph = ((t - data.end - 3.6) % WAVE_EVERY) / WAVE_LEN; // 0..1 przebieg fali
    const at = ph * (data.end + 0.6) - 0.3;
    const wg = this.wave.getContext("2d");
    const img = wg.createImageData(W, H);
    const o = img.data;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const d = Math.abs(time[p] - at);
      if (d > 0.45) continue;
      const k = Math.pow(1 - d / 0.45, 2) * (alpha[p] / 255);
      o[p * 4] = 255; o[p * 4 + 1] = 190; o[p * 4 + 2] = 90; o[p * 4 + 3] = 255 * k;
    }
    wg.putImageData(img, 0, 0);
    const fade = Math.min(1, ph * 6, (1 - ph) * 6);
    g.globalAlpha = 0.8 * Math.max(0, fade);
    g.drawImage(this.wave, 0, 0);
    g.globalAlpha = 0.35 * Math.max(0, fade);
    g.filter = "blur(" + Math.max(2, W * 0.008) + "px)";
    g.drawImage(this.wave, 0, 0);
    g.filter = "none";
  }

  renderEmber(t, done) {
    const { W, H, data } = this;
    const { list, alpha, time } = data;
    const g = this.ember.getContext("2d");
    g.clearRect(0, 0, W, H);
    if (!done) {
      const img = g.createImageData(W, H);
      const o = img.data;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const dt = t - time[p];
        if (dt <= -0.03 || dt > 0.9) continue;
        const heat = dt < 0 ? 0.5 : Math.pow(1 - dt / 0.9, 2);
        const a = alpha[p] / 255;
        const hot = dt < 0.07;
        o[p * 4] = 255;
        o[p * 4 + 1] = hot ? 236 : 120 + 110 * heat;
        o[p * 4 + 2] = hot ? 170 : 30 * heat;
        o[p * 4 + 3] = 255 * a * heat;
      }
      g.putImageData(img, 0, 0);
      // poświata żaru
      g.globalCompositeOperation = "lighter";
      g.filter = "blur(" + Math.max(3, W * 0.02) + "px)";
      g.globalAlpha = 0.9;
      g.drawImage(this.ember, 0, 0);
      g.filter = "none";
      g.globalAlpha = 1;
      // iskry i dym z czoła żaru
      for (let k = 0; k < 3 && this.front && this.front.length; k++) {
        const p = this.front[(Math.random() * this.front.length) | 0];
        this.sparks.push({ x: p % W, y: (p / W) | 0, vx: (Math.random() - 0.5) * 50 * this.u, vy: (-30 - Math.random() * 60) * this.u, life: 0.5 + Math.random() * 0.8, age: 0 });
        if (Math.random() < 0.35) this.smoke.push({ x: p % W, y: (p / W) | 0, r: W * 0.02, age: 0, life: 2 + Math.random() * 1.5 });
      }
    }
    this.particles(g, t);
    // rowki tlą się słabym, pulsującym żarem
    g.globalCompositeOperation = "lighter";
    // po wypaleniu poświata narasta: aureola wokół znaku i żar w rowkach, oddychające powoli
    const lit = Math.min(1, Math.max(0, (t - data.end - 0.6) / 2.5));
    const breath = 0.5 + 0.5 * Math.sin(t * 0.9) * 0.8 + 0.1 * Math.sin(t * 3.3);
    // rozmyte warstwy są słabe, żeby nie zamazywały rysunku; jasność dają ostre linie
    g.globalAlpha = 0.14 + 0.06 * Math.sin(t * 1.3) + lit * (0.06 + 0.06 * breath);
    g.drawImage(this.glow, 0, 0);
    if (lit > 0) {
      g.filter = "blur(" + Math.max(6, W * 0.045) + "px)";
      g.globalAlpha = lit * (0.08 + 0.07 * breath);
      g.drawImage(this.glow, 0, 0);
      g.filter = "none";
      g.globalAlpha = lit * (0.45 + 0.25 * breath);
      g.drawImage(this.core, 0, 0);
      if (this.waveOn(t)) this.drawWave(g, t);
    }
    g.globalAlpha = 1;
    const cool = Math.min(1, Math.max(0, (t - 2) / 4));
    for (const s of this.specks) {
      if (t < time[s.p] + 0.8) continue;
      const f = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      g.fillStyle = "rgba(255," + (110 + 70 * f | 0) + ",40," + (0.18 + 0.42 * f) * (0.5 + 0.5 * cool) + ")";
      g.beginPath(); g.arc(s.p % W, (s.p / W) | 0, (1 + f * 1.6) * this.u, 0, 6.29); g.fill();
    }
    g.globalCompositeOperation = "source-over";
  }

  particles(g, t) {
    const now = performance.now();
    const dt = this.lastP ? Math.min(0.1, (now - this.lastP) / 1000) : 0.016;
    this.lastP = now;
    g.globalCompositeOperation = "source-over";
    for (const s of this.smoke) {
      s.age += dt; s.y -= dt * 14 * this.u; s.x += Math.sin(s.age * 2 + s.r) * dt * 6 * this.u; s.r += dt * this.W * 0.02;
      const a = 0.09 * (1 - s.age / s.life);
      if (a <= 0) continue;
      g.fillStyle = "rgba(150,140,130," + a + ")";
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.29); g.fill();
    }
    this.smoke = this.smoke.filter((s) => s.age < s.life);
    g.globalCompositeOperation = "lighter";
    for (const s of this.sparks) {
      s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 40 * this.u * dt;
      const a = 1 - s.age / s.life;
      if (a <= 0) continue;
      g.fillStyle = "rgba(255," + (180 + 60 * a | 0) + ",90," + a + ")";
      g.fillRect(s.x, s.y, 1.6 * this.u, 1.6 * this.u);
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
  }

  fade() {
    this.el.classList.remove("on");
    this.el.classList.add("out");
    setTimeout(() => { this.alive = false; clearTimeout(this.timer); this.el.remove(); }, 1800);
  }
}

// ---------- koło zodiaku ----------

function playWheel(stage, n) {
  const ring = h("div", { class: "zw-ring" });
  STAR_SIGNS.forEach((s, i) => {
    const it = h("span", { class: "zw-item", dataset: { n: String(s.n) } });
    it.style.setProperty("--a", (i * 18) + "deg");
    it.style.setProperty("--sigil", "url('" + s.img + "')");
    ring.append(it);
  });
  const hub = h("div", { class: "zw-hub" }, h("span", { class: "zw-hub-text", text: "k20" }));
  const wheel = h("div", { class: "zodiac-wheel", "aria-hidden": "true" }, h("div", { class: "zw-disc" }, ring, hub), h("i", { class: "zw-pointer" }));
  stage.append(wheel);
  const target = -((n - 1) * 18) - 360 * 6;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    wheel.classList.add("on");
    ring.style.transition = "transform " + SPIN_MS + "ms cubic-bezier(.12,.62,.08,1)";
    ring.style.transform = "rotate(" + target + "deg)";
    wheelSound(-target, SPIN_MS);
  }));
  // licznik w środku miga numerami, zwalniając razem z kołem
  const t0 = performance.now();
  const txt = hub.firstChild;
  const tick = () => {
    const e = (performance.now() - t0) / SPIN_MS;
    if (e >= 1) return;
    txt.textContent = String(1 + ((Math.random() * 20) | 0));
    setTimeout(tick, 50 + e * e * 400);
  };
  tick();
  setTimeout(() => {
    txt.textContent = String(n);
    hub.classList.add("hit");
    const it = ring.querySelector('[data-n="' + n + '"]');
    if (it) it.classList.add("hit");
    const name = h("div", { class: "zw-name", text: starSign(n).name });
    wheel.append(name);
  }, SPIN_MS + 80);
  setTimeout(() => { wheel.classList.remove("on"); wheel.classList.add("out"); }, WHEEL_MS - 700);
  setTimeout(() => wheel.remove(), WHEEL_MS + 200);
}

// ---------- całość ----------

export function createStarOverlay(stage) {
  const view = document.getElementById("session");
  const layer = h("div", { class: "star-sides", "aria-hidden": "true" });
  const left = h("div", { class: "star-slot left" });
  const right = h("div", { class: "star-slot right" });
  layer.append(left, right);
  view.prepend(layer);
  let current = 0;
  let burns = [];
  let pending = 0;
  let shown = null; // znak wypalony teraz po bokach
  // rozdzielczość płótna dla pola: rozmiar na ekranie × gęstość pikseli
  const slotRes = (slot) => {
    const css = parseFloat(slot.style.getPropertyValue("--sz")) || 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return Math.round(Math.min(720, Math.max(160, css * dpr)));
  };

  // Pola po bokach: z lewej od krawędzi okna do stołu (pod portretami), z prawej za historią.
  function layout() {
    const col = view.querySelector(".table-col");
    const comms = document.getElementById("comms");
    const seats = document.getElementById("seats");
    if (!col || !comms || view.hidden) return;
    const vr = view.getBoundingClientRect();
    const c = col.getBoundingClientRect();
    const m = comms.getBoundingClientRect();
    const s = seats ? seats.getBoundingClientRect() : null;
    const sb = seats && seats.lastElementChild ? seats.lastElementChild.getBoundingClientRect().bottom : c.top;
    const top = Math.max(8, c.top - vr.top);
    const bottom = Math.min(innerHeight, vr.bottom) - vr.top - 12;
    // znak stoi na wysokości środka stołu (stół + taca), o ile się mieści
    const mid = (c.top + Math.min(c.bottom, innerHeight)) / 2 - vr.top;
    // lewa strona: obok kolumny portretów, gdy jest tam miejsce (szerokie ekrany), inaczej pod portretami
    const leftEdge = s && s.width > 0 && s.right <= c.left + 4 ? s.left : c.left;
    if (leftEdge - vr.left - 24 >= 200) place(left, 8, top, leftEdge - vr.left - 16, bottom, mid);
    else place(left, 8, Math.max(top, sb - vr.top + 18), c.left - vr.left - 16, bottom, null);
    place(right, m.right - vr.left + 12, top, vr.width - 8, bottom, mid);
    sharpen();
  }
  // Pole urosło (większe okno, inny monitor): przerysuj gotowy znak w wyższej rozdzielczości, bez dźwięku.
  let resizing = 0;
  function sharpen() {
    if (!shown || !burns.length || resizing) return;
    const now = performance.now();
    const grow = burns.some((b) => b.W && !b.slot.hidden && slotRes(b.slot) > b.W * 1.2);
    const busy = burns.some((b) => !b.W || now - b.t0 < (BURN_S + 2) * 1000);
    if (!grow || busy) return;
    resizing = setTimeout(() => { resizing = 0; burnIn(shown, false); }, 400);
  }
  // Pole znaku to dokładnie jego prostokąt: w poziomie na środku wolnego miejsca,
  // w pionie przy środku stołu (mid) albo na środku wolnego miejsca.
  function place(slot, x0, y0, x1, y1, mid) {
    const w = x1 - x0, hgt = y1 - y0;
    const size = Math.max(0, Math.min(w * 0.88, hgt / 1.42, 460));
    slot.hidden = size < 110;
    const sh = size * 1.42;
    let cy = mid == null ? y0 + hgt / 2 : mid;
    cy = Math.max(y0 + sh / 2, Math.min(y1 - sh / 2, cy));
    Object.assign(slot.style, { left: (x0 + (w - size) / 2) + "px", top: (cy - sh / 2) + "px", width: size + "px", height: sh + "px" });
    slot.style.setProperty("--sz", size + "px");
  }
  new ResizeObserver(layout).observe(view);
  addEventListener("resize", layout);
  setInterval(layout, 2000); // portrety i historia zmieniają wysokość bez zdarzeń okna

  function burnIn(sign, animate) {
    burns.forEach((b) => b.fade());
    burns = [];
    shown = sign;
    if (!sign) return;
    layout();
    // dźwięk tylko przy wypalaniu od zera i gdy znak jest widoczny choć z jednej strony
    if (animate && (!left.hidden || !right.hidden)) burnSound(BURN_S);
    for (const slot of [left, right]) {
      const b = new SideBurn(slot);
      const W = slotRes(slot);
      b.start(sign, animate, W).catch(() => b.fade());
      burns.push(b);
    }
  }

  // opts: { animate: wypalanie od zera, wheel: najpierw koło zodiaku }
  function set(n, opts = {}) {
    const sign = n ? starSign(n) : null;
    const id = sign ? sign.n : 0;
    if (id === current) return;
    current = id;
    clearTimeout(pending);
    if (sign && opts.wheel && stage) {
      playWheel(stage, id);
      pending = setTimeout(() => burnIn(sign, true), WHEEL_MS - 600);
      burns.forEach((b) => b.fade());
      burns = [];
      return;
    }
    burnIn(sign, !!opts.animate);
  }

  return { set, layout, get current() { return current; } };
}
