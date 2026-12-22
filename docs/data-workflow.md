# Data Workflow

This document covers the operational workflow for maintaining DAP Database data.

## Source Files

The editable source is:

- `src/data/daps.csv`

Generated application data is:

- `src/data/daps.json`

The app reads `src/data/daps.json`, but the CSV is the maintained source of truth.

## Basic Update Flow

1. Edit `src/data/daps.csv`.
2. Keep source links and notes visible and specific.
3. Run `npm run generate:data`.
4. Check the generated summary for verification and source counts.
5. Commit both `src/data/daps.csv` and `src/data/daps.json`.

## Local Commands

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

## Optional Review Links

Review-link CSV fields:

- `review_links`
- `review_notes`

Review links use labeled-link format:

```text
Label|URL; Label|URL
```

Review links are for further reading and subjective impressions. They are separate from source links used to verify specs unless a row explicitly uses a review as its `Source URL`.

## Optional Buying Links

Buying-link CSV fields are supported but intentionally blank unless populated manually:

- `official_store_url`
- `buy_links`
- `buy_notes`

Buying links use labeled-link format:

```text
Label|URL; Label|URL
```

Do not use buy links as spec sources.

### Affiliate Links

Keep store URLs plain in the CSV. Affiliate codes live in `src/data/affiliates.json`, one entry per program with the store's host names and the query parameters to add. `npm run generate:data` adds the code to every matching buy link and marks it as an affiliate link.

The site shows regular shops (the official store and non-affiliate retailers) as buttons, and affiliate shops after them as smaller text links labeled "Affiliate", with a disclosure line. Affiliate links use `rel="sponsored"`.

To change or add a code, edit `src/data/affiliates.json` and regenerate the data. HiFiGo uses Refersion (`rfsn` parameter). Linsoul uses UpPromote (`sca_ref` parameter). Amazon US uses Amazon Associates (`tag` parameter); a program's `disclosure` sentence (Amazon requires one) is shown next to its links. Only amazon.com links get the tag; other Amazon regions need their own Associates IDs.

### Shop Link Check

`npm run shops:links -- --store <hifigo|linsoul|bloom|moon>` reads that shop's whole Shopify catalog, skips accessories, amp cards, used and open-box listings, matches products to players by brand and the longest model name, and checks that shop's links already in the CSV. It writes `tmp/<store>-links-report.md` with:

- new links it is confident about (in stock, one listing, one database row),
- possible matches to check by hand (a longer model name such as "Pro II" follows, several listings fit, the model has more than one row, or the listing is sold out),
- existing links that are gone or sold out.

It changes nothing unless you pass `--write`, which adds only the confident matches to `buy_links` (replacing a dead link to the same shop), or `--prune`, which removes that shop's links that return 404. Review the diff, then run `npm run generate:data`. `npm run affiliates:hifigo` is a shortcut for the HiFiGo check.

The Shop Link Check workflow runs this for every shop each Monday and keeps one open issue per shop, labeled `affiliate-links`, up to date. It never edits the database.

## Optional Player Features

`Player Features` is a sparse optional field for player-specific software capabilities, especially on non-Android or proprietary-OS DAPs.

Use semicolon-separated feature entries:

```text
Feature Label|TRUE; Feature Label|FALSE
```

Supported labels:

- Gapless Playback
- ReplayGain
- M3U Playlists
- CUE Sheets
- Folder Browsing
- Resume Playback
- Sleep Timer
- Lyrics Support

`TRUE` means confirmed supported. `FALSE` means confirmed unsupported. Missing features are unknown, not unsupported. Keep limitations and details in `Notes`.

## Optional Output Voltage and Balanced Battery Life

- `SE Output Voltage Vrms` and `BAL Output Voltage Vrms`: the highest headphone output level the source gives, in volts RMS, as a plain number. Do not use line-out figures, and do not work voltage out from power.
- `BAL Battery Life Hours`: battery life measured on the balanced output. `Battery Life Hours` stays the maker's main figure.

Leave a field blank when no source states the value. Put the conditions (load, gain, amplifier mode) in `Notes`.

## Optional Last Checked Date

- `last_verified`: the day the entry was compared with a source, as `YYYY-MM-DD` in UTC.
- `last_verified_source`: the page or document that was read.

Fill in both or neither. Set them only after actually reading the source, not when a page was blocked or showed its specs as images. An edit alone does not change the date; `last_updated` covers that. `npm run generate:data` stops on a malformed or future date, or a date without a source.

The player page shows "Last checked <date> against <site>".
After a year the page adds that the check is old.

## Weekly Data Check

`npm run check:data` reads `src/data/daps.json` (run `npm run generate:data` first) and writes `tmp/data-check-report.md` with:

- records that contradict themselves, such as balanced power on a player with no balanced output, Bluetooth set to No with a version listed, or a Bluetooth or Android version newer than the release year,
- values out of a believable range,
- current players whose last check is over a year old,
- current players never checked against a source.

It changes nothing. When a flagged record turns out to be correct, add it to `scripts/data-check-ignore.json` with the reason and the source, so it stops being reported.

The Data Check workflow runs this every Monday and shows the report on the run's summary page in the Actions tab, with the file attached as `data-check-report`. It does not open issues.

## Media and Image Usage

Image fields are optional.

Supported optional CSV image fields:

- `image_filename`
- `image_url`
- `image_source_url`
- `image_credit`
- `color_variants`

Existing title-case image columns are also still supported for compatibility:

- `Image URL`
- `Image Source URL`
- `Image Credit`
- `Colors`

Image display priority:

1. If `image_filename` exists, the app loads `/assets/images/daps/{image_filename}`.
2. If `image_filename` is blank but `image_url` exists, the app uses `image_url` as a fallback.
3. If neither exists, the app shows a placeholder.

## Safe Image Workflow

Do not scrape Google Images or random websites. Use official product photos from brand pages, press kits, official stores, user-owned photos, or images with clear permission.

Product images remain owned by their respective brands, manufacturers, retailers, reviewers, or original sources.

Local image rules:

- Store original downloaded files in `public/assets/images/daps-original/`.
- Store optimized WebP files in `public/assets/images/daps/`.
- Use lowercase kebab-case filenames for optimized output.
- Use `.webp` for optimized output.
- Recommended filename format: `brand-model-variant-color.webp`.

Manual workflow:

1. Find an official product photo from a brand page, press kit, or official store.
2. Save the source URL in `image_source_url`.
3. Save the credit in `image_credit`.
4. Download the image manually into `public/assets/images/daps-original/`.
5. Run `npm run process:images`.
6. Put the generated `.webp` filename in `image_filename`.
7. Run `npm run generate:data`.
8. Check the image in card view, table view, and details view.

Image optimizer:

```bash
npm run process:images
```

The script reads from `public/assets/images/daps-original/`, writes optimized `.webp` files to `public/assets/images/daps/`, resizes to fit within 800px by 800px, preserves aspect ratio, avoids cropping, and uses WebP quality around 82. It does not overwrite existing files unless you pass:

```bash
npm run process:images -- --overwrite
```
