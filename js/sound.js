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

// Brzmienie stuknięcia zależne od materiału kości (pole sound skórki):
// f = zakres częstotliwości szumu, q = ostrość, d = czas wybrzmienia, ring = dzwięczący ton (metal, szkło).
const MATERIALS = {
  bone:  { f: [1400, 3200], q: 3, d: 0.09, rate: [0.8, 1.3], vol: 1 },
  wood:  { f: [500, 1100], q: 2.2, d: 0.07, rate: [0.55, 0.8], vol: 1.15 },
  stone: { f: [900, 2000], q: 1.6, d: 0.06, rate: [0.6, 0.9], vol: 1.2 },
  metal: { f: [2500, 4200], q: 6, d: 0.05, rate: [1, 1.4], vol: 0.8, ring: { f: [1700, 2900], d: 0.35, vol: 0.18, type: "triangle", partial: 2.76 } },
  glass: { f: [3500, 6000], q: 8, d: 0.04, rate: [1.2, 1.6], vol: 0.7, ring: { f: [3200, 5200], d: 0.25, vol: 0.12, type: "sine", partial: 2.4 } },
  resin: { f: [1800, 3600], q: 4, d: 0.07, rate: [0.9, 1.3], vol: 0.9 },
};

export function clack(strength, material = "bone") {
  if (!ready()) return;
  const now = performance.now();
  if (now - lastFrame > 16) { lastFrame = now; thisFrame = 0; }
  if (thisFrame++ > 2) return;
  const m = MATERIALS[material] || MATERIALS.bone;
  const rnd = (a) => a[0] + Math.random() * (a[1] - a[0]);
  const t = actx.currentTime;
  const src = actx.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = rnd(m.rate);
  const f = actx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = rnd(m.f);
  f.Q.value = m.q;
  const gn = actx.createGain();
  gn.gain.setValueAtTime((0.15 + strength * 0.6) * m.vol, t);
  gn.gain.exponentialRampToValueAtTime(0.001, t + m.d);
  src.connect(f).connect(gn).connect(master);
  src.start(t);
  if (m.ring && strength > 0.15) {
    const base = rnd(m.ring.f);
    const v = m.ring.vol * Math.min(1, strength * 1.4);
    tone(m.ring.type, base, t, m.ring.d, v);
    tone("sine", base * m.ring.partial, t, m.ring.d * 0.6, v * 0.5);
  }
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

// Krótkie nagrania z assets/stol/efekty (CC0, spis w zrodla.md): dźwięki interfejsu
// i efekty Mistrza Gry. Grają przez ten sam suwak głośności co kości.
const samples = new Map();
function loadSample(name) {
  if (!samples.has(name)) {
    samples.set(name, fetch("assets/stol/efekty/" + name + ".mp3")
      .then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); })
      .then((b) => actx.decodeAudioData(b))
      .catch((e) => { samples.delete(name); throw e; }));
  }
  return samples.get(name);
}

export function playSample(name, vol = 1, { force = false } = {}) {
  ensureAudio();
  if (!actx || actx.state !== "running" || (!settings.sound && !force)) return Promise.resolve(false);
  return loadSample(name).then((buf) => {
    const src = actx.createBufferSource();
    src.buffer = buf;
    const g = actx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(master);
    src.start();
    return true;
  }).catch(() => false);
}

// Dźwięki interfejsu: kartka przy otwieraniu karty i notatek, dzwonek przy dołączeniu gracza.
export const pageSound = () => playSample("strona", 0.45);
export const joinSound = () => playSample("dzwonek", 0.35);

// Szczęście: krótki, jasny akord dzwonków w górę i moneta rzucona na stół karczmy.
export function luckySound() {
  if (!ready()) return;
  playSample("moneta", 0.55);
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

// Twoja kolej w walce: krótki sygnał rogu (dwa niskie dźwięki w górę).
export function turnSound() {
  if (!ready()) return;
  const t = actx.currentTime + 0.02;
  tone("sawtooth", 196, t, 0.32, 0.05);
  tone("triangle", 196, t, 0.32, 0.12);
  tone("sawtooth", 293.7, t + 0.3, 0.6, 0.05);
  tone("triangle", 293.7, t + 0.3, 0.6, 0.13);
}
