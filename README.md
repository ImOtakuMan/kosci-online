# Stół do kości

Wspólny stół do rzucania kośćmi online dla RPG i gier bitewnych. Każdy otwiera ten sam link
z pokojem (`?pokoj=nazwa`), wpisuje imię i rzuca. Wszyscy w pokoju widzą tę samą animację,
wynik i historię.

## Jak to działa

- Rzucający losuje wyniki (`crypto.getRandomValues`) i ziarno animacji, a potem zapisuje rzut w Firebase Realtime Database.
- Pozostali dostają rzut na żywo i odtwarzają symulację z tym samym ziarnem, więc kości toczą się identycznie u wszystkich.
- Bez konfiguracji Firebase strona działa w trybie lokalnym (karty jednej przeglądarki), co wystarcza do testów.

Pliki: `index.html`, `style.css`, `app.js` (interfejs), `dice.js` (zapis rzutu, symulacja, rysowanie),
`sync.js` (Firebase lub tryb lokalny), `firebase-config.js`, `database.rules.json` (reguły bazy).

## Zapis rzutów

- `3k6+2`, `1d20-1` (k i d działają tak samo), `k%` albo `k100`
- `2k20kh1` przewaga (weź wyższą), `2k20kl1` utrudnienie
- `10k6>=4` liczba sukcesów (np. Warhammer)
- kilka rodzajów naraz: `2k6+1k8+3`

## Uruchomienie z Firebase

1. https://console.firebase.google.com → Dodaj projekt (Google Analytics niepotrzebne).
2. Kompilacja → Realtime Database → Utwórz bazę danych (lokalizacja `europe-west1`), tryb zablokowany.
3. W zakładce Reguły wklej zawartość `database.rules.json` i opublikuj.
4. Ustawienia projektu → Twoje aplikacje → ikona `</>` (aplikacja internetowa) → skopiuj obiekt `firebaseConfig`
   do `firebase-config.js` (musi zawierać `databaseURL`).

Plan Spark jest darmowy (1 GB danych, 10 GB transferu miesięcznie, 100 połączeń naraz).

## Hosting

Dowolny hosting statyczny, np. GitHub Pages: repozytorium → Settings → Pages → Deploy from branch `main`, folder `/`.
Lokalnie strona musi być serwowana przez HTTP (moduły JS nie działają z `file://`).
