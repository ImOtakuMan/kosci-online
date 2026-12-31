// Stany postaci (WFRP 4 ed.) i rany krytyczne, widoczne jako ikonki przy portrecie.
// Dane: lobbies/{kod}/status/{uid} = { c: { klucz: liczba }, crit: { id: { name, loc, note, ts } } }.
// Zmieniać może Mistrz Gry (każdemu) i gracz (sobie). Widzą wszyscy w kampanii.

import { h, hostDoc, ico, toast } from "./dom.js";
import { HIT_LOCATIONS } from "../systems/wfrp4.js";

// [klucz, nazwa, czy się kumuluje, krótki opis, kolor zapasowej ikonki]
export const CONDITIONS = [
  ["ablaze", "Podpalenie", true, "Na koniec rundy 1k10 obrażeń (+1 za każdy kolejny poziom), ignoruje PZ. Test Atletyki zbija.", "#d9661f"],
  ["bleeding", "Krwawienie", true, "Na koniec rundy traci 1 Żyw. za poziom. Przy 0 Żyw. grozi śmierć z wykrwawienia.", "#a51d1d"],
  ["blinded", "Oślepienie", true, "−10 do testów wymagających wzroku za poziom; przeciwnicy +10 do trafienia.", "#2b2b2b"],
  ["broken", "Panika", true, "Ucieka lub kryje się; −10 do testów poza ucieczką za poziom.", "#d8c260"],
  ["deafened", "Ogłuszenie", true, "−10 do testów wymagających słuchu za poziom; ataki z flanki i od tyłu +10.", "#7c7c7c"],
  ["entangled", "Pochwycenie", true, "Nie może się ruszać; −10 do testów ruchu za poziom. Test przeciwstawny Siły, by się wyrwać.", "#7a5230"],
  ["fatigued", "Zmęczenie", true, "−10 do wszystkich testów za poziom.", "#4f6b8f"],
  ["poisoned", "Zatrucie", true, "Na koniec rundy traci 1 Żyw. za poziom; −10 do testów za poziom.", "#5e9a2e"],
  ["prone", "Powalenie", false, "Leży: ruch tylko czołganie się, przeciwnicy +20 do trafienia w walce wręcz.", "#6d7a3a"],
  ["stunned", "Oszołomienie", true, "Brak akcji, ruch o połowę; −10 do testów za poziom. Przeciwnicy +1 PS.", "#7b4fa8"],
  ["surprised", "Zaskoczenie", false, "Brak akcji i ruchu w tej rundzie; przeciwnicy +20 do trafienia.", "#ece6d6"],
  ["unconscious", "Utrata przytomności", false, "Nieprzytomny: można go dobić jednym ciosem.", "#1f2a4a"],
];
const COND = Object.fromEntries(CONDITIONS.map((c) => [c[0], c]));
const iconSrc = (k) => "assets/stol/stany/" + k + ".png";

// Ikonka stanu: obraz z assets/stol/stany/, a gdy go brak, kolorowe kółko z pierwszą literą.
export function conditionIcon(k, n) {
  const c = COND[k];
  const el = h("span", { class: "cond-ico", title: c ? c[1] + (n > 1 ? " ×" + n : "") + " — " + c[3] : k, style: "--c:" + (c ? c[4] : "#777") });
  const img = h("img", { src: iconSrc(k), alt: "", draggable: "false" });
  img.addEventListener("error", () => { img.remove(); el.classList.add("plain"); el.prepend(h("i", { text: c ? c[1][0] : "?" })); });
  el.append(img);
  if (n > 1) el.append(h("b", { text: String(n) }));
  return el;
}

export class StatusStore extends EventTarget {
  constructor(fb, session) {
    super();
    this.fb = fb;
    this.session = session;
    this.data = {};
    this.unsub = null;
  }
  start() {
    this.unsub = this.fb.db.onValue(this.session.ref("status"), (s) => {
      this.data = s.val() || {};
      this.dispatchEvent(new Event("change"));
    }, () => {});
  }
  stop() { if (this.unsub) this.unsub(); this.unsub = null; }
  of(uid) {
    const s = this.data[uid] || {};
    return { c: s.c || {}, crit: s.crit || {} };
  }
  canEdit(uid) { return this.session.isGM || uid === this.session.uid; }
  setCondition(uid, k, n) {
    const v = Math.max(0, Math.min(COND[k] && !COND[k][2] ? 1 : 20, n | 0));
    return this.fb.db.set(this.session.ref("status/" + uid + "/c/" + k), v || null);
  }
  addCrit(uid, crit) {
    const ref = this.fb.db.push(this.session.ref("status/" + uid + "/crit"));
    const doc = { name: String(crit.name).slice(0, 60), ts: this.fb.TS() };
    if (crit.loc) doc.loc = String(crit.loc).slice(0, 24);
    if (crit.note) doc.note = String(crit.note).slice(0, 200);
    return this.fb.db.set(ref, doc);
  }
  removeCrit(uid, id) { return this.fb.db.remove(this.session.ref("status/" + uid + "/crit/" + id)); }
  clearAll(uid) { return this.fb.db.set(this.session.ref("status/" + uid + "/c"), null); }
}

// Pasek ikonek pod portretem (karta gracza przy stole).
export function statusStrip(store, uid, onOpen) {
  const { c, crit } = store.of(uid);
  const keys = CONDITIONS.map(([k]) => k).filter((k) => c[k] > 0);
  const crits = Object.keys(crit).length;
  if (!keys.length && !crits) return null;
  const strip = h("div", { class: "status-strip" }, ...keys.map((k) => conditionIcon(k, c[k])));
  if (crits) strip.append(h("span", { class: "crit-ico", title: "Rany krytyczne: " + Object.values(crit).map((x) => x.name + (x.loc ? " (" + x.loc + ")" : "")).join(", ") }, "✚", h("b", { text: String(crits) })));
  strip.addEventListener("click", (e) => { e.stopPropagation(); onOpen(); });
  return strip;
}

// Okno stanów i ran krytycznych jednej postaci. Odświeża się na żywo.
export function openStatusDialog(store, uid, name) {
  const editable = store.canEdit(uid);
  const body = h("div", { class: "status-body" });
  const dlg = h("dialog", { class: "parchment-dialog status-dialog wide" },
    h("h2", {}, ico("bandaz"), "Stany: " + name),
    h("p", { class: "muted", text: editable ? "Kliknij + albo −, żeby zmienić poziom stanu. Widzą to wszyscy przy stole." : "Podgląd. Stany zmienia Mistrz Gry albo właściciel postaci." }),
    body,
    h("div", { class: "row end" },
      editable ? h("button", { type: "button", class: "btn", onclick: () => store.clearAll(uid).catch(fail) }, "Usuń wszystkie stany") : null,
      h("button", { type: "button", class: "btn primary", onclick: () => dlg.close() }, "Zamknij")));
  const fail = (e) => toast("Nie udało się zapisać: " + e.message, "err");

  const locSel = h("select", {}, h("option", { value: "" }, "— lokacja —"), ...HIT_LOCATIONS.map(([, n]) => h("option", { value: n }, n)));
  const critName = h("input", { type: "text", maxlength: "60", placeholder: "np. Złamana ręka" });
  const critNote = h("input", { type: "text", maxlength: "200", placeholder: "skutki, czas leczenia (opcjonalnie)" });
  const addForm = editable ? h("div", { class: "crit-add" }, critName, locSel, critNote,
    h("button", { type: "button", class: "btn small", onclick: () => {
      if (!critName.value.trim()) { critName.focus(); return; }
      store.addCrit(uid, { name: critName.value.trim(), loc: locSel.value, note: critNote.value.trim() }).then(() => { critName.value = ""; critNote.value = ""; locSel.value = ""; }).catch(fail);
    } }, "Dodaj ranę")) : null;

  const render = () => {
    const { c, crit } = store.of(uid);
    const rows = CONDITIONS.map(([k, n, stack, desc]) => {
      const v = c[k] || 0;
      return h("div", { class: "cond-row" + (v ? " on" : "") },
        conditionIcon(k, 0),
        h("div", { class: "cond-text" }, h("strong", { text: n }), h("small", { text: desc })),
        editable
          ? h("div", { class: "cond-step" },
            h("button", { type: "button", class: "btn small", disabled: !v, onclick: () => store.setCondition(uid, k, v - 1).catch(fail) }, "−"),
            h("b", { text: stack ? String(v) : v ? "tak" : "—" }),
            h("button", { type: "button", class: "btn small", disabled: !stack && v > 0, onclick: () => store.setCondition(uid, k, v + 1).catch(fail) }, "+"))
          : h("b", { class: "cond-val", text: stack ? String(v) : v ? "tak" : "—" }));
    });
    const critList = Object.entries(crit).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0)).map(([id, x]) =>
      h("li", {}, h("strong", { text: x.name }), x.loc ? h("span", { class: "muted", text: " · " + x.loc }) : null, x.note ? h("div", { class: "muted", text: x.note }) : null,
        editable ? h("button", { type: "button", class: "btn small ghost", title: "Wyleczona — usuń", onclick: () => store.removeCrit(uid, id).catch(fail) }, "Wyleczona") : null));
    body.replaceChildren(
      h("div", { class: "cond-grid" }, ...rows),
      h("h3", {}, ico("serce"), "Rany krytyczne"),
      critList.length ? h("ul", { class: "crit-list" }, ...critList) : h("p", { class: "muted", text: "Brak ran krytycznych." }),
      addForm || "");
  };
  render();
  store.addEventListener("change", render);
  dlg.addEventListener("close", () => { store.removeEventListener("change", render); dlg.remove(); });
  hostDoc().body.append(dlg);
  dlg.showModal();
}
