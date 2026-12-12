// Skórki kości: wyłącznie wygląd. Nie mają dostępu do wyników ani losowania.
// Nowa skórka = nowy wpis w SKINS (kolory) i ewentualnie nowy wzór w PATTERNS.
// pattern może być listą wzorów nakładanych po kolei; mix to kolory wzorów mieszanych
// (marmur, wir, galaktyka, opal...), fleck to kolor brokatu.

export const SKINS = [
  {
    id: "classic", name: "Klasyczne", desc: "Kremowa kość z czarnymi cyframi",
    fill: ["#fffaf0", "#eadfc8", "#b4a27f"], edge: "#7d6c4e", facet: "rgba(90,70,40,0.28)",
    ink: "#1a1612", inkHalo: "rgba(255,255,255,0.45)", accent: "#d9c9a3",
  },
  {
    id: "dwarf", name: "Krasnoludzkie", desc: "Ciemny metal, złote runy i drobiny złota",
    fill: ["#8a8f96", "#43474d", "#16171a"], edge: "#c9a23f", edgeWidth: 0.09, facet: "rgba(201,162,63,0.45)",
    ink: "#f0c95a", inkHalo: "rgba(0,0,0,0.7)", accent: "#c9a23f", pattern: ["flecks", "runes"], patternColor: "rgba(214,172,70,0.75)",
    fleck: "#f3cf6a", shine: "rgba(255,255,255,0.28)",
  },
  {
    id: "elf", name: "Elfickie", desc: "Perłowy kamień z miętowym wirem i srebrnym ornamentem",
    fill: ["#ffffff", "#e9f1ec", "#aebfb5"], edge: "#9fb0bd", facet: "rgba(120,160,140,0.35)",
    ink: "#2d6a48", inkHalo: "rgba(255,255,255,0.7)", accent: "#5f9e78", pattern: ["swirl", "filigree"], patternColor: "rgba(150,166,180,0.85)",
    mix: ["rgba(150,220,185,0.45)", "rgba(210,235,255,0.5)"],
  },
  {
    id: "empire", name: "Imperialne", desc: "Szkarłat przechodzący w głęboką purpurę, złote cyfry",
    fill: ["#c4434a", "#7a1820", "#300508"], edge: "#d4a640", edgeWidth: 0.08, facet: "rgba(0,0,0,0.32)",
    ink: "#f5cd62", inkHalo: "rgba(40,0,0,0.65)", accent: "#a3262c", pattern: ["duo", "border"], patternColor: "rgba(212,166,64,0.8)",
    mix: ["rgba(200,40,40,0)", "rgba(80,10,60,0.75)"],
  },
  {
    id: "necro", name: "Nekromantyczne", desc: "Ciemna kość, fioletowa mgła i trupio zielone iskry",
    fill: ["#5b5468", "#2a2433", "#0e0c12"], edge: "#8e5bd0", facet: "rgba(142,91,208,0.4)",
    ink: "#d4b4ff", inkHalo: "rgba(70,10,130,0.8)", accent: "#8e5bd0", pattern: ["mist", "flecks"], patternColor: "rgba(150,90,230,0.35)",
    fleck: "#8dffb0", glow: "rgba(154,92,255,0.55)",
  },
  {
    id: "chaos", name: "Chaos", desc: "Czarny kamień, krwawe pęknięcia i purpurowy wir",
    fill: ["#3d3737", "#191616", "#050404"], edge: "#4a0d0d", facet: "rgba(255,40,20,0.18)",
    ink: "#ff5533", inkHalo: "rgba(0,0,0,0.85)", accent: "#b3241a", pattern: ["swirl", "cracks"], patternColor: "#ff3a1a",
    mix: ["rgba(120,20,90,0.45)", "rgba(160,20,10,0.35)"],
  },
  {
    id: "wood", name: "Drewniane", desc: "Naturalne drewno z rzeźbionymi cyframi",
    fill: ["#dcaa72", "#a8713e", "#64401f"], edge: "#4e2f15", facet: "rgba(60,30,10,0.3)",
    ink: "#3a200b", inkHalo: "rgba(255,226,180,0.45)", accent: "#a8713e", pattern: "grain", patternColor: "rgba(70,38,12,0.45)",
    carved: true, shine: "rgba(255,240,210,0.12)",
  },
  {
    id: "crystal", name: "Kryształowe", desc: "Półprzezroczysty minerał z tęczowym połyskiem",
    fill: ["rgba(235,248,255,0.92)", "rgba(140,190,232,0.62)", "rgba(52,84,150,0.72)"], edge: "rgba(225,242,255,0.95)",
    facet: "rgba(255,255,255,0.55)", ink: "#ffffff", inkHalo: "rgba(20,50,110,0.85)", accent: "#7fb6e6",
    pattern: ["opal", "crystal"], patternColor: "rgba(255,255,255,0.55)", translucent: true, shine: "rgba(255,255,255,0.35)",
    mix: ["rgba(255,170,220,0.35)", "rgba(170,255,230,0.3)", "rgba(200,180,255,0.35)"],
  },
  {
    id: "stone", name: "Kamienne", desc: "Szary granit z wykutymi cyframi, rysami i drobinami miki",
    fill: ["#b9b5ad", "#7f7b74", "#45423e"], edge: "#2f2d2a", facet: "rgba(0,0,0,0.25)",
    ink: "#1d1b19", inkHalo: "rgba(230,226,218,0.5)", accent: "#8c8780", pattern: ["flecks", "cracks"], patternColor: "rgba(40,36,32,0.55)",
    fleck: "#e8e4dc", carved: true, shine: "rgba(255,255,255,0.1)",
  },
  {
    id: "iron", name: "Żelazne", desc: "Kute, poczerniałe żelazo z nitami na krawędziach",
    fill: ["#7b7f84", "#3c3f43", "#141516"], edge: "#0b0b0c", edgeWidth: 0.08, facet: "rgba(255,255,255,0.12)",
    ink: "#d9d4c8", inkHalo: "rgba(0,0,0,0.8)", accent: "#5c5f63", pattern: ["flecks", "border"], patternColor: "rgba(150,150,150,0.55)",
    fleck: "#9aa0a6", shine: "rgba(255,255,255,0.22)",
  },
  {
    id: "brass", name: "Mosiężne", desc: "Wypolerowany mosiądz z grawerowanymi runami",
    fill: ["#f3d77f", "#b88a2c", "#5e400e"], edge: "#4a300a", edgeWidth: 0.07, facet: "rgba(90,60,10,0.35)",
    ink: "#3a2604", inkHalo: "rgba(255,240,190,0.55)", accent: "#c99a3c", pattern: "runes", patternColor: "rgba(90,58,8,0.55)",
    shine: "rgba(255,250,220,0.4)", spark: 0.8,
  },
  {
    id: "bone", name: "Z kości zwierzęcej", desc: "Pożółkła kość z czernionymi cyframi, jak z obozowiska myśliwych",
    fill: ["#f6ecd2", "#d8c49a", "#8f7a52"], edge: "#5e4a2c", facet: "rgba(90,70,40,0.3)",
    ink: "#2a1b0c", inkHalo: "rgba(255,248,230,0.5)", accent: "#c8b183", pattern: "grain", patternColor: "rgba(110,86,50,0.35)",
    carved: true, shine: "rgba(255,250,235,0.2)",
  },
  // ---- nowe, z mieszanymi kolorami ----
  {
    id: "jade", name: "Nefrytowy marmur", desc: "Zielony nefryt z mlecznymi żyłkami",
    fill: ["#8fd1a8", "#3f8f62", "#174a30"], edge: "#103522", facet: "rgba(0,40,20,0.3)",
    ink: "#f4fff6", inkHalo: "rgba(10,50,30,0.8)", accent: "#3f8f62", pattern: "marble",
    mix: ["rgba(240,255,245,0.75)", "rgba(20,70,45,0.6)", "rgba(200,240,215,0.55)"], shine: "rgba(255,255,255,0.3)",
  },
  {
    id: "onyx", name: "Onyks", desc: "Czarny kamień z białymi żyłami",
    fill: ["#4a4a4f", "#1c1c20", "#050506"], edge: "#000", facet: "rgba(255,255,255,0.1)",
    ink: "#f2f2f2", inkHalo: "rgba(0,0,0,0.85)", accent: "#888", pattern: "marble",
    mix: ["rgba(255,255,255,0.7)", "rgba(190,190,200,0.45)", "rgba(255,255,255,0.35)"], shine: "rgba(255,255,255,0.3)", spark: 0.75,
  },
  {
    id: "galaxy", name: "Gwiezdny pył", desc: "Granatowa mgławica z fioletem, różem i gwiazdami",
    fill: ["#3b2e7a", "#1a1446", "#05040f"], edge: "#8f7cf0", facet: "rgba(180,160,255,0.3)",
    ink: "#ffffff", inkHalo: "rgba(40,10,90,0.85)", accent: "#6f5ae0", pattern: "galaxy",
    mix: ["rgba(255,80,190,0.5)", "rgba(60,170,255,0.45)", "rgba(150,90,255,0.5)"], glow: "rgba(140,120,255,0.35)",
  },
  {
    id: "lava", name: "Lawa", desc: "Zastygła skała z żarzącymi się żyłami",
    fill: ["#4a3a33", "#1e1512", "#080504"], edge: "#2a0f05", facet: "rgba(255,120,40,0.2)",
    ink: "#ffd27a", inkHalo: "rgba(60,10,0,0.9)", accent: "#ff6a1a", pattern: "lava",
    mix: ["#ffe27a", "#ff7a1a", "#d12a05"], glow: "rgba(255,110,30,0.45)",
  },
  {
    id: "opal", name: "Opal", desc: "Mleczny kamień mieniący się różem, zielenią i błękitem",
    fill: ["#ffffff", "#e8eef5", "#b9c3d6"], edge: "#9aa6c0", facet: "rgba(120,130,170,0.3)",
    ink: "#41406e", inkHalo: "rgba(255,255,255,0.75)", accent: "#c7b8ff", pattern: ["opal", "flecks"],
    mix: ["rgba(255,110,190,0.8)", "rgba(80,235,190,0.8)", "rgba(90,160,255,0.8)", "rgba(255,220,90,0.75)"], fleck: "#ffffff", shine: "rgba(255,255,255,0.4)",
  },
  {
    id: "bloodgold", name: "Krew i złoto", desc: "Pół na pół: krwista czerwień i złoto, z brokatem",
    fill: ["#d23a3a", "#8a1414", "#3a0505"], edge: "#3a0505", edgeWidth: 0.07, facet: "rgba(0,0,0,0.3)",
    ink: "#fff3cf", inkHalo: "rgba(60,0,0,0.85)", accent: "#c9a23f", pattern: ["duo", "flecks"],
    mix: ["rgba(255,215,90,0)", "rgba(255,205,70,0.95)"], fleck: "#ffe9a0", shine: "rgba(255,240,200,0.3)",
  },
  {
    id: "frost", name: "Szron", desc: "Lodowy błękit z białym szronem",
    fill: ["rgba(240,250,255,0.95)", "rgba(150,205,240,0.8)", "rgba(40,95,150,0.85)"], edge: "#d8f0ff", facet: "rgba(255,255,255,0.5)",
    ink: "#0f3a66", inkHalo: "rgba(255,255,255,0.8)", accent: "#8fd0ff", pattern: ["smoke", "flecks"], translucent: true,
    mix: ["rgba(255,255,255,0.85)", "rgba(90,170,235,0.6)", "rgba(230,248,255,0.8)"], fleck: "#ffffff", shine: "rgba(255,255,255,0.45)",
  },
  {
    id: "amber", name: "Bursztyn", desc: "Przejrzysty miód z ciemniejszymi smugami i drobinami",
    fill: ["rgba(255,214,120,0.95)", "rgba(214,128,20,0.88)", "rgba(110,50,5,0.92)"], edge: "#6a3505", facet: "rgba(255,240,200,0.35)",
    ink: "#3a1a02", inkHalo: "rgba(255,230,170,0.6)", accent: "#e09a2a", pattern: ["smoke", "flecks"], translucent: true,
    mix: ["rgba(120,50,0,0.4)", "rgba(255,230,150,0.4)"], fleck: "#5a2a05", shine: "rgba(255,250,220,0.4)",
  },
  {
    id: "poison", name: "Trucizna", desc: "Toksyczna zieleń wirująca w czerni",
    fill: ["#5bd65b", "#1d6b1d", "#061a06"], edge: "#0a2a0a", facet: "rgba(0,0,0,0.3)",
    ink: "#eaffd0", inkHalo: "rgba(0,30,0,0.9)", accent: "#7cff4a", pattern: "swirl",
    mix: ["rgba(10,10,10,0.7)", "rgba(190,255,90,0.55)"], glow: "rgba(120,255,60,0.35)",
  },
  {
    id: "royal", name: "Królewska purpura", desc: "Purpura i złoto splecione w wir",
    fill: ["#9b5ad6", "#5a1f8f", "#22073d"], edge: "#d4a640", edgeWidth: 0.08, facet: "rgba(0,0,0,0.3)",
    ink: "#ffe9a8", inkHalo: "rgba(40,0,60,0.85)", accent: "#c9a23f", pattern: ["swirl", "flecks"],
    mix: ["rgba(255,205,80,0.55)", "rgba(40,0,70,0.5)"], fleck: "#ffe08a",
  },
  {
    id: "sunset", name: "Zachód słońca", desc: "Pomarańcz, róż i fiolet przechodzące w siebie",
    fill: ["#ffb35c", "#ff5e7a", "#5a2a8a"], edge: "#3a1a5a", facet: "rgba(60,0,60,0.25)",
    ink: "#fff6e8", inkHalo: "rgba(60,10,60,0.75)", accent: "#ff7a6a", pattern: "duo",
    mix: ["rgba(255,200,90,0.85)", "rgba(255,90,130,0.6)", "rgba(80,40,150,0.85)"], shine: "rgba(255,240,220,0.35)",
  },
  {
    id: "goldveins", name: "Złote żyły", desc: "Czarna ceramika sklejona złotem",
    fill: ["#3c3c40", "#18181b", "#060607"], edge: "#000", facet: "rgba(255,255,255,0.1)",
    ink: "#ffd76a", inkHalo: "rgba(0,0,0,0.85)", accent: "#e0b040", pattern: "veins",
    mix: ["#fff0a8", "#e0b040", "#9a6c10"], spark: 0.7,
  },
  {
    id: "sea", name: "Morska toń", desc: "Turkus i głęboki granat z pianą",
    fill: ["#4fd1d1", "#127a8f", "#04253d"], edge: "#03203a", facet: "rgba(0,0,0,0.25)",
    ink: "#f2ffff", inkHalo: "rgba(0,30,60,0.85)", accent: "#2fb5c5", pattern: ["swirl", "flecks"],
    mix: ["rgba(5,30,80,0.55)", "rgba(180,255,250,0.45)"], fleck: "#e8ffff", shine: "rgba(255,255,255,0.3)",
  },
  {
    id: "ember", name: "Dym i żar", desc: "Szary dym z żarzącymi się iskrami",
    fill: ["#8a8a8f", "#45454a", "#141416"], edge: "#0d0d0e", facet: "rgba(255,255,255,0.12)",
    ink: "#ffcf8a", inkHalo: "rgba(0,0,0,0.85)", accent: "#ff8a3a", pattern: ["smoke", "flecks"],
    mix: ["rgba(220,220,225,0.35)", "rgba(30,30,35,0.5)"], fleck: "#ff9a3a", glow: "rgba(255,120,40,0.25)",
  },
  {
    id: "patina", name: "Patyna", desc: "Stara miedź pokryta turkusową śniedzią",
    fill: ["#e09a63", "#a0552a", "#4a220c"], edge: "#2e1406", edgeWidth: 0.07, facet: "rgba(0,0,0,0.3)",
    ink: "#fff1e0", inkHalo: "rgba(40,15,0,0.85)", accent: "#4fb5a0", pattern: ["patina", "flecks"],
    mix: ["rgba(90,200,170,0.75)", "rgba(60,160,140,0.6)", "rgba(150,230,200,0.5)"], fleck: "#ffd0a0", shine: "rgba(255,230,200,0.3)",
  },
  {
    id: "storm", name: "Burza", desc: "Grafitowe chmury przecięte błyskawicą",
    fill: ["#6a7488", "#2c3346", "#0b0e17"], edge: "#0a0d14", facet: "rgba(200,220,255,0.15)",
    ink: "#eaf3ff", inkHalo: "rgba(10,20,50,0.85)", accent: "#8fb4ff", pattern: ["smoke", "lightning"],
    mix: ["rgba(200,215,240,0.35)", "rgba(20,25,40,0.5)"], patternColor: "#cfe2ff", glow: "rgba(140,180,255,0.3)",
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
  // marmur: kręte żyły w kolorach mix, rozmyte na brzegach
  marble(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(255,255,255,0.6)"];
    ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const c = cols[i % cols.length];
      ctx.strokeStyle = c;
      ctx.shadowColor = c;
      ctx.shadowBlur = r * 0.12;
      ctx.lineWidth = r * (0.015 + rnd() * (i < 3 ? 0.12 : 0.05));
      let x = -r * 1.3, y = (rnd() - 0.5) * r * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        const nx = x + r * 0.7, ny = y + (rnd() - 0.5) * r * 0.9;
        ctx.quadraticCurveTo(x + r * 0.35, y + (rnd() - 0.5) * r * 0.9, nx, ny);
        x = nx; y = ny;
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  },
  // wir: spiralne pasma dwóch lub trzech kolorów
  swirl(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(255,255,255,0.4)"];
    const rot = rnd() * Math.PI * 2;
    ctx.lineCap = "round";
    cols.forEach((c, j) => {
      ctx.strokeStyle = c;
      ctx.shadowColor = c;
      ctx.shadowBlur = r * 0.15;
      ctx.lineWidth = r * (0.16 - j * 0.03);
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.02) {
        const a = rot + j * Math.PI * (2 / cols.length) + t * Math.PI * 3.2;
        const rr = r * (0.08 + t * 1.15);
        const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
        t ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
  },
  // dwa (albo trzy) kolory przechodzące w siebie po skosie
  duo(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(0,0,0,0)", "rgba(0,0,0,0.5)"];
    const a = -0.6 + (rnd() - 0.5) * 0.8;
    const g = ctx.createLinearGradient(-Math.cos(a) * r, -Math.sin(a) * r, Math.cos(a) * r, Math.sin(a) * r);
    cols.forEach((c, i) => {
      const p = cols.length === 1 ? 0.5 : i / (cols.length - 1);
      g.addColorStop(Math.min(1, Math.max(0, cols.length === 2 ? 0.38 + p * 0.24 : p)), c);
    });
    ctx.fillStyle = g;
    ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
  },
  // galaktyka: kolorowe obłoki i gwiazdy
  galaxy(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(150,90,255,0.5)"];
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 7; i++) {
      const x = (rnd() - 0.5) * r * 1.6, y = (rnd() - 0.5) * r * 1.6;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * (0.35 + rnd() * 0.5));
      g.addColorStop(0, cols[i % cols.length]);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    }
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 46; i++) {
      const x = (rnd() - 0.5) * r * 2.2, y = (rnd() - 0.5) * r * 2.2;
      const big = rnd() < 0.12;
      ctx.fillStyle = "rgba(255,255,255," + (0.4 + rnd() * 0.6).toFixed(2) + ")";
      if (big) { ctx.shadowColor = "#fff"; ctx.shadowBlur = r * 0.12; }
      ctx.beginPath();
      ctx.arc(x, y, r * (big ? 0.035 : 0.008 + rnd() * 0.014), 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  },
  // brokat: drobne błyszczące drobiny
  flecks(ctx, skin, s, r, rnd) {
    const c = skin.fleck || "#ffffff";
    ctx.fillStyle = c;
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = 0.25 + rnd() * 0.65;
      const x = (rnd() - 0.5) * r * 2.2, y = (rnd() - 0.5) * r * 2.2;
      const sz = r * (0.008 + rnd() * 0.022);
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.globalAlpha = 1;
  },
  // lawa: żarzące się żyły od żółci do czerwieni
  lava(ctx, skin, s, r, rnd) {
    const [hot, mid, deep] = skin.mix || ["#ffe27a", "#ff7a1a", "#d12a05"];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const paths = [];
    for (let i = 0; i < 5; i++) {
      let x = (rnd() - 0.5) * r * 1.8, y = (rnd() - 0.5) * r * 1.8, a = rnd() * Math.PI * 2;
      const p = [[x, y]];
      for (let k = 0; k < 6; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * r * 0.26; y += Math.sin(a) * r * 0.26; p.push([x, y]); }
      paths.push(p);
    }
    const stroke = (w, c, blur) => {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.shadowColor = c; ctx.shadowBlur = blur;
      for (const p of paths) { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    };
    stroke(r * 0.16, deep, r * 0.3);
    stroke(r * 0.08, mid, r * 0.15);
    stroke(r * 0.03, hot, r * 0.08);
    ctx.shadowBlur = 0;
  },
  // opal: mieniące się plamy
  opal(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(255,140,200,0.4)", "rgba(120,240,200,0.4)"];
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 12; i++) {
      const x = (rnd() - 0.5) * r * 1.8, y = (rnd() - 0.5) * r * 1.8;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * (0.18 + rnd() * 0.3));
      g.addColorStop(0, cols[i % cols.length]);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    }
    ctx.globalCompositeOperation = "source-over";
  },
  // złote żyły: pęknięcia wypełnione złotem
  veins(ctx, skin, s, r, rnd) {
    const [light, gold, dark] = skin.mix || ["#fff0a8", "#e0b040", "#9a6c10"];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < 4; i++) {
      let x = (rnd() - 0.5) * r * 2, y = -r * 1.2 + rnd() * r * 0.4, a = Math.PI / 2 + (rnd() - 0.5);
      const p = [[x, y]];
      for (let k = 0; k < 7; k++) { a += (rnd() - 0.5) * 1.2; x += Math.cos(a) * r * 0.3; y += Math.sin(a) * r * 0.3; p.push([x, y]); }
      const draw = (w, c) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); p.forEach(([px, py], j) => (j ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke(); };
      draw(r * 0.07, dark);
      draw(r * 0.045, gold);
      draw(r * 0.015, light);
    }
  },
  // dym albo szron: miękkie smugi
  smoke(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(255,255,255,0.3)"];
    ctx.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const c = cols[i % cols.length];
      ctx.strokeStyle = c;
      ctx.shadowColor = c;
      ctx.shadowBlur = r * 0.35;
      ctx.lineWidth = r * (0.12 + rnd() * 0.2);
      const y = (rnd() - 0.5) * r * 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, y);
      ctx.bezierCurveTo(-r * 0.4, y - r * (rnd() - 0.5) * 1.4, r * 0.4, y + r * (rnd() - 0.5) * 1.4, r * 1.3, y + (rnd() - 0.5) * r);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  },
  // patyna: nieregularne plamy śniedzi
  patina(ctx, skin, s, r, rnd) {
    const cols = skin.mix || ["rgba(90,200,170,0.7)"];
    for (let i = 0; i < 9; i++) {
      const cx = (rnd() - 0.5) * r * 2, cy = (rnd() - 0.5) * r * 2, R0 = r * (0.12 + rnd() * 0.3);
      ctx.fillStyle = cols[i % cols.length];
      ctx.shadowColor = cols[i % cols.length];
      ctx.shadowBlur = r * 0.1;
      ctx.beginPath();
      for (let k = 0; k <= 10; k++) {
        const a = (k / 10) * Math.PI * 2, rr = R0 * (0.65 + rnd() * 0.5);
        k ? ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr) : ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  },
  // błyskawica przez środek
  lightning(ctx, skin, s, r, rnd) {
    const c = skin.patternColor || "#cfe2ff";
    let x = (rnd() - 0.5) * r * 0.6, y = -r * 1.1;
    ctx.strokeStyle = c;
    ctx.shadowColor = c;
    ctx.shadowBlur = r * 0.3;
    ctx.lineWidth = r * 0.05;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y < r * 1.1) { x += (rnd() - 0.5) * r * 0.5; y += r * (0.18 + rnd() * 0.15); ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.lineWidth = r * 0.018;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.shadowBlur = 0;
  },
};

export function drawPattern(ctx, skin, sides, r, seed) {
  const list = Array.isArray(skin.pattern) ? skin.pattern : [skin.pattern];
  list.forEach((p, i) => {
    const fn = PATTERNS[p];
    if (!fn) return;
    ctx.save();
    fn(ctx, skin, sides, r, rng(seed + sides * 31 + i * 977));
    ctx.restore();
  });
}

// Materiał kości do dźwięku stuknięcia (js/sound.js). Skórka może podać własny w polu sound.
const MATERIAL = {
  classic: "bone", bone: "bone", elf: "bone", opal: "resin",
  wood: "wood",
  stone: "stone", jade: "stone", onyx: "stone", goldveins: "stone", lava: "stone", storm: "stone",
  dwarf: "metal", iron: "metal", brass: "metal", patina: "metal", bloodgold: "metal", royal: "metal",
  crystal: "glass", frost: "glass", amber: "glass", galaxy: "glass",
};
export function skinMaterial(skin) {
  return (skin && (skin.sound || MATERIAL[skin.id])) || "resin";
}
