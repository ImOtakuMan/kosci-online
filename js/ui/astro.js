// Panel astrologiczny: znak gwiezdny, który świeci nad światem podczas sesji.
// Mistrz Gry losuje go (k20, jak w pomocy dla graczy) albo wybiera ręcznie; gracze widzą podgląd.
// Dane: lobbies/{kod}/astro/cur (aktywny znak) i astro/hist (historia), zostają w bazie między sesjami.

import { h, toast } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { STAR_SIGNS, starSign } from "../starsigns.js";
import { WHEEL_MS } from "./star-overlay.js";

const HISTORY = 40;

function when(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const p = (x) => String(x).padStart(2, "0");
  return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + ", " + p(d.getHours()) + ":" + p(d.getMinutes());
}

function d20() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % 20) + 1;
}

// Obraz znaku jako „ryt” na pergaminie (maska obrazu w kolorze tuszu); gdy grafiki brak, numer.
export function sigil(sign, cls = "") {
  const el = h("span", { class: "sigil-ink " + cls, "aria-hidden": "true" }, h("b", { text: String(sign.n) }));
  const img = new Image();
  img.onload = () => {
    el.style.setProperty("--sigil", "url('" + sign.img + "')");
    el.classList.add("has-img");
  };
  img.src = sign.img;
  return el;
}

export function openAstro(fb, session) {
  const existing = getWindow("astro");
  if (existing) { existing.restore(); return existing; }
  const { db } = fb;
  const ref = (p) => session.ref("astro" + (p ? "/" + p : ""));
  const isGM = () => session.isGM;
  const curBox = h("div", { class: "astro-cur" });
  const histList = h("ol", { class: "astro-hist" });
  const grid = h("div", { class: "astro-grid", hidden: true });
  const status = h("p", { class: "muted small astro-status" });
  let cur = null;
  let rolling = false;

  const rollBtn = h("button", { type: "button", class: "btn primary", onclick: drawSign }, "Wylosuj znak (k20)");
  const pickBtn = h("button", { type: "button", class: "btn", onclick: () => { grid.hidden = !grid.hidden; pickBtn.classList.toggle("on", !grid.hidden); } }, "Wybierz ręcznie");
  const offBtn = h("button", { type: "button", class: "btn ghost", onclick: () => session.clearStar().catch((e) => toast(e.message, "err")) }, "Zgaś znak");
  const controls = h("div", { class: "row astro-controls" }, rollBtn, pickBtn, offBtn);

  grid.append(...STAR_SIGNS.map((s) => h("button", {
    type: "button", class: "astro-pick", title: s.desc,
    onclick: () => choose(s.n, "wybor"),
  }, sigil(s), h("span", { class: "astro-pick-name", text: s.n + ". " + s.name }))));

  function choose(n, how) {
    grid.hidden = true;
    pickBtn.classList.remove("on");
    return session.setStar(n, how).catch((e) => toast("Nie udało się zapisać znaku: " + e.message, "err"));
  }

  // Losowanie: wynik zapisuje się od razu, a wszyscy przy stole oglądają koło zodiaku.
  // Okno się zamyka, żeby Mistrz Gry też widział koło; wynik pokaże stół.
  async function drawSign() {
    if (rolling) return;
    if (cur && cur.how === "los" && Date.now() - cur.ts < WHEEL_MS) { toast("Koło zodiaku jeszcze się obraca."); return; }
    rolling = true;
    rollBtn.disabled = true;
    await choose(d20(), "los");
    win.close();
  }

  function renderCur(rec, shuffling = false) {
    const sign = rec && starSign(rec.n);
    if (!sign) {
      curBox.replaceChildren(h("p", { class: "astro-none" }, "Nad światem nie świeci teraz żaden znak."));
      return;
    }
    if (shuffling) { // bez zdradzania wyniku, zanim koło stanie
      curBox.replaceChildren(h("span", { class: "sigil-ink big shuffling" }, h("b", { text: "?" })),
        h("div", { class: "astro-text" }, h("h3", { text: "Gwiazdy się przesuwają…" }), h("p", { class: "astro-meta", text: "Koło zodiaku obraca się na stole." })));
      return;
    }
    curBox.replaceChildren(
      sigil(sign, "big" + (shuffling ? " shuffling" : "")),
      h("div", { class: "astro-text" },
        h("h3", { text: sign.name }),
        h("p", { class: "astro-meta", text: shuffling ? "Koło gwiazd się obraca… (patrz na stół)" : (rec.how === "los" ? "Wylosowany (k20: " + sign.n + ")" : "Wybrany przez Mistrza Gry") + (rec.ts ? " · " + when(rec.ts) : "") }),
        shuffling ? null : h("p", { class: "astro-desc", text: sign.desc }),
        shuffling ? null : h("dl", { class: "astro-props" },
          h("dt", { text: "Domena" }), h("dd", { text: sign.trait }),
          h("dt", { text: "Patronat" }), h("dd", { text: sign.patron }),
          h("dt", { text: "Na niebie" }), h("dd", { text: sign.sky }),
          h("dt", { text: "Góruje" }), h("dd", { text: sign.season }),
          h("dt", { text: "Numer" }), h("dd", { text: sign.n + " na k20" }))));
  }

  function renderHist(val) {
    const rows = Object.values(val || {}).filter((r) => r && starSign(r.n)).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    histList.replaceChildren(...rows.map((r) => h("li", {},
      h("span", { class: "astro-hist-when", text: when(r.ts) }),
      h("b", { text: starSign(r.n).name }),
      h("span", { class: "muted", text: r.how === "los" ? "los" : "wybór" }))));
    if (!rows.length) histList.append(h("li", { class: "muted" }, "Jeszcze nic nie wylosowano."));
  }

  function renderRole() {
    controls.hidden = !isGM();
    status.textContent = isGM()
      ? "Znak widzą wszyscy gracze: żar wypala go w deskach po obu bokach stołu."
      : "Znak wybiera Mistrz Gry. Ty widzisz, co świeci nad światem.";
    if (!isGM()) grid.hidden = true;
  }

  const body = h("div", { class: "astro" },
    status, curBox, controls, grid,
    h("h4", { class: "astro-h", text: "Historia znaków" }), histList);

  const unsubs = [];
  const win = openWindow({
    id: "astro", title: "Znaki gwiezdne", icon: "noc", body, width: 620, height: 640,
    onClose: () => { unsubs.forEach((u) => u()); session.removeEventListener("change", renderRole); },
  });

  renderRole();
  session.addEventListener("change", renderRole);
  // nowy wylosowany znak: najpierw „koło się obraca”, wynik dopiero, gdy koło na stole stanie
  let first = true, waitT = 0;
  unsubs.push(db.onValue(ref("cur"), (s) => {
    const prev = cur;
    cur = s.val();
    clearTimeout(waitT);
    const fresh = !first && cur && cur.how === "los" && (!prev || prev.ts !== cur.ts);
    first = false;
    if (fresh) {
      renderCur({ n: cur.n, how: "los" }, true);
      waitT = setTimeout(() => renderCur(cur), WHEEL_MS - 1200);
    } else renderCur(cur);
  }, () => renderCur(null)));
  const q = db.query(ref("hist"), db.orderByChild("ts"), db.limitToLast(HISTORY));
  unsubs.push(db.onValue(q, (s) => renderHist(s.val()), () => renderHist(null)));
  return win;
}
