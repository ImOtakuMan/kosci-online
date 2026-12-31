// Mapy w bazie. Biblioteka map leży na koncie Mistrza Gry (users/{uid}/maps, spis w mapIndex),
// więc te same mapy są we wszystkich jego kampaniach i nikt inny ich nie czyta.
// Na stół (lobbies/{kod}/map) trafia tylko wersja dla graczy z model.playerView.

import { playerView, diffView } from "./model.js";

export class MapLibrary {
  constructor(fb) { this.fb = fb; this.base = "users/" + fb.uid; }
  ref(p) { return this.fb.ref(this.base + "/" + p); }
  onIndex(cb) { return this.fb.db.onValue(this.ref("mapIndex"), (s) => cb(s.val() || {}), () => cb({})); }
  onMap(id, cb) { return this.fb.db.onValue(this.ref("maps/" + id), (s) => cb(s), () => {}); } // surowy zapis; okno mapy samo decyduje, kiedy go przeczytać
  onFolders(cb) { return this.fb.db.onValue(this.ref("mapFolders"), (s) => cb(s.val() || {}), () => cb({})); }
  onThumbs(cb) { return this.fb.db.onValue(this.ref("mapThumbs"), (s) => cb(s.val() || {}), () => cb({})); }
  saveThumb(id, url) { return this.fb.db.set(this.ref("mapThumbs/" + id), url); }
  addFolder(name) { const id = this.fb.db.push(this.ref("mapFolders")).key; return this.fb.db.set(this.ref("mapFolders/" + id), { n: name }).then(() => id); }
  renameFolder(id, name) { return this.fb.db.set(this.ref("mapFolders/" + id + "/n"), name); }
  // Usunięcie folderu nie usuwa map: wracają do „Bez folderu”.
  removeFolder(id, index) {
    const upd = { ["mapFolders/" + id]: null };
    for (const [m, i] of Object.entries(index)) if (i.f === id) upd["mapIndex/" + m + "/f"] = null;
    return this.fb.db.update(this.ref(""), upd);
  }
  move(id, folder) { return this.fb.db.set(this.ref("mapIndex/" + id + "/f"), folder || null); }
  async create(map, folder) {
    const id = this.fb.db.push(this.ref("maps")).key;
    await this.fb.db.update(this.ref(""), { ["maps/" + id]: map, ["mapIndex/" + id]: { name: map.name, w: map.w, h: map.h, ts: this.fb.TS(), f: folder || null } });
    return id;
  }
  replace(id, map) { const i = "mapIndex/" + id + "/"; return this.fb.db.update(this.ref(""), { ["maps/" + id]: map, [i + "name"]: map.name, [i + "w"]: map.w, [i + "h"]: map.h, [i + "ts"]: this.fb.TS() }); }
  get(id) { return this.fb.db.get(this.ref("maps/" + id)).then((s) => s.val()); }
  patch(id, p) { return this.fb.db.update(this.ref("maps/" + id), p); }
  rename(id, name) { return this.fb.db.update(this.ref(""), { ["maps/" + id + "/name"]: name, ["mapIndex/" + id + "/name"]: name }); }
  remove(id) { return this.fb.db.update(this.ref(""), { ["maps/" + id]: null, ["mapIndex/" + id]: null, ["mapThumbs/" + id]: null }); }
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
