// Dynamiczne oświetlenie: pora dnia mapy, źródła światła (obiekty, pionki z pochodnią) i cienie za ścianami.
// Każde światło to gotowy obrazek (gradient przycięty do tego, co światło widzi), liczony tylko
// po zmianie ścian albo położenia. Klatka to samo składanie obrazków, więc migotanie nic nie kosztuje.

import { object, wallType, TOKEN_LIGHTS } from "./catalog.js";
import { getSettings } from "../sound.js";

// Mnożnik koloru mapy bez światła. sight: ile pól widać bez światła (samoodsłanianie mgły).
export const AMBIENTS = [
  { id: "dzien", name: "Dzień", rgb: null },
  { id: "zmierzch", name: "Zmierzch", rgb: [176, 138, 140] },
  { id: "noc", name: "Noc", rgb: [56, 68, 108], sight: 2 },
  { id: "ciemnosc", name: "Ciemność", rgb: [20, 20, 28], sight: 1 },
];
const AMB = new Map(AMBIENTS.map((a) => [a.id, a]));
export const ambient = (map) => AMB.get(map.amb) || AMBIENTS[0];

export const LIGHT_COLORS = [["#ffb45e", "Ogień"], ["#ffe2ad", "Świeca"], ["#dfe9ff", "Księżyc"], ["#6fc4ff", "Błękit"], ["#74e6a0", "Zieleń"], ["#ff6a4a", "Czerwień"]];

// Wszystkie światła mapy: { key, x, y, r (pola), c (kolor), f (migocze) }.
export function lightsOf(map) {
  const out = [];
  for (const [id, o] of Object.entries(map.ob)) {
    const def = object(o.k), L = def && def.light;
    if (o.l === 0 || (!L && !o.l)) continue;
    out.push({ key: "o" + id, x: o.x, y: o.y, r: o.l || L.r, c: o.lc || (L && L.c) || "#ffb45e", f: L ? !!L.f : !o.lc || o.lc === "#ffb45e" });
  }
  for (const [id, t] of Object.entries(map.tk)) {
    const L = TOKEN_LIGHTS.find((x) => x.id === t.l);
    if (!L || t.dead) continue;
    const s = t.s || 1;
    out.push({ key: "t" + id, tk: id, x: t.x + s / 2, y: t.y + s / 2, r: Math.max(1.5, L.m / map.m), c: L.c, f: true });
  }
  return out;
}

// ---------- przeszkody ----------

// Odcinki, które zatrzymują światło: ściany, brzegi litej skały, filary.
export function blockers(map) {
  const segs = [];
  const runs = new Map(); // sklejanie ściany z kolejnych pól w jeden odcinek
  for (const [k, id] of Object.entries(map.wl)) {
    const w = wallType(id);
    if (!w || w.see) continue;
    const [x, y, d] = k.split("_");
    const key = d + (d === "h" ? y : x), at = Number(d === "h" ? x : y);
    if (!runs.has(key)) runs.set(key, []);
    runs.get(key).push(at);
  }
  for (const [key, list] of runs) {
    const h = key[0] === "h", c = Number(key.slice(1));
    list.sort((a, b) => a - b);
    let from = list[0], to = from + 1;
    const push = () => segs.push(h ? [from, c, to, c] : [c, from, c, to]);
    for (const v of list.slice(1)) { if (v === to) to++; else { push(); from = v; to = v + 1; } }
    push();
  }
  // Skała: odcinek cofnięty w głąb o IN, dzięki czemu widać oświetlony brzeg jaskini.
  const IN = 0.28, rock = (x, y) => y >= 0 && y < map.h && x >= 0 && x < map.w && map.t[y][x] === "k";
  for (let y = 0; y < map.h; y++) {
    if (!map.t[y].includes("k")) continue;
    for (let x = 0; x < map.w; x++) {
      if (!rock(x, y)) continue;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const ox = x + dx, oy = y + dy;
        if (ox < 0 || oy < 0 || ox >= map.w || oy >= map.h || rock(ox, oy)) continue;
        // na końcach: wewnętrzny róg pokoju domykamy, zewnętrzny skracamy
        const end = (sx, sy) => (rock(ox + sx, oy + sy) ? IN : rock(x + sx, y + sy) ? 0 : -IN);
        if (dy) { const Y = dy < 0 ? y + IN : y + 1 - IN; segs.push([x - end(-1, 0), Y, x + 1 + end(1, 0), Y]); }
        else { const X = dx < 0 ? x + IN : x + 1 - IN; segs.push([X, y - end(0, -1), X, y + 1 + end(0, 1)]); }
      }
    }
  }
  for (const o of Object.values(map.ob)) {
    const def = object(o.k);
    if (!def || !def.block) continue;
    const r = (def.size * (o.s || 1) * def.block) / 2, n = 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI + 0.39, b = ((i + 1) / n) * 2 * Math.PI + 0.39;
      segs.push([o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, o.x + Math.cos(b) * r, o.y + Math.sin(b) * r]);
    }
  }
  return segs;
}

// Wielokąt tego, co widać z punktu (x, y) w promieniu r.
export function litPolygon(segs, x, y, r) {
  const R = r + 0.5, near = [];
  for (const s of segs) {
    if (Math.max(s[0], s[2]) < x - R || Math.min(s[0], s[2]) > x + R || Math.max(s[1], s[3]) < y - R || Math.min(s[1], s[3]) > y + R) continue;
    // światło stojące na samej ścianie nie może jej mieć za przeszkodę
    const dx = s[2] - s[0], dy = s[3] - s[1], L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / L));
    if (Math.hypot(s[0] + dx * t - x, s[1] + dy * t - y) < 0.06) continue;
    near.push(s);
  }
  if (!near.length) return null;
  const angles = [];
  for (let i = 0; i < 24; i++) angles.push((i / 24) * Math.PI * 2 - Math.PI);
  for (const s of near) for (const [px, py] of [[s[0], s[1]], [s[2], s[3]]]) { const a = Math.atan2(py - y, px - x); angles.push(a - 1e-4, a, a + 1e-4); }
  angles.sort((a, b) => a - b);
  const pts = [];
  for (const a of angles) {
    const dx = Math.cos(a), dy = Math.sin(a);
    let best = R * 1.1;
    for (const s of near) {
      const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s[0] - x) * ey - (s[1] - y) * ex) / den, u = ((s[0] - x) * dy - (s[1] - y) * dx) / den;
      if (t > 0 && t < best && u >= -1e-6 && u <= 1 + 1e-6) best = t;
    }
    pts.push([dx * best, dy * best]);
  }
  return pts;
}

// Czy na pole (x, y) pada światło (do samoodsłaniania mgły w ciemności). sees: funkcja wzroku z model.js.
export function litCell(map, lights, x, y, sees) {
  return lights.some((l) => Math.hypot(l.x - x - 0.5, l.y - y - 0.5) <= l.r * 0.85 && sees(map, Math.min(map.w - 1, Math.floor(l.x)), Math.min(map.h - 1, Math.floor(l.y)), x, y));
}

// ---------- rysowanie ----------

const mk = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")"; };

export class Lighting {
  constructor() { this.segs = null; this.sprites = new Map(); this.canvas = null; this.lava = null; this.list = []; }
  // Zmiana mapy: co trzeba policzyć od nowa.
  reset({ walls, lava } = {}) { if (walls) { this.segs = null; this.sprites.clear(); } if (lava) this.lava = null; }

  sprite(map, l) {
    const sig = l.x.toFixed(2) + "|" + l.y.toFixed(2) + "|" + l.r + "|" + l.c;
    const had = this.sprites.get(l.key);
    if (had && had.sig === sig) return had;
    if (!this.segs) this.segs = blockers(map);
    const q = Math.min(20, 240 / l.r), S = l.r * 2 * q, c = mk(S, S), g = c.getContext("2d");
    const poly = litPolygon(this.segs, l.x, l.y, l.r);
    if ("filter" in g) g.filter = "blur(" + (q * 0.09).toFixed(1) + "px)"; // miękki brzeg cienia
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, rgba(l.c, 1)); gr.addColorStop(0.3, rgba(l.c, 0.78)); gr.addColorStop(0.65, rgba(l.c, 0.32)); gr.addColorStop(1, rgba(l.c, 0));
    g.fillStyle = gr;
    if (poly) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(S / 2 + x * q, S / 2 + y * q) : g.moveTo(S / 2 + x * q, S / 2 + y * q))); g.closePath(); g.fill(); }
    else g.fillRect(0, 0, S, S);
    const sp = { sig, c, seed: (parseInt(l.key.slice(-3), 36) || 7) % 97 };
    this.sprites.set(l.key, sp);
    return sp;
  }

  lavaGlow(map) {
    if (this.lava === null) {
      this.lava = false;
      if (map.t.some((r) => r.includes("v"))) {
        const c = mk(map.w * 4, map.h * 4), g = c.getContext("2d");
        if ("filter" in g) g.filter = "blur(4px)";
        g.fillStyle = "rgb(255,120,40)";
        map.t.forEach((r, y) => { for (let x = 0; x < map.w; x++) if (r[x] === "v") g.fillRect(x * 4 - 3, y * 4 - 3, 10, 10); });
        this.lava = c;
      }
    }
    return this.lava;
  }

  // Nakłada światło na gotową klatkę. g ma już układ pól. Zwraca true, gdy coś migocze.
  apply(g, view, map, gm) {
    const A = ambient(map), lights = (this.list = lightsOf(view.liveMap(map)));
    if (!A.rgb && !lights.length) return false;
    const { x, y, z } = view.cam, { w, h } = view.size, x1 = x + w / z, y1 = y + h / z;
    const vis = lights.filter((l) => l.x + l.r > x && l.x - l.r < x1 && l.y + l.r > y && l.y - l.r < y1);
    const alive = new Set(lights.map((l) => l.key));
    for (const k of this.sprites.keys()) if (!alive.has(k)) this.sprites.delete(k);
    const now = performance.now() / 1000, calm = !!map.nofl || !A.rgb || getSettings().calm;
    const glow = vis.map((l) => {
      const sp = this.sprite(map, l), s = sp.seed;
      const f = l.f && !calm ? 0.93 + 0.045 * Math.sin(now * 7.1 + s) + 0.035 * Math.sin(now * 12.7 + s * 2.3) + 0.03 * Math.sin(now * 3.3 + s) : 1;
      return { l, sp, a: Math.min(1, f), r: l.r * (0.97 + f * 0.03) };
    });
    if (A.rgb) {
      const q = Math.min(1, 480 / Math.max(w, h)), W = Math.ceil(w * q), H = Math.ceil(h * q); // światło jest miękkie: wystarczy mała rozdzielczość
      if (!this.canvas || this.canvas.width !== W || this.canvas.height !== H) this.canvas = mk(W, H);
      const L = this.canvas.getContext("2d"), k = z * q;
      const c = gm ? A.rgb.map((v) => Math.round(v + (255 - v) * 0.2)) : A.rgb;
      L.setTransform(1, 0, 0, 1, 0, 0);
      L.globalCompositeOperation = "source-over"; L.globalAlpha = 1;
      L.fillStyle = "rgb(" + c.join(",") + ")"; L.fillRect(0, 0, W, H);
      L.setTransform(k, 0, 0, k, -x * k, -y * k);
      L.globalCompositeOperation = "lighter";
      const lava = this.lavaGlow(map);
      if (lava) { L.globalAlpha = 0.8; L.drawImage(lava, 0, 0, map.w, map.h); }
      for (const e of glow) { L.globalAlpha = e.a; L.drawImage(e.sp.c, e.l.x - e.r, e.l.y - e.r, e.r * 2, e.r * 2); }
      g.save(); g.globalCompositeOperation = "multiply"; g.imageSmoothingEnabled = true;
      g.drawImage(this.canvas, x, y, W / k, H / k); g.restore();
    }
    g.save(); g.globalCompositeOperation = "lighter";
    for (const e of glow) { g.globalAlpha = e.a * (A.rgb ? 0.13 : 0.16); g.drawImage(e.sp.c, e.l.x - e.r, e.l.y - e.r, e.r * 2, e.r * 2); }
    g.restore();
    return !calm && glow.some((e) => e.l.f);
  }
}
