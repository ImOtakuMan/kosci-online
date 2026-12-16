// Znaki gwiezdne Starego Świata (WFRP 4. ed.) według pomocy dla graczy
// „Znaki gwiezdne Starego Świata”. Numer = wynik na k20 przy losowaniu.
// desc: opis z dokumentu; trait i patron to jego dwie części (czego znak jest symbolem / komu patronuje).

// Pora roku, w której znak góruje na niebie, i jak go widać (wg Warhammer Wiki: „Star Signs”,
// źródła: WFRP 2 ed. Companion, WFRP 4 ed. Archives of the Empire vol. II).
const SKY = [
  ["środek zimy", "surowa twarz pustelnika"],
  ["środek zimy", "wielki krzyż w kształcie litery X"],
  ["późna zima i wczesna wiosna", "łucznik z napiętym łukiem"],
  ["wczesna wiosna", "wół"],
  ["wiosna", "smok stający dęba"],
  ["wiosna", "czerwone i błękitne gwiazdy widoczne tylko o zmierzchu"],
  ["późna wiosna i wczesne lato", "krasnolud z pendentem przez pierś"],
  ["wczesne lato", "sowa"],
  ["lato", "uśmiechnięta twarz"],
  ["środek lata", "dwa woły"],
  ["późne lato", "wirująca tancerka"],
  ["późne lato i wczesna jesień", "bęben"],
  ["jesień", "podskakujący dudziarz"],
  ["jesień", "pusta plama na niebie, bez ani jednej gwiazdy"],
  ["jesień", "wóz z jednym kołem"],
  ["późna jesień", "kozioł"],
  ["wczesna zima", "kocioł"],
  ["zima", "dwie monety"],
  ["zima", "nóż chirurga"],
  ["zima", "jedna jasna gwiazda"],
];

export const STAR_SIGNS = [
  [1, "Wymund Pustelnik", "Znak wytrwałości, uporu i samotniczej wędrówki; patronuje tym, którzy kroczą własną drogą, nie zważając na przeciwności losu."],
  [2, "Wielki Krzyż", "Symbol jasności umysłu, prawdy i surowej sprawiedliwości; znak ludzi zdyscyplinowanych, kierujących się honorem i zasadami."],
  [3, "Sznur Mierniczy", "Znak precyzji, równowagi i celności; patronuje osobom opanowanym, dokładnym i potrafiącym zachować zimną krew w chaosie."],
  [4, "Wół Gnuthus", "Symbol wiernej służby, cierpliwości i ciężkiej pracy; znak ludzi niezawodnych, twardo stąpających po ziemi i lojalnych wobec towarzyszy."],
  [5, "Smok Dragomas", "Znak odwagi, dumy i porywczości; patronuje tym, którzy nie boją się ryzyka, śmiało stawiają czoła zagrożeniom i szukają chwały."],
  [6, "Gwiazda Wieczorna", "Symbol tajemnicy, cienia i ukrytej wiedzy; znak osób spostrzegawczych, skrytych i świetnie odnajdujących się w półmroku."],
  [7, "Pas Grungniego", "Znak rzemiosła wojennego, hartu ducha i niezłomności; patronuje wojownikom, kowalom i wszystkim, którzy polegają na sile własnych rąk."],
  [8, "Mędrzec Mammit", "Symbol mądrości, intelektu i chłodnej kalkulacji; znak uczonych, strategów oraz tych, którzy przedkładają rozum nad emocje."],
  [9, "Głupiec Mummit", "Znak instynktu, ślepego trafu i nieprzewidywalności; patronuje ryzykantom i szczęściarzom, nad którymi czuwa przewrotny los."],
  [10, "Dwa Byki", "Symbol płodności, rzemiosła i obfitości; znak twórców, budowniczych i osób ceniących sobie solidną, namacalną pracę."],
  [11, "Tancerka", "Znak namiętności, wdzięku i bezkompromisowej pasji; patronuje tym, którzy żyją chwilą, kierują się sercem i potrafią oczarować otoczenie."],
  [12, "Bębniarz", "Symbol biesiady, hedonizmu i głośnej zabawy; znak hulaków, wędrowców i dusz towarzystwa, które nie potrafią usiedzieć w jednym miejscu."],
  [13, "Dudy", "Znak oszustwa, uroku osobistego i zręcznej manipulacji; patronuje spryciarzom, kuglarzom i wszystkim, którzy potrafią wyjść cało z każdej opresji."],
  [14, "Vobist Ulotny", "Symbol mroku, niepewności i nieuchwytnego przeczuwania zagrożeń; znak osób o wyostrzonych zmysłach, wyczulonych na to, co kryje się w cieniu."],
  [15, "Złamany Wóz", "Znak dumy, trudnego losu i hartu wykuwanego w cierpieniu; patronuje pechowcom, którzy mimo życiowych upadków zawsze potrafią się podnieść."],
  [16, "Tłusty Kozioł", "Symbol nieokiełznanej dzikości, popędów i bliskości z naturą; znak ludzi swobodnych, kierujących się pierwotnym instynktem i rozumiejących zwierzęta."],
  [17, "Kocioł Rhyi", "Znak łaski, współczucia, tworzenia i nieuchronności śmierci; patronuje uzdrowicielom, opiekunom oraz osobom o głębokiej sile wewnętrznej."],
  [18, "Złoty Kogut", "Symbol kupców, sprytu, ambicji i pogoni za zyskiem; znak ludzi obrotnych, potrafiących ubić interes w każdych warunkach."],
  [19, "Piła do Kości", "Znak wiedzy medycznej, rzemiosła i pragmatycznego podejścia do życia; patronuje cyrulikom, uczonym i tym, którzy nie boją się trudnych, brudnych zadań."],
  [20, "Gwiazda Uroku", "Znak przeznaczenia, mistycyzmu i magii; patronuje osobom naznaczonym przez los, obdarzonym nadnaturalną wrażliwością lub uśpionym darem."],
].map(([n, name, desc], i) => {
  const [a, b] = desc.split("; ");
  const trait = a.trim() + ".";
  const patron = b ? b.charAt(0).toUpperCase() + b.slice(1) : "";
  const [season, sky] = SKY[i];
  return { n, name, desc, trait, patron, season, sky, img: "assets/stol/gwiazdy/" + String(n).padStart(2, "0") + ".png" };
});

export function starSign(n) {
  return STAR_SIGNS[n - 1] || null;
}
