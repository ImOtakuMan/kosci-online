// Spis rzeczy Mistrza Gry ułożony w folderach (mapy, karty BN), na koncie: users/{uid}.
// {rodzaj}Index/{id} = krótki opis do listy (f = folder), {rodzaj}Folders/{id} = { n: nazwa }.

export class FolderLibrary {
  constructor(fb, kind) { this.fb = fb; this.kind = kind; this.base = "users/" + fb.uid; }
  ref(p) { return this.fb.ref(this.base + (p ? "/" + p : "")); }
  onIndex(cb) { return this.fb.db.onValue(this.ref(this.kind + "Index"), (s) => cb(s.val() || {}), () => cb({})); }
  onFolders(cb) { return this.fb.db.onValue(this.ref(this.kind + "Folders"), (s) => cb(s.val() || {}), () => cb({})); }
  addFolder(name) { const id = this.fb.db.push(this.ref(this.kind + "Folders")).key; return this.fb.db.set(this.ref(this.kind + "Folders/" + id), { n: name }).then(() => id); }
  renameFolder(id, name) { return this.fb.db.set(this.ref(this.kind + "Folders/" + id + "/n"), name); }
  // Usunięcie folderu nie usuwa zawartości: wraca do „Bez folderu”.
  removeFolder(id, index) {
    const upd = { [this.kind + "Folders/" + id]: null };
    for (const [m, i] of Object.entries(index)) if (i.f === id) upd[this.kind + "Index/" + m + "/f"] = null;
    return this.fb.db.update(this.ref(""), upd);
  }
  move(id, folder) { return this.fb.db.set(this.ref(this.kind + "Index/" + id + "/f"), folder || null); }
}
