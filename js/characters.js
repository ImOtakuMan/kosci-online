// Postacie graczy.
//  - Biblioteka konta: characters/{uid}/{id}. Gracz tworzy, edytuje i usuwa tam swoje postacie.
//  - Kampania: lobbies/{kod}/sheets/{uid}. Przy dołączeniu postać jest kopiowana, a potem SheetMirror
//    trzyma kopię i bibliotekę razem w obie strony (nowsza wersja wygrywa).
// Każda zmiana pola zapisuje się od razu tylko pod swoją ścieżką, więc gracz i GM mogą
// jednocześnie edytować różne pola tej samej karty bez nadpisywania się nawzajem.

import { DEFAULT_SYSTEM, system } from "./systems/index.js";

export function newCharacter({ name, race, portrait }) {
  return {
    name: String(name || "").slice(0, 40),
    race,
    portrait,
    system: DEFAULT_SYSTEM,
    data: system(DEFAULT_SYSTEM).blank(),
  };
}

export class Library {
  constructor(fb) { this.fb = fb; }
  path(id) { return "characters/" + this.fb.uid + (id ? "/" + id : ""); }

  async list() {
    const snap = await this.fb.db.get(this.fb.ref(this.path()));
    return Object.entries(snap.val() || {}).map(([id, c]) => ({ id, ...c })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  async get(id) {
    const snap = await this.fb.db.get(this.fb.ref(this.path(id)));
    return snap.exists() ? { id, ...snap.val() } : null;
  }

  async create(char) {
    const { db } = this.fb;
    const ref = db.push(this.fb.ref(this.path()));
    await db.set(ref, { ...char, createdAt: this.fb.TS(), updatedAt: this.fb.TS() });
    return ref.key;
  }

  remove(id) { return this.fb.db.remove(this.fb.ref(this.path(id))); }

  store(id) { return new SheetStore(this.fb, this.path(id)); }
}

// Zapis i nasłuch jednej karty pod podaną ścieżką (w bibliotece albo w kampanii).
export class SheetStore {
  constructor(fb, path, { onName } = {}) {
    this.fb = fb;
    this.path = path;
    this.onName = onName;
  }

  subscribe(cb, onError) {
    return this.fb.db.onValue(this.fb.ref(this.path), (s) => cb(s.val()), onError || (() => {}));
  }

  touch(extra = {}) {
    return this.fb.db.update(this.fb.ref(this.path), { ...extra, updatedAt: this.fb.TS() });
  }

  field(path, value) {
    if (path === "@name") {
      if (this.onName) this.onName(value);
      return this.touch({ name: value });
    }
    return this.touch({ ["data/" + path.replace(/\./g, "/")]: value });
  }

  list(name, arr) {
    return this.touch({ ["data/" + name]: arr.length ? arr : null });
  }

  setMeta(patch) { return this.touch(patch); }
}

// Ta sama postać w bibliotece konta i w kampanii: trzymane razem w obie strony.
// Działa u właściciela postaci, gdy jest w kampanii. Nowsza wersja (updatedAt) zastępuje starszą,
// więc zmiany z sesji (także GM) trafiają do biblioteki, a zmiany z biblioteki do kampanii.
const SYNCED = ["name", "race", "portrait", "system", "data"];

function stable(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  return "{" + Object.keys(v).sort().filter((k) => v[k] !== undefined && v[k] !== null).map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
}

export function sameSheet(a, b) {
  return SYNCED.every((k) => stable(a[k]) === stable(b[k]));
}

export class SheetMirror {
  constructor(fb, libPath, campPath, { onFromLibrary } = {}) {
    this.fb = fb;
    this.libPath = libPath;
    this.campPath = campPath;
    this.onFromLibrary = onFromLibrary;
    this.lib = undefined;
    this.camp = undefined;
    this.unsubs = [];
  }

  start() {
    const { db } = this.fb;
    this.unsubs.push(db.onValue(this.fb.ref(this.libPath), (s) => { this.lib = s.val(); this.sync(); }, () => {}));
    this.unsubs.push(db.onValue(this.fb.ref(this.campPath), (s) => { this.camp = s.val(); this.sync(); }, () => {}));
    return this;
  }

  sync() {
    const { lib, camp } = this;
    if (!lib || !camp || sameSheet(lib, camp)) return;
    const a = lib.updatedAt || 0, b = camp.updatedAt || 0;
    if (a === b) return;
    const [src, dest] = b > a ? [camp, this.libPath] : [lib, this.campPath];
    const patch = { updatedAt: src.updatedAt || 0 };
    for (const k of SYNCED) patch[k] = src[k] === undefined ? null : src[k];
    this.fb.db.update(this.fb.ref(dest), patch).catch((e) => console.warn("Synchronizacja karty:", e));
    if (dest === this.campPath && this.onFromLibrary) this.onFromLibrary(src);
  }

  close() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
  }
}
