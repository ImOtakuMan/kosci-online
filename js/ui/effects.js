// Efekty Szczęścia i Pecha nad stołem. To czysta oprawa: działa po zatrzymaniu się kości,
// nie dotyka symulacji ani wyniku. Siłę efektów, trzęsienie i dźwięk ustawia gracz (sound.js).

import { h } from "./dom.js";
import { getSettings, luckySound, unluckySound } from "../sound.js";

let running = null;

// frame: .table-frame, canvas: stół, center: {x, y, r} w pikselach CSS canvasa (Table.diceCenter()).
export function playLuck(kind, frame, canvas, center) {
  const s = getSettings();
  if (kind === "lucky") luckySound(); else unluckySound();
  const I = s.intensity;
  if (I <= 0.01 || s.calm) return;
  if (running) running.stop();

  const timers = [];
  const els = [];
  const cleanup = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const cx = center ? center.x : canvas.clientWidth / 2;
  const cy = center ? center.y : canvas.clientHeight / 2;

  // przybliżenie na kości (sam canvas, ramka stołu przycina)
  const zoom = 1 + (kind === "lucky" ? 0.07 : 0.1) * I;
  canvas.style.transformOrigin = cx + "px " + cy + "px";
  canvas.style.transition = "transform " + (kind === "lucky" ? 600 : 220) + "ms cubic-bezier(.2,.7,.2,1)";
  canvas.style.transform = "scale(" + zoom + ")";
  later(() => {
    canvas.style.transition = "transform 700ms ease-in-out";
    canvas.style.transform = "";
  }, kind === "lucky" ? 1700 : 1300);
  cleanup.push(() => { canvas.style.transform = ""; canvas.style.transition = ""; });

  // poświata wokół kości (nad canvasem, w miejscu kości)
  const r = center ? center.r * 3.2 * zoom : 120;
  const aura = h("div", { class: "fx-aura " + kind, style: `left:${cx}px;top:${cy}px;width:${r * 2}px;height:${r * 2}px;--i:${I}` });
  frame.append(aura);
  els.push(aura);

  // krawędź stołu: złota (Szczęście)
  frame.style.setProperty("--fx-i", String(I));
  frame.classList.add("fx-" + kind);
  cleanup.push(() => frame.classList.remove("fx-" + kind, "fx-shake"));

  // napis
  const word = h("div", { class: "fx-word " + kind, text: kind === "lucky" ? "Szczęście!" : "Pech!" });
  frame.append(word);
  els.push(word);

  if (kind === "lucky") {
    els.push(particles(frame, cx, cy, Math.round(26 + 44 * I)));
  } else {
    // trzęsienie (można wyłączyć) i przyciemnienie krawędzi ekranu
    if (s.shake) {
      frame.style.setProperty("--shake", (4 + 8 * I).toFixed(1) + "px");
      frame.classList.add("fx-shake");
    }
    const vig = h("div", { class: "fx-vignette", style: "--i:" + I });
    document.body.append(vig);
    els.push(vig);
  }

  const stop = () => {
    timers.forEach(clearTimeout);
    els.forEach((e) => e.remove());
    cleanup.forEach((f) => f());
    if (running && running.stop === stop) running = null;
  };
  later(stop, 3200);
  running = { stop };
}

// Złote drobinki unoszące się znad kości. Prosty canvas, ~2,5 s, bez bibliotek.
function particles(frame, cx, cy, count) {
  const w = frame.clientWidth, hh = frame.clientHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = h("canvas", { class: "fx-particles", width: String(Math.round(w * dpr)), height: String(Math.round(hh * dpr)) });
  frame.append(c);
  const g = c.getContext("2d");
  g.scale(dpr, dpr);
  const parts = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    return { x: cx + Math.cos(a) * 12, y: cy + Math.sin(a) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 1.2 + Math.random() * 1.3, age: 0, size: 1 + Math.random() * 2.4, tw: Math.random() * 6 };
  });
  let last = performance.now();
  const step = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.clearRect(0, 0, w, hh);
    let alive = 0;
    for (const p of parts) {
      p.age += dt;
      if (p.age >= p.life) continue;
      alive++;
      p.vx *= 0.97; p.vy = p.vy * 0.97 - 18 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.age / p.life;
      const tw = 0.6 + 0.4 * Math.sin(p.age * 9 + p.tw);
      g.globalAlpha = k * tw;
      g.fillStyle = "#ffe08a";
      g.shadowColor = "#ffb300";
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (0.6 + 0.4 * k), 0, Math.PI * 2);
      g.fill();
    }
    if (alive && c.isConnected) requestAnimationFrame(step);
    else c.remove();
  };
  requestAnimationFrame(step);
  return c;
}
