# Redesign handoff

Status on 21 December 2026: **approved as the visual baseline**, with the feature pass below added on top. Make further visual changes only when functionality, responsiveness or accessibility needs them.

The approved interface lives only in this folder. The production app in `src/` does not use it yet. Moving it into production is the next stage of work. Setup, addresses and the data model are in [README.md](README.md).

## Current state

- **Catalog (`#/`):** grid and table views share the same filters and sort. The filter bar shows Price, Year, Brand, Outputs and System, and "All filters" opens all 12. Grouping by year is optional and off by default.
- **Player page (`#/dap/<slug>`):** two-column hero, grouped spec sections, a size drawing from the listed dimensions, and sources. Left and right arrows step through the current results, and Esc returns to the same place in the list.
- **Compare (`#/compare?daps=a,b,c`):** up to three players. A slim sticky header keeps names in view, and one Change menu per player handles replace and remove. "Only differences" and highlighting count only recorded values. A separate "Size" view draws outlines from the listed dimensions.
- **Data audit (`#/sheet`):** private tool with no links to it. It is hidden, not protected.

## Added in the feature pass

- **Theme:** System, Light and Dark, from an icon in the header. In dark, photos keep a light background, because most show dark players cut out for a white page.
- **Currency:** a searchable selector in the header. Converted prices carry "≈", and the recorded USD price is in the tooltip and on the player page. The rate date is in the selector.
- **Compare:** the chosen difference mode is remembered. A value recorded as "unknown" now reads as unclear instead of "Not listed". The key explains all the states.
- **Size drawing:** says it is not a photo, names any player it can't draw and why, and notes assumed units. "True size" and "Actual size" became "Size" and "Near life size", so the labels don't promise accuracy. Three players fit side by side on phones.
- **Table:** up to five saved column sets, kept in the browser, next to the four built-in ones.
- **Footer:** pricing disclaimer added as its own paragraph.
- **"Last verified" dates:** deferred. See [VERIFICATION-DATES.md](VERIFICATION-DATES.md).

## Key design decisions

1. **Uniform tiles.** Every player has the same photo box, with the image centred and never stretched. Brand, year, model, DAC, outputs, price and Compare sit on shared grid rows (CSS subgrid), so they line up across each row.
2. **Little on the tile, everything on the player page.** Tiles show two specs at most. Model names are never truncated, and long DAC names wrap.
3. **Shelf as a hint only.** A thin ledge under each photo remains. It turns orange when a player is picked for compare.
4. **Orange only means compare.** Blue is for focus and links. Everything else is neutral.
5. **Photos are never used for scale.** Many are angled or show several units. The size drawing uses the listed dimensions.
6. **Missing values have four kinds:** recorded, recorded as absent, not listed, and unclear. They look different, and only recorded values count as differences in Compare.
7. **Desktop scale.** Header, heading, filter bar and grid share one centred 1600px column (`--shell` in `src/styles.css`).

### Catalog breakpoints

| Viewport width | Columns | Notes |
| --- | --- | --- |
| 1360px and wider | 5 | 1600px max width, 28px column gap, 40px row gap, photo box 280×272 at full width |
| 1001–1359px | 4 | |
| 681–1000px | 3 | |
| 360–680px | 2 | Compare button keeps a text label |
| under 360px | 1 | Each player is a row with the photo beside its details |

Type sizes on desktop: model name 18px, specs 14px, price 17px.

## Checks done

- Feature pass, 21 December 2026, in Chrome only: 65 project tests and 32 prototype tests pass, and both type checks and both builds succeed. Scripted browser checks covered every feature, plus contrast (4.5:1 for text) and overflow in both themes at 320, 390, 430, 768, 1024, 1366, 1920 and 2560px.
- Type check passes: `npx vue-tsc --noEmit -p prototypes/true-scale/tsconfig.json`.
- In the previous pass, the 65 project tests, 5 data tests (`scripts/specs.test.ts`) and 59 scripted interaction checks passed. The final desktop scaling change was CSS only.
- No overflow, clipped text or misaligned rows at widths from 320 to 2560px, in Chromium only.

## Remaining issues

### Data entries that need a decision (data was not changed)

- **HiBy RS8:** Bluetooth and Wi-Fi are "No", but a Bluetooth version and Wi-Fi bands are listed.
- **Lotoo PAW Gold Touch:** Wi-Fi is "Yes", but the notes say it has none. The memory card filter misses it because it uses full-size SD.
- **Fosi DAP Neo:** weight is "?75g". The notes say 75g or less.
- **Shop notes:** some read like internal notes (for example on the FiiO M33 R2R), and visitors can see them.

### Known limits

- Active filter chips and the table start at the page edge, not at the 1600px column, on very wide screens. This was already so in the approved baseline.
- Rates come from a free public service with no uptime promise. The fallback covers outages, and the provider can be self-hosted.

- Not tested on real phones, in Safari or Firefox, or with a screen reader.
- Very long names, such as "R6 Pro Max 10th Anniversary Edition", make the mobile compare header taller.
- Hanken Grotesk loads from Google Fonts. Production should host the font itself.
- Every player renders at once with lazy images. Fine at 261 players; revisit if the list grows a lot.
- `#/sheet` is reachable by anyone who knows the address. Leave it out of the public build, or put it behind a dev-only flag.

## Next steps

1. Plan the move into the production app: replace `src/` views with these components, and keep existing URLs working.
2. Decide on the data entries above.
3. Run the existing test suite and a cross-browser check after the move.

## Not part of this work

These working-tree changes were already there before the redesign and are left uncommitted: edits to `index.html`, `src/App.vue`, `src/components/DapCard.vue`, `src/components/comparison/CompareTable.vue`, `src/style.css` and `src/views/CompareView.vue`, plus the untracked `concepts/`, `.serena/` and four `jreqtech.github.io_dap-database_*.png` screenshots.
