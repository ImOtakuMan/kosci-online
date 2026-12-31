// Okno ustawień: dźwięk, wygląd, powiadomienia i konto. Wszystko poza kontem dotyczy tej przeglądarki.

import { h, hostDoc, toast, ico, confirmBox } from "./dom.js";
import { SCALE_CHOICES, getScalePref, setScalePref } from "./scale.js";
import { ensureAudio, getSettings, setSettings, resetSettings, clack, luckySound, unluckySound, messageSound, wheelSound } from "../sound.js";
import { authError } from "../account.js";

let section = "sound";

// Powiadomienie systemowe, gdy strona jest w tle (włącza je gracz w ustawieniach).
export function ping(title, body) {
  if (!getSettings().notify || !document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const n = new Notification(title, { body, tag: "kosci" });
    n.onclick = () => { window.focus(); n.close(); };
  } catch { /* bez powiadomień */ }
}

// o: { account, ambient, onAmbient, onSkins, onLogout }
export function openSettings(o) {
  const body = h("div", { class: "set-body" }), tabs = h("div", { class: "s-tabs" });
  const check = (label, on, set, hint) => { const c = h("input", { type: "checkbox", onchange: () => set(c.checked) }); c.checked = !!on; return h("label", { class: "set-row" }, h("span", {}, label, hint ? h("small", { text: hint }) : null), c); };
  const range = (label, v, set, hint) => {
    const out = h("output", { text: Math.round(v * 100) + "%" });
    const r = h("input", { type: "range", min: "0", max: "100", value: String(Math.round(v * 100)), "aria-label": label, oninput: () => { out.textContent = r.value + "%"; set(r.value / 100); } });
    return h("div", { class: "set-row" }, h("span", {}, label, hint ? h("small", { text: hint }) : null), h("span", { class: "set-range" }, r, out));
  };
  const row = (label, el, hint) => h("div", { class: "set-row" }, h("span", {}, label, hint ? h("small", { text: hint }) : null), el);
  const head = (t) => h("h3", { class: "sub-h", text: t });
  const btn = (t, fn, cls = "") => h("button", { type: "button", class: "btn " + cls, onclick: fn }, t);
  const play = (fn) => () => { ensureAudio(); if (!getSettings().sound) { toast("Dźwięki stołu są wyłączone."); return; } fn(); };

  const PANELS = {
    sound() {
      const s = getSettings(), a = o.ambient.prefs;
      const amb = (p) => { o.ambient.setPrefs(p); o.onAmbient(); };
      return [head("Stół"),
        check("Dźwięki stołu", s.sound, (v) => { setSettings({ sound: v }); render(); }),
        s.sound ? [range("Głośność stołu", s.volume, (v) => setSettings({ volume: v })),
          check("Stukanie kości", s.dice, (v) => setSettings({ dice: v })),
          check("Sygnały", s.alerts, (v) => setSettings({ alerts: v }), "wiadomość, prośba o test, nowy gracz, wskazanie na mapie"),
          h("div", { class: "set-play" }, h("span", { text: "Posłuchaj:" }), btn("Kości", play(() => [0, 90, 210].forEach((t) => setTimeout(() => clack(0.9), t))), "small"), btn("Szczęście", play(luckySound), "small"), btn("Pech", play(unluckySound), "small"), btn("Wiadomość", play(messageSound), "small"), btn("Koło zodiaku", play(() => wheelSound(18 * 125, 5200)), "small"))] : null,
        head("Nastroje i muzyka"),
        check("Graj nastroje, muzykę i efekty Mistrza Gry", !a.mute, (v) => { amb({ mute: !v }); render(); }),
        a.mute ? null : range("Głośność nastrojów", a.vol, (v) => amb({ vol: v }))];
    },
    look() {
      const s = getSettings();
      const scale = h("select", { onchange: () => setScalePref(scale.value) }, ...SCALE_CHOICES.map(([v, t]) => h("option", { value: v, text: t })));
      scale.value = getScalePref();
      const full = btn(document.fullscreenElement ? "Wyjdź z pełnego ekranu" : "Włącz pełny ekran", async () => {
        try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { toast("Przeglądarka nie pozwala na pełny ekran.", "err"); }
        render();
      });
      return [head("Strona"),
        row("Rozmiar strony", scale, "„Automatycznie” dopasowuje stół do wielkości okna"),
        document.fullscreenEnabled ? row("Pełny ekran", full) : null,
        head("Efekty"),
        check("Mniej animacji", s.calm, (v) => { setSettings({ calm: v }); render(); }, "dla słabszego komputera: bez błysków, trzęsienia, fali światła i migotania ognia"),
        s.calm ? null : [range("Siła efektów Szczęścia i Pecha", s.intensity, (v) => setSettings({ intensity: v })),
          check("Trzęsienie stołu przy Pechu", s.shake, (v) => setSettings({ shake: v })),
          check("Fala światła na wypalonym znaku", s.wave, (v) => setSettings({ wave: v }))],
        h("p", { class: "muted", text: "Efekty to sama oprawa: nie zmieniają wyniku ani toczenia kości." })];
    },
    alerts() {
      const s = getSettings(), can = "Notification" in window, perm = can ? Notification.permission : "denied";
      return [head("Gdy strona jest w tle"),
        check("Powiadomienia systemowe", s.notify && perm === "granted", async (v) => {
          if (v && can && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
          const ok = can && Notification.permission === "granted";
          setSettings({ notify: v && ok });
          if (v && !ok) toast("Przeglądarka blokuje powiadomienia z tej strony.", "err");
          render();
        }, "prośba o test, prywatna wiadomość, nowa mapa albo obrazek"),
        !can ? h("p", { class: "muted", text: "Ta przeglądarka nie obsługuje powiadomień." }) : perm === "denied" ? h("p", { class: "muted", text: "Powiadomienia są zablokowane. Odblokujesz je w przeglądarce: kliknij ikonę obok adresu strony i zezwól na powiadomienia." }) : null];
    },
    account() {
      const acc = o.account, user = acc.fb.auth.currentUser, guest = !user || user.isAnonymous;
      const old = h("input", { type: "password", autocomplete: "current-password", required: true }), p1 = h("input", { type: "password", autocomplete: "new-password", minlength: "6", required: true }), p2 = h("input", { type: "password", autocomplete: "new-password", minlength: "6", required: true });
      const msg = h("p", { class: "error", hidden: true });
      const fail = (t) => { msg.textContent = t; msg.hidden = false; };
      const form = h("form", { class: "set-pass", onsubmit: async (e) => {
        e.preventDefault(); msg.hidden = true;
        if (p1.value !== p2.value) { fail("Nowe hasła nie są takie same."); return; }
        try { await acc.changePassword(old.value, p1.value); form.reset(); toast("Hasło zmienione."); } catch (x) { fail(/invalid-credential|wrong-password/.test(x.code || "") ? "Obecne hasło jest niepoprawne." : authError(x)); }
      } }, h("label", {}, h("span", { text: "Obecne hasło" }), old), h("label", {}, h("span", { text: "Nowe hasło (co najmniej 6 znaków)" }), p1), h("label", {}, h("span", { text: "Powtórz nowe hasło" }), p2), msg,
      h("div", { class: "row end" }, h("button", { type: "submit", class: "btn" }, "Zmień hasło")));
      return [head("Konto"), row("Zalogowano jako", h("b", { text: acc.nick })),
        row("Wygląd moich kości", btn("Moje kości", () => { dlg.close(); o.onSkins(); })),
        row("Wyloguj z tej przeglądarki", btn("Wyloguj", async () => { if (await confirmBox("Wylogować się z konta " + acc.nick + "?", "Wyloguj")) { dlg.close(); o.onLogout(); } }, "danger")),
        guest ? null : [head("Zmiana hasła"), form]];
    },
  };
  const NAMES = [["sound", "Dźwięk"], ["look", "Wygląd"], ["alerts", "Powiadomienia"], ["account", "Konto"]];
  function render() {
    tabs.replaceChildren(...NAMES.map(([id, t]) => h("button", { type: "button", class: id === section ? "on" : "", onclick: () => { section = id; render(); } }, t)));
    body.replaceChildren(...PANELS[section]().flat(Infinity).filter(Boolean));
  }
  const dlg = h("dialog", { class: "parchment-dialog settings-dialog" }, h("h2", {}, ico("ustawienia"), "Ustawienia"), tabs, body,
    h("div", { class: "row end" }, btn("Przywróć domyślne", () => { resetSettings(); setScalePref("auto"); o.ambient.setPrefs({ vol: 0.6, mute: false }); o.onAmbient(); render(); toast("Przywrócono ustawienia domyślne."); }), h("span", { class: "spacer" }), btn("Gotowe", () => dlg.close(), "primary")));
  dlg.addEventListener("close", () => dlg.remove());
  render();
  hostDoc().body.append(dlg);
  dlg.showModal();
}
