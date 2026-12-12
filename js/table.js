// Stół (canvas): pokazuje jeden rzut naraz. Nowy rzut czyści stół, a rzuty,
// które przyjdą w trakcie animacji, czekają w kolejce w kolejności nadejścia.
// Kości zostają na stole do następnego rzutu widocznego dla tego gracza.

import { TABLE_W, TABLE_H, simulate, drawDie, visualDice, flickLabel } from "./dice.js";
import { skinById } from "./skins.js";
import { clack } from "./sound.js";

const FRAME_MS = 1000 / 60;
const GAP_MS = 350; // przerwa między rzutami z kolejki
const FLIPS = 2; // ile razy kość zmienia ściankę na jeden obrót (szybsze migotanie liczb)

export class Table {
  // opts: { felt: true|false, onStart(roll), onSettle(roll), tag(roll) → string }
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.opts = opts;
    this.current = null;
    this.queue = [];
    this.rafId = 0;
    this.view = { scale: 1, ox: 0, oy: 0 };
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const scale = Math.min(w / TABLE_W, h / TABLE_H);
    this.view = { scale, ox: (w - TABLE_W * scale) / 2, oy: (h - TABLE_H * scale) / 2, dpr };
    this.felt = this.opts.felt === false ? null : makeFelt(w, h, dpr);
    this.requestDraw();
  }

  // Dodaje rzut. animate=false: od razu leży (np. ostatni rzut po wejściu do pokoju).
  play(roll, animate = true) {
    const item = { roll, animate };
    if (animate && document.hidden && this.opts.felt !== false) {
      // karta w tle: bez animacji, od razu ostatni rzut na stole (po powrocie nic nie zalega)
      this.queue = [];
      this.begin({ roll, animate: false });
      return;
    }
    if (!animate) {
      if (!this.current && !this.queue.length) this.begin(item);
      return;
    }
    if (this.current && this.current.animating) this.queue.push(item);
    else this.begin(item);
  }

  // Wynik ukrytego rzutu dotarł do GM: odsłoń ściany, jeśli ten rzut leży na stole.
  reveal(roll) {
    const t = this.current;
    if (t && t.roll.id === roll.id) {
      t.roll = roll;
      t.vdice = visualDice(roll);
      this.requestDraw();
    }
    for (const q of this.queue) if (q.roll.id === roll.id) q.roll = roll;
  }

  clear() {
    this.current = null;
    this.queue = [];
    this.requestDraw();
  }

  begin(item) {
    const roll = item.roll;
    const vdice = visualDice(roll);
    const sim = simulate(roll.seed, vdice.length);
    const duration = (sim.frames.length - 1) * FRAME_MS;
    const speed = this.queue.length >= 2 ? 1.8 : 1; // przy zatorze rzuty lecą szybciej
    const now = performance.now();
    this.current = {
      roll, vdice, sim, duration, speed,
      start: item.animate ? now : now - duration / speed - 1,
      hitIdx: item.animate ? 0 : sim.hits.length,
      animating: item.animate,
      settledFired: false,
      // ostatnia ścianka toczenia: od niej kość pokazuje już prawdziwy wynik (bez nagłej podmiany na końcu)
      landFace: sim.frames[sim.frames.length - 1].map((b) => Math.floor(b[3] * FLIPS)),
    };
    if (item.animate && this.opts.onStart) this.opts.onStart(roll);
    this.requestDraw();
  }

  requestDraw() {
    if (!this.rafId) this.rafId = requestAnimationFrame((t) => this.draw(t));
  }

  draw(now) {
    this.rafId = 0;
    const { ctx, view } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.felt) ctx.drawImage(this.felt, 0, 0);
    else ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);

    const t = this.current;
    if (!t) return;
    const f = Math.max(0, ((now - t.start) * t.speed) / FRAME_MS);
    const last = t.sim.frames.length - 1;
    const i0 = Math.min(last, Math.floor(f));
    const i1 = Math.min(last, i0 + 1);
    const k = Math.min(1, f - i0);
    const done = i0 >= last;
    while (t.hitIdx < t.sim.hits.length && t.sim.hits[t.hitIdx][0] <= i0) {
      clack(t.sim.hits[t.hitIdx][1]);
      t.hitIdx++;
    }
    const A = t.sim.frames[i0], B = t.sim.frames[i1];
    const r = t.sim.r;
    const skin = skinById(t.roll.skin);
    t.vdice.forEach((d, j) => {
      const x = A[j][0] + (B[j][0] - A[j][0]) * k;
      const y = A[j][1] + (B[j][1] - A[j][1]) * k;
      const ang = A[j][2] + (B[j][2] - A[j][2]) * k;
      const tumble = A[j][3] + (B[j][3] - A[j][3]) * k;
      const sp = A[j][4];
      const settled = done || sp < 45;
      const face = Math.floor(tumble * FLIPS);
      const label = settled || face >= t.landFace[j] ? d.label : flickLabel(d, t.sim.flick[j][face % 40]);
      const kk = Math.min(1, sp / 300);
      const squash = 1 - kk * 0.24 * (1 - Math.abs(Math.cos(tumble * Math.PI)));
      let glow = null;
      if (done && !d.x && d.label !== "?") {
        if (d.s === 20 && d.v === 20) glow = "#ffd34d";
        else if (d.s === 20 && d.v === 1) glow = "#ff4a3a";
        else if (t.roll.target && !d.n && d.v >= t.roll.target) glow = "#ffe9a8";
      }
      drawDie(ctx, x, y, r, ang, {
        label, shape: d.shape, skin, squash, settled, glow, seed: t.roll.seed + j,
        alpha: done && d.x ? 0.38 : 1,
      });
    });

    if (done) {
      if (this.opts.tag) this.drawTag(t, A, r, this.opts.tag(t.roll));
      if (t.animating) {
        t.animating = false;
        t.settledAt = now;
      }
      if (!t.settledFired) {
        t.settledFired = true;
        if (this.opts.onSettle) this.opts.onSettle(t.roll);
      }
      if (this.queue.length) {
        if (now - t.settledAt >= GAP_MS) this.begin(this.queue.shift());
        else this.requestDraw();
      }
    } else {
      this.requestDraw();
    }
  }

  drawTag(t, frame, r, label) {
    if (!label) return;
    const { ctx } = this;
    let minX = Infinity, maxX = -Infinity, maxY = -Infinity, minY = Infinity;
    for (const p of frame) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    }
    ctx.save();
    ctx.font = "600 17px 'IM Fell English', Georgia, serif";
    const w = ctx.measureText(label).width + 24;
    const h = 26;
    let x = (minX + maxX) / 2 - w / 2;
    let y = maxY + r * 1.25;
    if (y + h > TABLE_H - 4) y = minY - r * 1.25 - h;
    x = Math.max(6, Math.min(TABLE_W - w - 6, x));
    y = Math.max(6, Math.min(TABLE_H - h - 6, y));
    ctx.fillStyle = "rgba(233,216,178,0.92)";
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = "#5a3d1e";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#2b1d12";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
  }
}

function makeFelt(w, h, dpr) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(w * 0.5, h * 0.45, h * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, "#2e5a3b");
  grad.addColorStop(0.6, "#21452d");
  grad.addColorStop(1, "#0f2417");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = 12345;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = ((seed >> 16) % 17) - 8;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // wytarty krąg i heksagram na środku sukna
  g.save();
  g.translate(w / 2, h / 2);
  g.strokeStyle = "rgba(230,200,140,0.06)";
  g.lineWidth = 2 * dpr;
  const R = Math.min(w, h) * 0.28;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.arc(0, 0, R * 1.06, 0, Math.PI * 2);
  g.stroke();
  for (const off of [0, Math.PI / 3]) {
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + off + (i * 2 * Math.PI) / 3;
      const x = Math.cos(a) * R * 0.95, y = Math.sin(a) * R * 0.95;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
    g.stroke();
  }
  g.restore();
  return c;
}
