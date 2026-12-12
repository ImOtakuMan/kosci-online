// Okno testu z karty postaci: trudność (wg podręcznika), dodatkowy modyfikator co 10,
// tryb rzutu i podgląd wartości, przeciw której rzucamy. Ten sam formularz służy GM
// do zlecenia testu graczowi (wtedy GM ustala trudność, a gracz tylko rzuca).

import { h } from "./dom.js";
import * as W from "../systems/wfrp4.js";

// opts: { test: {key,label,value}, who, kind: "roll"|"request", isGM,
//         fixed: {diff, mod, hidden} | null  (narzucone przez GM),
//         onSubmit({diff, mod, target, hidden}) }
export function openTestDialog(opts) {
  const fixed = opts.fixed || null;
  const st = {
    diff: fixed ? fixed.diff : W.DEFAULT_DIFF,
    mod: fixed ? fixed.mod : 0,
    hidden: fixed ? !!fixed.hidden : false,
  };
  const diffSel = h("select", { disabled: fixed ? true : null }, ...W.DIFFICULTIES.map(([id, n, m]) => h("option", { value: id }, n + " (" + (m > 0 ? "+" : m < 0 ? "−" : "±") + Math.abs(m) + ")")));
  diffSel.value = st.diff;
  const modOut = h("output");
  const targetOut = h("output", { class: "big" });
  const hiddenBox = h("input", { type: "checkbox", disabled: fixed ? true : null });
  hiddenBox.checked = st.hidden;
  const minus = h("button", { type: "button", disabled: fixed ? true : null, onclick: () => { st.mod = Math.max(-60, st.mod - 10); render(); } }, "−10");
  const plus = h("button", { type: "button", disabled: fixed ? true : null, onclick: () => { st.mod = Math.min(60, st.mod + 10); render(); } }, "+10");

  const target = () => Math.max(0, opts.test.value + W.difficulty(st.diff)[2] + st.mod);
  function render() {
    modOut.textContent = (st.mod > 0 ? "+" : st.mod < 0 ? "−" : "±") + Math.abs(st.mod);
    targetOut.textContent = String(target());
  }
  diffSel.addEventListener("change", () => { st.diff = diffSel.value; render(); });
  hiddenBox.addEventListener("change", () => { st.hidden = hiddenBox.checked; });

  const hiddenLabel = opts.isGM && opts.kind === "roll"
    ? "Rzut prywatny (widzisz tylko Ty)"
    : "Test ukryty (wynik pozna tylko Mistrz Gry)";
  const submitText = opts.kind === "request" ? "Zleć test" : "Rzuć k100";

  const dlg = h("dialog", { class: "parchment-dialog test-dialog" },
    h("h2", { text: opts.kind === "request" ? "Zleć test" : "Test" }),
    h("p", { class: "test-what" }, h("b", { text: opts.test.label }), opts.who ? " · " + opts.who : "", h("span", { class: "muted", text: " — wartość " + opts.test.value })),
    fixed ? h("p", { class: "notice-inline", text: "Trudność i modyfikator ustalił Mistrz Gry." }) : null,
    h("label", { class: "s-field" }, h("span", { text: "Trudność" }), diffSel),
    h("div", { class: "stepper" }, h("span", { text: "Dodatkowy modyfikator" }), minus, modOut, plus),
    h("label", { class: "check" }, hiddenBox, " " + hiddenLabel),
    h("p", { class: "test-target" }, opts.kind === "request" ? "Gracz rzuci przeciw: " : "Rzucasz przeciw: ", targetOut),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => {
        dlg.close();
        opts.onSubmit({ diff: st.diff, mod: st.mod, target: target(), hidden: st.hidden });
      } }, submitText)));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  render();
  dlg.showModal();
  return dlg;
}
