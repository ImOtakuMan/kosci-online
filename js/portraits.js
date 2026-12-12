// Rasy i portrety postaci. Żeby dodać rasę albo portret, dopisz wpis poniżej:
//   { id: "human-m3", sex: "m", src: "portraits/human-m3.jpg" }
// Bez `src` portret jest rysowany jako szkic zastępczy (pergamin i tusz),
// więc interfejs działa, zanim powstaną prawdziwe ilustracje.
// Format plików: 3:4, 480×640 px (JPG, WebP lub PNG). Obecne portrety wygenerowano w ChatGPT.

export const RACES = [
  {
    id: "human", name: "Ludzie", wash: "#9c7b4b",
    portraits: [
      { id: "human-m1", sex: "m", src: "portraits/human-m1.jpg", look: { hair: "short", beard: "stubble" } },
      { id: "human-m2", sex: "m", src: "portraits/human-m2.jpg", look: { hair: "hood", beard: "moustache" } },
      { id: "human-f1", sex: "f", src: "portraits/human-f1.jpg", look: { hair: "long" } },
      { id: "human-f2", sex: "f", src: "portraits/human-f2.jpg", look: { hair: "bun", scar: true } },
      { id: "human-m3", sex: "m", src: "portraits/human-m3.jpg", look: { hair: "short", beard: "stubble", scar: true } },
      { id: "human-m4", sex: "m", src: "portraits/human-m4.jpg", look: { hair: "hood", beard: "moustache" } },
      { id: "human-f3", sex: "f", src: "portraits/human-f3.jpg", look: { hair: "long" } },
      { id: "human-f4", sex: "f", src: "portraits/human-f4.jpg", look: { hair: "bun", scar: true } },
    ],
  },
  {
    id: "dwarf", name: "Krasnoludy", wash: "#8c5a3c",
    portraits: [
      { id: "dwarf-m1", sex: "m", src: "portraits/dwarf-m1.jpg", look: { hair: "bald", beard: "long", braid: true } },
      { id: "dwarf-m2", sex: "m", src: "portraits/dwarf-m2.jpg", look: { hair: "helm", beard: "forked" } },
      { id: "dwarf-f1", sex: "f", src: "portraits/dwarf-f1.jpg", look: { hair: "braids" } },
      { id: "dwarf-f2", sex: "f", src: "portraits/dwarf-f2.jpg", look: { hair: "helm" } },
      { id: "dwarf-m3", sex: "m", src: "portraits/dwarf-m3.jpg", look: { hair: "bald", beard: "long", braid: true } },
      { id: "dwarf-f3", sex: "f", src: "portraits/dwarf-f3.jpg", look: { hair: "braids" } },
    ],
  },
  {
    id: "high-elf", name: "Elfy wysokie", wash: "#6f7f95",
    portraits: [
      { id: "high-elf-m1", sex: "m", src: "portraits/high-elf-m1.jpg", look: { hair: "long", circlet: true } },
      { id: "high-elf-m2", sex: "m", src: "portraits/high-elf-m2.jpg", look: { hair: "tied" } },
      { id: "high-elf-f1", sex: "f", src: "portraits/high-elf-f1.jpg", look: { hair: "long", circlet: true } },
      { id: "high-elf-f2", sex: "f", src: "portraits/high-elf-f2.jpg", look: { hair: "tied" } },
      { id: "high-elf-m3", sex: "m", src: "portraits/high-elf-m3.jpg", look: { hair: "long", circlet: true } },
      { id: "high-elf-f3", sex: "f", src: "portraits/high-elf-f3.jpg", look: { hair: "tied" } },
    ],
  },
  {
    id: "wood-elf", name: "Elfy leśne", wash: "#5f7a52",
    portraits: [
      { id: "wood-elf-m1", sex: "m", src: "portraits/wood-elf-m1.jpg", look: { hair: "hood", leaves: true } },
      { id: "wood-elf-m2", sex: "m", src: "portraits/wood-elf-m2.jpg", look: { hair: "wild", paint: true } },
      { id: "wood-elf-f1", sex: "f", src: "portraits/wood-elf-f1.jpg", look: { hair: "wild", leaves: true } },
      { id: "wood-elf-f2", sex: "f", src: "portraits/wood-elf-f2.jpg", look: { hair: "hood", paint: true } },
      { id: "wood-elf-m3", sex: "m", src: "portraits/wood-elf-m3.jpg", look: { hair: "wild", paint: true } },
      { id: "wood-elf-f3", sex: "f", src: "portraits/wood-elf-f3.jpg", look: { hair: "wild", leaves: true } },
    ],
  },
  {
    id: "halfling", name: "Niziołki", wash: "#a07a48",
    portraits: [
      { id: "halfling-m1", sex: "m", src: "portraits/halfling-m1.jpg", look: { hair: "curly" } },
      { id: "halfling-m2", sex: "m", src: "portraits/halfling-m2.jpg", look: { hair: "curly", hat: true } },
      { id: "halfling-f1", sex: "f", src: "portraits/halfling-f1.jpg", look: { hair: "curly", scarf: true } },
      { id: "halfling-f2", sex: "f", src: "portraits/halfling-f2.jpg", look: { hair: "bun" } },
      { id: "halfling-m3", sex: "m", src: "portraits/halfling-m3.jpg", look: { hair: "curly" } },
      { id: "halfling-f3", sex: "f", src: "portraits/halfling-f3.jpg", look: { hair: "curly", scarf: true } },
    ],
  },
];

const RACE_BODY = {
  human: { headW: 1, headH: 1, ears: "round", y: 0 },
  dwarf: { headW: 1.18, headH: 0.95, ears: "round", y: 18 },
  "high-elf": { headW: 0.86, headH: 1.08, ears: "long", y: -8 },
  "wood-elf": { headW: 0.88, headH: 1.04, ears: "long", y: -4 },
  halfling: { headW: 1.06, headH: 0.92, ears: "small", y: 26 },
};

export function findPortrait(id) {
  for (const race of RACES) {
    const p = race.portraits.find((x) => x.id === id);
    if (p) return { race, portrait: p };
  }
  return { race: RACES[0], portrait: RACES[0].portraits[0] };
}

export function raceName(id) {
  return (RACES.find((r) => r.id === id) || {}).name || "";
}

const cache = new Map();
export function portraitURL(id) {
  const { race, portrait } = findPortrait(id);
  if (portrait.src) return portrait.src;
  if (!cache.has(portrait.id)) cache.set(portrait.id, sketchPortrait(race, portrait));
  return cache.get(portrait.id);
}

// ---------- szkic zastępczy ----------

function rng(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
}

function sketchPortrait(race, portrait) {
  const W = 240, H = 320;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  const rnd = rng(portrait.id);
  const body = RACE_BODY[race.id] || RACE_BODY.human;
  const look = portrait.look || {};
  const female = portrait.sex === "f";
  const INK = "#2b1d12";

  // pergamin
  const bg = g.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.5, H * 0.75);
  bg.addColorStop(0, "#efe2c3");
  bg.addColorStop(0.7, "#dcc79c");
  bg.addColorStop(1, "#b89a68");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 18;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.8;
  }
  g.putImageData(img, 0, 0);

  // akwarelowa plama w kolorze rasy
  g.globalAlpha = 0.22;
  g.fillStyle = race.wash;
  g.beginPath();
  g.ellipse(W * 0.5, H * 0.55, W * 0.42, H * 0.38, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;

  const cx = W / 2;
  const cy = 128 + body.y;
  const hw = 46 * body.headW * (female ? 0.94 : 1);
  const hh = 60 * body.headH * (female ? 0.96 : 1);

  const sketch = (draw, passes = 2, width = 1.6, alpha = 0.75) => {
    for (let p = 0; p < passes; p++) {
      g.save();
      g.translate((rnd() - 0.5) * 2.2, (rnd() - 0.5) * 2.2);
      g.strokeStyle = INK;
      g.globalAlpha = alpha - p * 0.2;
      g.lineWidth = width - p * 0.4;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      draw();
      g.stroke();
      g.restore();
    }
  };
  const hatch = (clipPath, x0, x1, y0, y1, step = 5, angle = 0.9) => {
    g.save();
    g.beginPath();
    clipPath();
    g.clip();
    g.strokeStyle = INK;
    g.globalAlpha = 0.28;
    g.lineWidth = 0.9;
    g.beginPath();
    for (let x = x0 - (y1 - y0); x < x1; x += step) {
      g.moveTo(x + (rnd() - 0.5), y1);
      g.lineTo(x + (y1 - y0) * angle + (rnd() - 0.5) * 2, y0);
    }
    g.stroke();
    g.restore();
  };

  // ramiona i tułów
  const shoulderY = cy + hh * 0.95;
  const sw = female ? 92 : 104 * (race.id === "dwarf" ? 1.15 : 1);
  const torso = () => {
    g.moveTo(cx - 18, cy + hh * 0.7);
    g.lineTo(cx - 20, shoulderY);
    g.quadraticCurveTo(cx - sw, shoulderY + 6, cx - sw - 8, H + 10);
    g.moveTo(cx + 18, cy + hh * 0.7);
    g.lineTo(cx + 20, shoulderY);
    g.quadraticCurveTo(cx + sw, shoulderY + 6, cx + sw + 8, H + 10);
  };
  sketch(torso, 2, 1.8);
  // kołnierz / płaszcz
  sketch(() => {
    g.moveTo(cx - 40, shoulderY + 2);
    g.quadraticCurveTo(cx, shoulderY + 46, cx + 40, shoulderY + 2);
    g.moveTo(cx - 70, shoulderY + 30);
    g.lineTo(cx - 52, H);
    g.moveTo(cx + 70, shoulderY + 30);
    g.lineTo(cx + 52, H);
  }, 2, 1.3, 0.6);
  hatch(() => { g.rect(cx + 20, shoulderY, sw + 20, H - shoulderY); }, cx + 20, W, shoulderY, H, 6);

  // uszy
  const earY = cy + 4;
  if (body.ears === "long") {
    sketch(() => {
      g.moveTo(cx - hw + 3, earY - 6); g.lineTo(cx - hw - 30, earY - 34); g.lineTo(cx - hw + 2, earY + 14);
      g.moveTo(cx + hw - 3, earY - 6); g.lineTo(cx + hw + 30, earY - 34); g.lineTo(cx + hw - 2, earY + 14);
    });
  } else {
    const er = body.ears === "small" ? 9 : 11;
    sketch(() => {
      g.ellipse(cx - hw, earY, er * 0.6, er, 0, Math.PI * 0.5, Math.PI * 1.5);
      g.moveTo(cx + hw, earY - er);
      g.ellipse(cx + hw, earY, er * 0.6, er, 0, -Math.PI * 0.5, Math.PI * 0.5);
    });
  }

  // głowa
  const headPath = () => {
    g.moveTo(cx, cy - hh);
    g.bezierCurveTo(cx + hw * 1.15, cy - hh, cx + hw, cy + hh * 0.5, cx + hw * (female ? 0.35 : 0.45), cy + hh * 0.9);
    g.quadraticCurveTo(cx, cy + hh * (female ? 1.05 : 1.1), cx - hw * (female ? 0.35 : 0.45), cy + hh * 0.9);
    g.bezierCurveTo(cx - hw, cy + hh * 0.5, cx - hw * 1.15, cy - hh, cx, cy - hh);
  };
  g.save();
  g.fillStyle = "rgba(240,224,190,0.55)";
  g.beginPath();
  headPath();
  g.fill();
  g.restore();
  sketch(headPath, 2, 1.8);
  hatch(headPath, cx + hw * 0.25, cx + hw * 1.2, cy - hh, cy + hh, 4.5);

  // twarz
  const eyeY = cy - hh * 0.05;
  sketch(() => {
    for (const s of [-1, 1]) {
      g.moveTo(cx + s * hw * 0.48, eyeY);
      g.quadraticCurveTo(cx + s * hw * 0.3, eyeY - 5, cx + s * hw * 0.14, eyeY);
      g.moveTo(cx + s * hw * 0.52, eyeY - 12);
      g.lineTo(cx + s * hw * 0.12, eyeY - (race.id.includes("elf") ? 15 : 10));
    }
    g.moveTo(cx - 2, eyeY + 4);
    g.lineTo(cx + 5, eyeY + hh * 0.38);
    g.lineTo(cx - 4, eyeY + hh * 0.42);
    g.moveTo(cx - hw * 0.28, cy + hh * 0.58);
    g.quadraticCurveTo(cx, cy + hh * (female ? 0.64 : 0.6), cx + hw * 0.28, cy + hh * 0.58);
  }, 2, 1.3);
  g.fillStyle = INK;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(cx + s * hw * 0.3, eyeY - 1, 2.2, 0, Math.PI * 2);
    g.fill();
  }
  if (look.scar) sketch(() => { g.moveTo(cx - hw * 0.5, eyeY - 18); g.lineTo(cx - hw * 0.2, eyeY + 20); }, 1, 1.2);
  if (look.paint) {
    g.save();
    g.strokeStyle = "#4f6b3a";
    g.globalAlpha = 0.6;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx - hw * 0.7, eyeY + 10); g.lineTo(cx - hw * 0.15, eyeY + 18);
    g.moveTo(cx + hw * 0.7, eyeY + 10); g.lineTo(cx + hw * 0.15, eyeY + 18);
    g.stroke();
    g.restore();
  }

  // włosy i nakrycia głowy
  const top = cy - hh;
  if (look.hair === "hood") {
    const hood = () => {
      g.moveTo(cx - hw * 1.45, shoulderY + 10);
      g.bezierCurveTo(cx - hw * 1.6, top - 20, cx + hw * 1.6, top - 20, cx + hw * 1.45, shoulderY + 10);
      g.moveTo(cx - hw * 0.95, cy + hh * 0.2);
      g.bezierCurveTo(cx - hw * 1.1, top - 4, cx + hw * 1.1, top - 4, cx + hw * 0.95, cy + hh * 0.2);
    };
    sketch(hood, 3, 1.8);
    hatch(() => {
      g.moveTo(cx - hw * 1.45, shoulderY + 10);
      g.bezierCurveTo(cx - hw * 1.6, top - 20, cx + hw * 1.6, top - 20, cx + hw * 1.45, shoulderY + 10);
      g.closePath();
    }, cx - hw * 1.6, cx + hw * 1.6, top - 20, shoulderY + 10, 4, 0.5);
  } else if (look.hair === "helm") {
    sketch(() => {
      g.moveTo(cx - hw * 1.1, cy - hh * 0.15);
      g.bezierCurveTo(cx - hw * 1.2, top - 30, cx + hw * 1.2, top - 30, cx + hw * 1.1, cy - hh * 0.15);
      g.lineTo(cx - hw * 1.1, cy - hh * 0.15);
      g.moveTo(cx, top - 22); g.lineTo(cx, cy - hh * 0.15);
      g.moveTo(cx - 6, cy - hh * 0.15); g.lineTo(cx, eyeY + 18); g.lineTo(cx + 6, cy - hh * 0.15);
    }, 3, 2);
    hatch(() => {
      g.moveTo(cx - hw * 1.1, cy - hh * 0.15);
      g.bezierCurveTo(cx - hw * 1.2, top - 30, cx + hw * 1.2, top - 30, cx + hw * 1.1, cy - hh * 0.15);
      g.closePath();
    }, cx - hw * 1.2, cx + hw * 1.2, top - 30, cy, 3.5, 0.3);
  } else if (look.hair === "bald") {
    sketch(() => { g.arc(cx - hw * 0.3, top + 16, 8, Math.PI * 1.1, Math.PI * 1.7); }, 1, 1);
  } else {
    const long = look.hair === "long" || look.hair === "wild" || look.hair === "braids";
    const curly = look.hair === "curly";
    sketch(() => {
      g.moveTo(cx - hw * 1.05, cy + (long ? hh * 1.3 : 0));
      g.bezierCurveTo(cx - hw * 1.35, top - 16, cx + hw * 1.35, top - 16, cx + hw * 1.05, cy + (long ? hh * 1.3 : 0));
      g.moveTo(cx - hw * 0.9, cy - hh * 0.35);
      g.quadraticCurveTo(cx - hw * 0.2, top + 6, cx + hw * 0.5, top + 2);
    }, 3, 1.7);
    const strands = curly ? 18 : 12;
    sketch(() => {
      for (let i = 0; i < strands; i++) {
        const a = Math.PI * (1.05 + (i / strands) * 0.9);
        const x = cx + Math.cos(a) * hw * 1.1, y = cy - hh * 0.2 + Math.sin(a) * hh * 1.05;
        if (curly) { g.moveTo(x + 5, y); g.arc(x, y, 5, 0, Math.PI * 2); }
        else { g.moveTo(x, y); g.quadraticCurveTo(x + (rnd() - 0.5) * 12, y + 20, x + (rnd() - 0.5) * 8, y + (long ? 70 : 24)); }
      }
    }, 1, 1, 0.55);
    if (look.hair === "bun") sketch(() => { g.ellipse(cx + hw * 0.2, top - 12, 16, 12, 0.3, 0, Math.PI * 2); }, 2, 1.6);
    if (look.hair === "tied") sketch(() => { g.moveTo(cx + hw * 0.8, top + 20); g.quadraticCurveTo(cx + hw * 1.6, cy, cx + hw * 1.2, shoulderY + 20); }, 2, 1.6);
    if (look.hair === "braids") {
      sketch(() => {
        for (const s of [-1, 1]) {
          for (let k = 0; k < 6; k++) { g.moveTo(cx + s * hw * 1.05 + 6, cy + k * 13); g.ellipse(cx + s * hw * 1.05, cy + k * 13 + 6, 6, 7, 0, 0, Math.PI * 2); }
        }
      }, 1, 1.2);
    }
  }
  if (look.circlet) sketch(() => { g.moveTo(cx - hw * 0.95, top + 22); g.quadraticCurveTo(cx, top + 6, cx + hw * 0.95, top + 22); g.moveTo(cx + 5, top + 14); g.arc(cx, top + 14, 5, 0, Math.PI * 2); }, 2, 1.4);
  if (look.hat) sketch(() => { g.ellipse(cx, top + 4, hw * 1.5, 12, 0, 0, Math.PI * 2); g.moveTo(cx - hw * 0.8, top + 2); g.quadraticCurveTo(cx - hw * 0.6, top - 40, cx + hw * 0.7, top - 26); g.lineTo(cx + hw * 0.8, top + 2); }, 2, 1.6);
  if (look.scarf) sketch(() => { g.moveTo(cx - 34, cy + hh * 0.9); g.quadraticCurveTo(cx, cy + hh * 1.25, cx + 34, cy + hh * 0.9); g.moveTo(cx + 20, cy + hh * 1.05); g.lineTo(cx + 30, cy + hh * 1.7); }, 2, 1.6);
  if (look.leaves) {
    g.save();
    g.fillStyle = "#5c7a45";
    g.globalAlpha = 0.65;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(cx - hw * 0.9 + i * 9, top + 18 - i * 3, 7, 3, -0.6 + i * 0.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // brody
  if (look.beard === "long" || look.beard === "forked") {
    const beard = () => {
      g.moveTo(cx - hw * 0.95, cy + hh * 0.05);
      g.quadraticCurveTo(cx - hw * 1.0, cy + hh * 1.4, cx - (look.beard === "forked" ? 14 : 0), cy + hh * 2.0);
      if (look.beard === "forked") { g.lineTo(cx, cy + hh * 1.55); g.lineTo(cx + 14, cy + hh * 2.0); }
      g.quadraticCurveTo(cx + hw * 1.0, cy + hh * 1.4, cx + hw * 0.95, cy + hh * 0.05);
      g.moveTo(cx - hw * 0.35, cy + hh * 0.48);
      g.quadraticCurveTo(cx, cy + hh * 0.36, cx + hw * 0.35, cy + hh * 0.48);
    };
    g.save();
    g.fillStyle = "rgba(214,196,160,0.9)";
    g.beginPath();
    beard();
    g.fill();
    g.restore();
    sketch(beard, 3, 1.8);
    sketch(() => {
      for (let i = 0; i < 16; i++) {
        const x = cx - hw * 0.8 + (i / 15) * hw * 1.6;
        g.moveTo(x, cy + hh * 0.55);
        g.quadraticCurveTo(x + (rnd() - 0.5) * 10, cy + hh * 1.2, cx + (x - cx) * 0.3, cy + hh * 1.85);
      }
    }, 1, 0.9, 0.5);
    if (look.braid) sketch(() => { for (let k = 0; k < 4; k++) { g.moveTo(cx + 7, cy + hh * (2 + k * 0.18)); g.ellipse(cx, cy + hh * (2 + k * 0.18), 7, 6, 0, 0, Math.PI * 2); } }, 1, 1.2);
  } else if (look.beard === "stubble") {
    g.save();
    g.fillStyle = INK;
    g.globalAlpha = 0.35;
    for (let i = 0; i < 120; i++) {
      const a = Math.PI * (0.15 + rnd() * 0.7);
      const rr = 0.6 + rnd() * 0.35;
      g.fillRect(cx + Math.cos(a) * hw * rr, cy + hh * 0.3 + Math.sin(a) * hh * 0.62 * rr, 1, 1);
    }
    g.restore();
  } else if (look.beard === "moustache") {
    sketch(() => { g.moveTo(cx - hw * 0.45, cy + hh * 0.62); g.quadraticCurveTo(cx, cy + hh * 0.4, cx + hw * 0.45, cy + hh * 0.62); }, 2, 2.2);
  }

  // ramka jak w starym podręczniku
  g.strokeStyle = "rgba(60,40,20,0.75)";
  g.lineWidth = 3;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.lineWidth = 1;
  g.strokeRect(12, 12, W - 24, H - 24);
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.7);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(60,35,10,0.35)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  return c.toDataURL("image/png");
}
