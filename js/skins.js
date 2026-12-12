// Skórki kości: wyłącznie wygląd. Nie mają dostępu do wyników ani losowania.
// Nowa skórka = nowy wpis w SKINS (kolory) i ewentualnie nowy wzór w PATTERNS.

export const SKINS = [
  {
    id: "classic", name: "Klasyczne", desc: "Kremowa kość z czarnymi cyframi",
    fill: ["#fffaf0", "#eadfc8", "#b4a27f"], edge: "#7d6c4e", facet: "rgba(90,70,40,0.28)",
    ink: "#1a1612", inkHalo: "rgba(255,255,255,0.45)", accent: "#d9c9a3",
  },
  {
    id: "dwarf", name: "Krasnoludzkie", desc: "Ciemny metal, złote zdobienia i runy",
    fill: ["#8a8f96", "#43474d", "#16171a"], edge: "#c9a23f", edgeWidth: 0.09, facet: "rgba(201,162,63,0.45)",
    ink: "#f0c95a", inkHalo: "rgba(0,0,0,0.7)", accent: "#c9a23f", pattern: "runes", patternColor: "rgba(214,172,70,0.75)",
    shine: "rgba(255,255,255,0.28)",
  },
  {
    id: "elf", name: "Elfickie", desc: "Jasny kamień, srebrne ornamenty, zielone akcenty",
    fill: ["#ffffff", "#e9f1ec", "#aebfb5"], edge: "#9fb0bd", facet: "rgba(120,160,140,0.35)",
    ink: "#2d6a48", inkHalo: "rgba(255,255,255,0.7)", accent: "#5f9e78", pattern: "filigree", patternColor: "rgba(150,166,180,0.85)",
  },
  {
    id: "empire", name: "Imperialne", desc: "Ciemna czerwień ze złotymi cyframi",
    fill: ["#b1393d", "#6e1418", "#300508"], edge: "#d4a640", edgeWidth: 0.08, facet: "rgba(0,0,0,0.32)",
    ink: "#f5cd62", inkHalo: "rgba(40,0,0,0.65)", accent: "#a3262c", pattern: "border", patternColor: "rgba(212,166,64,0.8)",
  },
  {
    id: "necro", name: "Nekromantyczne", desc: "Ciemna kość z fioletowym blaskiem",
    fill: ["#5b5468", "#2a2433", "#0e0c12"], edge: "#8e5bd0", facet: "rgba(142,91,208,0.4)",
    ink: "#d4b4ff", inkHalo: "rgba(70,10,130,0.8)", accent: "#8e5bd0", pattern: "mist", patternColor: "rgba(150,90,230,0.35)",
    glow: "rgba(154,92,255,0.55)",
  },
  {
    id: "chaos", name: "Chaos", desc: "Czarny kamień z czerwonymi pęknięciami",
    fill: ["#3d3737", "#191616", "#050404"], edge: "#4a0d0d", facet: "rgba(255,40,20,0.18)",
    ink: "#ff5533", inkHalo: "rgba(0,0,0,0.85)", accent: "#b3241a", pattern: "cracks", patternColor: "#ff3a1a",
  },
  {
    id: "wood", name: "Drewniane", desc: "Naturalne drewno z rzeźbionymi cyframi",
    fill: ["#dcaa72", "#a8713e", "#64401f"], edge: "#4e2f15", facet: "rgba(60,30,10,0.3)",
    ink: "#3a200b", inkHalo: "rgba(255,226,180,0.45)", accent: "#a8713e", pattern: "grain", patternColor: "rgba(70,38,12,0.45)",
    carved: true, shine: "rgba(255,240,210,0.12)",
  },
  {
    id: "crystal", name: "Kryształowe", desc: "Półprzezroczysty minerał",
    fill: ["rgba(235,248,255,0.92)", "rgba(140,190,232,0.62)", "rgba(52,84,150,0.72)"], edge: "rgba(225,242,255,0.95)",
    facet: "rgba(255,255,255,0.55)", ink: "#ffffff", inkHalo: "rgba(20,50,110,0.85)", accent: "#7fb6e6",
    pattern: "crystal", patternColor: "rgba(255,255,255,0.55)", translucent: true, shine: "rgba(255,255,255,0.35)",
  },
  {
    id: "stone", name: "Kamienne", desc: "Szary granit z wykutymi cyframi i drobnymi rysami",
    fill: ["#b9b5ad", "#7f7b74", "#45423e"], edge: "#2f2d2a", facet: "rgba(0,0,0,0.25)",
    ink: "#1d1b19", inkHalo: "rgba(230,226,218,0.5)", accent: "#8c8780", pattern: "cracks", patternColor: "rgba(40,36,32,0.55)",
    carved: true, shine: "rgba(255,255,255,0.1)",
  },
  {
    id: "iron", name: "Żelazne", desc: "Kute, poczerniałe żelazo z nitami na krawędziach",
    fill: ["#7b7f84", "#3c3f43", "#141516"], edge: "#0b0b0c", edgeWidth: 0.08, facet: "rgba(255,255,255,0.12)",
    ink: "#d9d4c8", inkHalo: "rgba(0,0,0,0.8)", accent: "#5c5f63", pattern: "border", patternColor: "rgba(150,150,150,0.55)",
    shine: "rgba(255,255,255,0.22)",
  },
  {
    id: "brass", name: "Mosiężne", desc: "Wypolerowany mosiądz z grawerowanymi runami",
    fill: ["#f3d77f", "#b88a2c", "#5e400e"], edge: "#4a300a", edgeWidth: 0.07, facet: "rgba(90,60,10,0.35)",
    ink: "#3a2604", inkHalo: "rgba(255,240,190,0.55)", accent: "#c99a3c", pattern: "runes", patternColor: "rgba(90,58,8,0.55)",
    shine: "rgba(255,250,220,0.4)",
  },
  {
    id: "bone", name: "Z kości zwierzęcej", desc: "Pożółkła kość z czernionymi cyframi, jak z obozowiska myśliwych",
    fill: ["#f6ecd2", "#d8c49a", "#8f7a52"], edge: "#5e4a2c", facet: "rgba(90,70,40,0.3)",
    ink: "#2a1b0c", inkHalo: "rgba(255,248,230,0.5)", accent: "#c8b183", pattern: "grain", patternColor: "rgba(110,86,50,0.35)",
    carved: true, shine: "rgba(255,250,235,0.2)",
  },
];

const byId = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export function skinById(id) {
  return byId[id] || byId.classic;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
}

function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a ^= a << 13; a >>>= 0;
    a ^= a >>> 17;
    a ^= a << 5; a >>>= 0;
    return a / 4294967296;
  };
}

const RUNES = ["ᚠ", "ᚢ", "ᚦ", "ᚨ", "ᚱ", "ᚲ", "ᚷ", "ᚹ", "ᚺ", "ᛁ", "ᛃ", "ᛇ", "ᛉ", "ᛊ", "ᛏ", "ᛒ", "ᛗ", "ᛟ"];

const PATTERNS = {
  // drobne runy w narożnikach i złoty pierścień
  runes(ctx, skin, s, r, rnd) {
    ctx.strokeStyle = skin.patternColor;
    ctx.lineWidth = r * 0.04;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = skin.patternColor;
    ctx.font = (r * 0.26).toFixed(1) + "px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.fillText(RUNES[Math.floor(rnd() * RUNES.length)], Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82);
    }
  },
  // srebrne łuki i liście
  filigree(ctx, skin, s, r, rnd) {
    ctx.strokeStyle = skin.patternColor;
    ctx.lineWidth = r * 0.03;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rnd() * 0.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, r * 0.28, a + 1.2, a + 4.4);
      ctx.stroke();
      ctx.fillStyle = "rgba(95,158,120,0.55)";
      ctx.beginPath();
      ctx.ellipse(Math.cos(a + 0.5) * r * 0.7, Math.sin(a + 0.5) * r * 0.7, r * 0.08, r * 0.04, a, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  // złota ramka wewnątrz krawędzi
  border(ctx, skin, s, r) {
    ctx.strokeStyle = skin.patternColor;
    ctx.lineWidth = r * 0.05;
    ctx.save();
    ctx.scale(0.8, 0.8);
    ctx.setLineDash([r * 0.12, r * 0.06]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },
  // fioletowa mgła
  mist(ctx, skin, s, r, rnd) {
    for (let i = 0; i < 4; i++) {
      const x = (rnd() - 0.5) * r, y = (rnd() - 0.5) * r;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.7);
      g.addColorStop(0, skin.patternColor);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    }
  },
  // świecące czerwone pęknięcia
  cracks(ctx, skin, s, r, rnd) {
    ctx.strokeStyle = skin.patternColor;
    ctx.shadowColor = skin.patternColor;
    ctx.shadowBlur = r * 0.25;
    ctx.lineWidth = r * 0.035;
    for (let i = 0; i < 3; i++) {
      let x = (rnd() - 0.5) * r * 1.6, y = (rnd() - 0.5) * r * 1.6;
      let a = rnd() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        a += (rnd() - 0.5) * 1.6;
        x += Math.cos(a) * r * 0.3;
        y += Math.sin(a) * r * 0.3;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  },
  // słoje drewna
  grain(ctx, skin, s, r, rnd) {
    ctx.strokeStyle = skin.patternColor;
    ctx.lineWidth = r * 0.025;
    const off = rnd() * r;
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      const y0 = i * r * 0.2 + off * 0.2;
      ctx.moveTo(-r * 1.3, y0);
      ctx.bezierCurveTo(-r * 0.4, y0 + r * 0.15 * Math.sin(i + off), r * 0.4, y0 - r * 0.15 * Math.cos(i), r * 1.3, y0 + r * 0.05);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(r * (rnd() - 0.5), r * (rnd() - 0.5), r * 0.16, r * 0.08, 0, 0, Math.PI * 2);
    ctx.stroke();
  },
  // wewnętrzne ścianki kryształu
  crystal(ctx, skin, s, r, rnd) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3);
      ctx.lineTo(Math.cos(a + 0.5) * r * 1.3, Math.sin(a + 0.5) * r * 1.3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = skin.patternColor;
    ctx.lineWidth = r * 0.02;
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, r * 0.5);
    ctx.lineTo(r * 0.1, -r * 0.7);
    ctx.stroke();
  },
};

export function drawPattern(ctx, skin, sides, r, seed) {
  const fn = PATTERNS[skin.pattern];
  if (fn) fn(ctx, skin, sides, r, rng(seed + sides * 31));
}
