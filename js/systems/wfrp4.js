// Warhammer Fantasy Roleplay, 4. edycja: dane karty postaci, wartości liczone
// i rozstrzyganie testów k100. Interfejs karty (ui/sheet.js) bierze stąd układ pól,
// więc inny system RPG to po prostu inny moduł o tym samym kształcie.

export const id = "wfrp4";
export const name = "Warhammer Fantasy Roleplay (4 ed.)";

export const CHARS = [
  ["WW", "Walka Wręcz"], ["US", "Umiejętności Strzeleckie"], ["S", "Siła"], ["Wt", "Wytrzymałość"],
  ["I", "Inicjatywa"], ["Zw", "Zwinność"], ["Zr", "Zręczność"], ["Int", "Inteligencja"],
  ["SW", "Siła Woli"], ["Ogd", "Ogłada"],
];
export const CHAR_NAME = Object.fromEntries(CHARS);

// Umiejętności podstawowe z karty: [klucz, nazwa, cecha]
export const BASIC_SKILLS = [
  ["atletyka", "Atletyka", "Zw"], ["bb", "Broń Biała (Podstawowa)", "WW"], ["bbx", "Broń Biała", "WW"],
  ["charyzma", "Charyzma", "Ogd"], ["dowodzenie", "Dowodzenie", "Ogd"], ["hazard", "Hazard", "Int"],
  ["intuicja", "Intuicja", "I"], ["jezdziectwo", "Jeździectwo", "Zw"], ["mocna_glowa", "Mocna głowa", "Wt"],
  ["nawigacja", "Nawigacja", "I"], ["odpornosc", "Odporność", "Wt"], ["opanowanie", "Opanowanie", "SW"],
  ["oswajanie", "Oswajanie", "SW"], ["percepcja", "Percepcja", "I"], ["plotkowanie", "Plotkowanie", "Ogd"],
  ["powozenie", "Powożenie", "Zw"], ["przekupstwo", "Przekupstwo", "Ogd"], ["skradanie", "Skradanie", "Zw"],
  ["sztuka", "Sztuka", "Zr"], ["przetrwanie", "Sztuka Przetrwania", "Int"], ["targowanie", "Targowanie", "Ogd"],
  ["unik", "Unik", "Zw"], ["wioslarstwo", "Wioślarstwo", "S"], ["wspinaczka", "Wspinaczka", "S"],
  ["wystepy", "Występy", "Ogd"], ["zastraszanie", "Zastraszanie", "S"],
];

// Trudność testu (podręcznik 4 ed.): modyfikator do wartości testowanej.
export const DIFFICULTIES = [
  ["very_easy", "Bardzo łatwy", 60], ["easy", "Łatwy", 40], ["average", "Przeciętny", 20],
  ["challenging", "Wymagający", 0], ["difficult", "Trudny", -10], ["hard", "Bardzo trudny", -20],
  ["very_hard", "Ekstremalnie trudny", -30],
];
export const DEFAULT_DIFF = "challenging";
export function difficulty(id) {
  return DIFFICULTIES.find((d) => d[0] === id) || DIFFICULTIES.find((d) => d[0] === DEFAULT_DIFF);
}

export const HIT_LOCATIONS = [["01–09", "Głowa"], ["10–24", "Lewa ręka"], ["25–44", "Prawa ręka"], ["45–79", "Korpus"], ["80–89", "Lewa noga"], ["90–00", "Prawa noga"]];

// Pusta karta. Listy trzymamy jako tablice (w bazie leżą jako obiekty z indeksami).
export function blank() {
  return {
    info: { race: "", class: "", career: "", careerLevel: "", careerPath: "", status: "", age: "", height: "", hair: "", eyes: "" },
    ch: Object.fromEntries(CHARS.map(([k]) => [k, { i: 0, a: 0 }])),
    move: { sz: 4 },
    basic: Object.fromEntries(BASIC_SKILLS.map(([k]) => [k, 0])),
    bbxName: "",
    adv: [],
    talents: [],
    fate: { fate: 0, fortune: 0, resilience: 0, resolve: 0, motivation: "" },
    xp: { cur: 0, spent: 0 },
    amb: { short: "", long: "" },
    party: { name: "", short: "", long: "", members: "" },
    weapons: [],
    armour: [],
    ap: { head: 0, larm: 0, rarm: 0, body: 0, lleg: 0, rleg: 0, shield: 0 },
    trappings: [],
    wealth: { zk: 0, s: 0, p: 0 },
    wounds: { hardy: 0, cur: "" },
    spells: [],
    sin: 0,
    psych: "",
    corruption: "",
    notes: "",
  };
}

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : v && typeof v === "object" ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]).filter(Boolean) : []);

// Uzupełnia brakujące pola (np. karta z bazy, w której puste wartości nie są zapisywane).
export function normalize(d) {
  const b = blank();
  const out = { ...b, ...(d || {}) };
  for (const k of ["info", "move", "basic", "fate", "xp", "amb", "party", "ap", "wealth", "wounds"]) out[k] = { ...b[k], ...((d && d[k]) || {}) };
  out.ch = Object.fromEntries(CHARS.map(([k]) => [k, { ...b.ch[k], ...((d && d.ch && d.ch[k]) || {}) }]));
  for (const k of ["adv", "talents", "weapons", "armour", "trappings", "spells"]) out[k] = list(d && d[k]);
  return out;
}

export function charValue(d, k) {
  const c = d.ch[k] || {};
  return num(c.i) + num(c.a);
}
export const bonus = (v) => Math.floor(v / 10);

// Wartości liczone na karcie (nie wpisuje się ich ręcznie).
export function derived(d) {
  const ch = Object.fromEntries(CHARS.map(([k]) => [k, charValue(d, k)]));
  const skills = Object.fromEntries(BASIC_SKILLS.map(([k, , c]) => [k, ch[c] + num(d.basic[k])]));
  const adv = d.adv.map((s) => (ch[s.ch] || 0) + num(s.a));
  const BS = bonus(ch.S), BWt = bonus(ch.Wt), BSW = bonus(ch.SW);
  const sz = num(d.move.sz);
  const encW = d.weapons.reduce((s, w) => s + num(w.enc), 0);
  const encA = d.armour.reduce((s, w) => s + num(w.enc), 0);
  const encT = d.trappings.reduce((s, w) => s + num(w.enc), 0);
  return {
    ch, skills, adv, BS, BWt, BSW,
    walk: sz * 2, run: sz * 4,
    xpTotal: num(d.xp.cur) + num(d.xp.spent),
    wounds: BS + 2 * BWt + BSW + num(d.wounds.hardy) * BWt,
    enc: { weapons: encW, armour: encA, trappings: encT, max: BS + BWt, total: encW + encA + encT },
  };
}

// Klucze testów: "ch:WW", "sk:percepcja", "adv:3". Zwraca nazwę i aktualną wartość.
export function testable(d, key) {
  const [kind, k] = String(key).split(":");
  const x = derived(d);
  if (kind === "ch" && CHAR_NAME[k]) return { key, label: CHAR_NAME[k] + " (" + k + ")", value: x.ch[k] };
  if (kind === "sk") {
    const s = BASIC_SKILLS.find((b) => b[0] === k);
    if (!s) return null;
    const label = k === "bbx" ? "Broń Biała (" + (d.bbxName || "…") + ")" : s[1];
    return { key, label: label + " (" + s[2] + ")", value: x.skills[k] };
  }
  if (kind === "adv") {
    const i = Number(k);
    const s = d.adv[i];
    if (!s || !s.name) return null;
    return { key, label: s.name + (s.ch ? " (" + s.ch + ")" : ""), value: x.adv[i] };
  }
  return null;
}

// Rozstrzygnięcie testu k100 według 4 ed.:
//  - sukces, gdy wynik ≤ wartość testu; 01–05 zawsze sukces, 96–00 zawsze porażka,
//  - Poziomy Sukcesu (PS) = dziesiątki celu − dziesiątki wyniku,
//  - dublet (11, 22, … 99, 00) to krytyk: przy sukcesie krytyczny sukces, przy porażce krytyczna porażka.
export function resolve(roll, target) {
  const v = roll === 0 ? 100 : roll;
  let success = v <= target;
  if (v <= 5) success = true;
  if (v >= 96) success = false;
  let sl = Math.floor(target / 10) - Math.floor(v / 10);
  if (success && sl < 0) sl = 0;
  if (!success && sl > 0) sl = 0;
  const double = v === 100 || (v % 11 === 0);
  const outcome = double ? (success ? "crit" : "fumble") : success ? "success" : "fail";
  return { success, sl, double, outcome, roll: v, target };
}

export const OUTCOME_TEXT = { success: "Sukces", fail: "Porażka", crit: "Krytyczny sukces", fumble: "Krytyczna porażka" };

export function slText(r) {
  if (r.sl > 0) return "+" + r.sl;
  if (r.sl < 0) return "\u2212" + -r.sl;
  return r.success ? "+0" : "\u22120";
}
