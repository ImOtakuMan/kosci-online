// Panel komunikacji obok stołu: zakładki Rzuty, Czat, Prywatne i System.
// Rzuty to dotychczasowa kronika (ol#history), reszta korzysta z messages.js.

import { h, hostDoc, toast } from "./dom.js";
import { fmtTime } from "./history.js";
import { nameOf, MAX_TEXT } from "../messages.js";
import { portraitURL } from "../portraits.js";

const TABS = [["rolls", "Rzuty"], ["chat", "Czat"], ["private", "Prywatne"], ["system", "System"]];

// opts: { session, messages, historyEl, onUnreadChange() }
export function createComms(root, opts) {
  const { session, messages } = opts;
  let tab = "rolls";
  let peer = null; // z kim rozmowa w zakładce Prywatne
  const badges = {};
  const seenChat = { n: 0 };
  const systemLog = [];
  let systemUnseen = 0;

  const tabBar = h("div", { class: "comm-tabs", role: "tablist" });
  const panes = {
    rolls: h("div", { class: "comm-pane rolls" }, opts.historyEl),
    chat: h("div", { class: "comm-pane chat" }),
    private: h("div", { class: "comm-pane private" }),
    system: h("div", { class: "comm-pane system" }),
  };

  // ---------- czat ----------
  const chatList = h("ol", { class: "msg-list" });
  const chatIn = h("textarea", { rows: "2", maxlength: String(MAX_TEXT), placeholder: "Napisz do całej drużyny… (Enter wysyła)" });
  const chatForm = h("form", { class: "msg-form", onsubmit: (e) => { e.preventDefault(); sendChat(); } }, chatIn, h("button", { type: "submit", class: "btn small primary" }, "Wyślij"));
  chatIn.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(); } });
  panes.chat.append(chatList, chatForm);
  function sendChat() {
    const t = chatIn.value;
    if (!t.trim()) return;
    messages.sendChat(t).then(() => { chatIn.value = ""; }).catch((e) => toast("Nie wysłano: " + e.message, "err"));
  }

  // ---------- prywatne ----------
  const peers = h("div", { class: "peer-list" });
  const threadBox = h("ol", { class: "msg-list thread" });
  const privIn = h("textarea", { rows: "2", maxlength: String(MAX_TEXT), placeholder: "Prywatna wiadomość… (Enter wysyła)" });
  const privHead = h("div", { class: "thread-head" });
  const privForm = h("form", { class: "msg-form", onsubmit: (e) => { e.preventDefault(); sendPrivate(); } }, privIn, h("button", { type: "submit", class: "btn small primary" }, "Wyślij"));
  privIn.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendPrivate(); } });
  const multiBtn = h("button", { type: "button", class: "btn small", onclick: () => compose([]) }, "Do kilku graczy…");
  panes.private.append(h("div", { class: "peer-col" }, peers, multiBtn), h("div", { class: "thread-col" }, privHead, threadBox, privForm));
  function sendPrivate() {
    const t = privIn.value;
    if (!t.trim() || !peer) return;
    messages.sendPrivate([peer], t).then(() => { privIn.value = ""; }).catch((e) => toast("Nie wysłano: " + e.message, "err"));
  }

  // ---------- system ----------
  const sysList = h("ol", { class: "msg-list system" });
  panes.system.append(sysList);

  root.replaceChildren(tabBar, ...Object.values(panes));

  function peerOptions() {
    const gm = session.meta?.gm;
    return Object.entries(session.members)
      .filter(([uid]) => uid !== session.uid && (session.isGM || uid === gm))
      .sort((a, b) => (a[0] === gm ? -1 : b[0] === gm ? 1 : (a[1].joinedAt || 0) - (b[1].joinedAt || 0)));
  }

  function renderTabs() {
    tabBar.replaceChildren(...TABS.map(([id, label]) => {
      const n = id === "private" ? messages.unread().length : id === "chat" ? Math.max(0, messages.chat.length - seenChat.n) : id === "system" ? systemUnseen : 0;
      badges[id] = n;
      return h("button", { type: "button", role: "tab", class: "comm-tab" + (tab === id ? " on" : ""), "data-tab": id, "aria-selected": tab === id ? "true" : "false", onclick: () => setTab(id) },
        label, n && tab !== id ? h("span", { class: "comm-badge", text: n > 99 ? "99+" : String(n) }) : null);
    }));
    for (const [id, el] of Object.entries(panes)) el.hidden = id !== tab;
  }

  function setTab(id) {
    tab = id;
    if (id === "chat") seenChat.n = messages.chat.length;
    if (id === "system") systemUnseen = 0;
    if (id === "private") {
      const opts2 = peerOptions();
      if (!peer || !opts2.some(([u]) => u === peer)) {
        const withUnread = opts2.find(([u]) => messages.unreadFrom(u));
        peer = withUnread ? withUnread[0] : opts2[0] ? opts2[0][0] : null;
      }
    }
    render();
  }

  function msgItem(m, cls) {
    return h("li", { class: "msg " + cls },
      h("div", { class: "msg-meta" }, h("b", { text: m.who }), h("span", { class: "muted", text: " · " + fmtTime(m.ts) })),
      h("div", { class: "msg-text", text: m.text }));
  }

  function renderChat() {
    const stick = chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight < 40;
    chatList.replaceChildren(...(messages.chat.length
      ? messages.chat.map((m) => msgItem({ who: m.char ? m.char + " (" + m.name + ")" : m.name, ts: m.ts, text: m.text }, m.uid === session.uid ? "mine" : ""))
      : [h("li", { class: "empty", text: "Jeszcze nikt nic nie napisał." })]));
    if (stick || tab === "chat") chatList.scrollTop = chatList.scrollHeight;
  }

  function renderPrivate() {
    const list = peerOptions();
    peers.replaceChildren(...(list.length ? list.map(([uid, m]) => {
      const n = messages.unreadFrom(uid);
      return h("button", { type: "button", class: "peer" + (uid === peer ? " on" : ""), onclick: () => { peer = uid; render(); } },
        h("img", { src: portraitURL(m.portrait), alt: "" }),
        h("span", { class: "peer-name", text: nameOf(m) + (uid === session.meta?.gm ? " · GM" : "") }),
        n ? h("span", { class: "comm-badge", text: String(n) }) : null);
    }) : [h("p", { class: "muted", text: "Brak rozmówców." })]));
    multiBtn.hidden = !session.isGM;
    const m = peer && session.members[peer];
    privHead.textContent = m ? "Rozmowa z: " + nameOf(m) : "Wybierz rozmówcę";
    privForm.hidden = !m;
    const th = peer ? messages.thread(peer) : [];
    threadBox.replaceChildren(...(th.length
      ? th.map((x) => msgItem({ who: x.out ? "Ty" + (Object.keys(x.to).length > 1 ? " → " + x.toNames : "") : x.fromName, ts: x.ts, text: x.text }, x.out ? "mine" : ""))
      : [h("li", { class: "empty", text: m ? "Brak wiadomości. Nikt poza wami ich nie widzi." : "" })]));
    threadBox.scrollTop = threadBox.scrollHeight;
    if (tab === "private" && peer) {
      const unread = th.filter((x) => !x.read).map((x) => x.id);
      if (unread.length) messages.markRead(unread);
    }
  }

  function renderSystem() {
    sysList.replaceChildren(...(systemLog.length
      ? systemLog.slice().reverse().map((e) => h("li", { class: "sys " + (e.kind || "") }, h("span", { class: "muted", text: fmtTime(e.ts) + " " }), e.text))
      : [h("li", { class: "empty", text: "Tu pojawią się komunikaty stołu." })]));
  }

  function render() {
    if (tab === "chat") seenChat.n = messages.chat.length;
    renderTabs();
    if (tab === "chat") renderChat();
    if (tab === "private") renderPrivate();
    if (tab === "system") renderSystem();
    if (opts.onUnreadChange) opts.onUnreadChange();
  }

  // Okno wiadomości do kilku graczy (GM) albo do jednego, wybranego z menu portretu.
  function compose(preselected) {
    const list = peerOptions();
    const picked = new Set(preselected);
    const text = h("textarea", { rows: "5", maxlength: String(MAX_TEXT), placeholder: "Treść wiadomości" });
    const err = h("p", { class: "error", hidden: true });
    const boxes = list.map(([uid, m]) => {
      const cb = h("input", { type: "checkbox" });
      cb.checked = picked.has(uid);
      cb.addEventListener("change", () => (cb.checked ? picked.add(uid) : picked.delete(uid)));
      return h("label", { class: "check" }, cb, " " + nameOf(m));
    });
    const dlg = h("dialog", { class: "parchment-dialog compose-dialog" },
      h("h2", { text: "Prywatna wiadomość" }),
      h("p", { class: "muted", text: "Zobaczą ją tylko wybrane osoby." }),
      session.isGM && list.length > 1 ? h("div", { class: "row wrap" },
        h("button", { type: "button", class: "btn small ghost", onclick: () => { boxes.forEach((b) => { const cb = b.querySelector("input"); cb.checked = true; cb.dispatchEvent(new Event("change")); }); } }, "Zaznacz wszystkich")) : null,
      h("div", { class: "compose-to" }, ...boxes),
      text, err,
      h("div", { class: "row end" },
        h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
        h("button", { type: "button", class: "btn primary", onclick: () => {
          if (!picked.size) { err.textContent = "Wybierz odbiorcę."; err.hidden = false; return; }
          if (!text.value.trim()) { err.textContent = "Wpisz treść."; err.hidden = false; return; }
          messages.sendPrivate([...picked], text.value).then(() => { dlg.close(); toast("Wysłano wiadomość."); })
            .catch((e) => { err.textContent = e.message; err.hidden = false; });
        } }, "Wyślij")));
    dlg.addEventListener("close", () => dlg.remove());
    hostDoc().body.append(dlg);
    dlg.showModal();
    setTimeout(() => text.focus(), 0);
  }

  messages.addEventListener("chat", () => render());
  messages.addEventListener("private", () => render());

  render();
  return {
    render,
    setTab,
    compose,
    openPrivate(uid) { peer = uid; setTab("private"); setTimeout(() => privIn.focus(), 0); },
    system(text, kind = "") {
      systemLog.push({ text, kind, ts: Date.now() });
      if (systemLog.length > 200) systemLog.shift();
      if (tab !== "system") systemUnseen++;
      render();
    },
    get tab() { return tab; },
  };
}
