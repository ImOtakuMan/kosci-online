// Dane mapy i reguły pól, bez rysowania i bez bazy.
//
// Mapa: { name, w, h, m (metry na pole), t: [wiersze terenu], fog: [wiersze "0"/"1", 1 = odsłonięte],
//         fogOn, vis (wzrok postaci w polach, 0 = bez samoodsłaniania), wl: { "x_y_h" | "x_y_v": rodzaj ściany }, ob: { id: {k,x,y,r,s,f,o} },
//         tk: { id: {n,x,y,s,u,p,a,i,cid,c,sz,hid,dead} } }
// amb: pora dnia (light.js), nofl: światła bez migotania. Obiekt: l = zasięg światła w polach (0 = zgaszone), lc = kolor. Pionek: l = rodzaj światła.
// Krawędź "x_y_h" to górna krawędź pola (x, y), "x_y_v" to lewa. Obiekt: środek w polach.
// Pionek: lewe górne pole i rozmiar s w polach; u = uid gracza, p = portret, a = rodzaj z katalogu,
// i = własny obrazek (miniatura), cid = karta BN Mistrza Gry (npc.js).

import { terrain, wallType, object, FOG } from "./catalog.js";

export const MAX_SIDE = 100;
export const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0)));

export function newMap({ name, w, h, base, m, fogOn }) {
  w = clampInt(w, 5, MAX_SIDE); h = clampInt(h, 5, MAX_SIDE);
  return {
    name: String(name || "Nowa mapa").slice(0, 48), w, h, m: Number(m) || 2, fogOn: !!fogOn, vis: 6,
    t: Array.from({ length: h }, () => base.repeat(w)),
    fog: Array.from({ length: h }, () => "0".repeat(w)),
  };
}

// Dane z bazy: tablice mogą wrócić jako obiekty, a puste gałęzie wcale.
export function normalize(d) {
  if (!d) return null;
  const w = clampInt(d.w, 1, MAX_SIDE), h = clampInt(d.h, 1, MAX_SIDE);
  const rows = (src, fill) => Array.from({ length: h }, (_, y) => String((src && src[y]) || "").padEnd(w, fill).slice(0, w));
  return {
    name: String(d.name || "Mapa"), w, h, m: Number(d.m) || 2, fogOn: !!d.fogOn, amb: d.amb || null, nofl: !!d.nofl, vis: d.vis === undefined || d.vis === null ? 6 : clampInt(d.vis, 0, 30),
    t: rows(d.t, "."), fog: rows(d.fog, "0"),
    wl: { ...(d.wl || {}) }, ob: { ...(d.ob || {}) }, tk: { ...(d.tk || {}) },
  };
}

export const inside = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
export const cell = (map, x, y) => (inside(map, x, y) ? map.t[y][x] : null);
export const setChar = (row, x, c) => row.slice(0, x) + c + row.slice(x + 1);
export const revealed = (map, x, y) => inside(map, x, y) && (!map.fogOn || map.fog[y][x] === "1");

export function edgeCells(key) {
  const [x, y, d] = key.split("_");
  const a = [Number(x), Number(y)];
  return [a, d === "h" ? [a[0], a[1] - 1] : [a[0] - 1, a[1]]];
}

// Krawędź między sąsiednimi polami (tylko w pionie i poziomie).
export function edgeBetween(ax, ay, bx, by) {
  return ax === bx ? ax + "_" + Math.max(ay, by) + "_h" : Math.max(ax, bx) + "_" + ay + "_v";
}

// ---------- wersja dla graczy ----------
// Zakryte pola to „?”, a ukrytych pionków, zakrytych ścian i obiektów w ogóle tam nie ma,
// więc nie da się ich podejrzeć nawet w bazie.
export function playerView(map, id) {
  const vis = (x, y) => revealed(map, x, y);
  const out = { id, name: map.name, w: map.w, h: map.h, m: map.m, amb: map.amb || null, nofl: map.nofl || null, t: {}, wl: {}, ob: {}, tk: {} };
  map.t.forEach((row, y) => { out.t[y] = [...row].map((c, x) => (vis(x, y) ? c : FOG)).join(""); });
  for (const [k, v] of Object.entries(map.wl)) if (edgeCells(k).some(([x, y]) => vis(x, y))) out.wl[k] = v;
  for (const [k, o] of Object.entries(map.ob)) {
    const def = object(o.k);
    const r = ((def ? def.size : 1) * (o.s || 1)) / 2 * 0.7;
    let ok = false;
    for (let y = Math.floor(o.y - r); y <= Math.floor(o.y + r) && !ok; y++) for (let x = Math.floor(o.x - r); x <= Math.floor(o.x + r); x++) if (vis(x, y)) { ok = true; break; }
    if (ok) out.ob[k] = o;
  }
  for (const [k, t] of Object.entries(map.tk)) {
    if (t.hid || !tokenCells(t).some(([x, y]) => vis(x, y))) continue;
    const c = { ...t };
    delete c.hid; delete c.cid;
    if (!t.u) delete c.sz; // Szybkość wrogów zna tylko Mistrz Gry
    out.tk[k] = c;
  }
  return out;
}

// Najmniejszy zestaw zmian między dwiema wersjami: { ścieżka: wartość | null }.
export function diffView(prev, next) {
  const upd = {};
  for (const k of ["id", "name", "w", "h", "m", "amb", "nofl"]) if ((prev[k] ?? null) !== (next[k] ?? null)) upd[k] = next[k] ?? null;
  for (const g of ["t", "wl", "ob", "tk"]) {
    const a = prev[g] || {}, b = next[g] || {};
    for (const k of Object.keys(b)) if (!same(a[k], b[k])) upd[g + "/" + k] = b[k];
    for (const k of Object.keys(a)) if (a[k] != null && !(k in b)) upd[g + "/" + k] = null;
  }
  return upd;
}
function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ka = Object.keys(a).filter((k) => a[k] != null), kb = Object.keys(b).filter((k) => b[k] != null);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
}

// Czy dwie wersje mapy mają tę samą treść (własny zapis wraca z bazy jako echo).
export function equal(a, b) {
  for (const k of ["name", "w", "h", "m", "fogOn", "vis", "amb", "nofl"]) if ((a[k] || null) !== (b[k] || null)) return false;
  if (a.t.some((r, y) => r !== b.t[y]) || a.fog.some((r, y) => r !== b.fog[y])) return false;
  return ["wl", "ob", "tk"].every((g) => { const ka = Object.keys(a[g]); return ka.length === Object.keys(b[g]).length && ka.every((k) => same(a[g][k], b[g][k])); });
}

// ---------- ruch i widzenie ----------

export function tokenCells(t) {
  const s = Math.max(1, t.s || 1), out = [];
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) out.push([t.x + x, t.y + y]);
  return out;
}

const blocksMove = (map, k) => { const w = wallType(map.wl[k]); return !!(w && w.block); };
const blocksSight = (map, k) => { const w = wallType(map.wl[k]); return !!(w && !w.see); };
export function moveCost(map, x, y) {
  const c = cell(map, x, y);
  if (c === null || c === FOG) return 0;
  const t = terrain(c);
  return t ? t.cost ?? 1 : 0;
}

// Krok na sąsiednie pole; po skosie nie da się przejść przez róg ściany.
function edgeOpen(map, blocks, x, y, dx, dy) {
  const nx = x + dx, ny = y + dy;
  if (!dx || !dy) return !blocks(map, edgeBetween(x, y, nx, ny));
  const a = !blocks(map, edgeBetween(x, y, nx, y)) && !blocks(map, edgeBetween(nx, y, nx, ny));
  const b = !blocks(map, edgeBetween(x, y, x, ny)) && !blocks(map, edgeBetween(x, ny, nx, ny));
  return a && b;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Pola osiągalne w limicie kroków (pole po skosie = 1, trudny teren = 2). Zwraca Map "x_y" → koszt.
export function reach(map, t, limit) {
  const s = Math.max(1, t.s || 1);
  const fits = (x, y) => { let c = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const m = moveCost(map, x + i, y + j); if (!m) return 0; c = Math.max(c, m); } return c; };
  const dist = new Map([[t.x + "_" + t.y, 0]]);
  const buckets = [[[t.x, t.y]]];
  for (let d = 0; d <= limit; d++) {
    for (const [x, y] of buckets[d] || []) {
      if (dist.get(x + "_" + y) !== d) continue;
      for (const [dx, dy] of DIRS) {
        const c = fits(x + dx, y + dy);
        if (!c || d + c > limit) continue;
        let ok = true;
        for (let j = 0; j < s && ok; j++) for (let i = 0; i < s; i++) if (!edgeOpen(map, blocksMove, x + i, y + j, dx, dy)) { ok = false; break; }
        if (!ok) continue;
        const k = (x + dx) + "_" + (y + dy);
        if ((dist.get(k) ?? Infinity) <= d + c) continue;
        dist.set(k, d + c);
        (buckets[d + c] ||= []).push([x + dx, y + dy]);
      }
    }
  }
  return dist;
}

// Czy z pola a widać pole b (ściany zasłaniają; lita skała zasłania to, co za nią).
export function sees(map, ax, ay, bx, by) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  let x = ax, y = ay;
  for (let i = 1; i <= n; i++) {
    const nx = Math.round(ax + ((bx - ax) * i) / n), ny = Math.round(ay + ((by - ay) * i) / n);
    const dx = nx - x, dy = ny - y;
    if (dx && dy) {
      const a = !blocksSight(map, edgeBetween(x, y, nx, y)) && !blocksSight(map, edgeBetween(nx, y, nx, ny)) && cell(map, nx, y) !== "k";
      const b = !blocksSight(map, edgeBetween(x, y, x, ny)) && !blocksSight(map, edgeBetween(x, ny, nx, ny)) && cell(map, x, ny) !== "k";
      if (!a && !b) return false;
    } else if (blocksSight(map, edgeBetween(x, y, nx, ny))) return false;
    if (i < n && cell(map, nx, ny) === "k") return false;
    x = nx; y = ny;
  }
  return true;
}

// Pola widoczne z pionka w promieniu r pól.
export function visibleFrom(map, t, r) {
  const out = [];
  const src = tokenCells(t);
  for (let y = t.y - r; y < t.y + (t.s || 1) + r; y++) for (let x = t.x - r; x < t.x + (t.s || 1) + r; x++) {
    if (!inside(map, x, y)) continue;
    if (src.some(([sx, sy]) => Math.hypot(sx - x, sy - y) <= r + 0.5 && sees(map, sx, sy, x, y))) out.push([x, y]);
  }
  return out;
}

export const fields = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

// Pola na odcinku (żeby szybkie pociągnięcie pędzla nie zostawiało dziur).
export function lineCells(ax, ay, bx, by) {
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay)), out = [];
  for (let i = 0; i <= n; i++) out.push([Math.round(ax + ((bx - ax) * i) / (n || 1)), Math.round(ay + ((by - ay) * i) / (n || 1))]);
  return out;
}

export function floodCells(map, x, y) {
  const c = cell(map, x, y);
  if (c === null) return [];
  const seen = new Set([x + "_" + y]), q = [[x, y]];
  for (let i = 0; i < q.length; i++) {
    const [cx, cy] = q[i];
    for (const [dx, dy] of DIRS.slice(0, 4)) {
      const nx = cx + dx, ny = cy + dy, k = nx + "_" + ny;
      if (seen.has(k) || cell(map, nx, ny) !== c || map.wl[edgeBetween(cx, cy, nx, ny)]) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return q;
}

export function resizeMap(map, w, h, fill) {
  w = clampInt(w, 5, MAX_SIDE); h = clampInt(h, 5, MAX_SIDE);
  const row = (src, y, f) => (src[y] || "").padEnd(w, f).slice(0, w);
  const keep = (obj, ok) => Object.fromEntries(Object.entries(obj).filter(([k, v]) => ok(k, v)));
  return {
    ...map, w, h,
    t: Array.from({ length: h }, (_, y) => row(map.t, y, fill)), fog: Array.from({ length: h }, (_, y) => row(map.fog, y, "0")),
    wl: keep(map.wl, (k) => { const [x, y, d] = k.split("_"); return x <= (d === "v" ? w : w - 1) && y <= (d === "h" ? h : h - 1); }),
    ob: keep(map.ob, (_, o) => o.x < w && o.y < h), tk: keep(map.tk, (_, t) => t.x < w && t.y < h),
  };
}
