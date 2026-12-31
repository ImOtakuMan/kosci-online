// Biblioteka map Mistrza Gry: foldery, miniatury, szukanie. Mapę można przeciągnąć na inny folder.

import { h, confirmBox, popMenu, hostDoc } from "./dom.js";

const byName = (a, b) => String(a).localeCompare(String(b), "pl", { numeric: true });
const closed = new Set(); // zwinięte foldery
let find = "";

function askName(title, value, ok, done) {
  const input = h("input", { type: "text", maxlength: "40", value });
  const dlg = h("dialog", { class: "parchment-dialog map-form" }, h("h2", { text: title }),
    h("form", { onsubmit: (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { dlg.close(); done(v); } } }, h("label", {}, h("span", { text: "Nazwa" }), input),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"), h("button", { type: "submit", class: "btn primary" }, ok))));
  dlg.addEventListener("close", () => dlg.remove());
  hostDoc().body.append(dlg); dlg.showModal(); input.select();
}

export function libraryView(el, a) {
  const { index, folders, thumbs, lib, err } = a;
  const again = () => libraryView(el, a);
  const q = find.trim().toLowerCase();
  const ids = Object.keys(index).filter((id) => !q || String(index[id].name).toLowerCase().includes(q)).sort((x, y) => byName(index[x].name, index[y].name));

  const card = (id) => {
    const m = index[id];
    const el2 = h("div", { class: "map-card" + (id === a.current ? " on" : ""), draggable: "true", title: "Otwórz mapę. Przeciągnij na folder, aby ją przenieść.",
      ondragstart: (e) => { e.dataTransfer.setData("text/plain", "mapa:" + id); e.dataTransfer.effectAllowed = "move"; } },
      h("button", { type: "button", class: "map-card-open", onclick: () => a.openMap(id) },
        h("span", { class: "map-card-img" }, thumbs[id] ? h("img", { src: thumbs[id], alt: "", draggable: "false" }) : h("span", { class: "map-card-none", text: "bez podglądu" })),
        h("b", { text: m.name }), h("small", { text: m.w + " × " + m.h + " pól" + (a.shown === id ? " · na stole" : "") })),
      h("button", { type: "button", class: "map-card-more", title: "Więcej", "aria-label": "Więcej", onclick: (e) => popMenu(e.currentTarget, [
        { label: "Otwórz", onclick: () => a.openMap(id) }, { label: "Zrób kopię", onclick: () => a.copy(id) },
        { label: "Przenieś do folderu…", onclick: () => a.pickFolder(id) }, { label: "Usuń mapę", danger: true, onclick: () => a.removeMap(id) }]) }, "⋯"));
    return el2;
  };

  const drop = (fid) => ({
    ondragover: (e) => { e.preventDefault(); e.currentTarget.classList.add("over"); },
    ondragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove("over"); },
    ondrop: (e) => { e.preventDefault(); e.currentTarget.classList.remove("over"); const d = e.dataTransfer.getData("text/plain"); if (d.startsWith("mapa:")) lib.move(d.slice(5), fid).catch(err); },
  });
  const section = (fid, name) => {
    const list = ids.filter((id) => (folders[index[id].f] ? index[id].f : "") === fid);
    if (q && !list.length) return null;
    const shut = closed.has(fid) && !q;
    return h("section", { class: "map-folder" + (shut ? " shut" : ""), ...drop(fid) },
      h("header", {},
        h("button", { type: "button", class: "map-folder-name", "aria-expanded": String(!shut), onclick: () => { if (closed.has(fid)) closed.delete(fid); else closed.add(fid); again(); } }, h("i", { text: shut ? "▸" : "▾" }), name, h("small", { text: String(list.length) })),
        h("span", { class: "spacer" }),
        h("button", { type: "button", class: "btn small", onclick: () => a.createMap(fid) }, "+ Mapa"),
        fid ? h("button", { type: "button", class: "btn small", title: "Folder", "aria-label": "Folder: więcej", onclick: (e) => popMenu(e.currentTarget, [
          { label: "Zmień nazwę", onclick: () => askName("Nazwa folderu", name, "Zapisz", (v) => lib.renameFolder(fid, v).catch(err)) },
          { label: "Usuń folder", danger: true, onclick: async () => { if (await confirmBox("Usunąć folder „" + name + "”? Mapy zostaną i trafią do „Bez folderu”.", "Usuń folder")) lib.removeFolder(fid, index).catch(err); } }]) }, "⋯") : null),
      shut ? null : list.length ? h("div", { class: "map-cards" }, ...list.map(card)) : h("p", { class: "map-hint", text: "Pusto. Przeciągnij tu mapę albo utwórz nową." }));
  };

  const input = h("input", { type: "search", placeholder: "Szukaj mapy…", value: find, oninput: (e) => { find = e.target.value; again(); const n = el.querySelector("input[type=search]"); n.focus(); n.setSelectionRange(find.length, find.length); } });
  const fs = Object.entries(folders).sort((x, y) => byName(x[1].n, y[1].n));
  const loose = ids.some((id) => !folders[index[id].f]);
  const top = el.scrollTop;
  el.replaceChildren(...[
    h("div", { class: "map-lib-bar" }, h("button", { type: "button", class: "btn primary", onclick: () => a.createMap() }, "Nowa mapa"),
      h("button", { type: "button", class: "btn", onclick: () => askName("Nowy folder", "", "Utwórz", (v) => lib.addFolder(v).catch(err)) }, "Nowy folder"), h("span", { class: "spacer" }), input),
    !Object.keys(index).length && !fs.length ? h("p", { class: "map-lib-empty", text: "Tu przygotujesz mapy przed sesją. Utwórz pierwszą mapę albo folder, na przykład na rozdział przygody." }) : null,
    ...fs.map(([id, f]) => section(id, f.n)),
    loose || (fs.length && !q) ? section("", "Bez folderu") : null,
    q && !ids.length ? h("p", { class: "map-lib-empty", text: "Nie ma mapy o takiej nazwie." }) : null,
  ].filter(Boolean));
  el.scrollTop = top;
}
