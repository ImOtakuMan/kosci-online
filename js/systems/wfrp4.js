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

// ---------- zasady naszego stołu (konfiguracja) ----------
// Wszystkie progi i skale są tutaj, żeby dało się je zmienić bez grzebania w logice.
export const RULES = {
  luckyMax: 3,        // 01–03: Szczęście, test zawsze udany
  unluckyMin: 97,     // 97–100: Pech, test zawsze nieudany
  critOnDouble: true, // dublet (11, 22, … 99, 100) to krytyczny sukces albo krytyczna porażka
  customModMin: -100, // zakres własnego modyfikatora GM
  customModMax: 100,
};

// Trudność testu w skali naszego stołu: [id, nazwa, modyfikator].
export const DIFFICULTIES = [
  ["very_easy", "Bardzo łatwy", 30], ["easy", "Łatwy", 20], ["routine", "Rutynowy", 10],
  ["average", "Przeciętny", 0], ["challenging", "Wymagający", -10], ["difficult", "Trudny", -20],
  ["hard", "Bardzo trudny", -30],
];
export const DEFAULT_DIFF = "average";
// Skala z pierwszej wersji karty (podręcznik 4 ed.). Stare wpisy kroniki zapisały tylko id trudności,
// więc do ich opisu używamy tej tabeli (nowe wpisy mają też zapisany sam modyfikator).
const LEGACY_DIFFICULTIES = {
  very_easy: 60, easy: 40, average: 20, challenging: 0, difficult: -10, hard: -20, very_hard: -30,
};
const LEGACY_NAMES = {
  very_easy: "Bardzo łatwy", easy: "Łatwy", average: "Przeciętny", challenging: "Wymagający",
  difficult: "Trudny", hard: "Bardzo trudny", very_hard: "Ekstremalnie trudny",
};
export function difficulty(id) {
  return DIFFICULTIES.find((d) => d[0] === id) || DIFFICULTIES.find((d) => d[0] === DEFAULT_DIFF);
}
// Opis trudności zapisanej w teście: { diff, dm } (nowe) albo { diff } (stare wpisy).
export function difficultyOf(t) {
  if (!t || !t.diff) return null;
  if (Number.isFinite(t.dm)) {
    const d = DIFFICULTIES.find((x) => x[0] === t.diff);
    return [t.diff, d ? d[1] : "Trudność", t.dm];
  }
  if (t.diff in LEGACY_DIFFICULTIES) return [t.diff, LEGACY_NAMES[t.diff], LEGACY_DIFFICULTIES[t.diff]];
  return difficulty(t.diff);
}

// Szczęście i Pech dla każdego rzutu k100 (także zwykłego, bez testu).
export function luckOf(roll, unluckyMin = RULES.unluckyMin) {
  const v = roll === 0 ? 100 : roll;
  if (v <= RULES.luckyMax) return "lucky";
  if (v >= unluckyMin) return "unlucky";
  return "";
}
export const LUCK_TEXT = { lucky: "Szczęście!", unlucky: "Pech!" };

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
    wounds: { hardy: 0, cur: "", max: "" },
    spells: [],
    magic: { chanFor: "", chanSl: 0 },
    sin: 0,
    psych: "",
    corruption: "",
    notes: "",
  };
}

export const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
export const list = (v) => (Array.isArray(v) ? v.filter(Boolean) : v && typeof v === "object" ? Object.keys(v).sort((a, b) => a - b).map((k) => v[k]).filter(Boolean) : []);

// Uzupełnia brakujące pola (np. karta z bazy, w której puste wartości nie są zapisywane).
export function normalize(d) {
  const b = blank();
  const out = { ...b, ...(d || {}) };
  for (const k of ["info", "move", "basic", "fate", "xp", "amb", "party", "ap", "wealth", "wounds", "magic"]) out[k] = { ...b[k], ...((d && d[k]) || {}) };
  out.ch = Object.fromEntries(CHARS.map(([k]) => [k, { ...b.ch[k], ...((d && d.ch && d.ch[k]) || {}) }]));
  for (const k of ["adv", "talents", "weapons", "armour", "trappings", "spells"]) out[k] = list(d && d[k]);
  return out;
}

export function charValue(d, k) {
  const c = d.ch[k] || {};
  return num(c.i) + num(c.a);
}
export const bonus = (v) => Math.floor(v / 10);

// Obrażenia broni z karty: pole „Obrażenia” jak w podręczniku, np. „+BS+4”, „BS+3”, „+5”.
// BS (albo SB) to Bonus Siły. Zwraca { base, sb, add } albo null, gdy pola nie da się odczytać.
export function weaponDamage(d, text) {
  const sb = bonus(charValue(d, "S"));
  const s = String(text || "").toUpperCase().replace(/\s+/g, "").replace(/−/g, "-");
  if (!s) return null;
  const withSB = /BS|SB/.test(s);
  const rest = s.replace(/\+?(BS|SB)/g, "");
  if (rest && !/^[+-]?\d+$/.test(rest)) return null;
  const add = rest ? parseInt(rest, 10) : 0;
  return { base: (withSB ? sb : 0) + add, sb: withSB ? sb : 0, add };
}

// Lista do okienka obrażeń: walka bez broni (BS+0) i każda broń z karty.
export function damageList(d) {
  const sb = bonus(charValue(d, "S"));
  const out = [{ name: "Bez broni (pięści)", base: sb, how: "BS " + sb }];
  d.weapons.forEach((w) => {
    const r = weaponDamage(d, w.dmg);
    if (!w.name && !w.dmg) return;
    out.push(r
      ? { name: w.name || "Broń", base: r.base, how: (r.sb ? "BS " + r.sb : "") + (r.add ? (r.sb ? (r.add > 0 ? " + " : " − ") + Math.abs(r.add) : String(r.add)) : r.sb ? "" : "0") }
      : { name: w.name || "Broń", base: null, how: "nie rozumiem „" + w.dmg + "”" });
  });
  return out;
}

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
    // Żywotność: wpisana ręcznie (np. BN albo szybka postać) zastępuje wyliczoną
    woundsCalc: BS + 2 * BWt + BSW + num(d.wounds.hardy) * BWt,
    wounds: num(d.wounds.max) > 0 ? num(d.wounds.max) : BS + 2 * BWt + BSW + num(d.wounds.hardy) * BWt,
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

// Rozstrzygnięcie testu k100 (4 ed. z zasadami naszego stołu):
//  - sukces, gdy wynik ≤ wartość testu (00 liczy się jako 100),
//  - Szczęście (01–03) to zawsze sukces, Pech (97–100) zawsze porażka,
//  - Poziomy Sukcesu (PS) = dziesiątki celu − dziesiątki wyniku. Wynik testu i PS to dwie różne rzeczy:
//    0 PS bywa sukcesem (55 przeciw 52) i porażką (55 przeciw 58),
//  - dublet (11, 22, … 99, 100) to krytyk: przy sukcesie krytyczny sukces, przy porażce krytyczna porażka.
export function resolve(roll, target, unluckyMin = RULES.unluckyMin) {
  const v = roll === 0 ? 100 : roll;
  const luck = luckOf(v, unluckyMin);
  let success = v <= target;
  if (luck === "lucky") success = true;
  if (luck === "unlucky") success = false;
  let sl = Math.floor(target / 10) - Math.floor(v / 10);
  if (success && sl < 0) sl = 0;
  if (!success && sl > 0) sl = 0;
  const double = RULES.critOnDouble && (v === 100 || v % 11 === 0);
  const outcome = double ? (success ? "crit" : "fumble") : success ? "success" : "fail";
  return { success, sl, double, luck, outcome, roll: v, target };
}

// Test przeciwstawny: wygrywa więcej PS, przy remisie wyższa wartość testu,
// a przy pełnym remisie wynik jest nierozstrzygnięty (GM decyduje albo powtarza).
export function opposed(a, b) {
  if (a.sl !== b.sl) return a.sl > b.sl ? "a" : "b";
  if (a.target !== b.target) return a.target > b.target ? "a" : "b";
  return "tie";
}

export const OUTCOME_TEXT = { success: "Sukces", fail: "Porażka", crit: "Krytyczny sukces", fumble: "Krytyczna porażka" };

export function slText(r) {
  if (r.sl > 0) return "+" + r.sl;
  if (r.sl < 0) return "\u2212" + -r.sl;
  return "0";
}

// ---------- magia (zasady z pliku „Rzucanie czarów”) ----------
// Rzut na czar to test Języka Magicznego: czar działa, gdy PS ≥ PC (CN) czaru albo przy Szczęściu (01–03).
// Splatanie Magii: każdy PS obniża PC wybranego czaru o 1 na następną próbę.
// Pech w magii zaczyna się od 98 (nie od 97 jak w zwykłych testach).
// Składnik (tylko czary z PC > 0) kosztuje tyle srebrnych szylingów, ile wynosi PC; zużywa się
// przy udanym czarze albo przy Pechu (wtedy chroni przed Manifestacją Chaosu).
export const MAGIC = { unluckyMin: 98 };

export const CANTRIPS = [
  { name: "Dźwięk", cn: 0, range: "12 m", effect: "Tworzy dowolny cichy odgłos do 12 metrów (kroki, szept, brzęk monet)." },
  { name: "Zgaszenie", cn: 0, range: "12 m", effect: "Gasi jednym gestem mały płomień (świecę, pochodnię, latarnię) do 12 metrów." },
  { name: "Złodziejska Dłoń", cn: 0, range: "kilka metrów", effect: "Przesuwa mały przedmiot (do 0,5 kg, np. klucz ze stołu) na odległość kilku metrów." },
];

// Umiejętności maga z listy zaawansowanych: indeks w d.adv albo -1.
export function magicSkills(d) {
  const find = (re) => d.adv.findIndex((s) => s && re.test(String(s.name || "")));
  return { cast: find(/j[eę]zyk\s*magiczny|magick/i), chan: find(/splatani|channel/i) };
}

export const spellCN = (v) => Math.max(0, Math.floor(num(String(v ?? "").replace(/[^0-9]/g, ""))));

// sp: { k: "cast"|"chan", cn, ch (PS ze splatania), ing (czy był składnik) }
export function resolveSpell(roll, target, sp) {
  const r = resolve(roll, target, MAGIC.unluckyMin);
  if (sp.k === "chan") return { ...r, gained: r.success ? Math.max(0, r.sl) : 0 };
  const need = Math.max(0, num(sp.cn) - num(sp.ch));
  const cast = r.luck === "lucky" || (r.success && r.sl >= need);
  const usesIng = num(sp.cn) > 0;
  return {
    ...r, need, cast,
    extra: r.luck === "lucky",
    ingUsed: usesIng && !!sp.ing && (cast || r.luck === "unlucky"),
    manif: r.luck === "unlucky" && !(usesIng && sp.ing),
    ashes: r.luck === "unlucky" && usesIng && !!sp.ing,
  };
}

// Krótki opis wyniku czaru do kroniki i karty wyniku.
export function spellText(s, sp) {
  if (sp.k === "chan") return s.gained > 0 ? "zebrała moc: +" + s.gained + " PS" : "nie zebrała mocy";
  if (s.extra) return "czar działa + ekstra efekt";
  if (s.cast) return "czar działa";
  if (s.manif) return "Manifestacja Chaosu!";
  if (s.ashes) return "Pech: składnik spłonął";
  return "czar nie wypalił";
}
export function spellNote(s, sp) {
  if (sp.k === "chan") return s.gained > 0 ? "PC czaru „" + sp.n + "” niższy o " + s.gained + " przy następnej próbie." : "Splatanie nieudane, PC bez zmian.";
  const parts = [];
  if (s.extra) parts.push("Szczęście: czar wchodzi bez względu na PC. Dodaj ekstra efekt, np. +3 do obrażeń albo podwójny czas trwania.");
  else if (s.cast) parts.push("Potrzeba było " + s.need + " PS.");
  else parts.push("Za mało PS: potrzeba było " + s.need + ".");
  if (s.ashes) parts.push("Pech: składnik spalił się na popiół i pochłonął Chaos. Bez Manifestacji.");
  else if (s.manif) parts.push("Pech bez składnika: rzuć na tabelę Manifestacji Chaosu (rozstrzyga Mistrz Gry).");
  else if (s.ingUsed) parts.push("Składnik zużyty.");
  else if (num(sp.cn) > 0 && sp.ing) parts.push("Składnik zostaje w sakiewce.");
  return parts.join(" ");
}
