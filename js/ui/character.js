// Edytor postaci: imię gracza, imię postaci, rasa, portret z podglądem i zestaw kości.
// Lista ras i portretów pochodzi z portraits.js, więc nowe wpisy pojawiają się tu same.

import { h } from "./dom.js";
import { RACES, portraitURL, findPortrait } from "../portraits.js";
import { skinById } from "../skins.js";

const PROFILE_KEY = "kosci.profile";

export function loadProfile() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch { /* pusty */ }
  const { race, portrait } = findPortrait(p.portrait);
  return {
    player: p.player || localStorage.getItem("kosci.name") || "",
    char: p.char || "",
    race: race.id,
    portrait: portrait.id,
    skin: skinById(p.skin).id,
  };
}

export function saveProfile(p) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

// opts: { profile, submitLabel?, onSubmit?(profile), onChange?(profile), onSkin() }
export function characterEditor(opts) {
  const p = { ...opts.profile };
  let raceId = p.race;

  const playerIn = h("input", { maxlength: "24", value: p.player, placeholder: "np. Kasia", autocomplete: "nickname", required: true });
  const charIn = h("input", { maxlength: "32", value: p.char, placeholder: "np. Gunnar Gromobrody" });
  const tabs = h("div", { class: "race-tabs", role: "tablist" });
  const grid = h("div", { class: "portrait-grid" });
  const previewImg = h("img", { alt: "" });
  const previewName = h("div", { class: "preview-name" });
  const previewRace = h("div", { class: "preview-race" });
  const skinName = h("span");
  const error = h("p", { class: "error", hidden: true });

  const changed = () => {
    saveProfile(p);
    renderPreview();
    if (opts.onChange) opts.onChange({ ...p });
  };

  function renderTabs() {
    tabs.replaceChildren(...RACES.map((r) => h("button", {
      type: "button",
      role: "tab",
      class: r.id === raceId ? "on" : "",
      "aria-selected": r.id === raceId ? "true" : "false",
      onclick: () => { raceId = r.id; renderTabs(); renderGrid(); },
    }, r.name)));
  }

  function renderGrid() {
    const race = RACES.find((r) => r.id === raceId) || RACES[0];
    grid.replaceChildren(...race.portraits.map((pt) => h("button", {
      type: "button",
      class: "portrait-pick" + (pt.id === p.portrait ? " on" : ""),
      title: (pt.sex === "f" ? "Kobieta" : "Mężczyzna") + " · " + race.name,
      onclick: () => {
        p.portrait = pt.id;
        p.race = race.id;
        renderGrid();
        changed();
      },
    }, h("img", { src: portraitURL(pt.id), alt: "", loading: "lazy" }),
      h("span", { text: pt.sex === "f" ? "♀" : "♂" }))));
  }

  function renderPreview() {
    const { race } = findPortrait(p.portrait);
    previewImg.src = portraitURL(p.portrait);
    previewName.textContent = p.char || "Bezimienny";
    previewRace.textContent = race.name + (p.player ? " · gra " + p.player : "");
    skinName.textContent = skinById(p.skin).name;
  }

  let typingTimer = 0;
  const onType = () => {
    p.player = playerIn.value.trim().slice(0, 24);
    p.char = charIn.value.trim().slice(0, 32);
    renderPreview();
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => { if (p.player) changed(); }, 500);
  };
  playerIn.addEventListener("input", onType);
  charIn.addEventListener("input", onType);

  const submit = opts.submitLabel
    ? h("button", { type: "submit", class: "btn primary big" }, opts.submitLabel)
    : null;

  const form = h("form", { class: "char-editor", onsubmit: (e) => {
    e.preventDefault();
    p.player = playerIn.value.trim().slice(0, 24);
    p.char = charIn.value.trim().slice(0, 32);
    if (!p.player) { error.textContent = "Wpisz swoje imię."; error.hidden = false; playerIn.focus(); return; }
    error.hidden = true;
    saveProfile(p);
    if (opts.onSubmit) opts.onSubmit({ ...p });
  } },
    h("div", { class: "editor-cols" },
      h("div", { class: "editor-fields" },
        h("label", {}, "Twoje imię (gracz)", playerIn),
        h("label", {}, "Imię postaci", charIn),
        h("div", { class: "field-label", text: "Rasa" }),
        tabs,
        h("div", { class: "field-label", text: "Portret" }),
        grid,
        h("div", { class: "skin-row" },
          h("span", { class: "field-label", text: "Kości:" }), skinName,
          h("button", { type: "button", class: "btn small", onclick: () => opts.onSkin && opts.onSkin() }, "Zmień zestaw"))),
      h("figure", { class: "char-preview" },
        h("div", { class: "preview-frame" }, previewImg),
        h("figcaption", {}, previewName, previewRace))),
    error,
    submit);

  renderTabs();
  renderGrid();
  renderPreview();

  return {
    el: form,
    profile: () => ({ ...p }),
    setSkin(id) { p.skin = id; changed(); },
    focus() { (p.player ? charIn : playerIn).focus(); },
  };
}
