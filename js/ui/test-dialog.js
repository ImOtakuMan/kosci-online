// Okno testu z karty postaci: selektor trudności (skala stołu z systems/wfrp4.js),
// własny modyfikator dla GM, tryb rzutu i bieżąca wartość końcowa.
// Ten sam formularz służy GM do zlecenia testu (wtedy GM ustala trudność i tryb, a gracz tylko rzuca).

import { h, hostDoc } from "./dom.js";
import * as W from "../systems/wfrp4.js";

export const MODES = {
  public: ["Publiczny", "Wszyscy widzą wynik"],
  private: ["Prywatny", "Widzisz Ty i Mistrz Gry"],
  hidden: ["Ukryty", "Wynik zna tylko Mistrz Gry, nawet rzucający go nie zobaczy"],
};

export function signed(n) {
  return (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n);
}

// Wybór trudności jako rząd przycisków. Zwraca { el, get(), set(id) }.
export function difficultyPicker(initial, onChange, disabled = false) {
  let cur = initial || W.DEFAULT_DIFF;
  const el = h("div", { class: "diff-picker", role: "radiogroup", "aria-label": "Trudność" });
  function render() {
    el.replaceChildren(...W.DIFFICULTIES.map(([id, name, m]) => h("button", {
      type: "button", role: "radio", disabled: disabled ? true : null,
      class: "diff-opt" + (id === cur ? " on" : "") + (m > 0 ? " easy" : m < 0 ? " hard" : ""),
      "aria-checked": id === cur ? "true" : "false",
      onclick: () => { cur = id; render(); onChange && onChange(id); },
    }, h("b", { text: signed(m) }), h("span", { text: name }))));
  }
  render();
  return { el, get: () => cur, set: (id) => { cur = id; render(); } };
}

// Wybór trybu rzutu. options: lista kluczy z MODES.
export function modePicker(options, initial, labels = {}, disabled = false) {
  let cur = options.includes(initial) ? initial : options[0];
  const el = h("div", { class: "seg mode-seg" });
  function render() {
    el.replaceChildren(...options.map((m) => h("button", {
      type: "button", class: (cur === m ? "on " : "") + m, title: (labels[m] || MODES[m])[1], disabled: disabled ? true : null,
      onclick: () => { cur = m; render(); },
    }, (labels[m] || MODES[m])[0])));
  }
  render();
  return { el, get: () => cur };
}

// opts: { test: {key,label,value}, who, kind: "roll"|"request", isGM,
//         fixed: {diff, dm, mod, mode} | null  (narzucone przez GM),
//         mode: wstępny tryb, onSubmit({diff, dm, mod, target, mode}) }
export function openTestDialog(opts) {
  const fixed = opts.fixed || null;
  const st = { mod: fixed ? fixed.mod || 0 : 0 };
  const targetOut = h("output", { class: "big" });
  const sumOut = h("span", { class: "test-sum" });
  const diff = difficultyPicker(fixed ? fixed.diff : W.DEFAULT_DIFF, () => render(), !!fixed);
  const dm = () => (fixed && Number.isFinite(fixed.dm) ? fixed.dm : W.difficulty(diff.get())[2]);

  // własny modyfikator: tylko GM (do sytuacji wychodzących poza skalę)
  const customIn = h("input", { type: "number", step: "1", min: String(W.RULES.customModMin), max: String(W.RULES.customModMax), value: String(st.mod), class: "custom-mod" });
  customIn.addEventListener("input", () => {
    const v = Math.round(Number(customIn.value) || 0);
    st.mod = Math.max(W.RULES.customModMin, Math.min(W.RULES.customModMax, v));
    render();
  });

  const gmRoll = opts.isGM && opts.kind === "roll";
  const modeOpts = gmRoll ? ["public", "private"] : ["public", "private", "hidden"];
  const modeLabels = gmRoll ? { private: ["Prywatny", "Rzut i wynik widzisz tylko Ty"] } : {};
  const mode = modePicker(modeOpts, fixed ? fixed.mode : opts.mode || "public", modeLabels, !!fixed);

  const target = () => Math.max(0, opts.test.value + dm() + st.mod);
  function render() {
    targetOut.textContent = String(target());
    const parts = [String(opts.test.value), signed(dm()) + " trudność"];
    if (st.mod) parts.push(signed(st.mod) + " modyfikator");
    sumOut.textContent = "(" + parts.join(" ") + ")";
  }

  const submitText = opts.kind === "request" ? "Zleć test" : "Rzuć k100";
  const dlg = h("dialog", { class: "parchment-dialog test-dialog" },
    h("h2", { text: opts.kind === "request" ? "Zleć test" : "Test" }),
    h("p", { class: "test-what" }, h("b", { text: opts.test.label }), opts.who ? " · " + opts.who : "", h("span", { class: "muted", text: " — wartość " + opts.test.value })),
    fixed ? h("p", { class: "notice-inline", text: "Trudność, modyfikator i tryb ustalił Mistrz Gry." }) : null,
    h("div", { class: "field-label", text: "Trudność" }), diff.el,
    opts.isGM && !fixed ? h("label", { class: "custom-row" }, h("span", { text: "Własny modyfikator GM" }), customIn,
      h("small", { class: "muted", text: "na wyjątkowe okoliczności, np. −40 albo +50" })) : null,
    fixed && st.mod ? h("p", { class: "muted", text: "Modyfikator od Mistrza Gry: " + signed(st.mod) }) : null,
    h("div", { class: "field-label", text: opts.kind === "request" ? "Gracz rzuci w trybie" : "Tryb rzutu" }), mode.el,
    h("p", { class: "test-target" }, opts.kind === "request" ? "Gracz rzuci przeciw: " : "Rzucasz przeciw: ", targetOut, " ", sumOut),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => {
        dlg.close();
        opts.onSubmit({ diff: diff.get(), dm: dm(), mod: st.mod, target: target(), mode: mode.get() });
      } }, submitText)));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
  render();
  dlg.showModal();
  return dlg;
}
