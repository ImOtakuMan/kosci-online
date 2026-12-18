// Okno pływające nad stołem: przeciąganie za pasek, zmiana rozmiaru za róg,
// minimalizacja do paska na dole ekranu i zamykanie. Nie blokuje gry pod spodem.

import { h, ico } from "./dom.js";
import { uiZoom } from "./scale.js";

const open = new Map(); // id → api
let z = 50;
const dock = () => {
  let d = document.getElementById("winDock");
  if (!d) { d = h("div", { id: "winDock", class: "win-dock" }); document.body.append(d); }
  return d;
};

// opts: { id, title, icon (nazwa z assets/stol/ikony), body (Node), width, height, onClose }
export function openWindow(opts) {
  if (open.has(opts.id)) {
    const w = open.get(opts.id);
    w.restore();
    w.front();
    return w;
  }
  const titleEl = h("span", { class: "win-title", text: opts.title });
  const minBtn = h("button", { type: "button", class: "win-btn", title: "Zminimalizuj" }, "–");
  const closeBtn = h("button", { type: "button", class: "win-btn", title: "Zamknij" }, "✕");
  const bar = h("div", { class: "win-bar" }, opts.icon ? ico(opts.icon, "win-ico") : null, titleEl, h("span", { class: "win-tools" }, minBtn, closeBtn));
  const body = h("div", { class: "win-body" }, opts.body);
  const el = h("section", { class: "win parchment", role: "dialog", "aria-label": opts.title }, bar, body);
  const n = open.size;
  const vw = innerWidth / uiZoom(), vh = innerHeight / uiZoom(); // piksele strony (scale.js)
  const W = Math.min(opts.width || 760, vw - 20);
  const H = Math.min(opts.height || 640, vh - 40);
  Object.assign(el.style, {
    width: W + "px",
    height: H + "px",
    left: Math.max(10, Math.min(vw - W - 10, (vw - W) / 2 + n * 28)) + "px",
    top: Math.max(10, 60 + n * 28) + "px",
  });
  document.body.append(el);

  const chip = h("button", { type: "button", class: "dock-chip", title: "Przywróć" });
  const api = {
    el, body,
    setTitle(t) { titleEl.textContent = t; chip.textContent = t; el.setAttribute("aria-label", t); },
    front() { el.style.zIndex = String(++z); },
    minimize() { el.hidden = true; chip.textContent = titleEl.textContent; dock().append(chip); },
    restore() { el.hidden = false; chip.remove(); api.front(); },
    close() {
      el.remove(); chip.remove(); open.delete(opts.id);
      if (opts.onClose) opts.onClose();
    },
    get minimized() { return el.hidden; },
  };
  chip.addEventListener("click", () => api.restore());
  minBtn.addEventListener("click", () => api.minimize());
  closeBtn.addEventListener("click", () => api.close());
  el.addEventListener("pointerdown", () => api.front());

  // przeciąganie za pasek tytułu
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    const ox = el.offsetLeft, oy = el.offsetTop;
    bar.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const z = uiZoom();
      el.style.left = Math.max(-el.offsetWidth + 80, Math.min(innerWidth / z - 80, ox + (ev.clientX - sx) / z)) + "px";
      el.style.top = Math.max(0, Math.min(innerHeight / z - 40, oy + (ev.clientY - sy) / z)) + "px";
    };
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  });

  api.setTitle(opts.title);
  api.front();
  open.set(opts.id, api);
  return api;
}

export function getWindow(id) {
  return open.get(id) || null;
}

export function closeAllWindows() {
  for (const w of [...open.values()]) w.close();
}
