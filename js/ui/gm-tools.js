// Narzędzia Mistrza Gry: test grupowy, test przeciwstawny i prywatne notatki kampanii.

import { h, hostDoc, toast } from "./dom.js";
import * as W from "../systems/wfrp4.js";
import { difficultyPicker, modePicker, signed } from "./test-dialog.js";
import { openWindow, getWindow } from "./window.js";
import { nameOf } from "../messages.js";

// Lista cech i umiejętności podstawowych do wyboru w testach zlecanych kilku osobom.
export function statOptions() {
  return [
    ...W.CHARS.map(([k, n]) => ["ch:" + k, n + " (" + k + ")"]),
    ...W.BASIC_SKILLS.filter(([k]) => k !== "bbx").map(([k, n, c]) => ["sk:" + k, n + " (" + c + ")"]),
  ];
}

function statSelect(value) {
  const groups = [["Cechy", statOptions().filter(([k]) => k.startsWith("ch:"))], ["Umiejętności", statOptions().filter(([k]) => k.startsWith("sk:"))]];
  const sel = h("select", { class: "stat-select" }, ...groups.map(([label, opts]) => h("optgroup", { label }, ...opts.map(([k, n]) => h("option", { value: k }, n)))));
  if (value) sel.value = value;
  return sel;
}

function customModInput() {
  return h("input", { type: "number", step: "1", value: "0", min: String(W.RULES.customModMin), max: String(W.RULES.customModMax), class: "custom-mod" });
}

const players = (session) => Object.entries(session.members).filter(([, m]) => !m.noChar);

// Test grupowy: ta sama próba dla wszystkich albo wybranych graczy.
// onSubmit({ uids, key, label, diff, dm, mod, mode })
export function openGroupTest(session, onSubmit) {
  const list = players(session);
  const picked = new Set(list.filter(([u]) => u !== session.uid).map(([u]) => u));
  const stat = statSelect("ch:I");
  const diff = difficultyPicker(W.DEFAULT_DIFF);
  const custom = customModInput();
  const mode = modePicker(["public", "private", "hidden"], "public");
  const err = h("p", { class: "error", hidden: true });
  const boxes = list.map(([uid, m]) => {
    const cb = h("input", { type: "checkbox" });
    cb.checked = picked.has(uid);
    cb.addEventListener("change", () => (cb.checked ? picked.add(uid) : picked.delete(uid)));
    return h("label", { class: "check" }, cb, " " + nameOf(m));
  });
  const dlg = h("dialog", { class: "parchment-dialog test-dialog wide" },
    h("h2", { text: "Test grupowy" }),
    h("p", { class: "muted", text: "Każdy wybrany gracz dostanie prośbę o ten sam test i rzuci jednym kliknięciem. Wyniki zbiorą się w zestawieniu." }),
    h("div", { class: "field-label", text: "Kto testuje" }), h("div", { class: "compose-to" }, ...boxes),
    h("label", { class: "s-field" }, h("span", { text: "Cecha albo umiejętność" }), stat),
    h("div", { class: "field-label", text: "Trudność" }), diff.el,
    h("label", { class: "custom-row" }, h("span", { text: "Własny modyfikator GM" }), custom),
    h("div", { class: "field-label", text: "Tryb rzutu" }), mode.el,
    err,
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => {
        if (!picked.size) { err.textContent = "Wybierz co najmniej jednego gracza."; err.hidden = false; return; }
        const label = statOptions().find(([k]) => k === stat.value)[1];
        dlg.close();
        onSubmit({ uids: [...picked], key: stat.value, label, diff: diff.get(), dm: W.difficulty(diff.get())[2], mod: clampMod(custom.value), mode: mode.get() });
      } }, "Wyślij test")));
  show(dlg);
}

// Test przeciwstawny: strona A (postać gracza) przeciw stronie B (gracz albo postać niezależna GM).
// onSubmit({ a: {uid, key, label, diff, dm, mod}, b: {uid | null, npc: {name, value}, key, label, diff, dm, mod}, mode })
export function openOpposedTest(session, onSubmit) {
  const list = players(session);
  if (!list.length) { toast("Nikt w drużynie nie ma postaci."); return; }
  const side = (title, allowNpc, defaultIdx) => {
    const who = h("select", {}, ...list.map(([u, m]) => h("option", { value: u }, nameOf(m))), allowNpc ? h("option", { value: "npc" }, "Postać niezależna (rzuca GM)") : null);
    who.value = list[Math.min(defaultIdx, list.length - 1)][0];
    if (allowNpc && list.length < 2) who.value = "npc";
    const stat = statSelect(allowNpc ? "ch:I" : "ch:I");
    const npcName = h("input", { maxlength: "40", placeholder: "np. Strażnik bramy" });
    const npcVal = h("input", { type: "number", min: "1", max: "200", placeholder: "wartość, np. 35" });
    const npcRow = h("div", { class: "npc-row" }, h("label", { class: "s-field" }, h("span", { text: "Nazwa" }), npcName), h("label", { class: "s-field" }, h("span", { text: "Wartość testu" }), npcVal));
    const statRow = h("label", { class: "s-field" }, h("span", { text: "Cecha albo umiejętność" }), stat);
    const diff = difficultyPicker(W.DEFAULT_DIFF);
    const custom = customModInput();
    const sync = () => { const npc = who.value === "npc"; npcRow.hidden = !npc; statRow.hidden = npc; };
    who.addEventListener("change", sync);
    sync();
    const el = h("fieldset", { class: "opp-side" }, h("legend", { text: title }),
      h("label", { class: "s-field" }, h("span", { text: "Postać" }), who), statRow, npcRow,
      h("div", { class: "field-label", text: "Trudność" }), diff.el,
      h("label", { class: "custom-row" }, h("span", { text: "Własny modyfikator" }), custom));
    const get = () => {
      const npc = who.value === "npc";
      const base = { diff: diff.get(), dm: W.difficulty(diff.get())[2], mod: clampMod(custom.value) };
      if (npc) {
        const value = Math.round(Number(npcVal.value));
        return { ...base, uid: null, npc: { name: npcName.value.trim() || "Postać niezależna", value }, key: "npc", label: npcName.value.trim() || "Postać niezależna" };
      }
      return { ...base, uid: who.value, key: stat.value, label: statOptions().find(([k]) => k === stat.value)[1] };
    };
    return { el, get };
  };
  const A = side("Strona A", false, 0);
  const B = side("Strona B", true, 1);
  const mode = modePicker(["public", "private", "hidden"], "public");
  const err = h("p", { class: "error", hidden: true });
  const dlg = h("dialog", { class: "parchment-dialog test-dialog wide" },
    h("h2", { text: "Test przeciwstawny" }),
    h("p", { class: "muted", text: "Wygrywa strona z większą liczbą PS. Przy remisie wygrywa wyższa wartość testu." }),
    h("div", { class: "opp-grid" }, A.el, B.el),
    h("div", { class: "field-label", text: "Tryb rzutu" }), mode.el,
    err,
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => {
        const a = A.get(), b = B.get();
        if (b.uid && b.uid === a.uid) { err.textContent = "Wybierz dwie różne postacie."; err.hidden = false; return; }
        if (!b.uid && !(b.npc.value >= 1)) { err.textContent = "Wpisz wartość testu postaci niezależnej."; err.hidden = false; return; }
        dlg.close();
        onSubmit({ a, b, mode: mode.get() });
      } }, "Rozpocznij test")));
  show(dlg);
}

function clampMod(v) {
  return Math.max(W.RULES.customModMin, Math.min(W.RULES.customModMax, Math.round(Number(v) || 0)));
}

function show(dlg) {
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
  dlg.showModal();
}

// Notatki Mistrza Gry: lobbies/{kod}/gmNotes, czyta i pisze tylko aktualny GM.
const NOTE_SECTIONS = [["campaign", "Kampania"], ["npcs", "Postacie niezależne"], ["places", "Lokacje"], ["events", "Wydarzenia"]];
// Notatki gracza: users/{uid}/notes/{kod}, prywatne (widzi tylko on), osobne w każdej kampanii.
const PLAYER_SECTIONS = [["journal", "Dziennik"], ["npcs", "Postacie"], ["places", "Miejsca"], ["quests", "Zadania i tropy"]];

export function openGmNotes(fb, session) {
  openNotes(fb, { id: "gm-notes", title: "Notatki Mistrza Gry", icon: "ksiega", path: session.path + "/gmNotes", sections: NOTE_SECTIONS, hint: "zapiski widoczne tylko dla Mistrza Gry", denied: "Brak dostępu (notatki widzi tylko Mistrz Gry)." });
}

export function openPlayerNotes(fb, session) {
  openNotes(fb, { id: "my-notes", title: "Moje notatki", icon: "pioro", path: "users/" + fb.uid + "/notes/" + session.code, sections: PLAYER_SECTIONS, hint: "Twoje prywatne zapiski z tej kampanii (nikt inny ich nie widzi)", denied: "Nie udało się wczytać notatek." });
}

function openNotes(fb, o) {
  if (getWindow(o.id)) { getWindow(o.id).restore(); return; }
  const NOTE_SECTIONS = o.sections;
  const ref = (p) => fb.ref(o.path + (p ? "/" + p : ""));
  const timers = {};
  const areas = {};
  let unsub = null;
  let section = NOTE_SECTIONS[0][0];
  const tabs = h("div", { class: "s-tabs" });
  const body = h("div", { class: "notes-body" });
  const status = h("small", { class: "muted notes-status" });
  for (const [id, label] of NOTE_SECTIONS) {
    const ta = h("textarea", { class: "notes-area", placeholder: label + ": " + o.hint, spellcheck: "true" });
    ta.addEventListener("input", () => {
      clearTimeout(timers[id]);
      status.textContent = "Zapisuję…";
      timers[id] = setTimeout(() => {
        fb.db.set(ref(id), ta.value.slice(0, 20000))
          .then(() => (status.textContent = "Zapisano"))
          .catch((e) => (status.textContent = "Nie zapisano: " + e.message));
      }, 600);
    });
    areas[id] = ta;
  }
  const renderTabs = () => {
    tabs.replaceChildren(...NOTE_SECTIONS.map(([id, label]) => h("button", { type: "button", class: id === section ? "on" : "", onclick: () => { section = id; renderTabs(); } }, label)));
    body.replaceChildren(areas[section]);
  };
  renderTabs();
  openWindow({
    id: o.id, title: o.title, icon: o.icon, width: 620, height: 520,
    body: h("div", { class: "gm-notes" }, tabs, body, status),
    onClose: () => { if (unsub) unsub(); },
  });
  unsub = fb.db.onValue(ref(""), (s) => {
    const v = s.val() || {};
    for (const [id] of NOTE_SECTIONS) {
      if (areas[id].ownerDocument.activeElement === areas[id] || timers[id] && areas[id].value !== (v[id] || "")) continue;
      areas[id].value = v[id] || "";
    }
  }, () => { status.textContent = o.denied; });
}

// Zestawienie wyników testu grupowego albo przeciwstawnego (okno GM, odświeżane na bieżąco).
export function summaryWindow(id, title, renderBody) {
  const existing = getWindow(id);
  const body = h("div", { class: "summary-body" });
  renderBody(body);
  if (existing) { existing.body.replaceChildren(body); return existing; }
  return openWindow({ id, title, width: 460, height: 360, body });
}

export { signed };
