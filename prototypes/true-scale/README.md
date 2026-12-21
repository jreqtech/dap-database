# Interface prototype for DAP Database

The folder is still called `true-scale`, after the first version.

This is the approved redesign baseline. The production app in `src/` does not import anything from this folder yet. See [HANDOFF.md](HANDOFF.md) for the current state, decisions and open issues.

## Preview it

From the repository root:

```
npx vite --config prototypes/true-scale/vite.config.ts
```

Open http://localhost:5199/. It uses the root `node_modules`, so run `npm install` first if you have not.

Check types: `npx vue-tsc --noEmit -p prototypes/true-scale/tsconfig.json`

Check displayed values against the data: `npx tsx --tsconfig prototypes/true-scale/tsconfig.json --test prototypes/true-scale/scripts/specs.test.ts`

## Direction

**A clean product catalog.** Every player gets the same tile: photo, brand, year, model, DAC, outputs, price and a compare button. Everything else is on the player page.

**A hint of a shelf.** A thin ledge under each photo is all that remains of the first version's shelves.

**Filters stay out of the way.** The most used ones are menus in the bar. "All filters" opens a panel with every filter. Range charts are small and appear only inside those menus.

**True size is a separate mode.** Compare has a "True size" view that draws outlines from the listed dimensions. Product photos are never used for scale, because many are angled or show several units.

**Orange only means compare.**

## Where things are

| Area | Address | Notes |
| --- | --- | --- |
| Grid and table | `#/` | Same filters and sort for both |
| Player | `#/dap/<slug>` | Left and right arrows step through your results; Esc goes back |
| Compare | `#/compare?daps=a,b,c` | Up to three players |
| Data audit | `#/sheet` | Private tool, so nothing links to it. Hidden, not protected: anyone with the address can open it |

## Data

The prototype reads `src/data/daps.csv` and the production utilities. It changes neither.
`src/specs.ts` turns each record into what the screens show. Every value is one of four kinds:

- recorded
- recorded as absent ("No", "None")
- not listed (blank)
- unclear (marked with "?" or contradicting another field)

Only recorded values can count as a difference in Compare.

`src/photo-bounds.json` holds the measured edges of each product photo, used to crop empty margins.
After adding photos, run `node prototypes/true-scale/scripts/photo-bounds.mjs`.

Your preview choices are stored under `true-scale-prototype:` in the browser, separate from the live app.

## Known limits

- Hanken Grotesk loads from Google Fonts. Production should host the font itself.
- Every player is rendered at once, with lazy images. Fine at 261; revisit if the list grows a lot.
