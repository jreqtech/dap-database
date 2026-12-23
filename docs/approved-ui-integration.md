# Approved UI integration

The approved Vue/TypeScript application is now the maintained production UI. The prototype checkpoint remains available in Git at `342b75190f289af6654f7e845e943c7f1f96f67a`.

## Production parity audit

| Area | Production behavior before integration | Integrated behavior |
| --- | --- | --- |
| Data | Generated `src/data/daps.json`, CSV source, shared `Dap` type and image assets | Same pipeline and helpers; neither data file changed |
| Search | Token search across identity, audio, hardware, color, source and notes fields | Uses the same `filterDaps` helper and search coverage |
| Filters | Brand, status, source quality, ranges, outputs, platform, wireless, card support, Android and 4.4 mm quick filters | Same filter helper; the Android and 4.4 mm quick filters are represented by the System and Outputs controls. Added listed-dimension filtering |
| Sorting | Newest, brand, model, year, price, battery, official source; table headers also sort selected columns | Same shared sort helper, same categories and sortable table columns, plus size sort |
| Cards | Product images, status, progressive loading and compare tray | Uniform five-column approved grid, lazy product images and compare selection dock. All 261 entries render; revisit progressive rendering if the catalog grows substantially |
| Details | Accessible modal with technical specs, source, review, buying, feature and raw audit views | Linkable detail page with grouped specs, source and research notes, reviews, buying links/notes, playback features, size drawing, and keyboard navigation. The CSV audit sheet still opens the original raw-field modal |
| Compare | Linkable two/three-player table, product identifiers, sticky mobile names, differences and source links | Linkable up to three players, sticky identifiers, replace/remove controls, difference modes, unknown/missing/unsupported states, size drawing, sources, reviews and shops |
| Table | Sortable table with four presets, reorder/visibility customization and local persistence | Same four presets and customization, plus up to five saved sets |
| Routes | `#/`, `#/dap/<slug>`, and `#/compare?daps=<slug,...>`; `#/sheet` audit address | Players moved to `/dap/<slug>/`, with old `#/dap/<slug>` links redirected. Compare keeps its address and slug lookup. `#/sheet` remains direct-access only and is absent from public navigation |
| Contributions | Missing DAP and correction issue links | Both workflows remain in the footer; missing-DAP link is also in the header |
| Accessibility | Labels, keyboard support, dialog behavior, and horizontally scrollable comparison | Named filter controls and regions, focus handling for detail navigation, keyboard shortcuts, accessible size and comparison regions, and mobile scroll guidance |

The earlier uncommitted redesign added a direct compare action to each card and a mobile horizontal-scroll hint. The approved grid already has a compare-selection button and dock, so its compare action remains available; the mobile comparison hint has been carried over. The internal Data Sheet is intentionally omitted from public navigation while retaining its direct route.

## Data and pricing

The UI reads the existing JSON generated from the CSV. No product records, source information, attribution, or MSRP values were edited. Currency conversion only changes displayed prices; filters and sorting continue to use recorded USD MSRP. No verification dates were fabricated. Product pages continue to call `last_updated` “Entry last changed.”

## Validation status

- `npm test`: 101 tests passed, including currency calendar-date validation, compare-tray navigation, presets, size, spec-state, and theme checks against production files.
- `npm run build`: type-check and production build passed. Player, compare and Data Sheet routes are lazy-loaded. The initial JavaScript fell from 1,559.95 kB minified / 353.23 kB gzip to 975.31 kB / 206.99 kB. The initial entry and Data Sheet chunk (565.19 kB / 141.74 kB) both exceed Vite's 500 kB threshold; the Data Sheet bundle is excluded from the initial catalog load.
- Browser viewport checks: pending. No rendered screenshot or browser interaction result is claimed.
- Browser viewport checks at 320, 390, 430, 768, 1280, 1440, 1920, and 2560px: pending. Chrome and Edge headless startup could not create an isolated browser profile in this environment. No rendered screenshot or browser interaction result is claimed.
- Safari, Firefox, real phones and screen readers remain untested.
