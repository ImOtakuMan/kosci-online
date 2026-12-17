// Okno „Nastroje”: Mistrz Gry włącza do dwóch pętli i ustawia ich głośność dla stołu,
// a każdy (też gracz) ustawia tu swoją głośność i wyciszenie.
import { h, toast, ico } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { AMBIENCES, EFFECTS, SLOTS, ambience } from "../ambient.js";

const icon = (id) => ico(id);

export function openAmbientPanel(session, engine) {
  const existing = getWindow("ambient");
  if (existing) { existing.restore(); return existing; }

  const tiles = h("div", { class: "amb-grid" });
  const fx = h("div", { class: "amb-fx" }, ...EFFECTS.map((e) => h("button", {
    type: "button", class: "amb-fx-btn", title: "Zagraj raz wszystkim: " + e.name,
    onclick: () => session.playSfx(e.id).catch((err) => toast("Nie udało się: " + err.message, "err")),
  }, icon(e.id), h("span", { text: e.name }))));
  const fxBox = h("div", { class: "amb-fx-box" }, h("h4", { class: "amb-h", text: "Efekty jednorazowe" }), fx);
  const mixer = h("div", { class: "amb-mixer" });
  const status = h("p", { class: "muted small amb-status" });
  const silence = h("button", { type: "button", class: "btn ghost", onclick: () => save({}) }, "Cisza");

  const myVol = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(engine.prefs.vol * 100)) });
  const myMute = h("input", { type: "checkbox" });
  myMute.checked = engine.prefs.mute;
  myVol.addEventListener("input", () => engine.setPrefs({ vol: myVol.value / 100 }));
  myMute.addEventListener("change", () => engine.setPrefs({ mute: myMute.checked }));
  const mine = h("div", { class: "amb-mine" },
    h("label", { class: "amb-row" }, h("span", { text: "Moja głośność" }), myVol),
    h("label", { class: "amb-check" }, myMute, h("span", { text: "Wycisz nastroje u mnie" })));

  const state = () => session.ambient || {};
  const save = (s) => session.setAmbient(s).catch((e) => toast("Nie udało się zmienić nastroju: " + e.message, "err"));

  function toggle(id) {
    const s = { ...state() };
    const slot = SLOTS.find((k) => s[k] && s[k].id === id);
    if (slot) { delete s[slot]; return save(s); }
    const free = SLOTS.find((k) => !s[k] || !ambience(s[k].id));
    if (!free) { toast("Grają już dwa nastroje: wyłącz jeden, żeby włączyć kolejny."); return; }
    s[free] = { id, vol: 0.7 };
    save(s);
  }

  let volTimer = 0;
  function render() {
    const s = state();
    const gm = session.isGM;
    const active = SLOTS.filter((k) => s[k] && ambience(s[k].id));
    status.textContent = active.length
      ? "Gra: " + active.map((k) => ambience(s[k].id).name).join(" + ") + "."
      : "Przy stole panuje cisza.";
    tiles.hidden = !gm;
    fxBox.hidden = !gm;
    silence.hidden = !gm || !active.length;
    tiles.replaceChildren(...AMBIENCES.map((a) => {
      const on = active.some((k) => s[k].id === a.id);
      return h("button", { type: "button", class: "amb-tile" + (on ? " on" : ""), title: a.hint, onclick: () => toggle(a.id) },
        icon(a.id), h("span", { class: "amb-name", text: a.name }), h("small", { class: "amb-hint", text: a.hint }));
    }));
    mixer.hidden = !gm || !active.length;
    mixer.replaceChildren(...active.map((k) => {
      const r = h("input", { type: "range", min: "0", max: "100", value: String(Math.round((s[k].vol ?? 0.7) * 100)) });
      r.addEventListener("input", () => {
        clearTimeout(volTimer);
        volTimer = setTimeout(() => save({ ...state(), [k]: { id: s[k].id, vol: r.value / 100 } }), 250);
      });
      return h("label", { class: "amb-row" }, h("span", { text: ambience(s[k].id).name + " (dla stołu)" }), r);
    }));
  }

  const body = h("div", { class: "amb-panel" },
    status,
    h("p", { class: "muted small amb-gm-hint", text: "Kliknij nastrój, żeby włączyć go wszystkim przy stole. Naraz grają najwyżej dwa (np. Karczma i Deszcz)." }),
    tiles, mixer, h("div", { class: "row" }, silence), fxBox, h("hr"), mine);
  const hint = body.querySelector(".amb-gm-hint");

  const onChange = () => { render(); hint.hidden = !session.isGM; };
  const win = openWindow({
    id: "ambient", title: "Nastroje", icon: "dzwon", body, width: 600, height: 640,
    onClose: () => { session.removeEventListener("ambient", onChange); session.removeEventListener("change", onChange); },
  });
  session.addEventListener("ambient", onChange);
  session.addEventListener("change", onChange);
  onChange();
  return win;
}
