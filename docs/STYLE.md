# Stormwatch and OpenIDF style: the quieter instrument

The one look of both apps. Tokens live in `app/globals.css` and carry the same names and values in both repositories.

## Idea
The data is the largest thing on every screen: a map, a chart or a figure. A group is a step of tone. A line appears only between rows of one list and as a field edge. Sentence case and full words; no capital labels and no cut words. One look in two densities: start pages have room, working pages keep their density.

## Type
Geist on every page; system mono only for station ids typed as code and coordinates. Tabular lining figures. Weights 400, 500, 600.

| Step | px / line | Use |
|---|---|---|
| headline | 64 / 67 (40 under 720) | start page h1, weight 400 |
| hero figure | 56 / 58 (40 on phone) | the one value a page is about |
| figure | 30 / 34 | figure bands, readouts |
| page title | 30 / 36 (24 / 30 under 720) | h1 of a working page |
| group title | 16 / 22 | card and list headings |
| body, controls | 14 / 20 (16 in phone inputs) | everything else |
| small | 13 / 18 | notes, labels, table cells, sources |
| tick | 12 / 16 | chart axes; nothing is smaller |

## Space and corners
4 px grid. From 900 wide a working page takes the whole width on the top bar's edges (gutter 16); under that, page max 1248, gutters 24 (16 under 720). The start page's edges are 48 from 1200 wide. Past 2560 the top bar, a working page and its footer stay 2560 wide together. Between cards 16, card padding 24 (16 under 720). Corners are concentric: start card 24, page card 20 (18 on phone), group 14, row in a panel 12, control 10, selected segment 7, sheet top 24; main action, chips, the big search field and switches are round.

## Surfaces
Page `--bg`; card `--panel` with `--sh-rest`; group `--panel-2`; segmented track and chip `--panel-3`; control on a card `--panel` with `--sh-ctl`; floating layer `--sh-float`. No border on a resting card or group, no blur. Start pages keep the two corner lights (`--glow-a`, `--glow-b`). Forced colours give every card, group and control a real 1 px outline. Print: white page, black text, no shadow.

## Colour
Blue (`--accent`) is action, selection and focus only. Marks only, never text: rain `--rain`, river `--river`, snow `--snow`, warnings `--alert`, discharge `--flow`, IDF curves `--idf-0` to `--idf-6` (2 to 200 years), GHD `--earth`. Map data colours are the agencies' and do not change.

## Parts
Top bar 48 high: mark 26, name 15/600, one chip to the other app, page links 14/500 with the current one as a `--panel-2` pill; under 720 px the links fold into a menu. Buttons and fields 36 high (44 on touch). One main action per screen, a round accent button. Sliders are native range inputs with the value as text. Footer: one row of links, then the licence sentence.

## Motion
`--dur-fast` 120 ms, `--dur` 180 ms, `--dur-slow` 240 ms, curve `cubic-bezier(.22,1,.36,1)`. Transform, opacity, colour and line width only. The hand always wins. Reduced motion: drawn finished, nothing slides. Nothing loops.

## Always
Unit, source, time with zone, datum and provisional flag on every value where they apply; "no data", "n/a" or "not published" for a missing value, never 0 or a bare dash; "not a warning service" and "not a design value" stay in words; 4.5:1 for text; 44 px targets on touch; status as a mark plus a word; nothing only on hover; no card inside a card; no pie, donut or gauge dial; no em or en dashes; 320 px to 2560 px with no sideways page scroll.
