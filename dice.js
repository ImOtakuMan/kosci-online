// Kości: zapis rzutu, losowanie, symulacja toczenia i rysowanie.
// Symulacja używa tylko dodawania, mnożenia i sqrt, więc w każdej
// przeglądarce z tym samym ziarnem daje ten sam przebieg.

export const TABLE_W = 1000;
export const TABLE_H = 600;
export const MAX_DICE = 60;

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
  if (!s) throw new Error("Wpisz rzut, np. 2k6+3");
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

// Losuje wyniki. Zwraca obiekt do wysłania (bez undefined: Firebase ich nie przyjmuje).
export function makeRoll(parsed, name, color) {
  const dice = [];
  let total = 0;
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
      if (!dropped[i] && !parsed.target) total += g.sign * v;
    });
  }
  const roll = { name, color, expr: formatExpr(parsed), dice, mod: parsed.mod, total: 0, seed: randomSeed() };
  if (parsed.target) {
    roll.target = parsed.target;
    roll.total = dice.filter((d) => !d.x && !d.n && d.v >= parsed.target).length;
  } else {
    roll.total = total + parsed.mod;
  }
  return roll;
}

// Rzut z sieci jest niezaufany: sprawdź i przytnij wszystko.
export function sanitizeRoll(raw, id) {
  if (!raw || typeof raw !== "object") return null;
  const dice = Array.isArray(raw.dice) ? raw.dice : raw.dice && typeof raw.dice === "object" ? Object.values(raw.dice) : [];
  const clean = [];
  for (const d of dice.slice(0, MAX_DICE)) {
    const s = Math.floor(Number(d && d.s));
    const v = Math.floor(Number(d && d.v));
    if (!(s >= 2 && s <= 100 && v >= 1 && v <= s)) return null;
    const c = { s, v };
    if (d.x) c.x = 1;
    if (d.n) c.n = 1;
    clean.push(c);
  }
  if (!clean.length) return null;
  const color = /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : "#c0392b";
  return {
    id: String(id),
    name: String(raw.name || "Ktoś").slice(0, 24),
    color,
    expr: String(raw.expr || "").slice(0, 80),
    dice: clean,
    mod: Number.isFinite(Number(raw.mod)) ? Number(raw.mod) : 0,
    target: Number(raw.target) > 0 ? Number(raw.target) : null,
    total: Number.isFinite(Number(raw.total)) ? Number(raw.total) : 0,
    seed: Number(raw.seed) >>> 0,
    ts: Number(raw.ts) || Date.now(),
  };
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
export function simulate(roll) {
  const rnd = mulberry32(roll.seed);
  const n = roll.dice.length;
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
    let dx = tx - x + (rnd() - 0.5) * 220;
    let dy = ty - y + (rnd() - 0.5) * 220;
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
    });
  }
  // Losowe ścianki pokazywane w trakcie toczenia (te same u wszystkich).
  bodies.forEach((bd, i) => {
    for (let k = 0; k < 40; k++) bd.flick.push(1 + Math.floor(rnd() * roll.dice[i].s));
  });

  const frames = [];
  const hits = []; // [nr klatki, siła]
  let step = 0;
  for (; step < MAX_STEPS; step++) {
    let moving = false;
    for (const bd of bodies) {
      let sp = Math.sqrt(bd.vx * bd.vx + bd.vy * bd.vy);
      if (sp > 0) {
        const drop = (260 + sp * 1.25) * DT;
        const k = sp > drop ? (sp - drop) / sp : 0;
        bd.vx *= k;
        bd.vy *= k;
        sp *= k;
      }
      if (sp < 6) { bd.vx = 0; bd.vy = 0; sp = 0; }
      else moving = true;
      bd.x += bd.vx * DT;
      bd.y += bd.vy * DT;
      bd.ang += bd.spin * sp * DT / r;
      bd.tumble += sp * DT / (r * 2.2);
      bd.sp = sp;
      // ściany
      let hit = 0;
      if (bd.x < r) { bd.x = r; if (bd.vx < 0) { hit = -bd.vx; bd.vx = -bd.vx * 0.55; bd.spin = -bd.spin; } }
      if (bd.x > TABLE_W - r) { bd.x = TABLE_W - r; if (bd.vx > 0) { hit = bd.vx; bd.vx = -bd.vx * 0.55; bd.spin = -bd.spin; } }
      if (bd.y < r) { bd.y = r; if (bd.vy < 0) { hit = -bd.vy; bd.vy = -bd.vy * 0.55; bd.spin = -bd.spin; } }
      if (bd.y > TABLE_H - r) { bd.y = TABLE_H - r; if (bd.vy > 0) { hit = bd.vy; bd.vy = -bd.vy * 0.55; bd.spin = -bd.spin; } }
      if (hit > 120) hits.push([Math.floor(step / 2), Math.min(1, hit / 1400)]);
    }
    // zderzenia kości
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
    if (step % 2 === 0) {
      frames.push(bodies.map((bd) => [bd.x, bd.y, bd.ang, bd.tumble, bd.sp]));
    }
    if (!moving && step > 30) break;
  }
  frames.push(bodies.map((bd) => [bd.x, bd.y, bd.ang, bd.tumble, 0]));
  return { frames, hits, r, flick: bodies.map((b) => b.flick) };
}

// ---------- rysowanie ----------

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
  6: () => null, // zaokrąglony kwadrat
  8: () => [[0, -1.18], [0.92, 0], [0, 1.18], [-0.92, 0]],
  10: () => [[0, -1.12], [0.98, -0.12], [0, 1.0], [-0.98, -0.12]],
  12: () => poly(5, 1.08, 1.08, -Math.PI / 2),
  20: () => poly(6, 1.1, 1.1, -Math.PI / 2),
};

function shapeFor(s) {
  if (s === 100) return SHAPES[10]();
  if (SHAPES[s]) return SHAPES[s]();
  return poly(6, 1.1, 1.1, -Math.PI / 2);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function pathShape(ctx, s, r) {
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
  const pts = shapeFor(s);
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
  ctx.closePath();
}

function facetLines(ctx, s, r) {
  ctx.beginPath();
  if (s === 20) {
    const t = poly(3, 0.62, 0.62, -Math.PI / 2);
    const o = poly(6, 1.1, 1.1, -Math.PI / 2);
    t.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.closePath();
    [[0, 5], [0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 3], [2, 4], [2, 5]].forEach(([ti, oi]) => {
      ctx.moveTo(t[ti][0] * r, t[ti][1] * r);
      ctx.lineTo(o[oi][0] * r, o[oi][1] * r);
    });
  } else if (s === 12) {
    const inner = poly(5, 0.6, 0.6, -Math.PI / 2);
    const outer = poly(5, 1.08, 1.08, -Math.PI / 2);
    inner.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
    ctx.closePath();
    inner.forEach(([x, y], i) => { ctx.moveTo(x * r, y * r); ctx.lineTo(outer[i][0] * r, outer[i][1] * r); });
  } else if (s === 8) {
    ctx.moveTo(-0.92 * r, 0); ctx.lineTo(0.92 * r, 0);
  } else if (s === 10 || s === 100) {
    ctx.moveTo(-0.98 * r, -0.12 * r); ctx.lineTo(0, 0.34 * r); ctx.lineTo(0.98 * r, -0.12 * r);
    ctx.moveTo(0, 0.34 * r); ctx.lineTo(0, 1.0 * r);
  } else if (s === 4) {
    const p = poly(3, 1.22, 1.22, -Math.PI / 2);
    p.forEach(([x, y]) => { ctx.moveTo(0, 0); ctx.lineTo(x * r, y * r); });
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

// opts: { value, sides, color, squash, alpha, glow, settled }
export function drawDie(ctx, x, y, r, ang, opts) {
  const { value, sides, color } = opts;
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  // cień
  ctx.save();
  ctx.translate(x + r * 0.18, y + r * 0.28);
  ctx.scale(1, 0.75);
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.translate(x, y);
  ctx.rotate(ang);
  const sq = opts.squash ?? 1;
  ctx.scale(sq, 1 / Math.sqrt(sq));

  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = r * 0.9;
  }
  const grad = ctx.createRadialGradient(-r * 0.4, -r * 0.5, r * 0.1, 0, 0, r * 1.3);
  grad.addColorStop(0, shade(color, 0.45));
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, shade(color, -0.45));
  pathShape(ctx, sides, r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.strokeStyle = shade(color, -0.55);
  ctx.stroke();

  ctx.lineWidth = Math.max(0.8, r * 0.035);
  ctx.strokeStyle = "rgba(0,0,0,0.22)";
  facetLines(ctx, sides, r);

  // połysk
  ctx.save();
  pathShape(ctx, sides, r);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.55, r * 0.55, r * 0.25, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const light = luminance(color) > 0.6;
  const ink = light ? "#1d1a16" : "#fffaf0";
  if (sides === 6 && opts.settled && PIPS[value]) {
    ctx.fillStyle = ink;
    const g = r * 0.42;
    for (const [px, py] of PIPS[value]) {
      ctx.beginPath();
      ctx.arc(px * g, py * g, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const txt = String(value);
    let size = r * (txt.length >= 3 ? 0.62 : txt.length === 2 ? 0.78 : 0.92);
    if (sides === 4) size *= 0.85;
    ctx.translate(0, sides === 4 ? r * 0.18 : sides === 10 || sides === 100 ? -r * 0.12 : 0);
    // po zatrzymaniu liczba staje prosto, żeby dało się ją odczytać
    if (opts.settled) {
      ctx.scale(1 / sq, Math.sqrt(sq));
      ctx.rotate(-ang);
    }
    const ty = 0;
    ctx.font = "700 " + size.toFixed(1) + "px 'Cinzel', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = size * 0.12;
    ctx.strokeStyle = light ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.45)";
    ctx.strokeText(txt, 0, ty);
    ctx.fillStyle = ink;
    ctx.fillText(txt, 0, ty);
    if ((value === 6 || value === 9) && sides > 6) {
      ctx.fillRect(-size * 0.22, ty + size * 0.42, size * 0.44, Math.max(1, size * 0.07));
    }
  }
  ctx.restore();
}

// Mała ikonka kości do przycisków (SVG).
export function dieIconSVG(s) {
  const r = 14;
  let d;
  if (s === 6) d = "M5 5h22v22H5z";
  else {
    const pts = shapeFor(s).map(([x, y]) => (16 + x * r).toFixed(1) + " " + (16 + y * r).toFixed(1));
    d = "M" + pts.join("L") + "Z";
  }
  return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="' + d + '" /></svg>';
}
