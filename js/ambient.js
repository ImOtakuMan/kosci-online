// Nastroje dźwiękowe stołu: Mistrz Gry włącza do dwóch pętli (np. karczma i deszcz) i jeden utwór
// muzyki, a każda przeglądarka sama odtwarza je z plików strony. W bazie jest tylko lobbies/{kod}/ambient:
// { a: { id, vol }, b: { id, vol }, m: { id, vol } } (m: muzyka z assets/stol/muzyka). Gracz ma własną głośność i wyciszenie w localStorage „kosci.ambient”.
// Nagrania: Freesound, licencja CC0 (spis w assets/stol/nastroje/zrodla.md i assets/stol/efekty/zrodla.md).
// Efekty jednorazowe Mistrza Gry grają przez tę samą głośność i wyciszenie co nastroje.

export const AMBIENCES = [
  { id: "karczma", name: "Karczma", hint: "gwar i śmiechy przy kolacji" },
  { id: "ognisko", name: "Ognisko", hint: "trzask ognia" },
  { id: "deszcz", name: "Deszcz", hint: "spokojny deszcz za oknem" },
  { id: "burza", name: "Burza", hint: "ulewa i grzmoty" },
  { id: "noc", name: "Noc", hint: "świerszcze w ciemności" },
  { id: "wioska", name: "Wioska", hint: "gwar osady za dnia" },
  { id: "dzwon", name: "Dzwon świątyni", hint: "bicie dzwonu" },
  { id: "lochy", name: "Lochy i kanały", hint: "kapiąca woda w ciemności" },
  { id: "wiatr", name: "Wycie wiatru", hint: "wiatr nad cmentarzem nocą" },
  { id: "groza", name: "Groza", hint: "posępny, niepokojący pomruk" },
  { id: "rzeka", name: "Rzeka", hint: "szum płynącej wody" },
  { id: "port", name: "Port", hint: "fale i mewy w przystani" },
  { id: "kuznia", name: "Kuźnia", hint: "piec, młot i kowadło" },
  { id: "woz", name: "Podróż wozem", hint: "skrzypiące drewniane koła" },
  { id: "kruki", name: "Kruki", hint: "krakanie w koronach drzew" },
  { id: "bitwa", name: "Zgiełk bitwy", hint: "szczęk mieczy" },
  { id: "chor", name: "Chór", hint: "chorał i organy w świątyni" },
  { id: "targ", name: "Targ", hint: "gwar straganów" },
  // icon: rycina z assets/stol/ikony, gdy nastrój nie ma jeszcze własnej
  { id: "las", name: "Las", hint: "ptaki w koronach drzew", icon: "kruki" },
  { id: "bagno", name: "Bagno", hint: "żaby i stojąca woda", icon: "rzeka" },
  { id: "jaskinia", name: "Jaskinia", hint: "krople w pustej grocie", icon: "lochy" },
  { id: "swiatynia", name: "Wnętrze katedry", hint: "kroki i szepty pod sklepieniem", icon: "chor" },
  { id: "cmentarz", name: "Cmentarz nocą", hint: "wiatr między nagrobkami", icon: "wiatr" },
  { id: "zamiec", name: "Zamieć", hint: "śnieżyca i porywisty wiatr", icon: "wiatr" },
  { id: "kanaly", name: "Kanały", hint: "spływająca woda pod miastem", icon: "lochy" },
  { id: "morze", name: "Morze", hint: "fale na brzegu", icon: "port" },
  { id: "pozar", name: "Pożar", hint: "trawiący wszystko ogień", icon: "ognisko" },
  { id: "statek", name: "Pod pokładem", hint: "skrzypienie kadłuba na fali", icon: "port" },
];
// Muzyka tła (jeden utwór naraz, pętla): Freesound, CC0, spis w assets/stol/muzyka/zrodla.md.
export const MUSIC = [
  { id: "lutnia", name: "Lutnia", hint: "dawna pieśń na lutnię i flet" },
  { id: "podroz", name: "Podróż", hint: "spokojny, wietrzny pejzaż" },
  { id: "rytual", name: "Rytuał", hint: "tajemniczy, pradawny obrzęd" },
  { id: "nawiedzony", name: "Nawiedzona sala", hint: "niepokój i napięcie" },
  { id: "doboju", name: "Do boju", hint: "podniosła muzyka bitewna" },
  { id: "pozytywka", name: "Upiorna pozytywka", hint: "zgrzytliwa, smutna melodia" },
];
export const music = (id) => MUSIC.find((x) => x.id === id) || null;
// Efekty jednorazowe Mistrza Gry: grają raz u wszystkich (lobbies/{kod}/sfx = { id, ts }).
export const EFFECTS = [
  { id: "grzmot", name: "Grzmot" },
  { id: "wilk", name: "Wycie wilka" },
  { id: "pukanie", name: "Pukanie" },
  { id: "krzyk", name: "Krzyk" },
  { id: "kon", name: "Rżenie konia" },
  { id: "drzwi", name: "Skrzypienie drzwi" },
  { id: "miecze", name: "Szczęk mieczy", icon: "bitwa" },
  { id: "strzala", name: "Trafienie strzałą", icon: "bitwa" },
  { id: "wybuch", name: "Wybuch", icon: "grzmot" },
  { id: "krata", name: "Żelazna krata", icon: "drzwi" },
  { id: "lancuchy", name: "Łańcuchy", icon: "drzwi" },
  { id: "szept", name: "Szepty", icon: "swieca" },
  { id: "smiech", name: "Złowieszczy śmiech", icon: "groza" },
  { id: "rog", name: "Róg bojowy", icon: "bitwa" },
  { id: "beben", name: "Bębny", icon: "bitwa" },
  { id: "magia", name: "Czar", icon: "swieca" },
  { id: "szklo", name: "Tłuczone szkło", icon: "pukanie" },
  { id: "ryk", name: "Ryk potwora", icon: "wilk" },
];
export const effect = (id) => EFFECTS.find((x) => x.id === id) || null;
export const SLOTS = ["a", "b"]; // nastroje
export const MUSIC_SLOT = "m";
const ALL_SLOTS = ["a", "b", "m"];
// co może grać w danym miejscu: nastrój w a/b, muzyka w m
const trackFor = (slot, id) => (slot === MUSIC_SLOT ? music(id) : ambience(id));
export const ambience = (id) => AMBIENCES.find((x) => x.id === id) || null;

const FADE = 2.5; // s: wyciszanie i narastanie przy zmianie nastroju
const LOOKAHEAD = 1.5; // s: z takim wyprzedzeniem planujemy kolejne okrążenie pętli

function loadPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem("kosci.ambient") || "{}"); } catch { p = {}; }
  return { vol: typeof p.vol === "number" ? p.vol : 0.6, mute: !!p.mute };
}

export function createAmbient({ onNeedGesture } = {}) {
  let prefs = loadPrefs();
  let ctx = null, master = null;
  const buffers = new Map(); // id -> Promise<AudioBuffer>
  const playing = {}; // slot -> { id, gain, timer, sources }
  let wanted = {}; // ostatni stan z bazy
  let needGesture = false;

  function audio() {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = prefs.mute ? 0 : prefs.vol;
      master.connect(ctx.destination);
    }
    return ctx;
  }

  function load(id, dir = "nastroje") {
    const key = dir + "/" + id;
    if (!buffers.has(key)) {
      buffers.set(key, fetch("assets/stol/" + dir + "/" + id + ".mp3")
        .then((r) => { if (!r.ok) throw new Error("brak pliku " + id); return r.arrayBuffer(); })
        .then((b) => audio().decodeAudioData(b))
        .catch((e) => { buffers.delete(key); throw e; }));
    }
    return buffers.get(key);
  }

  // Pętla bez szwu: każde okrążenie zaczyna się, zanim poprzednie się skończy, i przechodzi w nie płynnie.
  function startLoop(slot, id, vol, buf) {
    const c = audio();
    const gain = c.createGain();
    gain.gain.setValueAtTime(0, c.currentTime);
    gain.gain.linearRampToValueAtTime(vol, c.currentTime + FADE);
    gain.connect(master);
    const xf = Math.min(3, buf.duration * 0.15);
    const p = { id, gain, timer: 0, sources: [], stopped: false };
    let next = c.currentTime + 0.05;
    const plan = () => {
      if (p.stopped) return;
      while (next < c.currentTime + LOOKAHEAD + xf) {
        const src = c.createBufferSource();
        src.buffer = buf;
        const env = c.createGain();
        env.gain.setValueAtTime(0, next);
        env.gain.linearRampToValueAtTime(1, next + xf);
        env.gain.setValueAtTime(1, next + buf.duration - xf);
        env.gain.linearRampToValueAtTime(0, next + buf.duration);
        src.connect(env).connect(gain);
        src.start(next);
        src.onended = () => { p.sources = p.sources.filter((s) => s !== src); env.disconnect(); };
        p.sources.push(src);
        next += buf.duration - xf;
      }
      p.timer = setTimeout(plan, 500);
    };
    plan();
    playing[slot] = p;
  }

  function stopSlot(slot, fade = FADE) {
    const p = playing[slot];
    if (!p) return;
    delete playing[slot];
    p.stopped = true;
    clearTimeout(p.timer);
    const t = ctx.currentTime;
    p.gain.gain.cancelScheduledValues(t);
    p.gain.gain.setValueAtTime(p.gain.gain.value, t);
    p.gain.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => { p.sources.forEach((s) => { try { s.stop(); } catch { /* już stoi */ } }); p.gain.disconnect(); }, fade * 1000 + 100);
  }

  async function sync() {
    const any = ALL_SLOTS.some((s) => wanted[s] && trackFor(s, wanted[s].id));
    if (!any && !ctx) return;
    const c = audio();
    if (c.state === "suspended") {
      try { await c.resume(); } catch { /* czeka na kliknięcie */ }
    }
    const blocked = any && c.state !== "running";
    if (blocked !== needGesture) { needGesture = blocked; if (onNeedGesture) onNeedGesture(blocked); }
    for (const slot of ALL_SLOTS) {
      const w = wanted[slot] && trackFor(slot, wanted[slot].id) ? wanted[slot] : null;
      const p = playing[slot];
      if (!w) { stopSlot(slot); continue; }
      const vol = clampVol(w.vol);
      if (p && p.id === w.id) {
        p.gain.gain.cancelScheduledValues(c.currentTime);
        p.gain.gain.setValueAtTime(p.gain.gain.value, c.currentTime);
        p.gain.gain.linearRampToValueAtTime(vol, c.currentTime + 0.4);
        continue;
      }
      if (p) stopSlot(slot);
      const id = w.id;
      load(id, slot === MUSIC_SLOT ? "muzyka" : "nastroje").then((buf) => {
        const now = wanted[slot];
        if (!now || now.id !== id || (playing[slot] && playing[slot].id === id)) return;
        startLoop(slot, id, clampVol(now.vol), buf);
      }).catch((e) => console.warn("nastrój", id, e));
    }
  }

  // przeglądarka odtworzy dźwięk dopiero po kliknięciu w stronę
  const unlock = () => { if (needGesture || (ctx && ctx.state === "suspended")) sync(); };
  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("keydown", unlock, true);

  const effects = new Map();
  async function playEffect(id) {
    if (!effect(id)) return;
    const c = audio();
    if (c.state === "suspended") { try { await c.resume(); } catch { /* czeka na kliknięcie */ } }
    if (c.state !== "running") return;
    if (!effects.has(id)) {
      effects.set(id, fetch("assets/stol/efekty/" + id + ".mp3").then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b))
        .catch((e) => { effects.delete(id); throw e; }));
    }
    const buf = await effects.get(id).catch(() => null);
    if (!buf) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(master);
    src.start();
  }

  return {
    set(state) { wanted = state || {}; return sync(); },
    playEffect,
    unlock: () => sync(),
    get prefs() { return { ...prefs }; },
    setPrefs(patch) {
      prefs = { ...prefs, ...patch };
      prefs.vol = clampVol(prefs.vol);
      localStorage.setItem("kosci.ambient", JSON.stringify(prefs));
      if (master) master.gain.setTargetAtTime(prefs.mute ? 0 : prefs.vol, ctx.currentTime, 0.1);
    },
    get needGesture() { return needGesture; },
  };
}

function clampVol(v) { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.7; }

// Nazwa tego, co gra (do paska): „Karczma + Deszcz ♪ Lutnia” albo "".
export function ambientLabel(state) {
  const moods = SLOTS.map((s) => state && state[s] && ambience(state[s].id)).filter(Boolean).map((a) => a.name).join(" + ");
  const m = state && state[MUSIC_SLOT] && music(state[MUSIC_SLOT].id);
  return [moods, m ? "♪ " + m.name : ""].filter(Boolean).join(" ");
}
