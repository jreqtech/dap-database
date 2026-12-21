# Proposal: "Last verified" dates

**Status: deferred.** Nothing on the site shows a verification date, and the data model is unchanged.

## Why not now

No field records when someone last checked a player against its source.

| Field | What it means | Why it can't stand in |
| --- | --- | --- |
| `last_updated` | When the entry last changed | Fixing a typo or adding a shop link changes it. A check that finds nothing wrong does not. |
| `last_updated_commit` | The commit behind that change | Same reason. |
| `Notes`, and the status inferred from them | What kind of source was used | Has no reliable date. |

The player page already says "Entry last changed" for `last_updated`. That wording is correct, so it stays.

## Proposed change

Add two optional columns to `src/data/daps.csv`:

| Column | Format | Rule |
| --- | --- | --- |
| `last_verified` | `YYYY-MM-DD`, in UTC | The day a person compared the entry with its source. Never filled in by a script or a build. |
| `last_verified_source` | URL | The page or document used for that check. |

1. `scripts/generate-daps-json.ts` rejects a future date, a malformed date, or a date without a source.
2. All 261 entries start blank. Do not fill them in from existing dates.
3. The player page shows "Checked against its source on <date>" only when both values exist. Otherwise it shows nothing.

## Decisions needed

- Does a check cover the whole entry, or only some specs? A single date suggests the whole entry.
- Should an old check be marked as old, and after how long?
