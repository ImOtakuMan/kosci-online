// Wskazania na mapie: krótki pulsujący krąg z imieniem osoby, która coś pokazuje.
// Baza: lobbies/{kod}/pings/{uid} = { m: mapa, x, y, ts } (każdy ma jedno, kolejne zastępuje poprzednie).

export const PING_MS = 4500;
const COLORS = ["#ff5a4d", "#4da3ff", "#5fd35f", "#c77dff", "#ff9a3d", "#3fd6cc", "#ff6fb5", "#d4e04d"];

// Mistrz Gry ma kolor złoty, gracze stałe kolory według kolejności w drużynie.
export function pingColor(uid, gm, uids) {
  return uid === gm ? "#ffcf5a" : COLORS[Math.max(0, uids.filter((u) => u !== gm).sort().indexOf(uid)) % COLORS.length];
}

function tag(g, x, y, text, color, w, h) {
  g.font = "700 15px 'Alegreya', serif"; g.textBaseline = "middle"; g.textAlign = "center";
  const tw = g.measureText(text).width + 16, X = Math.max(tw / 2 + 4, Math.min(w - tw / 2 - 4, x)), Y = Math.max(17, Math.min(h - 17, y));
  g.fillStyle = "rgba(20,12,5,0.9)"; g.strokeStyle = color; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(X - tw / 2, Y - 13, tw, 26, 5); g.fill(); g.stroke();
  g.fillStyle = "#ffe9b8"; g.fillText(text, X, Y + 1);
}

// Jedno wskazanie w pikselach ekranu; age w ms, calm = bez pulsowania. Poza widokiem: strzałka przy krawędzi.
export function drawPing(g, { x, y, z, w, h, age, color, name, calm }) {
  g.globalAlpha = Math.min(1, (PING_MS - age) / 600);
  if (x < 0 || y < 0 || x > w || y > h) {
    const px = Math.max(26, Math.min(w - 26, x)), py = Math.max(26, Math.min(h - 26, y)), push = calm ? 0 : Math.sin(age / 130) * 4;
    g.save(); g.translate(px, py); g.rotate(Math.atan2(y - py, x - px)); g.translate(push, 0);
    g.beginPath(); g.moveTo(18, 0); g.lineTo(-9, -13); g.lineTo(-3, 0); g.lineTo(-9, 13); g.closePath();
    g.fillStyle = color; g.strokeStyle = "rgba(15,8,2,0.9)"; g.lineWidth = 3; g.stroke(); g.fill(); g.restore();
    tag(g, px, py + (py > h / 2 ? -32 : 32), name, color, w, h);
    return;
  }
  const R = Math.max(26, Math.min(70, z * 0.95));
  const ring = (r, a, lw) => { g.save(); g.globalAlpha *= a; g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = "rgba(15,8,2,0.7)"; g.lineWidth = lw + 3; g.stroke(); g.strokeStyle = color; g.lineWidth = lw; g.stroke(); g.restore(); };
  if (calm) ring(R * 0.7, 1, 4);
  else for (let i = 0; i < 2; i++) { const p = (age / 1100 + i / 2) % 1; if (age / 1100 + i / 2 >= i) ring(8 + (R - 8) * p, 1 - p, 4); }
  g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = color; g.fill(); g.strokeStyle = "rgba(15,8,2,0.9)"; g.lineWidth = 2; g.stroke();
  tag(g, x, y - R - 16 < 17 ? y + R + 16 : y - R - 16, name, color, w, h);
}
