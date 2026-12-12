// Sterownik aplikacji: wybiera widok (start, tworzenie postaci, lobby, sesja)
// i łączy go z modułami logiki (session.js, rolls.js) oraz wyglądu (table.js, ui/*).

import { initFirebase } from "./firebase.js";
import { Session, normalizeCode, randomCode, GM_CLAIM_MS } from "./session.js";
import { RollService } from "./rolls.js";
import { Table } from "./table.js";
import { isSoundOn, setSound, ensureAudio } from "./sound.js";
import { h, $, toast, confirmBox } from "./ui/dom.js";
import { characterEditor, loadProfile, saveProfile } from "./ui/character.js";
import { playerCard, sortedMembers } from "./ui/players.js";
import { createTray } from "./ui/tray.js";
import { renderHistory, known, resultText, rollTitle, critClass } from "./ui/history.js";
import { openSkinPanel } from "./ui/skin-panel.js";

const LAST_KEY = "kosci.lastLobby";

let fb = null;
let session = null;
let rolls = null;
let view = "";

// ---------- widoki ----------

function show(name) {
  view = name;
  for (const v of ["landing", "setup", "lobby", "session"]) $(v).hidden = v !== name;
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

function fillCode() {
  document.querySelectorAll(".lobbyCode").forEach((el) => (el.textContent = session.code.toUpperCase()));
}

// ---------- ekran startowy ----------

function showLanding(message) {
  setUrl(null);
  const last = localStorage.getItem(LAST_KEY);
  const box = $("resumeBox");
  box.replaceChildren();
  if (last) {
    box.append(h("button", { type: "button", class: "btn resume", onclick: () => enterLobby(last) },
      "Wróć do lobby ", h("b", { text: last.toUpperCase() })));
  }
  const msg = $("landingMsg");
  msg.textContent = message || "";
  msg.hidden = !message;
  show("landing");
}

$("createBtn").addEventListener("click", async () => {
  let code = randomCode();
  for (let i = 0; i < 5; i++) {
    const snap = await fb.db.get(fb.ref("lobbies/" + code + "/meta"));
    if (!snap.exists()) break;
    code = randomCode();
  }
  enterLobby(code, true);
});

$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const code = normalizeCode($("joinCode").value);
  if (code.length < 3) {
    $("landingMsg").textContent = "Wpisz kod lobby (co najmniej 3 znaki).";
    $("landingMsg").hidden = false;
    return;
  }
  enterLobby(code);
});

// ---------- wejście do lobby ----------

async function enterLobby(rawCode, creating = false) {
  const code = normalizeCode(rawCode);
  closeSession();
  setLoading("Otwieram lobby " + code.toUpperCase() + "…");
  session = new Session(fb, code);
  setUrl(code);
  fillCode();
  try {
    const kicked = await fb.db.get(fb.ref("lobbies/" + code + "/kicked/" + fb.uid));
    if (kicked.exists()) throw new Error("GM usunął Cię z tego lobby.");
    const existing = await session.existingMember();
    if (existing) {
      await session.join({ ...loadProfile(), ...existing });
      afterJoin();
      return;
    }
    const meta = await fb.db.get(fb.ref("lobbies/" + code + "/meta"));
    showSetup(creating || !meta.exists());
  } catch (e) {
    console.error(e);
    session = null;
    showLanding(e.message || "Nie udało się wejść do lobby.");
  }
}

function showSetup(newLobby) {
  $("setupInfo").textContent = newLobby
    ? "Zakładasz nowe lobby, więc zostaniesz Mistrzem Gry. Możesz później przekazać tę rolę."
    : "Wybierz portret i imię postaci, a potem dołącz do drużyny.";
  const editor = characterEditor({
    profile: loadProfile(),
    submitLabel: newLobby ? "Załóż lobby" : "Dołącz do lobby",
    onSkin: () => openSkinPanel({ current: editor.profile().skin, onSave: (id) => editor.setSkin(id) }),
    onSubmit: async (profile) => {
      setLoading("Siadam przy stole…");
      try {
        await session.join(profile);
        afterJoin();
      } catch (e) {
        console.error(e);
        toast("Nie udało się dołączyć: " + e.message, "err");
        show("setup");
      }
    },
  });
  $("setupEditor").replaceChildren(editor.el);
  show("setup");
  editor.focus();
}

function afterJoin() {
  localStorage.setItem(LAST_KEY, session.code);
  rolls = new RollService(fb, session);
  wireSession();
  rolls.start();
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
  rolls = null;
  session = null;
  lobbyEditor = null;
  sessionBuilt = false;
  historyRolls.length = 0;
  seen.clear();
  if (table) table.clear();
}

function wireSession() {
  const s = session;
  s.addEventListener("change", () => { if (s === session) refresh(); });
  s.addEventListener("statechange", (e) => {
    if (s !== session) return;
    toast(e.detail === "session" ? "Mistrz Gry rozpoczął sesję!" : "Mistrz Gry zakończył sesję. Wracamy do lobby.");
    route();
  });
  s.addEventListener("gmchange", () => {
    if (s !== session) return;
    if (s.isGM) toast("Jesteś teraz Mistrzem Gry.");
    if (trayApi) trayApi.refresh();
  });
  s.addEventListener("kicked", () => {
    if (s !== session) return;
    localStorage.removeItem(LAST_KEY);
    closeSession();
    showLanding("Mistrz Gry usunął Cię z lobby.");
  });
  s.addEventListener("removed", () => {
    if (s !== session) return;
    closeSession();
    showLanding("Nie jesteś już w tym lobby.");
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
  if (view === "lobby") renderLobby();
  if (view === "session") renderSeats();
}

// ---------- lobby ----------

let lobbyEditor = null;

function showLobby() {
  if (!lobbyEditor) {
    const editor = characterEditor({
      profile: { ...loadProfile(), ...session.me },
      onChange: (p) => session.updateMe({ player: p.player, char: p.char, race: p.race, portrait: p.portrait, skin: p.skin }).catch((e) => toast(e.message, "err")),
      onSkin: () => openSkinPanel({ current: session.me.skin, onSave: (id) => editor.setSkin(id) }),
    });
    lobbyEditor = editor;
    $("lobbyEditor").replaceChildren(editor.el);
  }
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
        rollingTimer = setTimeout(() => { rollingUid = null; renderSeats(); }, 1200);
      },
      tag: (roll) => rollTitle(roll) + ": " + resultText(roll),
    });
  }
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
  $("endBtn").hidden = !session.isGM;
  renderSeats();
  table.resize();
}

function renderSeats() {
  if (view !== "session") return;
  $("seats").replaceChildren(...sortedMembers(session).map(([uid, m]) => playerCard(session, uid, m, "table", rollingUid)));
  $("endBtn").hidden = !session.isGM;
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
    h("span", { class: "what", text: roll.skill ? "Test k100 przeciw " + roll.skill : roll.expr }),
    h("span", { class: "total", text: isKnown ? resultText(roll) : "?" }));
  if (roll.mode === "hidden" && !isKnown) b.append(h("span", { class: "note", text: "wynik zna tylko Mistrz Gry" }));
  if (roll.mode === "private") b.append(h("span", { class: "note", text: "rzut prywatny" }));
  if (roll.mode === "hidden" && isKnown) b.append(h("span", { class: "note", text: "ukryty przed graczami" }));
  b.hidden = false;
  b.style.animation = "none";
  void b.offsetWidth;
  b.style.animation = "";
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
  if (table && table.current && table.current.roll.id === roll.id && !table.current.animating) showBanner(roll);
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

document.querySelectorAll(".leaveBtn").forEach((btn) => btn.addEventListener("click", async () => {
  const gmNote = session.isGM ? " Rola Mistrza Gry przejdzie na innego gracza." : "";
  if (!(await confirmBox("Opuścić lobby? Twoja postać zniknie z drużyny." + gmNote, "Opuść"))) return;
  const s = session;
  localStorage.removeItem(LAST_KEY);
  closeSession();
  await s.leave().catch(() => {});
  showLanding();
}));

document.querySelectorAll(".backBtn").forEach((btn) => btn.addEventListener("click", () => {
  closeSession();
  showLanding();
}));

$("endBtn").addEventListener("click", async () => {
  if (!(await confirmBox("Zakończyć sesję? Wszyscy wrócą do lobby, a kronika rzutów zostanie.", "Zakończ"))) return;
  session.endSession().catch((e) => toast(e.message, "err"));
});

$("skinBtn").addEventListener("click", () => openSkinPanel({
  current: session.me.skin,
  onSave: (id) => {
    const p = loadProfile();
    p.skin = id;
    saveProfile(p);
    session.updateMe({ skin: id }).then(() => trayApi && trayApi.refresh());
  },
}));

function renderSoundBtn() {
  $("soundBtn").textContent = isSoundOn() ? "🔊" : "🔈";
  $("soundBtn").title = isSoundOn() ? "Wycisz" : "Włącz dźwięk";
}
$("soundBtn").addEventListener("click", () => { setSound(!isSoundOn()); renderSoundBtn(); });
renderSoundBtn();

// ---------- start ----------

(async () => {
  try {
    fb = await initFirebase();
  } catch (e) {
    console.error(e);
    setLoading("Nie udało się połączyć z serwerem. Odśwież stronę za chwilę.");
    return;
  }
  const params = new URL(location.href).searchParams;
  const code = params.get("lobby") || params.get("pokoj");
  if (code && normalizeCode(code).length >= 3) enterLobby(code);
  else showLanding();
})();
