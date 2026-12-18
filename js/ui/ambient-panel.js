// Okno „Nastroje”: Mistrz Gry włącza do dwóch pętli i jeden utwór muzyki, ustawia ich głośność
// dla stołu i gra efekty jednorazowe; zakładki Ulubione / Nastroje / Muzyka / Efekty.
// Ulubione (gwiazdka) leżą na koncie: users/{uid}/favSounds/{id} = true, więc są te same na każdym komputerze.
// Każdy (też gracz) ustawia tu swoją głośność i wyciszenie.
import { h, toast, ico } from "./dom.js";
import { openWindow, getWindow } from "./window.js";
import { AMBIENCES, EFFECTS, MUSIC, SLOTS, MUSIC_SLOT, ambience, music } from "../ambient.js";

const TABS = [
  ["fav", "Ulubione"],
  ["moods", "Nastroje"],
  ["music", "Muzyka"],
  ["fx", "Efekty"],
];
const TAB_KEY = "kosci.ambientTab";
const icon = (x) => ico(x.icon || x.id);
const noteIcon = () => h("span", { class: "amb-note", "aria-hidden": "true", text: "♪" });

export function openAmbientPanel(session, engine) {
  const existing = getWindow("ambient");
  if (existing) { existing.restore(); return existing; }

  const fb = session.fb;
  const favRef = (id) => fb.ref("users/" + session.uid + "/favSounds" + (id ? "/" + id : ""));
  let favs = new Set();
  fb.db.get(favRef()).then((s) => { favs = new Set(Object.keys(s.val() || {})); render(); }).catch(() => {});
  function toggleFav(id) {
    const on = !favs.has(id);
    if (on) favs.add(id); else favs.delete(id);
    render();
    fb.db.set(favRef(id), on ? true : null).catch((e) => {
      if (on) favs.delete(id); else favs.add(id);
      render();
      toast("Nie udało się zapisać ulubionych: " + e.message, "err");
    });
  }

  let tab = localStorage.getItem(TAB_KEY) || "moods";
  const tabBar = h("div", { class: "amb-tabs", role: "tablist" });
  const list = h("div", { class: "amb-list" });
  const mixer = h("div", { class: "amb-mixer" });
  const status = h("p", { class: "muted small amb-status" });
  const silence = h("button", { type: "button", class: "btn ghost", onclick: () => save({}) }, "Cisza");

  const myVol = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(engine.prefs.vol * 100)) });
  const myMute = h("input", { type: "checkbox" });
  myMute.checked = engine.prefs.mute;
  myVol.addEventListener("input", () => engine.setPrefs({ vol: myVol.value / 100 }));
  myMute.addEventListener("change", () => engine.setPrefs({ mute: myMute.checked }));
  const mine = h("div", { class: "amb-mine" },
    h("label", { class: "amb-row" }, h("span", { text: "Moja głośność" }), myVol),
    h("label", { class: "amb-check" }, myMute, h("span", { text: "Wycisz nastroje i muzykę u mnie" })));

  const state = () => session.ambient || {};
  const save = (s) => session.setAmbient(s).catch((e) => toast("Nie udało się zmienić nastroju: " + e.message, "err"));

  function toggleMood(id) {
    const s = { ...state() };
    const slot = SLOTS.find((k) => s[k] && s[k].id === id);
    if (slot) { delete s[slot]; return save(s); }
    const free = SLOTS.find((k) => !s[k] || !ambience(s[k].id));
    if (!free) { toast("Grają już dwa nastroje: wyłącz jeden, żeby włączyć kolejny."); return; }
    s[free] = { id, vol: 0.7 };
    save(s);
  }
  // muzyka: jeden utwór naraz, kliknięcie innego go zastępuje
  function toggleMusic(id) {
    const s = { ...state() };
    const cur = s[MUSIC_SLOT];
    if (cur && cur.id === id) delete s[MUSIC_SLOT];
    else s[MUSIC_SLOT] = { id, vol: cur ? cur.vol : 0.5 };
    save(s);
  }
  const playFx = (e) => session.playSfx(e.id).catch((err) => toast("Nie udało się: " + err.message, "err"));

  const star = (id, name) => h("button", {
    type: "button", class: "amb-star" + (favs.has(id) ? " on" : ""),
    title: favs.has(id) ? "Usuń z ulubionych" : "Dodaj do ulubionych",
    "aria-label": (favs.has(id) ? "Usuń z ulubionych: " : "Dodaj do ulubionych: ") + name,
    "aria-pressed": favs.has(id) ? "true" : "false",
    onclick: (ev) => { ev.stopPropagation(); toggleFav(id); },
  }, favs.has(id) ? "★" : "☆");

  const moodTile = (a, on) => h("div", { class: "amb-cell" },
    h("button", { type: "button", class: "amb-tile" + (on ? " on" : ""), title: a.hint, onclick: () => toggleMood(a.id) },
      icon(a), h("span", { class: "amb-name", text: a.name }), h("small", { class: "amb-hint", text: a.hint })),
    star(a.id, a.name));
  const musicTile = (m, on) => h("div", { class: "amb-cell" },
    h("button", { type: "button", class: "amb-tile music" + (on ? " on" : ""), title: m.hint, onclick: () => toggleMusic(m.id) },
      noteIcon(), h("span", { class: "amb-name", text: m.name }), h("small", { class: "amb-hint", text: m.hint })),
    star(m.id, m.name));
  const fxBtn = (e) => h("div", { class: "amb-cell fx" },
    h("button", { type: "button", class: "amb-fx-btn", title: "Zagraj raz wszystkim: " + e.name, onclick: () => playFx(e) },
      icon(e), h("span", { text: e.name })),
    star(e.id, e.name));

  let volTimer = 0;
  function render() {
    const s = state();
    const gm = session.isGM;
    const active = SLOTS.filter((k) => s[k] && ambience(s[k].id));
    const mus = s[MUSIC_SLOT] && music(s[MUSIC_SLOT].id) ? s[MUSIC_SLOT] : null;
    const parts = active.map((k) => ambience(s[k].id).name);
    if (mus) parts.push("♪ " + music(mus.id).name);
    status.textContent = parts.length ? "Gra: " + parts.join(" + ") + "." : "Przy stole panuje cisza.";

    tabBar.hidden = list.hidden = !gm;
    silence.hidden = !gm || !parts.length;
    tabBar.replaceChildren(...TABS.map(([id, label]) => h("button", {
      type: "button", role: "tab", class: "amb-tab" + (tab === id ? " on" : ""), "aria-selected": tab === id ? "true" : "false",
      onclick: () => { tab = id; localStorage.setItem(TAB_KEY, id); render(); },
    }, id === "fav" ? "★ " + label : label)));

    const moodOn = (id) => active.some((k) => s[k].id === id);
    const musicOn = (id) => !!mus && mus.id === id;
    const grid = (items) => h("div", { class: "amb-grid" }, ...items);
    const fxRow = (items) => h("div", { class: "amb-fx" }, ...items);
    const sec = (title, el) => h("div", { class: "amb-sec" }, h("h4", { class: "amb-h", text: title }), el);
    if (tab === "moods") {
      list.replaceChildren(h("p", { class: "muted small", text: "Kliknij nastrój, żeby włączyć go wszystkim przy stole. Naraz grają najwyżej dwa (np. Karczma i Deszcz)." }),
        grid(AMBIENCES.map((a) => moodTile(a, moodOn(a.id)))));
    } else if (tab === "music") {
      list.replaceChildren(h("p", { class: "muted small", text: "Jeden utwór naraz, gra w pętli razem z nastrojami. Kliknij inny, żeby zmienić, albo ten sam, żeby wyłączyć." }),
        grid(MUSIC.map((m) => musicTile(m, musicOn(m.id)))));
    } else if (tab === "fx") {
      list.replaceChildren(h("p", { class: "muted small", text: "Efekt gra raz u wszystkich przy stole." }), fxRow(EFFECTS.map(fxBtn)));
    } else {
      const fm = AMBIENCES.filter((a) => favs.has(a.id));
      const fu = MUSIC.filter((m) => favs.has(m.id));
      const fe = EFFECTS.filter((e) => favs.has(e.id));
      list.replaceChildren(...(fm.length || fu.length || fe.length ? [
        fm.length ? sec("Nastroje", grid(fm.map((a) => moodTile(a, moodOn(a.id))))) : null,
        fu.length ? sec("Muzyka", grid(fu.map((m) => musicTile(m, musicOn(m.id))))) : null,
        fe.length ? sec("Efekty", fxRow(fe.map(fxBtn))) : null,
      ].filter(Boolean) : [h("p", { class: "muted amb-empty", text: "Nie masz jeszcze ulubionych. Kliknij ☆ przy nastroju, utworze albo efekcie, a pojawi się tutaj." })]));
    }

    const rows = active.map((k) => [k, ambience(s[k].id).name + " (dla stołu)"]);
    if (mus) rows.push([MUSIC_SLOT, "♪ " + music(mus.id).name + " (dla stołu)"]);
    mixer.hidden = !gm || !rows.length;
    mixer.replaceChildren(...rows.map(([k, label]) => {
      const r = h("input", { type: "range", min: "0", max: "100", value: String(Math.round((s[k].vol ?? 0.7) * 100)) });
      r.addEventListener("input", () => {
        clearTimeout(volTimer);
        volTimer = setTimeout(() => save({ ...state(), [k]: { id: s[k].id, vol: r.value / 100 } }), 250);
      });
      return h("label", { class: "amb-row" }, h("span", { text: label }), r);
    }));
  }

  const body = h("div", { class: "amb-panel" },
    status, mixer, h("div", { class: "row" }, silence), tabBar, list, h("hr"), mine);

  const onChange = () => render();
  const win = openWindow({
    id: "ambient", title: "Nastroje", icon: "dzwon", body, width: 640, height: 680,
    onClose: () => { session.removeEventListener("ambient", onChange); session.removeEventListener("change", onChange); },
  });
  session.addEventListener("ambient", onChange);
  session.addEventListener("change", onChange);
  onChange();
  return win;
}
