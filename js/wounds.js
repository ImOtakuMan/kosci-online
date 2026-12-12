// Żywotność postaci przy stole: maksimum liczone z karty (BS + 2×BWt + BSW + Twardziel),
// obecna z pola „Obecna” na karcie (puste = pełna). Gracz śledzi tylko swoją kartę,
// GM wszystkie (reguły bazy i tak nie dają graczom cudzych kart).

import * as W from "./systems/wfrp4.js";
import { SheetStore } from "./characters.js";

// Lokacja trafienia → klucz Punktów Pancerza na karcie.
export const LOC_AP = { "Głowa": "head", "Lewa ręka": "larm", "Prawa ręka": "rarm", "Korpus": "body", "Lewa noga": "lleg", "Prawa noga": "rleg" };

export function woundInfo(raw) {
  const d = W.normalize(raw);
  const x = W.derived(d);
  const max = Math.max(1, x.wounds || 1);
  const c = d.wounds.cur;
  const cur = c === "" || c === null || c === undefined || !Number.isFinite(Number(c)) ? max : Math.max(0, Math.min(max, Math.round(Number(c))));
  return { max, cur, BWt: x.BWt, ap: d.ap || {} };
}

// Ile ran zadaje trafienie: obrażenia − BWt − PP z lokacji, ale co najmniej 1 (WFRP 4).
export function woundsFrom(info, dmg, loc) {
  const ap = Math.max(0, Math.round(Number(info.ap[LOC_AP[loc]]) || 0));
  const raw = Math.round(dmg) - info.BWt - ap;
  const wounds = dmg > 0 ? Math.max(1, raw) : 0;
  const left = Math.max(0, info.cur - wounds);
  return { ap, wounds, left, over: Math.max(0, wounds - info.cur) };
}

export class WoundStore extends EventTarget {
  constructor(fb, session) {
    super();
    this.fb = fb;
    this.session = session;
    this.info = {}; // uid → woundInfo
    this.subs = new Map(); // uid → unsub
  }
  // Uzgadnia nasłuch z listą członków (wołać przy zmianie składu).
  sync() {
    const s = this.session;
    const want = new Set(s.isGM ? Object.keys(s.members || {}) : [s.uid]);
    for (const [uid, un] of this.subs) if (!want.has(uid)) { un(); this.subs.delete(uid); delete this.info[uid]; }
    for (const uid of want) {
      if (this.subs.has(uid) || (s.members[uid] && s.members[uid].noChar)) continue;
      this.subs.set(uid, this.fb.db.onValue(this.fb.ref(s.sheetPath(uid) + "/data"), (snap) => {
        if (snap.exists()) this.info[uid] = woundInfo(snap.val()); else delete this.info[uid];
        this.dispatchEvent(new Event("change"));
      }, () => {}));
    }
  }
  stop() { for (const un of this.subs.values()) un(); this.subs.clear(); this.info = {}; }
  get(uid) { return this.info[uid] || null; }
  setCur(uid, v) {
    const i = this.get(uid);
    const val = i ? Math.max(0, Math.min(i.max, Math.round(v))) : Math.max(0, Math.round(v));
    return new SheetStore(this.fb, this.session.sheetPath(uid)).field("wounds.cur", val);
  }
}
