// Jedno miejsce startu Firebase: aplikacja, logowanie i baza.
// Gracze mają konta (nick i hasło). Identyfikator konta (uid) mówi regułom bazy,
// kto jest GM, czyja jest postać i kto może czytać ukryte wyniki.

import { firebaseConfig } from "./firebase-config.js";

const FB = "https://www.gstatic.com/firebasejs/11.0.2/";

let ready = null;

export function initFirebase() {
  if (ready) return ready;
  ready = (async () => {
    const [{ initializeApp }, authMod, db] = await Promise.all([
      import(FB + "firebase-app.js"),
      import(FB + "firebase-auth.js"),
      import(FB + "firebase-database.js"),
    ]);
    const app = initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    // czekamy, aż Firebase odczyta zapamiętane logowanie (albo stwierdzi, że go nie ma)
    await new Promise((resolve) => {
      const stop = authMod.onAuthStateChanged(auth, () => { stop(); resolve(); });
    });
    const base = db.getDatabase(app);
    let offset = 0;
    db.onValue(db.ref(base, ".info/serverTimeOffset"), (s) => (offset = s.val() || 0));
    return {
      get uid() { return auth.currentUser ? auth.currentUser.uid : null; },
      get user() { return auth.currentUser; },
      auth,
      authMod,
      db,
      base,
      ref: (path) => (path ? db.ref(base, path) : db.ref(base)),
      serverNow: () => Date.now() + offset,
      TS: db.serverTimestamp,
    };
  })();
  return ready;
}
