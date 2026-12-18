// Kronika rzutów z boku stołu. Wpis jest krótki (kto, co, wynik), a szczegóły testu
// (wartość, trudność, modyfikatory, kości, PS, czas) pokazuje przycisk „?”.
// Ukryte rzuty bez wyniku pokazują „?”, a GM widzi ich wartości i szczegóły.

import { h, popMenu, pageRect } from "./dom.js";
import { uiZoom } from "./scale.js";
import { skinById } from "../skins.js";
import * as W from "../systems/wfrp4.js";

export function fmtTime(ts) {
  const d = new Date(ts);
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
}

export function known(roll) {
  return roll.dice.every((d) => Number.isFinite(d.v));
}

// Wynik testu k100 (albo null, gdy to nie test albo wynik jest ukryty).
export function testResult(roll) {
  if (!roll.skill || !known(roll)) return null;
  const sp = spellOf(roll);
  return sp ? W.resolveSpell(roll.dice[0].v, roll.skill, sp) : W.resolve(roll.dice[0].v, roll.skill);
}

// Rzut na czar albo splatanie magii (test.spell z okna czarów), inaczej null.
export function spellOf(roll) {
  return roll.test && !roll.test.secret && roll.test.spell ? roll.test.spell : null;
}

// Klasa koloru: success (zielony), fail (czerwony), crit (złoty), fumble (ciemnoczerwony).
export function critClass(roll) {
  const t = testResult(roll);
  if (t) return t.outcome;
  if (!known(roll) || roll.target) return "";
  const kept20 = roll.dice.filter((d) => d.s === 20 && !d.x && !d.n);
  if (kept20.length !== 1) return "";
  return kept20[0].v === 20 ? "crit" : kept20[0].v === 1 ? "fumble" : "";
}

// Szczęście albo Pech dla rzutu jedną k100 (test albo zwykły rzut).
export function luckOfRoll(roll) {
  if (roll.dice.length !== 1 || roll.dice[0].s !== 100 || !Number.isFinite(roll.dice[0].v)) return "";
  return W.luckOf(roll.dice[0].v, spellOf(roll) ? W.MAGIC.unluckyMin : undefined);
}

export function testName(roll) {
  if (!roll.test && !roll.skill) return roll.label ? roll.label + " (" + roll.expr + ")" : "";
  if (roll.test && roll.test.secret) return "Ukryty test";
  return (roll.test && roll.test.label) || "Test k100";
}

// Krótki opis wyniku: liczba, sukcesy albo wynik testu WFRP.
export function resultText(roll) {
  if (!known(roll)) return "?";
  const t = testResult(roll);
  const sp = spellOf(roll);
  if (t && sp) return W.slText(t) + " PS, " + W.spellText(t, sp);
  if (t) return W.OUTCOME_TEXT[t.outcome] + " " + W.slText(t) + " PS";
  if (roll.target) return roll.total + " sukc.";
  return String(roll.total);
}

export function rollTitle(roll) {
  return roll.char ? roll.char : roll.name;
}

function signed(n) {
  return (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n);
}

// Szczegóły rzutu do okienka „?”.
export function detailRows(roll) {
  const rows = [["Postać", roll.char || "—"], ["Gracz", roll.name]];
  const isKnown = known(roll);
  const t = roll.test;
  if (t && !t.secret) {
    rows.push(["Test", t.label || "Test k100"]);
    if (t.base) rows.push(["Wartość", String(t.base)]);
    const d = W.difficultyOf(t);
    if (d) rows.push(["Trudność", d[1] + " (" + signed(d[2]) + ")"]);
    if (t.mod) rows.push(["Modyfikator", signed(t.mod)]);
    rows.push(["Rzut przeciw", String(t.target || roll.skill)]);
  } else if (t && t.secret) {
    rows.push(["Test", "ukryty — szczegóły zna Mistrz Gry"]);
  } else if (roll.skill) {
    rows.push(["Test", "k100 przeciw " + roll.skill]);
  } else {
    rows.push(["Rzut", roll.expr]);
    if (roll.mod) rows.push(["Modyfikator", signed(roll.mod)]);
  }
  if (roll.rr) rows.push(["Przerzut", roll.fortune ? "za Punkt Szczęścia" : "bez kosztu"]);
  rows.push(["Kości", isKnown ? roll.dice.map((d) => (d.s === 100 ? String(d.v % 100).padStart(2, "0") : d.v) + (d.x ? " (odrzucona)" : "")).join(", ") : "?"]);
  const r = testResult(roll);
  if (r) {
    rows.push(["Wynik", W.OUTCOME_TEXT[r.outcome] + (r.double ? " (dublet)" : "")]);
    rows.push(["Poziomy Sukcesu", W.slText(r)]);
    const sp = spellOf(roll);
    if (sp) {
      if (sp.k !== "chan") rows.push(["PC czaru", String(sp.cn) + (sp.ch ? " − " + sp.ch + " ze splatania" : "")]);
      rows.push(["Magia", W.spellText(r, sp)]);
      rows.push(["", W.spellNote(r, sp)]);
    }
  } else if (isKnown && !roll.skill) {
    rows.push(["Suma", resultText(roll)]);
  } else if (!isKnown) {
    rows.push(["Wynik", "zna tylko Mistrz Gry"]);
  }
  const lk = luckOfRoll(roll);
  if (lk) rows.push(["Specjalny wynik", W.LUCK_TEXT[lk]]);
  rows.push(["Tryb", { public: "publiczny", hidden: "ukryty (wynik zna tylko GM)", private: "prywatny (rzucający i GM)" }[roll.mode]]);
  rows.push(["Czas", new Date(roll.ts).toLocaleString("pl-PL")]);
  return rows;
}

export function showDetails(anchor, roll) {
  popMenu(anchor, []);
  const menu = document.querySelector(".pop-menu");
  menu.classList.add("details-pop");
  menu.append(h("table", {}, h("tbody", {}, ...detailRows(roll).map(([k, v]) => h("tr", {}, h("th", { text: k }), h("td", { text: v }))))));
  // dopasuj położenie po wstawieniu treści
  const r = pageRect(anchor);
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  const vw = innerWidth / uiZoom(), vh = innerHeight / uiZoom();
  menu.style.left = Math.max(8, Math.min(vw - mw - 8, r.right - mw)) + "px";
  menu.style.top = (r.bottom + mh + 8 < vh ? r.bottom + 6 : Math.max(8, r.top - mh - 6)) + "px";
}

export function renderHistory(ol, rolls, { onReplay, newId }) {
  ol.replaceChildren();
  if (!rolls.length) {
    ol.append(h("li", { class: "empty", text: "Nikt jeszcze nie rzucał. Wybierz kości pod stołem." }));
    return;
  }
  for (let i = rolls.length - 1; i >= 0; i--) {
    const roll = rolls[i];
    const isKnown = known(roll);
    const accent = skinById(roll.skin).accent;
    const tags = [];
    if (roll.mode === "hidden") tags.push(h("span", { class: "tag hidden", text: "ukryty" }));
    if (roll.mode === "private") tags.push(h("span", { class: "tag private", text: "prywatny" }));
    if (roll.rr) tags.push(h("span", { class: "tag reroll", text: roll.fortune ? "przerzut (PSz)" : "przerzut" }));
    const lk = luckOfRoll(roll);
    if (lk) tags.push(h("span", { class: "tag " + lk, text: W.LUCK_TEXT[lk].replace("!", "") }));
    const cls = critClass(roll);
    const t = testResult(roll);

    const total = h("div", { class: "h-total " + cls });
    if (t) {
      const sp = spellOf(roll);
      total.append(h("span", { text: W.slText(t) }), h("small", { text: sp ? W.spellText(t, sp) : W.OUTCOME_TEXT[t.outcome].toLowerCase() }));
    } else {
      total.append(h("span", { text: isKnown ? String(roll.total) : "?" }));
      if (roll.target && isKnown) total.append(h("small", { text: "sukcesy" }));
      if (!isKnown) total.append(h("small", { text: "zna tylko GM" }));
    }

    const what = testName(roll) || roll.expr;
    const sub = t ? String(t.roll % 100).padStart(2, "0") + " przeciw " + roll.skill : "";
    const qBtn = h("button", { type: "button", class: "h-q", title: "Szczegóły rzutu", "aria-label": "Szczegóły rzutu" }, "?");
    qBtn.addEventListener("click", (e) => { e.stopPropagation(); showDetails(qBtn, roll); });

    const li = h("li", {
      class: [roll.id === newId ? "new" : "", roll.mode, cls ? "res-" + cls : ""].join(" "),
      style: "--c:" + accent,
      title: "Powtórz animację",
      onclick: () => onReplay(roll),
    },
      h("div", { class: "h-top" },
        h("span", { class: "h-name", text: rollTitle(roll) }),
        ...tags,
        qBtn),
      h("div", { class: "h-expr", text: what + " · " + fmtTime(roll.ts) }),
      total,
      sub ? h("div", { class: "h-vals", text: sub }) : null);
    ol.append(li);
  }
}
