// Tacka z kośćmi: graficzne kości, pula przygotowywanego rzutu z licznikami,
// modyfikator (co 10), tryb rzutu i własny zapis. Testy cech i umiejętności idą z karty postaci.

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
  // skórki z mieszanymi kolorami: dodatkowa warstwa po skosie
  const mix = skin.mix && skin.mix.length
    ? `<linearGradient id="${gid}m" x1="0" y1="0" x2="1" y2="1">` + skin.mix.map((c, i) => `<stop offset="${skin.mix.length === 1 ? 0.5 : (i / (skin.mix.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join("") + `</linearGradient>`
    : "";
  svg.innerHTML =
    `<defs><radialGradient id="${gid}" cx="35%" cy="30%" r="80%">` +
    `<stop offset="0" stop-color="${skin.fill[0]}"/><stop offset=".55" stop-color="${skin.fill[1]}"/><stop offset="1" stop-color="${skin.fill[2]}"/>` +
    `</radialGradient>${mix}</defs>` +
    `<path d="${d}" fill="url(#${gid})" stroke="${skin.edge}" stroke-width="2.4" stroke-linejoin="round"/>` +
    (mix ? `<path d="${d}" fill="url(#${gid}m)" opacity=".8"/>` : "") +
    `<text x="32" y="${sides === 4 ? 41 : sides === 10 || sides === 100 ? 33 : 37}" text-anchor="middle" dominant-baseline="middle" ` +
    `font-family="Cinzel, Georgia, serif" font-weight="700" font-size="${String(text).length > 2 ? 14 : 18}" fill="${ink}" ` +
    `stroke="${skin.inkHalo}" stroke-width="2" paint-order="stroke">${text}</text>`;
  return svg;
}

// opts: { skin(): id, isGM(): bool, blocked(): null | "all" | "me", onRoll(expr, mode, extra) → Promise }
export function createTray(root, opts) {
  // Zestaw kości i modyfikator zostają po rzucie (także po odświeżeniu strony),
  // zmienia je tylko sam gracz.
  const KEY = "kosci.tray";
  const pool = Object.fromEntries(DICE_TYPES.map((s) => [s, 0]));
  const st = { mod: 0, mode: "public" };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved) {
      for (const s of DICE_TYPES) pool[s] = Math.max(0, Math.min(30, saved.pool?.[s] | 0));
      st.mod = Math.max(-60, Math.min(60, saved.mod | 0));
    }
  } catch {}
  const remember = () => { try { localStorage.setItem(KEY, JSON.stringify({ pool, mod: st.mod })); } catch {} };

  const diceRow = h("div", { class: "dice-row" });
  const poolRow = h("div", { class: "pool" });
  const rollBtn = h("button", { type: "button", class: "btn primary roll-btn" });
  const modOut = h("output");
  const modeSeg = h("div", { class: "seg mode-seg", role: "group", "aria-label": "Tryb rzutu" });
  const exprIn = h("input", { autocomplete: "off", spellcheck: "false", placeholder: "Własny rzut: 2k6+1k8+3, k%, 1k100" });
  const error = h("p", { class: "error", hidden: true });
  const lockNote = h("p", { class: "tray-lock", hidden: true, role: "status" });
  const exprBtn = h("button", { type: "submit", class: "btn" }, "Rzuć");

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
    ? [["public", "Publiczny", "Wszyscy widzą wynik"], ["private", "Prywatny", "Rzut i wynik widzisz tylko Ty"]]
    : [["public", "Publiczny", "Wszyscy widzą wynik"], ["private", "Prywatny", "Wynik widzisz Ty i Mistrz Gry"], ["hidden", "Ukryty", "Wynik zobaczy tylko GM, nawet Ty go nie poznasz"]];

  function buildExpr() {
    const parts = [];
    for (const s of DICE_TYPES) {
      if (!pool[s]) continue;
      parts.push(pool[s] + "k" + s);
    }
    if (!parts.length) return "";
    let e = parts.join("+");
    if (st.mod) e += (st.mod > 0 ? "+" : "") + st.mod;
    return e;
  }

  function render() {
    remember();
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

    const e = buildExpr();
    let pretty = "";
    try { pretty = e ? formatExpr(parseExpr(e)) : ""; } catch { pretty = e; }
    rollBtn.textContent = pretty ? "Rzuć " + pretty : "Rzuć";
    const blocked = opts.blocked ? opts.blocked() : null;
    rollBtn.disabled = !e || !!blocked;
    exprBtn.disabled = !!blocked;
    rollBtn.classList.toggle("hidden-mode", st.mode !== "public");
    root.classList.toggle("is-locked", !!blocked);
    lockNote.hidden = !blocked;
    lockNote.textContent = blocked === "me"
      ? "Mistrz Gry zablokował Twoje rzuty. Wybrane kości czekają, aż je odblokuje."
      : "Stół zablokowany: Mistrz Gry wstrzymał rzuty graczy.";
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
    if (e) await doRoll(e);
  });

  const exprForm = h("form", { class: "expr", onsubmit: async (e) => {
    e.preventDefault();
    if (await doRoll(exprIn.value.trim())) exprIn.select();
  } }, exprIn, exprBtn);

  root.replaceChildren(
    diceRow,
    h("div", { class: "pool-line" },
      poolRow,
      h("div", { class: "stepper", "aria-label": "Modyfikator" },
        h("span", { text: "Mod" }),
        h("button", { type: "button", onclick: () => { st.mod = Math.max(-60, st.mod - 10); render(); } }, "−"),
        modOut,
        h("button", { type: "button", onclick: () => { st.mod = Math.min(60, st.mod + 10); render(); } }, "+")),
      h("button", { type: "button", class: "btn small ghost", onclick: () => {
        for (const s of DICE_TYPES) pool[s] = 0;
        st.mod = 0;
        render();
      } }, "Wyczyść")),
    h("div", { class: "options" },
      modeSeg,
      rollBtn),
    h("div", { class: "tray-bottom" }, exprForm),
    lockNote,
    error);
  render();
  return { refresh: render };
}
