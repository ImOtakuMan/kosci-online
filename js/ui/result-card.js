// Panel wyniku testu nad stołem: portret i postać, testowana cecha, wartość bazowa,
// trudność i modyfikator, wartość końcowa, rzut, PS, wynik oraz Szczęście/Pech.

import { h } from "./dom.js";
import * as W from "../systems/wfrp4.js";
import { portraitURL } from "../portraits.js";
import { signed } from "./test-dialog.js";
import { spellOf, testResult } from "./history.js";

// opts: { onReroll(roll) | null, onClose() }
export function resultCard(roll, opts = {}) {
  const t = roll.test || {};
  const known = roll.dice.every((d) => Number.isFinite(d.v));
  const v = known ? roll.dice[0].v : null;
  const sp = spellOf(roll);
  const r = known && roll.skill ? testResult(roll) : null;
  const luck = known ? W.luckOf(v, sp ? W.MAGIC.unluckyMin : undefined) : "";
  const d = W.difficultyOf(t);
  const row = (k, val, cls = "") => h("div", { class: "rc-row " + cls }, h("span", { text: k }), h("b", { text: val }));
  const cls = ["result-card", r ? r.outcome : "unknown", luck, roll.mode].join(" ");

  const card = h("div", { class: cls, role: "status" },
    h("button", { type: "button", class: "rc-close", title: "Zamknij", onclick: () => { card.remove(); opts.onClose && opts.onClose(); } }, "✕"),
    h("div", { class: "rc-head" },
      roll.portrait ? h("img", { class: "rc-portrait", src: portraitURL(roll.portrait), alt: "" }) : null,
      h("div", { class: "rc-who" },
        h("strong", { text: roll.char || roll.name }),
        h("span", { text: t.secret ? "Ukryty test" : t.label || (roll.skill ? "Test k100" : roll.expr) }),
        roll.rr ? h("small", { class: "rc-tag", text: roll.fortune ? "Przerzut za Punkt Szczęścia" : "Przerzut" }) : null)),
    t.secret
      ? h("p", { class: "rc-secret", text: known ? "" : "Wynik i szczegóły zna tylko Mistrz Gry." })
      : h("div", { class: "rc-grid" },
        t.base ? row("Wartość", String(t.base)) : null,
        d ? row("Trudność", d[1] + " " + signed(d[2])) : null,
        t.mod ? row("Modyfikator", signed(t.mod)) : null,
        sp && sp.k !== "chan" ? row("PC czaru", sp.ch ? sp.cn + " − " + sp.ch + " = " + Math.max(0, sp.cn - sp.ch) : String(sp.cn)) : null,
        roll.skill ? row("Cel", String(roll.skill), "rc-target") : null,
        row("Rzut", known ? String(v).padStart(2, "0") : "?", "rc-roll")),
    r ? h("div", { class: "rc-result" },
      h("span", { class: "rc-sl", text: W.slText(r) + " PS" }),
      h("span", { class: "rc-out", text: sp ? W.spellText(r, sp) : W.OUTCOME_TEXT[r.outcome] })) : null,
    r && sp ? h("p", { class: "rc-spell" + (r.manif ? " manif" : r.cast || r.gained ? " ok" : ""), text: W.spellNote(r, sp) }) : null,
    luck ? h("div", { class: "rc-luck " + luck, text: W.LUCK_TEXT[luck] + (sp ? (luck === "lucky" ? " Czar wchodzi automatycznie." : " Czar nie działa.") : luck === "lucky" ? " Test zawsze udany." : " Test zawsze nieudany.") }) : null,
    roll.mode === "hidden" ? h("p", { class: "rc-note", text: known ? "Ukryty przed graczami" : "" }) : null,
    roll.mode === "private" ? h("p", { class: "rc-note", text: "Prywatny: widzi rzucający i Mistrz Gry" }) : null,
    opts.onReroll ? h("div", { class: "rc-actions" },
      h("button", { type: "button", class: "btn small", onclick: () => opts.onReroll(roll) }, "Przerzuć…")) : null);
  return card;
}
