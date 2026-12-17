// Karty graczy: portret, imię postaci, gracz, status połączenia, korona GM, gotowość.
// Używane w lobby (duże karty) i przy stole (panele po boku). Kliknięcie otwiera menu GM.

import { h, crownSVG, popMenu, confirmBox, toast } from "./dom.js";
import { portraitURL, raceName } from "../portraits.js";

const STATUS_TEXT = { online: "online", reconnecting: "łączy się ponownie", offline: "offline" };

export function sortedMembers(session) {
  return Object.entries(session.members).sort((a, b) => {
    if (a[0] === session.meta?.gm) return -1;
    if (b[0] === session.meta?.gm) return 1;
    return (a[1].joinedAt || 0) - (b[1].joinedAt || 0);
  });
}

// variant: "lobby" | "table"
export function playerCard(session, uid, m, variant, rollingUid) {
  const isGM = session.meta?.gm === uid;
  const status = session.statusOf(uid);
  const card = h("div", {
    class: ["player", variant, isGM ? "is-gm" : "", uid === session.uid ? "is-me" : "", rollingUid === uid ? "rolling" : "", status].join(" "),
    dataset: { uid },
    tabindex: "0",
    title: (m.char || m.player) + " — " + STATUS_TEXT[status],
  },
    h("div", { class: "portrait-frame" },
      h("img", { src: portraitURL(m.portrait), alt: "", draggable: "false" }),
      isGM ? crownSVG() : null,
      h("span", { class: "dot " + status, title: STATUS_TEXT[status] }),
      mailBadge(uid),
      variant === "table" && session.locks?.u?.[uid] && !isGM ? lockBadge() : null),
    h("div", { class: "player-text" },
      h("strong", { class: "char", text: m.char || "Bezimienny" }),
      h("span", { class: "who", text: m.player + (uid === session.uid ? " (ty)" : "") }),
      variant === "lobby" ? h("span", { class: "race", text: raceName(m.race) + (isGM ? " · Mistrz Gry" : "") }) : null,
      variant === "table" && !m.noChar && actions.hpBar ? actions.hpBar(uid, m) : null,
      variant === "table" && !m.noChar && actions.statusStrip ? actions.statusStrip(uid, m) : null),
    variant === "lobby" && !isGM
      ? h("span", { class: "ready-seal " + (m.ready ? "on" : ""), title: m.ready ? "Gotów" : "Jeszcze się szykuje" }, m.ready ? "Gotów" : "…")
      : null);
  card.addEventListener("click", () => openPlayerMenu(session, uid, m, card));
  card.addEventListener("contextmenu", (e) => { e.preventDefault(); openPlayerMenu(session, uid, m, card); });
  card.addEventListener("keydown", (e) => { if (e.key === "Enter") openPlayerMenu(session, uid, m, card); });
  return card;
}

// Akcje dostarczane przez app.js (np. otwarcie karty postaci).
const actions = { hpBar: null, openSheet: null, unread: () => 0, canMessage: () => false, message: null, statusStrip: null, openStatus: null };
export function setPlayerActions(a) { Object.assign(actions, a); }

// Kłódka przy portrecie: Mistrz Gry zablokował rzuty tego gracza.
function lockBadge() {
  const b = h("span", { class: "lock-badge", title: "Rzuty zablokowane przez Mistrza Gry" });
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><rect x="4.5" y="10.5" width="15" height="10.5" rx="2" fill="currentColor"/></svg>';
  return b;
}

// Koperta przy portrecie: nieprzeczytane prywatne wiadomości od tego gracza.
function mailBadge(uid) {
  const n = actions.unread(uid);
  if (!n) return null;
  const b = h("button", { type: "button", class: "mail-badge", title: "Nieprzeczytane wiadomości: " + n }, "✉", h("b", { text: String(n) }));
  b.addEventListener("click", (e) => { e.stopPropagation(); if (actions.message) actions.message(uid); });
  return b;
}

function openPlayerMenu(session, uid, m, anchor) {
  const items = [];
  if (actions.message && actions.canMessage(uid)) {
    items.push({ label: "Wyślij prywatną wiadomość", icon: "list", onclick: () => actions.message(uid) });
  }
  const canSee = !m.noChar && (uid === session.uid || session.isGM);
  if (canSee && actions.openSheet) {
    items.push({ icon: "ksiega", label: uid === session.uid ? "Moja karta postaci" : "Karta postaci (edycja, zlecanie testów)", onclick: () => actions.openSheet(uid) });
  }
  if (!m.noChar && actions.openStatus && session.state === "session") {
    items.push({ icon: "bandaz", label: (uid === session.uid || session.isGM) ? "Stany i rany krytyczne…" : "Stany i rany krytyczne (podgląd)", onclick: () => actions.openStatus(uid, m) });
  }
  if (session.isGM && uid !== session.uid) {
    const locked = !!session.locks?.u?.[uid];
    items.push({
      label: locked ? "🔓 Odblokuj rzuty gracza" : "🔒 Zablokuj rzuty gracza",
      onclick: () => session.setLockUser(uid, !locked)
        .then(() => toast(locked ? m.player + " może znowu rzucać." : "Zablokowano rzuty: " + m.player + "."))
        .catch((e) => toast(e.message, "err")),
    });
    items.push({
      label: "Przekaż status GM", icon: "korona",
      onclick: async () => {
        if (!(await confirmBox("Przekazać rolę Mistrza Gry graczowi " + m.player + "?", "Przekaż"))) return;
        session.transferGM(uid).then(() => toast("Mistrzem Gry jest teraz " + m.player)).catch((e) => toast(e.message, "err"));
      },
    });
    items.push({
      label: "Usuń z kampanii", icon: "drzwi",
      danger: true,
      onclick: async () => {
        if (!(await confirmBox("Usunąć " + m.player + " z kampanii? Nie da się już wrócić tym zaproszeniem.", "Usuń"))) return;
        session.kick(uid).catch((e) => toast(e.message, "err"));
      },
    });
  }
  if (!session.isGM && uid === session.meta?.gm && session.canClaimGM()) {
    items.push({
      label: "Przejmij rolę GM (GM nieobecny)", icon: "korona",
      onclick: () => session.claimGM().then(() => toast("Masz teraz rolę Mistrza Gry")).catch(() => toast("Nie udało się przejąć roli", "err")),
    });
  }
  if (items.length) popMenu(anchor, items);
}
