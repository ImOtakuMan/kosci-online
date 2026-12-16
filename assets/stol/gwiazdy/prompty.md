# Prompty do znaków gwiezdnych

Znaki pochodzą z pomocy dla graczy „Znaki gwiezdne Starego Świata” (WFRP 4 ed.). Wygląd każdego znaku na niebie wzięto z Warhammer Wiki, strona „Star Signs” i strony poszczególnych znaków. Źródła wiki to WFRP 2 ed. The WFRP Companion oraz WFRP 4 ed. Archives of the Empire vol. II.

Grafiki to rysunki tuszem w stylu średniowiecznej ryciny na białym tle. Pierwsza wersja, z ikonami w stylu clipartu, była zbyt sztuczna. Tło usuwa `keyout.ps1`. Figury tnie `cellcut.ps1`: grupuje kreski i przypisuje je do komórki, w której leży ich środek. Aplikacja używa samej przezroczystości obrazu jako maski. Wypalenie w deskach, żar, iskry, dym i tlenie rysuje `js/ui/star-overlay.js`, więc obraz nie ma własnych efektów.

Pliki: `01.png` … `20.png`, numer znaku taki jak w dokumencie i na k20. Arkusze źródłowe są w folderze `Pulpit/Overcomplicated/Kości online/znaki_gwiezdne_rycina1.png` i `rycina2.png`.

## Arkusz 1 (znaki 1–10)

```text
KOSCI-GWIAZDY-3. Generate an image: a sheet of 10 astrological star-sign emblems in a clean grid of 5 columns x 2 rows, landscape, each centred in its own equal cell with a generous empty margin, nothing touching the cell edges, no grid lines, plain pure white background.
Style: authentic hand-drawn ink illustrations copied from a 15th-century astrological manuscript or an old woodcut star atlas (like medieval constellation figures). Dark brown-black ink only. Lively, slightly irregular hand-drawn outlines of MEDIUM-THIN weight (about 1.5% of the cell width), with a few interior contour lines and only sparse short hatching strokes; NO solid filled black masses, NOT a modern icon, NOT clipart, NOT a logo, NOT vector. Each figure has 4 to 7 tiny hollow star marks (small circles or six-pointed asterisks) placed on it like the stars of a constellation. All ten share the same line weight, scale and proportions. No text, letters or numbers; no frames or circles around the figures; no colour, no paper texture, no background.
Top row, left to right:
1) Wymund the Anchorite: the stern, bearded face of a hooded hermit, front view.
2) The Big Cross: a large X-shaped saltire cross of two crossed wooden beams.
3) The Limner's Line: a kneeling archer drawing a longbow.
4) Gnuthus the Ox: a standing ox in profile with heavy horns.
5) Dragomas the Drake: a rearing winged dragon in profile.
Bottom row, left to right:
6) The Gloaming (Evening Star): a thin twilight crescent moon with a cluster of stars beside it, one larger.
7) Grungni's Baldric: a dwarf warrior's broad baldric belt with a big square buckle and a war hammer hanging from it.
8) Mammit the Wise: a front-facing owl perched on a branch.
9) Mummit the Fool: a grinning jester's head in a fool's cap with bells.
10) The Two Bullocks: two oxen standing side by side facing each other.
```

## Arkusz 2 (znaki 11–20, z arkuszem 1 w załączniku)

```text
KOSCI-GWIAZDY-4. Generate an image: a second sheet in EXACTLY the same hand-drawn manuscript ink style, line weight, ink colour, scale and layout as the attached sheet: 10 astrological star-sign figures in a grid of 5 columns x 2 rows, landscape, each centred in its own equal cell with a generous empty margin, nothing touching the cell edges, no grid lines, plain pure white background. Medium-thin irregular hand-drawn outlines, a few interior lines, sparse short hatching, NO solid black masses, NOT clipart or icons. 4 to 7 tiny hollow star marks (small circles or six-pointed asterisks) on each figure like constellation stars. No text, letters or numbers; no frames; no colour.
Top row, left to right:
11) The Dancer: a whirling medieval woman dancing, flaring skirt, raised arms.
12) The Drummer: a medieval tabor drum with two crossed drumsticks.
13) The Piper: a capering medieval piper playing bagpipes.
14) Vobist the Faint: an empty void in the night sky: a ring of tiny star marks around an empty circular space with a few wisps of dark cloud, nothing inside.
15) The Broken Cart: a tilted wooden farm cart with only one wheel, the other axle broken.
Bottom row, left to right:
16) The Greased Goat: a standing goat in profile with long curved horns and a beard.
17) Rhya's Cauldron: a round three-legged cauldron with curling steam.
18) Cackelfax the Cockerel: a crowing cockerel standing on two round coins.
19) The Bonesaw: a surgeon's bone saw crossed with a small knife.
20) The Witchling Star: one single large bright star with long and short straight rays, drawn in outline with hatching, two tiny stars beside it.
```
