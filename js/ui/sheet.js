// Interaktywna karta postaci WFRP 4 ed. Układ i sekcje jak w papierowym arkuszu
// (strona 1: postać, cechy, umiejętności, talenty; strona 2: broń, pancerz, wyposażenie, magia).
// Karta nie zapisuje sama: każda zmiana pola idzie do opts.onField(ścieżka, wartość),
// a listy do opts.onList(nazwa, tablica). Wartości liczone (sumy, żywotność, obciążenie)
// odświeżają się same. Kliknięcie cechy lub umiejętności wywołuje opts.onTest(...).

import { h } from "./dom.js";
import * as W from "../systems/wfrp4.js";

const LIST_ROWS = {
  adv: { name: "", ch: "Int", a: 0 },
  talents: { name: "", lvl: 1, desc: "" },
  weapons: { name: "", cat: "", enc: 0, range: "", dmg: "", qual: "" },
  armour: { name: "", loc: "", enc: 0, ap: 0, qual: "" },
  trappings: { name: "", enc: 0 },
  spells: { name: "", cn: "", range: "", target: "", dur: "", effect: "", ing: 0 },
};

const get = (obj, path) => path.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
function set(obj, path, v) {
  const ks = path.split(".");
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]] ??= {};
  o[ks.at(-1)] = v;
}

// opts: { record: {name, portrait, data}, editable, portraitURL(id), onField(path, v), onList(name, arr),
//         onTest({key,label,value}) | null, onDamage({label, base}) | null, testHint: string }
export function createSheet(opts) {
  let rec = { ...opts.record, data: W.normalize(opts.record.data) };
  const editable = !!opts.editable;
  const timers = {};
  const dirty = {}; // ścieżka → wartość czekająca na zapis
  const root = h("div", { class: "sheet" + (editable ? "" : " readonly") });
  const derivedEls = []; // [el, fn(derived, data) → text]

  // ---------- pola ----------

  function field(path, { type = "text", w = "", ph = "", area = false, num = false } = {}) {
    const isNum = num || type === "number";
    const el = area
      ? h("textarea", { rows: "3", "data-path": path, placeholder: ph })
      : h("input", { type: isNum ? "text" : type, inputmode: isNum ? "numeric" : null, "data-path": path, placeholder: ph, class: (isNum ? "num " : "") + w, autocomplete: "off", spellcheck: "false" });
    el.disabled = !editable;
    el.dataset.num = isNum ? "1" : "";
    el.addEventListener("input", () => {
      let v = el.value;
      if (isNum) {
        v = v.replace(/[^0-9-]/g, "");
        v = v === "" || v === "-" ? 0 : Math.max(-999, Math.min(9999, parseInt(v, 10)));
      }
      if (path === "@name") rec.name = String(v).slice(0, 40);
      else set(rec.data, path, v);
      refreshDerived();
      dirty[path] = path === "@name" ? rec.name : get(rec.data, path);
      clearTimeout(timers[path]);
      timers[path] = setTimeout(() => {
        const val = dirty[path];
        delete dirty[path];
        opts.onField(path, val);
      }, 450);
    });
    if (isNum) el.addEventListener("focus", () => el.select());
    return el;
  }

  function calc(fn, cls = "") {
    const el = h("output", { class: "calc " + cls });
    derivedEls.push([el, fn]);
    return el;
  }

  // komórka z wartością, którą można testować
  function testCell(key, fn) {
    const el = calc((x, d) => fn(x, d), "testable");
    el.dataset.test = key;
    if (opts.onTest) {
      el.tabIndex = 0;
      el.title = opts.testHint || "Kliknij, by wykonać test";
      const go = () => { const t = W.testable(rec.data, key); if (t) opts.onTest(t); };
      el.addEventListener("click", go);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    }
    return el;
  }

  // Pole „Mag”: włącza graczowi okno czarów przy stole.
  let mageIn = null;
  function mageBox() {
    mageIn = h("input", { type: "checkbox", class: "s-mage-in" });
    mageIn.disabled = !editable;
    mageIn.addEventListener("change", () => {
      set(rec.data, "info.mage", mageIn.checked);
      opts.onField("info.mage", mageIn.checked ? true : null);
    });
    return h("label", { class: "s-field s-mage", title: "Postać rzuca czary: przy stole pojawi się przycisk „Czary”" }, h("span", { text: "Mag" }), mageIn);
  }

  const box = (title, ...kids) => h("section", { class: "s-box" }, h("h3", { text: title }), ...kids);
  const lab = (text, el) => h("label", { class: "s-field" }, h("span", { text }), el);

  // ---------- strona 1 ----------

  const portrait = h("img", { class: "s-portrait", alt: "" });
  const head = h("div", { class: "s-head" },
    h("figure", { class: "s-figure" }, portrait),
    h("div", { class: "s-info" },
      lab("Imię", field("@name", { w: "wide" })),
      lab("Rasa", field("info.race")),
      lab("Klasa", field("info.class")),
      lab("Profesja", field("info.career")),
      lab("Poziom Profesji", field("info.careerLevel")),
      lab("Ścieżka Profesji", field("info.careerPath")),
      lab("Status", field("info.status")),
      lab("Wiek", field("info.age")),
      lab("Wzrost", field("info.height")),
      lab("Włosy", field("info.hair")),
      lab("Oczy", field("info.eyes")),
      mageBox()));

  const chTable = h("table", { class: "s-ch" },
    h("thead", {}, h("tr", {}, h("th"), ...W.CHARS.map(([k, n]) => h("th", { title: n, text: k })))),
    h("tbody", {},
      h("tr", {}, h("th", { text: "Początkowa" }), ...W.CHARS.map(([k]) => h("td", {}, field("ch." + k + ".i", { num: true })))),
      h("tr", {}, h("th", { text: "Rozwinięcia" }), ...W.CHARS.map(([k]) => h("td", {}, field("ch." + k + ".a", { num: true })))),
      h("tr", { class: "cur" }, h("th", { text: "Aktualna" }), ...W.CHARS.map(([k]) => h("td", {}, testCell("ch:" + k, (x) => x.ch[k]))))));

  // Okienko obrażeń: Bonus Siły + broń z karty, a obok przycisk ataku (k10 + te obrażenia).
  const damageList = h("div", { class: "s-dmg-list" });
  const damageBox = box("Obrażenia", damageList,
    h("p", { class: "s-dmg-hint", text: "Atak: k10 + obrażenia (Bonus Siły + broń). Broń dopisuje się w zakładce „Ekwipunek i magia”, np. obrażenia „+BS+4”." }));
  function renderDamage() {
    const rows = W.damageList(rec.data);
    const key = JSON.stringify(rows);
    if (damageList._key === key) return;
    damageList._key = key;
    damageList.replaceChildren(...rows.map((r) => h("div", { class: "s-dmg-row" },
      h("span", { class: "s-dmg-name", text: r.name }),
      h("span", { class: "s-dmg-how", text: r.how }),
      h("b", { class: "s-dmg-val", text: r.base === null ? "?" : String(r.base) }),
      opts.onDamage && r.base !== null
        ? h("button", { type: "button", class: "btn small s-dmg-roll", title: "Rzuć k10 + " + r.base, onclick: () => opts.onDamage({ label: r.name, base: r.base }) }, "⚔ Atak")
        : null)));
  }

  const side = h("div", { class: "s-side" },
    box("Szybkość",
      h("div", { class: "s-row3" },
        lab("Szybkość", field("move.sz", { num: true })),
        lab("Chód", calc((x) => x.walk)),
        lab("Bieg", calc((x) => x.run)))),
    box("Przeznaczenie",
      h("div", { class: "s-row2" },
        lab("Punkty Przeznaczenia", field("fate.fate", { num: true })),
        lab("Punkty Szczęścia", field("fate.fortune", { num: true })))),
    box("Bohater",
      h("div", { class: "s-row2" },
        lab("Punkty Bohatera", field("fate.resilience", { num: true })),
        lab("Punkty Determinacji", field("fate.resolve", { num: true }))),
      lab("Motywacja", field("fate.motivation"))),
    box("Doświadczenie",
      h("div", { class: "s-row3" },
        lab("Aktualne", field("xp.cur", { num: true })),
        lab("Wydane", field("xp.spent", { num: true })),
        lab("Suma", calc((x) => x.xpTotal)))),
    damageBox);

  const half = Math.ceil(W.BASIC_SKILLS.length / 2);
  const skillTable = (rows) => h("table", { class: "s-skills" },
    h("thead", {}, h("tr", {}, h("th", { text: "Nazwa" }), h("th", { text: "Cecha" }), h("th", { text: "Roz" }), h("th", { text: "Suma" }))),
    h("tbody", {}, ...rows.map(([k, n, c]) => h("tr", {},
      h("td", {}, k === "bbx" ? h("span", { class: "spec" }, "Broń Biała (", field("bbxName", { w: "tiny", ph: "…" }), ")") : n),
      h("td", { class: "c" }, h("span", { title: W.CHAR_NAME[c], text: "(" + c + ")" }), " ", calc((x) => x.ch[c], "mini")),
      h("td", {}, field("basic." + k, { num: true })),
      h("td", {}, testCell("sk:" + k, (x) => x.skills[k]))))));

  // ---------- listy ----------

  const lists = {};
  function listSection(name, title, columns, { test = false } = {}) {
    const tbody = h("tbody");
    const addBtn = editable ? h("button", { type: "button", class: "btn small s-add", onclick: () => {
      const arr = [...rec.data[name], { ...LIST_ROWS[name] }];
      rec.data[name] = arr;
      opts.onList(name, arr);
      renderList(name);
    } }, "+ Dodaj") : null;
    const table = h("table", { class: "s-list s-" + name },
      h("thead", {}, h("tr", {}, ...columns.map((c) => h("th", { text: c[1] })), test ? h("th", { text: "Suma" }) : null, editable ? h("th") : null)),
      tbody);
    lists[name] = { tbody, columns, test, len: -1 };
    return box(title, table, addBtn);
  }

  function renderList(name) {
    const L = lists[name];
    const arr = rec.data[name];
    L.len = arr.length;
    L.tbody.replaceChildren(...arr.map((row, i) => h("tr", {},
      ...L.columns.map(([k, , o]) => h("td", {}, k === "ch"
        ? chSelect(name + "." + i + ".ch")
        : field(name + "." + i + "." + k, o || {}))),
      L.test ? h("td", {}, testCell("adv:" + i, (x) => x.adv[i])) : null,
      editable ? h("td", {}, h("button", { type: "button", class: "s-del", title: "Usuń wiersz", onclick: () => {
        const arr2 = rec.data[name].filter((_, j) => j !== i);
        rec.data[name] = arr2;
        opts.onList(name, arr2);
        renderList(name);
      } }, "✕")) : null)));
    if (!arr.length) L.tbody.append(h("tr", { class: "empty" }, h("td", { colspan: "9", text: editable ? "Pusto. Kliknij „+ Dodaj”." : "Pusto." })));
    fillFields(L.tbody);
    refreshDerived();
  }

  function chSelect(path) {
    const sel = h("select", { "data-path": path }, ...W.CHARS.map(([k, n]) => h("option", { value: k, title: n }, k)));
    sel.disabled = !editable;
    sel.addEventListener("change", () => { set(rec.data, path, sel.value); refreshDerived(); opts.onField(path, sel.value); });
    return sel;
  }

  const page1 = h("div", { class: "s-page" },
    head,
    h("div", { class: "s-grid2" }, box("Cechy", chTable), side),
    h("div", { class: "s-grid2 even" }, box("Umiejętności podstawowe", skillTable(W.BASIC_SKILLS.slice(0, half))), box("Umiejętności podstawowe", skillTable(W.BASIC_SKILLS.slice(half)))),
    listSection("adv", "Umiejętności zaawansowane i grupowe", [["name", "Nazwa", { w: "wide" }], ["ch", "Cecha"], ["a", "Roz", { num: true }]], { test: true }),
    listSection("talents", "Talenty", [["name", "Talent"], ["lvl", "Poziom", { num: true }], ["desc", "Opis", { w: "wide" }]]),
    h("div", { class: "s-grid2 even" },
      box("Ambicje", lab("Krótkoterminowa", field("amb.short", { area: true })), lab("Długoterminowa", field("amb.long", { area: true }))),
      box("Drużyna", lab("Nazwa drużyny", field("party.name")), lab("Ambicja krótkoterminowa", field("party.short")), lab("Ambicja długoterminowa", field("party.long")), lab("Członkowie drużyny", field("party.members")))));

  // ---------- strona 2 ----------

  const ap = (k, n) => lab(n, field("ap." + k, { num: true }));
  const page2 = h("div", { class: "s-page", hidden: true },
    listSection("weapons", "Broń", [["name", "Nazwa", { w: "wide" }], ["cat", "Kategoria"], ["enc", "Obc", { num: true }], ["range", "Zasięg"], ["dmg", "Obrażenia"], ["qual", "Cechy"]]),
    listSection("armour", "Pancerz", [["name", "Nazwa", { w: "wide" }], ["loc", "Lokacja"], ["enc", "Obc", { num: true }], ["ap", "PP", { num: true }], ["qual", "Cechy"]]),
    h("div", { class: "s-grid2" },
      box("Punkty pancerza",
        h("div", { class: "s-ap" }, ap("head", "Głowa"), ap("larm", "Lewa ręka"), ap("rarm", "Prawa ręka"), ap("body", "Korpus"), ap("lleg", "Lewa noga"), ap("rleg", "Prawa noga"), ap("shield", "Tarcza")),
        h("table", { class: "s-loc" }, h("tbody", {}, ...W.HIT_LOCATIONS.map(([r, n]) => h("tr", {}, h("td", { text: r }), h("td", { text: n })))))),
      h("div", {},
        box("Żywotność",
          h("div", { class: "s-row3" },
            lab("BS", calc((x) => x.BS)), lab("BWt × 2", calc((x) => x.BWt * 2)), lab("BSW", calc((x) => x.BSW))),
          h("div", { class: "s-row3" },
            lab("Twardziel (poziom)", field("wounds.hardy", { num: true })),
            lab("Żywotność", calc((x) => x.wounds, "big")),
            lab("Obecna", field("wounds.cur", { num: true }))),
          h("div", { class: "s-row2" },
            lab("Żywotność ręcznie", field("wounds.max", { num: true })),
            h("small", { class: "muted s-note", text: "Puste = liczona z cech. Wpisz liczbę, by ją nadpisać." }))),
        box("Zamożność",
          h("div", { class: "s-row3" }, lab("ZK", field("wealth.zk", { num: true })), lab("S", field("wealth.s", { num: true })), lab("P", field("wealth.p", { num: true })))))),
    h("div", { class: "s-grid2" },
      listSection("trappings", "Wyposażenie", [["name", "Nazwa", { w: "wide" }], ["enc", "Obc", { num: true }]]),
      box("Obciążenie",
        h("div", { class: "s-row3" },
          lab("Broń", calc((x) => x.enc.weapons)), lab("Pancerz", calc((x) => x.enc.armour)), lab("Wyposażenie", calc((x) => x.enc.trappings))),
        h("div", { class: "s-row2" },
          lab("Max Obc (BS + BWt)", calc((x) => x.enc.max)),
          lab("Suma", calc((x) => x.enc.total + (x.enc.total > x.enc.max ? " — przeciążenie!" : ""), "big"))))),
    listSection("spells", "Czary i modlitwy", [["name", "Nazwa"], ["cn", "PC"], ["range", "Zasięg"], ["target", "Cel"], ["dur", "Czas trwania"], ["effect", "Efekt", { w: "wide" }], ["ing", "Skł.", { num: true }]]),
    h("div", { class: "s-grid2 even" },
      box("Psychologia", field("psych", { area: true })),
      box("Zepsucie i mutacje", lab("Punkty Grzechu", field("sin", { num: true })), field("corruption", { area: true }))),
    box("Notatki", field("notes", { area: true })));

  const tabs = h("div", { class: "s-tabs" });
  const pages = [["Postać", page1], ["Ekwipunek i magia", page2]];
  function showPage(i) {
    pages.forEach(([, p], j) => (p.hidden = i !== j));
    tabs.replaceChildren(...pages.map(([n], j) => h("button", { type: "button", class: i === j ? "on" : "", onclick: () => showPage(j) }, n)));
  }
  showPage(0);
  root.append(tabs, page1, page2);

  // ---------- wypełnianie i odświeżanie ----------

  function fillFields(scope) {
    scope.querySelectorAll("[data-path]").forEach((el) => {
      if (el === root.ownerDocument.activeElement) return;
      const p = el.dataset.path;
      const v = p === "@name" ? rec.name : get(rec.data, p);
      const s = v === undefined || v === null ? "" : String(v);
      if (el.value !== s) el.value = s;
    });
  }

  function refreshDerived() {
    renderDamage();
    const x = W.derived(rec.data);
    for (const [el, fn] of derivedEls) {
      if (!el.isConnected && root.isConnected) continue; // pomiń stare komórki z przebudowanych list
      const v = String(fn(x, rec.data));
      if (el.textContent !== v) el.textContent = v;
    }
  }

  function update(record) {
    rec = { ...record, data: W.normalize(record.data) };
    // zmiany, które jeszcze czekają na zapis, mają pierwszeństwo przed stanem z serwera
    for (const [p, v] of Object.entries(dirty)) { if (p === "@name") rec.name = v; else set(rec.data, p, v); }
    portrait.src = opts.portraitURL(rec.portrait);
    for (const name of Object.keys(lists)) {
      if (lists[name].len !== rec.data[name].length || !root.contains(root.ownerDocument.activeElement)) renderList(name);
    }
    fillFields(root);
    if (mageIn) mageIn.checked = !!rec.data.info.mage;
    refreshDerived();
  }

  // Podświetla testowaną cechę/umiejętność kolorem wyniku (success, fail, crit, fumble).
  // luck: "lucky" | "unlucky" | "" — przy Szczęściu i Pechu komórka dostaje dodatkowy efekt.
  function highlight(key, outcome, ms = 7000, luck = "") {
    root.querySelectorAll('[data-test="' + CSS.escape(key) + '"]').forEach((el) => flash(el, outcome, ms, luck));
  }

  // Zwykły rzut k100: każda wartość na karcie (cechy i umiejętności) świeci tak, jakby to był
  // test przeciw niej: zielono sukces, czerwono porażka, złoto i ciemnoczerwono przy dublecie.
  function hint(value, ms = 7000) {
    root.querySelectorAll("[data-test]").forEach((el) => {
      const t = W.testable(rec.data, el.dataset.test);
      if (!t || !(t.value > 0)) return;
      flash(el, W.resolve(value, t.value).outcome, ms, W.luckOf(value));
    });
  }

  function flash(el, cls, ms, luck = "") {
    el.classList.remove("hl-success", "hl-fail", "hl-crit", "hl-fumble", "hl-hint-ok", "hl-hint-bad", "hl-lucky", "hl-unlucky");
    void el.offsetWidth;
    el.classList.add("hl-" + cls);
    if (luck) el.classList.add("hl-" + luck);
    clearTimeout(el._hl);
    el._hl = setTimeout(() => el.classList.remove("hl-" + cls, "hl-lucky", "hl-unlucky"), ms);
  }

  update(rec);
  return { el: root, update, highlight, hint, get record() { return rec; } };
}
