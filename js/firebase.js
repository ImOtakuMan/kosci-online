// Jedno miejsce startu Firebase: aplikacja, anonimowe logowanie i baza.
// Gracze się nie logują: każda przeglądarka dostaje stały, niewidoczny identyfikator (uid),
// dzięki któremu reguły bazy wiedzą, kto jest GM, a powrót po odświeżeniu zachowuje postać i rolę.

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
    const user = await new Promise((resolve, reject) => {
      const stop = authMod.onAuthStateChanged(auth, (u) => {
        if (u) { stop(); resolve(u); }
      });
      if (!auth.currentUser) authMod.signInAnonymously(auth).catch(reject);
    });
    const base = db.getDatabase(app);
    let offset = 0;
    db.onValue(db.ref(base, ".info/serverTimeOffset"), (s) => (offset = s.val() || 0));
    return {
      uid: user.uid,
      db,
      base,
      ref: (path) => (path ? db.ref(base, path) : db.ref(base)),
      serverNow: () => Date.now() + offset,
      TS: db.serverTimestamp,
    };
  })();
  return ready;
}
