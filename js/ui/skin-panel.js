// Panel personalizacji kości: lista skórek, podgląd, rzut testowy (tylko lokalnie) i zapis.

import { h, hostDoc } from "./dom.js";
import { SKINS, skinById } from "../skins.js";
import { drawDie, randomSeed } from "../dice.js";
import { Table } from "../table.js";

function miniPreview(skin) {
  const c = h("canvas", { width: "180", height: "64", class: "skin-mini" });
  const ctx = c.getContext("2d");
  [[20, 32, "20"], [6, 90, "5"], [10, 148, "7"]].forEach(([s, x, label], i) => {
    drawDie(ctx, x, 32, 20, -0.15 + i * 0.12, { shape: s, label, skin, settled: true, seed: i + 3 });
  });
  return c;
}

// opts: { current, onSave(id) }
export function openSkinPanel(opts) {
  let picked = skinById(opts.current).id;
  const list = h("div", { class: "skin-list" });
  const canvas = h("canvas", { class: "skin-stage" });
  const name = h("h3");
  const desc = h("p", { class: "muted" });

  const dlg = h("dialog", { class: "parchment-dialog skin-dialog" },
    h("h2", { text: "Twój zestaw kości" }),
    h("p", { class: "muted", text: "Wygląd jest tylko ozdobą: nie zmienia losowania ani wyników. Inni gracze zobaczą Twój zestaw przy publicznych rzutach." }),
    h("div", { class: "skin-body" },
      list,
      h("div", { class: "skin-preview" },
        h("div", { class: "stage-frame" }, canvas),
        name, desc,
        h("div", { class: "row" },
          h("button", { type: "button", class: "btn", onclick: testRoll }, "Rzut testowy")))),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => { opts.onSave(picked); dlg.close(); } }, "Zapisz zestaw")));

  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
  dlg.showModal();

  const stage = new Table(canvas, { felt: true });

  function renderList() {
    list.replaceChildren(...SKINS.map((s) => h("button", {
      type: "button",
      class: "skin-item" + (s.id === picked ? " on" : ""),
      onclick: () => { picked = s.id; renderList(); showStill(); },
    }, miniPreview(s), h("span", { text: s.name }))));
    const s = skinById(picked);
    name.textContent = s.name;
    desc.textContent = s.desc;
  }

  // Podgląd: kilka kości leżących na suknie w wybranej skórce.
  function showStill() {
    stage.clear();
    stage.play({ id: "preview", skin: picked, seed: 7, dice: [{ s: 20, v: 20 }, { s: 6, v: 6 }, { s: 8, v: 8 }, { s: 100, v: 47 }, { s: 12, v: 11 }, { s: 4, v: 3 }] }, false);
  }

  // Rzut testowy losuje lokalnie, niczego nie wysyła.
  function testRoll() {
    const dice = [20, 6, 6, 10, 12].map((s) => ({ s, v: 1 + Math.floor(Math.random() * s) }));
    stage.clear();
    stage.play({ id: "test" + Date.now(), skin: picked, seed: randomSeed(), dice }, true);
  }

  renderList();
  showStill();
}
