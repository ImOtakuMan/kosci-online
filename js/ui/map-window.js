// session: kampania, przy której siedzimy, albo null: warsztat map przed sesją (sama biblioteka i edytor).
// Okno mapy taktycznej. Mistrz Gry: biblioteka map, edytor (teren, ściany, obiekty), pionki, mgła
// i pokazywanie mapy graczom. Gracz: podgląd mapy ze stołu, miarka i zasięg ruchu.
// Każda zmiana to łatka { ścieżka: wartość } na mapie: trafia od razu na ekran, po chwili do bazy,
// a jej odwrotność na stos cofania.

import { h, ico, toast, confirmBox, popMenu, hostDoc } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { MapView, image, tokenURL } from "../map/render.js";
import * as C from "../map/catalog.js";
import * as M from "../map/model.js";
import { MapLibrary, MapPublisher } from "../map/store.js";
import { AMBIENTS, LIGHT_COLORS, ambient, lightsOf, litCell } from "../map/light.js";
import { drawPing, pingColor, PING_MS } from "../map/pings.js";
import { getSettings, pingSound } from "../sound.js";
import { libraryView, pickFolder as folderDialog } from "./library.js";
import { NpcLibrary } from "../npc.js";
import { openNpc, npcImage } from "./npc.js";
import { portraitURL } from "../portraits.js";

const LS = "kosci.map";
const prefs = () => { try { return JSON.parse(localStorage.getItem(LS) || "{}"); } catch { return {}; } };
const savePref = (p) => localStorage.setItem(LS, JSON.stringify({ ...prefs(), ...p }));
const WALK = "rgba(90,190,90,0.32)", RUN = "rgba(235,180,60,0.26)";
const fmtM = (n) => String(Math.round(n * 10) / 10).replace(".", ",") + " m";
const plural = (n) => (n === 1 ? "pole" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "pola" : "pól");

// npc: czynności kart BN z app.js (patrz ui/npc.js); potrzebne tylko Mistrzowi Gry.
export function openMapWindow({ fb, session, npc }) {
  if (getWindow("map")) { const w = getWindow("map"); w.restore(); return w; }
  const gm = !session || session.isGM;
  const lib = gm ? new MapLibrary(fb) : null, cards = gm ? new NpcLibrary(fb) : null;
  let npcs = {}, npcFolders = {}, placing = false; // spis kart BN
  const err = (e) => toast("Nie zapisano mapy: " + (e.message || e), "err");
  const pub = !gm ? null : session ? new MapPublisher(session, err) : { id: null, sync() {}, now() {}, hide: async () => {}, show: async () => {} };

  let map = null, mapId = null, index = {}, folders = {}, thumbs = {}, unsubMap = null;
  let inLib = gm && !session, edited = false, localAt = 0, remote = null, remoteTimer = 0;
  let tool = "move", hover = null, drag = null, sel = null, ruler = null, fitNext = true;
  let undo = [], redo = [], stroke = null, pending = {}, flushTimer = 0;
  const st = {
    terrain: "g", brush: 1, shape: "brush", wall: "kamien", wallMode: "line", erase: false,
    obj: null, rot: 0, scale: 1, flip: false, snap: true, randomRot: true, group: C.OBJECTS[0].group, find: "", lightR: 5, lightC: LIGHT_COLORS[0][0],
    pawn: null, pawnSize: 1, pawnHid: false, fog: "show", fogShape: "brush", fogBrush: 3, range: true,
  };

  const canvas = h("canvas", { class: "map-canvas" });
  const empty = h("div", { class: "map-empty" });
  const view = new MapView(canvas, { gm, overlay: (g, v, dpr) => { g.save(); overlay(g, v, dpr); g.restore(); drawPings(g, v, dpr); } });
  view.under = drawRange;
  const panel = h("div", { class: "map-panel" });
  const tools = h("div", { class: "map-tools" });
  const top = h("div", { class: "map-top" });
  const info = h("div", { class: "map-info" });
  const main = h("div", { class: "map-main" }, tools, h("div", { class: "map-stage" }, canvas, empty, info), panel);
  const shelf = h("div", { class: "map-lib", hidden: true });
  const root = h("div", { class: "map-root" + (gm ? "" : " as-player"), tabindex: "-1" }, top, main, shelf);
  const win = openWindow({ id: "map", title: session ? "Mapa" : "Warsztat map", icon: "mapa", body: root, width: gm ? 1240 : 980, height: 820, onClose: close, onMove: () => view.rehome() });
  win.el.classList.add("map-win");

  // ---------- dane ----------

  const offs = [];
  if (gm) {
    offs.push(lib.onIndex((i) => {
      index = i;
      if (!mapId && !inLib) { const want = [pub.id, prefs().last].find((id) => id && index[id]) || Object.keys(index).sort((a, b) => (index[b].ts || 0) - (index[a].ts || 0))[0]; if (want) openMap(want); }
      renderTop(); renderEmpty(); renderLib();
    }));
    offs.push(lib.onFolders((f) => { folders = f; renderLib(); }));
    offs.push(cards.onIndex((i) => { npcs = i; if (!drag && (tool === "tokens" || (sel && sel.kind === "tk")) && !panel.contains(panel.ownerDocument.activeElement)) renderPanel(); view.draw(); }), cards.onFolders((f) => { npcFolders = f; }));
    let shownId = pub.id;
    const onPub = () => { if (pub.id !== shownId) { shownId = pub.id; renderTop(); renderLib(); } }; // nie przy każdej zmianie mapy
    if (session) { session.addEventListener("map", onPub); offs.push(() => session.removeEventListener("map", onPub)); }
  } else {
    const upd = () => {
      const p = session.map;
      if (p && p.id !== mapId) { mapId = p.id; fitNext = true; sel = null; ruler = null; }
      if (!p) mapId = null;
      setMap(M.normalize(p));
      renderTop(); renderEmpty();
    };
    session.addEventListener("map", upd);
    offs.push(() => session.removeEventListener("map", upd));
    setTimeout(upd, 0);
  }

  function setMap(m) {
    const fresh = !map !== !m || (map && m && map.name !== m.name);
    map = m;
    if (map) for (const [p, v] of Object.entries(pending)) put(map, p, v);
    view.setMap(map);
    canvas.hidden = !map;
    if (sel && map && !(sel.kind === "tk" ? map.tk : map.ob)[sel.id]) sel = null;
    if (map && fitNext) { fitNext = false; setTimeout(() => view.fit(), 40); }
    if (fresh) { renderTop(); renderEmpty(); }
    if (!drag) renderPanel();
  }

  function openMap(id) {
    flush(); keepThumb();
    if (unsubMap) unsubMap();
    mapId = id; undo = []; redo = []; sel = null; ruler = null; fitNext = true; stroke = null;
    savePref({ last: id });
    edited = !thumbs[id]; remote = null; clearTimeout(remoteTimer); // mapa bez miniatury dostanie ją przy wyjściu
    let first = true;
    unsubMap = lib.onMap(id, (snap) => {
      remote = snap;
      if (first && snap.exists()) { first = false; remote = null; setMap(M.normalize(snap.val())); pub.sync(id, map); return; }
      if (!first) laterRemote();
    });
    showLib(false);
    renderTop(); renderEmpty();
  }

  // Echo własnego zapisu pomijamy. Zmianę z innego urządzenia bierzemy, gdy nic się tu nie dzieje.
  function laterRemote() {
    clearTimeout(remoteTimer);
    remoteTimer = setTimeout(() => {
      if (!remote || !map) return;
      if (stroke || drag || Object.keys(pending).length || Date.now() - localAt < 1200) { laterRemote(); return; }
      const m = M.normalize(remote.val());
      remote = null;
      if (m && !M.equal(map, m)) { undo = []; redo = []; setMap(m); pub.sync(mapId, map); }
    }, 900);
  }
  // Miniatura do biblioteki: po zmianach, przy wyjściu z mapy.
  function keepThumb() {
    if (!gm || !edited || !map || !mapId) return;
    edited = false;
    try { const url = view.thumb(240); if (url) lib.saveThumb(mapId, url).catch(() => {}); } catch { /* miniatura to dodatek */ }
  }

  const read = (m, p) => p.split("/").reduce((o, k) => (o == null ? undefined : o[k]), m);
  function put(m, p, v) {
    const [a, b] = p.split("/");
    if (b === undefined) { m[a] = v; return; }
    m[a] = Array.isArray(m[a]) ? [...m[a]] : { ...m[a] };
    if (v === null) delete m[a][b]; else m[a][b] = v;
  }

  // Zmiana mapy. W trakcie pociągnięcia (stroke) łatki sklejają się w jeden krok cofania.
  function commit(patch) {
    if (!gm || !map || !Object.keys(patch).length) return;
    const inv = {};
    const next = { ...map };
    for (const [p, v] of Object.entries(patch)) { inv[p] = read(map, p) ?? null; put(next, p, v); pending[p] = v; }
    if (stroke) { for (const p in inv) if (!(p in stroke.inv)) stroke.inv[p] = inv[p]; Object.assign(stroke.fwd, patch); }
    else { undo.push({ inv, fwd: patch }); redo = []; }
    if (undo.length > 100) undo.shift();
    map = next; edited = true; localAt = Date.now();
    view.setMap(map);
    later();
  }
  const begin = () => { stroke = { inv: {}, fwd: {} }; };
  function end() {
    if (stroke && Object.keys(stroke.fwd).length) { undo.push(stroke); redo = []; }
    stroke = null;
    flush(); renderTools();
  }
  function later() { if (!flushTimer) flushTimer = setTimeout(flush, 150); }
  function flush() {
    clearTimeout(flushTimer); flushTimer = 0;
    if (!gm || !mapId || !Object.keys(pending).length) return;
    const p = pending;
    pending = {};
    lib.patch(mapId, p).catch(err);
    pub.sync(mapId, map);
  }
  function step(from, to, side) {
    const s = from.pop();
    if (!s) return;
    const next = { ...map };
    for (const [p, v] of Object.entries(s[side])) { put(next, p, v); pending[p] = v; }
    to.push(s);
    edited = true; localAt = Date.now();
    map = next; view.setMap(map); flush(); renderTools(); renderPanel();
  }
  const doUndo = () => step(undo, redo, "inv");
  const doRedo = () => step(redo, undo, "fwd");
  const newId = () => fb.db.push(fb.ref("x")).key;

  // ---------- pasek górny ----------

  function btn(label, onclick, o = {}) {
    return h("button", { type: "button", class: "btn small" + (o.cls ? " " + o.cls : ""), title: o.title || "", disabled: o.off ? true : null, onclick }, o.icon ? ico(o.icon) : null, label);
  }

  function renderTop() {
    if (inLib) { top.replaceChildren(...[h("strong", { class: "map-name", text: "Biblioteka map" }), h("span", { class: "spacer" }), map ? btn("Wróć do mapy „" + map.name + "”", () => showLib(false)) : null].filter(Boolean)); return; }
    const zoom = h("span", { class: "map-zoom" },
      btn("−", () => zoomBy(0.8), { title: "Oddal", off: !map }), btn("+", () => zoomBy(1.25), { title: "Przybliż", off: !map }),
      btn("Całość", () => view.fit(), { title: "Pokaż całą mapę", off: !map }),
      btn("Siatka", () => { view.grid = !view.grid; view.draw(); renderTop(); }, { cls: view.grid ? "on" : "", title: "Pokaż albo ukryj siatkę", off: !map }));
    if (!gm) { top.replaceChildren(h("strong", { class: "map-name", text: map ? map.name : "" }), h("span", { class: "spacer" }), zoom); return; }
    const ids = Object.keys(index).sort((a, b) => String(index[a].name).localeCompare(String(index[b].name), "pl"));
    const shown = pub.id && pub.id === mapId;
    const opt = (id) => h("option", { value: id, selected: id === mapId ? true : null }, index[id].name + (pub.id === id ? " (na stole)" : ""));
    const fs = Object.entries(folders).sort((a, b) => String(a[1].n).localeCompare(String(b[1].n), "pl", { numeric: true }));
    const select = h("select", { class: "map-select", "aria-label": "Mapa", onchange: (e) => openMap(e.target.value) },
      ...ids.filter((id) => !folders[index[id].f]).map(opt),
      ...fs.map(([f, d]) => { const list = ids.filter((id) => index[id].f === f); return list.length ? h("optgroup", { label: d.n }, ...list.map(opt)) : null; }).filter(Boolean));
    const more = btn("⋯", (e) => popMenu(e.currentTarget, [
      { label: "Zmień nazwę i rozmiar…", onclick: editMap },
      { label: "Zrób kopię", onclick: async () => { flush(); const id = await lib.create({ ...map, name: (map.name + " (kopia)").slice(0, 48) }, (index[mapId] || {}).f).catch(err); if (id) openMap(id); } },
      { label: "Przenieś do folderu…", onclick: () => pickFolder(mapId) },
      { label: "Usuń mapę", danger: true, onclick: removeMap },
    ]), { title: "Więcej", off: !map });
    top.replaceChildren(...[btn("Biblioteka", () => showLib(true), { icon: "ksiega", title: "Wszystkie mapy i foldery" }), ids.length ? select : null, btn("Nowa mapa", () => createMap()), more,
      map && session ? btn(shown ? "Schowaj przed graczami" : "Pokaż graczom", toggleShown, { cls: shown ? "danger" : "primary", title: shown ? "Gracze przestaną widzieć mapę" : "Gracze zobaczą odsłoniętą część tej mapy" }) : null,
      pub.id && !shown ? h("span", { class: "map-note", text: "Gracze widzą inną mapę: " + ((session && session.map && session.map.name) || "") }) : null,
      h("span", { class: "spacer" }), zoom].filter(Boolean));
  }
  const zoomBy = (f) => { const { w, h: hh } = view.size; view.zoomAt(f, w / 2, hh / 2); };

  function renderEmpty() {
    empty.hidden = !!map || (gm && !!mapId);
    if (empty.hidden) return;
    empty.replaceChildren(gm
      ? h("div", {}, h("p", { text: "Nie masz jeszcze żadnej mapy." }), btn("Utwórz pierwszą mapę", () => createMap(), { cls: "primary" }))
      : h("p", { text: "Mistrz Gry nie wyłożył jeszcze mapy na stół." }));
  }

  async function toggleShown() {
    flush();
    try {
      if (pub.id === mapId) { await pub.hide(); toast("Mapa schowana."); }
      else { await pub.show(mapId, map); toast("Gracze widzą mapę „" + map.name + "”."); }
    } catch (e) { toast("Nie udało się: " + e.message, "err"); }
  }

  function mapForm(title, init, ok, onOk) {
    const name = h("input", { type: "text", maxlength: "48", value: init.name });
    const w = h("input", { type: "number", min: "5", max: String(M.MAX_SIDE), value: String(init.w) });
    const hh = h("input", { type: "number", min: "5", max: String(M.MAX_SIDE), value: String(init.h) });
    const m = h("select", {}, ...[[2, "2 m (Warhammer)"], [1.5, "1,5 m (D&D)"], [1, "1 m"], [5, "5 m"], [10, "10 m"]].map(([v, t]) => h("option", { value: String(v), selected: v === init.m ? true : null }, t)));
    const base = h("select", {}, ...C.TERRAINS.map((t) => h("option", { value: t.c, selected: t.c === init.base ? true : null }, t.name)));
    const fog = h("input", { type: "checkbox", checked: init.fogOn ? true : null });
    const fold = h("select", {}, h("option", { value: "", text: "Bez folderu" }), ...Object.entries(folders).map(([id, f]) => h("option", { value: id, selected: id === init.folder ? true : null }, f.n)));
    const dlg = h("dialog", { class: "parchment-dialog map-form" },
      h("h2", { text: title }),
      h("label", {}, h("span", { text: "Nazwa" }), name),
      init.edit || !Object.keys(folders).length ? null : h("label", {}, h("span", { text: "Folder" }), fold),
      h("label", {}, h("span", { text: "Szerokość (pola)" }), w), h("label", {}, h("span", { text: "Wysokość (pola)" }), hh),
      h("label", {}, h("span", { text: "Jedno pole to" }), m),
      h("label", {}, h("span", { text: init.edit ? "Teren na nowych polach" : "Teren na start" }), base),
      init.edit ? h("p", { class: "muted", text: "Zmniejszenie mapy obcina prawą i dolną stronę. Tego nie da się cofnąć." }) : h("label", { class: "row" }, fog, " Mgła wojny (odsłaniam graczom po kawałku)"),
      h("div", { class: "row end" }, h("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Anuluj"),
        h("button", { type: "button", class: "btn primary", onclick: () => { dlg.close(); onOk({ name: name.value.trim() || "Mapa", w: w.value, h: hh.value, m: Number(m.value), base: base.value, fogOn: fog.checked, folder: fold.value }); } }, ok)));
    dlg.addEventListener("close", () => dlg.remove());
    hostDoc().body.append(dlg);
    dlg.showModal();
    name.select();
  }
  function createMap(folder) {
    mapForm("Nowa mapa", { name: "Nowa mapa", w: 30, h: 20, m: 2, base: "g", fogOn: false, folder: folder || (mapId && index[mapId] && index[mapId].f) }, "Utwórz", async (f) => {
      try { openMap(await lib.create(M.newMap(f), f.folder)); setTool("terrain"); } catch (e) { err(e); }
    });
  }
  function editMap() {
    mapForm("Nazwa i rozmiar", { name: map.name, w: map.w, h: map.h, m: map.m, base: "g", edit: true }, "Zapisz", async (f) => {
      flush();
      const next = { ...M.resizeMap(map, f.w, f.h, f.base), name: f.name.slice(0, 48), m: f.m };
      undo = []; redo = [];
      await lib.replace(mapId, next).catch(err);
    });
  }
  async function removeMap(id = mapId) {
    if (typeof id !== "string") id = mapId;
    if (!await confirmBox("Usunąć mapę „" + (index[id] || {}).name + "”? Tego nie da się cofnąć.", "Usuń")) return;
    if (id === mapId) {
      pending = {}; edited = false;
      if (unsubMap) unsubMap();
      unsubMap = null; mapId = null; map = null; undo = []; redo = [];
    }
    try { if (pub.id === id) await pub.hide(); await lib.remove(id); } catch (e) { err(e); }
    if (!mapId) { setMap(null); renderTop(); renderEmpty(); renderPanel(); }
  }

  // ---------- biblioteka ----------

  let unsubThumbs = null;
  function showLib(on) {
    inLib = on;
    main.hidden = on; shelf.hidden = !on;
    if (on) {
      flush(); keepThumb();
      if (!unsubThumbs) unsubThumbs = lib.onThumbs((t) => { thumbs = t; renderLib(); });
      renderLib();
    } else if (map) setTimeout(() => view.draw(), 0);
    renderTop();
  }
  function renderLib() {
    if (!inLib || !gm) return;
    libraryView(shelf, {
      kind: "mapa", index, folders, lib, err, create: createMap, open: openMap, name: (id) => index[id].name,
      card: (id) => ({ img: thumbs[id], sub: index[id].w + " × " + index[id].h + " pól" + (pub.id === id ? " · na stole" : ""), on: id === mapId, tip: "Otwórz mapę. Przeciągnij na folder, aby ją przenieść." }),
      menu: (id) => [{ label: "Otwórz", onclick: () => openMap(id) }, { label: "Zrób kopię", onclick: () => copyMap(id) }, { label: "Przenieś do folderu…", onclick: () => pickFolder(id) }, { label: "Usuń mapę", danger: true, onclick: () => removeMap(id) }],
      words: { add: "Nowa mapa", short: "+ Mapa", find: "Szukaj mapy…", none: "Nie ma mapy o takiej nazwie.", drop: "Pusto. Przeciągnij tu mapę albo utwórz nową.", kept: "Mapy zostaną i trafią do „Bez folderu”.",
        empty: "Tu przygotujesz mapy przed sesją. Utwórz pierwszą mapę albo folder, na przykład na rozdział przygody." },
    });
  }
  async function copyMap(id) {
    try {
      flush();
      const m = M.normalize(await lib.get(id)), copy = await lib.create({ ...m, name: (m.name + " (kopia)").slice(0, 48) }, (index[id] || {}).f);
      if (thumbs[id]) lib.saveThumb(copy, thumbs[id]).catch(() => {});
      toast("Kopia gotowa.");
    } catch (e) { err(e); }

  }
  const pickFolder = (id) => folderDialog({ id, name: (index[id] || {}).name, index, folders, lib, err });

  // ---------- narzędzia ----------

  const TOOLS = [
    ["move", "Ruch", "reka", "Pionki i drzwi. Przeciągnij pionek, kliknij drzwi, aby je otworzyć (1)"],
    ...(gm ? [["terrain", "Teren", "pedzel", "Malowanie terenu i podłóg (2)"], ["walls", "Ściany", "mur", "Ściany, drzwi i okna (3)"],
      ["objects", "Obiekty", "krzeslo", "Drzewa, meble i dekoracje (4)"], ["tokens", "Pionki", "pion", "Postacie graczy, wrogowie i BN (5)"], ["light", "Światło", "swieca", "Pora dnia i źródła światła (6)"], ["fog", "Mgła", "mgla", "Odsłanianie mapy graczom (7)"]] : []),
    ["ruler", "Miarka", "miarka", "Mierzenie odległości (" + (gm ? 8 : 2) + ")"],
    ...(session ? [["ping", "Wskaż", "strzala", "Pokaż wszystkim miejsce na mapie (" + (gm ? 9 : 3) + "). Z każdym narzędziem działa też Alt i kliknięcie"]] : []),
  ];
  function renderTools() {
    tools.replaceChildren(...TOOLS.map(([id, name, icon, title]) => h("button", { type: "button", class: "map-tool" + (tool === id ? " on" : ""), title, onclick: () => setTool(id) }, ico(icon), h("span", { text: name }))),
      ...(gm ? [h("hr"),
        h("button", { type: "button", class: "map-tool", title: "Cofnij (Ctrl+Z)", disabled: undo.length ? null : true, onclick: doUndo }, ico("cofnij"), h("span", { text: "Cofnij" })),
        h("button", { type: "button", class: "map-tool", title: "Ponów (Ctrl+Y)", disabled: redo.length ? null : true, onclick: doRedo }, ico("ponow"), h("span", { text: "Ponów" }))] : []));
  }
  function setTool(id) {
    tool = id;
    if (id !== "objects") st.obj = null;
    if (id !== "tokens") st.pawn = null;
    if (sel && ((sel.kind === "ob" && id !== "objects" && id !== "light") || (sel.kind === "tk" && id !== "move" && id !== "tokens"))) select(null);
    if (id !== "ruler") ruler = null;
    renderTools(); renderPanel(); view.draw();
  }
  function select(s) {
    sel = s;
    view.sel = s && s.kind === "tk" ? s.id : null;
    renderPanel(); view.draw();
  }

  // ---------- panel boczny ----------

  const seg = (items, cur, on) => h("div", { class: "map-seg" }, ...items.map(([v, t, title]) => h("button", { type: "button", class: v === cur ? "on" : "", title: title || "", onclick: () => { on(v); renderPanel(); view.draw(); } }, t)));
  const sec = (t) => h("h4", { text: t });
  const hint = (t) => h("p", { class: "map-hint", text: t });
  const check = (label, v, on) => h("label", { class: "map-check" }, h("input", { type: "checkbox", checked: v ? true : null, onchange: (e) => { on(e.target.checked); view.draw(); } }), " " + label);
  const BRUSH = [[1, "1"], [2, "2"], [3, "3"], [5, "5"], [8, "8"]];

  function renderPanel() {
    const keep = panel.scrollTop;
    const kids = !map ? [] : tool === "terrain" ? terrainPanel() : tool === "walls" ? wallPanel() : tool === "objects" ? objectPanel()
      : tool === "light" ? lightPanel() : tool === "tokens" ? tokenPanel() : tool === "fog" ? fogPanel() : tool === "ruler" ? rulerPanel() : tool === "ping" ? pingPanel() : movePanel();
    panel.replaceChildren(...kids.flat(Infinity).filter(Boolean));
    panel.scrollTop = keep;
  }

  function terrainPanel() {
    const groups = [...new Set(C.TERRAINS.map((t) => t.group))];
    return [seg([["brush", "Pędzel"], ["rect", "Prostokąt"], ["fill", "Wypełnij"]], st.shape, (v) => { st.shape = v; }),
      st.shape === "brush" ? [sec("Wielkość pędzla"), seg(BRUSH, st.brush, (v) => { st.brush = v; })] : null,
      ...groups.map((g) => [sec(g), h("div", { class: "map-swatches" }, ...C.TERRAINS.filter((t) => t.group === g).map((t) => h("button", {
        type: "button", class: "map-swatch" + (st.terrain === t.c ? " on" : ""), title: t.name + (t.cost === 0 ? " (nie da się wejść)" : t.cost === 2 ? " (trudny teren)" : ""),
        style: t.color ? "background:" + t.color : "background-image:url('" + C.terrainURL(t.id) + "')", onclick: () => { st.terrain = t.c; renderPanel(); },
      }, h("span", { text: t.name }))))]).flat()];
  }

  function wallPanel() {
    const w = C.wallType(st.wall), single = w.door || w.glass || w.bars;
    return [seg([["draw", "Stawiaj"], ["erase", "Usuwaj"]], st.erase ? "erase" : "draw", (v) => { st.erase = v === "erase"; }),
      st.erase ? hint("Przeciągnij po ścianach, które mają zniknąć.") : [
        h("div", { class: "map-list" }, ...C.WALLS.filter((x) => !x.open).map((x) => h("button", { type: "button", class: "map-row" + (st.wall === x.id ? " on" : ""), onclick: () => { st.wall = x.id; renderPanel(); } }, x.name))),
        single ? hint("Kliknij krawędź pola. Najlepiej w miejscu istniejącej ściany.") : [seg([["line", "Linia"], ["room", "Pokój"]], st.wallMode, (v) => { st.wallMode = v; }),
          hint(st.wallMode === "line" ? "Przeciągnij wzdłuż linii siatki." : "Przeciągnij prostokąt: staną cztery ściany.")]]];
  }

  function objectPanel() {
    const groups = [...new Set(C.OBJECTS.map((o) => o.group))];
    const s = sel && sel.kind === "ob" ? map.ob[sel.id] : null;
    const cur = s || st;
    const setR = (r) => { r = ((r % 360) + 360) % 360; if (s) commit({ ["ob/" + sel.id]: { ...s, r } }); else st.rot = r; renderPanel(); view.draw(); };
    const setS = (v) => { v = Math.max(0.3, Math.min(4, Math.round(v * 100) / 100)); if (s) commit({ ["ob/" + sel.id]: { ...s, s: v } }); else st.scale = v; renderPanel(); view.draw(); };
    const props = [h("div", { class: "map-btns" },
      btn("⟲ 15°", () => setR((s ? s.r || 0 : st.rot) - 15)), btn("⟳ 15°", () => setR((s ? s.r || 0 : st.rot) + 15)), btn("⟳ 90°", () => setR((s ? s.r || 0 : st.rot) + 90)),
      btn("Mniejszy", () => setS((s ? s.s || 1 : st.scale) / 1.15)), btn("Większy", () => setS((s ? s.s || 1 : st.scale) * 1.15)),
      btn("Odbij", () => { if (s) commit({ ["ob/" + sel.id]: { ...s, f: !s.f } }); else st.flip = !st.flip; view.draw(); }))];
    const def = s && C.object(s.k), q = st.find.trim().toLowerCase();
    const list = C.OBJECTS.filter((o) => (q ? o.name.toLowerCase().includes(q) : o.group === st.group));
    const head = s ? [sec("Zaznaczony: " + (C.object(s.k)?.name || s.k)), props, lightProps(s), h("div", { class: "map-btns" },
      btn("Na wierzch", () => order(1)), btn("Pod spód", () => order(-1)), btn("Kopia", () => { st.obj = s.k; st.rot = s.r || 0; st.scale = s.s || 1; st.flip = !!s.f; select(null); }), btn("Usuń", removeSel, { cls: "danger", title: "Delete" })), btn("Odznacz", () => select(null))]
      : st.obj ? [sec("Stawiasz: " + C.object(st.obj).name), props, check("Losowy obrót przyrody", st.randomRot, (v) => { st.randomRot = v; }), btn("Skończ stawianie", () => { st.obj = null; renderPanel(); view.draw(); }, { title: "Esc" })]
        : [hint("Wybierz obiekt i klikaj na mapie. Kliknij stojący obiekt, aby go zaznaczyć, przesunąć albo usunąć.")];
    if (q && !list.length) head.push(hint("Nie ma takiego obiektu."));
    return [...head, check("Przyciągaj do siatki", st.snap, (v) => { st.snap = v; }),
      h("input", { type: "search", class: "map-find", placeholder: "Szukaj obiektu…", value: st.find, oninput: (e) => { st.find = e.target.value; renderPanel(); const f = panel.querySelector(".map-find"); f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }),
      q ? null : h("select", { onchange: (e) => { st.group = e.target.value; renderPanel(); panel.scrollTop = 0; } }, ...groups.map((g) => h("option", { value: g, selected: g === st.group ? true : null }, g))),
      h("div", { class: "map-objs" }, ...list.filter((o) => !o.none).map((o) => h("button", { type: "button", class: "map-obj" + (st.obj === o.id ? " on" : ""), title: o.name,
        onclick: () => { st.obj = o.id; st.scale = 1; st.rot = 0; st.flip = false; select(null); root.focus(); } }, h("img", { src: C.objectURL(o.id), alt: "", loading: "lazy", draggable: "false" }), h("span", { text: o.name }))))];
  }
  // Światło zaznaczonego obiektu: każdy może świecić, a kominek da się zgasić.
  function lightProps(o) {
    const def = C.object(o.k), base = def && def.light, r = o.l ?? (base ? base.r : 0), col = o.lc || (base && base.c) || LIGHT_COLORS[0][0];
    const up = (p) => { commit({ ["ob/" + sel.id]: { ...map.ob[sel.id], ...p } }); renderPanel(); renderTools(); };
    return [check("Świeci", r > 0, (v) => up({ l: v ? (base && base.r) || 5 : 0 })), r > 0 ? [
      h("label", { class: "map-field" }, "Zasięg (pola)", h("input", { type: "number", min: "1", max: "15", value: String(r), onchange: (e) => up({ l: M.clampInt(e.target.value, 1, 15) }) })),
      colors(col, (c) => up({ lc: c }))] : null];
  }
  const colors = (cur, on) => h("div", { class: "map-colors" }, ...LIGHT_COLORS.map(([c, n]) => h("button", { type: "button", class: cur === c ? "on" : "", style: "background:" + c, title: n, "aria-label": n, onclick: () => on(c) })));
  function lightPanel() {
    const s = sel && sel.kind === "ob" ? map.ob[sel.id] : null, A = ambient(map);
    return [sec("Pora dnia"), h("div", { class: "map-list two" }, ...AMBIENTS.map((a) => h("button", { type: "button", class: "map-row" + (A.id === a.id ? " on" : ""), onclick: () => { commit({ amb: a.rgb ? a.id : null }); renderPanel(); renderTools(); } }, h("i", { class: "map-amb", style: "background:rgb(" + (a.rgb || [250, 236, 190]).join(",") + ")" }), a.name))),
      check("Ogień migocze", !map.nofl, (v) => { commit({ nofl: !v }); }),
      s ? [sec("Zaznaczone: " + (C.object(s.k)?.name || s.k)), lightProps(s), h("div", { class: "map-btns" }, btn("Usuń", removeSel, { cls: "danger", title: "Delete" }), btn("Odznacz", () => select(null)))]
        : [sec("Nowe światło"), h("label", { class: "map-field" }, "Zasięg (pola)", h("input", { type: "number", min: "1", max: "15", value: String(st.lightR), onchange: (e) => { st.lightR = M.clampInt(e.target.value, 1, 15); } })), colors(st.lightC, (c) => { st.lightC = c; renderPanel(); }),
          hint("Kliknij mapę, aby dodać samo światło (gwiazdkę widzisz tylko Ty). Kliknij świecący obiekt, aby zmienić jego blask.")],
      hint("Kominki, ogniska, świece, latarnie i kryształy świecą same. Pochodnię dasz pionkowi w jego ustawieniach. Ściany, zamknięte drzwi, skała i filary rzucają cień."),
      map.fogOn && A.rgb && A.sight ? hint("W tej porze postacie odsłaniają mgłę tylko tam, gdzie pada światło.") : null];
  }
  function order(d) {
    const os = Object.values(map.ob).map((o) => o.o || 0);
    commit({ ["ob/" + sel.id]: { ...map.ob[sel.id], o: d > 0 ? Math.max(0, ...os) + 1 : Math.min(0, ...os) - 1 } });
  }
  function removeSel() {
    if (!sel || !gm) return;
    const p = sel.kind + "/" + sel.id;
    select(null);
    commit({ [p]: null }); renderTools();
  }

  function tokenProps() {
    const t = sel && sel.kind === "tk" ? map.tk[sel.id] : null;
    if (!t) return null;
    const up = (p) => { commit({ ["tk/" + sel.id]: { ...map.tk[sel.id], ...p } }); renderPanel(); };
    if (!gm) return [sec(t.n || "Pionek"), t.sz ? hint("Chód " + fmtM(t.sz * 2) + ", Bieg " + fmtM(t.sz * 4)) : null];
    const card = t.cid && npcs[t.cid];
    return [sec("Pionek"),
      h("label", { class: "map-field" }, "Nazwa", h("input", { type: "text", maxlength: "32", value: t.n || "", onchange: (e) => up({ n: e.target.value.trim().slice(0, 32) }) })),
      card ? h("div", { class: "map-btns" }, btn("Otwórz kartę", () => openNpc(npc, t.cid), { cls: "primary" }), h("span", { class: "map-note", text: "Żyw. " + card.wc + "/" + card.wm + ", Sz " + card.sz })) : h("label", { class: "map-field" }, "Szybkość", h("input", { type: "number", min: "0", max: "20", value: String(t.sz ?? 4), onchange: (e) => up({ sz: M.clampInt(e.target.value, 0, 20) }) })),
      h("div", { class: "map-field" }, "Rozmiar", seg([[1, "1"], [2, "2"], [3, "3"], [4, "4"]], t.s || 1, (v) => up({ s: v }))),
      h("div", { class: "map-colors" }, ...C.PAWN_COLORS.map((c) => h("button", { type: "button", class: t.c === c ? "on" : "", style: "background:" + c, "aria-label": "Kolor obwódki", onclick: () => up({ c }) }))),
      check("Ukryty przed graczami", t.hid, (v) => up({ hid: v || null })), check("Pokonany", t.dead, (v) => up({ dead: v || null })),
      h("label", { class: "map-field" }, "Światło", h("select", { onchange: (e) => up({ l: e.target.value || null }) }, h("option", { value: "", text: "Brak" }), ...C.TOKEN_LIGHTS.map((l) => h("option", { value: l.id, selected: t.l === l.id ? true : null }, l.name + " (" + l.m + " m)")))),
      h("div", { class: "map-btns" }, btn("Usuń pionek", removeSel, { cls: "danger", title: "Delete" }), btn("Odznacz", () => select(null)))];
  }
  function tokenRows() {
    const list = Object.entries(map.tk);
    if (!list.length) return hint("Na mapie nie ma jeszcze pionków." + (gm ? " Postawisz je w narzędziu „Pionki”." : ""));
    return h("div", { class: "map-list" }, ...list.sort((a, b) => !!b[1].u - !!a[1].u || String(a[1].n).localeCompare(String(b[1].n), "pl", { numeric: true })).map(([id, t]) => h("button", {
      type: "button", class: "map-row" + (sel && sel.id === id ? " on" : ""), onclick: () => { select({ kind: "tk", id }); view.centerOn(t.x + (t.s || 1) / 2, t.y + (t.s || 1) / 2); },
    }, h("img", { src: tokenURL(t), alt: "", style: "border-color:" + (t.c || "#c99a3c") }), h("span", { text: (t.n || "Pionek") + (t.hid ? " (ukryty)" : "") + (t.dead ? " ✕" : "") }))));
  }
  function movePanel() {
    return [tokenProps(), check("Pokazuj zasięg ruchu", st.range, (v) => { st.range = v; }), st.range ? h("p", { class: "map-legend" }, h("i", { style: "background:" + WALK }), "Chód ", h("i", { style: "background:" + RUN }), "Bieg") : null,
      sec("Pionki na mapie"), tokenRows(), hint(gm ? "Przeciągnij pionek, aby go ruszyć. Kliknięcie pionka z kartą BN otwiera ją. Kliknięcie drzwi je otwiera albo zamyka. Prawy przycisk przesuwa mapę, kółko przybliża." : "Kliknij pionek, aby zobaczyć zasięg ruchu. Przeciąganie przesuwa mapę, kółko przybliża.")];
  }
  function tokenPanel() {
    const placed = new Set(Object.values(map.tk).map((t) => t.u).filter(Boolean));
    const heroes = Object.entries(session ? session.members : {}).filter(([, m]) => !m.noChar);
    return [tokenProps(),
      sec("Postacie graczy"),
      heroes.length ? h("div", { class: "map-list" }, ...heroes.map(([uid, m]) => h("button", { type: "button", class: "map-row" + (st.pawn && st.pawn.u === uid ? " on" : ""), disabled: placed.has(uid) ? true : null,
        onclick: () => { st.pawn = { u: uid, p: m.portrait, n: m.char || m.player }; select(null); } }, h("img", { src: portraitURL(m.portrait), alt: "" }), h("span", { text: (m.char || m.player) + (placed.has(uid) ? " (na mapie)" : "") })))) : hint(session ? "W kampanii nie ma jeszcze postaci graczy." : "Postacie graczy dodasz przy stole, po wejściu do kampanii."),
      sec("Twoje karty BN"), npcRows(),
      sec("Wrogowie i BN"),
      check("Stawiaj jako ukryte", st.pawnHid, (v) => { st.pawnHid = v; }),
      h("div", { class: "map-objs" }, ...C.PAWNS.map((p) => h("button", { type: "button", class: "map-obj pawn" + (st.pawn && st.pawn.a === p.id ? " on" : ""), title: p.name,
        onclick: () => { st.pawn = { a: p.id, n: p.name }; select(null); root.focus(); } }, h("img", { src: C.pawnURL(p.id), alt: "", loading: "lazy", draggable: "false" }), h("span", { text: p.name })))),
      hint("Wybierz pionek i klikaj na mapie. Kolejne dostaną numery: Goblin 1, Goblin 2…")];
  }
  // Karty BN do postawienia: z folderu wybranego na liście.
  function npcRows() {
    const ids = Object.keys(npcs);
    if (!ids.length) return hint("Nie masz jeszcze kart. Zrobisz je w „Postaciach niezależnych”.");
    const used = Object.entries(npcFolders).filter(([f]) => ids.some((id) => npcs[id].f === f));
    if (st.npcF && !used.some(([f]) => f === st.npcF)) st.npcF = "";
    const list = ids.filter((id) => !st.npcF || npcs[id].f === st.npcF).sort((a, b) => String(npcs[a].n).localeCompare(String(npcs[b].n), "pl", { numeric: true }));
    const on = new Set(Object.values(map.tk).map((t) => t.cid).filter(Boolean));
    return [used.length ? h("select", { class: "map-find", "aria-label": "Folder kart", onchange: (e) => { st.npcF = e.target.value; renderPanel(); } }, h("option", { value: "", text: "Wszystkie foldery" }), ...used.map(([f, d]) => h("option", { value: f, selected: st.npcF === f ? true : null }, d.n))) : null,
      h("div", { class: "map-list map-npcs" }, ...list.map((id) => h("button", { type: "button", class: "map-row" + (st.pawn && st.pawn.cid === id ? " on" : ""), onclick: () => { st.pawn = { cid: id, n: npcs[id].n, img: npcImage(npcs[id]) }; select(null); root.focus(); } },
        h("img", { src: npcImage(npcs[id]), alt: "", loading: "lazy" }), h("span", { text: npcs[id].n + (on.has(id) ? " (na mapie)" : "") })))),
      hint("Karta już stojąca na mapie przy kolejnym kliknięciu robi swoją kopię z następnym numerem i własną Żywotnością.")];
  }
  function fogPanel() {
    return [check("Mgła wojny włączona", map.fogOn, (v) => { commit({ fogOn: v }); renderPanel(); renderTools(); }),
      map.fogOn ? [seg([["show", "Odsłaniaj"], ["hide", "Zakrywaj"]], st.fog, (v) => { st.fog = v; }),
        seg([["brush", "Pędzel"], ["rect", "Prostokąt"]], st.fogShape, (v) => { st.fogShape = v; }),
        st.fogShape === "brush" ? seg(BRUSH, st.fogBrush, (v) => { st.fogBrush = v; }) : null,
        sec("Wzrok postaci"),
        h("label", { class: "map-field" }, "Odsłaniaj wokół graczy (pola)", h("input", { type: "number", min: "0", max: "30", value: String(map.vis), onchange: (e) => { commit({ vis: M.clampInt(e.target.value, 0, 30) }); } })),
        hint("Po ruchu pionka gracza odsłania się to, co postać widzi. Ściany i zamknięte drzwi zasłaniają. 0 wyłącza."),
        h("div", { class: "map-btns" }, btn("Odsłoń teraz", () => { commit(sight(Object.values(map.tk).filter((t) => t.u))); renderTools(); }, { title: "Odsłania to, co widzą teraz postacie graczy", off: !map.vis }),
          btn("Odsłoń wszystko", () => { fogAll("1"); }), btn("Zakryj wszystko", () => { fogAll("0"); }))] : hint("Bez mgły gracze widzą całą mapę. Pionki oznaczone jako ukryte i tak zostają niewidoczne.")];
  }
  const fogAll = (c) => { commit(Object.fromEntries(map.fog.map((r, y) => ["fog/" + y, c.repeat(map.w)]))); renderTools(); };
  function rulerPanel() {
    return [hint("Przeciągnij po mapie, aby zmierzyć odległość. Pole po skosie liczy się jak zwykłe."), hint("Jedno pole to " + fmtM(map.m) + ".")];
  }

  function pingPanel() {
    return [gm && pub.id !== mapId ? hint("Gracze nie widzą teraz tej mapy. Kliknij „Pokaż graczom”, żeby móc na niej wskazywać.") : null,
      hint("Kliknij miejsce na mapie, a wszyscy przy stole zobaczą tam pulsujący krąg z Twoim imieniem. Komu to miejsce nie mieści się na ekranie, temu strzałka pokaże kierunek."),
      hint("Bez zmiany narzędzia: Alt i kliknięcie, a w „Ruchu” także przytrzymanie palca lub przycisku myszy na pustym polu.")];
  }

  // ---------- wskazywanie ----------

  const pings = new Map(); // uid → { x, y, at, color, name }
  let pingAt = 0, hold = null;
  function addPing(uid, x, y) {
    const m = session.members[uid] || {}, boss = uid === session.meta.gm;
    pings.set(uid, { x, y, at: performance.now(), color: pingColor(uid, session.meta.gm, Object.keys(session.members)), name: boss ? "Mistrz Gry" : (!m.noChar && m.char) || m.player || "Gracz" });
    pingSound(); view.draw();
    setTimeout(() => view.draw(), PING_MS + 30); // przy „Mniej animacji” nic innego nie zdjęłoby kręgu
  }
  function sendPing(p) {
    if (!session || !map || p.x < 0 || p.y < 0 || p.x > map.w || p.y > map.h || Date.now() - pingAt < 300) return;
    if (gm && pub.id !== mapId) { toast("Gracze nie widzą teraz tej mapy. Najpierw kliknij „Pokaż graczom”."); return; }
    pingAt = Date.now();
    addPing(session.uid, p.x, p.y);
    session.sendPing(mapId, p.x, p.y).catch(() => toast("Nie udało się wskazać miejsca innym.", "err"));
  }
  if (session) {
    const onPing = ({ detail: p }) => { if (map && p.m === mapId && !inLib && !win.minimized) addPing(p.uid, p.x, p.y); };
    session.addEventListener("ping", onPing);
    offs.push(() => session.removeEventListener("ping", onPing));
  }
  function drawPings(g, v, dpr) {
    if (!pings.size) return;
    const now = performance.now(), { w, h: hh } = v.size, { x, y, z } = v.cam, calm = getSettings().calm;
    for (const [uid, p] of pings) {
      const age = now - p.at;
      if (age >= PING_MS) { pings.delete(uid); continue; }
      g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPing(g, { x: (p.x - x) * z, y: (p.y - y) * z, z, w, h: hh, age, color: p.color, name: p.name, calm });
      g.restore();
      if (!calm) v.moving = true;
    }
  }
  // Przytrzymanie w jednym miejscu też wskazuje.
  const dropHold = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
  function startHold(p, s) {
    if (!session) return;
    dropHold();
    hold = { ...s, t: setTimeout(() => { hold = null; drag = null; canvas.classList.remove("panning"); sendPing(p); }, 550) };
  }

  // Pola, które widzą podane pionki (łatka mgły).
  function sight(tokens, m = map) {
    if (!m.fogOn || !m.vis) return {};
    const rows = {}, A = ambient(m), lights = A.sight ? lightsOf(m) : null;
    for (const t of tokens) for (const [x, y] of M.visibleFrom(m, t, m.vis)) {
      // po ciemku widać najbliższe pola i to, co oświetlone
      if (lights && Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) > A.sight && !litCell(m, lights, x, y, M.sees)) continue;
      const r = rows[y] ?? m.fog[y];
      if (r[x] !== "1") rows[y] = M.setChar(r, x, "1");
    }
    return Object.fromEntries(Object.entries(rows).map(([y, r]) => ["fog/" + y, r]));
  }

  // ---------- trafianie w elementy ----------

  function tokenAt(p) {
    return Object.entries(map.tk).filter(([, t]) => { const s = t.s || 1; return Math.hypot(p.x - t.x - s / 2, p.y - t.y - s / 2) <= s / 2; }).sort((a, b) => (a[1].s || 1) - (b[1].s || 1) || !!a[1].dead - !!b[1].dead).map(([id]) => id)[0];
  }
  function objectAt(p, lit) {
    return Object.entries(map.ob).filter(([, o]) => {
      const def = C.object(o.k);
      if (lit && !(o.l || (def && def.light))) return false;
      const { w, h: hh } = view.objBox(o), a = (-(o.r || 0) * Math.PI) / 180, dx = p.x - o.x, dy = p.y - o.y;
      return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= hh / 2;
    }).sort((a, b) => (C.object(b[1].k)?.layer ?? 1) - (C.object(a[1].k)?.layer ?? 1) || (b[1].o || 0) - (a[1].o || 0) || (a[0] < b[0] ? 1 : -1)).map(([id]) => id)[0];
  }
  // Najbliższa krawędź siatki.
  function edgeAt(p) {
    const cx = Math.floor(p.x), cy = Math.floor(p.y), fx = p.x - cx, fy = p.y - cy;
    const c = [[fy, cx + "_" + cy + "_h"], [1 - fy, cx + "_" + (cy + 1) + "_h"], [fx, cx + "_" + cy + "_v"], [1 - fx, cx + 1 + "_" + cy + "_v"]].sort((a, b) => a[0] - b[0])[0];
    return M.inside(map, cx, cy) ? { key: c[1], d: c[0] } : null;
  }
  const doorAt = (p) => { const e = edgeAt(p); const w = e && C.wallType(map.wl[e.key]); return w && w.door && e.d < 0.3 ? e.key : null; };
  const around = (p, n) => { const o = n % 2 ? Math.floor(p.x) - (n - 1) / 2 : Math.round(p.x) - n / 2, q = n % 2 ? Math.floor(p.y) - (n - 1) / 2 : Math.round(p.y) - n / 2; return [o, q]; };
  const rectOf = (a, b) => ({ x0: Math.max(0, Math.min(Math.floor(a.x), Math.floor(b.x))), y0: Math.max(0, Math.min(Math.floor(a.y), Math.floor(b.y))), x1: Math.min(map.w - 1, Math.max(Math.floor(a.x), Math.floor(b.x))), y1: Math.min(map.h - 1, Math.max(Math.floor(a.y), Math.floor(b.y))) });

  // Zmiana znaków w wierszach (teren albo mgła) na podanych polach.
  function paintCells(key, cells, ch) {
    const rows = {};
    for (const [x, y] of cells) {
      if (!M.inside(map, x, y)) continue;
      const r = rows[y] ?? map[key][y];
      if (r[x] !== ch) rows[y] = M.setChar(r, x, ch);
    }
    commit(Object.fromEntries(Object.entries(rows).map(([y, r]) => [key + "/" + y, r])));
  }
  function brushLine(key, a, b, n, ch) {
    const [ax, ay] = around(a, n), [bx, by] = around(b, n), cells = [];
    for (const [x, y] of M.lineCells(ax, ay, bx, by)) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) cells.push([x + i, y + j]);
    paintCells(key, cells, ch);
  }
  const rectCells = (r) => { const out = []; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) out.push([x, y]); return out; };

  function eraseWalls(p) {
    const patch = {};
    for (const k of Object.keys(map.wl)) {
      const [x, y, d] = k.split("_"), X = Number(x), Y = Number(y);
      const near = d === "h" ? Math.abs(p.y - Y) < 0.28 && p.x > X - 0.05 && p.x < X + 1.05 : Math.abs(p.x - X) < 0.28 && p.y > Y - 0.05 && p.y < Y + 1.05;
      if (near) patch["wl/" + k] = null;
    }
    commit(patch);
  }

  const snapPt = (p) => (st.snap ? { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 } : { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });

  async function placePawn(p) {
    const w = st.pawn;
    let card = null, cid = w.cid;
    if (cid) {
      if (placing) return;
      placing = true;
      try {
        if (Object.values(map.tk).some((t) => t.cid === cid)) [cid] = await cards.copy(cid, 1, npcs);
        card = await cards.get(cid);
        if (!card) { toast("Tej karty już nie ma.", "err"); return; }
      } catch (e) { toast("Nie udało się postawić pionka: " + e.message, "err"); return; } finally { placing = false; }
    }
    const kind = card ? card.a : w.a, def = kind ? C.pawn(kind) : null, s = (def && def.size) || 1;
    const x = Math.floor(p.x - (s - 1) / 2), y = Math.floor(p.y - (s - 1) / 2);
    if (!M.inside(map, x, y)) return;
    const t = { x, y, s, n: String(w.n).slice(0, 32) };
    if (w.u) {
      t.u = w.u; t.p = w.p;
      t.c = C.PAWN_COLORS[(Object.values(map.tk).filter((q) => q.u).length + 2) % C.PAWN_COLORS.length];
      st.pawn = null;
      t.sz = 4;
      try { const v = Number((await fb.db.get(fb.ref(session.sheetPath(w.u) + "/data/move/sz"))).val()); if (v > 0) t.sz = M.clampInt(v, 1, 20); } catch { /* bez karty: 4 */ }
    } else if (card) {
      Object.assign(t, { cid, n: card.n, sz: Number(card.sz) || 4, c: def && !def.foe ? "#8a8a8a" : "#b3261e" });
      if (card.th) t.i = card.th; else t.a = card.a;
      if (st.pawnHid) t.hid = true;
    } else {
      t.a = w.a; t.sz = def.sz || 4; t.c = def.foe ? "#b3261e" : "#8a8a8a";
      const nums = Object.values(map.tk).filter((q) => q.a === w.a).map((q) => Number((String(q.n).match(/(\d+)$/) || [])[1]) || 1);
      if (nums.length) t.n += " " + (Math.max(...nums) + 1);
      if (st.pawnHid) t.hid = true;
    }
    const nid = newId();
    commit({ ["tk/" + nid]: t, ...(t.u ? sight([t], { ...map, tk: { ...map.tk, [nid]: t } }) : {}) });
    renderTools(); renderPanel();
  }

  // ---------- mysz i dotyk ----------

  const pos = (e) => { const r = canvas.getBoundingClientRect(), k = canvas.clientWidth / (r.width || 1); return { sx: (e.clientX - r.left) * k, sy: (e.clientY - r.top) * k }; };
  const touches = new Map();
  let pinch = null, space = false;

  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { if (!map) return; e.preventDefault(); const { sx, sy } = pos(e); view.zoomAt(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0016), sx, sy); }, { passive: false });
  canvas.addEventListener("pointerdown", (e) => {
    if (!map) return;
    root.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    const s = pos(e), p = view.toCell(s.sx, s.sy);
    if (e.pointerType === "touch") {
      touches.set(e.pointerId, s);
      if (touches.size === 2) { dropHold(); if (stroke) end(); drag = null; view.drag = null; view.ghost = null; const [a, b] = [...touches.values()]; pinch = { d: Math.hypot(a.sx - b.sx, a.sy - b.sy), mx: (a.sx + b.sx) / 2, my: (a.sy + b.sy) / 2 }; return; }
    }
    if (e.button === 0 && !space && session && (e.altKey || tool === "ping")) { e.preventDefault(); sendPing(p); return; }
    if (e.button !== 0 || space) { drag = { kind: "pan", ...s }; canvas.classList.add("panning"); return; }
    down(p, s, e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!map) return;
    const s = pos(e), p = view.toCell(s.sx, s.sy);
    hover = p;
    if (touches.has(e.pointerId)) touches.set(e.pointerId, s);
    if (hold && Math.hypot(s.sx - hold.sx, s.sy - hold.sy) > 7) dropHold();
    if (pinch && touches.size === 2) {
      const [a, b] = [...touches.values()], d = Math.hypot(a.sx - b.sx, a.sy - b.sy), mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2;
      view.pan(mx - pinch.mx, my - pinch.my); view.zoomAt(d / (pinch.d || 1), mx, my); pinch = { d, mx, my }; return;
    }
    if (drag && drag.kind === "pan") { view.pan(s.sx - drag.sx, s.sy - drag.sy); drag.sx = s.sx; drag.sy = s.sy; return; }
    if (drag) move(p);
    else canvas.style.cursor = tool === "move" ? (tokenAt(p) || (gm && doorAt(p)) ? "pointer" : "grab") : "crosshair";
    renderInfo(p);
    view.draw();
  });
  const release = (e) => {
    dropHold();
    touches.delete(e.pointerId);
    if (pinch) { if (touches.size < 2) pinch = null; return; }
    if (!drag) return;
    const s = pos(e);
    canvas.classList.remove("panning");
    if (drag.kind === "pan") { drag = null; return; }
    up(view.toCell(s.sx, s.sy));
    drag = null; view.draw();
  };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("pointerleave", () => { hover = null; info.textContent = ""; view.draw(); });

  function renderInfo(p) {
    const x = Math.floor(p.x), y = Math.floor(p.y), c = M.cell(map, x, y);
    const t = c && c !== C.FOG ? C.terrain(c) : null;
    info.textContent = c === null ? "" : (c === C.FOG ? "Mgła" : (t ? t.name : "") + (t && t.cost === 2 ? " (trudny teren)" : "")) + " · pole " + (x + 1) + ", " + (y + 1);
  }

  function down(p, s, e) {
    if (tool === "move") {
      const id = tokenAt(p);
      if (id) {
        select({ kind: "tk", id });
        if (gm) { const t = map.tk[id]; drag = { kind: "token", id, dx: p.x - t.x, dy: p.y - t.y, from: { x: t.x, y: t.y }, zone: reachOf(t) }; } else startHold(p, s);
        return;
      }
      const door = gm && doorAt(p);
      if (door) { commit({ ["wl/" + door]: map.wl[door] === "drzwi" ? "drzwi_otw" : "drzwi" }); renderTools(); return; }
      if (sel) select(null);
      drag = { kind: "pan", ...s }; canvas.classList.add("panning");
      startHold(p, s);
      return;
    }
    if (tool === "ruler") { ruler = { a: p, b: p }; drag = { kind: "ruler" }; view.draw(); return; }
    if (!gm) return;
    if (tool === "terrain") {
      if (st.shape === "fill") { paintCells("t", M.floodCells(map, Math.floor(p.x), Math.floor(p.y)), st.terrain); renderTools(); return; }
      begin();
      if (st.shape === "rect") drag = { kind: "rect", a: p, b: p, key: "t", ch: st.terrain };
      else { drag = { kind: "brush", last: p, key: "t", n: st.brush, ch: st.terrain }; brushLine("t", p, p, st.brush, st.terrain); }
      return;
    }
    if (tool === "fog") {
      if (!map.fogOn) return;
      begin();
      const ch = st.fog === "show" ? "1" : "0";
      if (st.fogShape === "rect") drag = { kind: "rect", a: p, b: p, key: "fog", ch };
      else { drag = { kind: "brush", last: p, key: "fog", n: st.fogBrush, ch }; brushLine("fog", p, p, st.fogBrush, ch); }
      return;
    }
    if (tool === "walls") {
      begin();
      if (st.erase) { drag = { kind: "erase" }; eraseWalls(p); return; }
      const w = C.wallType(st.wall);
      if (w.door || w.glass || w.bars) { const ed = edgeAt(p); if (ed) commit({ ["wl/" + ed.key]: st.wall }); drag = { kind: "none" }; return; }
      const v = { x: Math.max(0, Math.min(map.w, Math.round(p.x))), y: Math.max(0, Math.min(map.h, Math.round(p.y))) };
      drag = st.wallMode === "room" ? { kind: "room", a: v, b: v } : { kind: "wall", at: v };
      return;
    }
    if (tool === "objects") {
      if (st.obj) {
        const q = snapPt(p);
        const nat = C.object(st.obj).nat && st.randomRot;
        const o = { k: st.obj, x: q.x, y: q.y, r: nat && !st.rot ? Math.floor(Math.random() * 24) * 15 : st.rot, s: nat ? Math.round(st.scale * (0.88 + Math.random() * 0.24) * 100) / 100 : st.scale };
        if (st.flip) o.f = true;
        commit({ ["ob/" + newId()]: o }); renderTools();
        return;
      }
      const id = objectAt(p);
      select(id ? { kind: "ob", id } : null);
      if (id) { const o = map.ob[id]; drag = { kind: "object", id, dx: p.x - o.x, dy: p.y - o.y, moved: false }; }
      return;
    }
    if (tool === "light") {
      const id = objectAt(p, true);
      if (id) { select({ kind: "ob", id }); const o = map.ob[id]; drag = { kind: "object", id, dx: p.x - o.x, dy: p.y - o.y, moved: false }; return; }
      if (sel) { select(null); return; }
      const o = { k: "swiatlo", x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, r: 0, s: 1, l: st.lightR };
      if (st.lightC !== LIGHT_COLORS[0][0]) o.lc = st.lightC;
      commit({ ["ob/" + newId()]: o }); renderTools();
      return;
    }
    if (tool === "tokens") {
      if (st.pawn) { placePawn(p); return; }
      const id = tokenAt(p);
      select(id ? { kind: "tk", id } : null);
      if (id) { const t = map.tk[id]; drag = { kind: "token", id, dx: p.x - t.x, dy: p.y - t.y, from: { x: t.x, y: t.y }, zone: reachOf(t) }; }
    }
  }

  function move(p) {
    if (drag.kind === "token") { view.drag = { id: drag.id, x: p.x - drag.dx, y: p.y - drag.dy }; drag.to = { x: Math.round(p.x - drag.dx), y: Math.round(p.y - drag.dy) }; }
    else if (drag.kind === "ruler") ruler.b = p;
    else if (drag.kind === "brush") { brushLine(drag.key, drag.last, p, drag.n, drag.ch); drag.last = p; }
    else if (drag.kind === "rect") drag.b = p;
    else if (drag.kind === "erase") eraseWalls(p);
    else if (drag.kind === "room") drag.b = { x: Math.max(0, Math.min(map.w, Math.round(p.x))), y: Math.max(0, Math.min(map.h, Math.round(p.y))) };
    else if (drag.kind === "wall") {
      const patch = {};
      for (let i = 0; i < 200; i++) {
        const dx = p.x - drag.at.x, dy = p.y - drag.at.y;
        const hz = Math.abs(dx) >= Math.abs(dy);
        if ((hz ? Math.abs(dx) : Math.abs(dy)) < 0.62) break;
        const n = hz ? { x: drag.at.x + Math.sign(dx), y: drag.at.y } : { x: drag.at.x, y: drag.at.y + Math.sign(dy) };
        if (n.x < 0 || n.y < 0 || n.x > map.w || n.y > map.h) break;
        patch["wl/" + (hz ? Math.min(n.x, drag.at.x) + "_" + n.y + "_h" : n.x + "_" + Math.min(n.y, drag.at.y) + "_v")] = st.wall;
        drag.at = n;
      }
      commit(patch);
    } else if (drag.kind === "object") {
      const o = map.ob[drag.id];
      if (!o) return;
      const q = snapPt({ x: p.x - drag.dx, y: p.y - drag.dy });
      if (q.x !== o.x || q.y !== o.y) { drag.moved = q; view.ghost = { id: drag.id, o: { ...o, ...q } }; }
    }
  }

  function up() {
    if (drag.kind === "token") {
      view.drag = null;
      const t = map.tk[drag.id], to = drag.to;
      if (t && t.cid && !to && tool === "move") { if (npcs[t.cid]) openNpc(npc, t.cid); else toast("Karta tego pionka została usunięta."); return; }
      if (t && to && (to.x !== t.x || to.y !== t.y)) {
        const s = t.s || 1;
        const n = { ...t, x: Math.max(0, Math.min(map.w - s, to.x)), y: Math.max(0, Math.min(map.h - s, to.y)) };
        commit({ ["tk/" + drag.id]: n, ...(n.u ? sight([n], { ...map, tk: { ...map.tk, [drag.id]: n } }) : {}) });
        flush(); renderTools(); renderPanel();
      }
      return;
    }
    if (drag.kind === "ruler") return;
    if (drag.kind === "object") {
      view.ghost = null;
      const o = map.ob[drag.id];
      if (o && drag.moved) { commit({ ["ob/" + drag.id]: { ...o, ...drag.moved } }); renderTools(); }
      return;
    }
    if (drag.kind === "rect") paintCells(drag.key, rectCells(rectOf(drag.a, drag.b)), drag.ch);
    if (drag.kind === "room") {
      const x0 = Math.min(drag.a.x, drag.b.x), x1 = Math.max(drag.a.x, drag.b.x), y0 = Math.min(drag.a.y, drag.b.y), y1 = Math.max(drag.a.y, drag.b.y), patch = {};
      if (x1 > x0 && y1 > y0) {
        for (let x = x0; x < x1; x++) { patch["wl/" + x + "_" + y0 + "_h"] = st.wall; patch["wl/" + x + "_" + y1 + "_h"] = st.wall; }
        for (let y = y0; y < y1; y++) { patch["wl/" + x0 + "_" + y + "_v"] = st.wall; patch["wl/" + x1 + "_" + y + "_v"] = st.wall; }
        commit(patch);
      }
    }
    end();
  }

  root.addEventListener("keydown", (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (e.code === "Space") { space = true; e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && gm) {
      if (k === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); }
      if (k === "y") { e.preventDefault(); doRedo(); }
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= TOOLS.length) { setTool(TOOLS[n - 1][0]); return; }
    if (k === "escape") { st.obj = null; st.pawn = null; ruler = null; select(null); return; }
    if (k === "delete" || k === "backspace") { removeSel(); return; }
    if (k === "r" && tool === "objects") {
      const d = e.shiftKey ? 15 : 45, o = sel && sel.kind === "ob" ? map.ob[sel.id] : null;
      if (o) commit({ ["ob/" + sel.id]: { ...o, r: ((o.r || 0) + d) % 360 } }); else st.rot = (st.rot + d) % 360;
      view.draw();
    }
  });
  root.addEventListener("keyup", (e) => { if (e.code === "Space") space = false; });

  // ---------- nakładki ----------

  function reachOf(t) {
    const card = t.cid && npcs[t.cid], sz = card ? card.sz : t.sz; // Szybkość z karty BN, gdy pionek ją ma
    if (!sz) return null;
    const walk = Math.floor((sz * 2) / map.m), run = Math.floor((sz * 4) / map.m);
    return { walk, run, d: M.reach(map, t, run) };
  }
  function drawRange(g) {
    if (!st.range || !sel || sel.kind !== "tk" || (tool !== "move" && tool !== "tokens")) return;
    const t = map.tk[sel.id];
    if (!t) return;
    const z = drag && drag.kind === "token" ? drag.zone : reachOf(t);
    if (!z) return;
    const s = t.s || 1, walk = new Set(), run = new Set();
    for (const [k, d] of z.d) {
      const [x, y] = k.split("_").map(Number);
      for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) (d <= z.walk ? walk : run).add((x + i) + "_" + (y + j));
    }
    const fill = (set, c, skip) => { g.fillStyle = c; for (const k of set) { if (skip && skip.has(k)) continue; const [x, y] = k.split("_"); g.fillRect(Number(x) + 0.03, Number(y) + 0.03, 0.94, 0.94); } };
    fill(run, RUN, walk); fill(walk, WALK);
  }
  function label(g, dpr, x, y, text) {
    const z = view.cam.z;
    g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = "700 15px 'Alegreya', serif"; g.textBaseline = "middle"; g.textAlign = "center";
    const w = g.measureText(text).width + 16, X = Math.max(w / 2 + 4, Math.min(view.size.w - w / 2 - 4, (x - view.cam.x) * z)), Y = Math.max(16, (y - view.cam.y) * z - 24);
    g.fillStyle = "rgba(20,12,5,0.9)"; g.strokeStyle = "#c99a3c"; g.lineWidth = 1; g.beginPath(); g.roundRect(X - w / 2, Y - 13, w, 26, 5); g.fill(); g.stroke();
    g.fillStyle = "#ffe9b8"; g.fillText(text, X, Y + 1); g.restore();
  }
  const dash = (g, ax, ay, bx, by) => { g.lineCap = "round"; g.strokeStyle = "rgba(15,8,2,0.75)"; g.lineWidth = 0.13; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.strokeStyle = "#ffd978"; g.lineWidth = 0.06; g.setLineDash([0.22, 0.16]); g.stroke(); g.setLineDash([]); };

  function overlay(g, v, dpr) {
    if (!map) return;
    const line = 2 / v.cam.z;
    if (drag && drag.kind === "token" && drag.to) {
      const t = map.tk[drag.id];
      if (!t) return;
      const s = t.s || 1, n = M.fields(drag.from.x, drag.from.y, drag.to.x, drag.to.y);
      dash(g, drag.from.x + s / 2, drag.from.y + s / 2, drag.to.x + s / 2, drag.to.y + s / 2);
      g.strokeStyle = "#ffe9a8"; g.lineWidth = line; g.strokeRect(drag.to.x, drag.to.y, s, s);
      const c = drag.zone && drag.zone.d.get(drag.to.x + "_" + drag.to.y);
      const how = !drag.zone ? "" : c === undefined ? " · poza zasięgiem" : c <= drag.zone.walk ? " · Chód" : " · Bieg";
      label(g, dpr, drag.to.x + s / 2, drag.to.y, n + " " + plural(n) + " · " + fmtM(n * map.m) + how);
    }
    if (ruler) {
      const a = { x: Math.floor(ruler.a.x) + 0.5, y: Math.floor(ruler.a.y) + 0.5 }, b = { x: Math.floor(ruler.b.x) + 0.5, y: Math.floor(ruler.b.y) + 0.5 };
      const n = M.fields(a.x, a.y, b.x, b.y);
      dash(g, a.x, a.y, b.x, b.y);
      for (const q of [a, b]) { g.beginPath(); g.arc(q.x, q.y, 0.13, 0, 7); g.fillStyle = "#ffd978"; g.fill(); g.strokeStyle = "#1b1008"; g.lineWidth = 0.04; g.stroke(); }
      label(g, dpr, b.x, b.y - 0.3, n + " " + plural(n) + " · " + fmtM(n * map.m));
    }
    if (drag && drag.kind === "rect") {
      const r = rectOf(drag.a, drag.b), t = drag.key === "t" ? C.terrain(drag.ch) : null;
      g.fillStyle = "rgba(255,220,130,0.3)"; g.fillRect(r.x0, r.y0, r.x1 - r.x0 + 1, r.y1 - r.y0 + 1);
      g.strokeStyle = "#ffe9a8"; g.lineWidth = line; g.strokeRect(r.x0, r.y0, r.x1 - r.x0 + 1, r.y1 - r.y0 + 1);
      label(g, dpr, (r.x0 + r.x1 + 1) / 2, r.y0, (t ? t.name + " · " : "") + (r.x1 - r.x0 + 1) + " × " + (r.y1 - r.y0 + 1));
    }
    if (drag && drag.kind === "room") {
      const x = Math.min(drag.a.x, drag.b.x), y = Math.min(drag.a.y, drag.b.y), w = Math.abs(drag.a.x - drag.b.x), hh = Math.abs(drag.a.y - drag.b.y);
      g.strokeStyle = "#ffd978"; g.lineWidth = 0.14; g.strokeRect(x, y, w, hh);
      label(g, dpr, x + w / 2, y, w + " × " + hh);
    }
    if (sel && sel.kind === "ob" && map.ob[sel.id]) {
      const o = view.ghost && view.ghost.id === sel.id ? view.ghost.o : map.ob[sel.id], { w, h: hh } = v.objBox(o);
      g.save(); g.translate(o.x, o.y); g.rotate(((o.r || 0) * Math.PI) / 180); g.strokeStyle = "#ffe9a8"; g.lineWidth = line; g.setLineDash([line * 4, line * 3]); g.strokeRect(-w / 2, -hh / 2, w, hh); g.restore();
    }
    if (!hover || drag) return;
    g.strokeStyle = "rgba(255,233,168,0.9)"; g.lineWidth = line;
    if (tool === "terrain" || (tool === "fog" && map.fogOn)) {
      const br = tool === "terrain" ? (st.shape === "brush" ? st.brush : 1) : st.fogShape === "brush" ? st.fogBrush : 1, [x, y] = around(hover, br);
      g.strokeRect(x, y, br, br);
    } else if (tool === "walls") {
      const w = C.wallType(st.wall);
      if (st.erase) { const e = edgeAt(hover); if (e && map.wl[e.key]) edgeLine(g, e.key, "rgba(230,60,40,0.8)"); }
      else if (w.door || w.glass || w.bars) { const e = edgeAt(hover); if (e) edgeLine(g, e.key, "rgba(255,217,120,0.8)"); }
      else { g.beginPath(); g.arc(Math.round(hover.x), Math.round(hover.y), 0.14, 0, 7); g.fillStyle = "#ffd978"; g.fill(); }
    } else if (tool === "objects" && st.obj) {
      const q = snapPt(hover);
      v.drawObject(g, { k: st.obj, x: q.x, y: q.y, r: st.rot, s: st.scale, f: st.flip }, 0.65);
    } else if (tool === "tokens" && st.pawn) {
      const s = (st.pawn.a && C.pawn(st.pawn.a).size) || (st.pawn.cid && npcs[st.pawn.cid] && npcs[st.pawn.cid].a && (C.pawn(npcs[st.pawn.cid].a) || {}).size) || 1, x = Math.floor(hover.x - (s - 1) / 2), y = Math.floor(hover.y - (s - 1) / 2);
      const r = image(st.pawn.img || (st.pawn.p ? portraitURL(st.pawn.p) : C.pawnURL(st.pawn.a)));
      g.save(); g.globalAlpha = 0.7; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.42, 0, 7); g.clip();
      if (r.ok) { const d = Math.min(r.img.naturalWidth, r.img.naturalHeight); g.drawImage(r.img, (r.img.naturalWidth - d) / 2, 0, d, d, x, y, s, s); }
      g.restore(); g.strokeRect(x, y, s, s);
    }
  }
  function edgeLine(g, key, color) {
    const [x, y, d] = key.split("_"), X = Number(x), Y = Number(y);
    g.save(); g.strokeStyle = color; g.lineWidth = 0.18; g.lineCap = "round"; g.beginPath(); g.moveTo(X, Y); if (d === "h") g.lineTo(X + 1, Y); else g.lineTo(X, Y + 1); g.stroke(); g.restore();
  }

  function close() {
    dropHold(); flush(); keepThumb();
    if (gm && map && mapId) pub.now(mapId, map);
    if (unsubThumbs) unsubThumbs();
    clearTimeout(remoteTimer);
    if (unsubMap) unsubMap();
    offs.forEach((f) => f());
    view.destroy();
  }

  renderTools(); renderEmpty(); renderPanel();
  if (gm) showLib(inLib); else renderTop();
  // Karta BN wybrana w jej oknie: kliknięcie na mapie stawia pionek.
  win.placeNpc = (id, tries = 15) => {
    if (!map && !inLib && tries) { setTimeout(() => win.placeNpc(id, tries - 1), 200); return; } // mapa się wczytuje
    if (!map) { toast("Otwórz mapę. Kartę postawisz narzędziem „Pionki”."); return; }
    showLib(false); setTool("tokens");
    st.pawn = { cid: id, n: (npcs[id] || {}).n, img: npcImage(npcs[id] || {}) };
    renderPanel(); toast("Kliknij na mapie miejsce dla pionka.");
  };
  win.map = { get map() { return map; }, get id() { return mapId; }, view, commit, openMap, setTool, st, lib, session: session || null, showLib }; // do testów w konsoli
  return win;
}
