// Drobne narzędzia do budowania DOM. Tekst zawsze przez textContent (dane od innych graczy są niezaufane).
import { uiZoom } from "./scale.js";

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Okno, w którym gracz ostatnio klikał: strona albo okno wyciągnięte poza przeglądarkę (window.js).
// Dialogi i komunikaty pokazują się tam, a nie na stronie schowanej pod spodem.
let host = document;
export const setHost = (doc) => { host = doc || document; };
export const hostDoc = () => (host.defaultView && !host.defaultView.closed ? host : (host = document));
document.addEventListener("pointerdown", () => { host = document; }, true);

export const $ = (id) => document.getElementById(id);

let toastTimer = 0;
export function toast(text, kind = "") {
  const el = hostDoc().getElementById("toast") || $("toast");
  el.textContent = text;
  el.className = "toast show " + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.className = "toast " + kind), 3200);
}

export function crownSVG() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 16");
  s.setAttribute("class", "crown");
  s.setAttribute("aria-label", "Mistrz Gry");
  s.innerHTML = '<path d="M2 14 L1 3 L7 8 L12 1 L17 8 L23 3 L22 14 Z" /><rect x="2" y="13" width="20" height="2.5" rx="1" />';
  return s;
}

// Menu przy elemencie (np. portrecie): items = [{ label, onclick, danger }]
// Ikona z assets/stol/ikony: malowane (kolorowe) jako obrazek, ryciny jako maska w kolorze tekstu.
const PAINTED = new Set(["list", "ustawienia", "kosc", "ksiega", "pioro", "korona", "zwoj", "klepsydra"]);
export function ico(name, cls = "") {
  return h("span", { class: "ui-ico" + (PAINTED.has(name) ? " painted" : "") + (cls ? " " + cls : ""), style: "--ico:url('assets/stol/ikony/" + name + ".png')", "aria-hidden": "true" });
}

export function popMenu(anchor, items) {
  closeMenu();
  const menu = h("div", { class: "pop-menu", role: "menu" },
    items.map((it) => h("button", {
      type: "button",
      role: "menuitem",
      class: it.danger ? "danger" : "",
      onclick: () => { closeMenu(); it.onclick(); },
    }, it.icon ? ico(it.icon) : null, it.label)));
  const doc = anchor.ownerDocument, view = doc.defaultView;
  doc.body.append(menu);
  openMenu = menu;
  const r = pageRect(anchor);
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  const vw = view.innerWidth / uiZoom(), vh = view.innerHeight / uiZoom();
  menu.style.left = Math.min(vw - mw - 8, Math.max(8, r.left + r.width / 2 - mw / 2)) + "px";
  menu.style.top = (r.bottom + mh + 8 < vh ? r.bottom + 6 : r.top - mh - 6) + "px";
  setTimeout(() => view.addEventListener("pointerdown", outside, { once: true }), 0);
  function outside(e) { if (!menu.contains(e.target)) closeMenu(); else view.addEventListener("pointerdown", outside, { once: true }); }
}

let openMenu = null;
export function closeMenu() {
  if (openMenu) { openMenu.remove(); openMenu = null; }
  document.querySelectorAll(".pop-menu").forEach((m) => m.remove());
}

export function confirmBox(text, okLabel = "Tak") {
  return new Promise((resolve) => {
    const dlg = h("dialog", { class: "parchment-dialog" },
      h("p", { text }),
      h("div", { class: "row end" },
        h("button", { type: "button", class: "btn", onclick: () => { dlg.close(); resolve(false); } }, "Anuluj"),
        h("button", { type: "button", class: "btn primary", onclick: () => { dlg.close(); resolve(true); } }, okLabel)));
    dlg.addEventListener("close", () => { dlg.remove(); resolve(false); });
    hostDoc().body.append(dlg);
    dlg.showModal();
  });
}

// Prostokąt elementu w pikselach strony (po uwzględnieniu rozmiaru interfejsu, patrz scale.js).
export function pageRect(el) {
  const r = el.getBoundingClientRect(), z = uiZoom();
  return { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z };
}
