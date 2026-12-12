// Historia rzutów z boku stołu. Ukryte rzuty bez wyniku pokazują „?”, a GM widzi ich wartości.

import { h } from "./dom.js";
import { skinById } from "../skins.js";
import { wfrpTest } from "../dice.js";

function fmtTime(ts) {
  const d = new Date(ts);
  return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0");
}

export function known(roll) {
  return roll.dice.every((d) => Number.isFinite(d.v));
}

export function critClass(roll) {
  if (!known(roll) || roll.target) return "";
  const kept20 = roll.dice.filter((d) => d.s === 20 && !d.x && !d.n);
  if (kept20.length !== 1) return "";
  return kept20[0].v === 20 ? "crit" : kept20[0].v === 1 ? "fumble" : "";
}

// Krótki opis wyniku: liczba, sukcesy albo wynik testu WFRP.
export function resultText(roll) {
  if (!known(roll)) return "?";
  if (roll.skill) {
    const t = wfrpTest(roll.dice[0].v, roll.skill);
    return (t.success ? "Sukces " : "Porażka ") + (t.sl >= 0 ? "+" : "") + t.sl + " PS";
  }
  if (roll.target) return roll.total + " sukc.";
  return String(roll.total);
}

export function rollTitle(roll) {
  return roll.char ? roll.char : roll.name;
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
    if (roll.mode === "private") tags.push(h("span", { class: "tag private", text: "prywatny GM" }));

    const vals = h("div", { class: "h-vals" });
    if (roll.skill && isKnown) {
      const v = roll.dice[0].v;
      const t = wfrpTest(v, roll.skill);
      vals.append(h("span", { class: t.success ? "hit" : "fumble", text: String(v).padStart(2, "0") }), " przeciw " + roll.skill + (t.double ? " · dublet!" : ""));
    } else {
      roll.dice.forEach((d, j) => {
        if (j) vals.append(d.n ? " − " : ", ");
        const s = h("span", { text: isKnown ? String(d.v) : "?" });
        if (isKnown) {
          if (d.x) s.className = "drop";
          else if (d.s === 20 && d.v === 20) s.className = "crit";
          else if (d.s === 20 && d.v === 1) s.className = "fumble";
          else if (roll.target && d.v >= roll.target) s.className = "hit";
        }
        vals.append(s);
      });
      if (roll.mod && !roll.target) vals.append(" " + (roll.mod > 0 ? "+" : "−") + " " + Math.abs(roll.mod));
    }

    const total = h("div", { class: "h-total " + critClass(roll) });
    if (roll.skill && isKnown) {
      const t = wfrpTest(roll.dice[0].v, roll.skill);
      total.append(h("span", { text: (t.sl >= 0 ? "+" : "") + t.sl }), h("small", { text: t.success ? "sukces · PS" : "porażka · PS" }));
    } else {
      total.append(h("span", { text: isKnown ? String(roll.total) : "?" }));
      if (roll.target && isKnown) total.append(h("small", { text: "sukcesy" }));
      if (!isKnown) total.append(h("small", { text: "zna tylko GM" }));
    }

    const li = h("li", {
      class: [roll.id === newId ? "new" : "", roll.mode].join(" "),
      style: "--c:" + accent,
      title: "Powtórz animację",
      onclick: () => onReplay(roll),
    },
      h("div", { class: "h-top" },
        h("span", { class: "h-name", text: rollTitle(roll) }),
        roll.char ? h("span", { class: "h-player", text: roll.name }) : null,
        ...tags),
      h("div", { class: "h-expr", text: (roll.skill ? "Test k100" : roll.expr) + " · " + fmtTime(roll.ts) }),
      total,
      vals);
    ol.append(li);
  }
}
