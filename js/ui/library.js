// Półka z folderami dla map i kart BN: karty z obrazkiem, szukanie, przeciąganie między folderami.

import { h, confirmBox, popMenu, hostDoc } from "./dom.js";

const byName = (a, b) => String(a).localeCompare(String(b), "pl", { numeric: true });
const states = {}; // rodzaj → { closed: zwinięte foldery, find: szukany tekst }

export function askName(title, value, ok, done, max = 40) {
  const input = h("input", { type: "text", maxlength: String(max), value });
  const dlg = h("dialog", { class: "parchment-dialog map-form" }, h("h2", { text: title }),
    h("form", { onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { dlg.close(); done(v); } } }, h("label", {}, h("span", { text: "Nazwa" }), input),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"), h("button", { type: "submit", class: "btn primary" }, ok))));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg); dlg.showModal(); input.select();
}

// Wybór folderu dla jednej rzeczy (także nowego).
export function pickFolder({ id, name, index, folders, lib, err }) {
  const input = h("input", { type: "text", maxlength: "40", placeholder: "Nazwa nowego folderu" });
  const go = async (f) => { dlg.close(); try { await lib.move(id, f); } catch (e) { err(e); } };
  const cur = (index[id] || {}).f || "";
  const dlg = h("dialog", { class: "parchment-dialog map-form" }, h("h2", { text: "Przenieś „" + name + "”" }),
    h("div", { class: "map-list" }, ...[["", "Bez folderu"], ...Object.entries(folders).map(([k, f]) => [k, f.n])].map(([k, t]) => h("button", { type: "button", class: "map-row" + (cur === k ? " on" : ""), onclick: () => go(k) }, t))),
    h("form", { class: "map-newfolder", onsubmit: async (e) => { e.preventDefault(); if (input.value.trim()) { try { go(await lib.addFolder(input.value.trim())); } catch (x) { err(x); } } } }, input, h("button", { type: "submit", class: "btn" }, "Nowy folder")),
    h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj")));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg); dlg.showModal();
}

// a: { kind, index, folders, lib, err, name(id), card(id) → { img, sub, on, tip }, open(id), menu(id), create(folder),
//      folderMenu(folder, ids) (dodatkowe pozycje), words: { add, short, find, empty, none, drop, kept } }
export function libraryView(el, a) {
  const { index, folders, lib, err, words: w } = a, s = states[a.kind] || (states[a.kind] = { closed: new Set(), find: "" });
  const again = () => libraryView(el, a);
  const q = s.find.trim().toLowerCase();
  const ids = Object.keys(index).filter((id) => !q || String(a.name(id)).toLowerCase().includes(q)).sort((x, y) => byName(a.name(x), a.name(y)));

  const card = (id) => {
    const c = a.card(id);
    return h("div", { class: "map-card" + (c.on ? " on" : ""), draggable: "true", title: c.tip,
      ondragstart: (e) => { e.dataTransfer.setData("text/plain", a.kind + ":" + id); e.dataTransfer.effectAllowed = "move"; } },
      h("button", { type: "button", class: "map-card-open", onclick: () => a.open(id) },
        h("span", { class: "map-card-img" }, c.img ? h("img", { src: c.img, alt: "", draggable: "false", loading: "lazy" }) : h("span", { class: "map-card-none", text: "bez podglądu" })),
        h("b", { text: a.name(id) }), h("small", { text: c.sub })),
      h("button", { type: "button", class: "map-card-more", title: "Więcej", "aria-label": "Więcej", onclick: (e) => popMenu(e.currentTarget, a.menu(id)) }, "⋯"));
  };

  const drop = (fid) => ({
    ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add("over"); },
    ondragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("over"); },
    ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove("over"); const d = e.dataTransfer.getData("text/plain"); if (d.startsWith(a.kind + ":")) lib.move(d.slice(a.kind.length + 1), fid).catch(err); },
  });
  const section = (fid, name) => {
    const list = ids.filter((id) => (folders[index[id].f] ? index[id].f : "") === fid);
    if (q && !list.length) return null;
    const shut = s.closed.has(fid) && !q;
    const more = [...(a.folderMenu ? a.folderMenu(fid, list) : []), ...(fid ? [
      { label: "Zmień nazwę", onclick: () => askName("Nazwa folderu", name, "Zapisz", (v) => lib.renameFolder(fid, v).catch(err)) },
      { label: "Usuń folder", danger: true, onclick: async () => { if (await confirmBox("Usunąć folder „" + name + "”? " + w.kept, "Usuń folder")) lib.removeFolder(fid, index).catch(err); } }] : [])];
    return h("section", { class: "map-folder" + (shut ? " shut" : ""), ...drop(fid) },
      h("header", {},
        h("button", { type: "button", class: "map-folder-name", "aria-expanded": String(!shut), onclick: () => { if (s.closed.has(fid)) s.closed.delete(fid); else s.closed.add(fid); again(); } }, h("i", { text: shut ? "▸" : "▾" }), name, h("small", { text: String(list.length) })),
        h("span", { class: "spacer" }),
        h("button", { type: "button", class: "btn small", onclick: () => a.create(fid) }, w.short),
        more.length ? h("button", { type: "button", class: "btn small", title: "Folder", "aria-label": "Folder: więcej", onclick: (e) => popMenu(e.currentTarget, more) }, "⋯") : null),
      shut ? null : list.length ? h("div", { class: "map-cards" }, ...list.map(card)) : h("p", { class: "map-hint", text: w.drop }));
  };

  const input = h("input", { type: "search", placeholder: w.find, value: s.find, oninput: (e) => { s.find = e.target.value; again(); const n = el.querySelector("input[type=search]"); n.focus(); n.setSelectionRange(s.find.length, s.find.length); } });
  const fs = Object.entries(folders).sort((x, y) => byName(x[1].n, y[1].n));
  const loose = ids.some((id) => !folders[index[id].f]);
  const top = el.scrollTop;
  el.replaceChildren(...[
    h("div", { class: "map-lib-bar" }, h("button", { type: "button", class: "btn primary", onclick: () => a.create() }, w.add),
      h("button", { type: "button", class: "btn", onclick: () => askName("Nowy folder", "", "Utwórz", (v) => lib.addFolder(v).catch(err)) }, "Nowy folder"), h("span", { class: "spacer" }), input),
    !Object.keys(index).length && !fs.length ? h("p", { class: "map-lib-empty", text: w.empty }) : null,
    ...fs.map(([id, f]) => section(id, f.n)),
    loose || (fs.length && !q) ? section("", "Bez folderu") : null,
    q && !ids.length ? h("p", { class: "map-lib-empty", text: w.none }) : null,
  ].filter(Boolean));
  el.scrollTop = top;
}
