// Bestiariusz Mistrza Gry: potwory i BN-y do walki. Własne zapisują się na koncie GM
// (users/{uid}/bestiary/{id}), gotowe przykłady są w kodzie i można je skopiować do siebie.
// Statystyki przykładów są orientacyjne (nie z podręcznika), do poprawienia pod własną kampanię.

import * as W from "./systems/wfrp4.js";

export const CHAR_KEYS = W.CHARS.map(([k]) => k); // WW, US, S, Wt, I, Zw, Zr, Int, SW, Ogd

const ch = (a) => Object.fromEntries(CHAR_KEYS.map((k, i) => [k, a[i] || 0]));

// name, kind, ch [WW US S Wt I Zw Zr Int SW Ogd], wounds, ap (PP), move, weapons, skills, notes
export const PRESETS = [
  { id: "p-ork", name: "Ork", kind: "Zielonoskóry", ch: ch([45, 30, 40, 45, 25, 30, 25, 25, 35, 20]), wounds: 14, ap: 2, move: 4,
    weapons: [{ name: "Topór orkowy", dmg: "+BS+5" }], skills: [{ name: "Unik", value: 35 }, { name: "Zastraszanie", value: 50 }], notes: "Nie ustępuje pola. Wpada w szał na widok krwi." },
  { id: "p-goblin", name: "Goblin", kind: "Zielonoskóry", ch: ch([25, 35, 20, 25, 40, 35, 30, 25, 20, 20]), wounds: 8, ap: 0, move: 4,
    weapons: [{ name: "Włócznia", dmg: "+BS+4" }, { name: "Krótki łuk", dmg: "+3" }], skills: [{ name: "Unik", value: 45 }, { name: "Ukrywanie się", value: 45 }], notes: "Tchórzliwy w pojedynkę, zuchwały w bandzie." },
  { id: "p-bandit", name: "Bandyta", kind: "Człowiek", ch: ch([35, 30, 30, 30, 30, 30, 30, 25, 25, 25]), wounds: 12, ap: 1, move: 4,
    weapons: [{ name: "Broń ręczna", dmg: "+BS+4" }, { name: "Kusza", dmg: "+9" }], skills: [{ name: "Unik", value: 35 }, { name: "Percepcja", value: 35 }], notes: "Ucieka, gdy połowa bandy padnie." },
  { id: "p-guard", name: "Strażnik miejski", kind: "Człowiek", ch: ch([40, 30, 35, 35, 35, 30, 30, 30, 30, 30]), wounds: 13, ap: 2, move: 4,
    weapons: [{ name: "Halabarda", dmg: "+BS+5" }, { name: "Pałka", dmg: "+BS+1" }], skills: [{ name: "Unik", value: 35 }, { name: "Percepcja", value: 40 }], notes: "Woła posiłki gwizdkiem." },
  { id: "p-wolf", name: "Wilk", kind: "Zwierzę", ch: ch([35, 0, 30, 30, 35, 40, 0, 15, 20, 0]), wounds: 10, ap: 0, move: 9,
    weapons: [{ name: "Ugryzienie", dmg: "+BS+4" }], skills: [{ name: "Unik", value: 45 }, { name: "Percepcja", value: 50 }], notes: "Atakuje stadem, okrąża ofiarę." },
  { id: "p-skeleton", name: "Szkielet", kind: "Nieumarły", ch: ch([30, 25, 30, 30, 10, 20, 15, 0, 0, 0]), wounds: 10, ap: 1, move: 4,
    weapons: [{ name: "Zardzewiały miecz", dmg: "+BS+4" }], skills: [], notes: "Nie czuje strachu ani bólu. Rozsypuje się, gdy zginie jego pan." },
  { id: "p-gor", name: "Zwierzoczłek", kind: "Zwierzoczłek", ch: ch([45, 30, 40, 40, 30, 35, 25, 20, 30, 20]), wounds: 16, ap: 1, move: 5,
    weapons: [{ name: "Wielki topór", dmg: "+BS+6" }], skills: [{ name: "Unik", value: 40 }, { name: "Tropienie", value: 45 }], notes: "Szarżuje z rykiem; przy szarży +10 do ataku." },
  { id: "p-rat", name: "Szczur olbrzymi", kind: "Zwierzę", ch: ch([25, 0, 15, 20, 30, 40, 0, 10, 10, 0]), wounds: 5, ap: 0, move: 5,
    weapons: [{ name: "Ugryzienie", dmg: "+BS+2" }], skills: [{ name: "Unik", value: 45 }], notes: "Ugryzienie może przenosić chorobę." },
];

// Uzupełnia brakujące pola (dane z bazy nie zapisują pustych wartości).
export function normalizeMonster(m) {
  const src = m || {};
  return {
    name: String(src.name || "Potwór").slice(0, 40),
    kind: String(src.kind || "").slice(0, 30),
    ch: Object.fromEntries(CHAR_KEYS.map((k) => [k, Math.max(0, Math.min(150, Math.round(Number(src.ch && src.ch[k]) || 0)))])),
    wounds: Math.max(1, Math.min(999, Math.round(Number(src.wounds) || 10))),
    ap: Math.max(0, Math.min(30, Math.round(Number(src.ap) || 0))),
    move: Math.max(0, Math.min(20, Math.round(Number(src.move) || 4))),
    weapons: W.list(src.weapons).map((w) => ({ name: String(w.name || "Broń").slice(0, 40), dmg: String(w.dmg || "").slice(0, 16) })).slice(0, 8),
    skills: W.list(src.skills).map((s) => ({ name: String(s.name || "").slice(0, 30), value: Math.max(0, Math.min(150, Math.round(Number(s.value) || 0))) })).filter((s) => s.name).slice(0, 12),
    notes: String(src.notes || "").slice(0, 500),
  };
}

export const bonusOf = (m, k) => W.bonus(m.ch[k] || 0);

// Obrażenia broni potwora: „+BS+4” → Bonus Siły + 4.
export function monsterDamage(m, dmg) {
  const s = String(dmg || "").toUpperCase().replace(/\s+/g, "").replace(/−/g, "-");
  const withSB = /BS|SB/.test(s);
  const rest = s.replace(/\+?(BS|SB)/g, "");
  if (rest && !/^[+-]?\d+$/.test(rest)) return null;
  return (withSB ? bonusOf(m, "S") : 0) + (rest ? parseInt(rest, 10) : 0);
}

export class Bestiary extends EventTarget {
  constructor(fb) {
    super();
    this.fb = fb;
    this.items = {};
    this.unsub = null;
  }
  get path() { return "users/" + this.fb.uid + "/bestiary"; }
  start() {
    if (this.unsub) return;
    this.unsub = this.fb.db.onValue(this.fb.ref(this.path), (s) => {
      this.items = s.val() || {};
      this.dispatchEvent(new Event("change"));
    }, () => {});
  }
  // Czeka na pierwsze wczytanie (lista potworów potrzebna od razu, np. w oknie walki).
  async ready() {
    this.start();
    if (!this.loaded) { this.items = (await this.fb.db.get(this.fb.ref(this.path))).val() || {}; this.loaded = true; }
  }
  stop() { if (this.unsub) this.unsub(); this.unsub = null; }
  // Własne potwory i gotowe przykłady razem: [{ id, preset, m }]
  all() {
    const own = Object.entries(this.items).map(([id, m]) => ({ id, preset: false, m: normalizeMonster(m) }))
      .sort((a, b) => a.m.name.localeCompare(b.m.name, "pl"));
    return [...own, ...PRESETS.map((p) => ({ id: p.id, preset: true, m: normalizeMonster(p) }))];
  }
  get(id) {
    if (this.items[id]) return normalizeMonster(this.items[id]);
    const p = PRESETS.find((x) => x.id === id);
    return p ? normalizeMonster(p) : null;
  }
  save(id, m) {
    const data = { ...normalizeMonster(m), updatedAt: this.fb.TS() };
    if (id && this.items[id]) return this.fb.db.set(this.fb.ref(this.path + "/" + id), data).then(() => id);
    const ref = this.fb.db.push(this.fb.ref(this.path));
    return this.fb.db.set(ref, data).then(() => ref.key);
  }
  remove(id) { return this.fb.db.remove(this.fb.ref(this.path + "/" + id)); }
}
