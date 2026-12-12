// Rzuty w lobby. Trzy tryby:
//  - public:  rzucający losuje wynik i zapisuje go w rolls/ (widzą wszyscy),
//  - hidden:  gracz zapisuje w rolls/ tylko rozmiary kości i ziarno animacji;
//             wynik losuje przeglądarka GM i zapisuje w gmResults/, które reguły bazy
//             pokazują wyłącznie GM. Gracz ani reszta stołu nigdy nie dostają wartości.
//  - private: rzut GM zapisany od razu w gmPrivate/ (czyta tylko GM).

import { parseExpr, formatExpr, diceShapes, rollValues, randomSeed, sanitizeRoll, sanitizeTest } from "./dice.js";

function cleanTest(t) {
  const s = sanitizeTest(t);
  const out = {};
  for (const [k, v] of Object.entries(s)) if (v !== "" && v !== false) out[k] = v;
  return out;
}

const HISTORY = 80;
const FRESH_MS = 8000;

export class RollService extends EventTarget {
  constructor(fb, session) {
    super();
    this.fb = fb;
    this.session = session;
    this.hidden = new Map(); // id → prośba o ukryty rzut
    this.results = {}; // id → wynik ukrytego rzutu (tylko u GM)
    this.details = {}; // id → szczegóły ukrytego testu (tylko u GM)
    this.unsubs = [];
    this.gmUnsubs = [];
    this.resolving = new Set();
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  start() {
    const { db } = this.fb;
    const q = db.query(this.session.ref("rolls"), db.orderByChild("ts"), db.limitToLast(HISTORY));
    this.unsubs.push(db.onChildAdded(q, (snap) => {
      const roll = sanitizeRoll(snap.val(), snap.key);
      if (!roll) return;
      const fresh = this.fb.serverNow() - roll.ts < FRESH_MS;
      if (roll.mode === "hidden") {
        this.hidden.set(roll.id, roll);
        if (this.results[roll.id]) Object.assign(roll, this.results[roll.id]);
        if (this.details[roll.id]) { roll.test = this.details[roll.id]; roll.skill = roll.test.target || 1; }
        this.resolvePending();
      }
      this.emit("roll", { roll, fresh });
    }, (e) => this.emit("error", e)));
    this.syncGM();
    this.session.addEventListener("gmchange", () => this.syncGM());
  }

  // Subskrypcje dostępne tylko dla GM (wyniki ukrytych i prywatne rzuty). Przy zmianie GM przełączamy.
  syncGM() {
    const isGM = this.session.isGM;
    if (isGM === this.gmActive) return;
    this.gmUnsubs.forEach((u) => u());
    this.gmUnsubs = [];
    this.gmActive = isGM;
    this.results = {};
    if (!isGM) return;
    const { db } = this.fb;
    this.gmUnsubs.push(db.onValue(this.session.ref("gmResults"), (snap) => {
      const all = snap.val() || {};
      for (const [id, raw] of Object.entries(all)) {
        if (this.results[id]) continue;
        const res = sanitizeRoll({ ...(this.hidden.get(id) || {}), ...raw, dice: raw.dice }, id);
        if (!res) continue;
        this.results[id] = { dice: res.dice, total: res.total };
        const req = this.hidden.get(id);
        if (req) {
          Object.assign(req, this.results[id]);
          this.emit("reveal", { roll: req });
        }
      }
      this.resultsLoaded = true;
      this.resolvePending();
    }, () => {}));
    // szczegóły ukrytych testów (co testowano i przeciw jakiej wartości) — tylko dla GM
    this.gmUnsubs.push(db.onValue(this.session.ref("gmDetails"), (snap) => {
      const all = snap.val() || {};
      for (const [id, raw] of Object.entries(all)) {
        const t = sanitizeTest(raw);
        if (!t) continue;
        this.details[id] = t;
        const req = this.hidden.get(id);
        if (req && (!req.test || req.test.secret)) {
          req.test = t;
          req.skill = t.target || 1;
          this.emit("reveal", { roll: req });
        }
      }
    }, () => {}));
    const pq = db.query(this.session.ref("gmPrivate"), db.orderByChild("ts"), db.limitToLast(HISTORY));
    this.gmUnsubs.push(db.onChildAdded(pq, (snap) => {
      const roll = sanitizeRoll({ ...snap.val(), mode: "private" }, snap.key);
      if (roll) this.emit("roll", { roll, fresh: this.fb.serverNow() - roll.ts < FRESH_MS });
    }, () => {}));
  }

  // GM losuje wyniki dla ukrytych rzutów, które jeszcze ich nie mają.
  resolvePending() {
    if (!this.session.isGM || !this.resultsLoaded) return;
    for (const [id, req] of this.hidden) {
      if (this.results[id] || this.resolving.has(id)) continue;
      let parsed;
      try { parsed = parseExpr(req.expr.replace("≥", ">=")); } catch { continue; }
      const { dice, total } = rollValues(parsed);
      this.resolving.add(id);
      this.fb.db.set(this.session.ref("gmResults/" + id), { dice, total, by: this.fb.uid })
        .catch(() => {})
        .finally(() => this.resolving.delete(id));
    }
  }

  base(parsed, extra) {
    const me = this.session.me || {};
    const out = {
      uid: this.fb.uid,
      name: me.player || "Ktoś",
      char: me.char || "",
      skin: me.skin || "classic",
      expr: formatExpr(parsed),
      mod: parsed.mod,
      seed: randomSeed(),
      ts: this.fb.TS(),
    };
    if (parsed.target) out.target = parsed.target;
    if (extra && extra.skill) out.skill = extra.skill;
    if (extra && extra.test) {
      out.test = cleanTest(extra.test);
      out.skill = out.test.target || 1;
    }
    return out;
  }

  // mode: public | hidden | private. extra: { skill } (szybki test) albo { test } (test z karty).
  async send(expr, mode, extra) {
    const parsed = parseExpr(expr);
    const { db } = this.fb;
    if (mode === "private") {
      if (!this.session.isGM) throw new Error("Prywatne rzuty są tylko dla GM.");
      const { dice, total } = rollValues(parsed);
      const ref = db.push(this.session.ref("gmPrivate"));
      await db.set(ref, { ...this.base(parsed, extra), mode: "private", dice, total });
      return ref.key;
    }
    if (mode === "hidden") {
      const doc = { ...this.base(parsed, extra), mode: "hidden", dice: diceShapes(parsed) };
      // przy ukrytym teście gracze widzą tylko, że test był; szczegóły i wynik zna GM
      const details = doc.test ? { ...doc.test, uid: this.fb.uid } : null;
      if (doc.test) {
        doc.test = { secret: true, req: doc.test.req || "" };
        if (!doc.test.req) delete doc.test.req;
        delete doc.skill;
      }
      const ref = db.push(this.session.ref("rolls"));
      if (details) await db.set(this.session.ref("gmDetails/" + ref.key), details);
      await db.set(ref, doc);
      return ref.key;
    }
    const { dice, total } = rollValues(parsed);
    const ref = db.push(this.session.ref("rolls"));
    await db.set(ref, { ...this.base(parsed, extra), mode: "public", dice, total });
    return ref.key;
  }

  close() {
    this.unsubs.forEach((u) => u());
    this.gmUnsubs.forEach((u) => u());
  }
}
