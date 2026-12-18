// Okno czarów dla postaci z zaznaczonym polem „Mag” na karcie (zasady z pliku „Rzucanie czarów”).
// Czary bierze z karty (sekcja „Czary i modlitwy”, PC i składniki) plus trzy Sztuczki.
// Rzut na czar to test Języka Magicznego, splatanie to test Splatania Magii; oba idą zwykłą drogą
// rzutów (kości na stole, kronika), a okno samo pilnuje skutków: zebranych PS ze splatania
// (data/magic na karcie) i licznika składników przy czarze.

import { h, ico } from "./dom.js";
import * as W from "../systems/wfrp4.js";
import { difficultyPicker, modePicker } from "./test-dialog.js";
import { openWindow, getWindow } from "./window.js";

const ING_HINT = "Składniki dla Ulgu: szczypta sadzy, popiół ze spalonego listu, pióro kruka, kawałek czarnego jedwabiu, odłamek lusterka, wylinka węża.";

// opts: { store (SheetStore własnej karty), roll(t, o, spell) → Promise<roll|null>, toast(text, kind) }
export function openSpells(opts) {
  if (getWindow("spells")) { getWindow("spells").restore(); return; }
  let d = null;
  let busy = false;
  const useIng = new Map(); // nazwa czaru → czy użyć składnika (domyślnie tak, gdy jest)
  const diff = difficultyPicker(W.DEFAULT_DIFF, () => {});
  const mode = modePicker(["public", "private"], "public");
  const body = h("div", { class: "spells" }, h("p", { class: "muted", text: "Wczytuję kartę…" }));
  const unsub = opts.store.subscribe((rec) => {
    d = rec ? W.normalize(rec.data) : null;
    render();
  });
  openWindow({ id: "spells", title: "Czary", icon: "magia", body, width: 620, height: 720, onClose: () => unsub() });

  const skillsOf = () => {
    const idx = W.magicSkills(d);
    const x = W.derived(d);
    const one = (i) => (i >= 0 ? { key: "adv:" + i, label: d.adv[i].name, value: x.adv[i] } : null);
    return { cast: one(idx.cast), chan: one(idx.chan) };
  };

  function spellList() {
    const fromSheet = d.spells.map((s, i) => ({ ...s, i, cnN: W.spellCN(s.cn) })).filter((s) => String(s.name || "").trim());
    return { cantrips: W.CANTRIPS.map((c) => ({ ...c, i: -1, cnN: 0 })), sheet: fromSheet };
  }

  async function act(fn) {
    if (busy) return;
    busy = true;
    render();
    try { await fn(); }
    catch (e) { opts.toast("Nie udało się: " + e.message, "err"); }
    finally { busy = false; render(); }
  }

  const later = (text, kind) => setTimeout(() => opts.toast(text, kind), 2600); // po animacji kości

  function settings(sk) {
    const dm = W.difficulty(diff.get())[2];
    return { diff: diff.get(), dm, mod: 0, mode: mode.get(), target: (v) => Math.max(0, v + dm), sk };
  }

  function cast(sp) {
    const sk = skillsOf();
    if (!sk.cast) return;
    act(async () => {
      const s = settings(sk);
      const ch = d.magic.chanFor === sp.name ? Math.min(W.num(d.magic.chanSl), sp.cnN) : 0;
      const count = sp.i >= 0 ? W.num(d.spells[sp.i].ing) : 0;
      const ing = sp.cnN > 0 && count > 0 && useIng.get(sp.name) !== false;
      const spell = { k: "cast", n: String(sp.name).slice(0, 40), cn: sp.cnN, ch, ing };
      const t = { key: sk.cast.key, label: "Czar: " + String(sp.name).slice(0, 40), value: sk.cast.value };
      const roll = await opts.roll(t, { diff: s.diff, dm: s.dm, mod: 0, target: s.target(t.value), mode: s.mode }, spell);
      if (!roll) return;
      const r = W.resolveSpell(roll.dice[0].v, roll.skill, spell);
      const patch = {};
      if (W.num(d.magic.chanSl) || d.magic.chanFor) { patch["data/magic/chanSl"] = 0; patch["data/magic/chanFor"] = ""; }
      if (r.ingUsed && sp.i >= 0) patch["data/spells/" + sp.i + "/ing"] = Math.max(0, count - 1);
      if (Object.keys(patch).length) await opts.store.touch(patch);
      const name = "„" + sp.name + "”";
      if (r.manif) later(name + ": Pech bez składnika. Manifestacja Chaosu! Mistrz Gry rzuca na swoją tabelę.", "err");
      else if (r.ashes) later(name + ": Pech, ale składnik spalił się i pochłonął Chaos (zostało " + (count - 1) + ").");
      else if (r.cast) later(name + ": czar działa" + (r.extra ? " i dostaje ekstra efekt!" : "!") + (r.ingUsed ? " Składnik zużyty (zostało " + (count - 1) + ")." : ""));
      else later(name + ": czar nie wypalił (" + W.slText(r) + " PS, potrzeba " + r.need + ")." + (ing ? " Składnik zostaje." : ""));
    });
  }

  function channel(sp) {
    const sk = skillsOf();
    if (!sk.chan) return;
    act(async () => {
      const s = settings(sk);
      const spell = { k: "chan", n: String(sp.name).slice(0, 40), cn: sp.cnN };
      const t = { key: sk.chan.key, label: "Splatanie: " + String(sp.name).slice(0, 40), value: sk.chan.value };
      const roll = await opts.roll(t, { diff: s.diff, dm: s.dm, mod: 0, target: s.target(t.value), mode: s.mode }, spell);
      if (!roll) return;
      const r = W.resolveSpell(roll.dice[0].v, roll.skill, spell);
      const had = d.magic.chanFor === sp.name ? W.num(d.magic.chanSl) : 0;
      const now = Math.min(sp.cnN, had + r.gained);
      await opts.store.touch({ "data/magic/chanFor": sp.name, "data/magic/chanSl": now });
      later(r.gained > 0
        ? "Splatanie: +" + r.gained + " PS. PC „" + sp.name + "” przy następnej próbie: " + Math.max(0, sp.cnN - now) + "."
        : "Splatanie nieudane. PC „" + sp.name + "” bez zmian (" + Math.max(0, sp.cnN - now) + ").");
    });
  }

  // Zraniona podczas splatania: Test Opanowania, porażka kasuje zebrane PS.
  function hurt() {
    const t = W.testable(d, "sk:opanowanie");
    if (!t) return;
    act(async () => {
      const s = settings();
      const roll = await opts.roll(t, { diff: s.diff, dm: s.dm, mod: 0, target: s.target(t.value), mode: s.mode }, null);
      if (!roll) return;
      const r = W.resolve(roll.dice[0].v, roll.skill);
      if (!r.success) {
        await opts.store.touch({ "data/magic/chanSl": 0, "data/magic/chanFor": "" });
        later("Opanowanie nieudane: zebrana moc przepadła.", "err");
      } else later("Opanowanie udane: skupienie trwa.");
    });
  }

  function buy(sp) {
    act(async () => {
      const cost = sp.cnN;
      let s = W.num(d.wealth.s), zk = W.num(d.wealth.zk);
      while (s < cost && zk > 0) { zk -= 1; s += 20; }
      if (s < cost) { opts.toast("Za mało pieniędzy: składnik kosztuje " + cost + " s.", "err"); return; }
      await opts.store.touch({
        "data/wealth/s": s - cost, "data/wealth/zk": zk,
        ["data/spells/" + sp.i + "/ing"]: W.num(d.spells[sp.i].ing) + 1,
      });
      opts.toast("Kupiono składnik do „" + sp.name + "” za " + cost + " s.");
    });
  }

  function setIng(sp, n) {
    act(() => opts.store.touch({ ["data/spells/" + sp.i + "/ing"]: Math.max(0, n) }));
  }

  function spellCard(sp, sk) {
    const chHere = d.magic.chanFor === sp.name ? Math.min(W.num(d.magic.chanSl), sp.cnN) : 0;
    const need = Math.max(0, sp.cnN - chHere);
    const count = sp.i >= 0 ? W.num(d.spells[sp.i].ing) : 0;
    const meta = [sp.range && "zasięg " + sp.range, sp.target && "cel " + sp.target, sp.dur && "czas " + sp.dur].filter(Boolean).join(" · ");
    const ingRow = sp.cnN > 0 && sp.i >= 0 ? h("div", { class: "sp-ing" },
      h("span", { class: "sp-ing-n", title: "Składniki w sakiewce" }, "Składniki: ", h("b", { text: String(count) })),
      h("button", { type: "button", class: "btn tiny", title: "Odejmij składnik", disabled: busy || !count ? true : null, onclick: () => setIng(sp, count - 1) }, "−"),
      h("button", { type: "button", class: "btn tiny", title: "Dodaj składnik bez płacenia", disabled: busy ? true : null, onclick: () => setIng(sp, count + 1) }, "+"),
      h("button", { type: "button", class: "btn tiny", disabled: busy ? true : null, onclick: () => buy(sp) }, "Kup za " + sp.cnN + " s"),
      count > 0 ? h("label", { class: "sp-use" },
        h("input", { type: "checkbox", checked: useIng.get(sp.name) !== false ? true : null, onchange: (e) => { useIng.set(sp.name, e.target.checked); render(); } }),
        " użyj przy rzucie") : h("small", { class: "sp-warn", text: "bez składnika Pech = Manifestacja Chaosu" }))
      : null;
    return h("li", { class: "sp-card" + (chHere ? " charged" : "") },
      h("div", { class: "sp-top" },
        h("strong", { class: "sp-name", text: sp.name }),
        h("span", { class: "sp-cn", title: "Poziom Mocy (CN): tyle PS trzeba zebrać" },
          "PC ", h("b", { text: String(need) }), chHere ? h("small", { class: "sp-cn-was", text: " (z " + sp.cnN + ")" }) : null)),
      meta ? h("div", { class: "sp-meta", text: meta }) : null,
      sp.effect ? h("div", { class: "sp-effect", text: sp.effect }) : null,
      chHere ? h("div", { class: "sp-charge", text: "Splatanie: +" + chHere + " PS, PC niższy o " + chHere }) : null,
      ingRow,
      h("div", { class: "sp-btns" },
        h("button", { type: "button", class: "btn small primary", disabled: busy || !sk.cast ? true : null, onclick: () => cast(sp) }, ico("magia"), "Rzuć czar"),
        sp.cnN > 0 && need > 0 ? h("button", { type: "button", class: "btn small", disabled: busy || !sk.chan ? true : null, title: "Akcja w rundzie: każdy PS obniża PC tego czaru o 1", onclick: () => channel(sp) }, "Splataj moc") : null));
  }

  function render() {
    if (!d) { body.replaceChildren(h("p", { class: "muted", text: "Brak karty postaci." })); return; }
    const sk = skillsOf();
    const L = spellList();
    const skillLine = (s, name) => s
      ? h("span", { class: "sp-skill" }, s.label + ": ", h("b", { text: String(s.value) }))
      : h("span", { class: "sp-skill missing", title: "Dopisz w karcie: Umiejętności zaawansowane", text: name + ": brak w karcie" });
    const charged = W.num(d.magic.chanSl) > 0 && d.magic.chanFor;
    body.replaceChildren(...[
      !d.info.mage ? h("p", { class: "notice-inline", text: "Na karcie nie ma zaznaczonego pola „Mag”." }) : null,
      h("div", { class: "sp-skills" }, skillLine(sk.cast, "Język Magiczny"), skillLine(sk.chan, "Splatanie Magii")),
      !sk.cast ? h("p", { class: "sp-help", text: "Dopisz na karcie w „Umiejętnościach zaawansowanych” wiersz „Język Magiczny” (cecha Int), a do splatania „Splatanie Magii”." }) : null,
      h("div", { class: "field-label", text: "Trudność" }), diff.el,
      h("div", { class: "sp-mode" }, h("span", { class: "field-label", text: "Tryb rzutu" }), mode.el),
      charged ? h("div", { class: "sp-chanbar" },
        h("span", {}, "Zebrana moc: ", h("b", { text: "+" + d.magic.chanSl + " PS" }), " dla „" + d.magic.chanFor + "”"),
        h("button", { type: "button", class: "btn tiny", disabled: busy ? true : null, title: "Zranili Cię w trakcie splatania: porażka w Teście Opanowania kasuje zebrane PS", onclick: hurt }, "Zraniona: Test Opanowania"),
        h("button", { type: "button", class: "btn tiny", disabled: busy ? true : null, onclick: () => act(() => opts.store.touch({ "data/magic/chanSl": 0, "data/magic/chanFor": "" })) }, "Wyzeruj")) : null,
      h("h3", { class: "sp-sec", text: "Czary z karty" }),
      L.sheet.length
        ? h("ul", { class: "sp-list" }, ...L.sheet.map((sp) => spellCard(sp, sk)))
        : h("p", { class: "muted", text: "Brak czarów. Dopisz je na karcie: „Ekwipunek i magia” → „Czary i modlitwy” (nazwa i PC)." }),
      h("h3", { class: "sp-sec", text: "Sztuczki (PC 0, wystarczy sukces)" }),
      h("ul", { class: "sp-list" }, ...L.cantrips.map((sp) => spellCard(sp, sk))),
      h("details", { class: "sp-rules" },
        h("summary", { text: "Zasady w skrócie" }),
        h("ul", {},
          h("li", { text: "Rzut k100 na Język Magiczny. Czar działa, gdy PS ≥ PC czaru." }),
          h("li", { text: "Splatanie Magii zamiast rzutu: każdy PS obniża PC wybranego czaru o 1 przy następnej próbie. Zraniona podczas splatania zdaje Test Opanowania albo traci zebrane PS." }),
          h("li", { text: "01–03 Szczęście: czar wchodzi zawsze, plus ekstra efekt (np. +3 obrażeń, podwójny czas)." }),
          h("li", { text: "98–100 Pech: czar nie działa. Ze składnikiem składnik spala się i nie ma Manifestacji, bez składnika rzut na tabelę Manifestacji Chaosu." }),
          h("li", { text: "Składnik kosztuje tyle szylingów, ile PC czaru. Zużywa się tylko przy udanym czarze albo przy Pechu. Sztuczki i Magia Prosta (PC 0) nie używają składników." }),
          h("li", { text: ING_HINT })))].filter(Boolean));
  }
}

