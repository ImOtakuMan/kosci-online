// Lobby i sesja: członkowie, gotowość, obecność online, rola GM, start i koniec sesji.
// Źródłem prawdy jest baza: reguły (database.rules.json) pilnują, kto może co zmienić,
// a ten moduł tylko odzwierciedla stan i wysyła prośby o zmiany.

const CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
export const RECONNECT_MS = 60000; // tyle po rozłączeniu gracz jest „łączy się ponownie”
export const GM_CLAIM_MS = 120000; // po tylu ms nieobecności GM inni mogą przejąć rolę

export function normalizeCode(code) {
  return String(code || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
}

export function randomCode() {
  const buf = new Uint32Array(5);
  crypto.getRandomValues(buf);
  return [...buf].map((n) => CODE_CHARS[n % CODE_CHARS.length]).join("");
}

export class Session extends EventTarget {
  constructor(fb, code) {
    super();
    this.fb = fb;
    this.code = normalizeCode(code);
    this.uid = fb.uid;
    this.meta = null;
    this.members = {};
    this.presence = {};
    this.kicked = {};
    this.requests = {};
    this.locks = {}; // { all: true, u: { uid: true } } — blokady rzutów od GM
    this.star = null; // aktywny znak gwiezdny { n, ts, how }
    this.ambient = null; // nastroje dźwiękowe { a: { id, vol }, b: { id, vol } }
    this.map = null; // mapa pokazana graczom (model.playerView)
    this.connected = false;
    this.loaded = { meta: false, members: false };
    this.unsubs = [];
    this.path = "lobbies/" + this.code;
  }

  get isGM() { return !!this.meta && this.meta.gm === this.uid; }
  get me() { return this.members[this.uid] || null; }
  get state() { return (this.meta && this.meta.state) || "lobby"; }

  ref(p) { return this.fb.ref(this.path + (p ? "/" + p : "")); }

  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  // Wchodzi do kampanii: zakłada ją, gdy nie istnieje (wtedy ja jestem GM), i zapisuje moją postać.
  // profile: { player, char, race, portrait, skin, charId, noChar }; sheet: kopia karty do kampanii
  // (undefined = nie ruszaj karty); create: { name, system } przy zakładaniu nowej kampanii.
  async join(profile, { sheet = undefined, create = null } = {}) {
    const { db } = this.fb;
    const metaSnap = await db.get(this.ref("meta"));
    const kickedSnap = await db.get(this.ref("kicked/" + this.uid));
    if (kickedSnap.exists()) throw new Error("GM usunął Cię z tego lobby.");
    const memberSnap = await db.get(this.ref("members/" + this.uid));
    const existing = memberSnap.val();
    const member = {
      player: profile.player,
      char: profile.char || "",
      race: profile.race,
      portrait: profile.portrait,
      skin: profile.skin || "classic",
      ready: existing ? !!existing.ready : false,
      joinedAt: existing && existing.joinedAt ? existing.joinedAt : this.fb.TS(),
    };
    if (profile.charId) member.charId = String(profile.charId);
    if (profile.noChar) member.noChar = true;
    if (!metaSnap.exists()) {
      const c = create || {};
      await db.update(this.fb.ref(""), {
        [this.path + "/meta"]: { gm: this.uid, state: "lobby", createdAt: this.fb.TS(), name: String(c.name || "Kampania").slice(0, 48), table: "felt", system: c.system || "wfrp4" },
        [this.path + "/members/" + this.uid]: member,
      });
    } else {
      await db.set(this.ref("members/" + this.uid), member);
    }
    if (sheet !== undefined) await db.set(this.ref("sheets/" + this.uid), sheet);
    this.subscribe();
    // czekamy na pierwszy stan lobby i własną kartę, żeby widok miał z czego się zbudować
    await new Promise((resolve) => {
      const check = () => {
        if (this.loaded.meta && this.loaded.members && this.me) {
          this.removeEventListener("change", check);
          resolve();
        }
      };
      this.addEventListener("change", check);
      check();
    });
    return this;
  }

  // Czy jestem już w tym lobby (np. po odświeżeniu strony)?
  async existingMember() {
    const snap = await this.fb.db.get(this.ref("members/" + this.uid));
    return snap.val();
  }

  subscribe() {
    const { db } = this.fb;
    const on = (p, fn) => this.unsubs.push(db.onValue(this.ref(p), fn, (e) => this.emit("error", e)));
    on("meta", (s) => {
      const prev = this.meta;
      this.meta = s.val();
      if (!prev || !this.meta || prev.gm !== this.meta.gm) this.watchShow();
      this.loaded.meta = true;
      if (prev && this.meta && prev.state !== this.meta.state) this.emit("statechange", this.meta.state);
      if (prev && this.meta && prev.gm !== this.meta.gm) this.emit("gmchange", this.meta.gm);
      this.maybeClaimAbandonedGM();
      this.emit("change");
    });
    on("members", (s) => {
      const hadMe = !!this.members[this.uid];
      this.members = s.val() || {};
      this.loaded.members = true;
      if (hadMe && !this.members[this.uid]) this.emit("removed");
      this.maybeClaimAbandonedGM();
      this.emit("change");
    });
    on("presence", (s) => { this.presence = s.val() || {}; this.emit("change"); });
    on("locks", (s) => { this.locks = s.val() || {}; this.emit("change"); });
    on("astro/cur", (s) => { this.star = s.val(); this.emit("star", this.star); });
    on("ambient", (s) => { this.ambient = s.val(); this.emit("ambient", this.ambient); });
    // Wskazania innych osób na mapie (własne okno mapy rysuje od razu); stare z bazy pomijamy.
    const onPing = (s) => {
      const p = s.val();
      if (p && s.key !== this.uid && this.fb.serverNow() - p.ts < 5000) this.emit("ping", { uid: s.key, m: String(p.m), x: Number(p.x), y: Number(p.y) });
    };
    this.unsubs.push(db.onChildAdded(this.ref("pings"), onPing, () => {}), db.onChildChanged(this.ref("pings"), onPing, () => {}));
    this.unsubs.push(db.onValue(this.ref("map"), (s) => { this.map = s.val(); this.emit("map", this.map); }, () => {}));
    on("sfx", (s) => { if (s.val()) this.emit("sfx", s.val()); });
    on("kicked/" + this.uid, (s) => { if (s.exists()) this.emit("kicked"); });
    const rq = db.query(this.ref("requests"), db.orderByChild("ts"), db.limitToLast(30));
    this.unsubs.push(db.onValue(rq, (s) => { this.requests = s.val() || {}; this.emit("requests"); }, () => {}));

    const meRef = this.ref("presence/" + this.uid);
    this.unsubs.push(db.onValue(this.fb.ref(".info/connected"), (s) => {
      this.connected = s.val() === true;
      if (this.connected) {
        db.onDisconnect(meRef).set({ online: false, at: this.fb.TS() });
        db.set(meRef, { online: true, at: this.fb.TS() });
      }
      this.emit("change");
    }));
    // statusy „łączy się ponownie” / „offline” zależą od czasu, więc odświeżamy co kilka sekund
    this.ticker = setInterval(() => this.emit("change"), 5000);
  }

  sendPing(m, x, y) {
    const r = (n) => Math.round(n * 100) / 100;
    return this.fb.db.set(this.ref("pings/" + this.uid), { m, x: r(x), y: r(y), ts: this.fb.TS() });
  }

  // Obrazki pokazane graczom: Mistrz Gry widzi wszystkie, gracz wspólny („all”) i swój.
  watchShow() {
    (this.showOffs || []).forEach((f) => f());
    this.show = {};
    const listen = (p, set) => this.fb.db.onValue(this.ref(p), (s) => { set(s.val()); this.emit("show"); }, () => {});
    this.showOffs = this.isGM ? [listen("show", (v) => { this.show = v || {}; })]
      : ["all", this.uid].map((k) => listen("show/" + k, (v) => { this.show = { ...this.show, [k]: v }; }));
  }
  // uids puste: obrazek dla wszystkich (zastępuje też te pokazane pojedynczym graczom).
  showPicture({ id, img, name }, uids = []) {
    const rec = { id, img, name: name || null, ts: this.fb.TS() };
    return uids.length ? this.fb.db.update(this.ref("show"), Object.fromEntries(uids.map((u) => [u, rec]))) : this.fb.db.set(this.ref("show"), { all: rec });
  }
  hidePicture(to) { return this.fb.db.remove(this.ref("show/" + to)); }

  // Status połączenia gracza: online, reconnecting albo offline.
  statusOf(uid) {
    if (uid === this.uid) return this.connected ? "online" : "reconnecting";
    const p = this.presence[uid];
    if (!p) return "offline";
    if (p.online) return "online";
    return this.fb.serverNow() - (p.at || 0) < RECONNECT_MS ? "reconnecting" : "offline";
  }

  gmAbsentFor() {
    if (!this.meta || !this.meta.gm || this.isGM) return 0;
    if (!this.members[this.meta.gm]) return Infinity;
    const p = this.presence[this.meta.gm];
    if (!p || p.online) return 0;
    return this.fb.serverNow() - (p.at || 0);
  }

  canClaimGM() {
    return !!this.me && this.gmAbsentFor() > GM_CLAIM_MS;
  }

  // GM opuścił lobby na dobre (nie jest już członkiem): rolę bierze pierwszy, kto to zauważy.
  maybeClaimAbandonedGM() {
    if (!this.loaded.meta || !this.loaded.members || !this.meta || !this.me) return;
    if (this.meta.gm && !this.members[this.meta.gm] && !this.claiming) {
      this.claiming = true;
      this.fb.db.set(this.ref("meta/gm"), this.uid).catch(() => {}).finally(() => (this.claiming = false));
    }
  }

  // Czy ten gracz może teraz rzucać? null = tak, "all" = stół zablokowany, "me" = zablokowany gracz.
  // Mistrz Gry rzuca zawsze. Reguły bazy pilnują tego samego.
  rollBlocked(uid = this.uid) {
    if (uid === this.meta?.gm) return null;
    if (this.locks.u && this.locks.u[uid]) return "me";
    if (this.locks.all) return "all";
    return null;
  }
  setLockAll(on) { return this.fb.db.set(this.ref("locks/all"), on ? true : null); }
  setLockUser(uid, on) { return this.fb.db.set(this.ref("locks/u/" + uid), on ? true : null); }

  // Znak gwiezdny nad światem: aktywny + wpis w historii. how: "los" | "wybor".
  setStar(n, how) {
    const id = this.fb.db.push(this.ref("astro/hist")).key;
    const rec = { n, how, ts: this.fb.TS() };
    return this.fb.db.update(this.ref("astro"), { cur: rec, ["hist/" + id]: rec });
  }
  clearStar() { return this.fb.db.set(this.ref("astro/cur"), null); }

  // Efekt jednorazowy (tylko GM): każdy zapis z nowym czasem gra raz u wszystkich.
  playSfx(id) { return this.fb.db.set(this.ref("sfx"), { id: String(id), ts: this.fb.TS() }); }

  // Nastroje dźwiękowe (tylko GM): { a: { id, vol }, b: { id, vol } }; pusty obiekt = cisza.
  setAmbient(state) {
    const clean = {};
    for (const k of ["a", "b", "m"]) { // m: muzyka
      const s = state && state[k];
      if (s && s.id) clean[k] = { id: String(s.id), vol: Math.round(Math.max(0, Math.min(1, Number(s.vol) || 0)) * 100) / 100 };
    }
    return this.fb.db.set(this.ref("ambient"), Object.keys(clean).length ? clean : null);
  }

  claimGM() { return this.fb.db.set(this.ref("meta/gm"), this.uid); }

  transferGM(uid) { return this.fb.db.set(this.ref("meta/gm"), uid); }

  updateMe(patch) {
    if (!this.me) return Promise.resolve();
    return this.fb.db.update(this.ref("members/" + this.uid), patch);
  }

  setReady(ready) { return this.updateMe({ ready: !!ready }); }

  startSession() {
    return this.fb.db.update(this.ref("meta"), { state: "session", startedAt: this.fb.TS() });
  }

  // Koniec sesji: wszyscy wracają do lobby, gotowość się zeruje, historia zostaje.
  async endSession() {
    const upd = { [this.path + "/meta/state"]: "lobby", [this.path + "/meta/endedAt"]: this.fb.TS() };
    for (const uid of Object.keys(this.members)) upd[this.path + "/members/" + uid + "/ready"] = false;
    return this.fb.db.update(this.fb.ref(""), upd);
  }

  kick(uid) {
    return this.fb.db.update(this.fb.ref(""), {
      [this.path + "/kicked/" + uid]: true,
      [this.path + "/members/" + uid]: null,
    });
  }

  // Najlepszy następca GM: najpierw gracze online, potem najdłużej obecni.
  successor() {
    const order = { online: 0, reconnecting: 1, offline: 2 };
    return Object.entries(this.members)
      .filter(([uid]) => uid !== this.uid)
      .sort((a, b) => order[this.statusOf(a[0])] - order[this.statusOf(b[0])] || (a[1].joinedAt || 0) - (b[1].joinedAt || 0))
      .map(([uid]) => uid)[0];
  }

  setTable(id) { return this.fb.db.set(this.ref("meta/table"), id); }
  setName(name) { return this.fb.db.set(this.ref("meta/name"), String(name).slice(0, 48)); }

  // GM prosi gracza o test: data = { key, label, diff, dm, mod, mode, grp, opp, side }.
  requestTest(to, data) {
    return this.requestMany([[to, data]]);
  }

  // Kilka próśb naraz (test grupowy, przeciwstawny): items = [[uid, data], ...].
  requestMany(items) {
    const upd = {};
    for (const [to, data] of items) {
      const m = this.members[to] || {};
      const id = this.fb.db.push(this.ref("requests")).key;
      const doc = { ...data, to, toName: m.char || m.player || "", by: this.uid, ts: this.fb.TS() };
      for (const k of Object.keys(doc)) if (doc[k] === undefined || doc[k] === null || doc[k] === "") delete doc[k];
      upd[this.path + "/requests/" + id] = doc;
    }
    return this.fb.db.update(this.fb.ref(""), upd);
  }

  // Gracz wykonał zleconą próbę (albo GM ją odwołał).
  closeRequest(id, rollId) { return this.fb.db.update(this.ref("requests/" + id), { done: rollId || "cancel" }); }

  sheetPath(uid) { return this.path + "/sheets/" + uid; }

  // Odejście z kampanii na stałe (postać znika z drużyny). Zwykłe „Wyjdź” tylko się rozłącza.
  async leave() {
    const { db } = this.fb;
    if (this.isGM) {
      const next = this.successor();
      if (next) await this.transferGM(next).catch(() => {});
    }
    const meRef = this.ref("presence/" + this.uid);
    await db.onDisconnect(meRef).cancel().catch(() => {});
    await db.remove(meRef).catch(() => {});
    await db.remove(this.ref("sheets/" + this.uid)).catch(() => {});
    await db.remove(this.ref("members/" + this.uid)).catch(() => {});
    this.close();
  }

  close() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    (this.showOffs || []).forEach((u) => u());
    this.showOffs = [];
    clearInterval(this.ticker);
  }
}
