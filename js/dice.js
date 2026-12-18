// Kości: zapis rzutu, losowanie, symulacja toczenia i rysowanie.
import { resolve as resolveWfrp } from "./systems/wfrp4.js";
// Symulacja używa tylko dodawania, mnożenia i sqrt, więc w każdej przeglądarce
// z tym samym ziarnem daje ten sam przebieg. Nie zależy od wyników: ukryty rzut
// toczy się identycznie u GM i u graczy, a z ruchu kości nie da się odczytać wyniku.

import { skinById, drawPattern } from "./skins.js";

export const TABLE_W = 1000;
export const TABLE_H = 600;
export const MAX_DICE = 60;
export const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100];

// ---------- losowanie ----------

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Uczciwa liczba 1..sides z crypto (odrzucanie, bez skrzywienia).
export function fairRoll(sides) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(4294967296 / sides) * sides;
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return (buf[0] % sides) + 1;
  }
}

export function randomSeed() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

// ---------- zapis rzutu (np. 3k6+2, 2k20kh1, 10k6>=4) ----------

export function parseExpr(input) {
  let s = String(input).toLowerCase().replace(/\s+/g, "").replace(/d/g, "k").replace(/≥/g, ">=");
  if (!s) throw new Error("Wybierz kości albo wpisz rzut, np. 2k6+3");
  let target = null;
  const tm = s.match(/(>=|>)(\d+)$/);
  if (tm) {
    target = parseInt(tm[2], 10) + (tm[1] === ">" ? 1 : 0);
    s = s.slice(0, tm.index);
  }
  const terms = s.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join("") !== s) throw new Error("Nie rozumiem zapisu: " + input);
  const groups = [];
  let mod = 0;
  let count = 0;
  for (const term of terms) {
    const sign = term[0] === "-" ? -1 : 1;
    const body = term.replace(/^[+-]/, "");
    let m;
    if ((m = body.match(/^(\d*)k(\d+|%)(?:(kh|kl)(\d+))?$/))) {
      const n = m[1] === "" ? 1 : parseInt(m[1], 10);
      const sides = m[2] === "%" ? 100 : parseInt(m[2], 10);
      if (n < 1) throw new Error("Liczba kości musi być co najmniej 1");
      if (sides < 2 || sides > 100) throw new Error("Kość może mieć od 2 do 100 ścianek");
      const keep = m[3] ? { mode: m[3], n: parseInt(m[4], 10) } : null;
      if (keep && (keep.n < 1 || keep.n > n)) throw new Error("Zatrzymać można od 1 do " + n + " kości");
      count += n;
      groups.push({ n, sides, sign, keep });
    } else if (/^\d+$/.test(body)) {
      mod += sign * parseInt(body, 10);
    } else {
      throw new Error("Nie rozumiem: " + term);
    }
  }
  if (!groups.length) throw new Error("Dodaj choć jedną kość, np. 1k20");
  if (count > MAX_DICE) throw new Error("Najwyżej " + MAX_DICE + " kości naraz");
  if (Math.abs(mod) > 999) throw new Error("Za duży modyfikator");
  return { groups, mod, target };
}

export function formatExpr(p) {
  let out = "";
  p.groups.forEach((g, i) => {
    if (i > 0 || g.sign < 0) out += g.sign < 0 ? "-" : "+";
    out += g.n + "k" + g.sides;
    if (g.keep) out += g.keep.mode + g.keep.n;
  });
  if (p.mod) out += (p.mod > 0 ? "+" : "") + p.mod;
  if (p.target) out += " ≥" + p.target;
  return out;
}

// Same rozmiary kości (bez wyników): tyle wie gracz przy ukrytym rzucie.
export function diceShapes(parsed) {
  const dice = [];
  for (const g of parsed.groups) for (let i = 0; i < g.n; i++) dice.push(g.sign < 0 ? { s: g.sides, n: 1 } : { s: g.sides });
  return dice;
}

// Losuje wyniki. Zwraca { dice, total } bez pól undefined (Firebase ich nie przyjmuje).
export function rollValues(parsed) {
  const dice = [];
  let sum = 0;
  for (const g of parsed.groups) {
    const vals = [];
    for (let i = 0; i < g.n; i++) vals.push(fairRoll(g.sides));
    const dropped = new Array(g.n).fill(false);
    if (g.keep) {
      const order = vals.map((v, i) => i).sort((a, b) => (g.keep.mode === "kh" ? vals[b] - vals[a] : vals[a] - vals[b]));
      order.slice(g.keep.n).forEach((i) => (dropped[i] = true));
    }
    vals.forEach((v, i) => {
      const d = { s: g.sides, v };
      if (dropped[i]) d.x = 1;
      if (g.sign < 0) d.n = 1;
      dice.push(d);
      if (!dropped[i]) sum += g.sign * v;
    });
  }
  const total = parsed.target
    ? dice.filter((d) => !d.x && !d.n && d.v >= parsed.target).length
    : sum + parsed.mod;
  return { dice, total };
}

// Test WFRP (k100 przeciw umiejętności): sukces, poziomy sukcesu (PS),
// automatyczny sukces 01–05 i porażka 96–00, dublet jako możliwy krytyk/pech.
export function wfrpTest(value, skill) {
  return resolveWfrp(value, skill);
}

// ---------- kości widoczne na stole ----------

// Każda kość k100 to na stole para k10: dziesiątki (00–90) i jednostki (0–9).
export function visualDice(roll) {
  const out = [];
  roll.dice.forEach((d, i) => {
    const known = Number.isFinite(d.v);
    if (d.s === 100) {
      const v = known ? d.v % 100 : 0;
      out.push({ src: i, shape: 10, kind: "tens", label: known ? String(Math.floor(v / 10) * 10).padStart(2, "0") : "?", x: d.x, n: d.n, v: d.v, s: 100 });
      out.push({ src: i, shape: 10, kind: "units", label: known ? String(v % 10) : "?", x: d.x, n: d.n, v: d.v, s: 100 });
    } else {
      out.push({ src: i, shape: d.s, kind: "plain", label: known ? String(d.v) : "?", x: d.x, n: d.n, v: d.v, s: d.s });
    }
  });
  return out;
}

export function flickLabel(vd, f) {
  if (vd.label === "?") return "?";
  if (vd.kind === "tens") return String((f % 10) * 10).padStart(2, "0");
  if (vd.kind === "units") return String(f % 10);
  return String(1 + (f % vd.shape));
}

// ---------- symulacja toczenia ----------

const DT = 1 / 120;
const MAX_STEPS = 120 * 5;

export function dieRadius(n) {
  if (n <= 6) return 38;
  if (n <= 12) return 32;
  if (n <= 24) return 26;
  if (n <= 40) return 21;
  return 18;
}

// Zwraca klatki co 1/60 s: dla każdej kości [x, y, kąt, przewrót, prędkość].
export function simulate(seed, n) {
  const rnd = mulberry32(seed);
  const r = dieRadius(n);
  const side = Math.floor(rnd() * 4); // 0 lewa, 1 prawa, 2 dół, 3 góra
  const tx = TABLE_W * (0.3 + 0.4 * rnd());
  const ty = TABLE_H * (0.3 + 0.4 * rnd());
  const cols = Math.ceil(Math.sqrt(n));
  const bodies = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i / cols);
    const b = i % cols;
    const along = (b - (cols - 1) / 2) * r * 2.3 + (rnd() - 0.5) * r * 0.6;
    const depth = r + 4 + a * r * 2.3 + rnd() * r * 0.4;
    let x, y;
    if (side === 0) { x = depth; y = TABLE_H / 2 + along; }
    else if (side === 1) { x = TABLE_W - depth; y = TABLE_H / 2 + along; }
    else if (side === 2) { x = TABLE_W / 2 + along; y = TABLE_H - depth; }
    else { x = TABLE_W / 2 + along; y = depth; }
    x = Math.min(TABLE_W - r, Math.max(r, x));
    y = Math.min(TABLE_H - r, Math.max(r, y));
    const dx = tx - x + (rnd() - 0.5) * 220;
    const dy = ty - y + (rnd() - 0.5) * 220;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const speed = 950 + 650 * rnd();
    bodies.push({
      x, y,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      ang: rnd() * 6.283,
      spin: (rnd() < 0.5 ? -1 : 1) * (0.6 + 0.8 * rnd()),
      tumble: rnd() * 4,
      flick: [],
      sp: 0,
    });
  }
  bodies.forEach((bd) => { for (let k = 0; k < 40; k++) bd.flick.push(Math.floor(rnd() * 1000000)); });

  const frames = [];
  const hits = [];
  for (let step = 0; step < MAX_STEPS; step++) {
    let moving = false;
    for (const bd of bodies) {
      let sp = Math.sqrt(bd.vx * bd.vx + bd.vy * bd.vy);
      if (sp > 0) {
        const drop = (260 + sp * 1.25) * DT;
        const k = sp > drop ? (sp - drop) / sp : 0;
        bd.vx *= k; bd.vy *= k; sp *= k;
      }
      if (sp < 6) { bd.vx = 0; bd.vy = 0; sp = 0; } else moving = true;
      bd.x += bd.vx * DT;
      bd.y += bd.vy * DT;
      bd.ang += bd.spin * sp * DT / r;
      bd.tumble += sp * DT / (r * 2.2);
      bd.sp = sp;
      let hit = 0;
      if (bd.x < r) { bd.x = r; if (bd.vx < 0) { hit = -bd.vx; bd.vx = -bd.vx * 0.55; bd.spin = -bd.spin; } }
      if (bd.x > TABLE_W - r) { bd.x = TABLE_W - r; if (bd.vx > 0) { hit = bd.vx; bd.vx = -bd.vx * 0.55; bd.spin = -bd.spin; } }
      if (bd.y < r) { bd.y = r; if (bd.vy < 0) { hit = -bd.vy; bd.vy = -bd.vy * 0.55; bd.spin = -bd.spin; } }
      if (bd.y > TABLE_H - r) { bd.y = TABLE_H - r; if (bd.vy > 0) { hit = bd.vy; bd.vy = -bd.vy * 0.55; bd.spin = -bd.spin; } }
      if (hit > 120) hits.push([Math.floor(step / 2), Math.min(1, hit / 1400)]);
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const A = bodies[i], B = bodies[j];
        const dx = B.x - A.x, dy = B.y - A.y;
        const d2 = dx * dx + dy * dy;
        const min = r * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const push = (min - d) / 2;
        A.x -= nx * push; A.y -= ny * push;
        B.x += nx * push; B.y += ny * push;
        const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
        if (rel < 0) {
          const imp = -rel * 0.9;
          A.vx -= nx * imp; A.vy -= ny * imp;
          B.vx += nx * imp; B.vy += ny * imp;
          if (-rel > 140) hits.push([Math.floor(step / 2), Math.min(1, -rel / 1400) * 0.8]);
          moving = true;
        }
      }
    }
    if (step % 2 === 0) frames.push(bodies.map((bd) => [bd.x, bd.y, bd.ang, bd.tumble, bd.sp]));
    if (!moving && step > 30) break;
  }
  frames.push(bodies.map((bd) => [bd.x, bd.y, bd.ang, bd.tumble, 0]));
  return { frames, hits, r, flick: bodies.map((b) => b.flick) };
}

// ---------- kształty ----------

function poly(nPts, rx, ry, rot) {
  const pts = [];
  for (let i = 0; i < nPts; i++) {
    const a = rot + (i * 2 * Math.PI) / nPts;
    pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
  }
  return pts;
}

const SHAPES = {
  4: () => poly(3, 1.22, 1.22, -Math.PI / 2),
  8: () => [[0, -1.18], [0.92, 0], [0, 1.18], [-0.92, 0]],
  10: () => [[0, -1.12], [0.98, -0.12], [0, 1.0], [-0.98, -0.12]],
  12: () => poly(5, 1.08, 1.08, -Math.PI / 2),
  20: () => poly(6, 1.1, 1.1, -Math.PI / 2),
};
const shapeCache = {};
export function shapePoints(s) {
  if (s === 6) return [[-0.86, -0.86], [0.86, -0.86], [0.86, 0.86], [-0.86, 0.86]];
  if (s === 100) s = 10;
  if (!shapeCache[s]) shapeCache[s] = SHAPES[s] ? SHAPES[s]() : poly(6, 1.1, 1.1, -Math.PI / 2);
  return shapeCache[s];
}

export function pathShape(ctx, s, r) {
  ctx.beginPath();
  if (s === 6) {
    const h = r * 0.86, c = r * 0.22;
    ctx.moveTo(-h + c, -h);
    ctx.arcTo(h, -h, h, h, c);
    ctx.arcTo(h, h, -h, h, c);
    ctx.arcTo(-h, h, -h, -h, c);
    ctx.arcTo(-h, -h, h, -h, c);
    ctx.closePath();
    return;
  }
  shapePoints(s).forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.closePath();
}

function facetLines(ctx, s, r) {
  ctx.beginPath();
  if (s === 20) {
    const t = poly(3, 0.62, 0.62, -Math.PI / 2);
    const o = shapePoints(20);
    t.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.closePath();
    [[0, 5], [0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 3], [2, 4], [2, 5]].forEach(([ti, oi]) => {
      ctx.moveTo(t[ti][0] * r, t[ti][1] * r);
      ctx.lineTo(o[oi][0] * r, o[oi][1] * r);
    });
  } else if (s === 12) {
    const inner = poly(5, 0.6, 0.6, -Math.PI / 2);
    const outer = shapePoints(12);
    inner.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.closePath();
    inner.forEach(([x, y], i) => { ctx.moveTo(x * r, y * r); ctx.lineTo(outer[i][0] * r, outer[i][1] * r); });
  } else if (s === 8) {
    ctx.moveTo(-0.92 * r, 0); ctx.lineTo(0.92 * r, 0);
  } else if (s === 10) {
    ctx.moveTo(-0.98 * r, -0.12 * r); ctx.lineTo(0, 0.34 * r); ctx.lineTo(0.98 * r, -0.12 * r);
    ctx.moveTo(0, 0.34 * r); ctx.lineTo(0, 1.0 * r);
  } else if (s === 4) {
    shapePoints(4).forEach(([x, y]) => { ctx.moveTo(0, 0); ctx.lineTo(x * r, y * r); });
  }
  ctx.stroke();
}

const PIPS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

// Korpus kości rysowany raz na (skórka, kształt, ziarno, rozmiar) i potem tylko obracany.
// Dzięki temu bogate wzory (marmur, galaktyka, brokat) nie spowalniają animacji.
const bodyCache = new Map();
function dieBody(skin, sides, r, seed) {
  const R = Math.max(8, Math.round(r));
  const key = skin.id + "|" + sides + "|" + seed + "|" + R;
  let b = bodyCache.get(key);
  if (b) return b;
  if (bodyCache.size > 400) bodyCache.clear();
  const half = Math.ceil(R * 1.2) + 3;
  const c = document.createElement("canvas");
  c.width = c.height = half * 2;
  const ctx = c.getContext("2d");
  ctx.translate(half, half);
  const grad = ctx.createRadialGradient(-R * 0.4, -R * 0.5, R * 0.1, 0, 0, R * 1.3);
  grad.addColorStop(0, skin.fill[0]);
  grad.addColorStop(0.55, skin.fill[1]);
  grad.addColorStop(1, skin.fill[2]);
  pathShape(ctx, sides, R);
  ctx.fillStyle = grad;
  ctx.fill();
  // wzór skórki (marmur, słoje, runy, pęknięcia...) przycięty do kształtu
  if (skin.pattern) {
    ctx.save();
    pathShape(ctx, sides, R);
    ctx.clip();
    drawPattern(ctx, skin, sides, R, seed);
    ctx.restore();
  }
  // faza: jasna krawędź od światła, ciemna od cienia
  ctx.save();
  pathShape(ctx, sides, R);
  ctx.clip();
  const bev = ctx.createLinearGradient(-R, -R, R, R);
  bev.addColorStop(0, "rgba(255,255,255," + (skin.bevel ?? 0.38) + ")");
  bev.addColorStop(0.5, "rgba(255,255,255,0)");
  bev.addColorStop(1, "rgba(0,0,0," + (skin.bevelDark ?? 0.42) + ")");
  ctx.lineWidth = R * 0.22;
  ctx.strokeStyle = bev;
  pathShape(ctx, sides, R);
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = Math.max(1.2, R * (skin.edgeWidth || 0.06));
  ctx.strokeStyle = skin.edge;
  pathShape(ctx, sides, R);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, R * 0.035);
  ctx.strokeStyle = skin.facet;
  facetLines(ctx, sides, R);
  // połysk i mały odblask
  ctx.save();
  pathShape(ctx, sides, R);
  ctx.clip();
  ctx.fillStyle = skin.shine || "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(-R * 0.35, -R * 0.55, R * 0.55, R * 0.25, -0.5, 0, Math.PI * 2);
  ctx.fill();
  const sp = ctx.createRadialGradient(-R * 0.42, -R * 0.5, 0, -R * 0.42, -R * 0.5, R * 0.16);
  sp.addColorStop(0, "rgba(255,255,255," + (skin.spark ?? 0.55) + ")");
  sp.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sp;
  ctx.fillRect(-R, -R, R, R);
  ctx.restore();
  b = { canvas: c, half, r: R };
  bodyCache.set(key, b);
  return b;
}

// opts: { label, shape, skin, squash, alpha, glow, settled, seed }
export function drawDie(ctx, x, y, r, ang, opts) {
  const sides = opts.shape;
  const skin = typeof opts.skin === "object" ? opts.skin : skinById(opts.skin);
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;

  // cień
  ctx.save();
  ctx.translate(x + r * 0.18, y + r * 0.28);
  ctx.scale(1, 0.75);
  ctx.fillStyle = skin.translucent ? "rgba(10,30,60,0.22)" : "rgba(0,0,0,0.38)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.translate(x, y);
  ctx.rotate(ang);
  const sq = opts.squash ?? 1;
  ctx.scale(sq, 1 / Math.sqrt(sq));

  if (opts.glow || skin.glow) {
    ctx.shadowColor = opts.glow || skin.glow;
    ctx.shadowBlur = r * (opts.glow ? 0.9 : 0.5);
  }
  // korpus kości (wypełnienie, wzór, krawędzie, faza, połysk) z pamięci podręcznej
  const body = dieBody(skin, sides, r, opts.seed || 1);
  const k = r / body.r;
  ctx.drawImage(body.canvas, -body.half * k, -body.half * k, body.half * 2 * k, body.half * 2 * k);
  ctx.shadowBlur = 0;

  const label = opts.label;
  if (sides === 6 && opts.settled && PIPS[label]) {
    ctx.fillStyle = skin.ink;
    const g = r * 0.42;
    for (const [px, py] of PIPS[label]) {
      ctx.beginPath();
      ctx.arc(px * g, py * g, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const txt = String(label);
    let size = r * (txt.length >= 3 ? 0.62 : txt.length === 2 ? 0.74 : 0.92);
    if (sides === 4) size *= 0.85;
    ctx.translate(0, sides === 4 ? r * 0.18 : sides === 10 ? -r * 0.12 : 0);
    if (opts.settled) {
      // po zatrzymaniu liczba staje prosto, żeby dało się ją odczytać
      ctx.scale(1 / sq, Math.sqrt(sq));
      ctx.rotate(-ang);
    }
    ctx.font = "700 " + size.toFixed(1) + "px 'Cinzel', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (skin.carved) {
      // wycięta cyfra: jasna krawędź pod spodem, ciemne wnętrze
      ctx.fillStyle = skin.inkHalo;
      ctx.fillText(txt, size * 0.05, size * 0.06);
    } else {
      ctx.lineWidth = size * 0.12;
      ctx.strokeStyle = skin.inkHalo;
      ctx.strokeText(txt, 0, 0);
    }
    ctx.fillStyle = skin.ink;
    ctx.fillText(txt, 0, 0);
    if ((txt === "6" || txt === "9") && sides > 6) {
      ctx.fillRect(-size * 0.22, size * 0.42, size * 0.44, Math.max(1, size * 0.07));
    }
  }
  ctx.restore();
}

// Rzut z sieci jest niezaufany: sprawdź i przytnij wszystko.
export function sanitizeRoll(raw, id) {
  if (!raw || typeof raw !== "object") return null;
  const list = Array.isArray(raw.dice) ? raw.dice : raw.dice && typeof raw.dice === "object" ? Object.values(raw.dice) : [];
  const dice = [];
  for (const d of list.slice(0, MAX_DICE)) {
    const s = Math.floor(Number(d && d.s));
    if (!(s >= 2 && s <= 100)) return null;
    const c = { s };
    if (d.v !== undefined && d.v !== null) {
      const v = Math.floor(Number(d.v));
      if (!(v >= 1 && v <= s)) return null;
      c.v = v;
    }
    if (d.x) c.x = 1;
    if (d.n) c.n = 1;
    dice.push(c);
  }
  if (!dice.length) return null;
  const num = (v) => (v !== undefined && v !== null && Number.isFinite(Number(v)) ? Number(v) : null);
  return {
    id: String(id),
    uid: String(raw.uid || ""),
    mode: ["public", "hidden", "private"].includes(raw.mode) ? raw.mode : "public",
    name: String(raw.name || "Ktoś").slice(0, 24),
    char: String(raw.char || "").slice(0, 40),
    portrait: String(raw.portrait || "").slice(0, 40),
    rr: String(raw.rr || "").slice(0, 40), // przerzut: id poprzedniego rzutu
    fortune: !!raw.fortune, // przerzut za Punkt Szczęścia
    label: String(raw.label || "").slice(0, 60), // opis zwykłego rzutu, np. „Obrażenia: Miecz”
    skin: String(raw.skin || "classic").slice(0, 24),
    expr: String(raw.expr || "").slice(0, 80),
    dice,
    mod: num(raw.mod) || 0,
    target: num(raw.target) > 0 ? num(raw.target) : null,
    skill: num(raw.skill) > 0 ? num(raw.skill) : null,
    total: num(raw.total),
    seed: Number(raw.seed) >>> 0,
    ts: num(raw.ts) || Date.now(),
    test: sanitizeTest(raw.test),
  };
}

// Opis testu z karty postaci: co testowano, wartość bazowa, trudność, modyfikator i cel.
export function sanitizeTest(t) {
  if (!t || typeof t !== "object") return null;
  const str = (v, n) => String(v || "").slice(0, n);
  const n = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
  return {
    secret: !!t.secret,
    label: str(t.label, 60),
    key: str(t.key, 40),
    base: n(t.base),
    diff: str(t.diff, 24),
    mod: n(t.mod),
    target: n(t.target),
    req: str(t.req, 40),
    grp: str(t.grp, 40), // test grupowy
    opp: str(t.opp, 40), // test przeciwstawny
    // modyfikator trudności zapisany liczbą (stare wpisy mają tylko id trudności)
    dm: t.dm === undefined || t.dm === null || t.dm === "" ? undefined : n(t.dm),
    // rzut na czar albo splatanie magii z okna czarów
    spell: t.spell && typeof t.spell === "object" ? {
      k: t.spell.k === "chan" ? "chan" : "cast", n: str(t.spell.n, 40),
      cn: Math.max(0, Math.min(99, n(t.spell.cn))), ch: Math.max(0, Math.min(99, n(t.spell.ch))), ing: !!t.spell.ing,
    } : undefined,
  };
}
