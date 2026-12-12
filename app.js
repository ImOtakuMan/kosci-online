import {
  TABLE_W, TABLE_H, parseExpr, makeRoll, sanitizeRoll, simulate, drawDie, dieIconSVG,
} from "./dice.js";
import { connectRoom } from "./sync.js";

const $ = (id) => document.getElementById(id);
const COLORS = ["#c0392b", "#d35400", "#e1b12c", "#27ae60", "#16a085", "#2e86de", "#8e44ad", "#e84393", "#ecf0f1", "#2d3436"];
const DICE = [4, 6, 8, 10, 12, 20, 100];

// ---------- pokój i gracz ----------

function roomFromUrl() {
  const url = new URL(location.href);
  let room = (url.searchParams.get("pokoj") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
  if (!room) {
    room = "stol-" + Math.random().toString(36).slice(2, 7);
    url.searchParams.set("pokoj", room);
    history.replaceState(null, "", url);
  }
  return room;
}

const room = roomFromUrl();
let tabId = sessionStorage.getItem("kosci.tab");
if (!tabId) {
  tabId = "p" + Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem("kosci.tab", tabId);
}
const me = {
  id: tabId,
  name: localStorage.getItem("kosci.name") || "",
  color: localStorage.getItem("kosci.color") || COLORS[Math.floor(Math.random() * 8)],
};
let conn = null;

$("roomName").textContent = room;
document.title = "Stół do kości · " + room;

// ---------- stół (canvas) ----------

const canvas = $("table");
const ctx = canvas.getContext("2d");
let view = { scale: 1, ox: 0, oy: 0, dpr: 1 };
let felt = null;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const scale = Math.min(w / TABLE_W, h / TABLE_H);
  view = { scale, ox: (w - TABLE_W * scale) / 2, oy: (h - TABLE_H * scale) / 2, dpr };
  felt = makeFelt(w, h);
  requestDraw();
}

function makeFelt(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(w * 0.5, h * 0.45, h * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, "#2b7a50");
  grad.addColorStop(0.6, "#1f5a3c");
  grad.addColorStop(1, "#0f3322");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // faktura sukna
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = 12345;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = ((seed >> 16) % 17) - 8;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  // delikatny wzór na środku
  g.save();
  g.translate(w / 2, h / 2);
  g.strokeStyle = "rgba(255,255,255,0.05)";
  g.lineWidth = 2 * view.dpr;
  const R = Math.min(w, h) * 0.28;
  g.beginPath();
  g.arc(0, 0, R, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    const x = Math.cos(a) * R * 0.92, y = Math.sin(a) * R * 0.92;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
  g.stroke();
  g.restore();
  return c;
}

new ResizeObserver(resize).observe(canvas);

// ---------- dźwięk ----------

let soundOn = localStorage.getItem("kosci.sound") !== "0";
let actx = null;
let noise = null;
function ensureAudio() {
  try {
    if (!actx) {
      actx = new AudioContext();
      noise = actx.createBuffer(1, actx.sampleRate * 0.08, actx.sampleRate);
      const ch = noise.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
    }
    if (actx.state === "suspended") actx.resume();
  } catch { /* bez dźwięku */ }
}
let soundsThisFrame = 0;
function clack(strength) {
  if (!soundOn || !actx || actx.state !== "running" || soundsThisFrame > 2) return;
  soundsThisFrame++;
  const t = actx.currentTime;
  const src = actx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.5;
  const f = actx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1400 + Math.random() * 1800;
  f.Q.value = 3;
  const gn = actx.createGain();
  gn.gain.setValueAtTime(0.15 + strength * 0.6, t);
  gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  src.connect(f).connect(gn).connect(actx.destination);
  src.start(t);
}
function renderSoundBtn() {
  $("soundBtn").textContent = soundOn ? "🔊" : "🔈";
  $("soundBtn").title = soundOn ? "Wycisz" : "Włącz dźwięk";
}
$("soundBtn").onclick = () => {
  soundOn = !soundOn;
  localStorage.setItem("kosci.sound", soundOn ? "1" : "0");
  ensureAudio();
  renderSoundBtn();
};
renderSoundBtn();
addEventListener("pointerdown", ensureAudio, { once: true });

// ---------- rzuty na stole ----------

const FRAME_MS = 1000 / 60;
let throws = [];
let rafId = 0;

function addThrow(roll, animate) {
  const sim = simulate(roll);
  const duration = (sim.frames.length - 1) * FRAME_MS;
  const now = performance.now();
  const t = {
    roll, sim, duration,
    start: animate ? now : now - duration - 1,
    hitIdx: animate ? 0 : sim.hits.length,
    bannerShown: false,
    replacedAt: null,
  };
  for (const o of throws) if (o.replacedAt === null) o.replacedAt = now;
  throws.push(t);
  if (!animate) showBanner(t);
  requestDraw();
}

function requestDraw() {
  if (!rafId) rafId = requestAnimationFrame(draw);
}

function throwAlpha(t, now) {
  if (t.replacedAt === null) return 1;
  const settled = t.start + t.duration;
  const from = Math.max(settled, t.replacedAt) + 1500;
  return Math.max(0, 1 - (now - from) / 500);
}

function draw(now) {
  rafId = 0;
  soundsThisFrame = 0;
  if (!felt) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(felt, 0, 0);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);

  let busy = false;
  throws = throws.filter((t) => throwAlpha(t, now) > 0);
  for (const t of throws) {
    const alpha = throwAlpha(t, now);
    if (alpha < 1) busy = true;
    const e = now - t.start;
    const f = Math.max(0, e / FRAME_MS);
    const last = t.sim.frames.length - 1;
    const i0 = Math.min(last, Math.floor(f));
    const i1 = Math.min(last, i0 + 1);
    const k = Math.min(1, f - i0);
    const done = i0 >= last;
    if (!done) busy = true;
    while (t.hitIdx < t.sim.hits.length && t.sim.hits[t.hitIdx][0] <= i0) {
      clack(t.sim.hits[t.hitIdx][1]);
      t.hitIdx++;
    }
    const A = t.sim.frames[i0], B = t.sim.frames[i1];
    const r = t.sim.r;
    t.roll.dice.forEach((d, j) => {
      const x = A[j][0] + (B[j][0] - A[j][0]) * k;
      const y = A[j][1] + (B[j][1] - A[j][1]) * k;
      const ang = A[j][2] + (B[j][2] - A[j][2]) * k;
      const tumble = A[j][3] + (B[j][3] - A[j][3]) * k;
      const sp = A[j][4];
      const settled = done || sp < 45;
      const value = settled ? d.v : t.sim.flick[j][Math.floor(tumble) % 40];
      const kk = Math.min(1, sp / 300);
      const squash = 1 - kk * 0.24 * (1 - Math.abs(Math.cos(tumble * Math.PI)));
      let glow = null;
      if (done && !d.x) {
        if (d.s === 20 && d.v === 20) glow = "#ffd34d";
        else if (d.s === 20 && d.v === 1) glow = "#ff4a3a";
        else if (t.roll.target && !d.n && d.v >= t.roll.target) glow = "#ffe9a8";
      }
      drawDie(ctx, x, y, r, ang, {
        value, sides: d.s, color: t.roll.color, squash, settled,
        alpha: alpha * (done && d.x ? 0.38 : 1), glow,
      });
    });
    if (done) {
      drawTag(t, A, r, alpha);
      if (!t.bannerShown) showBanner(t);
    }
  }
  if (busy) requestDraw();
}

function drawTag(t, frame, r, alpha) {
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity, minY = Infinity;
  for (const p of frame) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const label = t.roll.name + " · " + t.roll.total + (t.roll.target ? " sukc." : "");
  ctx.save();
  ctx.globalAlpha = alpha * 0.95;
  ctx.font = "600 17px Inter, system-ui, sans-serif";
  const w = ctx.measureText(label).width + 22;
  const h = 26;
  let x = (minX + maxX) / 2 - w / 2;
  let y = maxY + r * 1.25;
  if (y + h > TABLE_H - 4) y = minY - r * 1.25 - h;
  x = Math.max(6, Math.min(TABLE_W - w - 6, x));
  y = Math.max(6, Math.min(TABLE_H - h - 6, y));
  ctx.fillStyle = "rgba(12,9,6,0.72)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 13);
  ctx.fill();
  ctx.strokeStyle = t.roll.color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#f3e9d8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function critClass(roll) {
  const kept20 = roll.dice.filter((d) => d.s === 20 && !d.x && !d.n);
  if (kept20.length !== 1 || roll.target) return "";
  return kept20[0].v === 20 ? "crit" : kept20[0].v === 1 ? "fumble" : "";
}

function showBanner(t) {
  t.bannerShown = true;
  if (t !== throws[throws.length - 1]) return;
  const b = $("banner");
  b.replaceChildren();
  b.className = "banner " + critClass(t.roll);
  b.style.setProperty("--c", t.roll.color);
  const who = document.createElement("span");
  who.className = "who";
  who.textContent = t.roll.name;
  const what = document.createElement("span");
  what.className = "what";
  what.textContent = t.roll.expr;
  const total = document.createElement("span");
  total.className = "total";
  total.textContent = t.roll.target ? t.roll.total + " sukc." : String(t.roll.total);
  b.append(who, what, total);
  b.hidden = false;
  // ponowne uruchomienie animacji wejścia
  b.style.animation = "none";
  void b.offsetWidth;
  b.style.animation = "";
}

// ---------- historia ----------

const seen = new Set();
const historyRolls = [];
let staleTimer = 0;
let pendingStale = null;

function onRoll(raw, id, fresh) {
  if (seen.has(id)) return;
  const roll = sanitizeRoll(raw, id);
  if (!roll) return;
  seen.add(id);
  historyRolls.push(roll);
  historyRolls.sort((a, b) => a.ts - b.ts);
  while (historyRolls.length > 60) historyRolls.shift();
  renderHistory(fresh ? id : null);
  if (fresh) {
    pendingStale = null;
    addThrow(roll, true);
  } else {
    // przy wczytaniu pokoju pokaż na stole tylko ostatni rzut, bez animacji
    pendingStale = roll;
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      if (pendingStale && !throws.length) addThrow(pendingStale, false);
      pendingStale = null;
    }, 120);
  }
}

function fmtTime(ts) {
  const d = new Date(ts);
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
}

function renderHistory(newId) {
  const ol = $("history");
  ol.replaceChildren();
  if (!historyRolls.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nikt jeszcze nie rzucał. Kliknij kość poniżej stołu.";
    ol.append(li);
    return;
  }
  for (let i = historyRolls.length - 1; i >= 0; i--) {
    const roll = historyRolls[i];
    const li = document.createElement("li");
    li.style.setProperty("--c", roll.color);
    if (roll.id === newId) li.className = "new";
    li.title = "Powtórz animację";
    li.onclick = () => { ensureAudio(); addThrow(roll, true); };

    const top = document.createElement("div");
    top.className = "h-top";
    const nm = document.createElement("span");
    nm.className = "h-name";
    nm.textContent = roll.name;
    const ex = document.createElement("span");
    ex.className = "h-expr";
    ex.textContent = roll.expr + " · " + fmtTime(roll.ts);
    top.append(nm, ex);

    const total = document.createElement("div");
    total.className = "h-total " + critClass(roll);
    total.textContent = String(roll.total);
    if (roll.target) {
      const s = document.createElement("small");
      s.textContent = "sukcesy";
      total.append(s);
    }

    const vals = document.createElement("div");
    vals.className = "h-vals";
    roll.dice.forEach((d, j) => {
      if (j) vals.append(d.n ? " − " : ", ");
      const s = document.createElement("span");
      s.textContent = String(d.v);
      if (d.x) s.className = "drop";
      else if (d.s === 20 && d.v === 20) s.className = "crit";
      else if (d.s === 20 && d.v === 1) s.className = "fumble";
      else if (roll.target && d.v >= roll.target) s.className = "hit";
      vals.append(s);
    });
    if (roll.mod && !roll.target) vals.append(" " + (roll.mod > 0 ? "+" : "−") + " " + Math.abs(roll.mod));

    li.append(top, total, vals);
    ol.append(li);
  }
}
renderHistory(null);

// ---------- ludzie przy stole ----------

function onPeople(list) {
  const ul = $("people");
  ul.replaceChildren();
  const seenIds = new Set();
  for (const p of list) {
    if (!p || seenIds.has(p.id)) continue;
    seenIds.add(p.id);
    const li = document.createElement("li");
    const dot = document.createElement("span");
    dot.className = "dot";
    dot.style.setProperty("--c", /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#888");
    const nm = document.createElement("span");
    nm.textContent = String(p.name || "Ktoś").slice(0, 24);
    li.append(dot, nm);
    if (p.id === me.id) {
      const you = document.createElement("span");
      you.className = "you";
      you.textContent = "(ty)";
      li.append(you);
    }
    ul.append(li);
  }
}

function onStatus(text, ok) {
  const s = $("status");
  s.textContent = text;
  s.className = "status " + (ok ? "ok" : "warn");
}

// ---------- tacka z kośćmi ----------

const opts = { count: 1, mod: 0, adv: "", target: "" };

function buildExpr(sides) {
  if (opts.target) return opts.count + "k" + sides + ">=" + opts.target;
  let e;
  if (opts.adv && sides === 20) e = "2k20" + opts.adv + "1";
  else e = opts.count + "k" + sides;
  if (opts.mod) e += (opts.mod > 0 ? "+" : "") + opts.mod;
  return e;
}

function renderTray() {
  $("countOut").textContent = String(opts.count);
  $("modOut").textContent = (opts.mod >= 0 ? "+" : "") + opts.mod;
  document.querySelectorAll("[data-adv]").forEach((b) => b.classList.toggle("on", b.dataset.adv === opts.adv));
  $("target").value = opts.target;
  document.querySelectorAll(".die-btn").forEach((b) => {
    const s = Number(b.dataset.sides);
    const e = buildExpr(s);
    b.querySelector("small").textContent = e === "1k" + s ? "" : e.replace(">=", "≥");
    b.style.setProperty("--c", me.color);
  });
}

const row = $("diceRow");
for (const s of DICE) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "die-btn";
  b.dataset.sides = String(s);
  b.title = "Rzuć k" + s;
  b.innerHTML = dieIconSVG(s) + "<b>k" + s + "</b><small></small>";
  b.onclick = () => doRoll(buildExpr(s));
  row.append(b);
}

document.querySelectorAll("[data-step]").forEach((b) => {
  b.onclick = () => {
    const d = Number(b.dataset.d);
    if (b.dataset.step === "count") opts.count = Math.max(1, Math.min(30, opts.count + d));
    else opts.mod = Math.max(-30, Math.min(30, opts.mod + d));
    renderTray();
  };
});
document.querySelectorAll("[data-adv]").forEach((b) => {
  b.onclick = () => { opts.adv = opts.adv === b.dataset.adv ? "" : b.dataset.adv; renderTray(); };
});
$("target").onchange = (e) => { opts.target = e.target.value; renderTray(); };
$("resetOpts").onclick = () => { Object.assign(opts, { count: 1, mod: 0, adv: "", target: "" }); renderTray(); };

$("exprForm").onsubmit = (e) => {
  e.preventDefault();
  const v = $("exprInput").value.trim();
  if (doRoll(v)) $("exprInput").select();
};

let lastRollAt = 0;
function doRoll(expr) {
  const err = $("exprError");
  ensureAudio();
  let parsed;
  try {
    parsed = parseExpr(expr);
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
    return false;
  }
  err.hidden = true;
  if (!conn) { err.textContent = "Jeszcze się łączę, spróbuj za chwilę."; err.hidden = false; return false; }
  const now = Date.now();
  if (now - lastRollAt < 350) return false;
  lastRollAt = now;
  const roll = makeRoll(parsed, me.name, me.color);
  conn.send(roll).catch((e) => {
    console.error(e);
    err.textContent = "Nie udało się wysłać rzutu: " + e.message;
    err.hidden = false;
  });
  return true;
}

// ---------- imię i kolor ----------

const dlg = $("meDialog");
let pickedColor = me.color;

function renderColors() {
  const box = $("colors");
  box.replaceChildren();
  for (const c of COLORS) {
    const b = document.createElement("button");
    b.type = "button";
    b.style.setProperty("--c", c);
    b.className = c === pickedColor ? "on" : "";
    b.title = c;
    b.onclick = () => { pickedColor = c; renderColors(); };
    box.append(b);
  }
}

function renderMe() {
  $("meName").textContent = me.name || "?";
  $("meBtn").querySelector(".dot").style.setProperty("--c", me.color);
  renderTray();
}

function openMe() {
  pickedColor = me.color;
  $("meInput").value = me.name;
  renderColors();
  dlg.showModal();
}

dlg.addEventListener("cancel", (e) => { if (!me.name) e.preventDefault(); });
$("meForm").addEventListener("submit", () => {
  const name = $("meInput").value.trim().slice(0, 24);
  if (!name) return;
  me.name = name;
  me.color = pickedColor;
  localStorage.setItem("kosci.name", name);
  localStorage.setItem("kosci.color", pickedColor);
  renderMe();
  if (conn) conn.updateMe(name, pickedColor);
  else start();
});
$("meBtn").onclick = openMe;

$("copyLink").onclick = async () => {
  const btn = $("copyLink");
  try {
    await navigator.clipboard.writeText(location.href);
    btn.textContent = "Skopiowano!";
  } catch {
    prompt("Skopiuj link do pokoju:", location.href);
  }
  setTimeout(() => (btn.textContent = "Kopiuj link"), 1600);
};

let starting = false;
async function start() {
  if (starting) return;
  starting = true;
  conn = await connectRoom(room, me, { onRoll, onPeople, onStatus });
}

renderMe();
if (me.name) start();
else openMe();
