// Rysowanie mapy na canvasie. Teren składa się z kawałków 8 × 8 pól trzymanych w pamięci
// podręcznej; brzegi naturalnych terenów są miękkie i nieregularne (interpolacja sąsiednich pól
// plus szum liczony ze współrzędnych świata), więc z kwadratowych pól wychodzi jednolity teren.
// Układ współrzędnych rysowania: 1 jednostka = 1 pole.
//
// Szybkość: teren, meble, siatka i ściany trafiają na płótno „podłoża” trochę większe od okna.
// Ruch myszy, pionków i światła tylko je przekłada, a zmiana mapy odświeża wyłącznie ruszony kawałek.

import { TERRAINS, TEX_CELLS, terrain, terrainURL, wallType, object, objectURL, pawnURL, FOG } from "./catalog.js";
import { portraitURL } from "../portraits.js";
import { safeImage } from "../pictures.js";
import { revealed, inside } from "./model.js";
import { Lighting } from "./light.js";

const CHUNK = 8;
const MASK_RES = 14;     // rozdzielczość maski brzegów (piksele na pole)
const EDGE = 0.36;       // próg brzegu: teren wyższy wychodzi trochę poza swoje pole
const MAX_CHUNKS = 90;
const LOD_PX = [20, 44, 96]; // piksele na pole w kawałkach terenu (daleko, średnio, blisko)
const PAD = 220;         // zapas podłoża poza oknem (piksele), żeby przesuwanie nie rysowało od nowa

// ---------- obrazki ----------
// Obrazek pionka: portret gracza, własny obrazek z karty BN (miniatura) albo gotowy pionek.
export const tokenURL = (t) => (t.p ? portraitURL(t.p) : safeImage(t.i) || (t.a ? pawnURL(t.a) : portraitURL("human-m1")));

const images = new Map();
const views = new Set();
export function image(url) {
  let r = images.get(url);
  if (!r) {
    const img = new Image();
    r = { img, ok: false, bad: false, sil: null };
    images.set(url, r);
    img.onload = () => { r.ok = true; views.forEach((v) => v.imageReady(url)); };
    img.onerror = () => { r.bad = true; };
    img.src = url;
  }
  return r;
}
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

// Pomniejszone kopie obrazka (połowa, ćwierć…): małe obiekty rysują się szybko i bez ziarna.
function mip(r, px) {
  if (!r.m) {
    r.m = [r.img]; r.side = [Math.max(r.img.naturalWidth, r.img.naturalHeight)];
    let w = r.img.naturalWidth, h = r.img.naturalHeight, src = r.img;
    while (Math.max(w, h) > 36) {
      w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2));
      const c = mk(w, h), g = c.getContext("2d");
      g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, w, h);
      r.m.push(c); r.side.push(Math.max(w, h)); src = c;
    }
  }
  let i = r.m.length - 1;
  while (i > 0 && r.side[i] < px * 0.92) i--;
  return r.m[i];
}

// Ciemna sylwetka obiektu na cień.
function silhouette(r) {
  if (r.sil) return r.sil;
  const k = Math.min(1, 160 / Math.max(r.img.naturalWidth, r.img.naturalHeight));
  const c = mk(Math.round(r.img.naturalWidth * k), Math.round(r.img.naturalHeight * k));
  const g = c.getContext("2d");
  g.drawImage(r.img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  return (r.sil = c);
}

// ---------- szum ----------
function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const wobble = (x, y) => (noise(x * 1.7, y * 1.7) - 0.5) * 0.3 + (noise(x * 5.3 + 40, y * 5.3) - 0.5) * 0.2;

// Maska obszaru (alfa) z miękkim, falującym brzegiem. occ(x, y) → 0/1 dla pola, near(x, y) ogranicza zasięg.
// Zwraca { mask, rim } z marginesem 1 piksela z każdej strony (bez szwów między kawałkami).
function edgeMask(x0, y0, w, h, res, occ, near, withRim, th = EDGE) {
  const W = w * res + 2, H = h * res + 2;
  const gw = w + 3, gh = h + 3; // pola od -1 do w + 1
  const o = new Float32Array(gw * gh), nr = new Uint8Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    o[j * gw + i] = occ(x0 + i - 1, y0 + j - 1) ? 1 : 0;
    nr[j * gw + i] = near ? (near(x0 + i - 1, y0 + j - 1) ? 1 : 0) : 1;
  }
  const c = mk(W, H), g = c.getContext("2d"), im = g.createImageData(W, H);
  let rc = null, rg = null, ri = null;
  if (withRim) { rc = mk(W, H); rg = rc.getContext("2d"); ri = rg.createImageData(W, H); }
  for (let py = 0; py < H; py++) {
    const v = (py - 0.5) / res, cy = v + 0.5, j = Math.min(gh - 2, Math.max(0, Math.floor(cy))), fy = cy - j;
    for (let px = 0; px < W; px++) {
      const u = (px - 0.5) / res, cx = u + 0.5, i = Math.min(gw - 2, Math.max(0, Math.floor(cx))), fx = cx - i;
      const k = j * gw + i;
      const a = o[k], b = o[k + 1], d = o[k + gw], e = o[k + gw + 1];
      const sum = a + b + d + e;
      if (!sum || !(nr[k] || nr[k + 1] || nr[k + gw] || nr[k + gw + 1])) continue;
      let val = 1;
      if (sum < 4) val = a + (b - a) * fx + (d - a) * fy + (a - b - d + e) * fx * fy + wobble(x0 + u, y0 + v) * 0.55;
      const p = (py * W + px) * 4;
      im.data[p + 3] = Math.max(0, Math.min(1, (val - th) / 0.07 + 0.5)) * 255;
      if (ri && sum < 4 && val > th - 0.04) ri.data[p + 3] = Math.max(0, 1 - Math.abs(val - th - 0.05) / 0.13) * 255;
    }
  }
  g.putImageData(im, 0, 0);
  if (rg) rg.putImageData(ri, 0, 0);
  return { mask: c, rim: rc, W, H };
}

function patternFor(ctx, id, scale = 1) {
  const r = image(terrainURL(id));
  if (!r.ok) return null;
  const p = ctx.createPattern(r.img, "repeat");
  const k = (TEX_CELLS * scale) / r.img.naturalWidth;
  p.setTransform(new DOMMatrix().scaleSelf(k, k));
  return p;
}
const FALLBACK = { trawa: "#5c6b35", step: "#9a8a4c", las: "#4a4526", ziemia: "#6e5236", piasek: "#c2a878", zwir: "#7d7a74", snieg: "#dfe6ea", bagno: "#3c3a22", grota: "#5b5148", skala: "#3b3630", woda: "#4d8484", glebia: "#1f4350", lod: "#a9c6d6", lawa: "#8a3412", bruk: "#6b6660", plyty: "#85807a", deski: "#7a5432", loch: "#5a5a52", marmur: "#a7a78f", sloma: "#a98d4e", dachowka: "#9a4a2c", strzecha: "#a07c3c", mur: "#7b766e", belki: "#4d3521",
  mech: "#3f4a35", igliwie: "#5a4128", spekana: "#8f7250", bloto: "#4b3524", popiol: "#4c4a48", gory: "#6f675d", gory_snieg: "#b9c2c9", topiel: "#46522a", mozaika: "#55708a", parkiet: "#80552e", cegla: "#8a4a34", lupek: "#4a525c" };

export class MapView {
  // opts: { gm: widok Mistrza Gry (mgła półprzezroczysta, widać ukryte pionki), overlay(ctx, view) }
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.opts = opts;
    this.map = null;
    this.cam = { x: 0, y: 0, z: 48 }; // lewy górny róg w polach i piksele CSS na pole
    this.grid = true;
    this.chunks = new Map();
    this.shown = new Map(); // id pionka → pokazywana pozycja (płynny ruch)
    this.raf = 0;
    this.light = new Lighting();
    this.base = null;    // płótno podłoża: { c, g, k, ox, oy } (początek w pikselach świata)
    this.stale = "all";  // co na podłożu odświeżyć: null, "all" albo prostokąt pól [x0, y0, x1, y1]
    views.add(this);
    document.addEventListener("visibilitychange", () => { if (this.idle && this.map) { this.idle = false; this.draw(); } });
    this.ro = new ResizeObserver(() => this.draw());
    this.ro.observe(canvas);
  }
  destroy() { views.delete(this); this.ro.disconnect(); clearTimeout(this.tick); clearTimeout(this.sharp); this.chunks.clear(); this.base = null; this.map = null; }

  get size() { return { w: this.canvas.clientWidth || 1, h: this.canvas.clientHeight || 1 }; }

  setMap(map) {
    const old = this.map;
    this.map = map;
    if (!map) { this.chunks.clear(); this.shown.clear(); this.stale = "all"; this.draw(); return; }
    if (!old || old.w !== map.w || old.h !== map.h) { this.chunks.clear(); this.walls = null; this.fogMask = null; this.stale = "all"; this.light.reset({ walls: true, lava: true }); this.shown.clear(); }
    else {
      if (old.t !== map.t) this.diffRows(old.t, map.t, (box, codes) => {
        this.patchChunks(box); this.spoil(box, 2);
        if (codes.has("k")) this.light.reset({ walls: true });
        if (codes.has("v")) this.light.reset({ lava: true });
        if (!this.opts.gm && codes.has(FOG)) this.fogDirty(box);
      });
      if (old.wl !== map.wl) this.diffKeys(old.wl, map.wl, (a, b, k) => { const [x, y] = k.split("_").map(Number); this.walls = null; this.light.reset({ walls: true }); this.spoil([x, y, x, y], 1.2); });
      if (old.ob !== map.ob) this.diffKeys(old.ob, map.ob, (a, b) => { for (const o of [a, b]) if (o) this.spoilObject(o); });
      if (this.opts.gm) {
        if (old.fogOn !== map.fogOn) this.fogMask = null;
        else if (old.fog !== map.fog && map.fogOn) this.diffRows(old.fog, map.fog, (box) => this.fogDirty(box));
      }
    }
    for (const id of this.shown.keys()) if (!map.tk[id]) this.shown.delete(id);
    this.draw();
  }
  // Prostokąt zmienionych pól i kody, które się tam pojawiły albo zniknęły.
  diffRows(a, b, cb) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    const codes = new Set();
    for (let y = 0; y < b.length; y++) {
      if (a[y] === b[y]) continue;
      for (let x = 0; x < b[y].length; x++) if (a[y][x] !== b[y][x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); codes.add(a[y][x]); codes.add(b[y][x]); }
    }
    if (x1 >= 0) cb([x0, y0, x1, y1], codes);
  }
  diffKeys(a, b, cb) {
    const eq = (p, q) => p === q || (p && q && typeof p === "object" && JSON.stringify(p) === JSON.stringify(q));
    for (const k in b) if (!eq(a[k], b[k])) cb(a[k], b[k], k);
    for (const k in a) if (!(k in b)) cb(a[k], undefined, k);
  }
  // Dopisuje prostokąt pól do odświeżenia na podłożu.
  spoil([x0, y0, x1, y1], m = 0) {
    if (this.stale === "all") return;
    const s = this.stale || [Infinity, Infinity, -Infinity, -Infinity];
    this.stale = [Math.min(s[0], x0 - m), Math.min(s[1], y0 - m), Math.max(s[2], x1 + 1 + m), Math.max(s[3], y1 + 1 + m)];
  }
  spoilObject(o) {
    const def = object(o.k);
    if (def && def.block) this.light.reset({ walls: true });
    if (!def || def.layer === 2) return;
    const r = (def.size * (o.s || 1)) * 0.72 + 0.2;
    this.spoil([o.x - r, o.y - r, o.x + r - 1, o.y + r - 1]);
  }
  fogDirty(box) {
    if (!this.fogMask) { this.fogMask = null; return; }
    const f = this.fogBox;
    this.fogBox = f ? [Math.min(f[0], box[0]), Math.min(f[1], box[1]), Math.max(f[2], box[2]), Math.max(f[3], box[3])] : box;
  }
  imageReady(url) {
    if (url.includes("/teren/")) { this.chunks.clear(); this.walls = null; }
    if (!url.includes("/pionki/") && this.stale !== "all") this.stale = "all";
    this.draw();
  }

  // ---------- kamera ----------
  fit() {
    if (!this.map) return;
    const { w, h } = this.size;
    const z = Math.max(8, Math.min(90, Math.min((w - 24) / this.map.w, (h - 24) / this.map.h)));
    this.cam = { z, x: this.map.w / 2 - w / z / 2, y: this.map.h / 2 - h / z / 2 };
    this.draw();
  }
  centerOn(x, y) { const { w, h } = this.size; this.cam.x = x - w / this.cam.z / 2; this.cam.y = y - h / this.cam.z / 2; this.limit(); this.draw(); }
  zoomAt(f, sx, sy) {
    const c = this.cam, z = Math.max(8, Math.min(160, c.z * f));
    c.x += sx / c.z - sx / z; c.y += sy / c.z - sy / z; c.z = z;
    // w trakcie kręcenia kółkiem skalujemy gotowy obraz, a ostry rysujemy chwilę po zatrzymaniu
    this.zooming = performance.now();
    clearTimeout(this.sharp);
    this.sharp = setTimeout(() => { this.zooming = 0; this.draw(); }, 130);
    this.limit(); this.draw();
  }
  pan(dx, dy) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; this.limit(); this.draw(); }
  limit() {
    if (!this.map) return;
    const { w, h } = this.size, c = this.cam;
    c.x = Math.max(2 - w / c.z, Math.min(this.map.w - 2, c.x));
    c.y = Math.max(2 - h / c.z, Math.min(this.map.h - 2, c.y));
  }
  toCell(sx, sy) { return { x: this.cam.x + sx / this.cam.z, y: this.cam.y + sy / this.cam.z }; }

  // ---------- teren ----------
  // Naturalny teren pola; pod podłogami i mgłą bierzemy go od sąsiada, żeby brzegi się nie urywały.
  nat(x, y) {
    const m = this.map;
    const at = (a, b) => {
      const t = terrain(m.t[Math.max(0, Math.min(m.h - 1, b))][Math.max(0, Math.min(m.w - 1, a))]);
      return t && !t.hard ? t : null;
    };
    const own = at(x, y);
    if (own) return own;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const t = at(x + dx, y + dy); if (t) return t; }
    return null;
  }

  // Po zmianie terenu poprawiamy w kawałkach tylko ruszone pola z sąsiadami, a nie całe kawałki.
  patchChunks([x0, y0, x1, y1]) {
    const a0 = x0 - 2, b0 = y0 - 2, a1 = x1 + 3, b1 = y1 + 3;
    for (const [key, c] of [...this.chunks]) {
      const [cx, cy, lod] = key.split("_").map(Number), X = cx * CHUNK, Y = cy * CHUNK;
      const u0 = Math.max(X, a0), v0 = Math.max(Y, b0), u1 = Math.min(X + CHUNK, a1), v1 = Math.min(Y + CHUNK, b1);
      if (u1 <= u0 || v1 <= v0) continue;
      if (lod !== this.lod) { this.chunks.delete(key); continue; }
      const px = LOD_PX[lod], g = c.getContext("2d");
      g.clearRect((u0 - X) * px, (v0 - Y) * px, (u1 - u0) * px, (v1 - v0) * px);
      g.drawImage(this.buildRegion(u0, v0, u1 - u0, v1 - v0, px), (u0 - X) * px, (v0 - Y) * px);
    }
  }

  chunk(cx, cy, lod) {
    const key = cx + "_" + cy + "_" + lod;
    let c = this.chunks.get(key);
    if (c) { this.chunks.delete(key); this.chunks.set(key, c); return c; }
    c = this.buildRegion(cx * CHUNK, cy * CHUNK, CHUNK, CHUNK, LOD_PX[lod]);
    this.chunks.set(key, c);
    if (this.chunks.size > Math.max(MAX_CHUNKS, this.visible + 30)) this.chunks.delete(this.chunks.keys().next().value);
    return c;
  }

  buildRegion(x0, y0, w, h, px) {
    const m = this.map, SW = w * px, SH = h * px, res = px <= 20 ? 7 : MASK_RES;
    const c = mk(SW, SH), g = c.getContext("2d");
    const nat = new Map();
    const N = (x, y) => { const k = x * 1000 + y; if (!nat.has(k)) nat.set(k, this.nat(x, y)); return nat.get(k); };
    const present = new Set();
    for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) { const t = N(x, y); if (t) present.add(t); }
    const order = [...present].sort((a, b) => a.prio - b.prio);
    const paint = (ctx, t) => { ctx.save(); ctx.scale(px, px); ctx.fillStyle = patternFor(ctx, t.id) || t.color || FALLBACK[t.id]; ctx.translate(-x0, -y0); ctx.fillRect(x0, y0, w, h); ctx.restore(); };
    order.forEach((t, i) => {
      if (!i) { paint(g, t); return; }
      const { mask, rim, W, H } = edgeMask(x0, y0, w, h, res,
        (x, y) => { const n = N(x, y); return n && n.prio >= t.prio; }, (x, y) => N(x, y) === t, !!t.rim);
      const k = px / res;
      const tmp = mk(SW, SH), tg = tmp.getContext("2d");
      tg.imageSmoothingQuality = "high";
      tg.drawImage(mask, -k, -k, W * k, H * k);
      tg.globalCompositeOperation = "source-in";
      paint(tg, t);
      if (rim) {
        const rt = mk(SW, SH), rr = rt.getContext("2d");
        rr.drawImage(rim, -k, -k, W * k, H * k);
        rr.globalCompositeOperation = "source-in";
        rr.fillStyle = t.rim; rr.fillRect(0, 0, SW, SH);
        tg.globalCompositeOperation = "source-atop";
        tg.drawImage(rt, 0, 0);
      }
      g.drawImage(tmp, 0, 0);
    });
    // delikatne plamy jasności na dużą skalę: powtarzanie tekstury przestaje być widoczne
    if (order.length) {
      const q = 4, n = w * q + 2, nh = h * q + 2, nc = mk(n, nh), ng = nc.getContext("2d"), im = ng.createImageData(n, nh);
      for (let j = 0; j < nh; j++) for (let i = 0; i < n; i++) {
        const u = x0 + (i - 0.5) / q, v = y0 + (j - 0.5) / q;
        const d = noise(u * 0.23 + 9, v * 0.23) * 0.7 + noise(u * 0.6, v * 0.6 + 31) * 0.3 - 0.5;
        const p = (j * n + i) * 4;
        const lum = d > 0 ? 255 : 0;
        im.data[p] = im.data[p + 1] = im.data[p + 2] = lum;
        im.data[p + 3] = Math.abs(d) * (d > 0 ? 70 : 130);
      }
      ng.putImageData(im, 0, 0);
      g.imageSmoothingQuality = "high";
      g.drawImage(nc, -px / q, -px / q, n * (px / q), nh * (px / q));
    }
    // podłogi i dachy: dokładnie po krawędziach pól
    g.save();
    g.scale(px, px);
    const hard = new Map();
    const code = (x, y) => (inside(m, x, y) ? m.t[y][x] : null);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = code(x0 + x, y0 + y), t = k && terrain(k);
      if (t && t.hard) { if (!hard.has(t)) hard.set(t, []); hard.get(t).push([x, y]); }
      else if (k === null) { g.clearRect(x, y, 1, 1); }
    }
    for (const [t, cells] of hard) {
      g.fillStyle = (t.color ? null : patternFor(g, t.id)) || t.color || FALLBACK[t.id];
      g.save(); g.translate(-x0, -y0); g.beginPath();
      for (const [x, y] of cells) g.rect(x0 + x, y0 + y, 1, 1);
      g.fill(); g.restore();
    }
    // rant podłogi tam, gdzie styka się z innym terenem
    for (const [t, cells] of hard) for (const [x, y] of cells) {
      const X = x0 + x, Y = y0 + y;
      const edge = (nx, ny, ax, ay, bx, by, ix, iy) => {
        const k = code(nx, ny);
        if (k === null || k === FOG || k === t.c) return;
        const gr = g.createLinearGradient(ax, ay, ax + ix * 0.22, ay + iy * 0.22);
        gr.addColorStop(0, "rgba(0,0,0,0.42)"); gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(Math.min(ax, bx, ax + ix * 0.22), Math.min(ay, by, ay + iy * 0.22), Math.abs(bx - ax) || 0.22, Math.abs(by - ay) || 0.22);
      };
      if (t.color) continue;
      edge(X, Y - 1, x, y, x + 1, y, 0, 1); edge(X, Y + 1, x, y + 1, x + 1, y + 1, 0, -1);
      edge(X - 1, Y, x, y, x, y + 1, 1, 0); edge(X + 1, Y, x + 1, y, x + 1, y + 1, -1, 0);
    }
    g.restore();
    return c;
  }

  // ---------- ściany ----------
  buildWalls() {
    const by = new Map(), full = [];
    for (const [key, id] of Object.entries(this.map.wl)) {
      const t = wallType(id);
      if (!t) continue;
      const [x, y, d] = key.split("_");
      const e = { x: Number(x), y: Number(y), h: d === "h", t };
      if (t.door || t.glass || t.bars) full.push(e);
      if (t.door || t.bars) continue;
      const mat = t.glass ? wallType("kamien") : t;
      if (!by.has(mat)) by.set(mat, new Path2D());
      const p = by.get(mat);
      p.moveTo(e.x, e.y);
      if (e.h) p.lineTo(e.x + 1, e.y); else p.lineTo(e.x, e.y + 1);
    }
    this.walls = { by, full };
  }

  drawWalls(g) {
    if (!this.walls) this.buildWalls();
    const { by, full } = this.walls;
    g.lineCap = "square"; g.lineJoin = "miter";
    for (const [t, p] of by) {
      g.save(); g.translate(0.07, 0.1); g.strokeStyle = "rgba(0,0,0,0.2)"; g.lineWidth = t.w + 0.14; g.stroke(p);
      g.strokeStyle = "rgba(0,0,0,0.3)"; g.lineWidth = t.w + 0.04; g.stroke(p); g.restore();
    }
    for (const [t, p] of by) { g.strokeStyle = "#17110b"; g.lineWidth = t.w + 0.05; g.stroke(p); }
    for (const [t, p] of by) {
      g.strokeStyle = patternFor(g, t.tex, 0.7) || FALLBACK[t.tex]; g.lineWidth = t.w; g.stroke(p);
      g.strokeStyle = "rgba(255,240,210,0.13)"; g.lineWidth = t.w * 0.45; g.stroke(p);
    }
    for (const e of full) this.drawFeature(g, e);
  }

  drawFeature(g, { x, y, h, t }) {
    g.save();
    g.translate(x, y);
    if (!h) { g.rotate(Math.PI / 2); }
    if (t.glass) {
      g.fillStyle = "#17110b"; g.fillRect(0.16, -0.08, 0.68, 0.16);
      g.fillStyle = "#a9d3dc"; g.fillRect(0.19, -0.05, 0.62, 0.1);
      g.fillStyle = "#17110b"; g.fillRect(0.485, -0.05, 0.03, 0.1);
    } else if (t.bars) {
      g.strokeStyle = "rgba(0,0,0,0.4)"; g.lineWidth = 0.05; g.lineCap = "butt"; g.beginPath(); g.moveTo(0, 0.03); g.lineTo(1, 0.03); g.stroke();
      g.strokeStyle = "#4b4b4e"; g.lineWidth = 0.03; g.beginPath(); g.moveTo(0, 0); g.lineTo(1, 0); g.stroke();
      for (let i = 0; i <= 6; i++) { g.beginPath(); g.arc(0.05 + i * 0.15, 0, 0.045, 0, 7); g.fillStyle = "#1c1c1e"; g.fill(); g.beginPath(); g.arc(0.045 + i * 0.15, -0.008, 0.03, 0, 7); g.fillStyle = "#8a8a8e"; g.fill(); }
    } else {
      const wood = patternFor(g, "belki", 0.6) || FALLBACK.belki;
      g.fillStyle = "#17110b"; g.fillRect(-0.02, -0.13, 0.1, 0.26); g.fillRect(0.92, -0.13, 0.1, 0.26);
      g.save();
      g.translate(0.08, 0);
      if (t.open) g.rotate(-1.25);
      g.fillStyle = "rgba(0,0,0,0.35)"; g.fillRect(0.03, -t.w / 2 + 0.06, 0.86, t.w);
      g.fillStyle = "#17110b"; g.fillRect(0, -t.w / 2 - 0.02, 0.84, t.w + 0.04);
      g.fillStyle = wood; g.fillRect(0.02, -t.w / 2, 0.8, t.w);
      g.fillStyle = "rgba(226,140,56,0.62)"; g.fillRect(0.02, -t.w / 2, 0.8, t.w);
      g.fillStyle = "#2a1c10"; g.fillRect(0.14, -t.w / 2, 0.04, t.w); g.fillRect(0.56, -t.w / 2, 0.04, t.w);
      g.fillStyle = "#c9a35a"; g.beginPath(); g.arc(0.72, 0, 0.045, 0, 7); g.fill();
      g.restore();
    }
    g.restore();
  }

  // ---------- obiekty i pionki ----------
  objBox(o) {
    const def = object(o.k), size = (def ? def.size : 1) * (o.s || 1);
    const r = def && !def.none ? image(objectURL(o.k)) : null;
    let w = size, h = size;
    if (r && r.ok) { const a = r.img.naturalWidth / r.img.naturalHeight; if (a >= 1) h = size / a; else w = size * a; }
    return { w, h, r };
  }
  // Korona drzewa nad pionkiem robi się przezroczysta.
  covers(o) {
    const { w, h } = this.objBox(o), r = Math.min(w, h) / 2;
    return Object.values(this.map.tk).some((t) => { const s = t.s || 1; return Math.hypot(o.x - t.x - s / 2, o.y - t.y - s / 2) < r + s * 0.2; });
  }
  drawObject(g, o, alpha = 1) {
    const { w, h, r } = this.objBox(o), def = object(o.k);
    const rot = ((o.r || 0) * Math.PI) / 180;
    if (def && def.none) { // samo światło: znaczek widzi tylko Mistrz Gry
      if (!this.opts.gm) return;
      g.save(); g.globalAlpha = alpha; g.translate(o.x, o.y); g.lineWidth = 0.05; g.strokeStyle = "rgba(20,10,2,0.9)"; g.fillStyle = o.lc || def.light.c;
      g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, q = i % 2 ? 0.13 : 0.26; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); g.restore(); return;
    }
    if (!r || !r.ok) {
      g.save(); g.translate(o.x, o.y); g.strokeStyle = "rgba(40,25,10,0.6)"; g.setLineDash([0.12, 0.08]); g.lineWidth = 0.03;
      g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.stroke(); g.restore(); return;
    }
    const lay = def.layer ?? 1;
    if (lay > 0) {
      const lift = lay === 2 ? 0.16 : 0.06;
      g.save(); g.globalAlpha = alpha * 0.34; g.translate(o.x + lift, o.y + lift * 1.3); g.rotate(rot); if (o.f) g.scale(-1, 1);
      g.drawImage(silhouette(r), -w / 2, -h / 2, w, h); g.restore();
    }
    g.save(); g.globalAlpha = alpha; g.translate(o.x, o.y); g.rotate(rot); if (o.f) g.scale(-1, 1);
    g.drawImage(mip(r, Math.max(w, h) * (this.k || 48)), -w / 2, -h / 2, w, h); g.restore();
  }

  drawToken(g, id, t, z) {
    let p = this.shown.get(id);
    if (!p) { p = { x: t.x, y: t.y }; this.shown.set(id, p); }
    const drag = this.drag && this.drag.id === id ? this.drag : null;
    if (drag) { p.x = drag.x; p.y = drag.y; }
    else {
      const dx = t.x - p.x, dy = t.y - p.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) { p.x += dx * 0.2; p.y += dy * 0.2; this.moving = true; } else { p.x = t.x; p.y = t.y; }
    }
    const s = t.s || 1, cx = p.x + s / 2, cy = p.y + s / 2, R = (s / 2) * 0.86;
    g.save();
    if (t.hid) g.globalAlpha = 0.5;
    g.beginPath(); g.arc(cx + 0.05, cy + 0.08, R, 0, 7); g.fillStyle = "rgba(0,0,0,0.45)"; g.fill();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = "#1b120a"; g.fill();
    g.save();
    g.beginPath(); g.arc(cx, cy, R * 0.9, 0, 7); g.clip();
    const r = image(tokenURL(t));
    if (r.ok) {
      const iw = r.img.naturalWidth, ih = r.img.naturalHeight, side = Math.min(iw, ih) * (t.p ? 0.86 : 1);
      if (t.dead) g.filter = "grayscale(1) brightness(0.6)";
      g.drawImage(r.img, (iw - side) / 2, t.p ? ih * 0.03 : (ih - side) / 2, side, side, cx - R, cy - R, R * 2, R * 2);
      g.filter = "none";
    }
    g.restore();
    g.beginPath(); g.arc(cx, cy, R * 0.94, 0, 7); g.lineWidth = R * 0.13; g.strokeStyle = t.c || "#c99a3c"; if (t.hid) g.setLineDash([0.12, 0.08]); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(cx, cy, R * 0.865, 0, 7); g.lineWidth = R * 0.03; g.strokeStyle = "rgba(20,10,4,0.8)"; g.stroke();
    if (t.dead) {
      g.strokeStyle = "#c0261c"; g.lineWidth = R * 0.18; g.lineCap = "round"; const q = R * 0.55;
      g.beginPath(); g.moveTo(cx - q, cy - q); g.lineTo(cx + q, cy + q); g.moveTo(cx + q, cy - q); g.lineTo(cx - q, cy + q); g.stroke();
    }
    g.restore();
    if (this.sel === id) { g.beginPath(); g.arc(cx, cy, R * 1.1, 0, 7); g.lineWidth = 0.05; g.strokeStyle = "#ffe9a8"; g.stroke(); }
    return { cx, cy: cy + R, name: t.n, hid: t.hid, z };
  }

  drawLabel(l, dpr) {
    if (!l.name || this.cam.z < 22) return;
    const g = this.ctx, z = this.cam.z;
    const fs = Math.max(10, Math.min(17, z * 0.23));
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = "700 " + fs + "px 'Alegreya SC', serif"; g.textAlign = "center"; g.textBaseline = "middle";
    const text = l.name + (l.hid ? " (ukryty)" : "");
    const x = (l.cx - this.cam.x) * z, y = (l.cy - this.cam.y) * z + fs * 0.55, w = g.measureText(text).width + 10;
    g.fillStyle = "rgba(18,11,5,0.78)"; g.beginPath(); g.roundRect(x - w / 2, y - fs * 0.62, w, fs * 1.24, 4); g.fill();
    g.fillStyle = "#f3e2ba"; g.fillText(text, x, y + 0.5);
    g.restore();
  }

  // ---------- mgła ----------
  fogged(x, y) {
    const m = this.map;
    if (!inside(m, x, y)) return this.fogAny && !inside(m, x, y) ? this.fogged(Math.max(0, Math.min(m.w - 1, x)), Math.max(0, Math.min(m.h - 1, y))) : false;
    return this.opts.gm ? !revealed(m, x, y) : m.t[y][x] === FOG;
  }
  drawFog(g) {
    const m = this.map;
    const paint = (box) => {
      const { res } = this.fogMask || {}, [x0, y0, x1, y1] = box, w = x1 - x0 + 1, h = y1 - y0 + 1;
      const e = edgeMask(x0, y0, w, h, res, (x, y) => this.fogged(x, y), null, false, 0.5), q = e.mask.getContext("2d");
      q.globalCompositeOperation = "source-in"; q.fillStyle = this.opts.gm ? "#0b0a10" : "#14100c"; q.fillRect(0, 0, e.W, e.H);
      return e;
    };
    if (this.fogMask === null || this.fogMask === undefined) {
      this.fogBox = null;
      this.fogAny = this.opts.gm ? m.fogOn : m.t.some((r) => r.includes(FOG));
      if (!this.fogAny) this.fogMask = false;
      else {
        const res = m.w * m.h > 3000 ? 6 : 10;
        this.fogMask = { res };
        const e = paint([0, 0, m.w - 1, m.h - 1]);
        this.fogMask = { c: e.mask, res, W: e.W, H: e.H };
      }
    } else if (this.fogMask && this.fogBox) {
      const [a, b, c1, d1] = this.fogBox, res = this.fogMask.res;
      this.fogBox = null;
      const box = [Math.max(0, a - 2), Math.max(0, b - 2), Math.min(m.w - 1, c1 + 2), Math.min(m.h - 1, d1 + 2)], e = paint(box), q = this.fogMask.c.getContext("2d");
      const px = box[0] * res + 1, py = box[1] * res + 1;
      q.globalCompositeOperation = "source-over";
      q.clearRect(px, py, e.W - 2, e.H - 2);
      q.drawImage(e.mask, 1, 1, e.W - 2, e.H - 2, px, py, e.W - 2, e.H - 2);
    }
    if (!this.fogMask) return;
    const { c, res, W, H } = this.fogMask;
    g.save();
    g.beginPath(); g.rect(0, 0, m.w, m.h); g.clip();
    g.globalAlpha = this.opts.gm ? 0.6 : 1;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(c, -1 / res, -1 / res, W / res, H / res);
    g.restore();
  }

  // ---------- klatka ----------
  draw() {
    if (this.raf) return;
    this.win = this.canvas.ownerDocument.defaultView || window;
    this.raf = this.win.requestAnimationFrame(() => { this.raf = 0; this.frame(); });
  }
  // Po przeniesieniu do innego okna zaplanowana klatka starego okna już nie przyjdzie.
  rehome() { this.raf = 0; this.ro.disconnect(); this.ro.observe(this.canvas); this.draw(); }

  // Mapa z przeciąganym pionkiem albo obiektem w bieżącym miejscu (światło idzie za myszą).
  liveMap(m) {
    let { tk, ob } = m;
    for (const [id, p] of this.shown) if (tk[id] && tk[id].l && (p.x !== tk[id].x || p.y !== tk[id].y)) tk = { ...tk, [id]: { ...tk[id], x: p.x, y: p.y } };
    if (this.ghost && ob[this.ghost.id]) ob = { ...ob, [this.ghost.id]: this.ghost.o };
    return tk === m.tk && ob === m.ob ? m : { ...m, tk, ob };
  }

  // ---------- podłoże ----------
  // Rysuje teren, obiekty, siatkę i ściany na płótnie zapasowym; box ogranicza to do prostokąta pól.
  paintBase(box) {
    const b = this.base, g = b.g, m = this.map, k = b.k;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    let u0 = b.ox / k, v0 = b.oy / k, u1 = (b.ox + b.c.width) / k, v1 = (b.oy + b.c.height) / k;
    if (box) {
      const px = Math.floor(box[0] * k) - b.ox - 1, py = Math.floor(box[1] * k) - b.oy - 1, qx = Math.ceil(box[2] * k) - b.ox + 1, qy = Math.ceil(box[3] * k) - b.oy + 1;
      g.beginPath(); g.rect(px, py, qx - px, qy - py); g.clip();
      u0 = Math.max(u0, box[0]); v0 = Math.max(v0, box[1]); u1 = Math.min(u1, box[2]); v1 = Math.min(v1, box[3]);
      if (u1 <= u0 || v1 <= v0) { g.restore(); return; }
    }
    g.fillStyle = "#17100a"; g.fillRect(0, 0, b.c.width, b.c.height);
    const cellT = () => g.setTransform(k, 0, 0, k, -b.ox, -b.oy);
    cellT();
    const e = 5 / k;
    g.fillStyle = "#0a0603"; g.fillRect(-e, -e, m.w + 2 * e, m.h + 2 * e);
    g.beginPath(); g.rect(0, 0, m.w, m.h); g.clip();
    const lod = this.lod, x1 = Math.min(m.w, u1), y1 = Math.min(m.h, v1);
    // pamięć podręczna musi pomieścić wszystkie widoczne kawałki, inaczej budowałyby się co klatkę
    this.visible = Math.ceil(b.c.width / k / CHUNK + 1) * Math.ceil(b.c.height / k / CHUNK + 1);
    for (let cy = Math.max(0, Math.floor(v0 / CHUNK)); cy * CHUNK < y1; cy++) for (let cx = Math.max(0, Math.floor(u0 / CHUNK)); cx * CHUNK < x1; cx++) {
      // do pełnych pikseli, bez szczelin między kawałkami
      const px = Math.round(cx * CHUNK * k), py = Math.round(cy * CHUNK * k), qx = Math.round((cx + 1) * CHUNK * k), qy = Math.round((cy + 1) * CHUNK * k);
      g.setTransform(1, 0, 0, 1, -b.ox, -b.oy);
      g.drawImage(this.chunk(cx, cy, lod), px, py, qx - px, qy - py);
    }
    cellT();
    const obs = this.objects().filter(([id, o, def]) => {
      if (def.layer === 2 || id === this.lifted) return false;
      const r = def.size * (o.s || 1) * 0.72 + 0.2;
      return o.x + r > u0 && o.x - r < u1 && o.y + r > v0 && o.y - r < v1;
    });
    for (const [, o, def] of obs) if (def.layer === 0) this.drawObject(g, o);
    if (this.grid && k >= 12) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      const lw = Math.max(1, Math.round((k / this.cam.z || 1) * 0.8)), off = (lw % 2) / 2;
      g.strokeStyle = "rgba(12,7,2,0.3)"; g.lineWidth = lw; g.beginPath();
      const top = Math.max(0, v0) * k - b.oy, bot = y1 * k - b.oy, left = Math.max(0, u0) * k - b.ox, right = x1 * k - b.ox;
      for (let i = Math.max(0, Math.floor(u0)); i <= Math.ceil(x1); i++) { const p = Math.round(i * k) - b.ox + off; g.moveTo(p, top); g.lineTo(p, bot); }
      for (let i = Math.max(0, Math.floor(v0)); i <= Math.ceil(y1); i++) { const p = Math.round(i * k) - b.oy + off; g.moveTo(left, p); g.lineTo(right, p); }
      g.stroke();
      cellT();
    }
    for (const [, o, def] of obs) if (def.layer !== 0) this.drawObject(g, o);
    this.drawWalls(g);
    g.restore();
  }
  // Obiekty w kolejności rysowania: [id, obiekt, definicja].
  objects() {
    const m = this.map;
    if (this.obFor !== m.ob) {
      this.obFor = m.ob;
      this.obList = Object.entries(m.ob).map(([id, o]) => [id, o, object(o.k) || { size: 1 }]).sort((a, b) => (a[1].o || 0) - (b[1].o || 0) || (a[0] < b[0] ? -1 : 1));
    }
    return this.obList;
  }
  updateBase(k, W, H) {
    const px = Math.round(this.cam.x * k), py = Math.round(this.cam.y * k), b = this.base;
    const covers = b && b.k === k && this.baseGrid === this.grid && px >= b.ox && py >= b.oy && px + W <= b.ox + b.c.width && py + H <= b.oy + b.c.height;
    // powiększanie w toku: wystarczy przeskalowany obraz, jeśli zakrywa okno
    if (!covers && b && b.k !== k && this.zooming && performance.now() - this.zooming < 130 && this.stale !== "all") {
      const f = k / b.k, l = b.ox * f, t = b.oy * f, r = l + b.c.width * f, d = t + b.c.height * f, mw = this.map.w * k, mh = this.map.h * k;
      if (Math.max(px, 0) >= l - 1 && Math.max(py, 0) >= t - 1 && Math.min(px + W, mw) <= r + 1 && Math.min(py + H, mh) <= d + 1 && f < 3) return f;
    }
    const lift = this.ghost ? this.ghost.id : null;
    if (lift !== this.lifted) { for (const id of [lift, this.lifted]) { const o = id && this.map.ob[id]; if (o) this.spoilObject(o); } this.lifted = lift; }
    if (!covers || this.stale === "all") {
      const BW = W + PAD * 2, BH = H + PAD * 2;
      const c = b && b.c.width === BW && b.c.height === BH ? b.c : mk(BW, BH);
      this.base = { c, g: c.getContext("2d", { alpha: false }), k, ox: px - PAD, oy: py - PAD };
      this.lod = k > 52 ? 2 : k > 22 ? 1 : 0;
      this.baseGrid = this.grid; this.stale = null;
      this.paintBase(null);
    } else if (this.stale) { const box = this.stale; this.stale = null; this.paintBase(box); }
    return 1;
  }

  // Miniatura całej mapy do biblioteki (bez pionków i mgły).
  thumb(side = 240) {
    const m = this.map, keep = [this.base, this.lod, this.grid, this.stale, this.lifted];
    if (!m) return null;
    const k = side / Math.max(m.w, m.h), c = mk(Math.round(m.w * k), Math.round(m.h * k));
    this.base = { c, g: c.getContext("2d"), k, ox: 0, oy: 0 }; this.lod = 0; this.grid = false; this.lifted = null;
    const kk = this.k; this.k = k;
    try {
      this.paintBase(null);
      const g = this.base.g;
      g.setTransform(k, 0, 0, k, 0, 0);
      for (const [, o, def] of this.objects()) if (def.layer === 2 && !def.none) this.drawObject(g, o);
      return c.toDataURL("image/jpeg", 0.7);
    } finally { [this.base, this.lod, this.grid, this.stale, this.lifted] = keep; this.k = kk; }
  }

  frame() {
    const cv = this.canvas, g = this.ctx, { w, h } = this.size;
    const zoomK = cv.getBoundingClientRect().width / w || 1; // rozmiar strony (CSS zoom)
    const dpr = Math.min(3, (this.win.devicePixelRatio || 1) * zoomK);
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#17100a"; g.fillRect(0, 0, W, H);
    const m = this.map;
    if (!m || w < 8 || h < 8) return;
    this.moving = false;
    const { x, y, z } = this.cam, k = z * dpr;
    this.k = k;
    const f = this.updateBase(k, W, H), b = this.base;
    const X = Math.round(x * k), Y = Math.round(y * k);
    g.imageSmoothingQuality = "medium";
    g.drawImage(b.c, b.ox * f - X, b.oy * f - Y, b.c.width * f, b.c.height * f);
    const cellT = () => g.setTransform(k, 0, 0, k, -X, -Y);
    cellT();
    g.save();
    g.beginPath(); g.rect(0, 0, m.w, m.h); g.clip();
    const x1 = x + w / z, y1 = y + h / z;
    if (this.ghost && (object(this.ghost.o.k)?.layer ?? 1) !== 2) this.drawObject(g, this.ghost.o);
    const dark = !!this.light && m.amb && m.amb !== "dzien";
    if (this.under && !dark) { g.save(); this.under(g, this); g.restore(); }
    const labels = Object.entries(m.tk).sort((p, q) => !!q[1].dead - !!p[1].dead || (q[1].s || 1) - (p[1].s || 1)).map(([id, t]) => this.drawToken(g, id, t, z));
    for (const [id, ob, def] of this.objects()) {
      if (def.layer !== 2) continue;
      const o = this.ghost && this.ghost.id === id ? this.ghost.o : ob, r = def.size * (o.s || 1);
      if (o.x + r < x || o.x - r > x1 || o.y + r < y || o.y - r > y1) continue;
      this.drawObject(g, o, this.covers(o) ? 0.45 : 1);
    }
    const flicker = this.light.apply(g, this, m, this.opts.gm);
    if (this.under && dark) { g.save(); this.under(g, this); g.restore(); }
    this.drawFog(g);
    g.restore();
    labels.forEach((l) => this.drawLabel(l, dpr));
    cellT();
    if (this.opts.overlay) { g.save(); this.opts.overlay(g, this, dpr); g.restore(); }
    if (this.moving) this.draw();
    else if (flicker) { clearTimeout(this.tick); this.tick = setTimeout(() => { if (this.map && !this.canvas.ownerDocument.hidden) this.draw(); else this.idle = true; }, 70); }
  }
}

export const TERRAIN_IDS = TERRAINS.filter((t) => !t.color).map((t) => t.id);
