// Tacka z kośćmi: graficzne kości, pula przygotowywanego rzutu z licznikami,
// modyfikator, przewaga/utrudnienie, próg sukcesu, tryb rzutu i test procentowy WFRP.

import { h } from "./dom.js";
import { DICE_TYPES, shapePoints, parseExpr, formatExpr } from "../dice.js";
import { skinById } from "../skins.js";

const LABEL = { 4: "k4", 6: "k6", 8: "k8", 10: "k10", 12: "k12", 20: "k20", 100: "k100" };

export function dieSVG(sides, skin, text) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("aria-hidden", "true");
  const gid = "g" + Math.random().toString(36).slice(2, 8);
  const pts = shapePoints(sides === 100 ? 10 : sides);
  const d = sides === 6
    ? "M12 8h40a4 4 0 0 1 4 4v40a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z"
    : "M" + pts.map(([x, y]) => (32 + x * 25).toFixed(1) + " " + (33 + y * 25).toFixed(1)).join("L") + "Z";
  const ink = skin.ink;
  svg.innerHTML =
    `<defs><radialGradient id="${gid}" cx="35%" cy="30%" r="80%">` +
    `<stop offset="0" stop-color="${skin.fill[0]}"/><stop offset=".55" stop-color="${skin.fill[1]}"/><stop offset="1" stop-color="${skin.fill[2]}"/>` +
    `</radialGradient></defs>` +
    `<path d="${d}" fill="url(#${gid})" stroke="${skin.edge}" stroke-width="2.4" stroke-linejoin="round"/>` +
    `<text x="32" y="${sides === 4 ? 41 : sides === 10 || sides === 100 ? 33 : 37}" text-anchor="middle" dominant-baseline="middle" ` +
    `font-family="Cinzel, Georgia, serif" font-weight="700" font-size="${String(text).length > 2 ? 14 : 18}" fill="${ink}" ` +
    `stroke="${skin.inkHalo}" stroke-width="2" paint-order="stroke">${text}</text>`;
  return svg;
}

// opts: { skin(): id, isGM(): bool, onRoll(expr, mode, extra) → Promise }
export function createTray(root, opts) {
  const pool = Object.fromEntries(DICE_TYPES.map((s) => [s, 0]));
  const st = { mod: 0, adv: "", target: "", mode: "public" };

  const diceRow = h("div", { class: "dice-row" });
  const poolRow = h("div", { class: "pool" });
  const rollBtn = h("button", { type: "button", class: "btn primary roll-btn" });
  const modOut = h("output");
  const modeSeg = h("div", { class: "seg mode-seg", role: "group", "aria-label": "Tryb rzutu" });
  const advSeg = h("div", { class: "seg", role: "group", "aria-label": "Przewaga" });
  const targetSel = h("select", {},
    h("option", { value: "" }, "—"), ...[2, 3, 4, 5, 6].map((n) => h("option", { value: String(n) }, n + "+")));
  const skillIn = h("input", { type: "number", min: "1", max: "100", placeholder: "45", class: "skill-in", "aria-label": "Wartość umiejętności" });
  const exprIn = h("input", { autocomplete: "off", spellcheck: "false", placeholder: "Własny rzut: 2k6+1k8+3, 2k20kh1, 10k6>=4" });
  const error = h("p", { class: "error", hidden: true });

  const buttons = {};
  for (const s of DICE_TYPES) {
    const badge = h("span", { class: "badge", hidden: true });
    const b = h("button", {
      type: "button",
      class: "die-btn",
      title: "Dodaj " + LABEL[s] + " (prawy przycisk: odejmij)",
      onclick: () => { pool[s] = Math.min(30, pool[s] + 1); bump(b); render(); },
      oncontextmenu: (e) => { e.preventDefault(); if (pool[s]) { pool[s]--; render(); } },
    }, h("span", { class: "die-art" }), h("b", {}, LABEL[s]), badge);
    buttons[s] = { b, badge };
    diceRow.append(b);
  }

  function bump(el) {
    el.classList.remove("bump");
    void el.offsetWidth;
    el.classList.add("bump");
  }

  const modeOptions = () => opts.isGM()
    ? [["public", "Publiczny", "Wszyscy widzą wynik"], ["private", "Prywatny GM", "Rzut i wynik widzisz tylko Ty"]]
    : [["public", "Publiczny", "Wszyscy widzą wynik"], ["hidden", "Ukryty", "Wynik zobaczy tylko GM, nawet Ty go nie poznasz"]];

  function buildExpr() {
    const parts = [];
    for (const s of DICE_TYPES) {
      if (!pool[s]) continue;
      if (s === 20 && st.adv && pool[20] === 1) parts.push("2k20" + st.adv + "1");
      else parts.push(pool[s] + "k" + s);
    }
    if (!parts.length) return "";
    let e = parts.join("+");
    if (st.target) e += ">=" + st.target;
    else if (st.mod) e += (st.mod > 0 ? "+" : "") + st.mod;
    return e;
  }

  function render() {
    const skin = skinById(opts.skin());
    for (const s of DICE_TYPES) {
      const { b, badge } = buttons[s];
      b.querySelector(".die-art").replaceChildren(dieSVG(s, skin, s === 100 ? "%" : String(s)));
      badge.hidden = !pool[s];
      badge.textContent = "×" + pool[s];
      b.classList.toggle("picked", !!pool[s]);
    }
    poolRow.replaceChildren(...DICE_TYPES.filter((s) => pool[s]).map((s) => h("span", { class: "chip" },
      h("button", { type: "button", class: "chip-minus", title: "Odejmij jedną", onclick: () => { pool[s]--; render(); } }, "−"),
      h("span", { text: pool[s] + " × " + LABEL[s] }),
      h("button", { type: "button", class: "chip-x", title: "Usuń wszystkie " + LABEL[s], onclick: () => { pool[s] = 0; render(); } }, "✕"))));
    if (!poolRow.children.length) poolRow.append(h("span", { class: "pool-empty", text: "Kliknij kości powyżej, żeby przygotować rzut" }));

    modOut.textContent = (st.mod >= 0 ? "+" : "") + st.mod;
    const modes = modeOptions();
    if (!modes.some(([m]) => m === st.mode)) st.mode = "public";
    modeSeg.replaceChildren(...modes.map(([m, label, tip]) => h("button", {
      type: "button", class: (st.mode === m ? "on " : "") + m, title: tip,
      onclick: () => { st.mode = m; render(); },
    }, label)));
    advSeg.replaceChildren(...[["kh", "Przewaga", "k20: rzuć dwie, weź wyższą"], ["kl", "Utrudnienie", "k20: rzuć dwie, weź niższą"]].map(([v, label, tip]) => h("button", {
      type: "button", class: st.adv === v ? "on" : "", title: tip,
      onclick: () => { st.adv = st.adv === v ? "" : v; render(); },
    }, label)));
    targetSel.value = st.target;

    const e = buildExpr();
    let pretty = "";
    try { pretty = e ? formatExpr(parseExpr(e)) : ""; } catch { pretty = e; }
    rollBtn.textContent = pretty ? "Rzuć " + pretty : "Rzuć";
    rollBtn.disabled = !e;
    rollBtn.classList.toggle("hidden-mode", st.mode !== "public");
  }

  function showError(msg) {
    error.textContent = msg;
    error.hidden = !msg;
  }

  async function doRoll(expr, extra) {
    showError("");
    try {
      parseExpr(expr);
    } catch (e) { showError(e.message); return false; }
    try {
      await opts.onRoll(expr, st.mode, extra);
      return true;
    } catch (e) {
      showError("Nie udało się rzucić: " + e.message);
      return false;
    }
  }

  rollBtn.addEventListener("click", async () => {
    const e = buildExpr();
    if (e && (await doRoll(e))) {
      for (const s of DICE_TYPES) pool[s] = 0;
      render();
    }
  });
  targetSel.addEventListener("change", () => { st.target = targetSel.value; render(); });

  const wfrpForm = h("form", { class: "wfrp", onsubmit: (e) => {
    e.preventDefault();
    const skill = Math.round(Number(skillIn.value));
    if (!(skill >= 1 && skill <= 100)) { showError("Wpisz wartość umiejętności od 1 do 100."); skillIn.focus(); return; }
    localStorage.setItem("kosci.skill", String(skill));
    doRoll("1k100", { skill });
  } },
    h("span", { class: "wfrp-title", text: "Test procentowy" }),
    h("label", {}, "Umiejętność", skillIn),
    h("button", { type: "submit", class: "btn" }, "Testuj k100"));
  skillIn.value = localStorage.getItem("kosci.skill") || "";

  const exprForm = h("form", { class: "expr", onsubmit: async (e) => {
    e.preventDefault();
    if (await doRoll(exprIn.value.trim())) exprIn.select();
  } }, exprIn, h("button", { type: "submit", class: "btn" }, "Rzuć"));

  root.replaceChildren(
    diceRow,
    h("div", { class: "pool-line" },
      poolRow,
      h("div", { class: "stepper", "aria-label": "Modyfikator" },
        h("span", { text: "Mod" }),
        h("button", { type: "button", onclick: () => { st.mod = Math.max(-30, st.mod - 1); render(); } }, "−"),
        modOut,
        h("button", { type: "button", onclick: () => { st.mod = Math.min(30, st.mod + 1); render(); } }, "+")),
      h("button", { type: "button", class: "btn small ghost", onclick: () => {
        for (const s of DICE_TYPES) pool[s] = 0;
        Object.assign(st, { mod: 0, adv: "", target: "" });
        render();
      } }, "Wyczyść")),
    h("div", { class: "options" },
      modeSeg,
      advSeg,
      h("label", { class: "target" }, "Sukces od", targetSel),
      rollBtn),
    h("div", { class: "tray-bottom" }, wfrpForm, exprForm),
    error);
  render();
  return { refresh: render };
}
