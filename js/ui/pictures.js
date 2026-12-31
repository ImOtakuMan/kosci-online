// Okno „Obrazki dla graczy” (Mistrz Gry) i okno z pokazanym obrazkiem (gracz).

import { h, hostDoc, toast, confirmBox, popMenu, ico } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { uiZoom } from "./scale.js";
import { PictureLibrary, readPicture, safeImage, NAME_MAX } from "../pictures.js";
import { PAWNS } from "../map/catalog.js";
import { nameOf } from "../messages.js";

// Gotowe portrety: te same postacie co pionki na mapie, w większym rozmiarze.
const READY = PAWNS.map((p) => ({ id: "g_" + p.id, name: p.name, img: "assets/obrazki/" + p.id + ".jpg", foe: !!p.foe }));

// ---------- gracz ----------

export function showPicture(rec) {
  const src = safeImage(rec && rec.img);
  if (!src) return;
  const name = String(rec.name || "").slice(0, NAME_MAX), title = name || "Obrazek od Mistrza Gry";
  const img = h("img", { src, alt: name || "Obrazek", draggable: "false" });
  const body = h("div", { class: "pic-view" }, img, name ? h("b", { text: name }) : null);
  const win = getWindow("pic");
  if (win) { win.body.replaceChildren(body); win.setTitle(title); if (win.minimized) win.restore(); else win.front(); return; }
  // rozmiar okna według proporcji obrazka
  const open = () => {
    if (getWindow("pic")) return;
    const z = uiZoom(), k = Math.min((innerWidth / z) * 0.62 / img.naturalWidth, (innerHeight / z) * 0.74 / img.naturalHeight);
    openWindow({ id: "pic", title, icon: "zwoj", body, width: Math.max(300, Math.round(img.naturalWidth * k) + 24), height: Math.max(260, Math.round(img.naturalHeight * k) + (name ? 92 : 58)) });
  };
  if (img.complete && img.naturalWidth) open(); else img.addEventListener("load", open, { once: true });
}

// ---------- Mistrz Gry ----------

export function openPictures(fb, session) {
  if (getWindow("pictures")) { getWindow("pictures").restore(); return; }
  const lib = new PictureLibrary(fb);
  let index = {}, loaded = false, tab = "mine", find = "", withName = true, busy = 0;
  const to = new Set(); // pusty = wszyscy
  const err = (e) => toast(e && e.message ? e.message : "Nie udało się.", "err");
  const others = () => Object.entries(session.members).filter(([u]) => u !== session.uid);

  const now = h("div", { class: "pic-now" }), who = h("div", { class: "pic-who" }), grid = h("div", { class: "pic-grid" }), tabs = h("div", { class: "s-tabs" });
  const file = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: () => { addFiles([...file.files]); file.value = ""; } });
  const search = h("input", { type: "search", placeholder: "Szukaj…", "aria-label": "Szukaj obrazka", oninput: () => { find = search.value.trim().toLowerCase(); renderGrid(); } });
  const named = h("input", { type: "checkbox", onchange: () => { withName = named.checked; } });
  named.checked = true;
  const root = h("div", { class: "pics", tabindex: "-1" }, now,
    h("div", { class: "pic-bar" }, h("button", { type: "button", class: "btn primary", onclick: () => file.click() }, "+ Dodaj obrazki"), file, h("span", { class: "muted", text: "albo przeciągnij plik lub wklej (Ctrl+V)" }), h("span", { class: "spacer" }), search),
    who, tabs, grid);

  async function addFiles(files) {
    const pics = files.filter((f) => f.type.startsWith("image/"));
    if (!pics.length) { if (files.length) toast("To nie jest obrazek.", "err"); return; }
    tab = "mine"; busy += pics.length; renderTabs(); renderGrid();
    for (const f of pics) {
      try { await lib.add((f.name || "Obrazek").replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Obrazek", await readPicture(f)); } catch (e) { err(e); }
      busy--; renderGrid();
    }
  }
  root.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); root.classList.add("over"); } });
  root.addEventListener("dragleave", (e) => { if (!root.contains(e.relatedTarget)) root.classList.remove("over"); });
  root.addEventListener("drop", (e) => { e.preventDefault(); root.classList.remove("over"); addFiles([...e.dataTransfer.files]); });
  root.addEventListener("paste", (e) => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addFiles(f); } });

  const image = (p) => (p.img ? Promise.resolve(p.img) : lib.get(p.id));
  async function send(p) {
    try {
      const img = safeImage(await image(p));
      if (!img) throw new Error("Nie udało się wczytać tego obrazka.");
      const uids = [...to].filter((u) => session.members[u]);
      await session.showPicture({ id: p.id, img, name: withName ? p.name : null }, uids);
      toast("Pokazano: " + p.name + (uids.length ? " (" + uids.map((u) => nameOf(session.members[u])).join(", ") + ")." : ", wszystkim graczom."));
    } catch (e) { err(e); }
  }
  async function preview(p) {
    const img = safeImage(await image(p).catch(() => null));
    if (!img) { err(new Error("Nie udało się wczytać tego obrazka.")); return; }
    const dlg = h("dialog", { class: "parchment-dialog pic-dialog" }, h("h2", { text: p.name }), h("img", { src: img, alt: p.name }),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Zamknij"), h("button", { type: "button", class: "btn primary", onclick: () => { dlg.close(); send(p); } }, "Pokaż graczom")));
    dlg.addEventListener("close", () => dlg.remove());
    hostDoc().body.append(dlg); dlg.showModal();
  }
  function rename(p) {
    const input = h("input", { type: "text", maxlength: String(NAME_MAX), value: p.name });
    const dlg = h("dialog", { class: "parchment-dialog map-form" }, h("h2", { text: "Nazwa obrazka" }),
      h("form", { onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { dlg.close(); lib.rename(p.id, v).catch(err); } } }, h("label", {}, h("span", { text: "Nazwa" }), input),
        h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"), h("button", { type: "submit", class: "btn primary" }, "Zapisz"))));
    dlg.addEventListener("close", () => dlg.remove());
    hostDoc().body.append(dlg); dlg.showModal(); input.select();
  }

  function renderTabs() {
    tabs.replaceChildren(...[["mine", "Moje obrazki"], ["foes", "Potwory"], ["people", "Postacie"]].map(([id, t]) => h("button", { type: "button", class: tab === id ? "on" : "", onclick: () => { tab = id; renderTabs(); renderGrid(); } }, t)));
  }
  function renderGrid() {
    const list = (tab === "mine" ? Object.entries(index).map(([id, p]) => ({ id, name: String(p.n || "Obrazek"), th: safeImage(p.th), ts: p.ts || 0 })).sort((a, b) => b.ts - a.ts) : READY.filter((p) => p.foe === (tab === "foes")))
      .filter((p) => !find || p.name.toLowerCase().includes(find));
    grid.replaceChildren(...list.map((p) => h("div", { class: "pic-card" },
      h("button", { type: "button", class: "pic-open", title: "Podgląd (widzisz go tylko Ty)", onclick: () => preview(p) }, h("img", { src: p.th || p.img || "", alt: "", loading: "lazy", draggable: "false" }), h("b", { text: p.name })),
      h("div", { class: "pic-acts" }, h("button", { type: "button", class: "btn small primary", onclick: () => send(p) }, "Pokaż"),
        tab === "mine" ? h("button", { type: "button", class: "btn small", title: "Więcej", "aria-label": "Więcej", onclick: (e) => popMenu(e.currentTarget, [
          { label: "Zmień nazwę", onclick: () => rename(p) },
          { label: "Usuń", danger: true, onclick: async () => { if (await confirmBox("Usunąć obrazek „" + p.name + "” ze zbioru?", "Usuń")) lib.remove(p.id).catch(err); } }]) }, "⋯") : null))));
    if (busy) grid.prepend(h("p", { class: "muted pic-empty", text: "Dodaję obrazki…" }));
    else if (!list.length) grid.append(h("p", { class: "muted pic-empty", text: find ? "Nic nie pasuje do szukanej nazwy." : loaded ? "Nie masz jeszcze żadnych obrazków. Dodaj ilustracje potworów, miejsc albo listów. Gracze zobaczą je dopiero, gdy klikniesz „Pokaż”." : "Wczytuję…" }));
  }
  function renderWho() {
    for (const u of [...to]) if (!session.members[u]) to.delete(u);
    const list = others();
    who.replaceChildren(h("span", { class: "field-label", text: "Komu pokazać" }),
      h("button", { type: "button", class: "pic-chip" + (to.size ? "" : " on"), onclick: () => { to.clear(); renderWho(); } }, "Wszyscy"),
      ...list.map(([u, m]) => h("button", { type: "button", class: "pic-chip" + (to.has(u) ? " on" : ""), "aria-pressed": String(to.has(u)), onclick: () => { if (to.has(u)) to.delete(u); else to.add(u); renderWho(); } }, nameOf(m))),
      h("span", { class: "spacer" }), h("label", { class: "check" }, named, " Pokaż nazwę"));
  }
  function renderNow() {
    const all = Object.entries(session.show || {}).filter(([, r]) => r && r.id);
    now.hidden = !all.length;
    now.replaceChildren(ico("zwoj"), h("div", { class: "pic-now-list" }, ...all.map(([u, r]) => h("span", {},
      h("b", { text: (READY.find((p) => p.id === r.id) || {}).name || (index[r.id] && index[r.id].n) || r.name || "Obrazek" }), " widzi: " + (u === "all" ? "wszyscy" : session.members[u] ? nameOf(session.members[u]) : "gracz spoza drużyny"),
      h("button", { type: "button", class: "btn small", onclick: () => session.hidePicture(u).catch(err) }, "Schowaj")))));
  }

  const offs = [lib.onIndex((i) => { index = i; loaded = true; renderGrid(); renderNow(); })];
  let members = "";
  const onChange = () => { const k = others().map(([u, m]) => u + nameOf(m)).join("|"); if (k !== members) { members = k; renderWho(); renderNow(); } };
  for (const [ev, fn] of [["change", onChange], ["show", renderNow]]) { session.addEventListener(ev, fn); offs.push(() => session.removeEventListener(ev, fn)); }
  renderTabs(); renderGrid(); onChange(); renderWho(); renderNow();
  openWindow({ id: "pictures", title: "Obrazki dla graczy", icon: "zwoj", body: root, width: 860, height: 660, onClose: () => offs.forEach((f) => f()) });
  root.focus();
}
