# "Last checked" dates

**Status: done.** `last_verified` and `last_verified_source` are in `src/data/daps.csv`, and the player page shows them. The rules are in [data-workflow.md](data-workflow.md#optional-last-checked-date).

## Why a separate date

| Field | What it means | Why it can't stand in |
| --- | --- | --- |
| `last_updated` | When the entry last changed | Fixing a typo or adding a shop link changes it. A check that finds nothing wrong does not. |
| `last_updated_commit` | The commit behind that change | Same reason. |
| `Notes`, and the status inferred from them | What kind of source was used | Has no reliable date. |

## What changed from the proposal

- The first dates come from the December 2026 data check, where Claude read each source page. Players whose source could not be read stay blank.
- A date means the entry was compared with that one source. It does not promise that the source states every spec.

## Still open

- Should an old check be marked as old, and after how long?
