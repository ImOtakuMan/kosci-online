// Postacie graczy.
//  - Biblioteka konta: characters/{uid}/{id}. Gracz tworzy, edytuje i usuwa tam swoje postacie.
//  - Kampania: lobbies/{kod}/sheets/{uid}. Przy dołączeniu do kampanii postać jest KOPIOWANA,
//    więc zmiany w jednej kampanii nie wpływają na tę samą postać w innej kampanii ani w bibliotece.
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
