# Stół do kości

Wspólny stół do rzucania kośćmi online na sesje RPG (Warhammer Fantasy, D&D i inne).
Gracze zakładają lobby, wybierają postać i portret, a Mistrz Gry rozpoczyna sesję przy wirtualnym stole.

## Jak grać

1. Ktoś otwiera stronę i klika **Utwórz nowe lobby**. Kto zakłada lobby, zostaje Mistrzem Gry (GM).
2. Reszta dołącza **kodem** (np. `KR4ST`) albo linkiem `?lobby=kod` (przycisk „Kopiuj zaproszenie”).
3. Każdy wpisuje swoje imię, imię postaci, wybiera rasę, portret i zestaw kości, a potem klika „Jestem gotów”.
4. GM klika **Rozpocznij sesję**. „Zakończ sesję” odsyła wszystkich z powrotem do lobby, a kronika rzutów zostaje.

Po odświeżeniu strony albo utracie połączenia wraca się do tej samej sesji z tą samą postacią i rolą:
przeglądarka ma stały, niewidoczny identyfikator (anonimowe logowanie Firebase).

## Rzuty

- Kliknięcie kości dodaje ją do przygotowywanego rzutu (licznik na kości), prawy przycisk odejmuje.
  Pod kośćmi jest pula z przyciskami „−” i „✕”, modyfikator, przewaga i utrudnienie (k20) oraz próg sukcesu (np. 10k6 ≥ 4).
- **Test procentowy WFRP**: wpisz wartość umiejętności i kliknij „Testuj k100”. Wynik pokazuje sukces lub porażkę i poziomy sukcesu (PS),
  01–05 to zawsze sukces, 96–00 to zawsze porażka. Na stole k100 toczy się jako dwie k10: dziesiątki i jednostki.
- Własny zapis: `3k6+2`, `1d20-1`, `k%`, `2k20kh1`, `2k20kl1`, `10k6>=4`, `2k6+1k8+3`.

Tryby rzutu:

| Tryb | Kto widzi wynik | Jak to działa |
|---|---|---|
| Publiczny | wszyscy | rzucający losuje i zapisuje wynik w `rolls/` |
| Ukryty (gracze) | tylko GM | gracz zapisuje w `rolls/` same rozmiary kości; wynik losuje przeglądarka GM i zapisuje w `gmResults/`, które reguły bazy pokazują tylko GM. Gracz i reszta stołu widzą „?”. Gdy GM jest offline, rzut czeka na rozstrzygnięcie |
| Prywatny (GM) | tylko GM | zapis w `gmPrivate/`, inni nie dostają nawet informacji o rzucie |

Animacja zależy tylko od ziarna, nie od wyniku, więc z ruchu kości nie da się odczytać ukrytego wyniku.

Stół pokazuje jeden rzut naraz: nowy rzut czyści stół, a rzuty, które przyjdą w trakcie animacji, czekają w kolejce.

## Mistrz Gry

- Korona przy portrecie. Kliknięcie portretu innego gracza: **Przekaż status GM** albo **Usuń z lobby**.
- Chwilowe rozłączenie nie zabiera roli. Gdy GM jest offline dłużej niż 2 minuty, inni gracze mogą **przejąć rolę**.
- Gdy GM opuści lobby, rola przechodzi na kolejnego gracza (najpierw online, potem najdłużej obecnego).
- Statusy: zielona kropka = online, żółta = łączy się ponownie (do 60 s), szara = offline.

## Portrety

Lista ras i portretów jest w `js/portraits.js`, a obrazy w `portraits/` (wygenerowane w ChatGPT, arkusz po 4 na rasę). Wpis bez `src` rysuje się jako szkic zastępczy z kodu.
Żeby dodać portret, wrzuć plik do `portraits/` i dopisz wpis, np.:

```js
{ id: "dwarf-m1", sex: "m", src: "portraits/dwarf-m1.jpg" }
```

Nowa rasa to nowy obiekt w tablicy `RACES` (interfejs zbuduje zakładkę sam). Format: 3:4, np. 480×640 px, WebP lub PNG,
szkic ołówkiem lub tuszem, przygaszone kolory, jak ilustracja ze starego podręcznika.

## Skórki kości

Zestawy są w `js/skins.js` (kolory i wzór: runy, słoje, pęknięcia...). Nowa skórka to nowy wpis w `SKINS`.
Skórki to wyłącznie wygląd: nie mają dostępu do losowania.

## Budowa

| Plik | Za co odpowiada |
|---|---|
| `js/firebase.js` | start Firebase, anonimowe logowanie |
| `js/session.js` | lobby, członkowie, obecność, rola GM, start i koniec sesji |
| `js/rolls.js` | wysyłanie i odbiór rzutów, rozstrzyganie ukrytych przez GM |
| `js/dice.js` | zapis rzutu, losowanie, test WFRP, symulacja toczenia, rysowanie kości |
| `js/table.js` | stół (canvas), kolejka rzutów |
| `js/skins.js`, `js/portraits.js` | personalizacja |
| `js/ui/*` | widoki: postać, karty graczy, tacka z kośćmi, kronika, panel skórek |
| `js/app.js` | przełączanie widoków i łączenie modułów |
| `database.rules.json` | reguły bazy: uprawnienia GM, ukrywanie wyników |

## Firebase

Projekt `kosci-online` (plan Spark, darmowy). Wymaga włączonego **Authentication → Anonymous**.
Reguły z `database.rules.json` wkleja się w konsoli: Realtime Database → Reguły → Opublikuj.
Konfiguracja aplikacji jest w `js/firebase-config.js` (dane jawne, dostęp chronią reguły).

Lokalnie strona musi być serwowana przez HTTP (moduły JS nie działają z `file://`).
Hosting: GitHub Pages z gałęzi `main`.
