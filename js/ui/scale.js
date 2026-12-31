// Rozmiar interfejsu: na mniejszych ekranach cała strona zmniejsza się jak przy powiększeniu
// przeglądarki (CSS zoom na <html>), żeby stół, portrety i historia mieściły się jak na dużym monitorze.
// Gracz może też wybrać rozmiar ręcznie; wybór zostaje w tej przeglądarce (localStorage kosci.ui).
//
// Przy zoomie getBoundingClientRect, clientX/clientY i innerWidth są w pikselach ekranu, a style
// (left, top, width) w pikselach strony, więc kod ustawiający położenie dzieli przez uiZoom().
// Jednostki vh/vw też by się zmniejszały, dlatego CSS używa --vh i --vw liczonych tutaj.

const KEY = "kosci.ui";
const DESIGN_W = 1920; // na takiej szerokości (i większej) strona ma 100%
const MIN = 0.7;

export const SCALE_CHOICES = [
  ["auto", "Automatycznie (zalecane)"],
  ["1.5", "150%"],
  ["1.25", "125%"],
  ["1.1", "110%"],
  ["1", "100%"],
  ["0.9", "90%"],
  ["0.8", "80%"],
  ["0.7", "70%"],
];

let zoom = 1;

export function getScalePref() {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}").scale || "auto"; } catch { return "auto"; }
}

export function setScalePref(v) {
  localStorage.setItem(KEY, JSON.stringify({ scale: v }));
  applyScale();
}

export function uiZoom() { return zoom; }

function autoZoom() {
  const z = Math.min(1, Math.max(MIN, innerWidth / DESIGN_W));
  return Math.round(z * 20) / 20; // co 5%, żeby drobna zmiana okna nie przestawiała wszystkiego
}

export function applyScale() {
  const pref = getScalePref();
  const z = pref === "auto" ? autoZoom() : Math.min(1.5, Math.max(0.5, Number(pref) || 1));
  const root = document.documentElement;
  root.style.zoom = z === 1 ? "" : String(z);
  root.style.setProperty("--vh", innerHeight / z / 100 + "px");
  root.style.setProperty("--vw", innerWidth / z / 100 + "px");
  if (z !== zoom) {
    zoom = z;
    dispatchEvent(new Event("uizoom"));
  }
}

applyScale();
addEventListener("resize", applyScale);
