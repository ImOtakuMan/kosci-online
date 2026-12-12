// Stukanie kości (syntetyczne, bez plików dźwiękowych).

let soundOn = localStorage.getItem("kosci.sound") !== "0";
let actx = null;
let noise = null;
let lastFrame = 0;
let thisFrame = 0;

export function ensureAudio() {
  try {
    if (!actx) {
      actx = new AudioContext();
      noise = actx.createBuffer(1, actx.sampleRate * 0.08, actx.sampleRate);
      const ch = noise.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
    }
    if (actx.state === "suspended") actx.resume();
  } catch { /* bez dźwięku */ }
}

export function isSoundOn() { return soundOn; }

export function setSound(on) {
  soundOn = on;
  localStorage.setItem("kosci.sound", on ? "1" : "0");
  ensureAudio();
}

export function clack(strength) {
  if (!soundOn || !actx || actx.state !== "running") return;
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
  src.connect(f).connect(gn).connect(actx.destination);
  src.start(t);
}

addEventListener("pointerdown", ensureAudio, { once: true });
