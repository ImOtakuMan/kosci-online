// Sterownik aplikacji: wybiera widok (logowanie, start, wybór postaci, lobby kampanii, sesja)
// i łączy go z modułami logiki (account, characters, session, rolls) oraz wyglądu (table, ui/*).

import "./ui/scale.js"; // najpierw: rozmiar strony przed układaniem
import { initFirebase } from "./firebase.js";
import { Account, authError } from "./account.js";
import { Library, SheetStore, SheetMirror, newCharacter } from "./characters.js";
import { Session, normalizeCode, randomCode, GM_CLAIM_MS } from "./session.js";
import { RollService } from "./rolls.js";
import { Table } from "./table.js";
import { TABLES, tableById, paintTable, textureReady, loadTexture } from "./tables.js";
import { system } from "./systems/index.js";
import { ensureAudio, pingSound, messageSound, turnSound, pageSound, joinSound } from "./sound.js";
import { portraitURL } from "./portraits.js";
import { h, hostDoc, $, toast, confirmBox, popMenu, crownSVG, ico } from "./ui/dom.js";
import { askCharacter, charTile } from "./ui/character.js";
import { playerCard, sortedMembers, setPlayerActions } from "./ui/players.js";
import { createTray } from "./ui/tray.js";
import { renderHistory, known, resultText, rollTitle, critClass, testResult, testName, luckOfRoll } from "./ui/history.js";
import { openSkinPanel } from "./ui/skin-panel.js";
import { openWindow, getWindow, closeAllWindows } from "./ui/window.js";
import { createSheet } from "./ui/sheet.js";
import { openTestDialog, MODES, signed } from "./ui/test-dialog.js";
import { openSpells } from "./ui/spells.js";
import { openMapWindow } from "./ui/map-window.js";
import { openPictures, showPicture } from "./ui/pictures.js";
import { openSettings, ping } from "./ui/settings.js";
import { openNpcLibrary } from "./ui/npc.js";
import * as W from "./systems/wfrp4.js";
import { Messages, nameOf } from "./messages.js";
import { createComms } from "./ui/comms.js";
import { resultCard } from "./ui/result-card.js";
import { playLuck } from "./ui/effects.js";
import { openGroupTest, openOpposedTest, openGmNotes, openPlayerNotes, summaryWindow } from "./ui/gm-tools.js";
import { StatusStore, statusStrip, openStatusDialog } from "./ui/status.js";
import { WoundStore } from "./wounds.js";
import { openAstro } from "./ui/astro.js";
import { createStarOverlay } from "./ui/star-overlay.js";
import { starSign } from "./starsigns.js";
import { createAmbient, ambientLabel } from "./ambient.js";
import { openAmbientPanel } from "./ui/ambient-panel.js";

let fb = null;
let wounds = null; // Żywotność postaci przy stole (swoja; GM wszystkich)
let account = null;
let library = null;
let session = null;
let statuses = null; // stany i rany krytyczne (js/ui/status.js)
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
    : "Wybierz postać z biblioteki albo stwórz nową. Zmiany na karcie w kampanii zapiszą się też w bibliotece i na odwrót.";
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
  startComms();
  startStatusAndWounds();
  startRerollAsks();
  startMage();
  trackSystem();
  rolls.start();
  fillCampaign();
  syncMirror();
  route();
}

// Karta w kampanii ↔ ta sama postać w bibliotece (w obie strony, u właściciela postaci).
// Zgoda dla Mistrza Gry: characters/{ja}/{postać}/gms/{uid GM} = kod kampanii.
// Reguły bazy wpuszczają GM do tej jednej postaci tylko, gdy nadal prowadzi tę kampanię,
// a ja nadal gram w niej tą postacią.
let grantKey = "";
function syncGmGrant() {
  const me = session && session.me;
  const gm = session && session.meta && session.meta.gm;
  const charId = me && !me.noChar ? me.charId || "" : "";
  const key = charId && gm && gm !== session.uid ? session.code + "/" + charId + "/" + gm : "";
  if (!key || key === grantKey) return;
  grantKey = key;
  fb.db.set(fb.ref(library.path(charId) + "/gms/" + gm), session.code).catch((e) => console.warn("Zgoda dla GM:", e));
}

// U Mistrza Gry: karty graczy w kampanii ↔ ich postacie w bibliotekach (gdy gracz dał zgodę).
const gmMirrors = new Map(); // uid → { key, mirror }
function syncGmMirrors() {
  const want = new Map();
  if (session && session.isGM) {
    for (const [uid, m] of Object.entries(session.members || {})) {
      if (uid === session.uid || !m || m.noChar || !m.charId) continue;
      want.set(uid, session.code + "/" + uid + "/" + m.charId);
    }
  }
  for (const [uid, v] of gmMirrors) {
    if (want.get(uid) !== v.key) { v.mirror.close(); gmMirrors.delete(uid); }
  }
  for (const [uid, key] of want) {
    if (gmMirrors.has(uid)) continue;
    const charId = session.members[uid].charId;
    const mirror = new SheetMirror(fb, "characters/" + uid + "/" + charId, session.sheetPath(uid)).start();
    gmMirrors.set(uid, { key, mirror });
  }
}

let mirror = null;
let mirrorKey = "";
let mirrorPaused = false;
function syncMirror() {
  if (mirrorPaused) return;
  syncGmGrant();
  syncGmMirrors();
  const charId = session && session.me && !session.me.noChar ? session.me.charId || "" : "";
  const key = session && charId ? session.code + "/" + charId : "";
  if (key === mirrorKey) return;
  if (mirror) mirror.close();
  mirror = null;
  mirrorKey = key;
  if (!key) return;
  mirror = new SheetMirror(fb, library.path(charId), session.sheetPath(session.uid), {
    // zgoda zapisana przy postaci: Mistrz Gry tej kampanii może ją poprawiać także w bibliotece
    onFromLibrary: (c) => {
      const me = session && session.me;
      if (me && (me.char !== c.name || me.race !== c.race || me.portrait !== c.portrait)) {
        session.updateMe({ char: c.name || "", race: c.race, portrait: c.portrait }).catch(() => {});
      }
    },
  }).start();
}

function route() {
  if (!session || !session.me) return;
  if (session.state === "session") showSession();
  else showLobby();
}

function closeSession() {
  flashTitle("");
  if (rolls) rolls.close();
  if (statuses) statuses.stop();
  stopRerollAsks();
  stopMage();
  if (wounds) { wounds.stop(); wounds = null; }
  statuses = null;
  if (messages) messages.close();
  if (mirror) mirror.close();
  mirror = null;
  mirrorKey = "";
  grantKey = "";
  for (const v of gmMirrors.values()) v.mirror.close();
  gmMirrors.clear();
  if (session) session.close();
  messages = null;
  comms = null;
  lastMembers = null;
  lastGM = null;
  groupDefs.clear();
  closeAllWindows();
  mapShown = null;
  picSeen = "";
  $("picBtn").hidden = true;
  rolls = null;
  session = null;
  sessionBuilt = false;
  historyRolls.length = 0;
  seen.clear();
  if (table) table.clear();
  if (starOverlay) starOverlay.set(0);
  lastStarSeen = undefined;
  ambient.set(null);
  renderAmbient();
  lastLockState = undefined;
}

function wireSession() {
  const s = session;
  let lastName = null;
  s.addEventListener("change", () => {
    if (s !== session) return;
    const name = s.meta && s.meta.name;
    if (name !== lastName) { lastName = name; fillCampaign(); account.rememberCampaign(s.code, { name: name || "", gm: s.isGM }); }
    trackSystem();
    syncMirror();
    refresh();
  });
  s.addEventListener("statechange", (e) => {
    if (s !== session) return;
    if (comms) comms.system(e.detail === "session" ? "Sesja rozpoczęta." : "Sesja zakończona.", "session");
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
  s.addEventListener("star", (e) => {
    if (s !== session) return;
    const sign = e.detail && starSign(e.detail.n);
    // pierwsze wczytanie: znak od razu wypalony; zmiana przy stole: losowanie kołem albo wypalanie
    if (starOverlay) starOverlay.set(sign ? sign.n : 0, lastStarSeen === undefined ? {} : { animate: true, wheel: e.detail && e.detail.how === "los" });
    if (lastStarSeen !== undefined && sign && sign.n !== lastStarSeen && comms) comms.system("Nad światem rozbłysnął znak: " + sign.name + ".", "session");
    lastStarSeen = sign ? sign.n : 0;
  });
  if (getWindow("map")) getWindow("map").close(); // warsztat map z ekranu startowego nie zna tej kampanii
  s.addEventListener("map", (e) => { if (s === session) onMap(e.detail); });
  s.addEventListener("gmchange", () => { for (const id of ["map", "pictures", "pic"]) if (getWindow(id)) getWindow(id).close(); }); // okno GM i gracza to dwa różne widoki
  s.addEventListener("ping", (e) => { if (s === session) onPing(e.detail); });
  s.addEventListener("show", () => { if (s === session) onPicture(); });
  s.addEventListener("ambient", (e) => {
    if (s !== session) return;
    ambient.set(e.detail);
    renderAmbient();
  });
  s.addEventListener("sfx", (e) => {
    // efekt gra tylko świeżo zlecony (stary zapis z bazy po wejściu do kampanii pomijamy);
    // u Mistrza Gry baza zgłasza zapis dwa razy (czas szacowany, potem z serwera), więc ten sam efekt
    // w ciągu 2 s gra tylko raz
    if (s !== session || !e.detail || fb.serverNow() - (e.detail.ts || 0) > 8000) return;
    const now = performance.now();
    if (e.detail.id === lastSfx.id && now - lastSfx.at < 2000) return;
    lastSfx = { id: e.detail.id, at: now };
    ambient.playEffect(e.detail.id);
  });
  s.addEventListener("requests", () => { if (s === session) { renderRequests(); refreshGroupSummaries(); } });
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
      h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: () => { pageSound(); openMapWindow({ fb, session, npc: npcActions }); } }, ico("mapa"), " Mapy na sesję"),
        h("button", { type: "button", class: "btn", onclick: () => { pageSound(); openNpcLibrary(npcActions); } }, ico("pion"), " Postacie niezależne")),
      h("div", { class: "field-label", text: "Wygląd stołu" }),
      tablePicker());
  }
}

async function changeCampaignCharacter() {
  const list = await library.list().catch(() => []);
  const dlg = h("dialog", { class: "parchment-dialog char-dialog" });
  const pick = async (c) => {
    dlg.close();
    if (!session.me.noChar && !(await confirmBox("Zastąpić obecną postać w tej kampanii? Obecna postać zostanie w bibliotece ze wszystkimi zmianami.", "Zastąp"))) return;
    // na czas zamiany synchronizacja stoi, żeby stara karta nie nadpisała nowej postaci w bibliotece
    mirrorPaused = true;
    if (mirror) mirror.close();
    mirror = null;
    mirrorKey = "";
    try {
      await fb.db.set(fb.ref(session.sheetPath(session.uid)), campaignCopy(c));
      await session.updateMe({ char: c.name, race: c.race, portrait: c.portrait, charId: c.id, noChar: null });
    } finally {
      mirrorPaused = false;
      syncMirror();
    }
    toast("Postać zmieniona.");
  };
  dlg.append(h("h2", { text: "Wybierz postać" }),
    h("div", { class: "char-list pick" }, ...list.map((c) => charTile(c, { onClick: () => pick(c) }))),
    h("div", { class: "row end" },
      h("button", { type: "button", class: "btn", onclick: async () => { dlg.close(); const c = await createLibraryCharacter(); if (c) pick(c); } }, "+ Nowa postać"),
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj")));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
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
  if (!textureReady(t)) loadTexture(t, () => paintTable(c.getContext("2d"), 200, 110, t, 0.5));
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
  pageSound();
  const store = new SheetStore(fb, session.sheetPath(uid), {
    onName: (name) => { if (uid === session.uid) session.updateMe({ char: name }); },
  });
  const holder = h("div", { class: "sheet-holder" }, h("p", { class: "muted", text: "Wczytuję kartę…" }));
  const win = openWindow({
    id,
    title: "Karta: " + (m.char || m.player), icon: "ksiega",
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
        onDamage: uid === session.uid ? (d) => rollDamage(d) : null,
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
  const win = openWindow({ id: "lib-" + id, title: "Postać: " + c.name, icon: "zwoj", body: holder, width: 900, height: 700, onClose: () => { if (unsub) unsub(); if (view === "landing") renderLibrary(); } });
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

// Atak z okienka obrażeń: k10 + obrażenia broni (Bonus Siły + broń), jawnie dla wszystkich.
async function rollDamage(d, mode = "public", as = "") {
  if (!session || !rolls) return;
  if (view !== "session") { toast("Rzuca się przy stole."); return; }
  ensureAudio();
  const base = Math.max(-99, Math.min(99, Math.round(d.base) || 0));
  const expr = "1k10" + (base > 0 ? "+" + base : base < 0 ? String(base) : "");
  try { await rolls.send(expr, mode, { label: "Obrażenia: " + d.label, ...(as ? { as } : {}) }); }
  catch (e) { toast("Nie udało się rzucić: " + e.message, "err"); }
}

// Kliknięcie cechy/umiejętności: własna karta → test, cudza (GM) → zlecenie testu.
function onSheetTest(uid, t) {
  if (!session) return;
  if (uid !== session.uid) {
    if (!session.isGM) return;
    const m = session.members[uid] || {};
    openTestDialog({
      test: t, who: m.char || m.player, kind: "request", isGM: true,
      onSubmit: ({ diff, dm, mod, mode }) => session.requestTest(uid, { key: t.key, label: t.label, diff, dm, mod, mode })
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

// Czynności kart BN (ui/npc.js), zależne od tego, gdzie jesteśmy: ekran startowy, lobby albo stół.
const npcActions = {
  get fb() { return fb; },
  atTable: () => !!session && session.isGM && view === "session",
  canShow: () => !!session && session.isGM,
  test: (as, t, mode) => openTestDialog({ test: t, who: as, kind: "roll", isGM: true, mode, onSubmit: (o) => doTest(t, o, null, { as }) }),
  damage: (as, d, mode) => rollDamage(d, mode, as),
  show: async (p) => { await session.showPicture(p); toast("Gracze widzą portret. Schowasz go w „Obrazkach dla graczy”."); },
  place: (id) => {
    if (session && !session.isGM) { toast("Pionki stawia Mistrz Gry."); return; }
    openMapWindow({ fb, session, npc: npcActions }).placeNpc(id);
  },
};

// t: {label, key, value}; o: {diff, dm, mod, target, mode}; req: prośba GM (id, grp, opp); extra: {rr, fortune}.
async function doTest(t, o, req = null, extra = {}) {
  ensureAudio();
  const test = { label: t.label, key: t.key, base: t.value, diff: o.diff, dm: o.dm, mod: o.mod, target: o.target };
  if (extra.spell) { test.spell = extra.spell; extra = { ...extra }; delete extra.spell; }
  if (req) {
    if (req.id) test.req = req.id;
    if (req.grp) test.grp = req.grp;
    if (req.opp) test.opp = req.opp;
  }
  try {
    const id = await rolls.send("1k100", o.mode, { test, ...extra });
    if (req && req.id && !extra.rr) await session.closeRequest(req.id, id);
    return id;
  } catch (e) {
    toast("Nie udało się rzucić: " + e.message, "err");
    return null;
  }
}

// ---------- mapa ----------
// Mistrz Gry ma przycisk zawsze, gracz wtedy, gdy mapa leży na stole.
let mapShown = null;
function renderMapBtn() {
  const on = !!session.map;
  $("mapBtn").hidden = !session.isGM && !on;
  $("mapBtn").classList.toggle("lit", on);
}
function onMap(m) {
  renderMapBtn();
  const id = m ? m.id : null;
  if (id && id !== mapShown && !session.isGM && view === "session") { pageSound(); toast("Mistrz Gry wyłożył mapę „" + m.name + "”. Otwórz ją przyciskiem „Mapa”."); ping("Stół do kości", "Mistrz Gry wyłożył mapę „" + m.name + "”."); }
  mapShown = id;
}

// ---------- wskazania na mapie, gdy jej okno jest zamknięte ----------
let pingNote = 0;
function onPing(p) {
  const w = getWindow("map");
  if (view !== "session" || (w && !w.minimized && w.map.id === p.m) || Date.now() - pingNote < 6000) return;
  pingNote = Date.now();
  pingSound();
  toast((p.uid === session.meta.gm ? "Mistrz Gry" : nameOf(session.members[p.uid] || {})) + " wskazuje miejsce na mapie. Otwórz ją przyciskiem „Mapa”.");
}

// ---------- obrazki od Mistrza Gry ----------
let picSeen = "";
// Gracz widzi najnowszy z obrazków: wspólny albo pokazany tylko jemu.
function currentPicture() {
  if (session.isGM) return null;
  return [session.show.all, session.show[session.uid]].filter((p) => p && p.img).sort((a, b) => (b.ts || 0) - (a.ts || 0))[0] || null;
}
function onPicture() {
  const p = currentPicture(), key = p ? p.id + "|" + p.ts : "";
  $("picBtn").hidden = !p;
  if (key === picSeen) return;
  picSeen = key;
  if (!p) { if (getWindow("pic")) getWindow("pic").close(); return; }
  // świeżo pokazany otwiera się sam; po wejściu do kampanii czeka pod przyciskiem
  if (fb.serverNow() - (p.ts || 0) > 60000) { if (getWindow("pic")) showPicture(p); return; }
  pageSound();
  showPicture(p);
  const what = p.name ? "Mistrz Gry pokazuje: " + p.name + "." : "Mistrz Gry pokazuje obrazek.";
  if (comms) comms.system(what, "session");
  ping("Stół do kości", what);
}

// ---------- czary (postać z polem „Mag” na karcie) ----------
// Przycisk „Czary” pokazuje się, gdy na własnej karcie w kampanii zaznaczone jest pole „Mag”.
let mageUnsub = null;
function startMage() {
  stopMage();
  mageUnsub = fb.db.onValue(fb.ref(session.sheetPath(session.uid) + "/data/info/mage"), (s) => {
    const on = s.val() === true;
    $("spellsBtn").hidden = !on;
    if (!on && getWindow("spells")) getWindow("spells").close();
  }, () => { $("spellsBtn").hidden = true; });
}
function stopMage() {
  if (mageUnsub) mageUnsub();
  mageUnsub = null;
  $("spellsBtn").hidden = true;
  if (getWindow("spells")) getWindow("spells").close();
}

// Rzut z okna czarów: zwykły test z dopiskiem test.spell. Zwraca zapisany rzut (z wynikiem), żeby
// okno mogło policzyć skutki (składnik, zebrana moc). Tylko tryb publiczny i prywatny.
async function rollSpellTest(t, o, spell) {
  if (!session || view !== "session") { toast("Czary rzuca się przy stole, po rozpoczęciu sesji."); return null; }
  const mode = o.mode === "private" ? "private" : "public";
  const id = await doTest(t, { ...o, mode }, null, spell ? { spell } : {});
  if (!id) return null;
  const path = mode === "private" ? "whisper/" + session.uid + "/" + id : "rolls/" + id;
  const snap = await fb.db.get(session.ref(path));
  const roll = snap.val();
  return roll && roll.dice && roll.skill ? roll : null;
}

// ---------- przerzuty ----------

function canReroll(roll) {
  return !!session && roll.uid === session.uid && known(roll) && roll.test && !roll.test.secret && roll.test.key && roll.test.key !== "npc" && !roll.test.spell && !!roll.skill; // czar: skutki (składnik, moc) liczy okno czarów
}

async function rerollTest(roll) {
  if (!canReroll(roll)) return;
  const r = testResult(roll);
  let fortune = 0;
  try {
    const snap = await fb.db.get(fb.ref(session.sheetPath(session.uid) + "/data/fate/fortune"));
    fortune = Math.max(0, Math.floor(Number(snap.val()) || 0));
  } catch { fortune = 0; }
  const t = roll.test;
  const dlg = h("dialog", { class: "parchment-dialog" });
  const go = async (useFortune) => {
    dlg.close();
    if (useFortune) {
      await new SheetStore(fb, session.sheetPath(session.uid)).field("fate.fortune", fortune - 1).catch(() => {});
    }
    const o = { diff: t.diff, dm: t.dm, mod: t.mod, target: t.target || roll.skill, mode: roll.mode };
    const req = { grp: t.grp, opp: t.opp };
    await doTest({ label: t.label, key: t.key, value: t.base }, o, req, { rr: roll.id, fortune: useFortune });
  };
  dlg.append(
    h("h2", {}, ico("kosc"), "Przerzut"),
    h("p", {}, h("b", { text: t.label }), " — poprzednio " + String(r.roll).padStart(2, "0") + " przeciw " + roll.skill + ": " + W.OUTCOME_TEXT[r.outcome].toLowerCase() + " " + W.slText(r) + " PS."),
    h("p", { class: "muted", text: "Poprzedni wynik zostaje w kronice. Zasady 4 ed.: Punkt Szczęścia pozwala przerzucić nieudany test." }),
    h("div", { class: "row end wrap" },
      h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
      session.isGM
        ? h("button", { type: "button", class: "btn", onclick: () => go(false) }, "Przerzuć od razu (jesteś GM)")
        : h("button", { type: "button", class: "btn", onclick: () => { dlg.close(); askReroll(roll, r); } }, "Poproś Mistrza Gry o przerzut"),
      h("button", { type: "button", class: "btn primary", disabled: fortune > 0 ? null : true, onclick: () => go(true) },
        "Za Punkt Szczęścia (masz " + fortune + ")")));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
  dlg.showModal();
}

// ---------- prośby o przerzut za zgodą GM ----------
// lobbies/{kod}/rerollAsks/{id} = { uid, name, roll, label, desc, test, mode, ts, st? }.
// Gracz prosi, GM ustawia st = "ok" albo "no", a klient gracza sam wykonuje przerzut i usuwa prośbę.
let rerollAsks = {};
let rerollUnsub = null;
const handledAsks = new Set();
const seenAsks = new Set();

function startRerollAsks() {
  const q = fb.db.query(session.ref("rerollAsks"), fb.db.orderByChild("ts"), fb.db.limitToLast(30));
  rerollUnsub = fb.db.onValue(q, (s) => { rerollAsks = s.val() || {}; onRerollAsks(); }, () => {});
}
function stopRerollAsks() {
  if (rerollUnsub) rerollUnsub();
  rerollUnsub = null;
  rerollAsks = {};
}

async function askReroll(roll, r) {
  const t = roll.test;
  const me = session.me || {};
  const ref = fb.db.push(session.ref("rerollAsks"));
  const test = { label: t.label, key: t.key, base: t.base, diff: t.diff || "", dm: t.dm || 0, mod: t.mod || 0, target: t.target || roll.skill };
  if (t.grp) test.grp = t.grp;
  if (t.opp) test.opp = t.opp;
  const doc = {
    uid: session.uid, name: String(me.char || me.player || "Gracz").slice(0, 40), roll: roll.id,
    label: String(t.label || "Test").slice(0, 60),
    desc: String(r.roll).padStart(2, "0") + " przeciw " + roll.skill + ": " + W.OUTCOME_TEXT[r.outcome].toLowerCase() + " " + W.slText(r) + " PS",
    test, mode: roll.mode, ts: fb.TS(),
  };
  try { await fb.db.set(ref, doc); toast("Wysłano prośbę o przerzut do Mistrza Gry."); }
  catch (e) { toast("Nie udało się wysłać prośby: " + e.message, "err"); }
}

function onRerollAsks() {
  for (const [id, a] of Object.entries(rerollAsks)) {
    if (!a) continue;
    if (a.uid === session.uid && a.st && !handledAsks.has(id)) {
      handledAsks.add(id);
      if (a.st === "ok") {
        toast("Mistrz Gry zgodził się na przerzut: " + a.label);
        const t = a.test || {};
        doTest({ label: t.label, key: t.key, value: t.base },
          { diff: t.diff, dm: t.dm, mod: t.mod, target: t.target, mode: a.mode || "public" },
          { grp: t.grp, opp: t.opp }, { rr: a.roll })
          .finally(() => fb.db.remove(session.ref("rerollAsks/" + id)).catch(() => {}));
      } else {
        toast("Mistrz Gry nie zgodził się na przerzut: " + a.label, "err");
        fb.db.remove(session.ref("rerollAsks/" + id)).catch(() => {});
      }
    }
    if (session.isGM && !a.st && a.uid !== session.uid && !seenAsks.has(id)) {
      seenAsks.add(id);
      if (fb.serverNow() - (a.ts || 0) < 60000) { turnSound(); toast(a.name + " prosi o przerzut: " + a.label); }
    }
  }
  renderRequests();
}

function answerReroll(id, ok) {
  fb.db.set(session.ref("rerollAsks/" + id + "/st"), ok ? "ok" : "no").catch((e) => toast("Nie udało się: " + e.message, "err"));
}

// ---------- prośby GM o testy ----------

function requestMode(r) {
  return ["public", "private", "hidden"].includes(r.mode) ? r.mode : r.hidden ? "hidden" : "public";
}

function requestDesc(r) {
  const d = W.difficultyOf(r);
  const mode = requestMode(r);
  return r.label + (d ? " · " + d[1] + " " + signed(d[2]) : "") + (r.mod ? " " + signed(r.mod) : "") +
    (mode !== "public" ? " · " + MODES[mode][0].toLowerCase() : "") + (r.grp ? " · test grupowy" : "") + (r.opp ? " · test przeciwstawny" : "");
}

const seenRequests = new Set();
const laterRequests = new Set(); // prośby zwinięte do paska nad stołem
function renderRequests() {
  const box = $("requests");
  if (!session) return;
  const open = Object.entries(session.requests || {}).filter(([, r]) => r && !r.done);
  const mine = open.filter(([, r]) => r.to === session.uid);
  const gmOpen = session.isGM ? open.filter(([, r]) => r.by === session.uid && r.to !== session.uid) : [];
  for (const [id, r] of mine) {
    if (seenRequests.has(id)) continue;
    seenRequests.add(id);
    if (fb.serverNow() - (r.ts || 0) < 60000) { turnSound(); comms && comms.system("Mistrz Gry prosi Cię o test: " + requestDesc(r), "request"); ping("Prośba o test", requestDesc(r)); }
  }
  // Prośba do mnie: duża karta na środku stołu (nie da się jej przeoczyć) i migający tytuł karty przeglądarki.
  const overlay = $("requestOverlay");
  const big = mine.filter(([id]) => !laterRequests.has(id));
  overlay.replaceChildren(...big.map(([id, r]) => {
    const d = W.difficultyOf(r);
    const mode = requestMode(r);
    return h("div", { class: "req-card" },
      h("div", { class: "req-crown" }, crownSVG()),
      h("small", { class: "req-kicker", text: "Mistrz Gry prosi o test" }),
      h("strong", { class: "req-title", text: r.label }),
      h("div", { class: "req-tags" },
        d ? h("span", { text: d[1] + " " + signed(d[2]) }) : null,
        r.mod ? h("span", { text: "modyfikator " + signed(r.mod) }) : null,
        mode !== "public" ? h("span", { text: MODES[mode][0] }) : null,
        r.grp ? h("span", { text: "test grupowy" }) : null,
        r.opp ? h("span", { text: "test przeciwstawny" }) : null),
      h("button", { type: "button", class: "btn primary req-roll", onclick: (e) => { e.currentTarget.disabled = true; performRequest(id, r); } }, "🎲 Rzuć k100"),
      h("button", { type: "button", class: "btn small ghost req-later", onclick: () => { laterRequests.add(id); renderRequests(); } }, "Później (zwiń nad stół)"));
  }));
  overlay.hidden = !big.length;
  flashTitle(mine.length ? "🎲 Test od GM!" : "");
  const asks = Object.entries(rerollAsks).filter(([, a]) => a && !a.st);
  const askEls = [
    ...(session.isGM ? asks.filter(([, a]) => a.uid !== session.uid) : []).map(([id, a]) => h("div", { class: "request mine reroll-ask" },
      h("span", {}, h("b", { text: a.name }), " prosi o przerzut: ", h("b", { text: a.label }), " (" + (a.desc || "") + ")"),
      h("span", { class: "row" },
        h("button", { type: "button", class: "btn small primary", onclick: () => answerReroll(id, true) }, "Zgoda"),
        h("button", { type: "button", class: "btn small danger", onclick: () => answerReroll(id, false) }, "Odmowa")))),
    ...asks.filter(([, a]) => a.uid === session.uid).map(([id, a]) => h("div", { class: "request" },
      h("span", {}, "Czekam na zgodę Mistrza Gry na przerzut: ", h("b", { text: a.label })),
      h("button", { type: "button", class: "btn small ghost", onclick: () => fb.db.remove(session.ref("rerollAsks/" + id)).catch(() => {}) }, "Anuluj"))),
  ];
  box.replaceChildren(
    ...askEls,
    ...mine.filter(([id]) => laterRequests.has(id)).map(([id, r]) => h("div", { class: "request mine" },
      h("span", {}, "Mistrz Gry prosi o test: ", h("b", { text: requestDesc(r) })),
      h("button", { type: "button", class: "btn small primary", onclick: (e) => { e.currentTarget.disabled = true; performRequest(id, r); } }, "Rzuć k100"))),
    ...gmOpen.map(([id, r]) => h("div", { class: "request" },
      h("span", {}, "Czekam na test: ", h("b", { text: r.toName || "gracz" }), " — " + requestDesc(r)),
      h("button", { type: "button", class: "btn small ghost", onclick: () => session.closeRequest(id, "") }, "Odwołaj"))));
  box.hidden = !box.children.length;
}

// Miga tytułem karty przeglądarki, dopóki czeka prośba o test (widać ją też z innej karty).
let titleTimer = 0;
let baseTitle = "";
function flashTitle(text) {
  if (!baseTitle) baseTitle = document.title;
  clearInterval(titleTimer);
  titleTimer = 0;
  if (!text) { document.title = baseTitle; return; }
  let on = false;
  titleTimer = setInterval(() => { on = !on; document.title = on ? text : baseTitle; }, 900);
}

// Jedno kliknięcie: wartość z karty gracza, trudność, modyfikator i tryb narzucone przez GM.
async function performRequest(id, r) {
  if (view !== "session") { toast("Testy wykonuje się przy stole."); return; }
  const snap = await fb.db.get(fb.ref(session.sheetPath(session.uid)));
  const rec = snap.val();
  const sys = system(rec && rec.system);
  const t = rec && sys.testable(sys.normalize(rec.data), r.key);
  if (!t) { toast("Na Twojej karcie nie ma tej cechy ani umiejętności.", "err"); renderRequests(); return; }
  const dm = Number.isFinite(r.dm) ? r.dm : W.difficultyOf(r) ? W.difficultyOf(r)[2] : 0;
  const mod = r.mod || 0;
  await doTest(t, { diff: r.diff, dm, mod, target: Math.max(0, t.value + dm + mod), mode: requestMode(r) }, { id, grp: r.grp, opp: r.opp });
}

// ---------- testy grupowe i przeciwstawne (zestawienia) ----------

// Ostatni rzut (z przerzutami) każdej strony w teście grupowym albo przeciwstawnym.
function rollsBy(field, id) {
  const out = new Map();
  for (const r of historyRolls) {
    if (!r.test || r.test[field] !== id) continue;
    const side = r.test.key === "npc" ? "npc" : r.uid;
    const prev = out.get(side);
    if (!prev || r.ts >= prev.ts) out.set(side, r);
  }
  return out;
}

function sideName(roll) {
  if (roll.test && roll.test.key === "npc") return roll.test.label;
  return roll.char || roll.name;
}

function outcomeCell(roll) {
  if (!roll) return h("span", { class: "muted", text: "czeka…" });
  const r = testResult(roll);
  if (!r) return h("span", { class: "muted", text: "ukryty" });
  return h("span", { class: "sum-res " + r.outcome },
    String(r.roll).padStart(2, "0") + " / " + roll.skill + " · " + W.slText(r) + " PS · " + W.OUTCOME_TEXT[r.outcome] + (r.luck ? " · " + W.LUCK_TEXT[r.luck] : ""));
}

const groupDefs = new Map(); // grp → {label, uids}
const opposedDone = new Set();
const groupDone = new Set();

function refreshGroupSummaries() {
  if (!session) return;
  // grupy znane z próśb (także po odświeżeniu strony)
  for (const r of Object.values(session.requests || {})) {
    if (!r || !r.grp) continue;
    const g = groupDefs.get(r.grp) || { label: r.label, uids: new Set() };
    g.uids.add(r.to);
    groupDefs.set(r.grp, g);
  }
  for (const [grp, g] of groupDefs) {
    const res = rollsBy("grp", grp);
    const knownAll = [...g.uids].every((u) => res.get(u) && testResult(res.get(u)));
    if (getWindow("grp-" + grp)) {
      summaryWindow("grp-" + grp, "Test grupowy: " + g.label, (body) => {
        const ok = [...res.values()].filter((x) => testResult(x) && testResult(x).success).length;
        body.append(
          h("p", { class: "muted", text: "Sukcesy: " + ok + " z " + g.uids.size }),
          h("table", { class: "summary-table" }, h("tbody", {}, ...[...g.uids].map((u) => {
            const m = session.members[u] || {};
            return h("tr", {}, h("th", { text: m.char || m.player || "?" }), h("td", {}, outcomeCell(res.get(u))));
          }))));
      });
    }
    if (knownAll && !groupDone.has(grp) && comms) {
      groupDone.add(grp);
      const ok = [...res.values()].filter((x) => testResult(x).success).length;
      comms.system("Test grupowy „" + g.label + "”: " + ok + " z " + g.uids.size + " sukcesów.", "group");
    }
  }
  // testy przeciwstawne: gdy obie strony mają znany wynik
  const opps = new Set(historyRolls.filter((r) => r.test && r.test.opp).map((r) => r.test.opp));
  for (const opp of opps) {
    const res = [...rollsBy("opp", opp).values()].sort((a, b) => a.ts - b.ts);
    if (res.length < 2) continue;
    const [a, b] = res;
    const ra = testResult(a), rb = testResult(b);
    if (!ra || !rb) continue;
    const win = W.opposed(ra, rb);
    const text = sideName(a) + " " + W.slText(ra) + " PS przeciw " + sideName(b) + " " + W.slText(rb) + " PS — " +
      (win === "tie" ? "remis" : "wygrywa " + sideName(win === "a" ? a : b) + " (" + Math.abs(ra.sl - rb.sl) + " PS przewagi)");
    if (getWindow("opp-" + opp)) {
      summaryWindow("opp-" + opp, "Test przeciwstawny", (body) => body.append(
        h("table", { class: "summary-table" }, h("tbody", {},
          h("tr", {}, h("th", { text: sideName(a) }), h("td", {}, outcomeCell(a))),
          h("tr", {}, h("th", { text: sideName(b) }), h("td", {}, outcomeCell(b))))),
        h("p", { class: "opp-verdict", text: text })));
    }
    const key = opp + ":" + a.id + ":" + b.id;
    if (!opposedDone.has(key) && comms) {
      opposedDone.add(key);
      comms.system("Test przeciwstawny: " + text, "opposed");
      if (fb.serverNow() - Math.max(a.ts, b.ts) < 20000) toast(text);
    }
  }
}

function startGroupTest() {
  openGroupTest(session, ({ uids, key, label, diff, dm, mod, mode }) => {
    const grp = "g" + Date.now().toString(36);
    groupDefs.set(grp, { label, uids: new Set(uids) });
    session.requestMany(uids.map((u) => [u, { key, label, diff, dm, mod, mode, grp }]))
      .then(() => {
        summaryWindow("grp-" + grp, "Test grupowy: " + label, (b) => b.append(h("p", { class: "muted", text: "Czekam na rzuty…" })));
        refreshGroupSummaries();
        comms.system("Wysłano test grupowy „" + label + "” do " + uids.length + " graczy.", "group");
      })
      .catch((e) => toast(e.message, "err"));
  });
}

function startOpposedTest() {
  openOpposedTest(session, async ({ a, b, mode }) => {
    const opp = "o" + Date.now().toString(36);
    const items = [];
    for (const s of [a, b]) if (s.uid) items.push([s.uid, { key: s.key, label: s.label, diff: s.diff, dm: s.dm, mod: s.mod, mode, opp }]);
    try {
      if (items.length) await session.requestMany(items);
      if (!b.uid) {
        // postać niezależna: rzuca od razu GM (tryb publiczny albo prywatny GM)
        const target = Math.max(0, b.npc.value + b.dm + b.mod);
        await doTest({ label: b.npc.name, key: "npc", value: b.npc.value }, { diff: b.diff, dm: b.dm, mod: b.mod, target, mode: mode === "public" ? "public" : "private" }, { opp });
      }
      summaryWindow("opp-" + opp, "Test przeciwstawny", (body) => body.append(h("p", { class: "muted", text: "Czekam na rzuty obu stron…" })));
      comms.system("Rozpoczęto test przeciwstawny.", "opposed");
    } catch (e) { toast(e.message, "err"); }
  });
}

// ---------- sesja przy stole ----------

let table = null;
let starOverlay = null;
let lastSfx = { id: "", at: 0 };
let lastStarSeen; // numer znaku przy ostatnim zdarzeniu (undefined = jeszcze nie wczytany)
let lastLockState; // wynik session.rollBlocked() przy ostatnim odświeżeniu
let trayApi = null;
let comms = null;
let messages = null;
let sessionBuilt = false;
let rollingUid = null;
let rollingTimer = 0;
let animatedId = null;
const historyRolls = [];
const seen = new Set();

function showSession() {
  show("session");
  if (!table) {
    table = new Table($("table"), {
      onStart: (roll) => {
        rollingUid = roll.uid;
        animatedId = roll.id;
        clearTimeout(rollingTimer);
        renderSeats();
        $("banner").hidden = true;
        $("resultSlot").replaceChildren();
      },
      onSettle: (roll) => {
        afterSettle(roll, roll.id === animatedId);
        rollingTimer = setTimeout(() => { rollingUid = null; renderSeats(); }, 1200);
      },
      tag: (roll) => (testName(roll) ? testName(roll) + ": " : rollTitle(roll) + ": ") + resultText(roll),
    });
  }
  if (session.meta) table.setTheme(session.meta.table || "felt");
  if (!starOverlay) starOverlay = createStarOverlay(document.querySelector("#session .table-stage"));
  starOverlay.set(session.star ? session.star.n : 0);
  starOverlay.layout();
  ambient.set(session.ambient);
  renderAmbient();
  if (!sessionBuilt) {
    sessionBuilt = true;
    trayApi = createTray($("tray"), {
      skin: () => (session.me && session.me.skin) || "classic",
      isGM: () => session.isGM,
      blocked: () => session && session.rollBlocked(),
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

// Po zatrzymaniu kości: panel wyniku (testy) albo pasek (zwykłe rzuty), podświetlenie karty,
// efekty Szczęścia i Pecha (tylko gdy wynik jest znany temu graczowi i rzut właśnie się potoczył).
function afterSettle(roll, animated) {
  const isTest = !!roll.skill || (roll.test && roll.test.secret);
  if (isTest) {
    $("banner").hidden = true;
    $("resultSlot").replaceChildren(resultCard(roll, { onReroll: canReroll(roll) ? rerollTest : null }));
  } else {
    $("resultSlot").replaceChildren();
    showBanner(roll);
  }
  highlightFor(roll);
  const lk = luckOfRoll(roll);
  if (lk && animated) {
    playLuck(lk, document.querySelector("#session .table-stage"), $("table"), table.diceCenter());
    if (comms) comms.system(rollTitle(roll) + ": " + W.LUCK_TEXT[lk] + " (" + String(roll.dice[0].v).padStart(2, "0") + ")", lk);
  }
}

function renderSeats() {
  if (view !== "session") return;
  if (wounds) wounds.sync();
  $("seats").replaceChildren(...sortedMembers(session).map(([uid, m]) => playerCard(session, uid, m, "table", rollingUid)));
  $("endBtn").hidden = !session.isGM;
  $("tableBtn").hidden = !session.isGM;
  $("gmToolsBtn").hidden = !session.isGM;
  renderMapBtn();
  $("sheetBtn").hidden = !!(session.me && session.me.noChar) && !session.isGM;
  const notice = $("gmNoticeTable");
  notice.hidden = !gmNotice(notice);
  if (trayApi) trayApi.refresh();
  renderLock();
}

// Kłódka na pasku: stan blokady rzutów. GM nią przełącza, gracze widzą stan.
const lockSVG = (closed) => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  (closed ? "M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" : "M7.5 10.5V8a4.5 4.5 0 0 1 8.7-1.6") +
  '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="4.5" y="10.5" width="15" height="10.5" rx="2" fill="currentColor"/><path d="M12 14v3" stroke="#1b120a" stroke-width="2" stroke-linecap="round"/></svg>';
function lockText(state) {
  if (state === "me") return "Mistrz Gry zablokował Twoje rzuty.";
  if (state === "all") return "Mistrz Gry zablokował rzuty przy stole.";
  return "Możesz znowu rzucać.";
}
function renderLock() {
  const b = $("lockBtn");
  const all = !!(session.locks && session.locks.all);
  b.innerHTML = lockSVG(all);
  b.classList.toggle("locked", all);
  b.classList.toggle("readonly", !session.isGM);
  b.title = session.isGM
    ? (all ? "Rzuty graczy zablokowane: kliknij, żeby odblokować" : "Zablokuj rzuty wszystkich graczy (Ty nadal rzucasz)")
    : (all ? "Mistrz Gry zablokował rzuty przy stole" : "Rzuty odblokowane");
  const mine = session.rollBlocked();
  if (lastLockState !== undefined && mine !== lastLockState) {
    toast(lockText(mine), mine ? "err" : "");
    if (comms) comms.system(lockText(mine), "session");
  }
  lastLockState = mine;
}

function showBanner(roll) {
  const b = $("banner");
  b.replaceChildren();
  b.className = "banner " + critClass(roll) + " " + roll.mode + " " + luckOfRoll(roll);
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

// Test: testowana cecha świeci kolorem wyniku (Szczęście i Pech dostają dodatkowy efekt).
// Zwykły k100 bez testu: każda wartość na karcie rzucającego świeci tak, jakby to był test przeciw niej.
function highlightFor(roll) {
  if (!known(roll)) return;
  const v = sheetViews.get(roll.uid);
  if (!v || !v.sheet) return;
  const t = testResult(roll);
  if (t && roll.test && roll.test.key) v.sheet.highlight(roll.test.key, t.outcome, 7000, t.luck);
  else if (!roll.skill && roll.dice.length === 1 && roll.dice[0].s === 100) v.sheet.hint(roll.dice[0].v);
}

let staleTimer = 0;
let pendingStale = null;
let newestId = null;

function onRoll(roll, fresh) {
  if (seen.has(roll.id)) return;
  seen.add(roll.id);
  historyRolls.push(roll);
  historyRolls.sort((a, b) => a.ts - b.ts);
  while (historyRolls.length > 160) historyRolls.shift();
  newestId = fresh ? roll.id : null;
  renderHistoryNow();
  refreshGroupSummaries();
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
  refreshGroupSummaries();
  if (table) table.reveal(roll);
  if (table && table.current && table.current.roll.id === roll.id && !table.current.animating) {
    afterSettle(roll, roll.id === animatedId && fb.serverNow() - roll.ts < 15000);
  }
}

function renderHistoryNow() {
  renderHistory($("history"), historyRolls, {
    newId: newestId,
    onReplay: (roll) => { ensureAudio(); if (table) table.play(roll, true); },
  });
}

// ---------- czat i wiadomości ----------

// Stany postaci i Żywotność przy portretach.
function startStatusAndWounds() {
  statuses = new StatusStore(fb, session);
  statuses.addEventListener("change", () => { if (view === "session") renderSeats(); });
  statuses.start();
  wounds = new WoundStore(fb, session);
  wounds.addEventListener("change", () => { if (view === "session") renderSeats(); });
  wounds.sync();
}

// Szybka zmiana Żywotności z paska przy portrecie.
function openWoundsDialog(uid, m) {
  const i = wounds && wounds.get(uid);
  if (!i) return;
  const amt = h("input", { type: "number", min: "1", max: "99", value: "1", class: "wounds-in" });
  const apply = (sign) => {
    const n = Math.max(0, Math.round(Number(amt.value) || 0));
    if (!n) return;
    const cur = wounds.get(uid).cur;
    wounds.setCur(uid, cur + sign * n).catch((e) => toast("Nie zapisano: " + e.message, "err"));
  };
  const dlg = h("dialog", { class: "parchment-dialog wounds-dialog" },
    h("h2", {}, ico("serce"), h("span", { class: "hp-title", text: "Żywotność: " + (m.char || m.player) })),
    h("p", { class: "muted", text: "Maksimum " + i.max + " (z karty postaci). Bonus Wytrzymałości " + i.BWt + "." }),
    h("div", { class: "row" }, amt,
      h("button", { type: "button", class: "btn danger", onclick: () => apply(-1) }, "− Rany"),
      h("button", { type: "button", class: "btn", onclick: () => apply(1) }, "+ Leczenie"),
      h("button", { type: "button", class: "btn ghost", onclick: () => wounds.setCur(uid, i.max).catch(() => {}) }, "Pełna")),
    h("div", { class: "row end" }, h("button", { type: "button", class: "btn primary", onclick: () => dlg.close() }, "Gotowe")));
  const upd = () => { const x = wounds && wounds.get(uid); if (x) dlg.querySelector(".hp-title").textContent = "Żywotność: " + (m.char || m.player) + " — " + x.cur + " / " + x.max; };
  wounds.addEventListener("change", upd);
  dlg.addEventListener("close", () => { if (wounds) wounds.removeEventListener("change", upd); dlg.remove(); });
  hostDoc().body.append(dlg);
  upd();
  dlg.showModal();
}

function startComms() {
  messages = new Messages(fb, session);
  comms = createComms($("comms"), {
    session, messages, historyEl: $("history"),
    onUnreadChange: () => { if (view === "session") renderSeats(); },
  });
  messages.addEventListener("private", (e) => {
    const { msg, fresh } = e.detail;
    if (!fresh) return;
    messageSound();
    toast("Nowa prywatna wiadomość od: " + msg.fromName);
    ping("Stół do kości", "Nowa prywatna wiadomość od: " + msg.fromName);
  });
  messages.addEventListener("chat", (e) => {
    const m = messages.chat.find((x) => x.id === e.detail.id);
    if (e.detail.fresh && m && m.uid !== session.uid && comms.tab !== "chat") toast((m.char || m.name) + ": " + m.text.slice(0, 80));
  });
  messages.start();
}

function canMessage(uid) {
  if (!session || uid === session.uid || !session.members[uid]) return false;
  return session.isGM || uid === session.meta?.gm;
}

// Komunikaty systemowe ze zmian w drużynie (dołączenia, wyjścia, GM, sesja).
let lastMembers = null;
let lastGM = null;
function trackSystem() {
  if (!session || !comms) return;
  const now = Object.keys(session.members);
  if (lastMembers) {
    let joined = false;
    for (const u of now) if (!lastMembers.has(u)) { comms.system("Dołącza: " + nameOf(session.members[u]) + ".", "join"); joined = true; }
    if (joined) joinSound();
    for (const [u, name] of lastMembers) if (!session.members[u]) comms.system("Opuszcza kampanię: " + (name || "gracz") + ".", "leave");
  }
  lastMembers = new Map(now.map((u) => [u, nameOf(session.members[u])]));
  const gm = session.meta?.gm;
  if (lastGM && gm && gm !== lastGM) comms.system("Mistrzem Gry jest teraz " + nameOf(session.members[gm]) + ".", "gm");
  lastGM = gm;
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

$("notesBtn").addEventListener("click", () => { if (session) { pageSound(); openPlayerNotes(fb, session); } });
$("sheetBtn").addEventListener("click", (e) => {
  if (!session) return;
  const withChars = sortedMembers(session).filter(([, m]) => !m.noChar);
  if (!session.isGM) { openSheetWindow(session.uid); return; }
  if (!withChars.length) { toast("Nikt w drużynie nie ma jeszcze postaci."); return; }
  popMenu(e.currentTarget, withChars.map(([uid, m]) => ({ label: (m.char || m.player) + (uid === session.uid ? " (Ty)" : " — " + m.player), onclick: () => openSheetWindow(uid) })));
});

$("lockBtn").addEventListener("click", () => {
  if (!session) return;
  if (!session.isGM) { toast(session.rollBlocked() ? lockText(session.rollBlocked()) : "Rzuty są odblokowane."); return; }
  const on = !(session.locks && session.locks.all);
  session.setLockAll(on)
    .then(() => toast(on ? "Zablokowano rzuty graczy. Ty nadal możesz rzucać." : "Gracze mogą znowu rzucać."))
    .catch((e) => toast(e.message, "err"));
});
$("npcHomeBtn").addEventListener("click", () => { pageSound(); openNpcLibrary(npcActions); });
$("mapsHomeBtn").addEventListener("click", () => { pageSound(); openMapWindow({ fb, session: null, npc: npcActions }); });
$("mapBtn").addEventListener("click", () => { if (session) { pageSound(); openMapWindow({ fb, session, npc: npcActions }); } });
$("spellsBtn").addEventListener("click", () => {
  if (!session) return;
  pageSound();
  openSpells({ store: new SheetStore(fb, session.sheetPath(session.uid)), roll: rollSpellTest, toast });
});
$("astroBtn").addEventListener("click", () => { if (session) openAstro(fb, session); });
$("ambientBtn").addEventListener("click", () => { if (session) openAmbientPanel(session, ambient); });

// Nastroje dźwiękowe: silnik gra pętle, pasek pokazuje, co gra, a dymek prosi o kliknięcie,
// gdy przeglądarka nie pozwala jeszcze odtworzyć dźwięku.
const ambientGesture = h("button", { type: "button", class: "amb-gesture", hidden: true, onclick: () => ambient.unlock() }, "♪ Kliknij, aby słyszeć nastrój stołu");
document.body.append(ambientGesture);
const ambient = createAmbient({ onNeedGesture: (need) => { ambientGesture.hidden = !need; } });
function renderAmbient() {
  const label = session ? ambientLabel(session.ambient) : "";
  const b = $("ambientBtn");
  b.classList.toggle("playing", !!label);
  b.title = label ? "Nastroje: gra " + label : "Nastroje (cisza)";
  $("ambientNow").textContent = !label ? "" : label.includes("♪") ? label : "♪ " + label; // muzyka ma już nutkę w nazwie
  $("ambientNow").hidden = !label;
  if (!label) ambientGesture.hidden = true;
}

$("gmToolsBtn").addEventListener("click", (e) => {
  if (!session || !session.isGM) return;
  popMenu(e.currentTarget, [
    { label: "Test grupowy…", icon: "druzyna", onclick: startGroupTest },
    { label: "Test przeciwstawny…", icon: "szala", onclick: startOpposedTest },
    { label: "Wiadomość do kilku graczy…", icon: "list", onclick: () => comms && comms.compose([]) },
    { label: "Postacie niezależne…", icon: "pion", onclick: () => { pageSound(); openNpcLibrary(npcActions); } },
    { label: "Obrazki dla graczy…", icon: "zwoj", onclick: () => { pageSound(); openPictures(fb, session); } },
    { label: "Notatki Mistrza Gry", icon: "ksiega", onclick: () => { pageSound(); openGmNotes(fb, session); } },
  ]);
});

$("tableBtn").addEventListener("click", () => {
  const dlg = h("dialog", { class: "parchment-dialog" });
  dlg.append(h("h2", {}, ico("stol"), "Wygląd stołu"), h("p", { class: "muted", text: "Widzą go wszyscy gracze. Zmieniać może tylko Mistrz Gry." }),
    tablePicker(() => dlg.close()),
    h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Zamknij")));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg);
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
document.querySelectorAll(".settings-btn").forEach((b) => b.addEventListener("click", () => openSettings({ account, ambient, onAmbient: renderAmbient, onSkins: openSkins, onLogout: () => $("logoutBtn").click() })));
$("picBtn").addEventListener("click", () => { const p = session && currentPicture(); if (p) { pageSound(); showPicture(p); } });

setPlayerActions({
  openSheet: (uid) => openSheetWindow(uid),
  // pasek Żywotności pod portretem: tylko własny, GM widzi wszystkie
  hpBar: (uid, m) => {
    const i = wounds && wounds.get(uid);
    if (!i) return null;
    const pct = i.cur / i.max;
    const bar = h("button", { type: "button", class: "hp-bar" + (i.cur <= 0 ? " down" : ""), title: "Żywotność " + i.cur + " / " + i.max + " (widzisz " + (uid === session.uid ? "Ty i Mistrz Gry" : "tylko Ty jako Mistrz Gry") + "). Kliknij, by zmienić.", onclick: (e) => { e.stopPropagation(); openWoundsDialog(uid, m); } },
      h("i", { style: "width:" + Math.round(pct * 100) + "%;background:" + (pct > 0.5 ? "#5e9a2e" : pct > 0.25 ? "#d9a62a" : "#b3241a") }),
      h("span", { text: "♥ " + i.cur + " / " + i.max }));
    return bar;
  },
  statusStrip: (uid, m) => (statuses ? statusStrip(statuses, uid, () => openStatusDialog(statuses, uid, m.char || m.player)) : null),
  openStatus: (uid, m) => statuses && openStatusDialog(statuses, uid, m.char || m.player),
  unread: (uid) => (messages ? messages.unreadFrom(uid) : 0),
  canMessage,
  message: (uid) => { if (comms) comms.openPrivate(uid); },
});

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
  window.__kosci = { fb, account, sheetViews, highlightFor, afterSettle, doTest, performRequest, rerollTest, startGroupTest, startOpposedTest, historyRolls, get rolls() { return rolls; }, get table() { return table; }, get comms() { return comms; }, get messages() { return messages; }, get session() { return session; }, get statuses() { return statuses; } }; // do testów w konsoli
  const params = new URL(location.href).searchParams;
  const code = params.get("lobby") || params.get("pokoj");
  if (code && normalizeCode(code).length >= 3) pendingCode = normalizeCode(code);
  // stare, anonimowe logowanie z poprzedniej wersji stołu nie jest kontem: wyloguj
  if (fb.user && fb.user.isAnonymous && !localStorage.getItem("kosci.allowGuest")) await account.logout();
  if (await account.load()) afterLogin();
  else showAuth(pendingCode ? "Zaloguj się, żeby dołączyć do kampanii " + pendingCode.toUpperCase() + "." : "");
})();
