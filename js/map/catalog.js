// Spis elementów map: tereny, ściany, obiekty i pionki. Grafiki leżą w assets/mapa (prompty.md).
// Kod terenu to jeden znak, bo wiersz mapy zapisujemy w bazie jako napis (jeden znak = jedno pole).
// Raz użytego kodu nie zmieniaj: stare mapy przestałyby się zgadzać.

const DIR = "assets/mapa/";

// prio: teren z wyższą liczbą zachodzi miękkim brzegiem na niższe. hard: podłogi i dachy z ostrą krawędzią pola.
// cost: koszt wejścia (1 zwykły, 2 trudny teren, 0 nie da się wejść). rim: kolor rantu przy brzegu.
export const TERRAINS = [
  { c: "g", id: "trawa", name: "Trawa", group: "Teren", prio: 20 },
  { c: "s", id: "step", name: "Sucha trawa", group: "Teren", prio: 19 },
  { c: "l", id: "las", name: "Runo leśne", group: "Teren", prio: 21 },
  { c: "z", id: "ziemia", name: "Ziemia i drogi", group: "Teren", prio: 26, rim: "rgba(50,34,18,0.35)" },
  { c: "p", id: "piasek", name: "Piasek", group: "Teren", prio: 12 },
  { c: "r", id: "zwir", name: "Żwir", group: "Teren", prio: 27 },
  { c: "n", id: "snieg", name: "Śnieg", group: "Teren", prio: 24, cost: 2, rim: "rgba(120,150,190,0.45)" },
  { c: "b", id: "bagno", name: "Bagno", group: "Teren", prio: 25, cost: 2, rim: "rgba(20,22,10,0.45)" },
  { c: "i", id: "grota", name: "Dno jaskini", group: "Teren", prio: 10 },
  { c: "k", id: "skala", name: "Lita skała", group: "Teren", prio: 40, cost: 0, rim: "rgba(0,0,0,0.7)" },
  { c: "w", id: "woda", name: "Płytka woda", group: "Woda i ogień", prio: 30, cost: 2, rim: "rgba(225,240,230,0.55)" },
  { c: "W", id: "glebia", name: "Głęboka woda", group: "Woda i ogień", prio: 31, cost: 0, rim: "rgba(150,200,200,0.35)" },
  { c: "d", id: "lod", name: "Lód", group: "Woda i ogień", prio: 32, cost: 2, rim: "rgba(240,250,255,0.6)" },
  { c: "v", id: "lawa", name: "Lawa", group: "Woda i ogień", prio: 33, cost: 0, rim: "rgba(255,150,40,0.6)" },
  { c: "B", id: "bruk", name: "Bruk", group: "Podłogi", hard: true },
  { c: "K", id: "plyty", name: "Kamienne płyty", group: "Podłogi", hard: true },
  { c: "D", id: "deski", name: "Deski", group: "Podłogi", hard: true },
  { c: "L", id: "loch", name: "Posadzka lochu", group: "Podłogi", hard: true },
  { c: "M", id: "marmur", name: "Marmur", group: "Podłogi", hard: true },
  { c: "S", id: "sloma", name: "Słoma", group: "Podłogi", hard: true },
  { c: "T", id: "dachowka", name: "Dachówka", group: "Dachy", hard: true, cost: 0 },
  { c: "H", id: "strzecha", name: "Strzecha", group: "Dachy", hard: true, cost: 0 },
  { c: ".", id: "pustka", name: "Pustka", group: "Dachy", hard: true, cost: 0, color: "#0d0906" },
];
export const FOG = "?"; // pole zakryte mgłą w wersji mapy dla graczy
const BY_CODE = new Map(TERRAINS.map((t) => [t.c, t]));
export const terrain = (c) => BY_CODE.get(c) || null;
export const terrainURL = (id) => DIR + "teren/" + id + ".jpg";
export const TEX_CELLS = 4; // jedna tekstura pokrywa 4 × 4 pola

// Ściany leżą na krawędziach pól. w: grubość w polach. block: nie przejdziesz, see: widać przez nią.
export const WALLS = [
  { id: "kamien", name: "Mur kamienny", tex: "mur", w: 0.26, block: true },
  { id: "drewno", name: "Ściana drewniana", tex: "belki", w: 0.18, block: true },
  { id: "plot", name: "Niski murek", tex: "mur", w: 0.13, block: true, see: true },
  { id: "drzwi", name: "Drzwi", tex: "belki", w: 0.14, block: true, door: true },
  { id: "drzwi_otw", name: "Drzwi otwarte", tex: "belki", w: 0.14, door: true, see: true, open: true },
  { id: "okno", name: "Okno", tex: "mur", w: 0.2, block: true, see: true, glass: true },
  { id: "krata", name: "Krata", tex: "mur", w: 0.16, block: true, see: true, bars: true },
];
const WALL_BY = new Map(WALLS.map((w) => [w.id, w]));
export const wallType = (id) => WALL_BY.get(id) || null;

// Obiekty: [id, nazwa, szerokość w polach]. Wysokość wynika z proporcji grafiki.
const G = (group, list) => list.map(([id, name, size, o]) => ({ id, name, size, group, ...(o || {}) }));
const UP = { layer: 2 }; // korony drzew i latarnie: nad pionkami
const DOWN = { layer: 0 }; // dywany, plamy, schody: pod meblami
export const OBJECTS = [
  ...G("Przyroda", [["dab", "Dąb", 3, UP], ["swierk", "Świerk", 2.4, UP], ["drzewo_jesien", "Drzewo jesienne", 2.6, UP], ["drzewo_martwe", "Martwe drzewo", 2.4, UP],
    ["krzak", "Krzak", 1], ["krzak_jagody", "Krzak z jagodami", 1], ["glaz", "Głaz", 1.5], ["kamienie", "Kamienie", 1], ["pien", "Pień", 0.8], ["kloda", "Kłoda", 2], ["grzyby", "Grzyby", 0.7], ["trzciny", "Trzciny", 1]]),
  ...G("Wnętrza", [["stol_dlugi", "Długi stół", 2], ["stol_okragly", "Okrągły stół", 1.2], ["krzeslo", "Krzesło", 0.55], ["lawa", "Ława", 1.6], ["lozko", "Łóżko", 1], ["lozko_duze", "Duże łóżko", 1.4],
    ["beczka", "Beczka", 0.7], ["skrzynia", "Skrzynia", 0.8], ["kufer", "Kufer", 0.8], ["regal", "Regał", 1.6], ["kominek", "Kominek", 1.5], ["dywan", "Dywan", 2.6, DOWN], ["biurko", "Biurko", 1.3]]),
  ...G("Lochy i świątynie", [["kolumna", "Kolumna", 0.9], ["oltarz", "Ołtarz", 1.5], ["sarkofag", "Sarkofag", 1.6], ["posag", "Posąg", 1], ["schody_dol", "Schody w dół", 1.4, DOWN], ["schody_krete", "Kręte schody", 1.8, DOWN],
    ["studnia", "Studnia", 1.2], ["klapa", "Krata w podłodze", 1, DOWN], ["kosci", "Kości", 0.9, DOWN], ["pajeczyna", "Pajęczyna", 1.2, UP], ["krag", "Krąg rytualny", 3, DOWN], ["swiecznik", "Świecznik", 0.7],
    ["gruz", "Gruz", 1.2], ["klatka", "Klatka", 1], ["krew", "Plama krwi", 1.1, DOWN]]),
  ...G("Miasto i obóz", [["woz", "Wóz", 2.2], ["stragan", "Stragan", 2], ["ognisko", "Ognisko", 1], ["namiot", "Namiot", 2.2], ["kowadlo", "Kowadło", 0.8], ["palenisko", "Palenisko kuźni", 1.5],
    ["stog", "Stóg siana", 1.6], ["drewno", "Stos drewna", 1.4], ["fontanna", "Fontanna", 2.6], ["lodka", "Łódka", 2.2], ["nagrobek", "Nagrobek", 1], ["worki", "Worki", 1],
    ["most", "Most", 3, DOWN], ["plotek", "Płot", 2], ["kaluza", "Kałuża", 1.3, DOWN], ["skarb", "Otwarty skarb", 0.9], ["kociol", "Kocioł", 0.8], ["armata", "Armata", 1.6], ["latarnia", "Latarnia", 0.7, UP], ["drabina", "Drabina", 1.6]]),
];
const OBJ_BY = new Map(OBJECTS.map((o) => [o.id, o]));
export const object = (id) => OBJ_BY.get(id) || null;
export const objectURL = (id) => DIR + "obiekty/" + id + ".png";

// Pionki wrogów i BN. foe: domyślnie czerwona obwódka. sz: Szybkość z podręcznika 4 ed. albo zbliżona.
export const PAWNS = [
  { id: "goblin", name: "Goblin", foe: true }, { id: "ork", name: "Ork", foe: true }, { id: "szkielet", name: "Szkielet", foe: true },
  { id: "zombie", name: "Zombie", foe: true }, { id: "wilk", name: "Wilk", foe: true, sz: 9 }, { id: "szczur", name: "Wielki szczur", foe: true },
  { id: "pajak", name: "Wielki pająk", foe: true, sz: 5 }, { id: "bandyta", name: "Bandyta", foe: true }, { id: "straznik", name: "Strażnik" },
  { id: "kultysta", name: "Kultysta", foe: true }, { id: "demon", name: "Demon", foe: true }, { id: "troll", name: "Troll", foe: true, sz: 6, size: 2 },
  { id: "karczmarz", name: "Karczmarz" }, { id: "kupiec", name: "Kupiec" }, { id: "chlop", name: "Chłop" }, { id: "szlachcic", name: "Szlachcic" },
  { id: "kaplan", name: "Kapłan" }, { id: "wiedzma", name: "Wiedźma" }, { id: "rycerz", name: "Rycerz" }, { id: "kon", name: "Koń", sz: 8, size: 2 },
  { id: "niedzwiedz", name: "Niedźwiedź", foe: true, size: 2 }, { id: "duch", name: "Duch", foe: true }, { id: "smok", name: "Smok", foe: true, sz: 6, size: 3 }, { id: "dziecko", name: "Dziecko" },
];
const PAWN_BY = new Map(PAWNS.map((p) => [p.id, p]));
export const pawn = (id) => PAWN_BY.get(id) || null;
export const pawnURL = (id) => DIR + "pionki/" + id + ".jpg";
export const PAWN_COLORS = ["#4f8a3a", "#b3261e", "#c99a3c", "#3b6fb0", "#7a4bb0", "#2f8f8a", "#d0701f", "#8a8a8a"];
