// Mapy w bazie. Biblioteka map leży na koncie Mistrza Gry (users/{uid}/maps, spis w mapIndex),
// więc te same mapy są we wszystkich jego kampaniach i nikt inny ich nie czyta.
// Na stół (lobbies/{kod}/map) trafia tylko wersja dla graczy z model.playerView.

import { normalize, playerView, diffView } from "./model.js";

export class MapLibrary {
  constructor(fb) { this.fb = fb; this.base = "users/" + fb.uid; }
  ref(p) { return this.fb.ref(this.base + "/" + p); }
  onIndex(cb) { return this.fb.db.onValue(this.ref("mapIndex"), (s) => cb(s.val() || {}), () => cb({})); }
  onMap(id, cb) { return this.fb.db.onValue(this.ref("maps/" + id), (s) => cb(normalize(s.val())), () => cb(null)); }
  async create(map) {
    const id = this.fb.db.push(this.ref("maps")).key;
    await this.fb.db.update(this.ref(""), { ["maps/" + id]: map, ["mapIndex/" + id]: { name: map.name, w: map.w, h: map.h, ts: this.fb.TS() } });
    return id;
  }
  replace(id, map) { return this.fb.db.update(this.ref(""), { ["maps/" + id]: map, ["mapIndex/" + id]: { name: map.name, w: map.w, h: map.h, ts: this.fb.TS() } }); }
  patch(id, p) { return this.fb.db.update(this.ref("maps/" + id), p); }
  rename(id, name) { return this.fb.db.update(this.ref(""), { ["maps/" + id + "/name"]: name, ["mapIndex/" + id + "/name"]: name }); }
  remove(id) { return this.fb.db.update(this.ref(""), { ["maps/" + id]: null, ["mapIndex/" + id]: null }); }
}

// Wysyła na stół tylko różnice względem tego, co gracze już widzą.
export class MapPublisher {
  constructor(session, onError) { this.session = session; this.onError = onError; this.timer = 0; }
  get id() { return this.session.map ? this.session.map.id : null; }
  show(id, map) { return this.session.fb.db.set(this.session.ref("map"), playerView(map, id)); }
  hide() { clearTimeout(this.timer); return this.session.fb.db.set(this.session.ref("map"), null); }
  sync(id, map) {
    if (this.id !== id) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.now(id, map), 120);
  }
  now(id, map) {
    if (this.id !== id) return;
    const upd = diffView(this.session.map, playerView(map, id));
    if (Object.keys(upd).length) this.session.fb.db.update(this.session.ref("map"), upd).catch(this.onError);
  }
}
