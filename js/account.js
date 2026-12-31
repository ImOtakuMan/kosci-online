// Konta graczy: nick i hasło. Firebase loguje adresem e-mail, więc z nicku robimy
// techniczny adres (nick@…), na który nic nie jest wysyłane. Nick w oryginalnej
// pisowni leży w users/{uid}/nick, a lista kampanii gracza w users/{uid}/campaigns.

const DOMAIN = "kosci-online.firebaseapp.com";
const PL = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };

export function nickSlug(nick) {
  return String(nick || "").trim().toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => PL[c])
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9._-]/g, "");
}

export function checkNick(nick) {
  const n = String(nick || "").trim();
  if (n.length < 3) return "Nick musi mieć co najmniej 3 znaki.";
  if (n.length > 20) return "Nick może mieć najwyżej 20 znaków.";
  if (!/^[\p{L}0-9 ._-]+$/u.test(n)) return "Nick może mieć litery, cyfry, spację, kropkę, myślnik i podkreślnik.";
  if (nickSlug(n).length < 3) return "Nick musi mieć co najmniej 3 litery lub cyfry.";
  return "";
}

const MESSAGES = {
  "auth/invalid-credential": "Zły nick albo hasło.",
  "auth/wrong-password": "Zły nick albo hasło.",
  "auth/user-not-found": "Nie ma konta o takim nicku.",
  "auth/email-already-in-use": "Ten nick jest już zajęty.",
  "auth/weak-password": "Hasło musi mieć co najmniej 6 znaków.",
  "auth/too-many-requests": "Za dużo prób. Odczekaj chwilę i spróbuj ponownie.",
  "auth/network-request-failed": "Brak połączenia z serwerem.",
};

export function authError(e) {
  return MESSAGES[e && e.code] || (e && e.message) || "Coś poszło nie tak.";
}

export class Account {
  constructor(fb) {
    this.fb = fb;
    this.profile = null; // { nick, skin }
  }

  get loggedIn() { return !!this.fb.user && !!this.profile; }
  get uid() { return this.fb.uid; }
  get nick() { return (this.profile && this.profile.nick) || ""; }
  get skin() { return (this.profile && this.profile.skin) || "classic"; }

  // Wczytuje profil zalogowanego konta. Zwraca false, gdy nikt nie jest zalogowany.
  async load() {
    const u = this.fb.user;
    if (!u) { this.profile = null; return false; }
    const snap = await this.fb.db.get(this.fb.ref("users/" + u.uid + "/profile"));
    this.profile = snap.val() || { nick: u.displayName || "Gracz", skin: "classic" };
    if (!snap.exists()) await this.fb.db.set(this.fb.ref("users/" + u.uid + "/profile"), this.profile).catch(() => {});
    return true;
  }

  async register(nick, password) {
    const err = checkNick(nick);
    if (err) throw new Error(err);
    const { auth, authMod, db } = this.fb;
    const cred = await authMod.createUserWithEmailAndPassword(auth, nickSlug(nick) + "@" + DOMAIN, password);
    await authMod.updateProfile(cred.user, { displayName: nick.trim() });
    this.profile = { nick: nick.trim(), skin: "classic", createdAt: this.fb.TS() };
    await db.set(this.fb.ref("users/" + cred.user.uid + "/profile"), this.profile);
    await this.load();
  }

  async login(nick, password) {
    const { auth, authMod } = this.fb;
    await authMod.signInWithEmailAndPassword(auth, nickSlug(nick) + "@" + DOMAIN, password);
    await this.load();
  }

  async logout() {
    await this.fb.authMod.signOut(this.fb.auth);
    this.profile = null;
  }

  // Firebase wymaga potwierdzenia obecnym hasłem.
  async changePassword(current, next) {
    const { auth, authMod } = this.fb, u = auth.currentUser;
    await authMod.reauthenticateWithCredential(u, authMod.EmailAuthProvider.credential(u.email, current));
    await authMod.updatePassword(u, next);
  }

  setSkin(id) {
    if (!this.profile) return Promise.resolve();
    this.profile.skin = id;
    return this.fb.db.set(this.fb.ref("users/" + this.uid + "/profile/skin"), id);
  }

  // Kampanie, w których gracz bierze udział (skrót do szybkiego powrotu).
  async campaigns() {
    const snap = await this.fb.db.get(this.fb.ref("users/" + this.uid + "/campaigns"));
    return Object.entries(snap.val() || {}).map(([code, c]) => ({ code, ...c })).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  }

  rememberCampaign(code, data) {
    return this.fb.db.update(this.fb.ref("users/" + this.uid + "/campaigns/" + code), { ...data, lastAt: this.fb.TS() }).catch(() => {});
  }

  forgetCampaign(code) {
    return this.fb.db.remove(this.fb.ref("users/" + this.uid + "/campaigns/" + code)).catch(() => {});
  }
}
