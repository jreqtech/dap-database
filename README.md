# DAP Database by JReqTech

A searchable digital audio player database with specs, photos, source links, review links, and verification status.

Live site: https://jreqtech.github.io/dap-database/

> **AI-assisted project.** AI tools help research and cross-check specs and help write the site's code. JReqTech reviews every change before it goes live. See [Accuracy](#accuracy).

![Player grid](docs/screenshots/players.jpg)

## Links

- Repository: https://github.com/jreqtech/dap-database
- Request a missing DAP: https://github.com/jreqtech/dap-database/issues/new?template=missing-dap.yml
- Report a correction: https://github.com/jreqtech/dap-database/issues/new?template=correction.yml
- Source/data notes: [docs/source-data-notes.md](docs/source-data-notes.md)
- Roadmap: [ROADMAP.md](ROADMAP.md)

## Scope

DAP Database focuses on dedicated audiophile and hi-res digital audio players. General consumer MP3 players, smartphones, and audio-focused phones are out of scope unless separate categories are added later.

## Features

- Browse DAPs in card view or table view.
- Search by brand, model, variant, DAC, SoC, OS, or colors.
- Filter by brand, status, source quality, Android-based devices, 4.4mm output, price, year, audio features, and connectivity.
- Open linkable detail views with specs, source links, review links, notes, and photos.
- Compare two or three DAPs with a linkable side-by-side comparison view. Mobile comparison uses compact spec rows, section dividers, aligned product columns, and sticky DAP names after the header scrolls away.
- Request missing DAPs or report corrections through GitHub issues.

### Screenshots

**Player page:** specs grouped by audio, hardware and connections, with the spec source, when it was last checked, and where to buy.

![Player page](docs/screenshots/player.jpg)

**Compare:** up to three players side by side, with differences marked.

![Compare specs](docs/screenshots/compare.jpg)

**Size:** outlines drawn from each player's listed dimensions, next to a bank card for scale.

![Compare size](docs/screenshots/compare-size.jpg)

**On a phone:**

<img src="docs/screenshots/mobile.jpg" alt="Player grid on a phone" width="320" />

## Data

The editable source of truth is `src/data/daps.csv`.

The app reads generated data from `src/data/daps.json`.

After editing the CSV, run:

```bash
npm run generate:data
```

Commit both `src/data/daps.csv` and `src/data/daps.json` so GitHub Pages builds predictably.

For detailed CSV fields, review-link handling, buying-link fields, and image workflow, see [docs/data-workflow.md](docs/data-workflow.md).

## Discovery

DAP Discovery Watch checks curated manufacturer and retailer pages for possible new DAP models without editing the database automatically. It is intentionally conservative and filters out accessories, IEMs, dongle DACs, desktop players, transports, and other non-DAP products where the source wording is ambiguous.

Run a local dry run:

```bash
npm run discover:daps:dry-run
```

For the source list, classifications, duplicate GitHub issue suppression, and source-adding rules, see [docs/dap-discovery.md](docs/dap-discovery.md).

## Local Development

```bash
npm install
npm run generate:data
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

## Deployment

The Vite base path is configured as `/dap-database/`.

`npm run build` also writes a page for every player at `/dap/<slug>/`, with its own title, description, preview picture, structured data and readable specs, plus `sitemap.xml` and `404.html`. They come from `src/data/daps.json`, so a new player gets its page on the next deploy with nothing to add by hand. The address comes from the brand, model and variant, so renaming a player changes it. Old `#/dap/<slug>` links open the new page.

The included GitHub Actions workflow builds on pushes to `main`, generates JSON from CSV, and deploys `dist` using GitHub Pages Actions.

Production URL: https://jreqtech.github.io/dap-database/

## Accuracy

Specs are best-effort and source-backed where possible. Values may vary by region, firmware, revision, gain setting, output mode, or measurement method.

This is an AI-assisted project. AI tools help with research, extraction, normalization, cross-checking specs against sources, draft notes, and the site's code. Entries and code changes are reviewed before they go live, but mistakes can still happen. Please report corrections with a source link.

See [docs/source-data-notes.md](docs/source-data-notes.md) for verification labels, source rules, review-link separation, review-site credits, and buying-link separation.

## License And Attribution

© JReqTech. Licensed CC BY-NC for others; commercial rights reserved.

- Application code is licensed under the [MIT License](LICENSE).
- Curated database content maintained by JReqTech is licensed under [Creative Commons Attribution-NonCommercial 4.0 International](DATA_LICENSE.md), unless otherwise stated.
- Product images, trademarks, brand names, and manufacturer-owned materials remain owned by their respective rights holders.
- If you reference, adapt, or reuse the database data for non-commercial purposes, please credit JReqTech and link back to this project.

DAP Database is free to browse. Its curated content is available for noncommercial reuse under [CC BY-NC 4.0](DATA_LICENSE.md). Some purchase links may be affiliate links. I may earn commissions from them, which help support the project's maintenance.

## Credits

Curated by JReqTech.

Thanks to independent review publications such as [Headfonics](https://headfonics.com/), [Headfonia](https://www.headfonia.com/), and [Twister6](https://twister6.com/) for making detailed review archives publicly available.
