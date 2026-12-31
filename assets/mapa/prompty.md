# Prompty do grafik map

Generator obrazów ChatGPT, 31.12.2026. Tekstury terenu: arkusze 2×2, każda ćwiartka to osobna tekstura (4×4 pola). Obiekty i pionki: arkusze 4×3 na tle #FF00FF, wycinane do przezroczystości.

## Wspólny opis

Tekstury (T):

```text
Four separate seamless ground textures for a tabletop fantasy battle map, arranged as a 2 x 2 grid of equal square quadrants that fill the whole square image, with no gaps, borders, frames or text. Strict orthographic top-down view (camera straight down, 90 degrees), no perspective, no horizon, no objects standing up. Hand-painted, richly detailed but calm grim medieval fantasy style with muted natural colours. Even flat lighting with no vignette and no large light or dark patches, so each quadrant can repeat as a tile. Each quadrant shows an area of about 8 by 8 metres, details at that scale. Quadrants:
```

Obiekty (O):

```text
Sprite sheet of twelve separate objects for a tabletop fantasy battle map, in a 4 columns x 3 rows grid of equal cells, on a perfectly flat solid pure magenta background #FF00FF. STRICT orthographic top-down view: the camera looks straight down (90 degrees), you see only the TOP of every object, never its front or side. Hand-painted, richly detailed grim medieval fantasy style with muted natural colours, crisp clean edges, soft light from the upper left. No cast shadows, no ground under objects, no text, no frames, no magenta or pink in the objects. Every object is centred in its cell with a clear magenta margin and touches no other object. Left to right, top to bottom:
```

Pionki (P):

```text
Sheet of twelve character portraits for round tabletop tokens, in a 4 columns x 3 rows grid of equal square cells that fill the whole image, no gaps, no text, no frames. Each cell: head and shoulders of one figure, centred, face large, looking slightly to the side, plain dark muted painterly background, grim medieval fantasy oil painting style, original designs. Left to right, top to bottom:
```

## Arkusze

| Arkusz | Zawartość |
|---|---|
| T1 | lush short meadow grass; dry yellowish steppe grass; forest floor with fallen leaves, moss and twigs; packed brown dirt with small pebbles |
| T2 | wet dark swamp mud with puddles and sparse reeds; pale sand with fine ripples; clean snow with subtle drifts; grey gravel and small stones |
| T3 | shallow clear turquoise-green water with visible sandy bottom; deep dark blue-green water with gentle ripples; pale blue cracked ice; dark crust with glowing orange lava cracks |
| T4 | old town cobblestones; large rectangular grey stone floor slabs; long horizontal wooden floor planks; worn cracked dungeon flagstones with moss in the gaps |
| T5 | solid rough grey-brown rock mass seen from above; uneven natural cave floor; polished temple marble tiles in cream and dark green checker; trampled straw over dirt |
| T6 | top of a thick stone wall made of irregular grey stones; old dark timber beams lying side by side; terracotta clay roof tiles in rows; golden brown thatched roof |
| O1 | large leafy oak tree crown; dark green spruce tree crown; orange autumn tree crown; bare dead tree with branches; round green bush; bush with red berries; big grey boulder; group of small rocks; cut tree stump with rings; fallen mossy log; cluster of brown mushrooms; clump of reeds |
| O2 | long rectangular wooden dining table with mugs and plates; round wooden table; wooden chair; long wooden bench; single bed with brown blanket and pillow; double bed with red blanket and two pillows; wooden barrel; closed wooden crate; closed treasure chest; bookshelf seen from above; stone fireplace with burning fire; rectangular ornamental red rug |
| O3 | round stone column; stone altar with cloth and candles; closed stone sarcophagus; stone statue on a square base; stone stairs going down into darkness; round spiral stone staircase; round stone well with water; square iron grate in the floor; scattered human bones and skull; spider web; ritual circle painted with chalk; standing iron candelabrum with lit candles |
| O4 | wooden cart with two wheels; market stall with striped canvas roof; campfire with logs and flames; canvas tent; blacksmith anvil on a stump; stone forge with glowing coals; round haystack; stack of firewood logs; round stone fountain; wooden rowing boat with oars; stone gravestone slab with a small mound of earth; pile of grain sacks |
| O5 | straight wooden plank bridge; straight section of wooden fence; writing desk with papers, inkwell and candle; dark dried stain of blood on nothing else; muddy puddle; pile of stone rubble; open treasure chest full of gold coins; iron cage; black iron cauldron with green brew; bronze cannon on a wooden carriage; street lantern post; wooden ladder lying flat |
| P1 | sneaky green goblin; big brutal tusked orc; skeleton warrior in a rusty helmet; rotting zombie; snarling grey wolf; giant mangy rat; giant hairy spider; masked bandit; town guard in a kettle hat; hooded cultist; horned red demon; huge lumpy cave troll |
| P2 | stout smiling innkeeper; rich merchant with a fur hat; tired peasant farmer; haughty nobleman; bald priest with a hammer pendant; old witch; knight in plate armour; brown horse; brown bear; pale translucent ghost; dark green dragon; poor street child |

Kolejność rysunków w arkuszu odpowiada kolejności nazw plików w `js/map/catalog.js`. Tekstury (T) są przycinane do 512 px i zszywane bezszwowo ścieżką najmniejszej różnicy, obiekty (O) wycinane z magenty, pionki (P) cięte na kwadraty.

Obiekt `krag` pochodzi z osobnego rysunku (K1): one ritual circle painted on the floor in weathered dark red chalk, seen straight from above, perfectly round, double outer ring filled with invented rune marks, an eight-pointed star made of arrows radiating from the centre, slightly worn strokes; pure flat #FF00FF magenta background, no floor, no shadow, no text.
