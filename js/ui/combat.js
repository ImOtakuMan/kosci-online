// Kolejka walki: Mistrz Gry układa uczestników według Inicjatywy, wszyscy widzą pasek nad stołem.
// Dane: lobbies/{kod}/combat = { round, turn, order: [{ name, init, ag, uid?, portrait?, npc? }] }.
// Zapisuje tylko Mistrz Gry; gracz, na którego przyszła kolej, dostaje sygnał.

import { h, toast, confirmBox } from "./dom.js";
import * as W from "../systems/wfrp4.js";
import { portraitURL } from "../portraits.js";
import { normalizeMonster } from "../bestiary.js";

const newKey = () => Math.random().toString(36).slice(2, 10);

export class CombatStore extends EventTarget {
  constructor(fb, session) {
    super();
    this.fb = fb;
    this.session = session;
    this.data = null;
    this.npcs = {}; // k → { m, hp }: statystyki i Żywotność potworów, czyta tylko GM (lobbies/{kod}/npcs)
    this.unsub = null;
    this.npcUnsub = null;
  }
  start() {
    if (this.session.isGM) {
      this.npcUnsub = this.fb.db.onValue(this.session.ref("npcs"), (s) => {
        this.npcs = s.val() || {};
        this.dispatchEvent(new CustomEvent("change", { detail: { prev: this.data, npcOnly: true } }));
      }, () => {});
    }
    this.unsub = this.fb.db.onValue(this.session.ref("combat"), (s) => {
      const prev = this.data;
      this.data = s.val();
      this.dispatchEvent(new CustomEvent("change", { detail: { prev } }));
    }, () => {});
  }
  stop() {
    if (this.unsub) this.unsub();
    if (this.npcUnsub) this.npcUnsub();
    this.unsub = this.npcUnsub = null;
  }
  npc(k) { return k && this.npcs[k] ? this.npcs[k] : null; }
  get active() { return !!(this.data && this.order.length); }
  get order() { return W.list(this.data && this.data.order); }
  get current() { return this.active ? this.order[this.data.turn] || null : null; }
  write(data) { return this.fb.db.set(this.session.ref("combat"), data); }
  async begin(order, npcs = {}) {
    await this.fb.db.set(this.session.ref("npcs"), Object.keys(npcs).length ? npcs : null);
    return this.write({ round: 1, turn: 0, order });
  }
  end() { return Promise.all([this.write(null), this.fb.db.remove(this.session.ref("npcs")), this.fb.db.remove(this.session.ref("hits"))]); }
  step(dir) {
    if (!this.active) return Promise.resolve();
    let { round = 1, turn = 0 } = this.data;
    const n = this.order.length;
    turn += dir;
    if (turn >= n) { turn = 0; round++; }
    if (turn < 0) { if (round > 1) { turn = n - 1; round--; } else turn = 0; }
    return this.fb.db.update(this.session.ref("combat"), { round, turn });
  }
  // Żywotność potwora (wpis z kolejki rozpoznawany po kluczu k, bo indeksy się przesuwają).
  setHp(k, v) {
    const n = this.npc(k);
    if (!n) return Promise.resolve();
    const max = normalizeMonster(n.m).wounds;
    return this.fb.db.set(this.session.ref("npcs/" + k + "/hp"), Math.max(0, Math.min(max, Math.round(v))));
  }
  remove(i) {
    const order = this.order.filter((_, j) => j !== i);
    if (!order.length) return this.end();
    let { round = 1, turn = 0 } = this.data;
    if (i < turn) turn--;
    if (turn >= order.length) { turn = 0; round++; }
    return this.write({ round, turn, order });
  }
}

const d10 = () => 1 + Math.floor(Math.random() * 10);
const sortOrder = (list) => list.sort((a, b) => b.init - a.init || (b.ag || 0) - (a.ag || 0) || a.name.localeCompare(b.name, "pl"));

// Okno przygotowania walki: gracze z Inicjatywą z karty, BN-y dopisywane ręcznie.
export async function openCombatSetup(fb, session, store, bestiary) {
  if (bestiary) await bestiary.ready().catch(() => {});
  const members = Object.entries(session.members).filter(([, m]) => !m.noChar);
  const sheets = await Promise.all(members.map(([uid]) => fb.db.get(session.ref("sheets/" + uid)).then((s) => s.val()).catch(() => null)));
  const rows = members.map(([uid, m], i) => {
    const d = W.normalize(sheets[i] && sheets[i].data);
    return { uid, name: m.char || m.player, portrait: m.portrait, I: W.charValue(d, "I"), ag: W.charValue(d, "Zw"), on: true };
  });
  const npcs = [];
  const randomInit = h("input", { type: "checkbox" });
  const list = h("div", { class: "combat-setup-list" });
  const npcName = h("input", { type: "text", maxlength: "40", placeholder: "np. Ork z toporem" });
  const npcI = h("input", { type: "number", min: "0", max: "120", value: "30" });
  const npcCount = h("input", { type: "number", min: "1", max: "12", value: "1", title: "Ilu takich" });
  // z bestiariusza: gotowy potwór ze statystykami (Inicjatywa = jego I)
  const bestAll = bestiary ? bestiary.all() : [];
  const bestSel = h("select", {}, ...bestAll.map(({ id, preset, m }) => h("option", { value: id }, m.name + (preset ? " (przykład)" : ""))));
  const bestCount = h("input", { type: "number", min: "1", max: "12", value: "1", title: "Ilu takich" });
  const addFromBestiary = () => {
    const m = bestiary.get(bestSel.value);
    if (!m) return;
    const n = Math.max(1, Math.min(12, Number(bestCount.value) || 1));
    const same = npcs.filter((x) => x.m && x.m.name === m.name).length;
    for (let k = 1; k <= n; k++) npcs.push({ name: n > 1 || same ? m.name + " " + (same + k) : m.name, I: m.ch.I, ag: m.ch.Zw, npc: true, m });
    bestCount.value = "1";
    renderList();
  };

  const renderList = () => {
    list.replaceChildren(
      ...rows.map((r) => {
        const cb = h("input", { type: "checkbox" });
        cb.checked = r.on;
        cb.addEventListener("change", () => (r.on = cb.checked));
        const iv = h("input", { type: "number", min: "0", max: "120", value: String(r.I) });
        iv.addEventListener("input", () => (r.I = Number(iv.value) || 0));
        return h("label", { class: "combat-row" }, cb, h("img", { src: portraitURL(r.portrait), alt: "" }), h("span", { class: "name", text: r.name }), h("span", { class: "muted", text: "I" }), iv);
      }),
      ...npcs.map((r, i) => {
        const iv = h("input", { type: "number", min: "0", max: "120", value: String(r.I) });
        iv.addEventListener("input", () => (r.I = Number(iv.value) || 0));
        return h("div", { class: "combat-row npc" }, h("span", { class: "npc-token", text: r.name[0] || "?" }), h("span", { class: "name", text: r.name + (r.m ? " · Żyw " + r.m.wounds : "") }), h("span", { class: "muted", text: "I" }), iv,
          h("button", { type: "button", class: "btn small ghost", title: "Usuń", onclick: () => { npcs.splice(i, 1); renderList(); } }, "✕"));
      }));
  };
  renderList();

  const dlg = h("dialog", { class: "parchment-dialog combat-dialog wide" },
    h("h2", { text: "Walka" }),
    h("p", { class: "muted", text: "Kolejność według Inicjatywy (przy remisie decyduje Zwinność). Inicjatywa graczy jest wzięta z ich kart, można ją poprawić." }),
    list,
    bestiary ? h("div", { class: "field-label", text: "Dodaj z bestiariusza (ze statystykami i kartą w walce)" }) : null,
    bestiary ? h("div", { class: "npc-add" }, bestSel, h("span", { class: "muted", text: "×" }), bestCount,
      h("button", { type: "button", class: "btn small", onclick: addFromBestiary }, "Dodaj")) : null,
    h("div", { class: "field-label", text: "Albo dopisz BN-a ręcznie (sama Inicjatywa)" }),
    h("div", { class: "npc-add" }, npcName, h("span", { class: "muted", text: "I" }), npcI, h("span", { class: "muted", text: "×" }), npcCount,
      h("button", { type: "button", class: "btn small", onclick: () => {
        const name = npcName.value.trim();
        if (!name) { npcName.focus(); return; }
        const n = Math.max(1, Math.min(12, Number(npcCount.value) || 1));
        for (let k = 1; k <= n; k++) npcs.push({ name: n > 1 ? name + " " + k : name, I: Number(npcI.value) || 0, npc: true });
        npcName.value = "";
        npcCount.value = "1";
        renderList();
      } }, "Dodaj")),
    h("label", { class: "check" }, randomInit, " Zasada opcjonalna: Inicjatywa + 1k10 (rzut za każdego uczestnika)"),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      h("button", { type: "button", class: "btn primary", onclick: () => {
        const all = [...rows.filter((r) => r.on), ...npcs];
        if (!all.length) { toast("Dodaj choć jednego uczestnika."); return; }
        const npcData = {};
        const order = sortOrder(all.map((r) => {
          const roll = randomInit.checked ? d10() : 0;
          const o = { name: String(r.name).slice(0, 40), init: r.I + roll, ag: r.ag || 0 };
          if (roll) o.roll = roll;
          if (r.uid) { o.uid = r.uid; o.portrait = r.portrait || ""; }
          if (r.npc) { o.npc = true; o.k = newKey(); }
          if (r.m) { const m = normalizeMonster(r.m); npcData[o.k] = { m, hp: m.wounds }; }
          return o;
        }));
        dlg.close();
        store.begin(order, npcData).catch((e) => toast("Nie udało się zacząć walki: " + e.message, "err"));
      } }, "Zacznij walkę")));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

// Pasek kolejki nad stołem.
export function renderCombatBar(el, session, store, onNpc) {
  if (!store.active) { el.hidden = true; el.replaceChildren(); return; }
  const { round = 1, turn = 0 } = store.data;
  const gm = session.isGM;
  const chips = store.order.map((o, i) => {
    const chip = h("div", { class: "combat-chip" + (i === turn ? " current" : "") + (i < turn ? " done" : "") + (o.uid === session.uid ? " me" : ""), title: o.name + " — Inicjatywa " + o.init + (o.roll ? " (z rzutem " + o.roll + ")" : "") },
      o.uid ? h("img", { src: portraitURL(o.portrait), alt: "" }) : h("span", { class: "npc-token", text: o.name[0] || "?" }),
      h("span", { class: "name", text: o.name }),
      gm && store.npc(o.k) ? h("span", { class: "hp" + (store.npc(o.k).hp <= 0 ? " down" : ""), title: "Żywotność (widzi tylko GM)", text: "♥" + store.npc(o.k).hp }) : null,
      h("b", { class: "init", text: String(o.init) }));
    if (gm && o.npc && onNpc) { chip.classList.add("clickable"); chip.addEventListener("click", () => onNpc(o)); }
    if (gm) chip.append(h("button", { type: "button", class: "chip-x", title: "Usuń z walki", onclick: async (e) => {
      e.stopPropagation();
      if (await confirmBox("Usunąć „" + o.name + "” z kolejki walki?", "Usuń")) store.remove(i).catch(() => {});
    } }, "✕"));
    return chip;
  });
  el.replaceChildren(
    h("div", { class: "combat-round" }, h("small", { text: "Runda" }), h("b", { text: String(round) })),
    h("div", { class: "combat-chips" }, ...chips),
    gm ? h("div", { class: "combat-ctl" },
      h("button", { type: "button", class: "btn small", title: "Poprzedni", onclick: () => store.step(-1) }, "◀"),
      h("button", { type: "button", class: "btn small primary", onclick: () => store.step(1) }, "Następny ▶"),
      h("button", { type: "button", class: "btn small danger", onclick: async () => { if (await confirmBox("Zakończyć walkę?", "Zakończ")) store.end(); } }, "Koniec")) : null || "");
  el.hidden = false;
  const cur = el.querySelector(".combat-chip.current");
  const box = el.querySelector(".combat-chips");
  if (cur && box) box.scrollLeft = cur.offsetLeft - box.clientWidth / 2 + cur.clientWidth / 2;
}
