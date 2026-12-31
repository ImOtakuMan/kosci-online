// Wybór wyglądu postaci: imię, rasa i portret z podglądem. Używany przy tworzeniu
// nowej postaci i przy zmianie portretu. Rasy i portrety pochodzą z portraits.js,
// więc nowe wpisy pojawiają się tu same.

import { h, hostDoc } from "./dom.js";
import { RACES, portraitURL, findPortrait, raceName } from "../portraits.js";

// opts: { name, portrait, submitLabel, onSubmit({name, race, portrait}), onCancel }
export function characterForm(opts) {
  const start = findPortrait(opts.portrait);
  const p = { name: opts.name || "", race: start.race.id, portrait: start.portrait.id };
  let raceId = p.race;

  const nameIn = h("input", { maxlength: "40", value: p.name, placeholder: "np. Gunnar Gromobrody", required: true });
  const tabs = h("div", { class: "race-tabs", role: "tablist" });
  const grid = h("div", { class: "portrait-grid" });
  const previewImg = h("img", { alt: "" });
  const previewName = h("div", { class: "preview-name" });
  const previewRace = h("div", { class: "preview-race" });
  const error = h("p", { class: "error", hidden: true });

  function renderTabs() {
    tabs.replaceChildren(...RACES.map((r) => h("button", {
      type: "button", role: "tab", class: r.id === raceId ? "on" : "", "aria-selected": r.id === raceId ? "true" : "false",
      onclick: () => { raceId = r.id; renderTabs(); renderGrid(); },
    }, r.name)));
  }

  function renderGrid() {
    const race = RACES.find((r) => r.id === raceId) || RACES[0];
    grid.replaceChildren(...race.portraits.map((pt) => h("button", {
      type: "button",
      class: "portrait-pick" + (pt.id === p.portrait ? " on" : ""),
      title: (pt.sex === "f" ? "Kobieta" : "Mężczyzna") + " · " + race.name,
      onclick: () => { p.portrait = pt.id; p.race = race.id; renderGrid(); renderPreview(); },
    }, h("img", { src: portraitURL(pt.id), alt: "", loading: "lazy" }), h("span", { text: pt.sex === "f" ? "♀" : "♂" }))));
  }

  function renderPreview() {
    previewImg.src = portraitURL(p.portrait);
    previewName.textContent = nameIn.value.trim() || "Bezimienny";
    previewRace.textContent = raceName(p.race);
  }
  nameIn.addEventListener("input", renderPreview);

  const form = h("form", { class: "char-editor", onsubmit: (e) => {
    e.preventDefault();
    p.name = nameIn.value.trim().slice(0, 40);
    if (!p.name) { error.textContent = "Wpisz imię postaci."; error.hidden = false; nameIn.focus(); return; }
    opts.onSubmit({ ...p });
  } },
    h("div", { class: "editor-cols" },
      h("div", { class: "editor-fields" },
        h("label", {}, "Imię postaci", nameIn),
        h("div", { class: "field-label", text: "Rasa" }), tabs,
        h("div", { class: "field-label", text: "Portret" }), grid),
      h("figure", { class: "char-preview" },
        h("div", { class: "preview-frame" }, previewImg),
        h("figcaption", {}, previewName, previewRace))),
    error,
    h("div", { class: "row end" },
      opts.onCancel ? h("button", { type: "button", class: "btn", onclick: opts.onCancel }, "Anuluj") : null,
      h("button", { type: "submit", class: "btn primary" }, opts.submitLabel || "Zapisz")));

  renderTabs();
  renderGrid();
  renderPreview();
  setTimeout(() => nameIn.focus(), 0);
  return form;
}

// Okno dialogowe z formularzem postaci. Zwraca Promise z {name, race, portrait} albo null.
export function askCharacter({ title, name, portrait, submitLabel }) {
  return new Promise((resolve) => {
    let done = false;
    const dlg = h("dialog", { class: "parchment-dialog char-dialog" });
    const finish = (v) => { if (done) return; done = true; dlg.close(); resolve(v); };
    dlg.append(h("h2", { text: title }), characterForm({ name, portrait, submitLabel, onSubmit: finish, onCancel: () => finish(null) }));
    dlg.addEventListener("close", () => { dlg.remove(); if (!done) { done = true; resolve(null); } });
    hostDoc().body.append(dlg);
    dlg.showModal();
  });
}

// Postać na liście (portret, imię, rasa, profesja) z przyciskami akcji.
export function charTile(c, { onClick, actions = [] } = {}) {
  const career = c.data && c.data.info && c.data.info.career;
  return h("div", { class: "char-tile" + (onClick ? " clickable" : ""), tabindex: onClick ? "0" : null, onclick: onClick || null, onkeydown: onClick ? (e) => { if (e.key === "Enter") onClick(); } : null },
    h("img", { src: portraitURL(c.portrait), alt: "" }),
    h("div", { class: "char-tile-text" },
      h("strong", { text: c.name || "Bezimienny" }),
      h("span", { text: raceName(c.race) + (career ? " · " + career : "") })),
    actions.length ? h("div", { class: "char-tile-actions" }, ...actions.map(([label, fn, cls]) => h("button", {
      type: "button", class: "btn small " + (cls || ""), onclick: (e) => { e.stopPropagation(); fn(); },
    }, label))) : null);
}
