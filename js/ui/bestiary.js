// Okno bestiariusza (lista potworów + edycja) i karta potwora w walce.

import { h, toast, confirmBox } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import * as W from "../systems/wfrp4.js";
import { CHAR_KEYS, normalizeMonster, monsterDamage, bonusOf } from "../bestiary.js";

const CH_NAME = Object.fromEntries(W.CHARS);
const blankMonster = () => normalizeMonster({ name: "Nowy potwór", ch: Object.fromEntries(CHAR_KEYS.map((k) => [k, 30])), wounds: 10, weapons: [{ name: "Broń ręczna", dmg: "+BS+4" }], skills: [{ name: "Unik", value: 30 }] });

// ---------- okno bestiariusza ----------

export function openBestiary(bestiary) {
  bestiary.start();
  let picked = null; // id
  let draft = null; // edytowany potwór
  const list = h("div", { class: "best-list" });
  const editor = h("div", { class: "best-editor" });
  const body = h("div", { class: "best-body" }, h("div", { class: "best-side" },
    h("button", { type: "button", class: "btn small primary", onclick: () => select(null, blankMonster()) }, "+ Nowy potwór"), list), editor);

  function renderList() {
    const all = bestiary.all();
    const own = all.filter((x) => !x.preset);
    const pre = all.filter((x) => x.preset);
    const item = ({ id, preset, m }) => h("button", { type: "button", class: "best-item" + (id === picked ? " on" : ""), onclick: () => select(id) },
      h("span", { class: "npc-token", text: m.name[0] || "?" }),
      h("span", { class: "best-item-text" }, h("strong", { text: m.name }), h("small", { text: (m.kind ? m.kind + " · " : "") + "WW " + m.ch.WW + " · Żyw " + m.wounds })));
    list.replaceChildren(
      h("div", { class: "field-label", text: "Moje potwory" }),
      own.length ? h("div", { class: "best-group" }, ...own.map(item)) : h("p", { class: "muted small", text: "Jeszcze pusto. Stwórz nowego albo skopiuj gotowy przykład." }),
      h("div", { class: "field-label", text: "Gotowe przykłady" }),
      h("div", { class: "best-group" }, ...pre.map(item)));
  }

  function select(id, fresh) {
    picked = id;
    draft = fresh || bestiary.get(id);
    renderList();
    renderEditor();
  }

  function renderEditor() {
    if (!draft) {
      editor.replaceChildren(h("div", { class: "best-empty" },
        h("h3", { text: "Bestiariusz" }),
        h("p", { text: "Tu tworzysz potwory i BN-y do walki. Zapisują się na Twoim koncie, więc są dostępne w każdej kampanii, którą prowadzisz." }),
        h("p", { text: "W walce: Narzędzia GM → „Zacznij walkę…” → „Dodaj z bestiariusza”. Kliknięcie potwora w kolejce walki otwiera jego kartę z atakiem, obroną, obrażeniami i Żywotnością." })));
      return;
    }
    const isPreset = !!(picked && picked.startsWith("p-"));
    const m = draft;
    const txt = (val, set, attrs = {}) => { const el = h("input", { type: "text", value: val, ...attrs }); el.addEventListener("input", () => set(el.value)); return el; };
    const num = (val, set, attrs = {}) => { const el = h("input", { type: "number", value: String(val), min: "0", max: "150", ...attrs }); el.addEventListener("input", () => set(Number(el.value) || 0)); return el; };

    const weapons = h("div", { class: "best-rows" });
    const renderWeapons = () => weapons.replaceChildren(...m.weapons.map((w, i) => h("div", { class: "best-row" },
      txt(w.name, (v) => (w.name = v), { placeholder: "Nazwa broni", maxlength: "40" }),
      txt(w.dmg, (v) => { w.dmg = v; dmgOut[i].textContent = show(v); }, { placeholder: "+BS+4", maxlength: "16", class: "short" }),
      dmgOut[i] = h("small", { class: "muted", text: show(w.dmg) }),
      h("button", { type: "button", class: "btn small ghost", title: "Usuń", onclick: () => { m.weapons.splice(i, 1); renderWeapons(); } }, "✕"))),
      h("button", { type: "button", class: "btn small", onclick: () => { m.weapons.push({ name: "", dmg: "+BS+4" }); renderWeapons(); } }, "+ Broń"));
    const dmgOut = [];
    const show = (d) => { const v = monsterDamage(m, d); return v === null ? "?" : "= " + v; };
    const skills = h("div", { class: "best-rows" });
    const renderSkills = () => skills.replaceChildren(...m.skills.map((s, i) => h("div", { class: "best-row" },
      txt(s.name, (v) => (s.name = v), { placeholder: "np. Unik", maxlength: "30" }),
      num(s.value, (v) => (s.value = v), { class: "short" }),
      h("button", { type: "button", class: "btn small ghost", title: "Usuń", onclick: () => { m.skills.splice(i, 1); renderSkills(); } }, "✕"))),
      h("button", { type: "button", class: "btn small", onclick: () => { m.skills.push({ name: "", value: 30 }); renderSkills(); } }, "+ Umiejętność"));
    renderWeapons();
    renderSkills();
    const notes = h("textarea", { rows: "3", maxlength: "500", placeholder: "Zachowanie, cechy specjalne, łupy…" });
    notes.value = m.notes;
    notes.addEventListener("input", () => (m.notes = notes.value));

    const save = async () => {
      if (!m.name.trim()) { toast("Podaj nazwę potwora."); return; }
      try {
        const id = await bestiary.save(isPreset ? null : picked, m);
        picked = id;
        draft = bestiary.get(id) || m;
        toast("Zapisano w bestiariuszu: " + m.name);
        renderList();
        renderEditor();
      } catch (e) { toast("Nie zapisano: " + e.message, "err"); }
    };

    editor.replaceChildren(...[
      isPreset ? h("p", { class: "notice-inline", text: "To gotowy przykład. Zmiany zapiszą się jako Twój nowy potwór." }) : null,
      h("div", { class: "best-head" },
        h("label", { class: "s-field" }, h("span", { text: "Nazwa" }), txt(m.name, (v) => (m.name = v), { maxlength: "40" })),
        h("label", { class: "s-field" }, h("span", { text: "Rodzaj" }), txt(m.kind, (v) => (m.kind = v), { maxlength: "30", placeholder: "np. Zielonoskóry" }))),
      h("table", { class: "s-ch best-ch" },
        h("thead", {}, h("tr", {}, ...CHAR_KEYS.map((k) => h("th", { title: CH_NAME[k], text: k })))),
        h("tbody", {}, h("tr", {}, ...CHAR_KEYS.map((k) => h("td", {}, num(m.ch[k], (v) => { m.ch[k] = v; weapons.querySelectorAll("small").forEach((el, i) => (el.textContent = show(m.weapons[i] && m.weapons[i].dmg))); })))))),
      h("div", { class: "best-head three" },
        h("label", { class: "s-field" }, h("span", { text: "Żywotność" }), num(m.wounds, (v) => (m.wounds = v), { max: "999" })),
        h("label", { class: "s-field" }, h("span", { text: "Punkty Pancerza" }), num(m.ap, (v) => (m.ap = v), { max: "30" })),
        h("label", { class: "s-field" }, h("span", { text: "Szybkość" }), num(m.move, (v) => (m.move = v), { max: "20" }))),
      h("div", { class: "field-label", text: "Broń (obrażenia jak w podręczniku: +BS+4)" }), weapons,
      h("div", { class: "field-label", text: "Umiejętności (wartość do testu)" }), skills,
      h("div", { class: "field-label", text: "Notatki" }), notes,
      h("div", { class: "row end" },
        !isPreset && picked ? h("button", { type: "button", class: "btn danger", onclick: async () => {
          if (!(await confirmBox("Usunąć „" + m.name + "” z bestiariusza?", "Usuń"))) return;
          bestiary.remove(picked).then(() => { select(null, null); draft = null; renderEditor(); }).catch((e) => toast(e.message, "err"));
        } }, "Usuń") : null,
        !isPreset && picked ? h("button", { type: "button", class: "btn", onclick: () => { picked = null; draft = normalizeMonster({ ...m, name: m.name + " (kopia)" }); renderList(); renderEditor(); } }, "Duplikuj") : null,
        h("button", { type: "button", class: "btn primary", onclick: save }, isPreset ? "Zapisz jako mój" : "Zapisz"))].filter(Boolean));
  }

  const onChange = () => renderList();
  bestiary.addEventListener("change", onChange);
  renderList();
  renderEditor();
  return openWindow({ id: "bestiary", title: "Bestiariusz Mistrza Gry", body, width: 980, height: 700, onClose: () => bestiary.removeEventListener("change", onChange) });
}

// ---------- karta potwora w walce (tylko GM) ----------
// Gracze nie widzą statystyk, Żywotności ani rzutów potwora: wszystkie jego rzuty są prywatnymi rzutami GM.
// Gracz dostaje tylko kartę z obrażeniami, które GM mu wyśle.
// o: { k, name, m, hp }; act: {
//   targets(): [{ uid, name }]            gracze w walce
//   test(t, diffId): Promise<wynik|null>  ukryty test k100, wynik W.resolve
//   damage(base): Promise<liczba|null>    ukryty rzut k10 + base
//   send(uid, info): Promise              karta obrażeń do gracza
//   setHp(v)
// }

// Lokacja trafienia z odwróconych cyfr rzutu na trafienie (WFRP 4).
export function hitLocation(roll) {
  const v = roll === 100 ? 0 : roll;
  const r = (v % 10) * 10 + Math.floor(v / 10);
  const x = r === 0 ? 100 : r;
  if (x <= 9) return "Głowa";
  if (x <= 24) return "Lewa ręka";
  if (x <= 44) return "Prawa ręka";
  if (x <= 79) return "Korpus";
  if (x <= 89) return "Lewa noga";
  return "Prawa noga";
}

export function openMonsterCard(o, act) {
  const id = "npc-" + o.k;
  const existing = getWindow(id);
  if (existing) { existing.front(); return existing; }
  const body = h("div", { class: "npc-card" });
  const win = openWindow({ id, title: o.name + " (widzisz tylko Ty)", body, width: 480, height: 600 });
  // stan ataku zostaje między odświeżeniami karty
  const atk = { target: "", weapon: 0, skill: "WW", diff: W.DEFAULT_DIFF, hit: null, dmg: null, busy: false };
  let cur = o;
  render();
  win.refresh = (n) => { cur = n; render(); };
  return win;

  function render() {
    const m = normalizeMonster(cur.m);
    const hp = Number.isFinite(cur.hp) ? cur.hp : m.wounds;
    const pct = Math.max(0, Math.min(1, hp / m.wounds));
    const weapons = m.weapons.length ? m.weapons : [{ name: "Bez broni", dmg: "+BS" }];
    if (atk.weapon >= weapons.length) atk.weapon = 0;
    const w = weapons[atk.weapon];
    const base = monsterDamage(m, w.dmg) ?? 0;
    const targets = act.targets();
    if (!targets.some((t) => t.uid === atk.target)) atk.target = targets[0] ? targets[0].uid : "";
    const targetName = (targets.find((t) => t.uid === atk.target) || {}).name || "";
    const skillVal = atk.skill === "US" ? m.ch.US : m.ch.WW;
    const target = Math.max(0, skillVal + W.difficulty(atk.diff)[2]);

    const sel = (value, options, onchange) => {
      const s = h("select", {}, ...options.map(([v, label]) => h("option", { value: String(v) }, label)));
      s.value = String(value);
      s.addEventListener("change", () => { onchange(s.value); render(); });
      return s;
    };
    const run = async (fn) => { if (atk.busy) return; atk.busy = true; render(); try { await fn(); } finally { atk.busy = false; render(); } };

    // krok 1: trafienie
    const rollHit = () => run(async () => {
      const r = await act.test({ label: (atk.skill === "US" ? "Strzelanie" : "Walka Wręcz") + " (" + w.name + ")", key: "ch:" + atk.skill, value: skillVal }, atk.diff);
      if (!r) return;
      atk.hit = { ...r, loc: hitLocation(r.roll) };
      atk.dmg = null;
    });
    // krok 2: obrażenia
    const rollDmg = () => run(async () => {
      const v = await act.damage(base, w.name);
      if (v !== null) atk.dmg = v;
    });
    const dmgIn = h("input", { type: "number", min: "0", max: "99", value: atk.dmg === null ? "" : String(atk.dmg), class: "npc-wound-in" });
    dmgIn.addEventListener("input", () => { atk.dmg = dmgIn.value === "" ? null : Math.round(Number(dmgIn.value)); });
    // krok 3: wysłanie
    const send = () => run(async () => {
      if (!atk.target) { toast("W walce nie ma gracza, któremu można wysłać obrażenia."); return; }
      if (!(atk.dmg >= 0)) { toast("Najpierw rzuć obrażenia albo wpisz liczbę."); return; }
      await act.send(atk.target, { from: cur.name, dmg: atk.dmg, loc: atk.hit ? atk.hit.loc : "", weapon: w.name });
      toast("Wysłano: " + targetName + " dostaje " + atk.dmg + " obrażeń.");
      atk.hit = null;
      atk.dmg = null;
    });

    const hit = atk.hit;
    const hitLine = hit ? h("div", { class: "npc-result " + (hit.success ? "ok" : "bad") },
      h("b", { text: hit.success ? "Trafienie!" : "Pudło" }),
      " " + hit.roll + " przeciw " + hit.target + ", " + (hit.sl >= 0 ? "+" : "") + hit.sl + " PS" + (hit.success ? " · lokacja: " + hit.loc : "")) : null;

    const testBtn = (label, key, value) => h("button", { type: "button", class: "npc-test", title: "Ukryty test: " + label, onclick: () => run(async () => {
      const r = await act.test({ label, key, value }, W.DEFAULT_DIFF);
      if (r) toast(cur.name + " · " + label + ": " + W.OUTCOME_TEXT[r.outcome] + " (" + r.roll + " przeciw " + r.target + ", " + (r.sl >= 0 ? "+" : "") + r.sl + " PS)");
    }) }, h("span", { text: label }), h("b", { text: String(value) }));

    body.replaceChildren(...[
      h("p", { class: "npc-secret muted", text: "🔒 Gracze nie widzą tej karty, Żywotności ani rzutów potwora. Dostają tylko obrażenia, które im wyślesz." }),
      h("div", { class: "npc-hp" },
        h("div", { class: "npc-hp-bar" }, h("i", { style: "width:" + Math.round(pct * 100) + "%;background:" + (pct > 0.5 ? "#5e9a2e" : pct > 0.25 ? "#d9a62a" : "#b3241a") })),
        h("div", { class: "row" },
          h("button", { type: "button", class: "btn small", onclick: () => act.setHp(hp - 1) }, "−1"),
          h("strong", { class: "npc-hp-val", text: "Żywotność " + hp + " / " + m.wounds }),
          h("button", { type: "button", class: "btn small", onclick: () => act.setHp(hp + 1) }, "+1"))),
      hp <= 0 ? h("p", { class: "npc-down", text: "Żywotność 0: rana krytyczna albo śmierć." }) : null,
      h("div", { class: "npc-meta muted", text: [m.kind, "BWt " + bonusOf(m, "Wt"), "PP " + m.ap, "Szybkość " + m.move].filter(Boolean).join(" · ") }),

      h("section", { class: "npc-attack" },
        h("h3", { text: "⚔ Atak" }),
        h("div", { class: "npc-attack-grid" },
          h("label", {}, h("span", { text: "Cel" }), targets.length ? sel(atk.target, targets.map((t) => [t.uid, t.name]), (v) => (atk.target = v)) : h("em", { class: "muted", text: "brak graczy w sesji" })),
          h("label", {}, h("span", { text: "Broń" }), sel(atk.weapon, weapons.map((x, i) => [i, x.name + " (" + x.dmg + ")"]), (v) => { atk.weapon = Number(v); atk.dmg = null; })),
          h("label", {}, h("span", { text: "Rzut" }), sel(atk.skill, [["WW", "Walka Wręcz " + m.ch.WW], ...(m.ch.US ? [["US", "Strzelanie " + m.ch.US]] : [])], (v) => (atk.skill = v))),
          h("label", {}, h("span", { text: "Trudność" }), sel(atk.diff, W.DIFFICULTIES.map(([d, n, dm]) => [d, n + " " + (dm > 0 ? "+" : "") + dm]), (v) => (atk.diff = v)))),
        h("div", { class: "npc-step" },
          h("span", { class: "npc-step-n", text: "1" }),
          h("button", { type: "button", class: "btn", disabled: atk.busy, onclick: rollHit }, "Rzuć na trafienie (" + target + ")"),
          hitLine),
        h("div", { class: "npc-step" },
          h("span", { class: "npc-step-n", text: "2" }),
          h("button", { type: "button", class: "btn", disabled: atk.busy, onclick: rollDmg }, "Rzuć obrażenia (k10+" + base + ")"),
          h("span", {}, "= ", dmgIn)),
        h("div", { class: "npc-step" },
          h("span", { class: "npc-step-n", text: "3" }),
          h("button", { type: "button", class: "btn primary", disabled: atk.busy || !atk.target, onclick: send }, "Wyślij obrażenia" + (targetName ? ": " + targetName : ""))),
        hit && !hit.success ? h("p", { class: "muted small", text: "Pudło, ale możesz rzucić obrażenia i tak (np. gdy gracz źle się bronił) albo zacząć od nowa." }) : null,
        h("p", { class: "muted small", text: "Gracz zobaczy tylko: kto go trafił, ile obrażeń i w którą lokację. Bonus Wytrzymałości i zbroję odejmuje sam." })),

      h("details", { class: "npc-chars" }, h("summary", { text: "Inne ukryte testy (obrona, cechy, umiejętności)" }),
        h("div", { class: "npc-tests" },
          ...m.skills.map((s) => testBtn(s.name, "npc", s.value)),
          ...CHAR_KEYS.map((k) => testBtn(CH_NAME[k], "ch:" + k, m.ch[k])))),
      m.notes ? h("p", { class: "npc-notes", text: m.notes }) : null].filter(Boolean));
  }
}
