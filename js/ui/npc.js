// Postacie niezależne: biblioteka z folderami i karty w osobnych oknach (kilka naraz, np. w walce).
// act (z app.js): { fb, atTable(), canShow(), test(imię, test, tryb), damage(imię, { label, base }, tryb),
//                   show({ id, img, name }), place(id) }

import { h, ico, toast, confirmBox, popMenu, hostDoc } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { uiZoom } from "./scale.js";
import { libraryView, pickFolder, askName } from "./library.js";
import { NpcLibrary, blankNpc, normalizeNpc, npcWounds, npcDamage, npcChars, AP, NAME_MAX } from "../npc.js";
import { PAWNS } from "../map/catalog.js";
import { readPicture, safeImage } from "../pictures.js";

const err = (e) => toast(e && e.message ? e.message : "Nie udało się.", "err");
const ready = (a) => (PAWNS.some((p) => p.id === a) ? "assets/obrazki/" + a + ".jpg" : null);
export const npcImage = (c) => safeImage(c.th) || ready(c.a) || "assets/obrazki/chlop.jpg";
const LS = "kosci.npcTajne";
const secret = { get on() { return localStorage.getItem(LS) === "1"; }, set on(v) { localStorage.setItem(LS, v ? "1" : "0"); } };

const W = 440, H = 640, GAP = 10;
// Pierwsze wolne miejsce obok otwartych kart, od prawej; gdy brak, zwykła kaskada okien.
function freeSpot() {
  const vw = innerWidth / uiZoom(), vh = innerHeight / uiZoom();
  const taken = [...document.querySelectorAll(".npc-win:not([hidden]):not(.popped)")].map((e) => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }));
  for (let y = 56; y + Math.min(H, vh - 70) <= vh; y += H + GAP) {
    for (let x = vw - W - GAP; x >= 0; x -= W + GAP) if (!taken.some((t) => x < t.x + t.w && x + W > t.x && y < t.y + t.h && y + H > t.y)) return { x, y };
  }
  return {};
}

// ---------- karta ----------

export function openNpc(act, id, { edit = false } = {}) {
  const wid = "npc-" + id;
  if (getWindow(wid)) { getWindow(wid).restore(); return; }
  const lib = new NpcLibrary(act.fb);
  const root = h("div", { class: "npc" + (edit ? " edit" : "") });
  root.append(h("p", { class: "muted", text: "Wczytuję kartę…" }));
  let c = null, built = false, pending = {}, timer = 0;
  const fields = []; // [element, odczyt z karty]

  const flush = () => {
    clearTimeout(timer);
    if (!Object.keys(pending).length || !c) return;
    const p = pending; pending = {};
    lib.save(id, p, c).catch((e) => toast("Nie zapisano karty: " + e.message, "err"));
  };
  // Zmiana karty: od razu na ekranie, po chwili w bazie. key to pole karty albo „gałąź/pole”.
  function set(key, v) {
    const [a, b] = key.split("/");
    if (b === undefined) c[a] = v; else c[a] = { ...c[a], [b]: v };
    if (b !== undefined && a in pending) pending[a] = c[a]; else pending[key] = v;
    clearTimeout(timer); timer = setTimeout(flush, 400);
    refresh();
  }
  const setList = (name) => set(name, [...c[name]]); // pusta tablica znika z bazy sama

  // ---------- pola ----------
  // play: pole, które zmienia się też w trakcie gry (Żywotność, stany, notatki)
  const isEdit = () => root.classList.contains("edit");
  function text(key, { ph = "", cls = "", area = false, play = false, max = 60 } = {}) {
    const el = h(area ? "textarea" : "input", { type: area ? null : "text", rows: area ? "1" : null, class: cls, placeholder: ph, maxlength: String(area ? 4000 : max), autocomplete: "off", spellcheck: "false", "data-play": play ? "1" : null, oninput: () => set(key, el.value) });
    fields.push([el, () => c[key] ?? ""]);
    return el;
  }
  function number(key, { play = false, ph = null, min = 0, max = 999, label = "" } = {}) {
    const [a, b] = key.split("/");
    const el = h("input", { type: "text", inputmode: "numeric", class: "num", "aria-label": label || null, autocomplete: "off", "data-play": play ? "1" : null, onfocus: () => { if (!el.readOnly) el.select(); },
      oninput: () => { const t = el.value.replace(/[^0-9]/g, ""); if (t !== el.value) el.value = t; set(key, t === "" ? null : Math.max(min, Math.min(max, Number(t)))); } });
    fields.push([el, () => (b === undefined ? c[a] : c[a][b]) ?? "", ph]);
    return el;
  }

  // ---------- rzuty ----------
  const mode = () => (secret.on ? "private" : "public");
  const atTable = () => { if (act.atTable()) return true; toast("Rzuca się przy stole, w kampanii, którą prowadzisz."); return false; };
  const test = (label, value) => { if (!atTable()) return; if (!(value > 0)) { toast("Najpierw wpisz wartość na karcie."); return; } act.test(c.n, { key: "npc", label, value }, mode()); };
  const attack = (row) => {
    if (!atTable()) return;
    const base = npcDamage(c, row.d);
    if (base === null) { toast("Wpisz obrażenia broni, np. +7 albo +BS+4."); return; }
    act.damage(c.n, { label: row.n || "Broń", base }, mode());
  };

  // ---------- budowa ----------
  const img = h("img", { alt: "", draggable: "false" });
  const sk = h("div", { class: "npc-rows" }), wp = h("div", { class: "npc-rows" });
  const max = h("output"), bar = h("i");
  const tajne = h("button", { type: "button", class: "btn small", onclick: () => { secret.on = !secret.on; document.dispatchEvent(new CustomEvent("npc-tajne")); } });
  const editBtn = h("button", { type: "button", class: "btn small", onclick: () => setEdit(!isEdit()) });
  const showSecret = () => { tajne.textContent = secret.on ? "Rzuty: ukryte" : "Rzuty: jawne"; tajne.title = secret.on ? "Rzuty z kart BN widzisz tylko Ty. Kliknij, aby były jawne." : "Rzuty z kart BN widzą wszyscy. Kliknij, aby je ukryć."; tajne.classList.toggle("on", secret.on); };
  document.addEventListener("npc-tajne", showSecret);

  function heal(d) { const w = npcWounds(c); set("w/cur", Math.max(0, Math.min(Math.max(w.max, w.cur), w.cur + d))); fill(); }
  const sec = (title, el, key) => h("section", { class: "npc-sec", "data-key": key || null }, h("h4", { text: title }), el);

  function build() {
    built = true;
    const rowsBtn = (name, blank) => h("button", { type: "button", class: "btn small npc-add", onclick: () => { c[name] = [...c[name], blank]; setList(name); renderRows(); const r = root.querySelectorAll("." + name + " input:first-of-type"); if (r.length) r[r.length - 1].focus(); } }, "+ Dodaj");
    root.replaceChildren(
      h("div", { class: "npc-tools" }, editBtn, tajne, h("span", { class: "spacer" }), h("button", { type: "button", class: "btn small", onclick: menu, title: "Portret, mapa, kopie" }, "Więcej ⋯")),
      h("header", { class: "npc-head" },
        h("button", { type: "button", class: "npc-face", title: "Portret", onclick: (e) => (isEdit() ? pickPortrait() : showMenu(e.currentTarget)) }, img),
        h("div", { class: "npc-id" }, text("n", { cls: "npc-name", ph: "Imię albo nazwa", max: NAME_MAX }),
          h("div", { class: "npc-two" }, text("race", { ph: "Rasa / gatunek" }), text("role", { ph: "Profesja / rola" })),
          h("div", { class: "npc-hp" }, h("span", { text: "Żywotność" }),
            h("button", { type: "button", class: "npc-pm", title: "Rana", "aria-label": "Odejmij 1 Żywotność", onclick: () => heal(-1) }, "−"),
            number("w/cur", { play: true, label: "Obecna Żywotność" }), h("span", { text: "/" }), max,
            h("button", { type: "button", class: "npc-pm", title: "Leczenie", "aria-label": "Dodaj 1 Żywotność", onclick: () => heal(1) }, "+"),
            h("span", { class: "npc-bar" }, bar)))),
      h("table", { class: "npc-ch" },
        h("thead", {}, h("tr", {}, h("th", { title: "Szybkość", text: "Sz" }), ...npcChars.map(([k, n]) => h("th", {}, h("button", { type: "button", title: n + ": rzuć test", onclick: () => test(n + " (" + k + ")", Number(c.ch[k]) || 0) }, k))), h("th", { title: "Żywotność; puste pole liczy ją z cech", text: "Żyw" }))),
        h("tbody", {}, h("tr", {}, h("td", {}, number("sz", { max: 20, label: "Szybkość" })), ...npcChars.map(([k, n]) => h("td", {}, number("ch/" + k, { label: n }))), h("td", {}, number("w/max", { ph: () => npcWounds(c).calc || "", label: "Żywotność" }))))),
      sec("Stany", text("cond", { ph: "np. Krwawiący 2, Powalony", play: true, max: 200 })),
      sec("Broń", h("div", { class: "wp" }, wp, rowsBtn("wp", { n: "", d: "", q: "" })), "wp"),
      sec("Umiejętności", h("div", { class: "sk" }, sk, rowsBtn("sk", { n: "", v: null })), "sk"),
      sec("Punkty Pancerza", h("div", { class: "npc-ap" }, ...AP.map(([k, n]) => h("label", {}, h("span", { text: n }), number("ap/" + k, { max: 20 })))), "ap"),
      sec("Cechy Stworzeń", text("traits", { area: true, ph: "np. Broń +7, Nocna wizja, Strach 1, Pancerz 2" }), "traits"),
      sec("Talenty", text("talents", { area: true, ph: "np. Cios poniżej pasa, Twardziel" }), "talents"),
      sec("Ekwipunek", text("gear", { area: true, ph: "np. topór, skórzana kurta, 12 pensów" }), "gear"),
      sec("Czary i modlitwy", text("spells", { area: true, ph: "nazwa, PC, zasięg, efekt" }), "spells"),
      sec("Notatki", text("notes", { area: true, play: true, ph: "Czego chce, co wie, jak mówi" })));
    showSecret();
  }

  function renderRows() {
    const cell = (name, i, k, ph, cls = "", num = false) => {
      const el = h("input", { type: "text", class: cls, placeholder: ph, "aria-label": ph, autocomplete: "off", spellcheck: "false", value: String(c[name][i][k] ?? ""), inputmode: num ? "numeric" : null,
        oninput: () => { let v = el.value; if (num) { v = v.replace(/[^0-9]/g, ""); if (v !== el.value) el.value = v; v = v === "" ? null : Math.min(999, Number(v)); } c[name][i] = { ...c[name][i], [k]: v }; setList(name); } });
      el.readOnly = !isEdit();
      return el;
    };
    const del = (name, i) => h("button", { type: "button", class: "npc-del", title: "Usuń", "aria-label": "Usuń wiersz", onclick: () => { c[name] = c[name].filter((_, j) => j !== i); setList(name); renderRows(); } }, "✕");
    sk.replaceChildren(...c.sk.map((r, i) => h("div", { class: "npc-row" }, cell("sk", i, "n", "Umiejętność"), cell("sk", i, "v", "Wartość", "num", true),
      h("button", { type: "button", class: "npc-roll", title: "Rzuć test", "aria-label": "Rzuć test: " + (r.n || ""), onclick: () => test(c.sk[i].n || "Umiejętność", Number(c.sk[i].v) || 0) }, ico("kosc")), del("sk", i))));
    wp.replaceChildren(...c.wp.map((r, i) => h("div", { class: "npc-row w" }, cell("wp", i, "n", "Broń"), cell("wp", i, "d", "Obr.", "dmg"), cell("wp", i, "q", "Cechy, zasięg"),
      h("button", { type: "button", class: "npc-roll", title: "Obrażenia: k10 + broń", "aria-label": "Rzuć obrażenia: " + (r.n || ""), onclick: () => attack(c.wp[i]) }, ico("miecze")), del("wp", i))));
    refresh();
  }

  // Wartości w polach; pola z kursorem nie ruszamy.
  function fill() {
    const act2 = root.ownerDocument.activeElement;
    for (const [el, get, ph] of fields) {
      const v = String(get());
      if (el.value !== v && (el !== act2 || el.readOnly)) el.value = v;
      if (ph) el.placeholder = String(ph());
    }
    refresh();
  }
  function refresh() {
    if (!built) return;
    const w = npcWounds(c);
    max.textContent = String(w.max);
    const cur = root.querySelector(".npc-hp input");
    cur.placeholder = String(w.max);
    bar.style.width = (w.max ? Math.min(100, (w.cur / w.max) * 100) : 0) + "%";
    root.classList.toggle("down", w.max > 0 && w.cur <= 0);
    const src = npcImage(c);
    if (img.getAttribute("src") !== src) img.src = src;
    win.setTitle(c.n || "Postać niezależna");
    // poza edycją puste działy znikają
    const full = { wp: c.wp.length, sk: c.sk.length, ap: Object.values(c.ap).some((v) => v > 0) };
    root.querySelectorAll(".npc-sec[data-key]").forEach((s) => { const k = s.dataset.key; s.classList.toggle("blank", !(k in full ? full[k] : String(c[k] || "").trim())); });
  }
  function setEdit(on) {
    root.classList.toggle("edit", on);
    editBtn.textContent = on ? "Gotowe" : "Edytuj";
    editBtn.classList.toggle("primary", on);
    root.querySelectorAll("input, textarea").forEach((el) => { el.readOnly = !on && !el.dataset.play; });
    if (!on) flush();
  }

  // ---------- portret i menu ----------
  const portraitFor = async () => safeImage(c.pic ? await lib.picture(c.pic) : null) || npcImage(c);
  const show = async (named) => { try { await act.show({ id: "n_" + id, img: await portraitFor(), name: named ? c.n : null }); } catch (e) { err(e); } };
  const showItems = () => (act.canShow() ? [{ label: "Pokaż portret graczom", onclick: () => show(true) }, { label: "Pokaż portret bez imienia", onclick: () => show(false) }] : []);
  function showMenu(el) { const items = showItems(); if (items.length) popMenu(el, items); else toast("Portret pokażesz graczom w kampanii, którą prowadzisz."); }
  function menu(e) {
    popMenu(e.currentTarget, [...showItems(), { label: "Postaw na mapie", onclick: () => { flush(); act.place(id); } }, { label: "Zmień portret…", onclick: pickPortrait },
      { label: "Zrób kopie…", onclick: () => { flush(); askCopies(act, lib, id, c.n); } },
      { label: "Usuń kartę", danger: true, onclick: () => removeNpc(lib, id, c.n) }]);
  }
  function pickPortrait() {
    const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async () => { const f = file.files[0]; if (!f) return; dlg.close(); try { flush(); await lib.setPicture(id, c, await readPicture(f)); } catch (e) { err(e); } } });
    const dlg = h("dialog", { class: "parchment-dialog npc-portraits" }, h("h2", { text: "Portret" }), file,
      h("button", { type: "button", class: "btn", onclick: () => file.click() }, "Własny obrazek z pliku…"),
      h("div", { class: "npc-faces" }, ...PAWNS.map((p) => h("button", { type: "button", class: !c.th && c.a === p.id ? "on" : "", title: p.name, onclick: () => { dlg.close(); set("pic", null); set("th", null); set("a", p.id); } }, h("img", { src: ready(p.id), alt: p.name, loading: "lazy" }), h("span", { text: p.name })))),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj")));
    dlg.addEventListener("close", () => dlg.remove());
    hostDoc().body.append(dlg); dlg.showModal();
  }

  const win = openWindow({ id: wid, title: "Postać niezależna", icon: "pion", body: root, width: W, height: H, ...freeSpot(), onClose: () => { flush(); off(); document.removeEventListener("npc-tajne", showSecret); } });
  win.el.classList.add("npc-win");
  const off = lib.onCard(id, (d) => {
    if (!d) { pending = {}; clearTimeout(timer); if (c) win.close(); else root.replaceChildren(h("p", { class: "muted", text: "Tej karty już nie ma." })); return; }
    const next = normalizeNpc(d);
    // zmiany czekające na zapis są ważniejsze niż stan z bazy
    for (const [k, v] of Object.entries(pending)) { const [a, b] = k.split("/"); if (b === undefined) next[a] = v ?? (a === "sk" || a === "wp" ? [] : v); else next[a] = { ...next[a], [b]: v }; }
    const rows = !c || JSON.stringify([c.sk, c.wp]) !== JSON.stringify([next.sk, next.wp]);
    c = next;
    if (!built) build();
    if (rows) renderRows();
    fill();
    if (!editBtn.textContent) setEdit(edit);
  });
}

// ---------- wspólne czynności ----------

function askCopies(act, lib, id, name) {
  const input = h("input", { type: "number", min: "1", max: "12", value: "3" });
  const dlg = h("dialog", { class: "parchment-dialog map-form" }, h("h2", { text: "Kopie: " + name }), h("p", { class: "muted", text: "Każda kopia dostaje numer i własną, pełną Żywotność." }),
    h("form", { onsubmit: async (e) => { e.preventDefault(); const n = Math.max(1, Math.min(12, Math.round(Number(input.value)) || 1)); dlg.close(); try { const idx = (await act.fb.db.get(lib.ref("npcIndex"))).val() || {}; await lib.copy(id, n, idx); toast("Gotowe kopie: " + n + "."); } catch (x) { err(x); } } },
      h("label", {}, h("span", { text: "Ile kopii (1–12)" }), input),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"), h("button", { type: "submit", class: "btn primary" }, "Zrób kopie"))));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg); dlg.showModal(); input.select();
}
async function removeNpc(lib, id, name) {
  if (!(await confirmBox("Usunąć kartę „" + name + "”? Tego nie da się cofnąć.", "Usuń kartę"))) return;
  try { await lib.remove(id, (await lib.fb.db.get(lib.ref("npcIndex"))).val() || {}); } catch (e) { err(e); }
}

// ---------- biblioteka ----------

export function openNpcLibrary(act) {
  if (getWindow("npcs")) { getWindow("npcs").restore(); return; }
  const lib = new NpcLibrary(act.fb), shelf = h("div", { class: "map-lib" });
  let index = {}, folders = {}, loaded = false;
  const create = (folder) => askName("Nowa postać niezależna", "", "Utwórz", async (n) => { try { openNpc(act, await lib.create(blankNpc(n), folder), { edit: true }); } catch (e) { err(e); } }, NAME_MAX);
  function render() {
    if (!loaded) { shelf.replaceChildren(h("p", { class: "map-lib-empty", text: "Wczytuję…" })); return; }
    libraryView(shelf, {
      kind: "npc", index, folders, lib, err, create,
      name: (id) => index[id].n || "Bez nazwy",
      card: (id) => { const i = index[id]; return { img: npcImage(i), sub: [i.role, "Żyw. " + (i.wc ?? 0) + "/" + (i.wm ?? 0)].filter(Boolean).join(" · "), on: !!getWindow("npc-" + id), tip: "Otwórz kartę. Przeciągnij na folder, aby ją przenieść." }; },
      open: (id) => openNpc(act, id),
      menu: (id) => [{ label: "Otwórz", onclick: () => openNpc(act, id) }, { label: "Edytuj", onclick: () => { if (getWindow("npc-" + id)) getWindow("npc-" + id).close(); openNpc(act, id, { edit: true }); } }, { label: "Postaw na mapie", onclick: () => act.place(id) },
        { label: "Zrób kopie…", onclick: () => askCopies(act, lib, id, index[id].n) }, { label: "Przenieś do folderu…", onclick: () => pickFolder({ id, name: index[id].n, index, folders, lib, err }) },
        { label: "Usuń kartę", danger: true, onclick: () => removeNpc(lib, id, index[id].n) }],
      folderMenu: (fid, ids) => (ids.length ? [{ label: "Otwórz wszystkie karty", onclick: () => { ids.slice(0, 8).forEach((id) => openNpc(act, id)); if (ids.length > 8) toast("Otwarto pierwsze 8 kart."); } }] : []),
      words: { add: "Nowa karta", short: "+ Karta", find: "Szukaj postaci…", none: "Nie ma postaci o takiej nazwie.", drop: "Pusto. Przeciągnij tu kartę albo utwórz nową.", kept: "Karty zostaną i trafią do „Bez folderu”.",
        empty: "Tu przygotujesz postacie niezależne i potwory przed sesją. Utwórz pierwszą kartę albo folder, na przykład na przygodę lub walkę." },
    });
  }
  const offs = [lib.onIndex((i) => { index = i; loaded = true; render(); }), lib.onFolders((f) => { folders = f; render(); })];
  const win = openWindow({ id: "npcs", title: "Postacie niezależne", icon: "pion", body: shelf, width: 820, height: 620, onClose: () => offs.forEach((f) => f()) });
  win.el.classList.add("map-win");
  render();
}
