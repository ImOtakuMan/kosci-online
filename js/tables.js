// Wyglądy stołu. Wybiera je Mistrz Gry (meta.table w kampanii), a widzą wszyscy.
// Każdy wygląd to kolory sukna i znak wytarty na środku, rysowany wektorowo,
// więc stół wygląda ostro na każdym ekranie i nie potrzebuje plików graficznych.

export const TABLES = [
  { id: "felt", name: "Karczemne sukno", desc: "Zielone sukno z wytartym kręgiem", colors: ["#2e5a3b", "#21452d", "#0f2417"], ink: "rgba(230,200,140,0.07)", emblem: "compass" },
  { id: "comet", name: "Kometa Sigmara", desc: "Szkarłat Imperium i dwuogoniasta kometa", colors: ["#5c2020", "#441616", "#1e0909"], ink: "rgba(240,200,110,0.10)", emblem: "comet" },
  { id: "hammer", name: "Młot Sigmara", desc: "Granat i złoty młot Ghal Maraz", colors: ["#25344f", "#1a263c", "#0a1020"], ink: "rgba(235,200,120,0.10)", emblem: "hammer" },
  { id: "dwarf", name: "Karak", desc: "Kamień krasnoludzkiej twierdzy, kowadło i runy", colors: ["#4b4842", "#38352f", "#1a1815"], ink: "rgba(230,190,120,0.10)", emblem: "anvil", emblemAlpha: 0.26 },
  { id: "loren", name: "Athel Loren", desc: "Mech leśnych elfów i krąg liści", colors: ["#33492a", "#263a1f", "#0f1a0c"], ink: "rgba(210,230,160,0.09)", emblem: "leaves", emblemColor: "#9cc070" },
  { id: "leather", name: "Skórzana mata", desc: "Wytarta skóra na kości, jak w karczmie", colors: ["#5a2c1c", "#3f1e13", "#1a0b06"], ink: "rgba(230,190,120,0.10)", emblem: "compass", texture: "assets/stol/skora.jpg", tile: 0.9 },
  { id: "oak", name: "Dębowy blat", desc: "Stary, porysowany stół z ciemnego dębu", colors: ["#4a2f1b", "#36210f", "#160c05"], ink: "rgba(240,200,130,0.10)", emblem: "compass", texture: "assets/stol/drewno.jpg", tile: 1.1 },
  { id: "chaos", name: "Gwiazda Chaosu", desc: "Czerń, krew i ośmioramienna gwiazda", colors: ["#2b1a2e", "#1c1020", "#08040a"], ink: "rgba(200,60,50,0.16)", emblem: "chaos", emblemColor: "#b3241a", emblemAlpha: 0.38 },
];

export function tableById(id) {
  return TABLES.find((t) => t.id === id) || TABLES[0];
}

// Tekstury stołów (osobne pliki w assets/stol/): wczytywane raz, potem stół rysuje się od nowa.
// Znaki na środku stołu: obrazy z assets/stol/znaki/ (gdy się nie wczytają, rysujemy je w kodzie).
const EMBLEM_SRC = {
  compass: "assets/stol/znaki/kompas.png",
  comet: "assets/stol/znaki/kometa.png",
  hammer: "assets/stol/znaki/mlot.png",
  anvil: "assets/stol/znaki/kowadlo.png",
  leaves: "assets/stol/znaki/liscie.png",
  chaos: "assets/stol/znaki/gwiazda.png",
};
const textures = new Map(); // src → { img, ready, failed, waiting: [] }
function sources(theme) {
  return theme ? [theme.texture, EMBLEM_SRC[theme.emblem]].filter(Boolean) : [];
}
export function textureReady(theme) {
  return sources(theme).every((s) => textures.get(s) && textures.get(s).ready);
}
function loadOne(src, cb) {
  let e = textures.get(src);
  if (!e) {
    e = { img: new Image(), ready: false, failed: false, waiting: [] };
    textures.set(src, e);
    const done = () => { e.ready = true; e.waiting.splice(0).forEach((f) => f()); };
    e.img.onload = done;
    e.img.onerror = () => { e.failed = true; done(); };
    e.img.src = src;
  }
  if (e.ready) cb();
  else e.waiting.push(cb);
}
export function loadTexture(theme, cb) {
  const list = sources(theme);
  let left = list.length;
  if (!left) return;
  list.forEach((s) => loadOne(s, () => { if (--left === 0) cb(); }));
}
function readyImg(src) {
  const e = src && textures.get(src);
  return e && e.ready && !e.failed ? e.img : null;
}

// Znak stołu: obraz (zabarwiony kolorem stołu, półprzezroczysty) albo rysunek w kodzie.
const tinted = new Map();
function drawEmblem(g, w, h, t, dpr) {
  const R = Math.min(w, h) * 0.3;
  const img = readyImg(EMBLEM_SRC[t.emblem]);
  g.save();
  g.translate(w / 2, h / 2);
  if (img) {
    const key = t.emblem + "|" + (t.emblemColor || "");
    let src = tinted.get(key);
    if (!src) {
      src = img;
      if (t.emblemColor) {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const cg = c.getContext("2d");
        cg.drawImage(img, 0, 0);
        cg.globalCompositeOperation = "source-atop";
        cg.globalAlpha = 0.65;
        cg.fillStyle = t.emblemColor;
        cg.fillRect(0, 0, c.width, c.height);
        src = c;
      }
      tinted.set(key, src);
    }
    const s = (R * 2.25) / Math.max(src.width, src.height);
    g.globalAlpha = t.emblemAlpha ?? 0.3;
    g.drawImage(src, -src.width * s / 2, -src.height * s / 2, src.width * s, src.height * s);
  } else {
    g.strokeStyle = t.ink;
    g.fillStyle = t.ink;
    g.lineWidth = 2 * dpr;
    g.lineJoin = "round";
    g.lineCap = "round";
    ring(g, R);
    (EMBLEMS[t.emblem] || EMBLEMS.compass)(g, R * 0.9, dpr);
  }
  g.restore();
}

// Rysuje całe tło stołu (sukno, ziarno, znak) na płótnie w × h.
export function paintTable(g, w, h, theme, dpr = 1) {
  const t = theme || TABLES[0];
  const texImg = readyImg(t.texture);
  if (texImg) { paintTextured(g, w, h, t, texImg, dpr); return; }
  const grad = g.createRadialGradient(w * 0.5, h * 0.45, h * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  grad.addColorStop(0, t.colors[0]);
  grad.addColorStop(0.6, t.colors[1]);
  grad.addColorStop(1, t.colors[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = 12345;
  const amp = t.id === "dwarf" ? 23 : 17;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const n = ((seed >> 16) % amp) - (amp >> 1);
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  drawEmblem(g, w, h, t, dpr);
}

// Stół z tekstury: kafelki obrazu, przyciemnione brzegi i delikatny znak na środku.
function paintTextured(g, w, h, t, img, dpr) {
  const size = Math.max(64, h * (t.tile || 1));
  const s = size / img.naturalHeight;
  const pat = g.createPattern(img, "repeat");
  pat.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0]));
  g.fillStyle = pat;
  g.fillRect(0, 0, w, h);
  const v = g.createRadialGradient(w * 0.5, h * 0.48, h * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  v.addColorStop(0, "rgba(255,220,160,0.06)");
  v.addColorStop(0.6, "rgba(0,0,0,0.12)");
  v.addColorStop(1, "rgba(0,0,0,0.62)");
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  drawEmblem(g, w, h, t, dpr);
}

function ring(g, R) {
  g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, R * 1.06, 0, Math.PI * 2); g.stroke();
}

function star(g, n, rOut, rIn, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? rIn : rOut;
    const a = rot + (i * Math.PI) / n;
    i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
}

const EMBLEMS = {
  // róża wiatrów, jak na mapach Imperium
  compass(g, R) {
    star(g, 4, R * 0.95, R * 0.16);
    g.stroke();
    star(g, 4, R * 0.6, R * 0.12, -Math.PI / 4);
    g.stroke();
    g.beginPath(); g.arc(0, 0, R * 0.12, 0, Math.PI * 2); g.stroke();
  },
  // dwuogoniasta kometa Sigmara
  comet(g, R) {
    g.beginPath(); g.arc(0, -R * 0.45, R * 0.18, 0, Math.PI * 2); g.fill();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * R * 0.16, -R * 0.42);
      g.bezierCurveTo(s * R * 0.25, R * 0.05, s * R * 0.05, R * 0.4, s * R * 0.42, R * 0.85);
      g.bezierCurveTo(s * R * 0.15, R * 0.5, s * R * 0.02, R * 0.1, s * R * 0.03, -R * 0.3);
      g.closePath();
      g.fill();
    }
    star(g, 8, R * 0.32, R * 0.2, 0);
    g.translate(0, -R * 0.45);
    star(g, 8, R * 0.3, R * 0.2, 0);
    g.stroke();
    g.translate(0, R * 0.45);
  },
  // młot o dwóch obuchach na długim trzonku
  hammer(g, R) {
    g.beginPath();
    g.moveTo(-R * 0.07, -R * 0.35); g.lineTo(R * 0.07, -R * 0.35); g.lineTo(R * 0.05, R * 0.85); g.lineTo(-R * 0.05, R * 0.85); g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(-R * 0.62, -R * 0.72); g.lineTo(R * 0.62, -R * 0.72); g.lineTo(R * 0.7, -R * 0.62); g.lineTo(R * 0.7, -R * 0.38);
    g.lineTo(R * 0.62, -R * 0.28); g.lineTo(-R * 0.62, -R * 0.28); g.lineTo(-R * 0.7, -R * 0.38); g.lineTo(-R * 0.7, -R * 0.62); g.closePath();
    g.fill();
    star(g, 8, R * 0.2, R * 0.08, 0);
    g.save(); g.translate(0, -R * 0.5); g.globalCompositeOperation = "destination-out"; star(g, 8, R * 0.16, R * 0.07, 0); g.fill(); g.restore();
    g.beginPath(); g.arc(0, R * 0.88, R * 0.08, 0, Math.PI * 2); g.fill();
  },
  // kowadło w kręgu run
  anvil(g, R) {
    g.beginPath();
    g.moveTo(-R * 0.7, -R * 0.25); g.lineTo(R * 0.45, -R * 0.25); g.quadraticCurveTo(R * 0.75, -R * 0.2, R * 0.85, -R * 0.38);
    g.lineTo(R * 0.6, -R * 0.05); g.lineTo(R * 0.25, -R * 0.05); g.lineTo(R * 0.18, R * 0.3); g.lineTo(R * 0.45, R * 0.5);
    g.lineTo(-R * 0.45, R * 0.5); g.lineTo(-R * 0.18, R * 0.3); g.lineTo(-R * 0.25, -R * 0.05); g.lineTo(-R * 0.6, -R * 0.05); g.closePath();
    g.fill();
    // kanciaste „runy” dookoła
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.save(); g.rotate(a); g.translate(0, -R * 0.98);
      g.beginPath();
      const k = i % 4;
      g.moveTo(0, -R * 0.06); g.lineTo(0, R * 0.06);
      if (k === 0) { g.moveTo(0, -R * 0.06); g.lineTo(R * 0.04, -R * 0.02); }
      if (k === 1) { g.moveTo(-R * 0.04, 0); g.lineTo(R * 0.04, 0); }
      if (k === 2) { g.moveTo(0, 0); g.lineTo(R * 0.04, R * 0.05); }
      if (k === 3) { g.moveTo(-R * 0.04, -R * 0.04); g.lineTo(R * 0.04, R * 0.04); }
      g.stroke(); g.restore();
    }
  },
  // wieniec liści i drzewo
  leaves(g, R) {
    for (let i = 0; i < 18; i++) {
      g.save(); g.rotate((i / 18) * Math.PI * 2); g.translate(0, -R * 0.8); g.rotate(0.6);
      g.beginPath(); g.ellipse(0, 0, R * 0.05, R * 0.13, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.beginPath();
    g.moveTo(-R * 0.06, R * 0.55); g.lineTo(-R * 0.04, -R * 0.1); g.lineTo(R * 0.04, -R * 0.1); g.lineTo(R * 0.06, R * 0.55); g.closePath(); g.fill();
    for (const [a, l] of [[-0.9, 0.45], [-0.4, 0.55], [0, 0.6], [0.4, 0.55], [0.9, 0.45]]) {
      g.save(); g.translate(0, -R * 0.05); g.rotate(a);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R * l); g.stroke();
      g.beginPath(); g.ellipse(0, -R * l, R * 0.07, R * 0.12, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, R * 0.5); g.quadraticCurveTo(s * R * 0.2, R * 0.55, s * R * 0.35, R * 0.65); g.stroke(); }
  },
  // ośmioramienna gwiazda Chaosu: strzały z kręgu w środku
  chaos(g, R, dpr) {
    g.lineWidth = 3 * dpr;
    g.beginPath(); g.arc(0, 0, R * 0.2, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate((i * Math.PI) / 4);
      g.beginPath(); g.moveTo(0, -R * 0.2); g.lineTo(0, -R * 0.78); g.stroke();
      g.beginPath();
      g.moveTo(0, -R * 0.95); g.lineTo(R * 0.11, -R * 0.72); g.lineTo(R * 0.03, -R * 0.74); g.lineTo(0, -R * 0.7);
      g.lineTo(-R * 0.03, -R * 0.74); g.lineTo(-R * 0.11, -R * 0.72); g.closePath();
      g.fill();
      g.restore();
    }
  },
};
