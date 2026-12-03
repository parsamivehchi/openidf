# Stormwatch and OpenIDF style (Console)

The one design system for both apps: dense, precise, opaque, high-DPI. Tokens live in app/globals.css; values follow this page exactly. Every new or changed screen is checked against section 9 (banned) and section 10 (self-audit) before it ships.

Base: instrument (structure, strips, status marks, print, nesting ban). From apple-pro: `--border-strong`, 6 px control radius, inset-shadow hairline fallback, dark-theme text-on-accent, error and loading detail. From pro-dashboards: 32 px hero cap logic, 8 px tile gap, accent-vs-flow separation rule, keyboard hints. Token names in globals.css stay; values change.

## 1. Art direction and references

Rules. Flat opaque neutral page; panels are white with a 1 px hairline and no resting shadow. Default text is 13 px; nothing exceeds 28 px except one 32 px hero number per page. Numbers are tabular and right-aligned; lists are tables by default. Hierarchy comes from weight (400, 500, 600), grey step and position, never size jumps or tinted boxes. One accent, used only on the current item, primary action, links and focus. Radius max 8 px (sheet 12). Everything snaps to a 4 px grid and to device pixels. Every screen must print legibly in black on white.

References (structure and density only):
- **Bloomberg Terminal / Launchpad**: a 28 px header strip per panel (label left, unit and time right), content flush below, aligned tabular numbers. Not the colours.
- **Linear and Stripe dashboard**: 13 px rows at 26 to 32 px, one accent on the current item, label above tabular number in stat blocks, sticky table head, quiet 1 px borders, keyboard hints in menus.
- **USGS WaterWatch**: table-first station lists; status is an 8 px square beside text, never a coloured card; every value carries datum, time and qualifier.

## 2. Type scale

Stacks. Sans `--font-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable Text", "Segoe UI", system-ui, Roboto, "Helvetica Neue", Arial, sans-serif` (drop Geist). Mono `--font-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, Menlo, monospace`, only for station IDs, coordinates, timestamps in tables, `kbd`, code.
Global: `font-variant-numeric: tabular-nums lining-nums; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; font-synthesis: none`. Every number (cell, tile, axis, tooltip, chip) is tabular; `slashed-zero` in mono only.

| Step | Desktop px / lh | Phone px / lh | Wt | Tracking | Use |
|---|---|---|---|---|---|
| ui | 13 / 18 | 15 / 22 | 400 | 0 | body, buttons, fields, menu items |
| ui-strong | 13 / 18 | 15 / 22 | 600 | 0 | button label, selected row, emphasis |
| secondary | 12 / 16 | 13 / 18 | 400 | 0 | notes, helper text, tooltips |
| label (`cl-lab`, `eyebrow`) | 11 / 14 | 12 / 16 | 600 | +0.04em, uppercase | tile label, table head, strip label |
| fine (`cl-fine`) | 11 / 14 | 12 / 16 | 400 | 0 | source, datum, time with zone, provisional |
| table | 12.5 / 18 | 14 / 20 | 400 (numbers 500) | 0 | cells |
| num-s | 13 / 18 | 14 / 20 | 500 | 0 | inline numbers, chips |
| num-m (`cl-mid`) | 20 / 24 | 20 / 24 | 600 | -0.01em | stat tile number |
| num-l (`cl-big`, panel) | 28 / 32 | 26 / 30 | 600 | -0.015em | station panel headline value |
| num-hero | 32 / 36 | 30 / 34 | 600 | -0.02em | one per page, subject's current value |
| unit (`cl-unit`) | 12 / 16 | 12 / 16 | 400 | 0 | beside number, `--muted`, baseline, 4 px gap |
| section title | 15 / 20 | 16 / 22 | 600 | 0 | panel and table h2 |
| page title | 20 / 26 | 20 / 26 | 600 | -0.01em | h1, sentence case, one per page |

Rules: weights 400, 500, 600 only. Min text 11 px desktop, 12 px phone; phone inputs 16 px (no iOS zoom). Fixed decimals per column; units in the column head, not each cell. Null prints `no data` (secondary, muted), never 0 or a bare dash. Provisional values carry a trailing `P` in label size. Prose max 72ch. No `clamp()` with vw on text.

## 3. Spacing and layout

Base 4 px. Scale: 2 (hairline gaps only), 4, 8, 12, 16, 20, 24, 32, 48, 64. `--space-1..8` = 4, 8, 12, 16, 24, 32, 48, 64; add `--space-half: 2px`, `--space-2h: 20px`.
- Panel padding 12 (strip 8 12). Tile padding 10 12. Cell padding 0 8, first cell 12. Tile and panel gap 8 (12 at 1920+). Page section gap 16. Panel inner gaps 8.
- Page gutters: under 640 12; 640 to 1023 16; 1024 to 1599 20; 1600 to 2559 24; 2560 and up 32.
- Grid: 12 columns, gap 12 (phone 4 columns, gap 8).
- Stat grid: `repeat(auto-fill, minmax(148px, 1fr))`. At 1440 (1400 usable) that is 9 per row full page, 6 beside a 400 px panel, 2 per row on phone.
- Max content width 1920 for tables and dashboards, centred; 1200 for report prose pages; map pages full bleed. At 2560 extra width goes to the map, panel or a second column, never to stretched tiles or tables.
- 1440: 12 columns of about 96. 1920: data and chart pairs split 7/5. 2560: content capped at 1920, tables side by side.
- Density targets at 1440 x 900 (bar 48, page header 48, toolbar 36, table head 28, rows 26): at least 24 data rows visible; at 1920 x 1080 at least 32; at 2560 x 1440 at least 40 or two tables side by side. First screen of a station page shows at least 12 values plus one chart, with source, zone and datum visible. Stat tile height 64 (88 with sparkline).
- Phone: one column, tables become 2-line 44 px rows with the number right-aligned.

## 4. Radii, borders, hairlines

| Element | Radius px |
|---|---|
| Checkbox, kbd | 3 (kbd 4) |
| Chip | 4 |
| Button, field, select, segmented outer, tooltip | 6 |
| Segmented inner, menu item | 4 |
| Tile, table wrapper, map overlay controls | 8 |
| Panel, popover, menu, hover card | 8 |
| Station panel docked | 0 |
| Sheet (top corners) | 12 |
| Status dot, toggle track | 999 (only these two) |

Tokens: `--radius-control 6`, `--radius-card 8`, `--radius-panel 8`, `--radius-sheet 12`, `--radius-pill 999px` (reserved). Tailwind scale: xs 2, sm 4, md 6, lg 8, xl 8, 2xl 8, 3xl 12.

Borders: `--border` on panels, tiles, popovers; `--border-strong` on fields, buttons, table head rule; `--hair` for internal rules (row dividers, tile edges inside a panel). Panel in panel is forbidden; use a hairline and a label.
Crisp hairlines:
- `--hair-w: 1px`; `@media (min-resolution: 2dppx){:root{--hair-w:.5px}}`; `@media (min-resolution: 3dppx){:root{--hair-w:.333px}}`. Use `border: var(--hair-w) solid var(--border)`. Never below 0.333 px.
- Where a fractional border blurs (Windows 125 and 150 percent), use `box-shadow: inset 0 0 0 var(--hair-w) var(--border)` with no border; row rules use `inset 0 calc(-1 * var(--hair-w)) 0 var(--hair)`.
- No `translate(-50%)` on text; tables `table-layout: fixed; width: 100%`.
- SVG: gridlines and axes `stroke-width: 1; vector-effect: non-scaling-stroke; shape-rendering: crispEdges`, coordinates at n + 0.5 at 1x. Data lines 1.5 px (2 px selected), `stroke-linejoin: round`, no crispEdges. Markers 5 px squares or 6 px circles with a 1 px panel-colour halo. No chart stroke over 2 px.
- Canvas and MapLibre: backing store at `devicePixelRatio` (cap 3), rescale on resolution change.

## 5. Colour

Flat background, no gradient, no tint, no texture.

| Token | Light | Dark |
|---|---|---|
| `--bg` | #f3f4f6 | #0b0f14 |
| `--panel` | #ffffff | #11171e |
| `--panel-2` (strips, hover row, segmented track) | #eef0f3 | #171e26 |
| `--panel-3` (pressed, selected row) | #e3e7ec | #1f2832 |
| `--border` | #cdd2d9 | #2b3540 |
| `--border-strong` | #b9c0c8 | #3a4654 |
| `--hair` | #e2e5ea | #1e2630 |
| `--rule` / `--text` | #11161c | #e4e9ee |
| `--muted` (4.5:1 on panel-2) | #4a535e | #9aa6b2 |
| `--faint` (disabled, non-text) | #8a939e | #667381 |
| `--accent` | #0b5fa5 | #6db3ec |
| `--accent-soft` | #e4eef8 | #14283a |
| `--on-accent` | #ffffff | #0b0f14 |
| `--ring` | #0b5fa5 | #6db3ec |
| `--ok` | #1d6b47 | #4cb98a |
| `--warn` | #85560e | #d9a044 |
| `--bad` | #b3321f | #ef7564 |
| `--water` | #3d6f8e | #7aa5c2 |
| `--earth` | #6f654f | #a89d86 |
| `--backdrop` | rgba(17,22,28,.36) | rgba(0,0,0,.56) |

- Measure colours (flow, level, normal, forecast, warn, rain) keep their current globals.css hex values and meanings. Use them for marks only (lines, bars, 8 px squares), never as tile fills or text unless the pair is 4.5:1.
- Accent never serves as a chart series. If a flow hue is near the accent, flow keeps its chart token and the accent is limited to controls, focus and selection.
- Accent areas: current tab underline, 2 px selected-row bar, primary button, links, focus ring, active map layer. Never a large fill.
- Status is an 8 x 8 px square plus text. Alert strips: `color-mix(in srgb, var(--warn) 8%, var(--panel))` with a 1 px border of the same colour at 40%.
- Elevation (floating only):
  - Menu, popover, tooltip, hover card: `0 0 0 var(--hair-w) var(--border), 0 4px 12px rgba(11,15,20,.12)`; dark `0 4px 14px rgba(0,0,0,.5)`.
  - Station panel (over map): `-1px 0 0 var(--border), -8px 0 24px rgba(11,15,20,.10)`; docked beside a table it takes the left hairline only.
  - Map controls: `0 1px 2px rgba(11,15,20,.06)`.
  - Sheet: `0 -8px 24px rgba(11,15,20,.16)`.
  - Panels, tiles, buttons, tables: none.
- Glass, only over the map and the bar over the map: `rgba(255,255,255,.85)` / `rgba(17,23,30,.85)`, `backdrop-filter: blur(12px) saturate(1.2)`, solid 1 px border. Off the map everything is opaque.
- Print: white page, black text, 1 px #999 rules, no glass or shadow, `break-inside: avoid` on rows.

## 6. Controls

Heights: mouse 28 default; 24 compact (in tables and map overlays); 32 for form fields and page-level primary actions; `@media (pointer: coarse)` everything 44 with min width 44. Icon 14 px stroke 1.5 (16 touch). Button font 13 / 18 ui-strong, padding 0 10, icon gap 6, icon-only 28 x 28. A narrow desktop window keeps mouse sizes. All transitions use 80 ms (section 8).

| Control | Rest | Hover | Pressed | Focus-visible | Disabled | Current |
|---|---|---|---|---|---|---|
| Button secondary (r6) | `--panel`, 1 px `--border-strong`, text | `--panel-2` | `--panel-3`, translateY(.5px) | 2 px `--ring`, offset 1 | opacity .45, no events | n/a |
| Button primary | `--accent`, `--on-accent` text, no gradient | 92% mix toward text | 84% mix | ring offset 2 | opacity .4 | n/a |
| Button ghost | transparent | `--panel-2` | `--panel-3` | ring | `--faint` | toggle on: `--accent-soft`, accent text, border accent 40% |
| Segmented (28 h, r6) | track `--panel-2`, 1 px border, 2 px pad; item r4, pad 0 10, 13/500 `--muted` | text `--text` | `--panel-3` | ring inset | `--faint` | item `--panel`, 1 px border, `--text` 600, map shadow level |
| Chip (22 h, r4) | `--panel-2`, 1 px `--hair`, 11/14 label font, pad 0 6, muted | border `--border` | `--panel-3` | ring | `--faint` | `--accent-soft`, accent text, accent border |
| Field / select (28 h, r6) | `--panel`, 1 px `--border-strong`, 13 px, pad 0 8, placeholder `--faint`; select 12 px chevron, right pad 24 | border `--muted` | n/a | border `--accent` plus 3 px ring accent at 25% | `--panel-2`, `--faint` | invalid: border `--bad`, message 11 px `--bad` |
| Checkbox / radio | 14 box, r3 (radio 50%), 1 px `--border-strong`, label 13 gap 8, hit area 28 | border `--muted` | `--panel-3` | ring | `--faint` | `--accent` fill, 1.5 px `--on-accent` mark |
| Tab (underline, 32 h) | pad 0 12, 13/500 `--muted`, no pill | `--text` | `--panel-2` | ring inset | `--faint` | `--text` 600, 2 px accent bar flush with the 1 px rule under the row |

Rules: no pill buttons, no filled-tint tabs. Icon buttons carry aria-label and a tooltip. Arrow keys move tabs, Home and End jump. `kbd`: 11 px mono, 1 px border, r4, pad 0 4.

## 7. Components

- **Page header**: 48 h, bg `--panel`, 1 px bottom rule, pad 0 gutter. Eyebrow (label) above, h1 20/26 below, actions right (28 h). Under the title a 24 h secondary strip carries source, time with zone, datum, provisional flag, 12 px gaps, never behind a menu. Sticky only on table pages.
- **Panel (`cl-panel`)**: `--panel`, 1 px border, r8, pad 0. Header strip 28 h, `--panel-2`, label left, unit and time right, hairline below. Body pad 12. Footer strip 24 h, secondary text, source and "Not a design value" where it exists today.
- **Tile (`cl-tile`)**: `--panel` (inside a panel `--panel-2`), 1 px `--hair`, r8, pad 10 12, min height 64. No gradient, shadow or hover lift. Interactive tiles: hover `--panel-2`, selected adds 2 px accent left bar. Max nesting is panel > tile.
- **Stat tile**: row 1 label (11 caps muted, ellipsis); row 2 num-m 20/600 plus unit 12 muted on the baseline; row 3 note 11 muted, one line (datum, time with zone, qualifier, provisional). Optional 24 px sparkline right, 1.5 px, measure colour, no fill. No icon in the tile.
- **Data table (`sw-block`)**: head 28 h sticky, `--panel-2`, label type, 1 px `--rule` bottom. Rows 26 h (compact 22, touch 44). Divider `--hair` bottom, no zebra. Hover `--panel-2`; selected `--accent-soft` plus 2 px accent left bar; keyboard focus ring inset. Numbers right-aligned, tabular, fixed decimals, nowrap, 72 to 96 px wide; text left; head aligns with column. Sort triangle 8 px, sorted column only, whole head cell clickable. First column sticky on horizontal scroll. ID column mono. Wrapper scrolls itself, `scrollbar-gutter: stable`. Footer: `n rows`, filters, source.
- **Map overlay controls**: glass, 1 px border, r8, 28 x 28 buttons in one vertical group with 1 px inner rules, 8 px from map edge (12 at 1920+), 44 touch. Layer panel 240 px wide with strip header. Time bar 32 h glass strip with mono labels. Legend 11 px. Max three overlays per corner. They shift left by the station panel width.
- **Station panel (right)**: docked under the bar, opaque, left border, r0. Width 400 at 1440, 440 at 1920, 520 at 2560; below 1440 it is 360; min 340, max 40 vw (640 hard cap); drag to resize, remembered, double click resets. Sticky header 48 h: name 15/600, ID mono 12, close 28 (Esc closes). Hero (one num-l 28), then sections separated by 1 px hairlines with 12 px pad, no inner borders, 24 px label/value rows (label muted left, value right tabular). Map remains interactive; at 1440 with the panel open the map is at least 640 px wide. Below 768 px it becomes a sheet.
- **Sheet**: top r12, bg `--panel`, handle 32 x 4 r2 at 8 px from top, snap 40 and 85 vh, `--backdrop` scrim, max 560 wide centred on tablets, safe-area bottom pad, `--z-sheet`. Rows 44.
- **Menu / popover**: bg `--panel`, menu shadow, r8, pad 4, item 28 h (44 touch) r4, 13 px, hover `--panel-2`, current accent text plus 12 px check, separator 1 px with 4 px margin, min 160, max 320, no arrow, `--z-menu`.
- **Tooltip**: bg `--text`, text `--bg`, 12/16, pad 4 8, r6, max 280, no arrow. **Hover card** (chart point, station): `--panel`, border, menu shadow, r8, pad 8 10, max 280, 4-row key/value list (label muted left, value right tabular) with time and zone, unit, datum, source; opens 150 ms after hover, interactive, never covers the target; needs a keyboard and touch path.
- **Empty**: centred 13 px "No data for this period", one 12 px line saying why, one ghost button; no illustration. **Loading**: skeleton rows at real row height in `--panel-2`, 1.2 s opacity pulse 60 to 100 percent, no shimmer sweep, no spinner over 16 px, no layout shift; stale data stays visible under a 2 px indeterminate bar on the panel top edge. **Error**: 2 px `--bad` left bar, 13 px message with cause, failed source and time of last good value ("stale since 14:05 PST"), Retry button; never a full-panel red block.

## 8. Motion

Easing out `cubic-bezier(.2,0,0,1)`, in `cubic-bezier(.4,0,1,1)`. Only opacity, transform and colour animate, never layout.

| Event | Duration | Notes |
|---|---|---|
| Hover | 80 ms linear | background and border colour only |
| Press | 60 ms | translateY(.5px) max, no scale |
| Focus ring | 0 | instant |
| Tooltip | in after 400 ms, out instant | 0 delay moving to a neighbour within 300 ms |
| Menu, popover | 120 ms out, 90 ms close | opacity plus scale .98 to 1 from trigger origin |
| Station panel | 180 ms open, 120 ms close | translateX 16 px to 0 plus opacity; map padding animates in sync |
| Sheet | 240 ms ease-out | drag tracks pointer 1:1, interruptible, velocity carried on release |
| Chart update | 150 ms | no entrance animation on load |
| Skeleton | 1.2 s loop | opacity only |

Reduced motion: transforms removed, transitions 0 to 80 ms opacity, no skeleton pulse, no map fly-to (jump cut), sheet snaps without travel, smooth scroll off.

## 9. BANNED

1. Any text over 28 px except the one 32 px hero number; `clamp()` with vw on text.
2. Page titles over 20 px; any weight of 700 or above.
3. Radius over 8 px except sheets (12) and dots; the 22 and 28 px radii.
4. Pill buttons, chips or tabs; 999 radius on any node with text.
5. 44 px controls under `pointer: fine`.
6. Translucent white tiles or panels off the map; gradient or tinted page backgrounds; backdrop blur off the map.
7. Tinted pill tabs, capsule segmented controls, tinted icon tiles.
8. Body text of 16 px on desktop; panel padding over 16 px; gaps over 16 px between data blocks.
9. Emoji, decorative icons in tiles or header badges, icons over 20 px inline, illustration in empty states.
10. Shadows at rest on tiles, panels, buttons; hover lift, scale or glow.
11. Coloured left-border callouts as decoration (the only bar is the 2 px selected or error bar); gradient text, buttons or blobs.
12. Filled green, red or amber status pills or badges; use 8 px square plus text.
13. More than one accent in chrome; chart colours on buttons or links; colour used for decoration.
14. Nested cards (panel in panel, tile in tile); cards inside tables.
15. Zebra stripes together with row rules; centred table numbers or long text; full-width coloured table heads.
16. Hero sections, marketing copy, "welcome" banners, rhetorical headings, exclamation marks, title-case buttons, all-caps outside the 11 px label step.
17. Printing 0 for null, bare dashes, units repeated per cell, a level without a datum, non-tabular figures.
18. Skeleton shimmer sweeps, bouncy springs, entrance animations on first paint, spinners over a whole panel, toast pop animations.
19. Pie, donut, 3D, gauge dials; dual-axis charts without labelled axes.
20. Hover-only information with no keyboard or touch path; any outline removed without a replacement.

## 10. Self-audit checklist

Run on a 1440 x 900 screenshot at 1x and 2x, light and dark, then in the DOM.
1. No computed font-size above 28 px except one 32 px hero per page; page title is 20.
2. No computed `border-radius` above 8 px except `.sheet` (12) and 50 percent dots and toggle tracks; no 999px on a node with text.
3. Under `pointer: fine` every button, field, select, chip and tab is 22 to 32 px tall; under `pointer: coarse` every target is at least 44 x 44.
4. Body computes to 13 px on desktop and at least 15 px at 390 px width; inputs 16 px on phone; no text under 11 px (12 on phone); only weights 400, 500, 600.
5. A data table at 1440 x 900 shows at least 24 rows (row height 26, head 28 sticky); at 1920 x 1080 at least 32.
6. First screen of a station page shows at least 12 values and one chart, with source, time zone and datum visible; at least 9 stat tiles per row at 1440 with no panel.
7. Every `td`, tile number, axis label and digit-bearing chip computes `tabular-nums`; numeric cells are right-aligned.
8. `getComputedStyle(body).backgroundImage` is none and its colour equals `--bg`; panels and tiles are opaque token colours.
9. No `backdrop-filter` or rgba-white background off the map; no resting `box-shadow` on `.cl-panel`, `.cl-tile`, buttons, tables, and none appears on `:hover`.
10. Contrast is at least 4.5:1 for every text and surface pair in light and dark, including `--muted` on `--panel-2` (automated pass over all text nodes).
11. At 2x and 3x, borders and rules measure exactly 1 device pixel (zoomed screenshot shows one crisp row); SVG grid and axes use `vector-effect: non-scaling-stroke`.
12. Exactly one accent hue in chrome; measure colours appear only in marks; accent fills cover under 4 percent of the viewport.
13. Every measure shows unit, source, time with zone, datum (levels) and provisional flag where applicable; null cells read `no data`; grep for `0` where the source is null returns none.
14. Panel padding at most 12 and tile padding at most 12 px; sibling gap 8 to 12; no panel > panel or tile > tile in any ancestor chain.
15. Station panel is 400 px at 1440 and 520 px at 2560, sheet under 768 px, map at least 640 px wide at 1440 with the panel open; `--z-*` tokens unchanged and no raw z-index in changed CSS.
16. Tab reaches every control with a 2 px accent focus ring; hover changes only background or border colour (no transform or shadow); transitions are 60 to 240 ms.
17. With reduced motion on, computed `animation-name` is none and no transform transition runs.
18. No horizontal scroll at 1440 or 390; CLS under 0.02 between skeleton and loaded; at 390 px 2 tiles per row and the sheet snaps at 40 and 85 vh.
19. Stormwatch and OpenIDF screenshots share identical header height (48), type steps, panel strip and table specs.
20. Grep the diff and rendered text for em and en dashes, emoji and ban items 1 to 9: zero hits; print preview shows white page, black text, unbroken table rows.