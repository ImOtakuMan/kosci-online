// Karty postaci niezależnych (BN i potwory). Należą do konta, więc każdy przygotuje je przed grą
// i użyje w każdej kampanii, którą prowadzi. Nikt inny ich nie czyta.
//   users/{uid}/npcs/{id}      cała karta (kształt: blankNpc)
//   users/{uid}/npcIndex/{id}  opis do listy: { n, role, a | th, pic, sz, wc, wm, f, ts }
//   users/{uid}/npcPics/{pic}  własny portret w pełnym rozmiarze; kopie karty używają tego samego

import { FolderLibrary } from "./folders.js";
import { CHARS, bonus, num, list, weaponDamage } from "./systems/wfrp4.js";
import { PAWNS } from "./map/catalog.js";

export const NAME_MAX = 32;
export const AP = [["head", "Głowa"], ["larm", "L. ręka"], ["rarm", "P. ręka"], ["body", "Korpus"], ["lleg", "L. noga"], ["rleg", "P. noga"], ["shield", "Tarcza"]];

// Układ jak blok postaci niezależnej w podręczniku: cechy to gotowe wartości, bez rozwinięć.
export function blankNpc(name) {
  const n = String(name || "Postać niezależna").slice(0, NAME_MAX), low = n.toLowerCase();
  const known = PAWNS.find((p) => low.startsWith(p.name.toLowerCase()));
  return { n, a: known ? known.id : "chlop", sz: (known && known.sz) || 4, race: "", role: "", ch: {}, w: {}, ap: {}, sk: [], wp: [], cond: "", traits: "", talents: "", gear: "", spells: "", notes: "" };
}
export function normalizeNpc(d) {
  const b = blankNpc(d && d.n), out = { ...b, a: "chlop", ...(d || {}) };
  for (const k of ["ch", "w", "ap"]) out[k] = { ...((d && d[k]) || {}) };
  for (const k of ["sk", "wp"]) out[k] = list(d && d[k]).map((r) => ({ ...r }));
  return out;
}

// Żywotność: wpisana albo liczona z cech (BS + 2 × BWt + BSW).
export function npcWounds(c) {
  const calc = bonus(num(c.ch.S)) + 2 * bonus(num(c.ch.Wt)) + bonus(num(c.ch.SW));
  const max = num(c.w.max) > 0 ? num(c.w.max) : calc;
  const cur = c.w.cur === undefined || c.w.cur === null || c.w.cur === "" ? max : num(c.w.cur);
  return { calc, max, cur };
}
// Obrażenia broni: „+7” albo „+BS+4”.
export function npcDamage(c, text) {
  const r = weaponDamage({ ch: { S: { i: num(c.ch.S), a: 0 } } }, text);
  return r ? r.base : null;
}
export const npcChars = CHARS;

const brief = (c) => { const w = npcWounds(c); return { n: c.n, role: [c.race, c.role].filter(Boolean).join(", ").slice(0, 60) || null, a: c.a || null, th: c.th || null, pic: c.pic || null, sz: num(c.sz), wc: w.cur, wm: w.max }; };

export class NpcLibrary extends FolderLibrary {
  constructor(fb) { super(fb, "npc"); }
  onCard(id, cb) { return this.fb.db.onValue(this.ref("npcs/" + id), (s) => cb(s.val()), () => cb(null)); }
  get(id) { return this.fb.db.get(this.ref("npcs/" + id)).then((s) => (s.exists() ? normalizeNpc(s.val()) : null)); }
  picture(pic) { return this.fb.db.get(this.ref("npcPics/" + pic)).then((s) => s.val()); }

  rows(id, card, folder) { return { ["npcs/" + id]: card, ["npcIndex/" + id]: { ...brief(card), f: folder || null, ts: this.fb.TS() } }; }
  async create(card, folder) {
    const id = this.fb.db.push(this.ref("npcs")).key;
    await this.fb.db.update(this.ref(""), this.rows(id, card, folder));
    return id;
  }
  // patch: { pole karty: wartość }; card to karta po zmianie (do opisu na liście).
  save(id, patch, card) {
    const upd = { ["npcIndex/" + id + "/ts"]: this.fb.TS() };
    for (const [k, v] of Object.entries(patch)) upd["npcs/" + id + "/" + k] = v === undefined ? null : v;
    for (const [k, v] of Object.entries(brief(card))) upd["npcIndex/" + id + "/" + k] = v;
    return this.fb.db.update(this.ref(""), upd);
  }
  // Własny portret: pełny do pokazania graczom, miniatura na kartę, listę i pionek.
  async setPicture(id, card, { img, th }) {
    const pic = this.fb.db.push(this.ref("npcPics")).key;
    await this.fb.db.set(this.ref("npcPics/" + pic), img);
    return this.save(id, { pic, th, a: null }, { ...card, pic, th, a: null });
  }
  // Kopie z kolejnymi numerami, pełną Żywotnością i bez stanów, w tym samym folderze.
  async copy(id, count, index) {
    const src = await this.get(id);
    if (!src) throw new Error("Tej karty już nie ma.");
    const base = src.n.replace(/\s+\d+$/, ""), same = Object.values(index).map((i) => String(i.n)).filter((n) => n.replace(/\s+\d+$/, "") === base);
    let last = Math.max(1, ...same.map((n) => Number((n.match(/\s(\d+)$/) || [])[1]) || 1));
    const upd = {}, ids = [];
    for (let i = 0; i < count; i++) {
      const nid = this.fb.db.push(this.ref("npcs")).key, no = " " + ++last;
      Object.assign(upd, this.rows(nid, { ...src, n: base.slice(0, NAME_MAX - no.length) + no, w: { max: src.w.max ?? null }, cond: "" }, (index[id] || {}).f));
      ids.push(nid);
    }
    await this.fb.db.update(this.ref(""), upd);
    return ids;
  }
  remove(id, index) {
    const upd = { ["npcs/" + id]: null, ["npcIndex/" + id]: null }, pic = (index[id] || {}).pic;
    if (pic && !Object.entries(index).some(([k, i]) => k !== id && i.pic === pic)) upd["npcPics/" + pic] = null;
    return this.fb.db.update(this.ref(""), upd);
  }
}
