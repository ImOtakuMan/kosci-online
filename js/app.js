// Sterownik aplikacji: wybiera widok (logowanie, start, wybór postaci, lobby kampanii, sesja)
// i łączy go z modułami logiki (account, characters, session, rolls) oraz wyglądu (table, ui/*).

import { initFirebase } from "./firebase.js";
import { Account, authError } from "./account.js";
import { Library, SheetStore, newCharacter } from "./characters.js";
import { Session, normalizeCode, randomCode, GM_CLAIM_MS } from "./session.js";
import { RollService } from "./rolls.js";
import { Table } from "./table.js";
import { TABLES, tableById, paintTable } from "./tables.js";
import { system } from "./systems/index.js";
import { isSoundOn, setSound, ensureAudio } from "./sound.js";
import { portraitURL } from "./portraits.js";
import { h, $, toast, confirmBox, popMenu } from "./ui/dom.js";
import { askCharacter, charTile } from "./ui/character.js";
import { playerCard, sortedMembers, setPlayerActions } from "./ui/players.js";
import { createTray } from "./ui/tray.js";
import { renderHistory, known, resultText, rollTitle, critClass, testResult, testName } from "./ui/history.js";
import { openSkinPanel } from "./ui/skin-panel.js";
import { openWindow, getWindow, closeAllWindows } from "./ui/window.js";
import { createSheet } from "./ui/sheet.js";
import { openTestDialog } from "./ui/test-dialog.js";
import { difficulty } from "./systems/wfrp4.js";

let fb = null;
let account = null;
let library = null;
let session = null;
let rolls = null;
let view = "";
let pendingCode = null;

// ---------- widoki ----------

function show(name) {
  view = name;
  for (const v of ["auth", "landing", "setup", "lobby", "session"]) $(v).hidden = v !== name;
  $("loading").hidden = true;
}

function setLoading(text) {
  $("loadingText").textContent = text;
  $("loading").hidden = false;
}

function setUrl(code) {
  const url = new URL(location.href);
  url.searchParams.delete("pokoj");
  if (code) url.searchParams.set("lobby", code);
  else url.searchParams.delete("lobby");
  history.replaceState(null, "", url);
}

function inviteLink() {
  return location.origin + location.pathname + "?lobby=" + session.code;
}

function fillCampaign() {
  document.querySelectorAll(".lobbyCode").forEach((el) => (el.textContent = session.code.toUpperCase()));
  const name = (session.meta && session.meta.name) || "Stół do kości";
  document.querySelectorAll(".campaignName").forEach((el) => (el.textContent = name));
}

// ---------- logowanie ----------

function showAuth(message) {
  const msg = $("authMsg");
  msg.textContent = message || "";
  msg.hidden = !message;
  show("auth");
  $("authNick").focus();
}

$("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const act = (e.submitter && e.submitter.dataset.act) || "login";
  const nick = $("authNick").value.trim();
  const pass = $("authPass").value;
  setLoading(act === "register" ? "Zakładam konto…" : "Loguję…");
  try {
    if (act === "register") await account.register(nick, pass);
    else await account.login(nick, pass);
    $("authPass").value = "";
    afterLogin();
  } catch (err) {
    console.error(err);
    showAuth(authError(err));
  }
});

$("logoutBtn").addEventListener("click", async () => {
  closeSession();
  await account.logout();
  showAuth();
});

function afterLogin() {
  if (pendingCode) {
    const c = pendingCode;
    pendingCode = null;
    enterLobby(c);
  } else showLanding();
}

// ---------- ekran startowy: kampanie i postacie ----------

async function showLanding(message) {
  setUrl(null);
  $("meNick").textContent = account.nick;
  const msg = $("landingMsg");
  msg.textContent = message || "";
  msg.hidden = !message;
  show("landing");
  renderCampaigns();
  renderLibrary();
}

async function renderCampaigns() {
  const box = $("campaignList");
  const list = await account.campaigns().catch(() => []);
  box.replaceChildren(...(list.length ? list.map((c) => h("div", { class: "campaign-row" },
    h("div", {}, h("strong", { text: c.name || c.code.toUpperCase() }), h("small", { class: "muted", text: " · kod " + c.code.toUpperCase() + (c.gm ? " · prowadzisz" : "") })),
    h("span", { class: "spacer" }),
    h("button", { type: "button", class: "btn small primary", onclick: () => enterLobby(c.code) }, "Wejdź"),
    h("button", { type: "button", class: "btn small ghost", title: "Usuń z listy (nie odchodzisz z kampanii)", onclick: async () => { await account.forgetCampaign(c.code); renderCampaigns(); } }, "✕")))
    : [h("p", { class: "muted", text: "Nie należysz jeszcze do żadnej kampanii. Utwórz własną albo dołącz kodem od Mistrza Gry." })]));
}

async function renderLibrary() {
  const box = $("charList");
  const list = await library.list().catch(() => []);
  box.replaceChildren(...(list.length ? list.map((c) => charTile(c, {
    onClick: () => openLibrarySheet(c.id),
    actions: [
      ["Karta", () => openLibrarySheet(c.id)],
      ["Wygląd", async () => {
        const v = await askCharacter({ title: "Wygląd postaci", name: c.name, portrait: c.portrait, submitLabel: "Zapisz" });
        if (v) { await library.store(c.id).setMeta(v); renderLibrary(); }
      }],
      ["Usuń", async () => {
        if (!(await confirmBox("Usunąć postać " + (c.name || "") + " z biblioteki? Kopie w kampaniach zostaną.", "Usuń"))) return;
        await library.remove(c.id);
        renderLibrary();
      }, "danger"],
    ],
  })) : [h("p", { class: "muted", text: "Brak postaci. Stwórz pierwszą." })]));
}

async function createLibraryCharacter() {
  const v = await askCharacter({ title: "Nowa postać", submitLabel: "Stwórz postać" });
  if (!v) return null;
  const id = await library.create(newCharacter(v));
  return { id, ...newCharacter(v) };
}

$("newCharBtn").addEventListener("click", async () => {
  const c = await createLibraryCharacter();
  if (c) { renderLibrary(); openLibrarySheet(c.id); }
});

$("createForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("campaignName").value.trim() || "Nowa kampania";
  let code = randomCode();
  for (let i = 0; i < 5; i++) {
    const snap = await fb.db.get(fb.ref("lobbies/" + code + "/meta"));
    if (!snap.exists()) break;
    code = randomCode();
  }
  $("campaignName").value = "";
  enterLobby(code, { create: { name } });
});

$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = normalizeCode($("joinCode").value);
  if (code.length < 3) {
    $("landingMsg").textContent = "Wpisz kod zaproszenia (co najmniej 3 znaki).";
    $("landingMsg").hidden = false;
    return;
  }
  enterLobby(code);
});

// ---------- wejście do kampanii ----------

async function enterLobby(rawCode, { create = null } = {}) {
  const code = normalizeCode(rawCode);
  if (!account.loggedIn) { pendingCode = code; showAuth("Zaloguj się, żeby dołączyć do kampanii " + code.toUpperCase() + "."); return; }
  closeSession();
  setLoading("Otwieram kampanię " + code.toUpperCase() + "…");
  session = new Session(fb, code);
  setUrl(code);
  try {
    const kicked = await fb.db.get(fb.ref("lobbies/" + code + "/kicked/" + fb.uid));
    if (kicked.exists()) throw new Error("Mistrz Gry usunął Cię z tej kampanii.");
    const existing = await session.existingMember();
    if (existing) {
      await session.join({ ...existing, player: account.nick, skin: account.skin });
      afterJoin();
      return;
    }
    const meta = await fb.db.get(fb.ref("lobbies/" + code + "/meta"));
    if (!meta.exists() && !create) throw new Error("Nie ma kampanii o kodzie " + code.toUpperCase() + ".");
    showSetup(create, meta.val());
  } catch (e) {
    console.error(e);
    session = null;
    showLanding(e.message || "Nie udało się wejść do kampanii.");
  }
}

async function showSetup(create, meta) {
  document.querySelectorAll(".lobbyCode").forEach((el) => (el.textContent = session.code.toUpperCase()));
  $("setupTitle").textContent = create ? "Nowa kampania: " + create.name : "Dołączasz do: " + ((meta && meta.name) || session.code.toUpperCase());
  $("setupInfo").textContent = create
    ? "Zakładasz kampanię, więc zostaniesz Mistrzem Gry. Możesz prowadzić bez postaci albo zagrać jedną z nich."
    : "Wybierz postać z biblioteki albo stwórz nową. Do kampanii trafi jej kopia, która będzie się rozwijać tylko tutaj.";
  $("setupNoChar").hidden = !create;
  const list = await library.list().catch(() => []);
  $("setupChars").replaceChildren(...(list.length
    ? list.map((c) => charTile(c, { onClick: () => joinWith(c, create) }))
    : [h("p", { class: "muted", text: "Nie masz jeszcze postaci. Kliknij „+ Nowa postać”." })]));
  $("setupNewChar").onclick = async () => {
    const c = await createLibraryCharacter();
    if (c) joinWith(c, create);
  };
  $("setupNoChar").onclick = () => joinWith(null, create);
  show("setup");
}

function campaignCopy(c) {
  return { name: c.name || "", race: c.race, portrait: c.portrait, system: c.system || "wfrp4", data: c.data || null, sourceId: c.id || "", updatedAt: fb.TS() };
}

async function joinWith(c, create) {
  setLoading("Siadam przy stole…");
  try {
    const profile = c
      ? { player: account.nick, char: c.name, race: c.race, portrait: c.portrait, skin: account.skin, charId: c.id }
      : { player: account.nick, char: "", race: "human", portrait: "human-m2", skin: account.skin, noChar: true };
    await session.join(profile, { sheet: c ? campaignCopy(c) : null, create });
    afterJoin();
  } catch (e) {
    console.error(e);
    toast("Nie udało się dołączyć: " + e.message, "err");
    show("setup");
  }
}

function afterJoin() {
  account.rememberCampaign(session.code, { name: (session.meta && session.meta.name) || "", gm: session.isGM });
  rolls = new RollService(fb, session);
  wireSession();
  rolls.start();
  fillCampaign();
  route();
}

function route() {
  if (!session || !session.me) return;
  if (session.state === "session") showSession();
  else showLobby();
}

function closeSession() {
  if (rolls) rolls.close();
  if (session) session.close();
  closeAllWindows();
  rolls = null;
  session = null;
  sessionBuilt = false;
  historyRolls.length = 0;
  seen.clear();
  if (table) table.clear();
}

function wireSession() {
  const s = session;
  let lastName = null;
  s.addEventListener("change", () => {
    if (s !== session) return;
    const name = s.meta && s.meta.name;
    if (name !== lastName) { lastName = name; fillCampaign(); account.rememberCampaign(s.code, { name: name || "", gm: s.isGM }); }
    refresh();
  });
  s.addEventListener("statechange", (e) => {
    if (s !== session) return;
    toast(e.detail === "session" ? "Mistrz Gry rozpoczął sesję!" : "Mistrz Gry zakończył sesję. Postacie zapisane, wracamy do lobby.");
    route();
  });
  s.addEventListener("gmchange", () => {
    if (s !== session) return;
    if (s.isGM) toast("Masz teraz rolę Mistrza Gry.");
    account.rememberCampaign(s.code, { gm: s.isGM });
    refreshSheetWindows();
    if (trayApi) trayApi.refresh();
    refresh();
  });
  s.addEventListener("requests", () => { if (s === session) renderRequests(); });
  s.addEventListener("kicked", () => {
    if (s !== session) return;
    account.forgetCampaign(s.code);
    closeSession();
    showLanding("Mistrz Gry usunął Cię z kampanii.");
  });
  s.addEventListener("removed", () => {
    if (s !== session) return;
    closeSession();
    showLanding("Nie jesteś już w tej kampanii.");
  });
  rolls.addEventListener("roll", (e) => onRoll(e.detail.roll, e.detail.fresh));
  rolls.addEventListener("reveal", (e) => onReveal(e.detail.roll));
}

function refresh() {
  if (!session || !session.me) return;
  document.querySelectorAll(".conn").forEach((el) => {
    el.textContent = session.connected ? "Połączono" : "Łączenie…";
    el.className = "conn " + (session.connected ? "ok" : "warn");
  });
  if (table && session.meta) table.setTheme(session.meta.table || "felt");
  if (view === "lobby") renderLobby();
  if (view === "session") renderSeats();
}

// ---------- lobby kampanii ----------

function showLobby() {
  show("lobby");
  renderLobby();
}

function gmNotice(el) {
  el.replaceChildren();
  const absent = session.gmAbsentFor();
  if (!absent || !session.meta || !session.members[session.meta.gm]) return false;
  const gm = session.members[session.meta.gm];
  const mins = Math.floor(absent / 60000);
  const p = h("div", { class: "notice" },
    h("span", { text: "Mistrz Gry (" + gm.player + ") jest offline" + (mins >= 1 ? " od " + mins + " min." : ".") + " Rola wraca do niego, gdy się połączy." }));
  if (session.canClaimGM()) {
    p.append(h("button", { type: "button", class: "btn small", onclick: () => session.claimGM().then(() => toast("Masz teraz rolę Mistrza Gry.")).catch(() => toast("Nie udało się przejąć roli.", "err")) }, "Przejmij rolę GM"));
  } else {
    p.append(h("small", { text: " Po " + GM_CLAIM_MS / 60000 + " min nieobecności możesz ją przejąć." }));
  }
  el.append(p);
  return true;
}

let lobbyMeKey = "";
function renderLobby() {
  const list = $("lobbyPlayers");
  list.replaceChildren(...sortedMembers(session).map(([uid, m]) => playerCard(session, uid, m, "lobby")));
  gmNotice($("gmNotice"));

  const actions = $("lobbyActions");
  actions.replaceChildren();
  const others = Object.entries(session.members).filter(([uid]) => uid !== session.meta?.gm);
  const ready = others.filter(([, m]) => m.ready).length;
  if (session.isGM) {
    actions.append(
      h("p", { class: "muted", text: others.length ? "Gotowych: " + ready + " z " + others.length : "Wyślij znajomym kod albo zaproszenie." }),
      h("button", { type: "button", class: "btn primary big", onclick: () => session.startSession().catch((e) => toast(e.message, "err")) }, "Rozpocznij sesję"));
  } else {
    const me = session.me;
    actions.append(
      h("button", { type: "button", class: "btn big " + (me.ready ? "ready-on" : "primary"), onclick: () => session.setReady(!me.ready) }, me.ready ? "Gotów ✓ (kliknij, by cofnąć)" : "Jestem gotów"),
      h("p", { class: "muted", text: "Sesję rozpoczyna Mistrz Gry." }));
  }

  // panel „moja postać” przebudowujemy tylko, gdy coś się w nim zmieniło
  const me = session.me;
  const key = [me.char, me.portrait, me.noChar, session.isGM, session.meta && session.meta.table, session.meta && session.meta.name].join("|");
  if (key === lobbyMeKey) return;
  lobbyMeKey = key;
  const meBox = $("lobbyMe");
  meBox.replaceChildren(
    me.noChar
      ? h("p", { class: "muted", text: "Prowadzisz bez postaci." })
      : charTile({ name: me.char, race: me.race, portrait: me.portrait }, { onClick: () => openSheetWindow(session.uid) }),
    h("div", { class: "row wrap" },
      !me.noChar ? h("button", { type: "button", class: "btn", onclick: () => openSheetWindow(session.uid) }, "Karta postaci") : null,
      h("button", { type: "button", class: "btn", onclick: changeCampaignCharacter }, me.noChar ? "Wybierz postać" : "Zmień postać"),
      !me.noChar ? h("button", { type: "button", class: "btn", onclick: saveCopyToLibrary }, "Zapisz kopię w bibliotece") : null,
      h("button", { type: "button", class: "btn", onclick: openSkins }, "Moje kości"),
      h("button", { type: "button", class: "btn danger", onclick: leaveCampaign }, "Odejdź z kampanii")));

  const gmBox = $("lobbyGM");
  gmBox.replaceChildren();
  if (session.isGM) {
    const nameIn = h("input", { maxlength: "48", value: (session.meta && session.meta.name) || "" });
    gmBox.append(
      h("h3", { class: "sub-h", text: "Ustawienia Mistrza Gry" }),
      h("form", { class: "join-form", onsubmit: (e) => { e.preventDefault(); session.setName(nameIn.value.trim() || "Kampania").then(() => toast("Zapisano nazwę kampanii.")); } },
        nameIn, h("button", { type: "submit", class: "btn" }, "Zmień nazwę")),
      h("div", { class: "field-label", text: "Wygląd stołu" }),
      tablePicker());
  }
}

async function changeCampaignCharacter() {
  const list = await library.list().catch(() => []);
  const dlg = h("dialog", { class: "parchment-dialog char-dialog" });
  const pick = async (c) => {
    dlg.close();
    if (!session.me.noChar && !(await confirmBox("Zastąpić obecną postać w tej kampanii? Jej postępy w kampanii przepadną (biblioteka się nie zmieni).", "Zastąp"))) return;
    await session.updateMe({ char: c.name, race: c.race, portrait: c.portrait, charId: c.id, noChar: null });
    await fb.db.set(fb.ref(session.sheetPath(session.uid)), campaignCopy(c));
    toast("Postać zmieniona.");
  };
  dlg.append(h("h2", { text: "Wybierz postać" }),
    h("div", { class: "char-list pick" }, ...list.map((c) => charTile(c, { onClick: () => pick(c) }))),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: async () => { dlg.close(); const c = await createLibraryCharacter(); if (c) pick(c); } }, "+ Nowa postać"),
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj")));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

async function saveCopyToLibrary() {
  const snap = await fb.db.get(fb.ref(session.sheetPath(session.uid)));
  const c = snap.val();
  if (!c) return;
  await library.create({ name: c.name + " (" + ((session.meta && session.meta.name) || "kampania") + ")", race: c.race, portrait: c.portrait, system: c.system, data: c.data || null });
  toast("Zapisano kopię postaci w bibliotece.");
}

async function leaveCampaign() {
  const gmNote = session.isGM ? " Rola Mistrza Gry przejdzie na innego gracza." : "";
  if (!(await confirmBox("Odejść z kampanii na stałe? Twoja postać zniknie z drużyny." + gmNote, "Odejdź"))) return;
  const s = session;
  account.forgetCampaign(s.code);
  closeSession();
  await s.leave().catch(() => {});
  showLanding();
}

function tablePreview(t) {
  const c = h("canvas", { width: "200", height: "110", class: "table-mini" });
  paintTable(c.getContext("2d"), 200, 110, t, 0.5);
  return c;
}

function tablePicker(onPick) {
  const cur = (session.meta && session.meta.table) || "felt";
  return h("div", { class: "table-picker" }, ...TABLES.map((t) => h("button", {
    type: "button", class: "table-opt" + (t.id === cur ? " on" : ""), title: t.desc,
    onclick: () => session.setTable(t.id).then(() => { toast("Stół: " + t.name); if (onPick) onPick(); }).catch((e) => toast(e.message, "err")),
  }, tablePreview(t), h("span", { text: t.name }))));
}

// ---------- karty postaci w oknach ----------

const sheetViews = new Map(); // uid → { sheet, win, unsub }

function canSeeSheet(uid) {
  return uid === session.uid || session.isGM;
}

function openSheetWindow(uid) {
  if (!session || !canSeeSheet(uid)) return;
  const m = session.members[uid];
  if (!m || m.noChar) return;
  const id = "sheet-" + uid;
  if (getWindow(id)) { getWindow(id).restore(); return; }
  const store = new SheetStore(fb, session.sheetPath(uid), {
    onName: (name) => { if (uid === session.uid) session.updateMe({ char: name }); },
  });
  const holder = h("div", { class: "sheet-holder" }, h("p", { class: "muted", text: "Wczytuję kartę…" }));
  const win = openWindow({
    id,
    title: "Karta: " + (m.char || m.player),
    body: holder,
    width: 900,
    height: 700,
    onClose: () => { const v = sheetViews.get(uid); if (v && v.unsub) v.unsub(); sheetViews.delete(uid); },
  });
  const v = { sheet: null, win, unsub: null, uid };
  sheetViews.set(uid, v);
  v.unsub = store.subscribe((rec) => {
    if (!rec) { holder.replaceChildren(h("p", { class: "muted", text: "Ta postać nie ma jeszcze karty w kampanii." })); return; }
    if (!v.sheet) {
      v.sheet = createSheet({
        record: rec,
        editable: true,
        portraitURL,
        onField: (p, val) => store.field(p, val).catch((e) => toast("Nie zapisano: " + e.message, "err")),
        onList: (n, arr) => store.list(n, arr).catch((e) => toast("Nie zapisano: " + e.message, "err")),
        onTest: (t) => onSheetTest(uid, t),
        testHint: uid === session.uid ? "Kliknij, by wykonać test" : "Kliknij, by zlecić test graczowi",
      });
      holder.replaceChildren(v.sheet.el);
    } else v.sheet.update(rec);
    win.setTitle("Karta: " + (rec.name || m.player) + (uid === session.uid ? "" : " (" + m.player + ")"));
  }, () => holder.replaceChildren(h("p", { class: "error", text: "Brak dostępu do tej karty." })));
}

function refreshSheetWindows() {
  for (const [uid, v] of sheetViews) if (!canSeeSheet(uid)) v.win.close();
}

async function openLibrarySheet(id) {
  const c = await library.get(id);
  if (!c) return;
  const store = library.store(id);
  const holder = h("div", { class: "sheet-holder" });
  let sheet = null;
  let unsub = null;
  const win = openWindow({ id: "lib-" + id, title: "Postać: " + c.name, body: holder, width: 900, height: 700, onClose: () => { if (unsub) unsub(); if (view === "landing") renderLibrary(); } });
  unsub = store.subscribe((rec) => {
    if (!rec) { win.close(); return; }
    if (!sheet) {
      sheet = createSheet({
        record: rec, editable: true, portraitURL,
        onField: (p, val) => store.field(p, val),
        onList: (n, arr) => store.list(n, arr),
        onTest: null,
      });
      holder.replaceChildren(h("p", { class: "muted lib-note", text: "To postać z biblioteki. Testy wykonuje się z karty w kampanii." }), sheet.el);
    } else sheet.update(rec);
    win.setTitle("Postać: " + (rec.name || "Bezimienny"));
  });
}

// Kliknięcie cechy/umiejętności: własna karta → test, cudza (GM) → zlecenie testu.
function onSheetTest(uid, t) {
  if (!session) return;
  if (uid !== session.uid) {
    if (!session.isGM) return;
    const m = session.members[uid] || {};
    openTestDialog({
      test: t, who: m.char || m.player, kind: "request", isGM: true,
      onSubmit: ({ diff, mod, hidden }) => session.requestTest(uid, { key: t.key, label: t.label, diff, mod, hidden })
        .then(() => toast("Zlecono test: " + t.label + " (" + (m.char || m.player) + ")"))
        .catch((e) => toast(e.message, "err")),
    });
    return;
  }
  if (view !== "session") { toast("Testy wykonuje się przy stole, po rozpoczęciu sesji."); return; }
  openTestDialog({
    test: t, kind: "roll", isGM: session.isGM,
    onSubmit: (o) => doTest(t, o),
  });
}

async function doTest(t, { diff, mod, target, hidden }, reqId = "") {
  ensureAudio();
  const mode = hidden ? (session.isGM ? "private" : "hidden") : "public";
  try {
    const id = await rolls.send("1k100", mode, { test: { label: t.label, key: t.key, base: t.value, diff, mod, target, req: reqId } });
    if (reqId) await session.closeRequest(reqId, id);
  } catch (e) {
    toast("Nie udało się rzucić: " + e.message, "err");
  }
}

// ---------- prośby GM o testy ----------

function renderRequests() {
  const box = $("requests");
  if (!session) return;
  const open = Object.entries(session.requests || {}).filter(([, r]) => r && !r.done);
  const mine = open.filter(([, r]) => r.to === session.uid);
  const gmOpen = session.isGM ? open.filter(([, r]) => r.by === session.uid && r.to !== session.uid) : [];
  const desc = (r) => r.label + " · " + difficulty(r.diff)[1] + (r.mod ? " " + (r.mod > 0 ? "+" : "−") + Math.abs(r.mod) : "") + (r.hidden ? " · ukryty" : "");
  box.replaceChildren(
    ...mine.map(([id, r]) => h("div", { class: "request mine" },
      h("span", {}, "Mistrz Gry prosi o test: ", h("b", { text: desc(r) })),
      h("button", { type: "button", class: "btn small primary", onclick: () => performRequest(id, r) }, "Rzuć"))),
    ...gmOpen.map(([id, r]) => h("div", { class: "request" },
      h("span", {}, "Czekam na test: ", h("b", { text: r.toName || "gracz" }), " — " + desc(r)),
      h("button", { type: "button", class: "btn small ghost", onclick: () => session.closeRequest(id, "") }, "Odwołaj"))));
  box.hidden = !box.children.length;
}

async function performRequest(id, r) {
  const snap = await fb.db.get(fb.ref(session.sheetPath(session.uid)));
  const rec = snap.val();
  const sys = system(rec && rec.system);
  const t = rec && sys.testable(sys.normalize(rec.data), r.key);
  if (!t) { toast("Na Twojej karcie nie ma tej cechy ani umiejętności.", "err"); return; }
  openTestDialog({
    test: t, kind: "roll", isGM: session.isGM,
    fixed: { diff: r.diff, mod: r.mod || 0, hidden: !!r.hidden },
    onSubmit: (o) => doTest(t, o, id),
  });
}

// ---------- sesja przy stole ----------

let table = null;
let trayApi = null;
let sessionBuilt = false;
let rollingUid = null;
let rollingTimer = 0;
const historyRolls = [];
const seen = new Set();

function showSession() {
  show("session");
  if (!table) {
    table = new Table($("table"), {
      onStart: (roll) => { rollingUid = roll.uid; clearTimeout(rollingTimer); renderSeats(); $("banner").hidden = true; },
      onSettle: (roll) => {
        showBanner(roll);
        highlightFor(roll);
        rollingTimer = setTimeout(() => { rollingUid = null; renderSeats(); }, 1200);
      },
      tag: (roll) => (testName(roll) ? testName(roll) + ": " : rollTitle(roll) + ": ") + resultText(roll),
    });
  }
  if (session.meta) table.setTheme(session.meta.table || "felt");
  if (!sessionBuilt) {
    sessionBuilt = true;
    trayApi = createTray($("tray"), {
      skin: () => (session.me && session.me.skin) || "classic",
      isGM: () => session.isGM,
      onRoll: (expr, mode, extra) => {
        ensureAudio();
        return rolls.send(expr, mode, extra);
      },
    });
    renderHistoryNow();
  }
  renderSeats();
  renderRequests();
  table.resize();
}

function renderSeats() {
  if (view !== "session") return;
  $("seats").replaceChildren(...sortedMembers(session).map(([uid, m]) => playerCard(session, uid, m, "table", rollingUid)));
  $("endBtn").hidden = !session.isGM;
  $("tableBtn").hidden = !session.isGM;
  $("sheetBtn").hidden = !!(session.me && session.me.noChar) && !session.isGM;
  const notice = $("gmNoticeTable");
  notice.hidden = !gmNotice(notice);
  if (trayApi) trayApi.refresh();
}

function showBanner(roll) {
  const b = $("banner");
  b.replaceChildren();
  b.className = "banner " + critClass(roll) + " " + roll.mode;
  const isKnown = known(roll);
  b.append(
    h("span", { class: "who", text: rollTitle(roll) }),
    h("span", { class: "what", text: testName(roll) ? testName(roll) + (roll.skill ? " (" + roll.skill + ")" : "") : roll.expr }),
    h("span", { class: "total", text: isKnown ? resultText(roll) : "?" }));
  if (roll.mode === "hidden" && !isKnown) b.append(h("span", { class: "note", text: "wynik zna tylko Mistrz Gry" }));
  if (roll.mode === "private") b.append(h("span", { class: "note", text: "rzut prywatny" }));
  if (roll.mode === "hidden" && isKnown) b.append(h("span", { class: "note", text: "ukryty przed graczami" }));
  b.hidden = false;
  b.style.animation = "none";
  void b.offsetWidth;
  b.style.animation = "";
}

// Po rzucie: podświetl testowaną cechę na otwartej karcie (u rzucającego i u GM).
// Zwykły k100 bez testu: pokaż na własnej karcie, przy których cechach byłby sukcesem.
function highlightFor(roll) {
  if (!known(roll)) return;
  const v = sheetViews.get(roll.uid);
  if (!v || !v.sheet) return;
  const t = testResult(roll);
  if (t && roll.test && roll.test.key) v.sheet.highlight(roll.test.key, t.outcome);
  else if (!roll.skill && roll.uid === session.uid && roll.dice.length === 1 && roll.dice[0].s === 100) v.sheet.hint(roll.dice[0].v);
}

let staleTimer = 0;
let pendingStale = null;
let newestId = null;

function onRoll(roll, fresh) {
  if (seen.has(roll.id)) return;
  seen.add(roll.id);
  historyRolls.push(roll);
  historyRolls.sort((a, b) => a.ts - b.ts);
  while (historyRolls.length > 120) historyRolls.shift();
  newestId = fresh ? roll.id : null;
  renderHistoryNow();
  if (!table) return;
  if (fresh) {
    pendingStale = null;
    table.play(roll, true);
  } else {
    pendingStale = roll;
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      if (pendingStale && table && !table.current) table.play(pendingStale, false);
      pendingStale = null;
    }, 150);
  }
}

function onReveal(roll) {
  renderHistoryNow();
  if (table) table.reveal(roll);
  if (table && table.current && table.current.roll.id === roll.id && !table.current.animating) {
    showBanner(roll);
    highlightFor(roll);
  }
}

function renderHistoryNow() {
  renderHistory($("history"), historyRolls, {
    newId: newestId,
    onReplay: (roll) => { ensureAudio(); if (table) table.play(roll, true); },
  });
}

// ---------- przyciski w nagłówkach ----------

document.querySelectorAll(".copyLink").forEach((btn) => btn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(inviteLink());
    toast("Skopiowano zaproszenie: " + inviteLink());
  } catch {
    prompt("Skopiuj zaproszenie:", inviteLink());
  }
}));

document.querySelectorAll(".backBtn").forEach((btn) => btn.addEventListener("click", () => {
  closeSession();
  showLanding();
}));

$("endBtn").addEventListener("click", async () => {
  if (!(await confirmBox("Zakończyć sesję? Wszyscy wrócą do lobby. Postacie i kronika rzutów zostają zapisane.", "Zakończ"))) return;
  session.endSession().catch((e) => toast(e.message, "err"));
});

$("sheetBtn").addEventListener("click", (e) => {
  if (!session) return;
  const withChars = sortedMembers(session).filter(([, m]) => !m.noChar);
  if (!session.isGM) { openSheetWindow(session.uid); return; }
  if (!withChars.length) { toast("Nikt w drużynie nie ma jeszcze postaci."); return; }
  popMenu(e.currentTarget, withChars.map(([uid, m]) => ({ label: (m.char || m.player) + (uid === session.uid ? " (Ty)" : " — " + m.player), onclick: () => openSheetWindow(uid) })));
});

$("tableBtn").addEventListener("click", () => {
  const dlg = h("dialog", { class: "parchment-dialog" });
  dlg.append(h("h2", { text: "Wygląd stołu" }), h("p", { class: "muted", text: "Widzą go wszyscy gracze. Zmieniać może tylko Mistrz Gry." }),
    tablePicker(() => dlg.close()),
    h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Zamknij")));
  dlg.addEventListener("close", () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
});

function openSkins() {
  openSkinPanel({
    current: (session && session.me && session.me.skin) || account.skin,
    onSave: (id) => {
      account.setSkin(id);
      if (session) session.updateMe({ skin: id }).then(() => trayApi && trayApi.refresh());
    },
  });
}
$("skinBtn").addEventListener("click", openSkins);

function renderSoundBtn() {
  $("soundBtn").textContent = isSoundOn() ? "🔊" : "🔈";
  $("soundBtn").title = isSoundOn() ? "Wycisz" : "Włącz dźwięk";
}
$("soundBtn").addEventListener("click", () => { setSound(!isSoundOn()); renderSoundBtn(); });
renderSoundBtn();

setPlayerActions({ openSheet: (uid) => openSheetWindow(uid) });

// ---------- start ----------

(async () => {
  try {
    fb = await initFirebase();
  } catch (e) {
    console.error(e);
    setLoading("Nie udało się połączyć z serwerem. Odśwież stronę za chwilę.");
    return;
  }
  account = new Account(fb);
  library = new Library(fb);
  window.__kosci = { fb, account, sheetViews, highlightFor, get table() { return table; } }; // do testów w konsoli
  const params = new URL(location.href).searchParams;
  const code = params.get("lobby") || params.get("pokoj");
  if (code && normalizeCode(code).length >= 3) pendingCode = normalizeCode(code);
  // stare, anonimowe logowanie z poprzedniej wersji stołu nie jest kontem: wyloguj
  if (fb.user && fb.user.isAnonymous && !localStorage.getItem("kosci.allowGuest")) await account.logout();
  if (await account.load()) afterLogin();
  else showAuth(pendingCode ? "Zaloguj się, żeby dołączyć do kampanii " + pendingCode.toUpperCase() + "." : "");
})();
