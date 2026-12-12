// Czat kampanii i prywatne wiadomości.
//  - chat/{id}:        czat ogólny, czytają wszyscy członkowie kampanii,
//  - inbox/{uid}/{id}: skrzynka gracza, czyta tylko jej właściciel. Wiadomość prywatna trafia
//                      do skrzynki każdego odbiorcy i (jako kopia wysłana) do skrzynki nadawcy,
//                      z tym samym id. Reguły pozwalają pisać tylko GM → gracz i gracz → GM,
//                      więc nikt inny nigdy nie dostaje treści z serwera.

const CHAT_HISTORY = 150;
const INBOX_HISTORY = 300;
export const MAX_TEXT = 1000;

export class Messages extends EventTarget {
  constructor(fb, session) {
    super();
    this.fb = fb;
    this.session = session;
    this.chat = []; // [{id, uid, name, char, text, ts}]
    this.inbox = new Map(); // id → {id, from, fromName, to:{uid:true}, toNames, text, ts, read, out}
    this.unsubs = [];
    this.loaded = false;
  }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  start() {
    const { db } = this.fb;
    const cq = db.query(this.session.ref("chat"), db.orderByChild("ts"), db.limitToLast(CHAT_HISTORY));
    this.unsubs.push(db.onChildAdded(cq, (snap) => {
      const m = clean(snap.val());
      if (!m) return;
      this.chat.push({ id: snap.key, ...m });
      this.chat.sort((a, b) => a.ts - b.ts);
      this.emit("chat", { id: snap.key, fresh: this.fb.serverNow() - m.ts < 8000 });
    }, () => {}));
    const iq = db.query(this.session.ref("inbox/" + this.fb.uid), db.orderByChild("ts"), db.limitToLast(INBOX_HISTORY));
    const onMsg = (snap, added) => {
      const v = snap.val() || {};
      const m = clean(v);
      if (!m) return;
      const msg = {
        id: snap.key, ...m,
        from: String(v.from || ""),
        fromName: String(v.fromName || "").slice(0, 60),
        to: v.to && typeof v.to === "object" ? v.to : {},
        toNames: String(v.toNames || "").slice(0, 200),
        read: !!v.read || v.from === this.fb.uid,
        out: v.from === this.fb.uid,
      };
      const isNew = !this.inbox.has(snap.key);
      this.inbox.set(snap.key, msg);
      this.emit("private", { msg, fresh: added && isNew && !msg.out && this.fb.serverNow() - msg.ts < 15000 });
    };
    this.unsubs.push(db.onChildAdded(iq, (s) => onMsg(s, true), () => {}));
    this.unsubs.push(db.onChildChanged(iq, (s) => onMsg(s, false), () => {}));
  }

  sendChat(text) {
    const t = String(text || "").trim().slice(0, MAX_TEXT);
    if (!t) return Promise.resolve();
    const me = this.session.me || {};
    const ref = this.fb.db.push(this.session.ref("chat"));
    return this.fb.db.set(ref, { uid: this.fb.uid, name: me.player || "Ktoś", char: me.noChar ? "" : me.char || "", text: t, ts: this.fb.TS() });
  }

  // Prywatna wiadomość do jednego albo kilku graczy (gracz może pisać tylko do GM).
  sendPrivate(toUids, text) {
    const t = String(text || "").trim().slice(0, MAX_TEXT);
    const to = [...new Set(toUids)].filter((u) => u && u !== this.fb.uid && this.session.members[u]);
    if (!t || !to.length) return Promise.resolve();
    if (!this.session.isGM && to.some((u) => u !== this.session.meta?.gm)) {
      return Promise.reject(new Error("Prywatne wiadomości gracz wysyła tylko do Mistrza Gry."));
    }
    const me = this.session.me || {};
    const id = this.fb.db.push(this.session.ref("inbox/" + this.fb.uid)).key;
    const names = to.map((u) => nameOf(this.session.members[u])).join(", ");
    const msg = {
      from: this.fb.uid,
      fromName: nameOf(me),
      to: Object.fromEntries(to.map((u) => [u, true])),
      toNames: names.slice(0, 200),
      text: t,
      ts: this.fb.TS(),
    };
    const upd = {};
    const base = this.session.path + "/inbox/";
    for (const u of to) upd[base + u + "/" + id] = msg;
    upd[base + this.fb.uid + "/" + id] = { ...msg, read: true };
    return this.fb.db.update(this.fb.ref(""), upd);
  }

  markRead(ids) {
    const upd = {};
    for (const id of ids) {
      const m = this.inbox.get(id);
      if (m && !m.read) upd[id + "/read"] = true;
    }
    if (!Object.keys(upd).length) return Promise.resolve();
    return this.fb.db.update(this.session.ref("inbox/" + this.fb.uid), upd);
  }

  unread() {
    return [...this.inbox.values()].filter((m) => !m.read);
  }

  unreadFrom(uid) {
    return this.unread().filter((m) => m.from === uid).length;
  }

  // Rozmowy: druga strona (dla gracza zawsze GM; dla GM każdy gracz osobno, wiadomość do kilku
  // osób pokazuje się w rozmowie z każdym z nich).
  thread(withUid) {
    return [...this.inbox.values()]
      .filter((m) => (m.out ? !!m.to[withUid] : m.from === withUid))
      .sort((a, b) => a.ts - b.ts);
  }

  close() {
    this.unsubs.forEach((u) => u());
  }
}

export function nameOf(m) {
  if (!m) return "Ktoś";
  return m.noChar || !m.char ? m.player || "Ktoś" : m.char + " (" + m.player + ")";
}

function clean(v) {
  if (!v || typeof v !== "object") return null;
  const text = String(v.text || "").slice(0, MAX_TEXT);
  if (!text) return null;
  return {
    uid: String(v.uid || v.from || ""),
    name: String(v.name || v.fromName || "Ktoś").slice(0, 60),
    char: String(v.char || "").slice(0, 40),
    text,
    ts: Number(v.ts) || Date.now(),
  };
}
