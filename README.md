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
- Postać z biblioteki i jej karta w kampanii są trzymane razem w obie strony: zmiany z sesji (także GM) trafiają do biblioteki i na odwrót. Wygrywa nowsza wersja karty.
- Kartę otwiera przycisk „Karta postaci” albo kliknięcie portretu. Okno da się przesuwać, zmieniać jego rozmiar i zwijać na pasek u dołu.
- Okienko **Obrażenia** (strona 1): walka bez broni (BS) i każda broń z karty z polem obrażeń w zapisie podręcznika, np. „+BS+4”. Przycisk „⚔ Atak” rzuca jawnie k10 i dodaje te obrażenia (w kronice „Obrażenia: Topór (1k10+6)”).

## Testy

- Kliknięcie cechy albo umiejętności na własnej karcie otwiera okno testu:
  - trudność: Bardzo łatwy (+30), Łatwy (+20), Rutynowy (+10), Przeciętny (0, domyślnie), Wymagający (−10), Trudny (−20), Bardzo trudny (−30),
  - GM może dodać własny modyfikator,
  - wartość końcowa liczy się na bieżąco,
  - tryb: publiczny, prywatny albo ukryty.
- Wynik liczy się według zasad 4 ed. (`js/systems/wfrp4.js`, ustawienia w `RULES`):
  - sukces, gdy rzut ≤ wartość,
  - **Szczęście** (01–03) to zawsze sukces, **Pech** (97–100) zawsze porażka,
  - PS = dziesiątki wartości − dziesiątki rzutu, 0 PS może być sukcesem albo porażką,
  - dublet (11, 22, … 00) to krytyczny sukces albo krytyczna porażka.
- Po rzucie na stole pojawia się panel wyniku: portret, cecha, wartość, trudność, modyfikator, cel, rzut, PS, Szczęście lub Pech.
- Szczęście i Pech mają oprawę (przybliżenie, poświata, cząsteczki, trzęsienie, dźwięk). Nie zmienia ona wyniku ani toczenia kości. Siłę efektów, głośność i trzęsienie ustawia się pod ⚙.
- Testowana cecha świeci na karcie na zielono albo czerwono. Zwykły k100 bez testu podświetla cechy, przy których byłby sukcesem, ale niczego nie rozstrzyga.
- **Przerzut** z panelu wyniku: za Punkt Szczęścia (ubywa z karty) albo za zgodą GM. Poprzedni wynik zostaje w kronice.
- GM klika cechę na karcie gracza i **zleca test**. Gracz rzuca jednym przyciskiem „Rzuć k100”.
- Narzędzia GM: **test grupowy** (zestawienie sukcesów), **test przeciwstawny** (także z postacią niezależną; wygrywa więcej PS), **notatki** (kampania, BN, miejsca, wydarzenia), wiadomość do kilku graczy.
- **Tacka pamięta wybrane kości**: zestaw i modyfikator zostają po rzucie (także po odświeżeniu strony), zmienia je tylko gracz.
- **Znaki gwiezdne** (przycisk z gwiazdą na pasku): 20 znaków z pomocy dla graczy WFRP 4. GM losuje znak na k20 albo wybiera go ręcznie; panel pokazuje grafikę, opis, patronat, wygląd na niebie, porę roku i historię. Losowanie pokazuje wszystkim koło zodiaku na środku stołu. Aktywny znak jest wypalony w deskach karczmy po obu bokach widoku (z kręgiem astrologicznym i nazwą): żar biegnie po liniach, sypie iskrami i dymi, potem ślad się tli. Przy zmianie stary znak gaśnie. Grafiki w `assets/stol/gwiazdy/` (prompty w `prompty.md`).
- **Nastroje dźwiękowe i muzyka:** Mistrz Gry włącza wszystkim przy stole do dwóch zapętlonych nastrojów (28, np. Karczma i Deszcz) oraz jeden utwór muzyki tła (6) i ustawia ich głośność; każdy ma własną głośność i wyciszenie. Mistrz Gry może też zagrać wszystkim jednorazowy efekt (18, np. grzmot, szczęk mieczy, róg bojowy). Panel ma zakładki Ulubione, Nastroje, Muzyka i Efekty; ulubione (gwiazdka) zapisują się na koncie. Nagrania CC0 z Freesound, spis w `assets/stol/nastroje/zrodla.md`, `assets/stol/muzyka/zrodla.md` i `assets/stol/efekty/zrodla.md`. Strona, Szczęście i dołączenie gracza mają ciche dźwięki interfejsu (spis w `assets/stol/efekty/zrodla.md`).
- **Czary:** postać z zaznaczonym polem „Mag” na karcie ma przy stole przycisk „Czary”. Okno bierze czary z karty („Czary i modlitwy”: nazwa, PC, składniki) i trzy Sztuczki. Rzut na czar to test Języka Magicznego (czar działa, gdy PS ≥ PC), Splatanie Magii obniża PC wybranego czaru o zebrane PS, a Test Opanowania po zranieniu chroni zebraną moc. W magii Szczęście to 01–03 (czar wchodzi zawsze, plus ekstra efekt), a Pech 98–100: składnik spala się i pochłania Chaos, bez składnika jest Manifestacja Chaosu. Składnik kosztuje tyle szylingów, ile PC, i zużywa się tylko przy udanym czarze albo Pechu; licznik przy czarze pilnuje tego sam.
- **Blokada rzutów**: kłódka na pasku blokuje rzuty wszystkich graczy (GM rzuca dalej), a menu portretu blokuje jednego gracza (kłódka przy portrecie). Pilnują tego też reguły bazy.
- **Notatki gracza** (przycisk „Notatki” na górnym pasku stołu): prywatne zapiski w zakładkach Dziennik, Postacie, Miejsca, Zadania i tropy. Osobne w każdej kampanii, zapis sam po chwili, widzi je tylko właściciel (lobbies/{kod}/locks           blokady rzutów: all (cały stół), u/{uid} (gracz); pisze GM
lobbies/{kod}/astro/cur       aktywny znak gwiezdny { n, how: los|wybor, ts }; pisze GM
lobbies/{kod}/astro/hist      historia znaków
users/{uid}/notes/{kod}).

## Rzuty

- Kliknięcie kości dodaje ją do rzutu, prawy przycisk odejmuje. Modyfikator zmienia się co 10.
- Własny zapis: `3k6+2`, `1d20-1`, `k%`, `10k6>=4`, `2k6+1k8+3`.

Tryby rzutu:

| Tryb | Kto widzi wynik | Jak to działa |
|---|---|---|
| Publiczny | wszyscy | Rzucający losuje i zapisuje wynik w `rolls/`. |
| Prywatny | rzucający i GM | Zapis w `whisper/{uid}/`. Inni nie wiedzą nawet, że był rzut. |
| Ukryty (gracze) | tylko GM | W `rolls/` są tylko rozmiary kości i „Ukryty test”. Wynik losuje przeglądarka GM (`gmResults/`). Szczegóły widzi tylko GM (`gmDetails/`). |

Wyniki losuje przeglądarka, a reguły bazy pilnują, kto co czyta. Rozstrzyganie po stronie serwera wymagałoby planu Blaze i Cloud Functions.

## Komunikacja

- Prośba GM o test wyskakuje graczowi jako duża karta na środku ekranu (nad oknami kart), z sygnałem rogu i migającym tytułem karty przeglądarki. „Później” zwija ją do paska nad stołem.
- Przerzut: „Poproś Mistrza Gry o przerzut” wysyła prośbę (lobbies/{kod}/rerollAsks). GM widzi ją nad stołem z przyciskami Zgoda i Odmowa; po zgodzie przerzut wykonuje się sam u gracza. Za Punkt Szczęścia przerzuca się od razu. GM przerzuca swoje testy bez pytania.
- Żywotność: pasek pod portretem przy stole (♥ obecna / max z karty postaci; pole „Żywotność ręcznie” na stronie 2 karty nadpisuje wyliczone maksimum). Gracz widzi tylko swój, GM wszystkie; kliknięcie otwiera szybkie − Rany / + Leczenie / Pełna (zapis w polu „Obecna” na karcie).
- Pole pisania czatu i wiadomości prywatnych zajmuje całą szerokość panelu, rozmówcy są w rzędzie u góry.

- Panel z prawej ma zakładki: **Rzuty**, **Czat**, **Prywatne**, **System**.
- Prywatne wiadomości: GM pisze do jednego albo kilku graczy, gracz tylko do GM. Prawy przycisk na portrecie → „Wyślij prywatną wiadomość”. Nowa wiadomość daje cichy dźwięk i kopertę z licznikiem przy portrecie nadawcy.
- Każdy czyta tylko swoją skrzynkę (`inbox/{uid}`), pilnują tego reguły bazy.

## Karty postaci niezależnych

Każde konto ma bibliotekę kart BN i potworów, wspólną dla wszystkich kampanii, które prowadzi. Otwiera ją przycisk „Karty BN” na ekranie startowym, „Postacie niezależne” w lobby i to samo w „Narzędziach GM” przy stole. Gracze nie mają do kart dostępu.

- **Foldery:** karty układa się w folderach (np. na przygodę albo walkę), z szukaniem i przeciąganiem. Menu folderu otwiera wszystkie jego karty naraz (do 8).
- **Karta** ma układ bloku postaci niezależnej z podręcznika: Szybkość, cechy i Żywotność w jednym rzędzie, niżej stany, broń, umiejętności, pancerz, Cechy Stworzeń, talenty, ekwipunek, czary i notatki. Pusta Żywotność liczy się z cech. Poza edycją puste działy są ukryte.
- **W grze:** każda karta to osobne okno, więc w walce może być otwartych kilka obok siebie. Kliknięcie cechy albo kostki przy umiejętności rzuca test, miecze przy broni rzucają obrażenia (k10 + broń). Przełącznik „Rzuty: jawne / ukryte” decyduje, czy widzą je gracze.
- **Kopie:** „Zrób kopie…” robi do 12 ponumerowanych kart z własną Żywotnością.
- **Na mapie:** kartę stawia się z jej menu albo z narzędzia „Pionki”. Kliknięcie takiego pionka otwiera kartę; ta sama karta postawiona drugi raz robi swoją kopię. Powiązanie pionka z kartą zna tylko Mistrz Gry.
- **Portret** (gotowy albo z pliku) można pokazać graczom, z imieniem albo bez.

## Mapa taktyczna

Mapa z polami (domyślnie jedno pole to 2 m) otwiera się w osobnym oknie przyciskiem „Mapa”. Strzałką na pasku okna każde okno (mapę, kartę, czary, notatki) można wyciągnąć poza przeglądarkę, na przykład na drugi monitor; zamknięcie albo ponowne kliknięcie strzałki wkłada je z powrotem. Strona ze stołem musi pozostać otwarta.

**Mistrz Gry** ma bibliotekę map na swoim koncie (wspólną dla wszystkich jego kampanii) i edytor:

- **Warsztat map:** przycisk na ekranie startowym (oraz „Mapy na sesję” w lobby) otwiera bibliotekę bez rozpoczynania sesji. Mapy układa się w folderach, z miniaturami i szukaniem; mapę można przeciągnąć na inny folder. Przygotowane mapy czekają pod przyciskiem „Mapa” w każdej kampanii.
- **Teren:** 36 bezszwowych tekstur (przyroda, góry, woda, podłogi, dachy) malowane pędzlem, prostokątem albo wypełnieniem. Granice naturalnych terenów mieszają się same, podłogi mają równe krawędzie. Trudny teren kosztuje 2 pola ruchu.
- **Ściany:** mur, ściana drewniana i murek linią albo całym pokojem; drzwi, okna i kraty na krawędzi pola.
- **Obiekty:** około 190 w grupach: las, bagno, góry, jaskinia, filary do sklepienia, lochy, świątynia, wnętrza, miasto i port, obóz i wojna, magia; szukanie po nazwie, obracanie (R), skala, odbicie, kolejność.
- **Światło:** pora dnia (dzień, zmierzch, noc, ciemność) i światła, które rzucają cienie za ścianami, zamkniętymi drzwiami, skałą i filarami. Kominki, świece, latarnie i kryształy świecą same, każdemu obiektowi można nadać zasięg i kolor, a pionkowi dać świecę, pochodnię albo latarnię. Po ciemku samo odsłanianie mgły działa tylko tam, gdzie pada światło.
- **Pionki:** postacie graczy (portret i Szybkość z karty), wrogowie i BN z automatyczną numeracją; rozmiar, kolor, ukrycie, pokonany.
- **Mgła wojny:** odsłanianie pędzlem albo prostokątem i samo odsłanianie tego, co widzą postacie po ruchu (ściany i zamknięte drzwi zasłaniają).
- **Ruch:** pionki przesuwa tylko Mistrz Gry. Zaznaczony pionek pokazuje zasięg Chodu i Biegu, a przeciąganie liczy pola i metry. Kliknięcie drzwi je otwiera albo zamyka.
- Ctrl+Z i Ctrl+Y cofają i ponawiają, cyfry 1–9 zmieniają narzędzie, kółko przybliża, prawy przycisk przesuwa mapę.

**Gracze** widzą mapę dopiero po „Pokaż graczom”: mogą ją przesuwać, przybliżać, mierzyć miarką i sprawdzać zasięg postaci. **Wskazywanie:** każdy przy stole może pokazać miejsce na mapie narzędziem „Wskaż”, przez Alt i kliknięcie albo przytrzymanie pustego pola. Wszyscy widzą przez 4,5 s krąg z imieniem w kolorze danej osoby, a gdy miejsce jest poza ekranem, strzałkę przy krawędzi (`lobbies/{kod}/pings/{uid}`). Do bazy, którą gracze czytają (`lobbies/{kod}/map`), trafiają tylko odsłonięte pola, bez ukrytych pionków i bez Szybkości wrogów.

## Ustawienia

Przycisk „Ustawienia” jest na ekranie startowym, w lobby i przy stole. Poza kontem dotyczą tylko tej przeglądarki.

- **Dźwięk:** dźwięki stołu z głośnością, osobno stukanie kości i sygnały, nastroje i muzyka z własną głośnością, próbki do posłuchania.
- **Wygląd:** rozmiar strony (automatyczny albo 70–150%), pełny ekran, siła efektów Szczęścia i Pecha, trzęsienie, fala światła na znaku, „Mniej animacji” dla słabszego komputera.
- **Powiadomienia:** powiadomienie systemowe, gdy strona jest w tle (prośba o test, prywatna wiadomość, nowa mapa, obrazek).
- **Konto:** wygląd kości, zmiana hasła, wylogowanie.

## Obrazki dla graczy

Mistrz Gry otwiera je z „Narzędzia GM”. Dodaje własne obrazki (plik, przeciągnięcie, Ctrl+V) albo bierze gotowe portrety potworów i postaci, wybiera, komu je pokazać (wszystkim lub wybranym graczom), i klika „Pokaż”. Graczowi obrazek otwiera się sam, a potem czeka pod przyciskiem „Obrazek”, dopóki Mistrz Gry go nie schowa.

Obrazki są zmniejszane w przeglądarce (najwyżej 1400 px i ok. 420 kB) i leżą na koncie Mistrza Gry (`users/{uid}/pics`). Gracze dostają kopię dopiero po pokazaniu (`lobbies/{kod}/show/{all lub uid}`); obrazek dla jednego gracza widzi tylko on i Mistrz Gry.

## Mistrz Gry

- Widzi i edytuje karty wszystkich postaci w kampanii (cechy, ekwipunek, PD…).
- Wybiera **wygląd stołu**: Karczemne sukno, Kometa Sigmara, Młot Sigmara, Karak, Athel Loren albo Gwiazda Chaosu. Wszyscy widzą ten sam stół.
- Kliknięcie portretu innego gracza daje: kartę postaci, **Przekaż status GM** (także w trakcie sesji) i **Usuń z kampanii**.
- Gdy GM jest offline dłużej niż 2 minuty, inni gracze mogą przejąć rolę.

## Stany i dźwięki

- **Stany** (Podpalenie, Krwawienie, Oślepienie, Panika, Ogłuszenie, Pochwycenie, Zmęczenie, Zatrucie, Powalenie, Oszołomienie, Zaskoczenie, Utrata przytomności) i **rany krytyczne** (nazwa, lokacja, skutki): ikonki pod portretem, okno po kliknięciu ikonek albo z menu portretu. Zmienia GM (każdemu) i gracz (sobie), widzą wszyscy. Ikonki w `assets/stol/stany/`.
- **Dźwięk kości** zależy od materiału skórki (kość, drewno, kamień, metal, szkło, żywica; `skinMaterial` w `js/skins.js`).

## Baza danych

```
users/{uid}/profile            nick, skórka kości
users/{uid}/campaigns/{kod}    skróty do kampanii gracza
characters/{uid}/{id}          biblioteka postaci (name, race, portrait, system, data)
lobbies/{kod}/meta             gm, state, name, table, system
lobbies/{kod}/members/{uid}    gracz w kampanii, charId
lobbies/{kod}/sheets/{uid}     postać w kampanii (czyta i pisze właściciel i GM)
lobbies/{kod}/requests/{id}    testy zlecone przez GM
lobbies/{kod}/rolls, whisper, gmResults, gmDetails, presence, kicked
lobbies/{kod}/chat, inbox/{uid}  czat i prywatne wiadomości
lobbies/{kod}/gmNotes         notatki GM (tylko GM)
users/{uid}/notes/{kod}       notatki gracza z kampanii (tylko on)
lobbies/{kod}/status/{uid}    stany (c) i rany krytyczne (crit); pisze GM albo właściciel
lobbies/{kod}/rerollAsks     prośby o przerzut (gracz tworzy, GM ustawia st = ok/no)
characters/{uid}/{id}/gms     zgoda dla GM kampanii, w której gra ta postać
```

Uprawnienia pilnują reguły w `database.rules.json` (po stronie serwera), nie kod strony.

## Inne systemy RPG

Zasady systemu są w `js/systems/`:
- `wfrp4.js`: cechy, umiejętności, trudności, wynik testu i wartości liczone,
- `index.js`: rejestr systemów.

Nowy system to nowy moduł z tymi samymi funkcjami (`blank`, `normalize`, `derived`, `testable`, `resolve`) i własna karta w `js/ui/`.

## Portrety i skórki

- Rasy i portrety: `js/portraits.js`, obrazy w `portraits/` (3:4, szkic w przygaszonych kolorach), 32 portrety: po 6–8 na rasę.
- Skórki kości: `js/skins.js`, 28 zestawów (m.in. drewniane, kamienne, marmur, onyks, gwiezdny pył, lawa, opal, bursztyn, złote żyły, patyna). Pole `mix` to kolory wzorów mieszanych, `pattern` może być listą wzorów (marmur, wir, przejście po skosie, galaktyka, brokat, lawa, opal, żyły, dym, patyna, błyskawica). Ciało kości rysuje się raz do pamięci podręcznej (`dieBody` w `js/dice.js`) z fazowaną krawędzią i odblaskiem.
- Znaki na środku stołów: obrazy w `assets/stol/znaki/` (kompas, kometa, młot, kowadło, liście, gwiazda), barwione polem `emblemColor` stołu; gdy obraz się nie wczyta, znak rysuje się w kodzie (`EMBLEMS` w `js/tables.js`).
- Stoły: `js/tables.js` (rysowane w kodzie; „Skórzana mata” i „Dębowy blat” z tekstur).
- Motyw „Karczma”: `motyw.css` i osobne pliki w `assets/stol/` (drewno, skóra, pergamin, narożnik, rama portretu, ozdoby, ikony w `ikony/`). Grafiki z ChatGPT; inny wygląd to podmiana zmiennych na górze `motyw.css`.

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
| `js/map/*`, `js/ui/map-window.js`, `mapa.css` | mapa taktyczna: katalog kafli i obiektów, model (ruch, wzrok, wersja dla graczy), rysowanie, zapis, okno edytora |
| `js/npc.js`, `js/ui/npc.js`, `bn.css` | karty postaci niezależnych: zapis na koncie, okna kart, biblioteka |
| `js/folders.js`, `js/ui/library.js` | wspólna półka z folderami (mapy i karty BN) |
| pozostałe `js/ui/*` | postać, karty graczy, tacka z kośćmi, kronika, skórki |
| `js/app.js` | przełączanie widoków i łączenie modułów |

## Firebase

- Projekt `kosci-online` (plan Spark, darmowy). Musi być włączone **Authentication → Email/Password**.
- Reguły z `database.rules.json` wkleja się w konsoli: Realtime Database → Reguły → Opublikuj.
- Konfiguracja aplikacji jest w `js/firebase-config.js`. To dane jawne, a dostępu pilnują reguły.
- Lokalnie stronę trzeba serwować przez HTTP, bo moduły JS nie działają z `file://`.
- Hosting: GitHub Pages z gałęzi `main`.
