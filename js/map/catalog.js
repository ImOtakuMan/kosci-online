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
  { c: "m", id: "mech", name: "Mech jaskiniowy", group: "Teren", prio: 11 },
  { c: "u", id: "igliwie", name: "Igliwie", group: "Teren", prio: 22 },
  { c: "a", id: "spekana", name: "Spękana ziemia", group: "Teren", prio: 13 },
  { c: "e", id: "bloto", name: "Rozjeżdżone błoto", group: "Teren", prio: 28, cost: 2, rim: "rgba(30,20,10,0.4)" },
  { c: "o", id: "popiol", name: "Popiół", group: "Teren", prio: 14 },
  { c: "G", id: "gory", name: "Górska skała", group: "Teren", prio: 35, cost: 2, rim: "rgba(20,16,12,0.5)" },
  { c: "N", id: "gory_snieg", name: "Ośnieżona skała", group: "Teren", prio: 36, cost: 2, rim: "rgba(60,70,90,0.45)" },
  { c: "q", id: "topiel", name: "Mokradło z rzęsą", group: "Woda i ogień", prio: 29, cost: 2, rim: "rgba(20,28,10,0.5)" },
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
  { c: "Z", id: "mozaika", name: "Mozaika", group: "Podłogi", hard: true },
  { c: "P", id: "parkiet", name: "Parkiet", group: "Podłogi", hard: true },
  { c: "C", id: "cegla", name: "Ceglana posadzka", group: "Podłogi", hard: true },
  { c: "Y", id: "lupek", name: "Łupek", group: "Dachy", hard: true, cost: 0 },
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

// Obiekty: [id, nazwa, dłuższy bok w polach, dodatki]. Drugi bok wynika z proporcji grafiki.
// layer: 0 pod meblami (dywany, plamy, schody), 1 zwykły, 2 nad pionkami (korony drzew).
// nat: losowy obrót przy stawianiu. light: świeci { r: zasięg w polach, c: kolor, f: migocze }.
// block: zatrzymuje światło (jaka część rozmiaru jest pełna). none: bez grafiki, samo światło.
const G = (group, list, base = {}) => list.map(([id, name, size, o]) => ({ id, name, size, group, ...base, ...(o || {}) }));
const UP = { layer: 2 }, DOWN = { layer: 0 }, FIX = { nat: false };
const FIRE = "#ffb45e", CANDLE = "#ffdf9f";
const glow = (r, c = FIRE, f = true) => ({ light: { r, c, f } });
const NAT = { nat: true };
export const OBJECTS = [
  ...G("Las", [["dab", "Dąb", 3, UP], ["swierk", "Świerk", 2.4, UP], ["sosna", "Sosna", 2.4, UP], ["brzoza", "Brzoza", 2.4, UP], ["drzewo_jesien", "Drzewo jesienne", 2.6, UP], ["wierzba", "Wierzba", 3.4, UP], ["drzewo_martwe", "Martwe drzewo", 2.4, UP],
    ["krzak", "Krzak", 1], ["krzak_jagody", "Krzak z jagodami", 1], ["ciernie", "Ciernie", 1.4], ["paprocie", "Paprocie", 1], ["kwiaty", "Kwiaty", 1, DOWN], ["pien", "Pień", 0.8], ["dziupla", "Spróchniały pień", 1.1], ["kloda", "Kłoda", 2], ["wykrot", "Wykrot", 3.4],
    ["grzyby", "Grzyby", 0.7], ["czarci_krag", "Czarci krąg", 1.6, DOWN], ["mrowisko", "Mrowisko", 1], ["nora", "Nora", 1, DOWN], ["glaz", "Głaz", 1.5], ["kamienie", "Kamienie", 1], ["kamien_run", "Kamień runiczny", 1, FIX]], NAT),
  ...G("Bagno", [["trzciny", "Trzciny", 1], ["trzcina_gesta", "Gęste trzciny", 1.5], ["kepa", "Kępa turzycy", 1.1], ["lilie", "Lilie wodne", 1.4, DOWN], ["cyprys", "Martwy cyprys", 2.6, UP], ["korzenie", "Korzenie", 1.8], ["bulgot", "Trujący bulgot", 1.6, { ...DOWN, ...glow(2, "#8fe05a", true) }],
    ["klody_woda", "Zatopione kłody", 2], ["zebra", "Żebra bestii", 2.4], ["wrak", "Wrak łodzi", 2.2], ["kladka", "Kładka", 3, { ...DOWN, ...FIX }], ["totem", "Totem", 1, FIX], ["wiecierz", "Wiecierz", 1.2]], NAT),
  ...G("Góry", [["szczyt", "Szczyt", 7, { block: 0.5 }], ["szczyt_snieg", "Ośnieżony szczyt", 7, { block: 0.5 }], ["grzbiet", "Grzbiet górski", 9], ["wzgorze", "Wzgórze", 5, DOWN], ["polka", "Skalna półka", 3], ["iglica", "Iglica skalna", 1.6, { block: 0.6 }], ["glazy", "Wielkie głazy", 2.6, { block: 0.5 }],
    ["urwisko", "Urwisko", 4, FIX], ["urwisko_rog", "Urwisko (róg)", 3, FIX], ["wodospad", "Wodospad", 3, FIX], ["schody_skalne", "Schody w skale", 2.4, { ...DOWN, ...FIX }], ["wejscie", "Wejście do jaskini", 3, FIX]], NAT),
  ...G("Jaskinia", [["stalagnat", "Kolumna skalna do sklepienia", 1.8, { block: 0.62 }], ["stalagnat_maly", "Wąska kolumna skalna", 1.1, { block: 0.6 }], ["stalagmity", "Stalagmity", 1.4], ["stalagmit", "Duży stalagmit", 1], ["rumowisko", "Zawalisko", 2.4, { block: 0.5 }],
    ["krysztaly_nieb", "Niebieskie kryształy", 1.2, glow(4, "#6fc4ff", false)], ["krysztaly_ziel", "Zielone kryształy", 1.2, glow(4, "#74e6a0", false)], ["grzyby_swiec", "Świecące grzyby", 0.9, glow(3, "#6fe0d0", false)],
    ["szczelina", "Szczelina", 3, DOWN], ["otchlan", "Otchłań", 2.4, DOWN], ["sadzawka", "Sadzawka", 2.4, DOWN], ["jaja", "Pajęcze jaja", 1.3], ["kosci", "Kości", 0.9, DOWN], ["pajeczyna", "Pajęczyna", 1.2, UP]], NAT),
  ...G("Filary do sklepienia", [["filar_okr", "Filar okrągły", 1.1, { block: 0.7 }], ["filar_kwadrat", "Filar kwadratowy", 1.1, { block: 0.78 }], ["filar_osmio", "Filar ośmiokątny", 1.1, { block: 0.7 }], ["filar_wiazka", "Filar gotycki", 1.3, { block: 0.7 }], ["filar_cegla", "Filar z cegły", 1.1, { block: 0.78 }],
    ["filar_pekniety", "Filar pęknięty", 1.3, { block: 0.55 }], ["filar_drewno", "Słup drewniany", 0.6, { block: 0.7 }], ["filar_marmur", "Filar marmurowy", 1.1, { block: 0.7 }], ["filar_pol", "Półfilar przy ścianie", 1.1], ["filar_naroznik", "Filar narożny", 1.2],
    ["filar_czaszki", "Filar z czaszkami", 1.2, { block: 0.7 }], ["filar_bluszcz", "Filar z bluszczem", 1.3, { block: 0.6 }], ["kolumna", "Niska kolumna", 0.9]]),
  ...G("Lochy", [["sarkofag", "Sarkofag", 1.6], ["trumna", "Otwarta trumna", 1.6], ["klatka", "Klatka", 1], ["loze_tortur", "Łoże tortur", 1.7], ["dyby", "Dyby", 1.2], ["kajdany", "Kajdany", 0.8, DOWN], ["siennik", "Siennik więźnia", 1.2], ["czaszki", "Stos czaszek", 0.9], ["gruz", "Gruz", 1.2], ["beczka_rozbita", "Rozbita beczka", 0.9],
    ["dol_kolce", "Dół z kolcami", 1.4, DOWN], ["plyta", "Płyta naciskowa", 0.8, DOWN], ["dzwignia", "Dźwignia", 0.5], ["klapa_drewno", "Klapa", 1, DOWN], ["klapa", "Krata w podłodze", 1, DOWN], ["schody_dol", "Schody w dół", 1.4, DOWN], ["schody_krete", "Kręte schody", 1.8, DOWN], ["stojak", "Stojak z bronią", 1.4], ["krew", "Plama krwi", 1.1, DOWN], ["skarb", "Otwarty skarb", 0.9]]),
  ...G("Świątynia", [["oltarz", "Ołtarz", 1.5, glow(3, CANDLE)], ["oltarz_krwi", "Krwawy ołtarz", 1.6], ["lawa_kosc", "Ława kościelna", 2], ["pulpit", "Pulpit z księgą", 0.8], ["misa_ognia", "Misa z żarem", 0.9, glow(5)], ["swiece", "Świece", 0.7, glow(3.5, CANDLE)], ["swiecznik", "Świecznik", 0.7, glow(4, CANDLE)], ["posag", "Posąg", 1], ["posag_mlot", "Posąg z młotem", 1.2],
    ["chrzcielnica", "Chrzcielnica", 1], ["dzwon", "Dzwon", 1.2], ["kadzielnica", "Kadzielnica", 0.7], ["organy", "Organy", 2], ["klecznik", "Klęcznik", 0.7], ["mozaika_slonce", "Mozaika słońca", 3, DOWN], ["krag", "Krąg rytualny", 3, DOWN]]),
  ...G("Wnętrza", [["kominek", "Kominek", 1.6, glow(5)], ["piec", "Piec chlebowy", 1.6, glow(2.5)], ["stol_dlugi", "Długi stół", 2], ["stol_okragly", "Okrągły stół", 1.2], ["stol_karty", "Stół do kart", 1], ["krzeslo", "Krzesło", 0.55], ["fotel", "Fotel", 0.8], ["lawa", "Ława", 1.6], ["lada", "Lada", 2.6],
    ["lozko", "Łóżko", 1], ["lozko_duze", "Duże łóżko", 1.4], ["szafa", "Szafa", 1.2], ["komoda", "Komoda", 1.1], ["biurko", "Biurko", 1.3, glow(2.5, CANDLE)], ["regal", "Regał", 1.6], ["spizarnia", "Półka spiżarni", 1.5], ["beczka", "Beczka", 0.7], ["beczki", "Beczki na stojaku", 1.8], ["skrzynia", "Skrzynia", 0.8], ["kufer", "Kufer", 0.8], ["wanna", "Wanna", 1.3],
    ["dywan", "Dywan", 2.6, DOWN], ["dywan_okr", "Okrągły dywan", 2, DOWN], ["skora", "Niedźwiedzia skóra", 2, DOWN]]),
  ...G("Miasto i port", [["latarnia", "Latarnia", 0.9, { ...UP, ...glow(6, CANDLE) }], ["woz", "Wóz", 2.2], ["kareta", "Kareta", 2.4], ["taczka", "Taczka", 1.1], ["stragan", "Stragan", 2], ["studnia", "Studnia", 1.2], ["fontanna", "Fontanna", 2.6], ["klomb", "Klomb", 1.4], ["koryto", "Koryto", 1.3], ["tablica", "Tablica ogłoszeń", 1.1], ["szubienica", "Szubienica", 1.6],
    ["wlaz", "Właz kanału", 0.8, DOWN], ["kowadlo", "Kowadło", 0.8], ["palenisko", "Palenisko kuźni", 1.5, glow(4.5)], ["stog", "Stóg siana", 1.6], ["worki", "Worki", 1], ["drewno", "Stos drewna", 1.4], ["plotek", "Płot", 2], ["drabina", "Drabina", 1.6], ["kaluza", "Kałuża", 1.3, DOWN], ["nagrobek", "Nagrobek", 1],
    ["most", "Most", 3, DOWN], ["pomost", "Pomost", 3, DOWN], ["lodka", "Łódka", 2.2], ["kotwica", "Kotwica", 1], ["skrzynie", "Stos skrzyń", 1.5], ["zuraw", "Żuraw", 2.6], ["sieci", "Sieci", 1.3]]),
  ...G("Obóz i wojna", [["ognisko", "Ognisko", 1, glow(6)], ["kuchnia_pol", "Kocioł nad żarem", 1.1, glow(3)], ["namiot", "Namiot", 2.2], ["pawilon", "Pawilon dowódcy", 3.4], ["poslanie", "Posłanie", 1], ["stol_mapy", "Stół z mapą", 1.3], ["proporzec", "Proporzec", 1.4], ["tarcza", "Tarcza strzelnicza", 1], ["barykada", "Barykada", 2.4], ["palisada", "Palisada", 3], ["kozly", "Kozły hiszpańskie", 2],
    ["armata", "Armata", 1.6], ["wozek_kul", "Wózek z kulami", 1.4], ["katapulta", "Katapulta", 2.6], ["balista", "Balista", 2]]),
  ...G("Magia i alchemia", [["portal", "Portal", 2.4, { ...DOWN, ...glow(5, "#6fc4ff") }], ["runy", "Krąg run", 2.4, { ...DOWN, ...glow(3, "#74e6a0", false) }], ["krysztal_czer", "Czerwony kryształ", 1, glow(4, "#ff6a4a")], ["stol_alch", "Stół alchemika", 1.8, glow(2.5, CANDLE)], ["alembik", "Alembik", 0.9], ["mikstury", "Półka z miksturami", 1.4], ["kociol", "Kocioł", 0.8, glow(2.5, "#8fe05a")],
    ["kula", "Kryształowa kula", 0.8, glow(1.8, "#dfe9ff", false)], ["ksiega", "Księga zaklęć", 0.8], ["ksiazki", "Stos książek", 0.7], ["globus", "Globus", 0.8], ["teleskop", "Teleskop", 1.1], ["stol_rytual", "Stół przywołań", 1.4]]),
  ...G("Światło", [["swiatlo", "Samo światło (bez obiektu)", 0.6, { none: true, layer: 2, light: { r: 5, c: FIRE, f: true } }]]),
];
// Światło noszone przez pionek; m: zasięg w metrach (podręcznik, w jardach zaokrąglonych do metrów).
export const TOKEN_LIGHTS = [{ id: "swieca", name: "Świeca", m: 10, c: "#ffdf9f" }, { id: "poch", name: "Pochodnia", m: 15, c: "#ffb45e" }, { id: "lat", name: "Latarnia", m: 20, c: "#ffd08a" }];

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
  { id: "nietoperz", name: "Wielki nietoperz", foe: true, sz: 8 }, { id: "topielec", name: "Topielec", foe: true }, { id: "jaszczur", name: "Jaszczuroczłek", foe: true }, { id: "minotaur", name: "Minotaur", foe: true, sz: 6, size: 2 },
  { id: "szkielet_luk", name: "Szkielet łucznik", foe: true }, { id: "wampir", name: "Wampir", foe: true, sz: 6 }, { id: "szczuroludz", name: "Szczuroczłek", foe: true, sz: 5 }, { id: "mutant", name: "Mutant", foe: true },
  { id: "krasnolud", name: "Krasnolud", sz: 3 }, { id: "elf", name: "Elf", sz: 5 }, { id: "czarodziej", name: "Czarodziej" }, { id: "lowca", name: "Łowca czarownic" },
];
const PAWN_BY = new Map(PAWNS.map((p) => [p.id, p]));
export const pawn = (id) => PAWN_BY.get(id) || null;
export const pawnURL = (id) => DIR + "pionki/" + id + ".jpg";
export const PAWN_COLORS = ["#4f8a3a", "#b3261e", "#c99a3c", "#3b6fb0", "#7a4bb0", "#2f8f8a", "#d0701f", "#8a8a8a"];
