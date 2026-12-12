// Dźwięki stołu (syntetyczne, bez plików): stukanie kości, Szczęście, Pech i powiadomienie o wiadomości.
// Ustawienia (dźwięk, głośność, intensywność efektów, trzęsienie) są w localStorage pod „kosci.fx”.

const DEFAULTS = { sound: true, volume: 0.8, intensity: 0.8, shake: true };
let settings = loadSettings();
let actx = null;
let master = null;
let noise = null;
let lastFrame = 0;
let thisFrame = 0;

function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem("kosci.fx") || "{}"); } catch { s = {}; }
  // zgodność ze starym przełącznikiem dźwięku
  if (localStorage.getItem("kosci.sound") === "0" && s.sound === undefined) s.sound = false;
  return { ...DEFAULTS, ...s };
}

export function getSettings() { return { ...settings }; }

export function setSettings(patch) {
  settings = { ...settings, ...patch };
  settings.volume = Math.max(0, Math.min(1, Number(settings.volume) || 0));
  settings.intensity = Math.max(0, Math.min(1, Number(settings.intensity) || 0));
  localStorage.setItem("kosci.fx", JSON.stringify(settings));
  localStorage.setItem("kosci.sound", settings.sound ? "1" : "0");
  if (master) master.gain.value = settings.volume;
  ensureAudio();
}

export function ensureAudio() {
  try {
    if (!actx) {
      actx = new AudioContext();
      master = actx.createGain();
      master.gain.value = settings.volume;
      master.connect(actx.destination);
      noise = actx.createBuffer(1, actx.sampleRate * 0.08, actx.sampleRate);
      const ch = noise.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
    }
    if (actx.state === "suspended") actx.resume();
  } catch { /* bez dźwięku */ }
}

export function isSoundOn() { return settings.sound; }

export function setSound(on) { setSettings({ sound: !!on }); }

function ready() {
  return settings.sound && actx && actx.state === "running";
}

export function clack(strength) {
  if (!ready()) return;
  const now = performance.now();
  if (now - lastFrame > 16) { lastFrame = now; thisFrame = 0; }
  if (thisFrame++ > 2) return;
  const t = actx.currentTime;
  const src = actx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.8 + Math.random() * 0.5;
  const f = actx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 1400 + Math.random() * 1800;
  f.Q.value = 3;
  const gn = actx.createGain();
  gn.gain.setValueAtTime(0.15 + strength * 0.6, t);
  gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  src.connect(f).connect(gn).connect(master);
  src.start(t);
}

// Jeden ton z obwiednią: typ fali, częstotliwość, start, czas, głośność.
function tone(type, freq, at, dur, vol, endFreq) {
  const o = actx.createOscillator();
  const g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.05);
}

// Szczęście: krótki, jasny akord dzwonków w górę (jak moneta rzucona na stół karczmy).
export function luckySound() {
  if (!ready()) return;
  const t = actx.currentTime + 0.02;
  [659.3, 830.6, 987.8, 1318.5].forEach((f, i) => {
    tone("triangle", f, t + i * 0.08, 1.2, 0.11);
    tone("sine", f * 2, t + i * 0.08, 0.6, 0.03);
  });
}

// Pech: głuche uderzenie i niski, opadający dźwięk jak pęknięty dzwon.
export function unluckySound() {
  if (!ready()) return;
  const t = actx.currentTime + 0.02;
  tone("sine", 70, t, 0.6, 0.35, 40);
  tone("sawtooth", 147, t + 0.05, 1.4, 0.05, 98);
  tone("sine", 155.6, t + 0.05, 1.6, 0.08, 104);
  const src = actx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.35;
  const f = actx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 500;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.6, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

// Nowa prywatna wiadomość: cichy, podwójny dźwięk dzwoneczka.
export function messageSound() {
  if (!ready()) return;
  const t = actx.currentTime + 0.02;
  tone("sine", 1174.7, t, 0.35, 0.06);
  tone("sine", 1568, t + 0.12, 0.45, 0.05);
}

addEventListener("pointerdown", ensureAudio, { once: true });
