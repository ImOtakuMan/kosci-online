// Okno pływające nad stołem: przeciąganie za pasek, zmiana rozmiaru za róg,
// minimalizacja do paska na dole ekranu i zamykanie. Nie blokuje gry pod spodem.

import { h, ico, toast, setHost } from "./dom.js";
import { uiZoom } from "./scale.js";

const open = new Map(); // id → api
let z = 50;
const dock = () => {
  let d = document.getElementById("winDock");
  if (!d) { d = h("div", { id: "winDock", class: "win-dock" }); document.body.append(d); }
  return d;
};

// opts: { id, title, icon (nazwa z assets/stol/ikony), body (Node), width, height, x, y (domyślnie środek z przesunięciem), onClose }
export function openWindow(opts) {
  if (open.has(opts.id)) {
    const w = open.get(opts.id);
    w.restore();
    w.front();
    return w;
  }
  const titleEl = h("span", { class: "win-title", text: opts.title });
  const minBtn = h("button", { type: "button", class: "win-btn", title: "Zminimalizuj" }, "–");
  const popBtn = h("button", { type: "button", class: "win-btn", title: "Wyciągnij do osobnego okna (np. na drugi monitor)" }, "↗");
  const closeBtn = h("button", { type: "button", class: "win-btn", title: "Zamknij" }, "✕");
  const bar = h("div", { class: "win-bar" }, opts.icon ? ico(opts.icon, "win-ico") : null, titleEl, h("span", { class: "win-tools" }, popBtn, minBtn, closeBtn));
  const body = h("div", { class: "win-body" }, opts.body);
  const el = h("section", { class: "win parchment", role: "dialog", "aria-label": opts.title }, bar, body);
  const n = open.size;
  const vw = innerWidth / uiZoom(), vh = innerHeight / uiZoom(); // piksele strony (scale.js)
  const W = Math.min(opts.width || 760, vw - 20);
  const H = Math.min(opts.height || 640, vh - 40);
  Object.assign(el.style, {
    width: W + "px",
    height: H + "px",
    left: Math.max(10, Math.min(vw - W - 10, opts.x ?? (vw - W) / 2 + n * 28)) + "px",
    top: Math.max(10, opts.y ?? 60 + n * 28) + "px",
  });
  document.body.append(el);

  const chip = h("button", { type: "button", class: "dock-chip", title: "Przywróć" });
  let ext = null; // osobne okno systemowe
  let place = null;
  const api = {
    el, body,
    setTitle(t) { titleEl.textContent = t; chip.textContent = t; if (ext) ext.document.title = t; el.setAttribute("aria-label", t); },
    get popped() { return !!ext; },
    front() { el.style.zIndex = String(++z); if (ext) ext.focus(); },
    popout() {
      if (ext) { api.dock(); return; }
      const k = uiZoom(), r = el.getBoundingClientRect();
      const w = window.open("", "kosci-" + opts.id, "popup,width=" + Math.round(r.width) + ",height=" + Math.round(r.height) + ",left=" + Math.round(screenX + r.left) + ",top=" + Math.round(screenY + r.top + 60));
      if (!w) { toast("Przeglądarka zablokowała nowe okno. Zezwól tej stronie na wyskakujące okienka.", "err"); return; }
      place = el.getAttribute("style");
      ext = w;
      dress(w, titleEl.textContent);
      el.hidden = false; chip.remove();
      el.classList.add("popped");
      w.document.body.append(el);
      popBtn.textContent = "↙"; popBtn.title = "Wróć na stronę stołu"; minBtn.hidden = true;
      // zamknięcie okna krzyżykiem systemowym oddaje zawartość stronie
      w.addEventListener("pagehide", () => { if (ext === w) api.dock(); });
      if (opts.onMove) opts.onMove();
    },
    dock() {
      if (!ext) return;
      const w = ext;
      ext = null;
      el.classList.remove("popped");
      if (place !== null) el.setAttribute("style", place);
      document.body.append(el);
      setHost(document);
      popBtn.textContent = "↗"; popBtn.title = "Wyciągnij do osobnego okna (np. na drugi monitor)"; minBtn.hidden = false;
      try { w.close(); } catch { /* już zamknięte */ }
      api.front();
      if (opts.onMove) opts.onMove();
    },
    minimize() { el.hidden = true; chip.textContent = titleEl.textContent; dock().append(chip); },
    restore() { el.hidden = false; chip.remove(); api.front(); },
    close() {
      if (ext) { const w = ext; ext = null; setHost(document); document.body.append(el); w.close(); }
      el.remove(); chip.remove(); open.delete(opts.id);
      api.unwatch();
      if (opts.onClose) opts.onClose();
    },
    get minimized() { return el.hidden; },
  };
  chip.addEventListener("click", () => api.restore());
  popBtn.addEventListener("click", () => api.popout());
  minBtn.addEventListener("click", () => api.minimize());
  closeBtn.addEventListener("click", () => api.close());
  el.addEventListener("pointerdown", () => api.front());

  // przeciąganie za pasek tytułu
  bar.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || ext) return;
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

  // zmiana rozmiaru strony (mniejsze okno przeglądarki, ustawienia): okno zostaje w zasięgu
  const keepIn = () => {
    if (ext) return;
    const vw = innerWidth / uiZoom(), vh = innerHeight / uiZoom(), w = Math.min(el.offsetWidth || parseFloat(el.style.width), vw - 20);
    if (el.offsetWidth > vw - 20) el.style.width = w + "px";
    if (el.offsetHeight > vh - 20) el.style.height = vh - 20 + "px";
    el.style.left = Math.max(10, Math.min(vw - w - 10, parseFloat(el.style.left) || 0)) + "px";
    el.style.top = Math.max(0, Math.min(vh - (el.offsetHeight || 60) - 10, parseFloat(el.style.top) || 0)) + "px";
  };
  addEventListener("uizoom", keepIn);
  api.unwatch = () => removeEventListener("uizoom", keepIn);

  api.setTitle(opts.title);
  api.front();
  open.set(opts.id, api);
  return api;
}

// Przygotowuje puste okno systemowe: style, czcionki i rozmiar interfejsu jak na stronie.
function dress(w, title) {
  const d = w.document;
  d.title = title;
  d.documentElement.lang = "pl";
  const base = d.createElement("base");
  base.href = document.baseURI;
  d.head.append(base);
  document.querySelectorAll('link[rel="stylesheet"], link[rel="icon"], style').forEach((n) => { const c = d.importNode(n, true); if (c.href) c.href = n.href; d.head.append(c); });
  d.body.className = "popout";
  const t = d.createElement("div");
  t.id = "toast"; t.className = "toast";
  d.body.append(t);
  const size = () => {
    if (w.closed) { removeEventListener("uizoom", size); return; }
    const k = uiZoom(), root = d.documentElement;
    root.style.zoom = k === 1 ? "" : String(k);
    root.style.setProperty("--vh", w.innerHeight / k / 100 + "px");
    root.style.setProperty("--vw", w.innerWidth / k / 100 + "px");
  };
  size();
  w.addEventListener("resize", size);
  addEventListener("uizoom", size);
  d.addEventListener("pointerdown", () => setHost(d), true);
}
// Odświeżenie albo zamknięcie strony stołu zamyka też jej wyciągnięte okna.
addEventListener("pagehide", () => { for (const w of [...open.values()]) if (w.popped) w.close(); });

export function getWindow(id) {
  return open.get(id) || null;
}

export function closeAllWindows() {
  for (const w of [...open.values()]) w.close();
}
