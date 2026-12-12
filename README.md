# Stół do kości

Wspólny stół do rzucania kośćmi online na sesje RPG (na start Warhammer Fantasy RPG 4. ed.).
Gracze mają konta i postacie z interaktywną kartą. Mistrz Gry prowadzi kampanie, a testy z karty toczą się na wirtualnym stole.

## Jak grać

1. Każdy zakłada **konto: nick i hasło** (bez maila). Hasła nie da się odzyskać samemu: w razie potrzeby właściciel stołu resetuje je w konsoli Firebase.
2. W **Twoich postaciach** tworzy się postacie (imię, rasa, portret) i wypełnia ich kartę. Postać można edytować i usuwać.
3. **Utwórz kampanię** (nazwa): kto ją zakłada, zostaje Mistrzem Gry (GM). Pozostali dołączają **kodem** albo linkiem `?lobby=kod`.
4. Przy dołączaniu wybiera się postać z biblioteki albo tworzy nową. Do kampanii trafia jej **kopia**: zmiany w kampanii nie ruszają biblioteki ani innych kampanii.
   GM może prowadzić bez postaci.
5. GM klika **Rozpocznij sesję**. „Zakończ sesję” odsyła wszystkich do lobby. Karty i kronika zostają, a na następnej sesji gra się tymi samymi postaciami.

Kampanie, w których się gra, są na ekranie startowym („Wejdź”). „Wyjdź” tylko się rozłącza, a „Odejdź z kampanii” usuwa postać z drużyny.

## Karta postaci

- Układ według polskiej karty WFRP 4 ed.:
  - Strona 1: dane postaci, cechy (początkowa, rozwinięcia, aktualna), szybkość, przeznaczenie, bohater, doświadczenie, umiejętności podstawowe i zaawansowane, talenty, ambicje, drużyna.
  - Strona 2: broń, pancerz i punkty pancerza, wyposażenie, obciążenie, zamożność, żywotność, czary, grzech, psychologia, zepsucie.
  - Logo ani grafik z oryginalnej karty nie kopiujemy.
- Wartości liczone same: cechy aktualne, sumy umiejętności, chód i bieg, żywotność (BS + 2×BWt + BSW, Twardziel), obciążenie, suma PD.
- Każde pole zapisuje się samo, pole po polu, więc GM i gracz mogą pisać jednocześnie.
- Kartę otwiera przycisk „Karta postaci” albo kliknięcie portretu. Okno da się przesuwać, zmieniać jego rozmiar i zwijać na pasek u dołu.

## Testy

- Kliknięcie cechy albo umiejętności na własnej karcie otwiera okno testu:
  - trudność od Bardzo łatwy (+60) do Ekstremalnie trudny (−30), domyślnie Wymagający (±0),
  - dodatkowy modyfikator co 10,
  - opcja testu ukrytego.
- Wynik liczy się według zasad 4 ed.:
  - sukces, gdy rzut ≤ wartość; 01–05 to zawsze sukces, 96–00 zawsze porażka,
  - PS = dziesiątki wartości − dziesiątki rzutu,
  - dublet (11, 22, … 00) to krytyczny sukces albo krytyczna porażka w każdym teście.
- Kolory: zielony to sukces, czerwony porażka, złoty krytyczny sukces, ciemnoczerwony krytyczna porażka. Testowana cecha świeci chwilę na karcie.
- Zwykły rzut k100 bez testu podświetla na chwilę cechy, przy których byłby sukcesem albo porażką. To tylko podpowiedź.
- GM klika cechę na karcie gracza i **zleca test** z narzuconą trudnością. Gracz widzi prośbę nad stołem i rzuca przyciskiem „Rzuć”.

## Rzuty

- Kliknięcie kości dodaje ją do rzutu, prawy przycisk odejmuje. Modyfikator zmienia się co 10. Próg sukcesu działa jak w `10k6>=4`.
- Szybki test WFRP pod kośćmi: wpisz wartość i rzuć k100.
- Własny zapis: `3k6+2`, `1d20-1`, `k%`, `10k6>=4`, `2k6+1k8+3`.

Tryby rzutu:

| Tryb | Kto widzi wynik | Jak to działa |
|---|---|---|
| Publiczny | wszyscy | Rzucający losuje i zapisuje wynik w `rolls/`. |
| Ukryty (gracze) | tylko GM | W `rolls/` są tylko rozmiary kości i „Ukryty test”. Wynik losuje przeglądarka GM (`gmResults/`). Nazwę testu, wartość i modyfikatory widzi tylko GM (`gmDetails/`). |
| Prywatny (GM) | tylko GM | Zapis w `gmPrivate/`. Inni nie wiedzą nawet, że był rzut. |

Kronika z prawej jest krótka: postać, test, PS, wynik. Pełne szczegóły (wartość, trudność, modyfikator, kości, PS, czas) są pod przyciskiem **?**.

## Mistrz Gry

- Widzi i edytuje karty wszystkich postaci w kampanii (cechy, ekwipunek, PD…).
- Wybiera **wygląd stołu**: Karczemne sukno, Kometa Sigmara, Młot Sigmara, Karak, Athel Loren albo Gwiazda Chaosu. Wszyscy widzą ten sam stół.
- Kliknięcie portretu innego gracza daje: kartę postaci, **Przekaż status GM** (także w trakcie sesji) i **Usuń z kampanii**.
- Gdy GM jest offline dłużej niż 2 minuty, inni gracze mogą przejąć rolę.

## Baza danych

```
users/{uid}/profile            nick, skórka kości
users/{uid}/campaigns/{kod}    skróty do kampanii gracza
characters/{uid}/{id}          biblioteka postaci (name, race, portrait, system, data)
lobbies/{kod}/meta             gm, state, name, table, system
lobbies/{kod}/members/{uid}    gracz w kampanii, charId
lobbies/{kod}/sheets/{uid}     kopia postaci w kampanii (czyta i pisze właściciel i GM)
lobbies/{kod}/requests/{id}    testy zlecone przez GM
lobbies/{kod}/rolls, gmResults, gmDetails, gmPrivate, presence, kicked
```

Uprawnienia pilnują reguły w `database.rules.json` (po stronie serwera), nie kod strony.

## Inne systemy RPG

Zasady systemu są w `js/systems/`:
- `wfrp4.js`: cechy, umiejętności, trudności, wynik testu i wartości liczone,
- `index.js`: rejestr systemów.

Nowy system to nowy moduł z tymi samymi funkcjami (`blank`, `normalize`, `derived`, `testable`, `resolve`) i własna karta w `js/ui/`.

## Portrety i skórki

- Rasy i portrety: `js/portraits.js`, obrazy w `portraits/` (3:4, szkic w przygaszonych kolorach).
- Skórki kości: `js/skins.js`.
- Stoły: `js/tables.js` (rysowane w kodzie).

## Budowa

| Plik | Za co odpowiada |
|---|---|
| `js/firebase.js`, `js/account.js` | start Firebase, konta (nick zamieniany na techniczny adres, hasło) |
| `js/characters.js` | biblioteka postaci i zapis karty pole po polu |
| `js/session.js` | kampania, członkowie, obecność, rola GM, sesja, zlecone testy |
| `js/rolls.js` | wysyłanie i odbiór rzutów, ukryte wyniki i szczegóły dla GM |
| `js/dice.js` | zapis rzutu, losowanie, symulacja toczenia, rysowanie kości |
| `js/table.js`, `js/tables.js` | stół (canvas) i jego wyglądy |
| `js/systems/*` | zasady systemów RPG |
| `js/ui/sheet.js`, `js/ui/window.js`, `js/ui/test-dialog.js` | karta postaci, okna pływające, okno testu |
| pozostałe `js/ui/*` | postać, karty graczy, tacka z kośćmi, kronika, skórki |
| `js/app.js` | przełączanie widoków i łączenie modułów |

## Firebase

- Projekt `kosci-online` (plan Spark, darmowy). Musi być włączone **Authentication → Email/Password**.
- Reguły z `database.rules.json` wkleja się w konsoli: Realtime Database → Reguły → Opublikuj.
- Konfiguracja aplikacji jest w `js/firebase-config.js`. To dane jawne, a dostępu pilnują reguły.
- Lokalnie stronę trzeba serwować przez HTTP, bo moduły JS nie działają z `file://`.
- Hosting: GitHub Pages z gałęzi `main`.
