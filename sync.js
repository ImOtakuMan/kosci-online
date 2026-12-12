// Synchronizacja pokoju. Z konfiguracją Firebase: Realtime Database.
// Bez niej: tryb lokalny (karty tej samej przeglądarki, BroadcastChannel),
// przydatny do testów.

import { firebaseConfig } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/11.0.2/";
const HISTORY = 60;

// handlers: { onRoll(raw, id, fresh), onPeople(list), onStatus(text, ok) }
export async function connectRoom(room, me, handlers) {
  if (firebaseConfig && firebaseConfig.databaseURL) {
    try {
      return await connectFirebase(room, me, handlers);
    } catch (e) {
      console.error(e);
      handlers.onStatus("Brak połączenia z Firebase, tryb lokalny", false);
    }
  }
  return connectLocal(room, me, handlers);
}

async function connectFirebase(room, me, h) {
  const { initializeApp } = await import(FB + "firebase-app.js");
  const db = await import(FB + "firebase-database.js");
  const app = initializeApp(firebaseConfig);
  const base = db.getDatabase(app);
  const rollsRef = db.ref(base, "rooms/" + room + "/rolls");
  const peopleRef = db.ref(base, "rooms/" + room + "/people");
  const meRef = db.ref(base, "rooms/" + room + "/people/" + me.id);
  let offset = 0;
  db.onValue(db.ref(base, ".info/serverTimeOffset"), (s) => (offset = s.val() || 0));
  db.onValue(db.ref(base, ".info/connected"), (s) => {
    if (s.val() === true) {
      h.onStatus("Połączono", true);
      db.onDisconnect(meRef).remove();
      db.set(meRef, { name: me.name, color: me.color, ts: db.serverTimestamp() });
    } else {
      h.onStatus("Łączenie…", false);
    }
  });
  db.onChildAdded(db.query(rollsRef, db.orderByChild("ts"), db.limitToLast(HISTORY)), (snap) => {
    const v = snap.val();
    const ts = typeof v.ts === "number" ? v.ts : Date.now() + offset;
    h.onRoll(v, snap.key, Date.now() + offset - ts < 6000);
  });
  db.onValue(peopleRef, (snap) => {
    const list = [];
    snap.forEach((c) => { list.push({ id: c.key, ...c.val() }); });
    h.onPeople(list);
  });
  return {
    mode: "online",
    send(roll) {
      const r = db.push(rollsRef);
      return db.set(r, { ...roll, ts: db.serverTimestamp() });
    },
    updateMe(name, color) {
      me.name = name; me.color = color;
      return db.set(meRef, { name, color, ts: db.serverTimestamp() });
    },
  };
}

function connectLocal(room, me, h) {
  const key = "kosci.local." + room;
  const ch = new BroadcastChannel("kosci-" + room);
  const peers = new Map();
  const load = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
  const emitPeople = () => {
    const now = Date.now();
    for (const [id, p] of peers) if (now - p.seen > 7000) peers.delete(id);
    h.onPeople([{ id: me.id, name: me.name, color: me.color }, ...[...peers.values()]]);
  };
  const hello = () => ch.postMessage({ t: "here", id: me.id, name: me.name, color: me.color });
  ch.onmessage = (e) => {
    const m = e.data || {};
    if (m.t === "roll") h.onRoll(m.roll, m.id, true);
    if (m.t === "here" && m.id !== me.id) {
      const isNew = !peers.has(m.id);
      peers.set(m.id, { id: m.id, name: m.name, color: m.color, seen: Date.now() });
      if (isNew) hello();
      emitPeople();
    }
    if (m.t === "bye") { peers.delete(m.id); emitPeople(); }
  };
  addEventListener("pagehide", () => ch.postMessage({ t: "bye", id: me.id }));
  setInterval(() => { hello(); emitPeople(); }, 3000);
  setTimeout(() => {
    for (const r of load()) h.onRoll(r, r.id, false);
    hello();
    emitPeople();
    h.onStatus("Tryb lokalny (tylko karty tej przeglądarki)", false);
  }, 0);
  return {
    mode: "local",
    send(roll) {
      const id = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const full = { ...roll, ts: Date.now(), id };
      const list = load();
      list.push(full);
      localStorage.setItem(key, JSON.stringify(list.slice(-HISTORY)));
      ch.postMessage({ t: "roll", roll: full, id });
      h.onRoll(full, id, true);
      return Promise.resolve();
    },
    updateMe(name, color) { me.name = name; me.color = color; hello(); emitPeople(); return Promise.resolve(); },
  };
}
